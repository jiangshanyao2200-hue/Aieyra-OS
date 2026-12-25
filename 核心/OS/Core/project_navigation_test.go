package CORE

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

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
