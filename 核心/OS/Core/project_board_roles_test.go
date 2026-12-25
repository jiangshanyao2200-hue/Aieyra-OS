package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestCodeMapRolesRetainChronology(t *testing.T) {
	for _, first := range []string{"workspace", "executor"} {
		t.Run(first, func(t *testing.T) {
			dir := t.TempDir()
			g := navigationGrant{Token: "bound"}
			s := surveyIndex{Token: g.Token, Files: map[string]surveyFile{}}
			second := "workspace"
			if first == second {
				second = "executor"
			}
			steps := []mapStep{}
			for i := 0; i < 80; i++ {
				role := first
				if i >= 18 {
					role = second
				}
				path := fmt.Sprintf("item%d.go", i)
				steps = append(steps, mapStep{Role: role, At: int64(i + 1), Action: "read_file", Path: path, Receipt: path})
				s.Files[path] = surveyFile{SHA: "example"}
			}
			for _, step := range steps {
				saveMapSteps(dir, g, []mapStep{step})
			}
			saveMapSteps(dir, g, []mapStep{steps[79]})
			stored := boardLog(dir, g.Token).Steps
			if len(stored) != 48 || stored[0].Role != first || stored[47].At != 80 {
				t.Errorf("missing first role in %d stored rows", len(stored))
			}
			for _, compact := range []bool{false, true} {
				board := s.projectBoard(dir, compact)
				limit := 24
				if compact {
					limit = 3
				}
				if len(board.Steps) != limit {
					t.Fatal("wrong window size", len(board.Steps))
				}
				roles := map[string]int{}
				var last int64 = 81
				for _, v := range board.Steps {
					if v.At >= last {
						t.Fatal("not newest first", v.At, last)
					}
					last = v.At
					roles[v.Role]++
				}
				if roles[first] != limit/2 || roles[second] != (limit+1)/2 {
					t.Errorf("imbalanced %v", roles)
				}
				if board.Steps[0].At != 80 {
					t.Error("newest step is not first")
				}
				visible := map[string]bool{}
				for _, n := range board.Nodes {
					visible[n.Path] = true
				}
				if !visible["item17.go"] || !visible["item79.go"] {
					t.Error("one partner's latest indexed file was crowded out")
				}
			}
			s.Token = "other"
			if len(s.projectBoard(dir, false).Steps) != 0 {
				t.Error("old grant was reused")
			}
		})
	}
}

func TestCodeMapRolesSingleSeatUsesFreeSpace(t *testing.T) {
	dir := t.TempDir()
	g := navigationGrant{Token: "one"}
	for i := 0; i < 36; i++ {
		saveMapSteps(dir, g, []mapStep{{Role: "workspace", Receipt: fmt.Sprint(i), At: int64(i)}})
	}
	s := surveyIndex{Token: g.Token}
	if rows := s.projectBoard(dir, false).Steps; len(rows) != 24 || rows[0].At != 35 || rows[23].At != 12 {
		t.Fatalf("window %#v", rows)
	}
}

func TestCodeMapRolesCoverageCounters(t *testing.T) {
	s := surveyIndex{Listed: 11, Skipped: 2, Unread: 1, Invalid: map[string]bool{"gone.go": true}, Pending: []string{"src/"}}
	b := s.projectBoard(t.TempDir(), false)
	var payload map[string]any
	if err := json.Unmarshal(rawJSON(b), &payload); err != nil {
		t.Fatal(err)
	}
	for k, v := range map[string]float64{"listed": 11, "skipped": 2, "unread": 1, "stale": 1, "gaps": 2, "pending": 1} {
		if payload[k] != v {
			t.Errorf("wrong %s = %v", k, payload[k])
		}
	}
}

func TestCodeMapRolesToolboxRequiresSuccessfulReceipt(t *testing.T) {
	var call ToolCall
	call.Function.Name = "toolbox"
	g := navigationGrant{Root: t.TempDir(), Token: "fixture"}
	r := ToolReceipt{Key: "test", Output: string(rawJSON(map[string]any{"ok": true, "path": filepath.Join(g.Root, "file.go"), "start_line": 10}))}
	for _, action := range []string{"open", "list", "call"} {
		call.Function.Arguments = string(rawJSON(map[string]any{"action": action, "name": "read_file", "arguments": map[string]string{"path": "wrong.go"}}))
		raw := string(rawJSON(call))
		rows := mapReceipt(g, "executor", call, r)
		if action == "call" {
			if len(rows) != 1 || rows[0].Path != "file.go" || rows[0].Line != 10 || rows[0].Action != "read_file" {
				t.Fatal(rows)
			}
		} else if len(rows) != 0 {
			t.Errorf("non-call was recorded %#v", rows)
		}
		if raw != string(rawJSON(call)) {
			t.Fatal("original call changed")
		}
	}
	r.Output = string(rawJSON(execFailure("tool_not_assigned", "denied")))
	if got := mapReceipt(g, "executor", call, r); len(got) > 0 {
		t.Fatal(got)
	}
}

func TestCodeMapRolesProbeUsesResolvedMatches(t *testing.T) {
	ctx := context.Background()
	root := t.TempDir()
	s := surveyIndex{Project: "proj-a", Token: "bound", Root: root, readContent: true}
	g := navigationGrant{Root: root, Project: s.Project, Token: s.Token}
	for _, name := range []string{"first.mjs", "second.mjs"} {
		if err := os.WriteFile(filepath.Join(root, name), []byte("// example\nconst HiddenMaterial = 1"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	if err := s.advance(ctx, 96); err != nil {
		t.Fatal(err)
	}
	req := navigationRequest{Action: "probe", ResearchOptions: ResearchOptions{Terms: []string{"HiddenMaterial"}, Snippets: true}}
	out, err := s.probe(ctx, req)
	if err != nil {
		t.Fatal(err)
	}
	var call ToolCall
	call.Function.Name = "project_map"
	call.Function.Arguments = string(rawJSON(req))
	r := ToolReceipt{Key: "sample", Output: string(rawJSON(out))}
	rows := mapReceipt(g, "workspace", call, r)
	if len(rows) != 2 || rows[1].Path != "first.mjs" || rows[0].Path != "second.mjs" || rows[0].Line != 2 || rows[0].Count != 2 || rows[1].Receipt != rows[0].Receipt {
		t.Errorf("expected the two actual matches in storage order, got %#v", rows)
	}
	if strings.Contains(string(rawJSON(rows)), "HiddenMaterial") {
		t.Fatal("content in map")
	}
	call.Function.Arguments = string(rawJSON(map[string]any{"action": "call", "name": "project_map", "arguments": req}))
	call.Function.Name = "toolbox"
	nested := mapReceipt(g, "workspace", call, r)
	if len(nested) != 2 || nested[0].Receipt != rows[0].Receipt {
		t.Errorf("missing resolved toolbox matches: %#v", nested)
	}
	for _, payload := range []string{`{"error":"not available"}`, `{"ok":false}`, `{"state":"failed","error":{"code":"denied"}}`} {
		if rows := mapReceipt(g, "workspace", call, ToolReceipt{Key: "bad", Output: payload}); len(rows) != 0 {
			t.Errorf("failed call recorded %#v", rows)
		}
	}
}

func TestCodeMapRolesProbeNeverProjectsQuery(t *testing.T) {
	var call ToolCall
	call.Function.Name = "project_map"
	call.Function.Arguments = `{"action":"probe","paths":["unverified.js"]}`
	g := navigationGrant{Root: t.TempDir(), Token: "example"}
	r := ToolReceipt{Key: "a", Output: `{"matches":[]}`}
	got := mapReceipt(g, "executor", call, r)
	if len(got) != 1 || got[0].Path != "" || got[0].Count != 0 {
		t.Errorf("request became a hit %#v", got)
	}
	r.Output = `{"matches":[{"path":"../outside.go"},{"path":"config.secret.go"},{"path":"ok.go","line":42},{"path":"ok.go","line":50},{"path":"notes/private_key.md"}]}`
	got = mapReceipt(g, "executor", call, r)
	if len(got) != 1 || got[0].Path != "ok.go" || got[0].Line != 42 || got[0].Count != 1 {
		t.Errorf("unsafe match projection %#v", got)
	}
	rows := []map[string]any{}
	for i := 0; i < 23; i++ {
		rows = append(rows, map[string]any{"path": fmt.Sprintf("bounded%d.go", i)})
	}
	r.Output = string(rawJSON(map[string]any{"matches": rows}))
	got = mapReceipt(g, "executor", call, r)
	if len(got) != 6 || got[5].Path != "bounded0.go" || got[5].Count != 23 {
		t.Errorf("unbounded matches %#v", got)
	}
}

func TestCodeMapRolesContinueWithCursor(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	m, dir := matrixTestManager(t, nil)
	h, _ := openCoreLinkHome(t, m.config, dir)
	root := t.TempDir()
	for i := 0; i < 99; i++ {
		if err := os.WriteFile(filepath.Join(root, fmt.Sprintf("f%d.go", i)), []byte("package sample"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	if err := os.MkdirAll(folder, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-a"}]}`), 0600); err != nil {
		t.Fatal(err)
	}
	args := navigationRequest{Action: "attach", Project: "proj-a", Root: root}
	rpc := func() any {
		t.Helper()
		x, err := h.projectNavigation(context.Background(), rawJSON(args))
		if err != nil {
			t.Fatal(err)
		}
		return x
	}
	rpc()
	args.Action = "board"
	b := rpc().(boardData)
	if b.Pending == 0 {
		t.Fatal("fixture needs a pending batch")
	}
	args.Cursor = b.Stamp
	if x := rpc().(map[string]any); x["unchanged"] != true {
		t.Fatal("plain cursor must not advance")
	}
	args.Operation = "continue"
	for i := 0; i < 8 && b.Pending > 0; i++ {
		next, ok := rpc().(boardData)
		if !ok || next.Pending >= b.Pending || next.Revision <= b.Revision {
			t.Fatal("continuation with current cursor was lost")
		}
		b = next
		args.Cursor = b.Stamp
	}
	if b.Files != 99 || b.Pending != 0 {
		t.Fatalf("incomplete %d, pending %d", b.Files, b.Pending)
	}
	var payload map[string]any
	if err := json.Unmarshal(rawJSON(b), &payload); err != nil {
		t.Fatal(err)
	}
	for k, v := range map[string]float64{"listed": 99, "skipped": 0, "unread": 0, "stale": 0} {
		if payload[k] != v {
			t.Errorf("unexpected %s = %v", k, payload[k])
		}
	}
	if x, ok := rpc().(map[string]any); !ok || x["unchanged"] != true {
		t.Fatal("completed index should not restart or redraw")
	}
}

func BenchmarkCodeMapRolesDesktop(b *testing.B) {
	dir := b.TempDir()
	s := surveyIndex{Files: map[string]surveyFile{}, Token: "t"}
	for i := range 6000 {
		name := fmt.Sprintf("src/f%04d.mjs", i)
		s.Files[name] = surveyFile{SHA: "sample", Imports: []string{fmt.Sprintf("src/f%04d.mjs", i/3)}}
	}
	b.ReportAllocs()
	b.ResetTimer()
	for b.Loop() {
		if n := len(s.projectBoard(dir, false).Nodes); n != 48 {
			b.Fatal(n)
		}
	}
}
