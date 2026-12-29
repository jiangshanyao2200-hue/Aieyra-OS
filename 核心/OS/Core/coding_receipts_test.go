package CORE

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// Only the model is replaced. A real edit_file writes the third line under
// a structure-only grant. The worker reply deliberately contains no evidence.
func TestCodingTaskResultEdits(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	root := t.TempDir()
	target := filepath.Join(root, "check.md")
	entry := filepath.Join(root, "code.mjs")
	const body = "export const fixture = 1\r\n// remainder\r\n"
	if err := os.WriteFile(entry, []byte(body), 0600); err != nil {
		t.Fatal(err)
	}
	const initial, final = "# Project\r\n\r\npending\r\n", "# Project\r\n\r\nconfirmed\r\n"
	if err := os.WriteFile(target, []byte(initial), 0600); err != nil {
		t.Fatal(err)
	}
	var turns atomic.Int32
	ready, release := make(chan struct{}), make(chan struct{})
	m, home := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		tool := func(id, name string, args any) {
			fixtureAnswer(w, "aria-"+id, "", []any{map[string]any{"type": "function_call",
				"id": "fc_" + id, "call_id": id, "name": name, "arguments": string(rawJSON(args))}})
		}
		switch turns.Add(1) {
		case 1:
			close(ready)
			select {
			case <-release:
				fixtureAnswer(w, "mira", "done", nil)
			case <-r.Context().Done():
			}
		case 2:
			tool("read", "read_file", map[string]any{"path": entry, "start_line": 1, "end_line": 1})
		case 3:
			tool("edit", "edit_file", map[string]string{"path": target, "old_string": "pending", "new_string": "confirmed"})
		case 4:
			tool("verify", "project_map", map[string]string{"action": "verify", "operation": "brief", "path": "code.mjs", "sha256": workspaceHash([]byte(body))})
		default:
			fixtureAnswer(w, "aria", "done", nil)
		}
	})
	h, _ := openCoreLinkHome(t, m.config, home)
	defer h.Close()
	defer close(release)
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	if err := os.MkdirAll(folder, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-edit"}]}`), 0600); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	if _, err := h.projectNavigation(ctx, rawJSON(navigationRequest{Action: "attach", Project: "proj-edit", Root: root})); err != nil {
		t.Fatal(err)
	}
	dir := navigationDir(m.config, "proj-edit")
	g, ok := navigationLoad(dir, "proj-edit")
	if !ok || g.ReadContent {
		t.Fatal("expected a structure-only project")
	}
	call := func(params map[string]any) any {
		t.Helper()
		params["project_id"] = g.Project
		v, err := h.conversationCall(ctx, rawJSON(params))
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
	v := call(map[string]any{"action": "program_open", "program": "workspace"})
	id := v.(map[string]any)["session"].(map[string]any)["id"].(string)
	mira := call(map[string]any{"action": "send", "id": id, "message": "Review", "request_id": "observe"}).(AgentRecord)
	select {
	case <-ready:
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	cm := h.conversations
	run := &portableRun{manager: cm, record: mira, program: "workspace", scope: "project/" + g.Project}
	ctx = navigationContext(cm.withProgramAgent(ctx, mira), cm.config, mira)
	dispatch := func(params map[string]any) map[string]any {
		t.Helper()
		params["request_id"] = "change"
		res, err := run.codingDispatch(ctx, rawJSON(params))
		if err != nil {
			t.Fatal(err)
		}
		return res.(map[string]any)
	}
	sent := dispatch(map[string]any{"action": "dispatch", "brief": "Edit check.md"})
	result := func() map[string]any {
		t.Helper()
		return dispatch(map[string]any{"action": "task_result", "generation": sent["generation"], "wait": true})
	}
	row := result()
	log := boardLog(dir, g.Token)
	files, ok := row["edits"].([]codingEdit)
	if !ok || len(files) != 1 || len(log.Steps) != 3 || row["state"] != "completed" || row["result"] != "done" {
		t.Fatalf("handoff failed: %s steps=%v", rawJSON(row), log.Steps)
	}
	sources, ok := row["sources"].([]codingSource)
	if !ok || len(sources) != 1 || sources[0].Path != "code.mjs" || sources[0].SHA != workspaceHash([]byte(body)) ||
		sources[0].Reference == "" || log.Steps[2].Action != "verify" || log.Steps[2].After != sources[0].SHA {
		t.Fatalf("missing checked source: %s steps=%v", rawJSON(row), log.Steps)
	}
	step, file := log.Steps[1], files[0]
	if file.Path != "check.md" || file.Line != 3 || file.Added != 1 || file.Removed != 1 ||
		file.SHA != workspaceHash([]byte(final)) || file.SHA != step.After || file.Receipt != step.Receipt {
		t.Fatalf("unexpected evidence %+v from %+v", file, step)
	}
	for _, ref := range []codingSource{sources[0], {Path: file.Path, SHA: file.SHA, Reference: file.Reference}} {
		proof := navigateProject(ctx, ToolCall{Function: FunctionCall{Name: "project_map", Arguments: string(rawJSON(navigationRequest{
			Action: "verify", Path: ref.Path, SHA: ref.SHA, Reference: ref.Reference,
		}))}}).(map[string]any)
		if ref.Reference == "" || proof["verified"] != true || proof["reference"] != ref.Reference {
			t.Fatalf("reference did not verify: %v", proof)
		}
	}
	for _, private := range []string{g.Token, "confirmed", "pending", "fixture", "remainder", "fc_edit", log.Edits.Task, filepath.Base(root) + "/check.md", id, "project/" + g.Project} {
		if strings.Contains(string(rawJSON(row)), private) {
			t.Fatalf("unexpected private data in %s", rawJSON(row))
		}
	}
	// More than the 48-step journal limit. A retry must keep the same
	// identity without adding edits or re-executing the worker.
	filler := make([]mapStep, 60)
	for i := range filler {
		filler[i] = mapStep{Role: "executor", Action: "verify", Receipt: fmt.Sprint(i)}
	}
	saveMapSteps(dir, g, filler)
	if again := result(); string(rawJSON(row)) != string(rawJSON(again)) || turns.Load() != 5 {
		t.Fatalf("lost original edit on retry: %s", rawJSON(again))
	}
	if err := os.WriteFile(target, []byte("later"), 0600); err != nil {
		t.Fatal(err)
	}
	if changed := result(); changed["edits"] != nil || changed["sources"] == nil || changed["result"] != "done" {
		t.Fatal("stale on-disk edit returned", changed)
	}
	if err := os.WriteFile(target, []byte(final), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(entry, []byte("changed after verification"), 0600); err != nil {
		t.Fatal(err)
	}
	if changed := result(); changed["sources"] != nil || changed["edits"] == nil || changed["sources_truncated"] != true {
		t.Fatal("stale source or lost edit", changed)
	}
	if err := os.WriteFile(entry, []byte(body), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := h.projectNavigation(context.Background(), rawJSON(navigationRequest{
		Action: "allow_content", Project: g.Project, Binding: navigationBinding(g),
	})); err != nil {
		t.Fatal(err)
	}
	if revoked := result(); revoked["edits"] != nil || revoked["sources"] != nil {
		t.Fatal("revoked grant received edits")
	}
	ctx = navigationContext(ctx, cm.config, mira)
	if fresh := result(); fresh["edits"] != nil || fresh["sources"] != nil {
		t.Fatal("fresh grant recovered the prior permission epoch's edits")
	}
	if _, err := h.projectNavigation(context.Background(), rawJSON(navigationRequest{Action: "detach", Project: g.Project})); err != nil {
		t.Fatal(err)
	}
	if detached := result(); detached["edits"] != nil || detached["sources"] != nil {
		t.Fatal("detached project received edits")
	}
	other := t.TempDir()
	if err := os.WriteFile(filepath.Join(other, "check.md"), []byte(final), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := h.projectNavigation(context.Background(), rawJSON(navigationRequest{Action: "attach", Project: g.Project, Root: other})); err != nil {
		t.Fatal(err)
	}
	ctx = navigationContext(ctx, cm.config, mira)
	if rebound := result(); rebound["edits"] != nil || rebound["sources"] != nil {
		t.Fatal("same path and bytes in a new directory recovered edits")
	}
}

func TestCodingEditOwnershipAndLimit(t *testing.T) {
	g := navigationGrant{Project: "proj-edit", Token: strings.Repeat("a", 32)}
	request := "mira:lead:job"
	worker := AgentRecord{
		ID: "aria", Generation: 2,
		Spec:            AgentSpec{RequestID: "program/executor/pair/proj-edit", ProfileID: programContactID("executor")},
		TurnGenerations: map[string]int{request: 2, "previous": 1},
		TurnOrigins:     map[string]conversationLinkOrigin{request: {Kind: "message", Scope: "lead", From: "lead", Hops: 1, Generation: 3}},
	}
	step := mapStep{Role: "executor", Action: "edit_file", Line: 3, Path: "test.md", Receipt: strings.Repeat("b", 16),
		After: workspaceHash([]byte("committed"))}
	log := mapLog{Owner: g.Token}
	recordCodingStep(&log, g, worker, step, workspaceHash([]byte("different")))
	worker.TurnGenerations["other"] = worker.Generation
	recordCodingStep(&log, g, worker, step, step.After)
	delete(worker.TurnGenerations, "other")
	other := worker
	other.Spec.RequestID = "program/executor/pair/proj-another"
	recordCodingStep(&log, g, other, step, step.After)
	if log.Edits != nil {
		t.Fatal("a race, ambiguous generation or other project created an edit")
	}
	recordCodingStep(&log, g, worker, step, step.After)
	step.Line++
	recordCodingStep(&log, g, worker, step, step.After)
	if log.Edits == nil || len(log.Edits.Files) != 1 || log.Edits.Files[0].Line != step.Line {
		t.Fatal("same path did not supersede earlier edit")
	}
	for i := range codingEditLimit {
		step.Path = fmt.Sprintf("file-%d.md", i)
		recordCodingStep(&log, g, worker, step, step.After)
	}
	if !log.Edits.Truncated || len(log.Edits.Files) != codingEditLimit || log.Edits.Files[0].Path != "file-0.md" {
		t.Fatal("handoff is not bounded")
	}
	old := log.Edits.Task
	worker.Generation++
	worker.TurnGenerations[request]++
	recordCodingStep(&log, g, worker, step, step.After)
	if log.Edits.Task == old || log.Edits.Truncated || len(log.Edits.Files) != 1 {
		t.Fatal("worker generation reused prior edits")
	}
	read := mapStep{Role: "executor", Action: "read_file", Path: "source.mjs"}
	verify := mapStep{Role: "executor", Action: "verify", Path: read.Path, After: step.After}
	recordCodingStep(&log, g, worker, verify, "")
	recordCodingStep(&log, g, worker, read, workspaceHash([]byte("older")))
	recordCodingStep(&log, g, worker, verify, "")
	recordCodingStep(&log, g, worker, read, step.After)
	if len(log.Edits.Sources) != 0 {
		t.Fatal("unread, stale or unverified source promoted")
	}
	recordCodingStep(&log, g, worker, verify, "")
	recordCodingStep(&log, g, worker, verify, "")
	if len(log.Edits.Sources) != 1 {
		t.Fatal("missing or duplicated source")
	}
	step.Path = read.Path
	recordCodingStep(&log, g, worker, step, step.After)
	recordCodingStep(&log, g, worker, read, step.After)
	recordCodingStep(&log, g, worker, verify, "")
	if len(log.Edits.Sources) != 0 {
		t.Fatal("edited file also returned as a read-only source")
	}
	for i := range codingEditLimit + 1 {
		read.Path = fmt.Sprintf("source-%d.mjs", i)
		verify.Path = read.Path
		recordCodingStep(&log, g, worker, read, step.After)
		recordCodingStep(&log, g, worker, verify, "")
	}
	if !log.Edits.SourcesTruncated || len(log.Edits.Sources) != codingEditLimit || log.Edits.Sources[0].Path != "source-1.mjs" {
		t.Fatal("source handoff is not bounded")
	}
}
