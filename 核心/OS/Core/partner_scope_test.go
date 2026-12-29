package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// Worker-only fixtures start after the dispatcher. First prove the public
// entry refuses the same message. TestPartnerScope and TestVeraProgramGateway
// independently exercise the actual leaders, origin checks and tool routing.
func programTaskFixture(t *testing.T, h *WorkspaceHost, program string, args map[string]any) (any, error) {
	t.Helper()
	ctx := context.Background()
	direct, err := h.conversationCall(ctx, rawJSON(args))
	if program != "executor" && program != "workstation" && program != "center_lab" {
		return direct, err
	}
	if err == nil || !strings.Contains(err.Error(), partnerLead(program)) {
		t.Fatalf("public entry for %q: %v", program, err)
	}
	cm, err := h.conversationManager()
	if err != nil {
		return nil, err
	}
	id, request, text := args["id"].(string), args["request_id"].(string), args["message"].(string)
	session, err := cm.Status(cm.owner, id)
	if err != nil {
		return nil, err
	}
	if session.Spec.ProfileID != programContactID(program) {
		t.Fatal("wrong worker")
	}
	leader := portableHash("fixture", partnerLead(program))
	origin := conversationLinkOrigin{Scope: leader, From: leader, Generation: 1, Hops: 1, Kind: "message"}
	ctx = context.WithValue(ctx, conversationLinkOriginKey{}, origin)
	return cm.sendGenerationScoped(ctx, cm.owner, id, request, text, taskMessageHash(text), session.Generation, nil)
}

func TestPartnerScope(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	var requests atomic.Int32
	ready, release := make(chan struct{}, 4), make(chan struct{})
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		ready <- struct{}{}
		select {
		case <-release:
			fixtureAnswer(w, "pair", "separate-receipt", nil)
		case <-r.Context().Done():
		}
	})
	h, home := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	var released bool
	defer func() {
		if !released {
			close(release)
		}
	}()
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	if e := os.MkdirAll(folder, 0700); e != nil {
		t.Fatal(e)
	}
	if e := os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-a"},{"id":"proj-b"}]}`), 0600); e != nil {
		t.Fatal(e)
	}
	call := func(v map[string]any) (any, error) { return h.conversationCall(context.Background(), rawJSON(v)) }
	open := func(name, key, value string) string {
		t.Helper()
		x, err := call(map[string]any{"action": "program_open", "program": name, key: value})
		if err != nil {
			t.Fatal(err)
		}
		row := x.(map[string]any)
		if row["session"] == nil {
			t.Fatal("missing session", name)
		}
		return row["session"].(map[string]any)["id"].(string)
	}
	home.mu.Lock()
	homeID := home.state.ID
	home.mu.Unlock()
	vera := open("workstation", "home_session", homeID)
	aria, mira := open("executor", "project_id", "proj-a"), open("workspace", "project_id", "proj-a")
	if vera == mira || aria == mira || aria != open("executor", "project_id", "proj-a") || aria == open("executor", "project_id", "proj-b") || mira == open("workspace", "project_id", "") {
		t.Fatal("scope collision")
	}
	if _, e := call(map[string]any{"action": "program_open", "program": "workspace", "project_id": "proj-missing"}); e == nil {
		t.Fatal("unknown project")
	}
	if _, e := call(map[string]any{"action": "send", "id": aria, "request_id": "other", "message": "reject", "project_id": "proj-b"}); e == nil {
		t.Fatal("cross project")
	}
	if requests.Load() != 0 {
		t.Fatal("opening started work")
	}
	start := func(id string) AgentRecord {
		t.Helper()
		x, e := call(map[string]any{"action": "send", "id": id, "request_id": "joint", "message": "working", "project_id": "proj-a"})
		if e != nil {
			t.Fatal(e)
		}
		return x.(AgentRecord)
	}
	for _, p := range []map[string]any{{"id": aria, "project_id": "proj-a"}, {"id": vera, "home_session": homeID}, {"id": open("center_lab", "program", "center_lab")}} {
		for _, action := range []string{"send", "greet", "retry_chat"} {
			p["action"], p["message"], p["request_id"] = action, "reject", "manual"
			if _, err := call(p); err == nil {
				t.Fatal("assistant allowed a user request", action)
			}
		}
	}
	b := start(mira)
	cm, _ := h.conversationManager()
	if _, err := call(map[string]any{"action": "send", "id": open("workspace", "project_id", "proj-b"), "project_id": "proj-b", "message": "clone", "request_id": "clone"}); err == nil {
		t.Fatal("second observer admitted")
	}
	run := &portableRun{manager: cm, record: b, program: "workspace", scope: "project/proj-a"}
	ctx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{program: "workspace", manager: cm, record: b})
	dispatch := func(project, binding, key, brief string) (AgentRecord, error) {
		row, err := run.codingDispatch(ctx, rawJSON(map[string]any{"action": "dispatch", "project_id": project, "binding": binding, "request_id": key, "brief": brief}))
		if err != nil {
			return AgentRecord{}, err
		}
		r, err := cm.Status(cm.owner, open("executor", "project_id", project))
		if err == nil && row.(map[string]any)["generation"] != r.Generation {
			t.Error("incorrect worker generation")
		}
		return r, err
	}
	a, err := dispatch("proj-a", "", "joint", "verify A")
	if err != nil || a.ID != aria {
		t.Fatal("dispatch", err)
	}
	if _, err = dispatch("proj-a", "", "second", "duplicate work"); err == nil {
		t.Fatal("busy worker received another task")
	}
	if _, err = dispatch("proj-a", "", "joint", "changed"); err == nil {
		t.Fatal("request collision")
	}
	if _, err = dispatch("proj-b", "", "joint", "verify B"); err == nil {
		t.Fatal("unbound project")
	}
	dirB := t.TempDir()
	if _, err = h.projectNavigation(context.Background(), rawJSON(map[string]any{"action": "attach", "project_id": "proj-b", "root": dirB})); err != nil {
		t.Fatal(err)
	}
	grant, ok := navigationLoad(navigationDir(m.config, "proj-b"), "proj-b")
	if !ok {
		t.Fatal("missing directory grant")
	}
	second, err := dispatch("proj-b", navigationBinding(grant), "joint", "verify B")
	if err != nil || second.ID == aria || second.Spec.Workdir == a.Spec.Workdir {
		t.Fatal("worker isolation", err)
	}
	if _, err = dispatch("proj-b", "old-binding", "joint", "verify B"); err == nil {
		t.Fatal("stale grant")
	}
	if _, err = run.codingDispatch(ctx, json.RawMessage(`{"action":"task_cancel","request_id":"joint","generation":88}`)); err == nil {
		t.Fatal("stale generation")
	}
	if _, err = run.codingDispatch(ctx, json.RawMessage(`{"action":"task_result","request_id":"other","generation":1}`)); err == nil {
		t.Fatal("unowned request")
	}
	rows, e := run.codingProjects(ctx, "proj-a")
	if e != nil || len(rows) != 2 || rows[0].Request != "joint" || rows[1].Request != "joint" {
		t.Fatal("worker catalogue", e, rows)
	}
	for range 3 {
		select {
		case <-ready:
		case <-time.After(10 * time.Second):
			t.Fatal("no simultaneous requests", requests.Load())
		}
	}
	if repeated, err := dispatch("proj-a", "", "joint", "verify A"); err != nil || repeated.Generation != a.Generation {
		t.Fatal("duplicate generation")
	}
	cancel := func(g int) error {
		_, e := call(map[string]any{"action": "cancel", "id": aria, "generation": g, "project_id": "proj-a"})
		return e
	}
	if cancel(0) == nil || cancel(a.Generation+1) == nil {
		t.Fatal("stale cancellation allowed")
	}
	if err := cancel(a.Generation); err != nil {
		t.Fatal(err)
	}
	peer, err := cm.Status(cm.owner, second.ID)
	if err != nil || !activeAgent(peer.State) {
		t.Fatal("another project stopped", err)
	}
	other, e := cm.Status(cm.owner, mira)
	if e != nil || !activeAgent(other.State) || other.Generation != b.Generation {
		t.Fatal("sibling changed", e, other.State)
	}
	close(release)
	released = true
	deadline := time.Now().Add(10 * time.Second)
	for time.Now().Before(deadline) {
		other, _ = cm.Status(cm.owner, mira)
		if !activeAgent(other.State) {
			break
		}
		time.Sleep(time.Millisecond * 15)
	}
	if other.Result != "separate-receipt" || requests.Load() != 3 {
		t.Fatal("receipt", other.State, other.Error, requests.Load())
	}
	if open("workspace", "project_id", "proj-a") != mira || requests.Load() != 3 {
		t.Fatal("reopen started a run")
	}
}

func TestCodingDispatchTaskResultProgressAndActivityBrief(t *testing.T) {
	// 1. activityPreview prioritizes custom brief/description for link & general tools,
	//    while privacy-locked tools (settings/browser/operations_canvas) never echo raw briefs.
	dispatchCall := ToolCall{ID: "c1", Function: FunctionCall{Name: "link", Arguments: `{"action":"dispatch","brief":"在桌面创建鹈鹕骑自行车动画 HTML"}`}}
	if got := activityPreview(dispatchCall, "c1", ""); got.Action != "dispatch" || !strings.Contains(got.Title, "在桌面创建鹈鹕骑自行车动画 HTML") {
		t.Fatalf("unexpected dispatch preview: %+v", got)
	}
	pollCall := ToolCall{ID: "c2", Function: FunctionCall{Name: "link", Arguments: `{"action":"task_result","request_id":"req-1","generation":1}`}}
	if got := activityPreview(pollCall, "c2", ""); got.Action != "task_result" || got.Title != "等待执行结果" {
		t.Fatalf("unexpected task_result preview: %+v", got)
	}
	cmdCall := ToolCall{ID: "c3", Function: FunctionCall{Name: "exec_command", Arguments: `{"cmd":"dir","brief":"查看桌面目录现有文件"}`}}
	if got := activityPreview(cmdCall, "c3", ""); got.Title != "查看桌面目录现有文件" {
		t.Fatalf("unexpected brief-first exec preview: %+v", got)
	}
	settingsCall := ToolCall{ID: "c4", Function: FunctionCall{Name: "settings", Arguments: `{"action":"apply","brief":"SECRET_API_KEY_123"}`}}
	if got := activityPreview(settingsCall, "c4", ""); got.Title != "" || strings.Contains(got.Title, "SECRET") {
		t.Fatalf("settings leaked brief: %+v", got)
	}
	browserCall := ToolCall{ID: "c5", Function: FunctionCall{Name: "browser", Arguments: `{"action":"navigate","brief":"https://secret.invalid/token"}`}}
	if got := activityPreview(browserCall, "c5", ""); got.Title != "" {
		t.Fatalf("browser leaked brief: %+v", got)
	}

	// 2. While Aria is running, codingDispatch(task_result) returns structured progress telemetry.
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	ready, release := make(chan struct{}, 4), make(chan struct{})
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		ready <- struct{}{}
		select {
		case <-release:
			fixtureAnswer(w, "pair", "done-receipt", nil)
		case <-r.Context().Done():
		}
	})
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	defer close(release)

	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	if e := os.MkdirAll(folder, 0700); e != nil {
		t.Fatal(e)
	}
	if e := os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-p"}]}`), 0600); e != nil {
		t.Fatal(e)
	}
	call := func(v map[string]any) any {
		t.Helper()
		x, err := h.conversationCall(context.Background(), rawJSON(v))
		if err != nil {
			t.Fatal(err)
		}
		return x
	}
	mira := call(map[string]any{"action": "program_open", "program": "workspace", "project_id": "proj-p"}).(map[string]any)["session"].(map[string]any)["id"].(string)
	aria := call(map[string]any{"action": "program_open", "program": "executor", "project_id": "proj-p"}).(map[string]any)["session"].(map[string]any)["id"].(string)
	b := call(map[string]any{"action": "send", "id": mira, "request_id": "turn-1", "message": "go", "project_id": "proj-p"}).(AgentRecord)
	cm, _ := h.conversationManager()
	run := &portableRun{manager: cm, record: b, program: "workspace", scope: "project/proj-p"}
	ctx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{program: "workspace", manager: cm, record: b})
	dispatched, err := run.codingDispatch(ctx, rawJSON(map[string]any{"action": "dispatch", "project_id": "proj-p", "request_id": "pelican-1", "brief": "画鹈鹕骑自行车"}))
	if err != nil {
		t.Fatal(err)
	}
	gen := dispatched.(map[string]any)["generation"].(int)
	for range 2 {
		select {
		case <-ready:
		case <-time.After(10 * time.Second):
			t.Fatal("workers did not start")
		}
	}
	// Backdate runStarted > 95s and seed a safe completed activity step on Aria.
	cm.mu.Lock()
	ariaJob := cm.jobs[aria]
	ariaJob.runStarted.Store(time.Now().Add(-100 * time.Second).UnixMilli())
	if ariaJob.activity == nil {
		ariaJob.activity = newAgentActivityCache()
	}
	act := ariaJob.activity
	cm.mu.Unlock()
	act.mu.Lock()
	act.put(AgentActivity{ID: "step-1", Generation: gen, Tool: "exec_command", Title: "检查桌面目录", State: "completed"})
	act.mu.Unlock()

	res, err := run.codingDispatch(ctx, rawJSON(map[string]any{"action": "task_result", "project_id": "proj-p", "request_id": "pelican-1", "generation": gen, "timeout_ms": 0}))
	if err != nil {
		t.Fatal(err)
	}
	row := res.(map[string]any)
	progress, ok := row["progress"].(map[string]any)
	if !ok {
		t.Fatalf("missing progress on running task_result: %+v", row)
	}
	if progress["tool_count"] != 1 {
		t.Fatalf("expected tool_count=1, got %+v", progress)
	}
	if elapsed, _ := progress["elapsed_s"].(int); elapsed < 90 {
		t.Fatalf("expected elapsed_s >= 90, got %+v", progress)
	}
	if hint, _ := progress["wait_hint"].(string); !strings.Contains(hint, "深度思考") {
		t.Fatalf("expected long-running Chinese wait_hint, got %q", hint)
	}
	lastStep, _ := progress["last_step"].(map[string]any)
	if lastStep["title"] != "检查桌面目录" {
		t.Fatalf("expected last_step brief preserved, got %+v", lastStep)
	}
	// Verify dispatch returns natural handoff and WaitUntil wakes immediately on completion.
	handoffText, _ := dispatched.(map[string]any)["handoff"].(string)
	if strings.TrimSpace(handoffText) == "" {
		t.Fatalf("expected dispatch to include default handoff cue, got %+v", dispatched)
	}
	waitDone := make(chan AgentRecord, 1)
	go func() {
		rec, err := cm.WaitUntil(context.Background(), cm.owner, aria, 5*time.Minute)
		if err == nil {
			waitDone <- rec
		}
	}()
	// Cancel Aria while WaitUntil is blocking — WaitUntil must wake immediately (<2s) without waiting 5m.
	if err := cm.CancelGeneration(cm.owner, aria, gen); err != nil {
		t.Fatal(err)
	}
	select {
	case got := <-waitDone:
		if got.State != "cancelled" {
			t.Fatalf("expected cancelled after WaitUntil wake, got %s", got.State)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("WaitUntil did not wake immediately after worker cancellation")
	}
}
