// AI-CHAIN: workspace.canvas -> core.rpc | Single-turn project review receipt and cancellation. | partners | partners.controls
package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestProjectPlanReview(t *testing.T) {
	for _, scenario := range []string{"finish", "cancel", "pause", "changed", "reauthorize"} {
		t.Run(scenario, func(t *testing.T) {
			ready, release := make(chan struct{}, 1), make(chan struct{})
			var calls atomic.Int32
			h := planTestHost(t, func(w http.ResponseWriter, r *http.Request) {
				var req struct {
					Input any
					Tools []ToolDefinition
				}
				if e := json.NewDecoder(r.Body).Decode(&req); e != nil {
					t.Error(e)
				}
				if !strings.Contains(string(rawJSON(req.Input)), "核对归档范围") || len(req.Tools) > 0 {
					t.Error("not a scoped no-tool request")
				}
				calls.Add(1)
				select {
				case ready <- struct{}{}:
				default:
				}
				select {
				case <-release:
					fixtureAnswer(w, "project_review", "已核对计划，缺少归档日期。", nil)
				case <-r.Context().Done():
				}
			})
			call := func(a projectPlanAction) projectSheet { t.Helper(); return planCall(t, h, "proj-a", a) }
			defer func() {
				select {
				case <-release:
				default:
					close(release)
				}
			}()
			zero, one := 0, 1
			call(projectPlanAction{Operation: "record", ID: "user-request", Section: "request", Expected: &zero, Text: "核对归档范围"})
			a := projectPlanAction{Operation: "review", ID: "review-1", Expected: &one}
			nav := func(action, binding, root string) string {
				t.Helper()
				info, e := h.projectNavigation(context.Background(), rawJSON(navigationRequest{Project: "proj-a", Action: action, Binding: binding, Root: root}))
				if e != nil {
					t.Fatal(e)
				}
				return info.(map[string]any)["binding"].(string)
			}
			if scenario == "reauthorize" {
				grant := nav("attach", "", t.TempDir())
				if v := call(a); !v.Conflict || calls.Load() != 0 {
					t.Fatal("stale review accepted")
				}
				a.Binding = grant
			}
			v := call(a)
			if v.Review == nil || !v.Review.pending() {
				t.Fatal(v)
			}
			cm, _ := h.conversationManager()
			select {
			case <-ready:
			case <-time.After(7 * time.Second):
				r, e := cm.Status(cm.owner, v.Review.Agent)
				t.Fatalf("no request %s %s %v", r.State, r.Error, e)
			}
			if !call(a).Replayed {
				t.Fatal("duplicate")
			}
			if scenario == "reauthorize" {
				next := nav("allow_content", a.Binding, "")
				if nav("restrict_content", next, "") == a.Binding {
					t.Fatal("stale permission")
				}
			}
			if scenario == "changed" {
				call(projectPlanAction{Operation: "record", ID: "different", Expected: &one, Section: "request", Text: "只保留本月"})
			}
			if scenario == "cancel" || scenario == "pause" {
				call(projectPlanAction{Operation: scenario, ID: a.ID})
			}
			close(release)
			r, e := cm.Wait(context.Background(), cm.owner, v.Review.Agent, 12000)
			if e != nil || activeAgent(r.State) || calls.Load() != 1 {
				t.Fatal(e, r.State, calls.Load())
			}
			got := call(projectPlanAction{Operation: "status", ID: a.ID})
			want := map[string]string{"finish": "completed", "cancel": "cancelled", "pause": "paused", "changed": "superseded", "reauthorize": "superseded"}[scenario]
			if got.Review.State != want || (got.Sections["review"].Text != "") != (scenario == "finish") {
				t.Fatal(want, got.Review.State, r.State, r.Error)
			}
			if scenario == "finish" {
				rev := got.Revision
				changed := call(projectPlanAction{Operation: "record", Section: "request", Expected: &rev, Text: "核对另一个范围", ID: "new-user-input"})
				if changed.Review.State != "superseded" || changed.Sections["review"].Text != "" || len(call(projectPlanAction{Operation: "history"}).History) != 3 {
					t.Fatal("stale review in current plan", changed)
				}
			}
			if !call(a).Replayed || calls.Load() != 1 {
				t.Fatal("restarted after receipt")
			}
			if scenario == "pause" || scenario == "cancel" {
				a.ID = "fresh-approval"
				v = call(a)
				r, e = cm.Wait(context.Background(), cm.owner, v.Review.Agent, 12000)
				if e != nil || activeAgent(r.State) || r.Error != "" || calls.Load() != 2 || call(projectPlanAction{Operation: "read"}).Review.State != "completed" {
					t.Fatal("new approval failed", e, r.State, r.Error)
				}
				if !call(a).Replayed || calls.Load() != 2 {
					t.Fatal("new approval replay")
				}
			}
		})
	}
}

func TestProjectPlanReviewReplayRejectsMismatchedRevisionOrBinding(t *testing.T) {
	h := planTestHost(t, func(w http.ResponseWriter, r *http.Request) {
		fixtureAnswer(w, "project_review_fp", "核对完成", nil)
	})
	call := func(a projectPlanAction) projectSheet { t.Helper(); return planCall(t, h, "proj-a", a) }
	zero, one, two := 0, 1, 2
	call(projectPlanAction{Operation: "record", ID: "req-1", Section: "request", Expected: &zero, Text: "初始范围"})
	first := call(projectPlanAction{Operation: "review", ID: "rev-id-1", Expected: &one})
	if first.Review == nil {
		t.Fatal("expected review stamp")
	}
	cm, _ := h.conversationManager()
	if _, err := cm.Wait(context.Background(), cm.owner, first.Review.Agent, 10000); err != nil {
		t.Fatal(err)
	}
	// Exact same ID + Expected + Binding replays cleanly.
	exactReplay := call(projectPlanAction{Operation: "review", ID: "rev-id-1", Expected: &one})
	if !exactReplay.Replayed || exactReplay.Conflict {
		t.Fatalf("expected clean replay for identical revision+binding, got %+v", exactReplay)
	}
	// Reusing the same ID with a different Expected revision must report Conflict, not Replayed!
	diffRev := call(projectPlanAction{Operation: "review", ID: "rev-id-1", Expected: &two})
	if !diffRev.Conflict || diffRev.Replayed {
		t.Fatalf("expected conflict when reusing review ID with different revision, got Replayed=%v Conflict=%v", diffRev.Replayed, diffRev.Conflict)
	}
	// Reusing the same ID with a different Binding must also report Conflict, not Replayed!
	diffBinding := call(projectPlanAction{Operation: "review", ID: "rev-id-1", Expected: &one, Binding: "other-binding"})
	if !diffBinding.Conflict || diffBinding.Replayed {
		t.Fatalf("expected conflict when reusing review ID with different binding, got Replayed=%v Conflict=%v", diffBinding.Replayed, diffBinding.Conflict)
	}
}
