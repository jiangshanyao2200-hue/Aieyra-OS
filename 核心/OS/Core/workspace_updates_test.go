// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestUpdateFreezeIncludesPrivateConversationAndBlocksNewAdmission; TestUpdateFreezeRetainsNativeManagerAdmissionAndContextCatalog
// Impact: python -B scripts/code-atlas.py show Core/workspace_updates_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestUpdateFreezeIncludesPrivateConversationAndBlocksNewAdmission(t *testing.T) {
	started, release := make(chan struct{}), make(chan struct{})
	var once sync.Once
	defer once.Do(func() { close(release) })
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		close(started)
		select {
		case <-release:
		case <-r.Context().Done():
			return
		}
		fixtureAnswer(w, "reply", "done", nil)
	})
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	v, e := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "create", "request_id": "freeze", "model_id": "local-model"}))
	if e != nil {
		t.Fatal(e)
	}
	r := v.(AgentRecord)
	cm, _ := h.conversationManager()
	if _, e = cm.Send(cm.owner, r.ID, "busy", "work"); e != nil {
		t.Fatal(e)
	}
	select {
	case <-started:
	case <-time.After(5 * time.Second):
		t.Fatal("conversation did not start")
	}
	check := func(want bool) {
		t.Helper()
		v, e := h.freezeForUpdate(true)
		if e != nil || v.(map[string]any)["idle"] != want {
			t.Fatal(v, e)
		}
	}
	check(false)
	once.Do(func() { close(release) })
	if r, e = cm.Wait(context.Background(), cm.owner, r.ID, 5000); e != nil || r.State != "completed" {
		t.Fatal(r.State, e)
	}
	check(true)
	if _, e = cm.Send(cm.owner, r.ID, "late", "must not start"); e == nil {
		t.Fatal("send crossed update handoff")
	}
	if _, e = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "create", "request_id": "late-create", "model_id": "local-model"})); e == nil {
		t.Fatal("create crossed update handoff")
	}
	if _, e = h.freezeForUpdate(false); e != nil {
		t.Fatal(e)
	}
	if cm.admissionFrozen() {
		t.Fatal("conversation did not unfreeze")
	}
}

func TestUpdateFreezeRetainsNativeManagerAdmissionAndContextCatalog(t *testing.T) {
	w := collaborationFixture(t, func(http.ResponseWriter, *http.Request) { t.Error("freeze started a model") }, nil)
	packageHost, e := w.manager.ensurePackageAgentHost(true)
	if e != nil {
		t.Fatal(e)
	}
	v, e := w.host.freezeForUpdate(true)
	if e != nil || v.(map[string]any)["idle"] != true {
		t.Fatal(v, e)
	}
	if !w.manager.admissionFrozen() || !packageHost.admissionFrozen() {
		t.Fatal("manager admission not frozen")
	}
	if _, e = w.manager.ensureWorkboxHost(true); e == nil {
		t.Fatal("new workflow host crossed freeze")
	}
	if _, e = w.host.freezeForUpdate(false); e != nil {
		t.Fatal(e)
	}
	if w.manager.admissionFrozen() || packageHost.admissionFrozen() {
		t.Fatal("manager remained frozen")
	}
}

func TestUpdateToolCanPinUserDecisionToReviewedRelease(t *testing.T) {
	for _, def := range WorkspaceToolDefinitions() {
		if def.Name != "updates" {
			continue
		}
		properties := def.Parameters.(map[string]any)["properties"].(map[string]any)
		for _, name := range []string{"release_id", "review_round", "review_digest", "candidate_digest"} {
			field, ok := properties[name].(map[string]any)
			if !ok || field["type"] != "string" {
				t.Errorf("updates decision must expose %q", name)
			}
		}
		return
	}
	t.Fatal("updates tool missing")
}

// The schema, Matrix dispatcher and the actual local HTTP payload must agree.
// The host checks freshness. The dispatcher must never substitute a newer round.
func TestUpdateToolCanPinRoundAcrossLocalBridge(t *testing.T) {
	service := &SettingsService{}
	bridge := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var outer struct {
			Action    string            `json:"action"`
			Session   string            `json:"session_id"`
			Arguments map[string]string `json:"arguments"`
		}
		if err := json.NewDecoder(r.Body).Decode(&outer); err != nil || outer.Action != "_updates" || outer.Session != "matrix-test" {
			t.Error("invalid update dispatch", err)
			http.Error(w, "bad route", 400)
			return
		}
		_ = json.NewEncoder(w).Encode(outer.Arguments)
	}))
	defer bridge.Close()
	if err := service.SetCommunityBridge(bridge.URL + "/" + strings.Repeat("b", 64)); err != nil {
		t.Fatal(err)
	}
	ws := &Workspace{service: service}
	ws.state.ID = "matrix-test"
	ctx := context.WithValue(context.Background(), workspaceContextKey{}, workspaceContext{workspace: ws, role: WorkspaceMatrix})
	for _, decision := range []string{"defer", "reject", "apply"} {
		args := map[string]string{"action": "decide", "decision": decision, "release_id": "v1", "review_digest": "same", "review_round": "original", "candidate_digest": ""}
		if decision == "apply" {
			args["candidate_digest"] = "validated"
		}
		result := executeWorkspaceTool(ctx, ToolCall{ID: "round", Function: FunctionCall{Name: "updates", Arguments: string(rawJSON(args))}})
		var got map[string]string
		if err := json.Unmarshal(rawJSON(result), &got); err != nil || !reflect.DeepEqual(got, args) {
			t.Fatalf("update references lost in %s: %s", decision, rawJSON(result))
		}
	}
}

func TestUpdateFreezeCoversMediaRunsAndWorkflowAdmission(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model call") })
	h := NewWorkspaceHost(m.config, "", "")
	t.Cleanup(h.Close)

	// 1) Active paid media/Iris run in h.programImageRuns must report idle=false (media_active).
	h.mu.Lock()
	if h.programImageRuns == nil {
		h.programImageRuns = map[string]*programImageRun{}
	}
	h.programImageRuns["media-run-1"] = &programImageRun{}
	h.mu.Unlock()

	res, err := h.freezeForUpdate(true)
	if err != nil {
		t.Fatal(err)
	}
	row := res.(map[string]any)
	if row["idle"] != false || row["reason"] != "media_active" {
		t.Fatalf("freezeForUpdate missed active programImageRuns: %+v", row)
	}
	h.mu.Lock()
	delete(h.programImageRuns, "media-run-1")
	h.mu.Unlock()

	// 2) Active workbox run in workflowRuns must report idle=false (workflow_active).
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	cm.workflowRuns.Store("/tmp/wf-active", workflowRunControl{actor: "u", cancel: func() {}})
	res, err = h.freezeForUpdate(true)
	if err != nil {
		t.Fatal(err)
	}
	row = res.(map[string]any)
	if row["idle"] != false || row["reason"] != "workflow_active" {
		t.Fatalf("freezeForUpdate missed active workflowRuns: %+v", row)
	}
	cm.workflowRuns.Delete("/tmp/wf-active")

	// 3) Once idle, freeze succeeds and blocks new workflow create/run/resume calls.
	res, err = h.freezeForUpdate(true)
	if err != nil {
		t.Fatal(err)
	}
	row = res.(map[string]any)
	if row["idle"] != true || row["frozen"] != true {
		t.Fatalf("expected clean freeze when idle: %+v", row)
	}
	for _, action := range []string{"create", "run", "resume"} {
		if _, err := cm.workflowCall(context.Background(), "actor-1", "mod:example.wf@"+strings.Repeat("a", 64), rawJSON(map[string]any{
			"action":     action,
			"request_id": "req-" + action,
		})); err == nil || !strings.Contains(err.Error(), "更新") {
			t.Fatalf("frozen manager admitted workflow action %q: err=%v", action, err)
		}
	}
	if _, err := h.freezeForUpdate(false); err != nil {
		t.Fatal(err)
	}
}
