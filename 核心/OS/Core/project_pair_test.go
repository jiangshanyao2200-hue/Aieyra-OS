package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
)

// Loopback model, real paired role declarations, serial tool records and edits.
// The first file is still present, so existence alone cannot pass this test.
func TestProjectSurveyPairedEdit(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	root := t.TempDir()
	put := func(name, src string) {
		t.Helper()
		if e := os.WriteFile(filepath.Join(root, name), []byte(src), 0600); e != nil {
			t.Fatal(e)
		}
	}
	old, current := `{"main":"old.html"}`, `{"main":"main.html"}`
	original, edited := `<main>before-127</main>`, `<main>after-204</main>`
	put("package.json", old)
	put("old.html", original)
	put("main.html", original)
	digest := func(s string) string { return fmt.Sprintf("%x", sha256.Sum256([]byte(s))) }
	type obj = map[string]any
	type step struct {
		name string
		args obj
		want string
	}
	open := func(name string) step { return step{"toolbox", obj{"action": "open", "name": name}, ""} }
	call := func(name string, args obj, expect string) step {
		return step{"toolbox", obj{"action": "call", "name": name, "arguments": args}, expect}
	}
	sendArgs := obj{"action": "send", "to": "Aria", "task_id": "revision", "request_id": "nav-update", "brief": "recheck-entry package.json"}
	send := call("link", sendArgs, "delivered")
	delivery := portableHash("project/proj-a", "Mira", "nav-update")
	check := obj{"action": "verify", "path": "package.json"}
	refPattern := regexp.MustCompile(`map1-[a-f0-9]{32}`)
	entry := filepath.Join(root, "main.html")
	steps := []step{
		{"project_map", obj{"action": "find", "query": "package.json"}, digest(old)},
		{"project_map", obj{"action": "note", "path": "package.json", "sha256": digest(old), "conclusion": "first-entry-candidate"}, "first-entry-candidate"},
		{"project_map", obj{"action": "verify", "path": "package.json", "sha256": digest(old)}, "map1-"},
		open("link"), send, open("link"), send, {},
		open("link"), call("link", obj{"action": "inbox", "state": "delivered"}, "recheck-entry"),
		{"project_map", check, "来源已变更"},
		{"project_map", obj{"action": "survey"}, digest(current)},
		{"project_map", obj{"action": "verify", "path": "package.json", "sha256": digest(current)}, "verified"},
		{"project_map", obj{"action": "verify", "path": "main.html", "sha256": digest(original)}, "verified"},
		open("read_file"), call("read_file", obj{"path": entry}, "before-127"),
		{"edit_file", obj{"path": entry, "old_string": original, "new_string": edited}, "edited"},
		{"project_map", obj{"action": "survey"}, digest(edited)},
		open("link"), call("link", obj{"action": "finish", "delivery_id": delivery, "result": "changed main.html, checked digest"}, "completed"),
		open("link"), call("link", obj{"action": "inbox", "state": "delivered"}, "[]"), {},
	}
	var n atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		i := int(n.Add(1)) - 1
		data, _ := io.ReadAll(r.Body)
		var payload struct {
			Tools []ToolDefinition
			Input []struct{ Type, Output string }
		}
		if e := json.Unmarshal(data, &payload); e != nil {
			t.Error(e)
		}
		id := fmt.Sprintf("map%d", i)
		if i > 0 && i < len(steps) && steps[i-1].name == "" {
			// No manual open yet. The model should see an actionable count
			// without the previous member's prompt, brief or reference.
			if !strings.Contains(string(data), "1 条待核对交接") || !strings.Contains(string(data), delivery) ||
				strings.Contains(string(data), "recheck-entry") || refPattern.Match(data) {
				t.Error("unavailable or overexposed incoming project hint")
			}
		}
		if i > 0 && i <= len(steps) && steps[i-1].want != "" {
			last := ""
			for _, item := range payload.Input {
				if item.Type == "function_call_output" {
					last = item.Output
				}
			}
			if !strings.Contains(last, steps[i-1].want) {
				t.Errorf("step %d missing %q: %.350s", i-1, steps[i-1].want, last)
				fixtureAnswer(w, id, "evidence mismatch", nil)
				return
			}
			switch steps[i-1].want {
			case "map1-":
				sendArgs["reference"] = refPattern.FindString(last)
			case "recheck-entry":
				if strings.Count(last, "recheck-entry") != 1 || !strings.Contains(last, delivery) {
					t.Error("missing or duplicated Link delivery")
				}
				check["reference"] = refPattern.FindString(last)
				if check["reference"] == "" || check["reference"] != sendArgs["reference"] {
					t.Error("Link lost the source reference")
				}
			}
		}
		if i >= len(steps) || steps[i].name == "" {
			fixtureAnswer(w, id, "verified", nil)
			return
		}
		s := steps[i]
		if !slices.ContainsFunc(payload.Tools, func(d ToolDefinition) bool { return d.Name == s.name }) {
			t.Errorf("missing %s at %d", s.name, i)
		}
		fixtureAnswer(w, id, "", []any{obj{"type": "function_call", "id": "fc_" + id, "call_id": "call_" + id, "name": s.name, "arguments": string(rawJSON(s.args))}})
	})
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	if e := os.MkdirAll(filepath.Join(folder, "projects", "proj-a"), 0700); e != nil {
		t.Fatal(e)
	}
	if e := os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-a"}]}`), 0600); e != nil {
		t.Fatal(e)
	}
	ctx := context.Background()
	if _, e := h.projectNavigation(ctx, rawJSON(navigationRequest{Action: "attach", Project: "proj-a", Root: root})); e != nil {
		t.Fatal(e)
	}
	run := func(name string) {
		t.Helper()
		s, e := h.conversationCall(ctx, rawJSON(obj{"action": "program_open", "program": name, "project_id": "proj-a"}))
		if e != nil {
			t.Fatal(e)
		}
		id := s.(obj)["session"].(obj)["id"].(string)
		_, e = programTaskFixture(t, h, name, obj{"action": "send", "id": id, "message": "verify revised entry", "request_id": "case-" + name, "project_id": "proj-a"})
		if e != nil {
			t.Fatal(e)
		}
		cm, _ := h.conversationManager()
		result, e := cm.Wait(ctx, cm.owner, id, 42000)
		if e != nil || activeAgent(result.State) || result.Error != "" {
			t.Fatalf("%s %v %s %v at %d", name, e, result.State, result.Error, n.Load())
		}
	}
	run("workspace")
	readBoard := func() boardData {
		t.Helper()
		board, e := h.projectNavigation(ctx, rawJSON(navigationRequest{Action: "board", Project: "proj-a"}))
		if e != nil {
			t.Fatal(e)
		}
		return board.(boardData)
	}
	observer := readBoard()
	if len(observer.Steps) == 0 || observer.Steps[0].Role != "workspace" || observer.Steps[0].Action != "verify" {
		t.Fatalf("Mira verification missing: %#v", observer.Steps)
	}
	put("package.json", current)
	run("executor")
	if int(n.Load()) != len(steps) {
		t.Fatalf("calls %d", n.Load())
	}
	view := readBoard()
	editedFile := false
	for _, s := range view.Steps {
		if s.Role == "executor" && s.Action == "edit_file" && s.Path == "main.html" && s.After == digest(edited) {
			editedFile = true
		}
	}
	if !editedFile || len(view.Notes) != 0 {
		t.Fatalf("Aria edit or invalidation missing: %#v", view.Steps)
	}
	mail := &portableRun{host: h, scope: "project/proj-a"}
	rows, err := mail.readBriefs()
	if err != nil || len(rows) != 1 || rows[0].ID != delivery || rows[0].State != "completed" || rows[0].Task != "revision" {
		t.Fatalf("missing handoff result: %#v %v", rows, err)
	}
	for file, want := range map[string]string{"old.html": original, "main.html": edited, "package.json": current} {
		data, e := os.ReadFile(filepath.Join(root, file))
		if e != nil || strings.TrimSpace(string(data)) != want {
			t.Fatalf("%s = %s (%v)", file, data, e)
		}
	}
}
