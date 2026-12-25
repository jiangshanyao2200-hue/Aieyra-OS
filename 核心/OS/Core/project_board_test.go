package CORE

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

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
