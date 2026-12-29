package CORE

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestProjectMapBriefVerify(t *testing.T) {
	def := pairedNavigationDefinition("executor", false)
	props := def.Parameters.(map[string]any)["properties"].(map[string]any)
	if !slices.Contains(props["operation"].(map[string]any)["enum"].([]string), "brief") || !strings.Contains(def.Description, "operation=brief") {
		t.Fatal("brief verification missing from the structure-only tool")
	}
	const name = "entry.mjs"
	s := researchFixture(t, map[string]string{name: "import './dep.mjs'\nexport const version=1", "dep.mjs": "export const value=1"})
	verify := func(a navigationRequest) map[string]any {
		t.Helper()
		result, err := s.act(context.Background(), a, "executor")
		if err != nil {
			t.Fatal(err)
		}
		return result.(map[string]any)
	}
	sha := s.Files[name].SHA
	a := navigationRequest{Action: "verify", Path: name, SHA: sha}
	full := verify(a)
	if full["root"] != s.Root || len(full["source"].(surveyFile).Imports) == 0 {
		t.Fatal("default result changed", full)
	}
	a.Operation = "brief"
	for _, withReference := range []bool{false, true} {
		if withReference {
			a.SHA, a.Reference = "", full["reference"].(string)
		}
		brief := verify(a)
		if len(brief) != 8 || brief["verified"] != true || brief["root"] != nil ||
			string(rawJSON(brief["source"])) != string(rawJSON(map[string]string{"sha256": sha})) {
			t.Fatal("unexpected verification fields", brief)
		}
		for _, k := range []string{"scope", "project", "path", "reference", "revision"} {
			if brief[k] != full[k] || brief[k] == nil {
				t.Fatal(k, brief)
			}
		}
		if _, err := time.Parse(time.RFC3339Nano, brief["checked_at"].(string)); err != nil {
			t.Fatal(err)
		}
		grant := navigationGrant{Project: s.Project, Root: s.Root, Token: s.Token}
		rows := mapReceipt(grant, "executor", executionCall("project_map", a), ToolReceipt{Key: "verify", Output: string(rawJSON(brief))})
		if len(rows) != 1 || rows[0].Action != "verify" || rows[0].Path != name {
			t.Fatal("brief receipt was lost on the board", rows)
		}
	}
	a.SHA = "wrong"
	if got := verify(a); got["stale"] != true || got["verified"] != nil || got["reference"] != nil {
		t.Fatal("conflicting hash was accepted", got)
	}
	a.SHA = ""
	if err := os.WriteFile(filepath.Join(s.Root, name), []byte("changed"), 0600); err != nil {
		t.Fatal(err)
	}
	if got := verify(a); got["stale"] != true || got["verified"] != nil || got["source"] != nil || !s.Invalid[name] {
		t.Fatal("brief verification skipped disk changes", got)
	}
}

func TestProjectMapVerifyEditReceipt(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	_, m := receiptConversationFixture(t)
	settings := Defaults()
	settings.SetPath(m.config)
	settings.ModelPoolVersion, settings.ActiveProfile = 1, "fixture"
	settings.APIProfiles = []APIProfile{{ID: "fixture", Model: "fixture", Adapter: "openai", ToolCalls: true}}
	if err := settings.Save(); err != nil {
		t.Fatal(err)
	}
	c := conversationContact{ID: programContactID("executor"), Program: "executor"}
	if err := m.writeContact(c); err != nil {
		t.Fatal(err)
	}
	const name, request = "check.md", "mira:lead:review"
	s := researchFixture(t, map[string]string{name: "pending", "other.md": "done"})
	g := navigationGrant{Project: s.Project, Root: s.Root, Token: s.Token}
	dir := navigationDir(m.config, g.Project)
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "navigation.json"), rawJSON(g), 0600); err != nil {
		t.Fatal(err)
	}
	if err := navigationSave(dir, s); err != nil {
		t.Fatal(err)
	}
	r := AgentRecord{ID: strings.Repeat("b", 32), Parent: m.owner, Generation: 1, State: "running", ConversationModel: "fixture",
		Spec:            AgentSpec{Kind: "conversation", ModelID: "fixture", ProfileID: c.ID, RequestID: "program/executor/pair/" + g.Project},
		TurnGenerations: map[string]int{request: 1},
		TurnOrigins:     map[string]conversationLinkOrigin{request: {Kind: "message", Scope: "lead", From: "lead", Hops: 1, Generation: 2}}}
	m.jobs[r.ID] = &agentJob{record: r}
	ctx := navigationContext(m.withProgramAgent(context.Background(), r), m.config, r)
	edit := func(id, old, newText string) string {
		t.Helper()
		call := executionCall("edit_file", map[string]string{"path": name, "old_string": old, "new_string": newText})
		turn, err := ExecuteToolTurn(ctx, &PlanEngine{}, &ShellManager{root: s.Root}, Message{Role: RoleAssistant, ToolCalls: []ToolCall{call}}, id, func(string, any) error { return nil })
		var output struct {
			Map map[string]string `json:"project_map"`
		}
		if err != nil || json.Unmarshal([]byte(turn.Receipts[0].Output), &output) != nil || len(output.Map["receipt"]) != 16 {
			t.Fatal(turn, err)
		}
		return output.Map["receipt"]
	}
	verify := func(path, receipt, sha, ref string, want bool) {
		t.Helper()
		args := map[string]string{"action": "verify", "operation": "brief", "path": path, "receipt": receipt, "sha256": sha, "reference": ref}
		got := navigateProject(ctx, executionCall("project_map", args)).(map[string]any)
		if (got["verified"] == true) != want || !want && got["error"] == nil && got["stale"] != true ||
			want && got["source"].(surveyFile).SHA != workspaceHash([]byte("done")) {
			t.Fatal(args, got)
		}
	}
	id := edit("first", "pending", "done")
	sha := workspaceHash([]byte("done"))
	verify(name, id, "", "", true)
	verify(name, id, sha, s.sourceReference(name, sha), true)
	verify("other.md", id, sha, "", false)
	verify(name, id, "wrong", "", false)
	verify(name, id, "", "wrong", false)
	verify(name, id[:15], sha, "", false)
	verify(name, strings.Repeat("z", 16), sha, "", false)
	check := navigationRequest{Action: "verify", Path: name, Receipt: id}
	revoked := g
	revoked.Epoch = "changed"
	other := r
	other.ID = "different"
	if check.resolveEditReceipt(dir, revoked, r) || check.resolveEditReceipt(dir, g, other) {
		t.Fatal("receipt escaped the grant or assignment")
	}
	edit("second", "done", "reopened")
	latest := edit("third", "reopened", "done")
	verify(name, id, sha, "", false)
	verify(name, latest, "", "", true)
	if err := os.WriteFile(filepath.Join(g.Root, name), []byte("external change"), 0600); err != nil {
		t.Fatal(err)
	}
	verify(name, latest, "", "", false)
	if err := os.Remove(filepath.Join(dir, "map-events.json")); err != nil {
		t.Fatal(err)
	}
	if check.resolveEditReceipt(dir, g, r) {
		t.Fatal("missing journal resolved an edit")
	}
}

func TestProjectMapPairReference(t *testing.T) {
	ctx := context.Background()
	dir := t.TempDir()
	for _, path := range []string{"main.go", "other.go"} {
		if err := os.WriteFile(filepath.Join(dir, path), []byte("package main"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	s := surveyIndex{Project: "proj-a", Root: dir, Token: strings.Repeat("1", 32)}
	if err := s.advance(ctx, 96); err != nil {
		t.Fatal(err)
	}
	source := s.Files["main.go"]
	verify := func(index surveyIndex, args navigationRequest, want bool) string {
		t.Helper()
		v, err := index.act(ctx, args, "executor")
		if err != nil {
			t.Fatal(err)
		}
		result := v.(map[string]any)
		if (result["verified"] == true) != want || !want && (result["stale"] != true || result["root"] != nil) {
			t.Fatalf("unexpected reference verdict %#v", result)
		}
		ref, _ := result["reference"].(string)
		return ref
	}
	ref := verify(s, navigationRequest{Action: "verify", Path: "main.go", SHA: source.SHA}, true)
	if !strings.HasPrefix(ref, "map1-") || strings.Contains(ref, s.Token) || strings.Contains(ref, dir) {
		t.Fatal("non-portable reference")
	}
	a := navigationRequest{Action: "verify", Path: "main.go", Reference: ref}
	s.Revision++
	if verify(s, a, true) != ref {
		t.Fatal("unrelated metadata invalidated the source")
	}
	wrong := s
	wrong.Project = "proj-b"
	verify(wrong, a, false)
	wrong = s
	wrong.Token = strings.Repeat("2", 32)
	verify(wrong, a, false)
	other := a
	other.Path = "other.go"
	verify(s, other, false)
	other = a
	other.SHA = "conflict"
	verify(s, other, false)
	other = a
	other.Action = "note"
	if _, err := s.act(ctx, other, "executor"); err == nil {
		t.Fatal("accepted reference as a note")
	}
	verify(s, a, true)
}

func TestProjectMapNoteReceipt(t *testing.T) {
	ctx := context.Background()
	s := researchFixture(t, map[string]string{
		"check.md": "# Review", "index.html": "<main></main>", "base.css": "main {}",
		"main.mjs": "import './view.mjs'", "view.mjs": "export function draw(){}", "data.json": "{}",
	})
	g := navigationGrant{Project: s.Project, Root: s.Root, Token: s.Token}
	note := navigationRequest{Action: "note", Path: "check.md", SHA: s.Files["check.md"].SHA, Conclusion: "已核对文件摘要，未运行"}
	before := s.Revision
	write := func(duplicate bool) {
		t.Helper()
		v, err := s.act(ctx, note, "workspace")
		if err != nil {
			t.Fatal(err)
		}
		r := v.(map[string]any)
		items, _ := r["evidence"].([]surveyEvidence)
		if r["ok"] != true || r["duplicate"] != duplicate || r["revision"] != s.Revision || r["project"] != s.Project ||
			len(items) != 1 || len(s.Evidence) == 0 || items[0] != s.Evidence[0] || items[0].SHA != note.SHA || items[0].Basis == "" ||
			items[0].Conclusion != note.Conclusion || items[0].When == "" || r["files"] != nil {
			t.Fatalf("unexpected note receipt %#v", r)
		}
		full, compact := len(rawJSON(s.review(""))), len(rawJSON(r))
		t.Logf("duplicate=%t, same index in bytes: review=%d, note=%d", duplicate, full, compact)
		if compact*2 >= full {
			t.Fatal("note receipt should omit unrelated index data")
		}
	}
	write(false)
	if s.Revision != before+1 || len(s.Evidence) != 1 {
		t.Fatal("expected one new note")
	}
	other := note
	other.Conclusion = "另一条记录"
	if _, err := s.act(ctx, other, "executor"); err != nil {
		t.Fatal(err)
	}
	cache := t.TempDir()
	if err := navigationSave(cache, s); err != nil {
		t.Fatal(err)
	}
	s, err := navigationIndex(cache, g)
	if err != nil || len(s.Evidence) != 2 {
		t.Fatal("reload", err)
	}
	write(true)
	if s.Revision != before+2 || len(s.Evidence) != 2 {
		t.Fatal("duplicate changed the map")
	}
	v, err := s.act(ctx, navigationRequest{Action: "find"}, "workspace")
	if err != nil {
		t.Fatal(err)
	}
	full := v.(map[string]any)
	if len(full["files"].(map[string]surveyFile)) != 6 || len(full["evidence"].([]surveyEvidence)) != 2 || len(full["needs_check"].(map[string]string)) != 1 {
		t.Fatal("explicit lookup lost files, notes or conflict", full)
	}
}

func TestProjectMapNoteReceiptFailure(t *testing.T) {
	ctx := context.Background()
	s := researchFixture(t, map[string]string{"check.md": "old"})
	g := navigationGrant{Project: s.Project, Root: s.Root, Token: s.Token}
	note := navigationRequest{Action: "note", Path: "check.md", SHA: s.Files["check.md"].SHA}
	if v, err := s.act(ctx, note, "workspace"); err == nil || v != nil {
		t.Fatal("empty note acknowledged", v, err)
	}
	before := s.Revision
	note.Conclusion = "核对入口"
	if err := os.WriteFile(filepath.Join(s.Root, note.Path), []byte("changed"), 0600); err != nil {
		t.Fatal(err)
	}
	v, err := s.act(ctx, note, "workspace")
	if err != nil {
		t.Fatal(err)
	}
	r := v.(map[string]any)
	if r["stale"] != true || r["ok"] == true || r["evidence"] != nil || r["revision"] != before+1 || len(s.Evidence) != 0 {
		t.Fatal("changed file acknowledged as a note", r)
	}
	var call ToolCall
	call.Function.Name = "project_map"
	call.Function.Arguments = string(rawJSON(note))
	rows := mapReceipt(g, "workspace", call, ToolReceipt{Key: "note", Output: string(rawJSON(v))})
	if len(rows) != 1 || rows[0].Action != "stale" || rows[0].Path != note.Path {
		t.Fatal("unexpected stale projection", rows)
	}
}

func TestProjectSurveyResumeRenameConflict(t *testing.T) {
	dir, cache := t.TempDir(), t.TempDir()
	put := func(n, body string) {
		t.Helper()
		file := filepath.Join(dir, n)
		if os.MkdirAll(filepath.Dir(file), 0700) != nil || os.WriteFile(file, []byte(body), 0600) != nil {
			t.Fatal(n)
		}
	}
	put("package.json", `{"main":"src/run.mjs"}`)
	put("src/run.mjs", `import '../view.mjs'; export function start(){}`)
	put("view.mjs", "export function draw(){}")
	put("obsolete/view.mjs", "export function abandoned(){}")
	put("node_modules/vendor/main.mjs", "throw 4")
	put("password.txt", "secret")
	put("src/.env", "secret")
	put("private-key.mjs", "const ignored=1")
	put("private/file.md", "a\x00b")
	out := t.TempDir()
	os.WriteFile(filepath.Join(out, "s.mjs"), []byte("secret"), 0600)
	_ = os.Symlink(out, filepath.Join(dir, "mirror"))
	ctx := context.Background()
	g := navigationGrant{Project: "proj-a", Root: dir, Token: strings.Repeat("0", 32)}
	s, err := navigationIndex(cache, g)
	if err != nil {
		t.Fatal(err)
	}
	if err = s.advance(ctx, 1); err != nil || len(s.Pending) == 0 || s.Files["package.json"].Entry != "src/run.mjs" {
		t.Fatal("checkpoint", err)
	}
	if err = navigationSave(cache, s); err != nil {
		t.Fatal(err)
	}
	resumed, err := navigationIndex(cache, g)
	if err != nil || resumed.Revision != 1 || len(resumed.Pending) != len(s.Pending) {
		t.Fatal("resume", err)
	}
	s = resumed
	scan := func() {
		t.Helper()
		for i := 0; i < 20; i++ {
			if err := s.advance(ctx, 100); err != nil {
				t.Fatal(err)
			}
			if len(s.Pending) == 0 {
				return
			}
		}
		t.Fatal("stuck")
	}
	scan()
	if len(s.Files) != 4 || s.Unread < 1 || s.Skipped < 3 || s.Files["src/run.mjs"].Imports[0] != "view.mjs" {
		t.Fatal("boundary", s)
	}
	note := navigationRequest{Action: "note", Path: "src/run.mjs", SHA: s.Files["src/run.mjs"].SHA, Conclusion: "静态入口不等于最终构建"}
	for _, who := range []string{"workspace", "workspace", "executor"} {
		if who == "executor" {
			note.Conclusion = "当前构建直接使用此入口"
		}
		if _, err = s.act(ctx, note, who); err != nil {
			t.Fatal(err)
		}
	}
	r := s.review("draw")
	if len(s.Evidence) != 2 || len(r["needs_check"].(map[string]string)) != 1 || r["manifest_entries"].(map[string]string)["package.json"] != "src/run.mjs" {
		t.Fatal("evidence", r)
	}
	if err := os.Rename(filepath.Join(dir, "view.mjs"), filepath.Join(dir, "paint.mjs")); err != nil {
		t.Fatal(err)
	}
	scan()
	r = s.review("draw")
	if r["renamed"].(map[string]string)["view.mjs"] != "paint.mjs" || r["unresolved"].(map[string]string)["src/run.mjs"] != "view.mjs" {
		t.Fatal("stale alias", r)
	}
	put("src/run.mjs", `import '../paint.mjs'`)
	note.Action = "verify"
	result, e := s.act(ctx, note, "executor")
	if e != nil || result.(map[string]any)["stale"] != true {
		t.Fatal(result, e)
	}
	scan()
	r = s.review("run")
	if len(r["unresolved"].(map[string]string)) > 0 || r["stale_evidence"] != 2 || len(r["needs_check"].(map[string]string)) > 0 {
		t.Fatal(r)
	}
	note.SHA = s.Files[note.Path].SHA
	result, e = s.act(ctx, note, "executor")
	if e != nil || result.(map[string]any)["verified"] != true {
		t.Fatal(result, e)
	}
	next := g
	next.Token = strings.Repeat("1", 32)
	other, err := navigationIndex(cache, next)
	if err != nil || len(other.Evidence) != 0 || other.Root != dir {
		t.Fatal("isolation")
	}
	b, _ := json.Marshal(s)
	if strings.Contains(string(b), "export function") {
		t.Fatal("source persisted")
	}
}

func TestProjectNavigationGrant(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	m, dir := matrixTestManager(t, nil)
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	root := t.TempDir()
	if os.WriteFile(filepath.Join(root, "index.html"), []byte("ok"), 0600) != nil {
		t.Fatal("html")
	}
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	os.MkdirAll(folder, 0700)
	if e := os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-a"}]}`), 0600); e != nil {
		t.Fatal(e)
	}
	ctx := context.Background()
	args := navigationRequest{Action: "attach", Project: "proj-a", Root: root}
	if _, err := h.projectNavigation(context.WithValue(ctx, conversationCallerKey{}, "model"), rawJSON(args)); err == nil {
		t.Fatal("model grant")
	}
	x, e := h.projectNavigation(ctx, rawJSON(args))
	if e != nil || x.(map[string]any)["files"] != 1 {
		t.Fatal(x, e)
	}
	g, ok := navigationLoad(navigationDir(m.config, "proj-a"), "proj-a")
	if !ok || g.Root != root {
		t.Fatal("missing grant")
	}
	args.Action = "detach"
	if _, e = h.projectNavigation(ctx, rawJSON(args)); e != nil {
		t.Fatal(e)
	}
	if _, ok := navigationLoad(navigationDir(m.config, "proj-a"), "proj-a"); ok {
		t.Fatal("still active")
	}
}
