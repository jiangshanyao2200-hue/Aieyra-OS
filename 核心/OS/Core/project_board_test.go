package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func saveMapSteps(dir string, g navigationGrant, steps []mapStep) {
	commitMapSteps(dir, g, steps, nil, "")
}

func TestProjectBoardFileReceipts(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	_, m := receiptConversationFixture(t)
	settings := Defaults()
	settings.SetPath(m.config)
	settings.ModelPoolVersion = 1
	settings.ActiveProfile = "fixture"
	settings.APIProfiles = []APIProfile{{ID: "fixture", Model: "fixture", Adapter: "openai", ToolCalls: true}}
	if err := settings.Save(); err != nil {
		t.Fatal(err)
	}
	c := conversationContact{ID: programContactID("executor"), Program: "executor"}
	if err := m.writeContact(c); err != nil {
		t.Fatal(err)
	}
	const name, body = "src/check.md", "first\r\nsecond\r\n"
	s := researchFixture(t, map[string]string{name: body, "empty.md": ""})
	g := navigationGrant{Project: s.Project, Root: s.Root, Token: s.Token}
	dir := navigationDir(m.config, g.Project)
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	grant := filepath.Join(dir, "navigation.json")
	if err := os.WriteFile(grant, rawJSON(g), 0600); err != nil {
		t.Fatal(err)
	}
	if err := navigationSave(dir, s); err != nil {
		t.Fatal(err)
	}
	r := AgentRecord{ID: strings.Repeat("b", 32), Parent: m.owner, Generation: 1, State: "running", ConversationModel: "fixture",
		Spec: AgentSpec{Kind: "conversation", ModelID: "fixture", ProfileID: c.ID, RequestID: "program/executor/pair/" + g.Project}}
	m.jobs[r.ID] = &agentJob{record: r}
	ctx := navigationContext(m.withProgramAgent(context.Background(), r), m.config, r)
	if p, _, ok := activeNavigation(ctx); !ok {
		t.Fatal("fixture grant", p.valid(ctx))
	}
	shell := &ShellManager{root: s.Root}
	engine := &PlanEngine{}
	type fileResult struct {
		OK      bool
		Content string
		Map     map[string]string `json:"project_map"`
	}
	execute := func(ctx context.Context, id string, call ToolCall, afterIO func()) fileResult {
		t.Helper()
		msg := Message{Role: RoleAssistant, ToolCalls: []ToolCall{call}}
		turn, err := ExecuteToolTurn(ctx, engine, shell, msg, id, func(kind string, value any) error {
			if kind == "tool_progress" {
				if strings.Contains(value.(ToolReceipt).Output, "project_map") {
					t.Fatal("map receipt before progress committed")
				}
				if afterIO != nil {
					afterIO()
				}
			}
			return nil
		})
		if err != nil {
			t.Fatal(id, err)
		}
		var out fileResult
		if len(turn.Messages) != 2 || json.Unmarshal([]byte(turn.Messages[1].Content), &out) != nil || turn.Receipts[0].Output != turn.Messages[1].Content {
			t.Fatal("invalid result", turn)
		}
		replay, err := ExecuteToolTurn(ctx, engine, shell, msg, id, func(string, any) error { t.Fatal("replayed I/O"); return nil })
		if err != nil || !replay.Replayed || replay.Messages[1].Content != turn.Messages[1].Content {
			t.Fatal("different replay", err)
		}
		return out
	}
	verify := func(out fileResult, path, bytes string) {
		t.Helper()
		rows := boardLog(dir, g.Token).Steps
		if !out.OK || len(out.Map) != 3 || out.Map["path"] != path || out.Map["sha256"] != fmt.Sprintf("%x", sha256.Sum256([]byte(bytes))) ||
			len(rows) == 0 || out.Map["receipt"] != rows[len(rows)-1].Receipt {
			t.Fatalf("unexpected version %+v, steps %+v", out, rows)
		}
		result := navigateProject(ctx, executionCall("project_map", map[string]string{"action": "verify", "path": path, "sha256": out.Map["sha256"]}))
		if result.(map[string]any)["verified"] != true {
			t.Fatal(result)
		}
	}
	read := executionCall("read_file", map[string]any{"path": name, "start_line": 2, "end_line": 2})
	if out := execute(context.Background(), "ordinary", read, nil); !out.OK || out.Map != nil {
		t.Fatal("unbound protocol changed", out)
	}
	first := execute(ctx, "read", read, nil)
	if first.Content != "2: second\n" {
		t.Fatal(first)
	}
	verify(first, name, body)
	verify(execute(ctx, "range", executionCall("read_file", map[string]any{"path": name, "start_line": 1, "end_line": 7}), nil), name, body)
	if rows := boardLog(dir, g.Token).Steps; len(rows) != 2 || rows[0].EndLine != 0 || rows[1].Line != 1 || rows[1].EndLine != 2 {
		t.Fatal("read range must reflect actual output", rows)
	}
	verify(execute(ctx, "empty", executionCall("read_file", map[string]string{"path": "empty.md"}), nil), "empty.md", "")
	edit := executionCall("edit_file", map[string]string{"path": name, "old_string": "second", "new_string": "new"})
	verify(execute(ctx, "edit", edit, nil), name, "first\r\nnew\r\n")
	if out := execute(ctx, "failed", edit, nil); out.OK || out.Map != nil {
		t.Fatal("failed edit gained a receipt", out)
	}
	changed := func() {
		if err := os.WriteFile(filepath.Join(g.Root, name), []byte("external\nwriter\n"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	race := executionCall("edit_file", map[string]string{"path": name, "old_string": "new", "new_string": "changed"})
	if out := execute(ctx, "race", race, changed); !out.OK || out.Map != nil {
		t.Fatal("claimed another writer's version", out)
	}
	if err := os.WriteFile(filepath.Join(g.Root, name), []byte(body), 0600); err != nil {
		t.Fatal(err)
	}
	if out := execute(ctx, "stale", read, nil); !out.OK || out.Map != nil {
		t.Fatal("stale index", out)
	}
	before := len(boardLog(dir, g.Token).Steps)
	if out := execute(ctx, "revoked", read, func() {
		if err := os.Remove(grant); err != nil {
			t.Fatal(err)
		}
	}); !out.OK || out.Map != nil || len(boardLog(dir, g.Token).Steps) != before {
		t.Fatal("revocation ignored", out)
	}
}

func TestProjectBoardReadRange(t *testing.T) {
	g := navigationGrant{Root: t.TempDir(), Token: "bound"}
	for _, tc := range []struct {
		tool       string
		start, end int
		want       int
	}{
		{"read_file", 1, 7, 7}, {"read_file", 2, 5, 5}, {"read_file", 2, 2, 0},
		{"read_file", 2, 1, 0}, {"read_file", 0, 4, 0}, {"read_file", 2, 0, 0},
		{"read_file", 1, 8, 0}, {"edit_file", 1, 7, 0},
	} {
		call := executionCall(tc.tool, map[string]any{"end_line": 40})
		output := rawJSON(map[string]any{"ok": true, "path": "entry.mjs", "start_line": tc.start, "end_line": tc.end, "total_lines": 7})
		rows := mapReceipt(g, "executor", call, ToolReceipt{Key: "read-range", Output: string(output)})
		if len(rows) != 1 || rows[0].Line != tc.start || rows[0].EndLine != tc.want ||
			strings.Contains(string(rawJSON(rows)), `"end_line"`) != (tc.want != 0) {
			t.Fatalf("%+v produced %+v", tc, rows)
		}
	}
}

func TestProjectBoardObservesConfirmedEdits(t *testing.T) {
	root, dir := t.TempDir(), t.TempDir()
	g := navigationGrant{Root: root, Project: "proj-a", Token: strings.Repeat("a", 32)}
	put := func(name, body string) {
		t.Helper()
		if err := os.WriteFile(filepath.Join(root, name), []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
	}
	put("app.mjs", "import './lib.mjs'")
	put("lib.mjs", "export const size=1")
	put("guide.mdx", "do not project this body")
	put("README.md", "a second document")
	s, err := navigationIndex(dir, g)
	if err != nil {
		t.Fatal(err)
	}
	if err = s.advance(context.Background(), 96); err != nil {
		t.Fatal(err)
	}
	before := s.Files["lib.mjs"].SHA
	s.Evidence = []surveyEvidence{{Author: "workspace", Path: "lib.mjs", SHA: before, Conclusion: "original"}, {Content: true, Author: "executor", Path: "lib.mjs", SHA: before, Conclusion: "private note"}}
	if err = navigationSave(dir, s); err != nil {
		t.Fatal(err)
	}
	first := s.projectBoard(dir, false)
	if first.Documents != 2 || len(first.Edges) != 1 || len(first.Notes) != 1 || first.Notes[0]["text"] != "original" {
		t.Fatalf("first %#v", first)
	}
	stamp := boardStamp(dir, g)
	var call ToolCall
	call.Function.Name = "edit_file"
	receipt := func(file string, ok bool) ToolReceipt {
		b, _ := json.Marshal(map[string]any{"ok": ok, "path": file, "start_line": 1, "added_lines": 1, "removed_lines": 1})
		return ToolReceipt{Key: "only-this-run", Output: string(b)}
	}
	for _, invalid := range []ToolReceipt{receipt("lib.mjs", false), receipt(filepath.Join(t.TempDir(), "lib.mjs"), true), receipt("../outside.js", true), receipt(".env", true)} {
		if len(mapReceipt(g, "executor", call, invalid)) != 0 {
			t.Fatal("unexpected file in board")
		}
	}
	put("lib.mjs", "export const size=2")
	steps := mapReceipt(g, "executor", call, receipt(filepath.Join(root, "lib.mjs"), true))
	saveMapSteps(dir, g, steps)
	saveMapSteps(dir, g, steps)
	s, err = navigationIndex(dir, g)
	if err != nil {
		t.Fatal(err)
	}
	next := s.projectBoard(dir, false)
	if stamp == boardStamp(dir, g) || len(next.Steps) != 1 || len(next.Notes) != 0 {
		t.Fatalf("stale evidence %#v", next)
	}
	step := next.Steps[0]
	if step.Before != before || step.After == before || step.After == "" || step.Line != 1 || step.Path != "lib.mjs" {
		t.Fatalf("step %#v", step)
	}
	b, _ := json.Marshal(next)
	for _, text := range []string{filepath.Base(filepath.Dir(root)) + string(filepath.Separator), g.Token, "only-this-run", "project this body", "private note"} {
		if strings.Contains(string(b), text) {
			t.Fatal("internal information in projected map")
		}
	}
	g.Token = strings.Repeat("b", 32)
	fresh, e := navigationIndex(dir, g)
	if e != nil || len(fresh.projectBoard(dir, false).Steps) != 0 || len(fresh.Files) != 0 {
		t.Fatal("rotated grant retained history")
	}
}

func TestProjectBoardCardLifecycle(t *testing.T) {
	dir := t.TempDir()
	s := surveyIndex{Project: "proj-a", Root: t.TempDir(), Token: strings.Repeat("1", 32)}
	command := func(op, key string) error {
		a := navigationRequest{Action: "board", Query: key}
		a.Operation = op
		_, err := s.boardCommand(dir, a)
		return err
	}
	if command("keep", "") != nil || command("keep", "") != nil {
		t.Fatal("cannot keep")
	}
	shelf, err := boardShelf(dir)
	if err != nil || len(shelf) != 1 {
		t.Fatal("duplicate card")
	}
	key := shelf[0].Key
	if command("remove", key) == nil {
		t.Fatal("current card removed")
	}
	s.Token = strings.Repeat("2", 32)
	if command("remove", key) != nil || command("remove", key) == nil {
		t.Fatal("invalid removal")
	}
	if _, err = os.Stat(s.Root); err != nil {
		t.Fatal("card removal edited project")
	}
}

func TestProjectBoardFocusRequiresConfirmedSelection(t *testing.T) {
	s := researchFixture(t, map[string]string{"src/app.mjs": "export const x=1"})
	g := navigationGrant{Project: s.Project, Root: s.Root, Token: s.Token}
	dir := t.TempDir()
	observe := func(operation, path string, result any) []mapStep {
		t.Helper()
		call := executionCall("project_map", map[string]string{"action": "board", "operation": operation, "path": path})
		if result == nil {
			var a navigationRequest
			if err := json.Unmarshal([]byte(call.Function.Arguments), &a); err != nil {
				t.Fatal(err)
			}
			var err error
			if result, err = s.boardCommand(dir, a); err != nil {
				t.Fatal(err)
			}
		}
		return mapReceipt(g, "workspace", call, ToolReceipt{Key: "selected", Output: string(rawJSON(result))})
	}
	const path = "src/app.mjs"
	rows := observe("focus", path, nil)
	if len(rows) != 1 || rows[0].Action != "focus" || rows[0].Path != path || rows[0].At <= 0 || rows[0].Receipt == "" {
		t.Fatal(rows)
	}
	if len(observe("", path, nil)) != 0 || len(observe("read", path, nil)) != 0 || len(observe("focus", "", nil)) != 0 {
		t.Fatal("reading or clearing focus moved the cursor")
	}
	for _, bad := range []map[string]any{{"focus": "other.mjs"}, {"focus": path, "error": "rejected"}, {"focus": path, "stale": true}, {"focus": path, "ok": false}} {
		if len(observe("focus", path, bad)) != 0 {
			t.Fatal(bad)
		}
	}
	if len(observe("focus", "../escape.md", map[string]string{"focus": "../escape.md"})) != 0 {
		t.Fatal("untrusted path recorded")
	}
}

func TestCodeMapDirectoryReceipts(t *testing.T) {
	root := t.TempDir()
	g := navigationGrant{Root: root, Project: "proj-code", Token: strings.Repeat("c", 32)}
	for _, sub := range []string{"scenes", ".hidden", "node_modules"} {
		if err := os.Mkdir(filepath.Join(root, sub), 0700); err != nil {
			t.Fatal(err)
		}
	}
	for _, tool := range []string{"grep_search", "glob_files"} {
		var call ToolCall
		call.Function.Name = tool
		result := func(dir string, ok bool) []mapStep {
			out, _ := json.Marshal(map[string]any{"ok": ok, "path": dir, "total": 3, "query": "not-on-canvas", "matches": []string{"private"}})
			return mapReceipt(g, "executor", call, ToolReceipt{Key: "sample", Output: string(out)})
		}
		for _, bad := range []string{t.TempDir(), filepath.Join(root, ".hidden"), filepath.Join(root, "node_modules"), "relative", ""} {
			if got := result(bad, true); len(got) != 0 {
				t.Fatalf("out of scope: %+v", got)
			}
		}
		if got := result(root, false); len(got) != 0 {
			t.Fatal("failed operation on map")
		}
		for _, name := range []string{".", "scenes"} {
			got := result(filepath.Join(root, name), true)
			raw, _ := json.Marshal(got)
			if len(got) != 1 || got[0].Path != name || got[0].Action != tool || !got[0].Directory || got[0].Count != 3 || strings.Contains(string(raw), "private") || strings.Contains(string(raw), "not-on-canvas") {
				t.Fatalf("unexpected summary %s", raw)
			}
		}
	}
}

func TestCodeMapExecCommandReceipts(t *testing.T) {
	root := t.TempDir()
	g := navigationGrant{Root: root, Project: "proj-exec", Token: strings.Repeat("e", 32)}
	for _, sub := range []string{"scripts", ".hidden", "node_modules"} {
		if err := os.Mkdir(filepath.Join(root, sub), 0700); err != nil {
			t.Fatal(err)
		}
	}
	zero, nonZero := 0, 1
	okTrue, okFalse := true, false
	for _, tool := range []string{"exec_command", "terminal"} {
		var call ToolCall
		call.Function.Name = tool
		run := func(workdir string, ok bool, cmdOK *bool, exitCode *int) []mapStep {
			out, _ := json.Marshal(map[string]any{
				"ok":         ok,
				"command_ok": cmdOK,
				"exit_code":  exitCode,
				"workdir":    workdir,
				"cmd":        "SECRET_CMD --token=xyz",
				"output":     "SECRET_STDOUT_BODY",
			})
			return mapReceipt(g, "executor", call, ToolReceipt{Key: "exec-run-" + tool, Output: string(out)})
		}
		for _, bad := range []string{t.TempDir(), filepath.Join(root, ".hidden"), filepath.Join(root, "node_modules"), "relative", ""} {
			if got := run(bad, true, &okTrue, &zero); len(got) != 0 {
				t.Fatalf("out of scope %s: %+v", bad, got)
			}
		}
		if got := run(root, false, &okTrue, &zero); len(got) != 0 {
			t.Fatal("failed shell ok recorded on map")
		}
		if got := run(root, true, &okFalse, &zero); len(got) != 0 {
			t.Fatal("failed command_ok recorded on map")
		}
		if got := run(root, true, &okTrue, &nonZero); len(got) != 0 {
			t.Fatal("nonzero exit recorded on map")
		}
		for _, name := range []string{".", "scripts"} {
			got := run(filepath.Join(root, name), true, &okTrue, &zero)
			raw, _ := json.Marshal(got)
			if len(got) != 1 || got[0].Path != name || got[0].Action != "exec_command" || !got[0].Directory {
				t.Fatalf("unexpected exec receipt %s", raw)
			}
			if strings.Contains(string(raw), "SECRET_CMD") || strings.Contains(string(raw), "SECRET_STDOUT_BODY") {
				t.Fatalf("command or output leaked into map step: %s", raw)
			}
		}
	}
}

func TestCodeMapProjectionBudget(t *testing.T) {
	dir := t.TempDir()
	s := surveyIndex{Files: map[string]surveyFile{}}
	for i := 0; i < 60; i++ {
		s.Files[strings.Repeat("a", i+1)+".go"] = surveyFile{SHA: "demo"}
	}
	if got := len(s.projectBoard(dir, false).Nodes); got != 48 {
		t.Fatalf("desktop nodes %d", got)
	}
	if got := len(s.projectBoard(dir, true).Nodes); got != 4 {
		t.Fatalf("model nodes %d", got)
	}
}
