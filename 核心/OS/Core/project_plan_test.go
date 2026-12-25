// AI-CHAIN: workspace.canvas -> core.rpc | Project plan revision, provenance and member boundaries. | partners | partners.scope
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
)

func planTestHost(t *testing.T, handler http.HandlerFunc) *WorkspaceHost {
	t.Helper()
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, handler)
	h, _ := openCoreLinkHome(t, m.config, dir)
	t.Cleanup(h.Close)
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	for _, id := range []string{"proj-a", "proj-b"} {
		if e := os.MkdirAll(filepath.Join(folder, "projects", id), 0700); e != nil {
			t.Fatal(e)
		}
	}
	if e := os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-a"},{"id":"proj-b"}]}`), 0600); e != nil {
		t.Fatal(e)
	}
	return h
}

func TestProjectPlanPairedMemberTools(t *testing.T) {
	type obj = map[string]any
	var n atomic.Int32
	ops := []struct {
		args obj
		want string
	}{
		{obj{"action": "open", "name": "link"}, ""},
		{obj{"action": "call", "name": "link", "arguments": obj{"action": "plan", "operation": "read"}}, "precondition-accepted"},
		{obj{"action": "open", "name": "link"}, ""},
		{obj{"action": "call", "name": "link", "arguments": obj{"action": "plan", "operation": "record", "section": "investigation", "text": "independent-observation", "expected_revision": 1, "request_id": "ws-report-1"}}, "model_inference"},
		{},
		{obj{"action": "open", "name": "link"}, ""},
		{obj{"action": "call", "name": "link", "arguments": obj{"action": "plan", "operation": "read", "section": "investigation"}}, "independent-observation"},
		{obj{"action": "open", "name": "link"}, ""},
		{obj{"action": "call", "name": "link", "arguments": obj{"action": "plan", "operation": "record", "section": "delivery", "text": "completed-staging", "expected_revision": 2, "request_id": "ws-commit-1"}}, "completed-staging"},
		{},
	}
	h := planTestHost(t, func(w http.ResponseWriter, r *http.Request) {
		i := int(n.Add(1)) - 1
		payload, _ := io.ReadAll(r.Body)
		var input struct {
			Input []struct{ Type, Output string }
		}
		if json.Unmarshal(payload, &input) != nil {
			t.Error("invalid request")
		}
		if i > 0 && i <= len(ops) && ops[i-1].want != "" {
			var last string
			for _, v := range input.Input {
				if v.Type == "function_call_output" {
					last = v.Output
				}
			}
			if !strings.Contains(last, ops[i-1].want) {
				t.Errorf("%d %.220s", i, last)
			}
		}
		id := fmt.Sprintf("p%d", i)
		if i == 0 || i == 5 {
			if strings.Contains(string(payload), "precondition-accepted") || strings.Contains(string(payload), "independent-observation") {
				t.Error("prefetched source text")
			}
		}
		if i >= len(ops) || ops[i].args == nil {
			fixtureAnswer(w, id, "delivered", nil)
			return
		}
		fixtureAnswer(w, id, "", []any{obj{"type": "function_call", "id": "fc_" + id, "call_id": "call_" + id, "name": "toolbox", "arguments": string(rawJSON(ops[i].args))}})
	})
	zero := 0
	planCall(t, h, "proj-a", projectPlanAction{Operation: "record", Section: "request", Text: "precondition-accepted", ID: "first", Expected: &zero})
	ctx := context.Background()
	for _, prog := range []string{"workspace", "executor"} {
		open, e := h.conversationCall(ctx, rawJSON(obj{"action": "program_open", "program": prog, "project_id": "proj-a"}))
		if e != nil {
			t.Fatal(e)
		}
		id := open.(obj)["session"].(obj)["id"].(string)
		if _, e := programTaskFixture(t, h, prog, obj{"action": "send", "id": id, "project_id": "proj-a", "message": "project plan", "request_id": "plan-" + prog}); e != nil {
			t.Fatal(e)
		}
		cm, _ := h.conversationManager()
		r, e := cm.Wait(ctx, cm.owner, id, 24000)
		if e != nil || r.Error != "" || activeAgent(r.State) {
			t.Fatal(e, r.Error, r.State)
		}
	}
	snap := planCall(t, h, "proj-a", projectPlanAction{Operation: "read"})
	if int(n.Load()) != len(ops) || snap.Revision != 3 || snap.Sections["request"].Text != "precondition-accepted" || snap.Sections["delivery"].Actor != "executor" {
		t.Fatal(n.Load(), snap)
	}
}
func planCall(t *testing.T, h *WorkspaceHost, id string, a projectPlanAction) projectSheet {
	t.Helper()
	result, e := h.projectNavigation(context.Background(), rawJSON(navigationRequest{Project: id, Action: "plan", Plan: a}))
	if e != nil {
		t.Fatal(e)
	}
	return result.(projectSheet)
}
func TestProjectPlanChangedRequirements(t *testing.T) {
	b := projectBook{}
	b.append("canvas", "user", "request", "initial")
	b.append("canvas", "workspace", "investigation", "observations")
	b.append("canvas", "executor", "delivery", "initial actions")
	b.append("canvas", "user", "criteria", "new requirement")
	all := b.view("canvas", projectPlanAction{}, true)
	if all.Route != "recheck_requirements" || all.Sections["request"].NeedsRecheck || !all.Sections["delivery"].NeedsRecheck {
		t.Fatal(all)
	}
	partial := b.view("canvas", projectPlanAction{Section: "investigation"}, false)
	if !partial.Sections["investigation"].NeedsRecheck {
		t.Fatal(partial)
	}
	for _, v := range []struct{ role, section string }{{"workspace", "investigation"}, {"executor", "delivery"}} {
		b.append("canvas", v.role, v.section, "refreshed")
	}
	if b.view("canvas", projectPlanAction{}, false).Route != "single" {
		t.Fatal("did not clear stale state")
	}
}

func TestProjectPlanNoFolder(t *testing.T) {
	h := planTestHost(t, nil)
	call := func(a projectPlanAction) projectSheet { return planCall(t, h, "proj-a", a) }
	zero, one, two := 0, 1, 2
	a := projectPlanAction{Operation: "record", ID: "req-1", Section: "request", Expected: &zero, Text: "先写需求，暂不建目录"}
	if v := call(a); v.Revision != 1 || v.Sections["request"].Authority != "user_quote" {
		t.Fatal(v)
	}
	if !call(a).Replayed {
		t.Fatal("duplicate write")
	}
	a.ID = "req-2"
	a.Text = "只做本地版本"
	if !call(a).Conflict {
		t.Fatal("stale update")
	}
	ctx := context.Background()
	if _, e := h.projectPlan(ctx, "proj-a", a, "executor"); e == nil {
		t.Fatal("invented user quote")
	}
	a.Expected = &one
	call(a)
	a.Expected = &two
	a.ID = "survey-1"
	a.Section = "investigation"
	a.Text = "待确认推断"
	v, e := h.projectPlan(ctx, "proj-a", a, "workspace")
	if e != nil || v.Sections["investigation"].Authority != "model_inference" || v.Revision != 3 {
		t.Fatal(e, v)
	}
	if v = call(projectPlanAction{Operation: "history"}); len(v.History) != 3 || v.History[2].Text != "先写需求，暂不建目录" {
		t.Fatal(v)
	}
	if planCall(t, h, "proj-b", projectPlanAction{Operation: "read"}).Revision != 0 {
		t.Fatal("cross project")
	}
	if _, e := h.projectNavigation(context.WithValue(ctx, conversationCallerKey{}, "model"), rawJSON(navigationRequest{Action: "plan", Project: "proj-a", Plan: projectPlanAction{Operation: "read"}})); e == nil {
		t.Fatal("model used desktop entry")
	}
	three := 3
	clear := projectPlanAction{Operation: "clear", ID: "clear-1", Expected: &three}
	v = call(clear)
	if v.Revision != 4 || len(v.Sections) != 0 || !call(clear).Replayed || strings.Contains(string(rawJSON(call(projectPlanAction{Operation: "history"}))), "本地版本") {
		t.Fatal(v)
	}
}
