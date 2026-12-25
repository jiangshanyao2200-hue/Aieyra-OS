package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"path/filepath"
	"strings"
	"testing"
)

func TestOperationsCompactContracts(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	full := []ToolDefinition{PlanToolDefinition(), TerminalToolDefinition(), ImageToolDefinition(), operationsCanvasDefinition(), matrixWorkDefinition()}
	original := string(rawJSON(full))
	slim := opsCompactDefinitions(full)
	if original != string(rawJSON(full)) || len(slim) != len(full) || len(rawJSON(slim)) > len(original)*75/100 {
		t.Fatal("schema ownership or budget")
	}
	var clearNotes func(any)
	clearNotes = func(v any) {
		switch x := v.(type) {
		case map[string]any:
			if _, ok := x["description"].(string); ok {
				delete(x, "description")
			}
			for _, child := range x {
				clearNotes(child)
			}
		case []any:
			for _, child := range x {
				clearNotes(child)
			}
		}
	}
	structural := func(d ToolDefinition) string {
		var v any
		if json.Unmarshal(rawJSON(d), &v) != nil {
			t.Fatal("cannot decode definition")
		}
		clearNotes(v)
		return string(rawJSON(v))
	}
	for i, d := range full {
		if structural(d) != structural(slim[i]) {
			t.Fatalf("changed contract %s", d.Name)
		}
	}
	if string(rawJSON(slim)) != string(rawJSON(opsCompactDefinitions(full))) {
		t.Fatal("unstable projection")
	}
}

func TestOperationsGuideRespectsGrants(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	for _, tool := range []string{"update_plan", "apply_patch", "terminal", "view_image", "operations_canvas"} {
		ctx := context.WithValue(context.Background(), programAgentCreateKey{}, "operations")
		if _, err := opsGuide(WithToolPermissions(ctx, []string{}), tool); err == nil {
			t.Fatal("unassigned guide", tool)
		}
		info, err := opsGuide(WithToolPermissions(ctx, []string{tool}), tool)
		if err != nil || info.(map[string]any)["name"] != tool || len(info.(map[string]any)["manual"].(string)) < 40 {
			t.Fatal(tool, err)
		}
	}
	if _, err := opsGuide(context.Background(), "../private"); err == nil {
		t.Fatal("arbitrary guide")
	}
}

func TestOperationsSingleCommitAndProjection(t *testing.T) {
	cfg := filepath.Join(t.TempDir(), "config.json")
	call := func(r opsRequest, desktop, success bool) map[string]any {
		t.Helper()
		got, err := operationsCanvas(context.Background(), cfg, rawJSON(r), desktop, func() error { return nil })
		if (err == nil) != success {
			t.Fatalf("%s %v", r.Action, err)
		}
		if !success {
			return nil
		}
		return got.(map[string]any)
	}
	rev := 0
	create := opsRequest{Action: "setup_server", Name: "运维监测", Revision: &rev}
	call(opsRequest{Action: "setup_server", Project: "new-api", Name: "不能混用", Revision: &rev}, false, false)
	call(opsRequest{Action: "setup_server", Name: "NEW API 运营", Revision: &rev}, false, false)
	reply := call(create, false, true)
	id := reply["project_id"].(string)
	b := reply["board"].(*opsBoard)
	if b.Revision != 1 || len(b.Projects) != 1 || b.Projects[0].ID != id || len(b.Projects[0].Widgets) != 4 || reply["pending"] != "attach" || reply["requires_user"] != true {
		t.Fatal("incomplete setup")
	}
	call(create, false, false)
	rev = 1
	call(create, false, false)
	call(opsRequest{Action: "read", Project: "missing"}, false, false)
	scoped := call(opsRequest{Action: "read", Project: id}, false, true)
	if strings.Contains(string(rawJSON(scoped)), "new-api") || len(scoped["board"].(*opsBoard).Projects) != 1 {
		t.Fatal("unrelated project returned")
	}
	whole := call(opsRequest{Action: "read"}, true, true)["board"].(*opsBoard)
	if whole.Revision != 1 || len(whole.Projects) != 2 {
		t.Fatal("partial state persisted")
	}
}
func TestOperationsRevokeDuringSetup(t *testing.T) {
	cfg := filepath.Join(t.TempDir(), "config.json")
	n := 0
	_, err := operationsCanvas(context.Background(), cfg, []byte(`{"action":"setup_server","revision":0,"name":"巡检"}`), false, func() error {
		n++
		if n >= 2 {
			return errors.New("revoked")
		}
		return nil
	})
	if err == nil {
		t.Fatal("late revoke ignored")
	}
	got, err := operationsCanvas(context.Background(), cfg, []byte(`{"action":"read"}`), true, nil)
	if err != nil || got.(map[string]any)["board"].(*opsBoard).Revision != 0 {
		t.Fatal("write despite revoke")
	}
}
