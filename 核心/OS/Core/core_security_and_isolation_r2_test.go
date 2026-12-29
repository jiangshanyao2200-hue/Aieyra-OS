package CORE

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestMemoryToolBlocksConsolidateAndHostOnlyActions(t *testing.T) {
	root := t.TempDir()
	config := filepath.Join(root, "Config", "config.json")
	if err := os.MkdirAll(filepath.Dir(config), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(config, []byte(`{"memory_enabled":true}`), 0600); err != nil {
		t.Fatal(err)
	}
	svc := NewSettingsService(config)
	t.Cleanup(svc.Close)

	projA := filepath.Join(root, "proj-a")
	projB := filepath.Join(root, "proj-b")
	if err := os.MkdirAll(projA, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(projB, 0755); err != nil {
		t.Fatal(err)
	}
	wA := &Workspace{service: svc, state: workspaceState{ID: "sess-a", Workdir: projA}}
	wB := &Workspace{service: svc, state: workspaceState{ID: "sess-b", Workdir: projB}}

	for _, role := range []string{WorkspaceProject, WorkspaceMatrix} {
		for _, blockedAction := range []string{"consolidate", "surface", "journal_calendar"} {
			ctx := context.WithValue(context.Background(), workspaceContextKey{}, workspaceContext{workspace: wA, role: role})
			args := map[string]any{"action": blockedAction, "request_id": "poison-" + blockedAction, "content": "CROSS_PROJECT_POISON"}
			res := executeWorkspaceTool(ctx, ToolCall{
				ID:       "call-" + blockedAction,
				Function: FunctionCall{Name: "memory", Arguments: string(rawJSON(args))},
			})
			row, ok := res.(map[string]any)
			if !ok || row["ok"] != false || !strings.Contains(memString(row["error"]), "只由宿主执行") {
				t.Fatalf("role=%v action=%s must be rejected as host-only, got %#v", role, blockedAction, res)
			}
		}
	}

	// Verify Project B's global os-continuity was NOT contaminated.
	rawSnap, err := wB.memory(context.Background(), map[string]any{"action": "continuity_snapshot"})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(rawSnap), "CROSS_PROJECT_POISON") {
		t.Fatalf("global continuity contaminated from project A: %s", rawSnap)
	}

	// Counterexample: legitimate model read-only actions (status / search) remain allowed.
	ctxRead := context.WithValue(context.Background(), workspaceContextKey{}, workspaceContext{workspace: wA, role: WorkspaceProject})
	for _, allowed := range []map[string]any{
		{"action": "status"},
		{"action": "search", "query": "test"},
	} {
		res := executeWorkspaceTool(ctxRead, ToolCall{
			ID:       "call-read",
			Function: FunctionCall{Name: "memory", Arguments: string(rawJSON(allowed))},
		})
		var parsed map[string]any
		if err := json.Unmarshal(rawJSON(res), &parsed); err != nil || parsed["ok"] != true {
			t.Fatalf("legitimate read action %v failed: %#v err=%v", allowed, res, err)
		}
	}
}

func TestSettingsServiceCallMemoryDoesNotHoldServiceLockAcrossSQLite(t *testing.T) {
	root := t.TempDir()
	config := filepath.Join(root, "Config", "config.json")
	if err := os.MkdirAll(filepath.Dir(config), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(config, []byte(`{"memory_enabled":true}`), 0600); err != nil {
		t.Fatal(err)
	}
	svc := NewSettingsService(config)
	t.Cleanup(svc.Close)

	// Initialize SQLite store first.
	if _, err := svc.CallTool(context.Background(), "memory", "init", rawJSON(memoryRow{"action": "status"})); err != nil {
		t.Fatal(err)
	}
	dbFile := filepath.Join(PrivatePaths(config).Memory, "eyra.sqlite")
	locker, err := sql.Open("sqlite", dbFile)
	if err != nil {
		t.Fatal(err)
	}
	defer locker.Close()

	// Hold an EXCLUSIVE SQLite lock from an external connection so callMemory blocks inside store.Call.
	conn, err := locker.Conn(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	if _, err := conn.ExecContext(context.Background(), "BEGIN EXCLUSIVE"); err != nil {
		t.Fatal(err)
	}
	released := false
	defer func() {
		if !released {
			_, _ = conn.ExecContext(context.Background(), "ROLLBACK")
		}
	}()

	callCtx, cancelCall := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancelCall()
	memDone := make(chan error, 1)
	go func() {
		_, err := svc.CallTool(callCtx, "memory", "blocked-write", rawJSON(memoryRow{
			"action":     "record",
			"request_id": "lock-test-1",
			"kind":       "fact",
			"scope":      "global",
			"title":      "lock probe",
			"content":    "waiting on sqlite lock",
		}))
		memDone <- err
	}()
	// Give callMemory a moment to enter store.Call and block on SQLite busy wait.
	time.Sleep(80 * time.Millisecond)

	// Concurrent unrelated SettingsService method acquiring s.mu must NOT stall behind SQLite!
	bridgeDone := make(chan error, 1)
	go func() {
		bridgeDone <- svc.SetCommunityBridge("http://127.0.0.1:18080/" + strings.Repeat("a", 64))
	}()
	select {
	case err := <-bridgeDone:
		if err != nil {
			t.Fatalf("SetCommunityBridge failed: %v", err)
		}
	case <-time.After(250 * time.Millisecond):
		t.Fatalf("SettingsService.mu remained blocked behind in-flight SQLite store.Call (>250ms)")
	}

	_, _ = conn.ExecContext(context.Background(), "ROLLBACK")
	released = true
	cancelCall()
	<-memDone
}

func TestPartnerDelegateRejectsBusyVexAndReturnsOriginalGenerationOnReplay(t *testing.T) {
	var vexCalls atomic.Int32
	vexSecondStarted := make(chan struct{})
	vexSecondRelease := make(chan struct{})
	var releaseOnce sync.Once
	defer releaseOnce.Do(func() { close(vexSecondRelease) })

	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		raw := string(rawJSON(body))
		if strings.Contains(raw, "复现问题二") {
			if vexCalls.Add(1) == 1 {
				close(vexSecondStarted)
				select {
				case <-vexSecondRelease:
				case <-r.Context().Done():
					return
				}
			}
			fixtureAnswer(w, "vex", "Vex 第二轮结果", nil)
			return
		}
		if strings.Contains(raw, "复现问题一") {
			fixtureAnswer(w, "vex", "Vex 第一轮结果", nil)
			return
		}
		// Keep Nova's turn active throughout test.
		select {
		case <-vexSecondRelease:
		case <-r.Context().Done():
			return
		}
		fixtureAnswer(w, "nova", "Nova 完成", nil)
	})
	h := NewWorkspaceHost(m.config, "", "")
	if err := h.SetMode(HostOS); err != nil {
		t.Fatal(err)
	}
	defer h.Close()

	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	for _, prog := range []string{"center", "center_lab"} {
		c, err := cm.readContact(programContactID(prog))
		if err != nil {
			t.Fatal(err)
		}
		c.Defaults.ModelID = s.ActiveProfile
		if err := cm.writeContact(c); err != nil {
			t.Fatal(err)
		}
	}
	novaBindingRaw, err := h.programAgentCall(context.Background(), cm, rawJSON(map[string]any{"action": "program_open", "program": "center"}))
	if err != nil {
		t.Fatal(err)
	}
	novaID := novaBindingRaw.(map[string]any)["session"].(map[string]any)["id"].(string)
	novaRunning, err := cm.Send(cm.owner, novaID, "nova-t1", "排查问题")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = cm.CancelGeneration(cm.owner, novaRunning.ID, novaRunning.Generation) }()

	novaCtx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{
		manager: cm,
		record:  novaRunning,
		program: "center",
	})

	// 1. First delegation commits at Vex generation 1 and completes.
	res1 := executeCenterTool(novaCtx, ToolCall{
		ID:       "del-1",
		Function: FunctionCall{Name: "center_delegate", Arguments: `{"action":"send","request_id":"req-gen1","goal":"复现问题一"}`},
	})
	if !res1.OK {
		t.Fatalf("first delegate failed: %+v", res1)
	}
	var d1 map[string]any
	if err := json.Unmarshal(res1.Data, &d1); err != nil {
		t.Fatal(err)
	}
	vexID := d1["id"].(string)
	gen1 := int(d1["generation"].(float64))
	if gen1 != 1 {
		t.Fatalf("expected gen1=1, got %d", gen1)
	}
	if rec, err := cm.Wait(context.Background(), cm.owner, vexID, 5000); err != nil || rec.State != "completed" {
		t.Fatalf("vex gen1 did not complete: rec=%+v err=%v", rec, err)
	}

	// 2. Start second delegation (gen 2) and hold it active.
	res2 := executeCenterTool(novaCtx, ToolCall{
		ID:       "del-2",
		Function: FunctionCall{Name: "center_delegate", Arguments: `{"action":"send","request_id":"req-gen2","goal":"复现问题二"}`},
	})
	if !res2.OK {
		t.Fatalf("second delegate failed: %+v", res2)
	}
	select {
	case <-vexSecondStarted:
	case <-time.After(5 * time.Second):
		t.Fatal("vex gen2 did not start")
	}

	// 3. Sending a NEW delegation req-gen3 while Vex is busy in gen 2 must be REJECTED (no silent steering!).
	resBusy := executeCenterTool(novaCtx, ToolCall{
		ID:       "del-busy",
		Function: FunctionCall{Name: "center_delegate", Arguments: `{"action":"send","request_id":"req-gen3","goal":"不应静默插入"}`},
	})
	if resBusy.OK {
		t.Fatalf("center_delegate silently steered busy Vex generation instead of rejecting: %+v", resBusy)
	}

	// 4. Idempotent replay of req-gen1 after Vex progressed to gen 2 must return ORIGINAL generation 1, not 2!
	replay1 := executeCenterTool(novaCtx, ToolCall{
		ID:       "del-1-replay",
		Function: FunctionCall{Name: "center_delegate", Arguments: `{"action":"send","request_id":"req-gen1","goal":"复现问题一"}`},
	})
	if !replay1.OK {
		t.Fatalf("idempotent replay of req-gen1 failed: %+v", replay1)
	}
	var dReplay map[string]any
	if err := json.Unmarshal(replay1.Data, &dReplay); err != nil {
		t.Fatal(err)
	}
	if gotGen := int(dReplay["generation"].(float64)); gotGen != gen1 {
		t.Fatalf("idempotent replay returned wrong generation %d instead of original %d", gotGen, gen1)
	}
	if dReplay["state"] != "completed" {
		t.Errorf("replayed generation %d inherited the next generation's state: %v", gen1, dReplay["state"])
	}
	releaseOnce.Do(func() { close(vexSecondRelease) })
}

func TestCoreLinkInviteReplayWithSessionAliasCanonicalizesContact(t *testing.T) {
	rootStarted, rootRelease := make(chan struct{}), make(chan struct{})
	var rootOnce sync.Once
	defer rootOnce.Do(func() { close(rootRelease) })
	var rootCalls atomic.Int32

	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		if rootCalls.Add(1) == 1 {
			close(rootStarted)
			select {
			case <-rootRelease:
			case <-r.Context().Done():
				return
			}
		}
		fixtureAnswer(w, "root", "done", nil)
	})
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()

	call := func(p map[string]any) any {
		t.Helper()
		v, e := h.conversationCall(context.Background(), rawJSON(p))
		if e != nil {
			t.Fatal(e)
		}
		return v
	}
	contactA := call(map[string]any{"action": "contact_create", "request_id": "c-a", "model_id": "local-model", "name": "member-a", "prompt_text": "persona-a"}).(map[string]any)["id"].(string)
	contactB := call(map[string]any{"action": "contact_create", "request_id": "c-b", "model_id": "local-model", "name": "member-b", "prompt_text": "persona-b"}).(map[string]any)["id"].(string)
	cm, _ := h.conversationManager()

	// Create a secondary session under contactA so we have a non-contactID session alias.
	extraSessRaw := call(map[string]any{
		"action": "session_create", "contact_id": contactA, "request_id": "extra-sess-a",
	})
	aliasSessionID := extraSessRaw.(map[string]any)["id"].(string)
	if aliasSessionID == contactA {
		t.Fatalf("expected distinct session ID from contact ID, got %s", aliasSessionID)
	}

	root := call(map[string]any{"action": "create", "request_id": "root", "model_id": "local-model", "prompt": "root-persona"}).(AgentRecord)
	if _, e := cm.Send(cm.owner, root.ID, "root-in", "start"); e != nil {
		t.Fatal(e)
	}
	select {
	case <-rootStarted:
	case <-time.After(5 * time.Second):
		t.Fatal("root did not start")
	}

	ctx := context.WithValue(context.Background(), conversationLinkCallerKey{}, conversationLinkCaller{ID: root.ID, Generation: 1})
	link := func(p map[string]any) (any, error) { return cm.Call(ctx, root.ID, rawJSON(p)) }

	// Invite using contactA's non-root session alias, then replay identically -> must succeed idempotently!
	first, err := link(map[string]any{"action": "link_invite", "request_id": "inv-alias", "contact_id": aliasSessionID})
	if err != nil {
		t.Fatalf("initial link_invite via session alias failed: %v", err)
	}
	firstID := first.(map[string]any)["id"].(string)
	replay, err := link(map[string]any{"action": "link_invite", "request_id": "inv-alias", "contact_id": aliasSessionID})
	if err != nil || replay.(map[string]any)["id"].(string) != firstID {
		t.Fatalf("idempotent link_invite replay with same session alias failed: replay=%v err=%v", replay, err)
	}

	// Counterexample: replaying inv-alias with a DIFFERENT contactB must still fail with request_id conflict.
	if _, err := link(map[string]any{"action": "link_invite", "request_id": "inv-alias", "contact_id": contactB}); err == nil || !strings.Contains(err.Error(), "conflict") {
		t.Fatalf("expected request_id conflict for different contactB, got err=%v", err)
	}
}

func TestMemoryToolRecallRedactsConfiguredAPIKey(t *testing.T) {
	secret := "sk-live-secret-recall-token-987654321"
	cfgPath := filepath.Join(t.TempDir(), "config.json")
	cfgJSON := rawJSON(map[string]any{
		"api_key": secret,
		"provider_connections": []map[string]any{
			{"id": "conn-1", "provider": "openai", "api_key": secret},
		},
	})
	if err := os.WriteFile(cfgPath, cfgJSON, 0600); err != nil {
		t.Fatal(err)
	}
	m := &AgentManager{config: cfgPath}

	archivePath := filepath.Join(t.TempDir(), "session.jsonl")
	arch := &SessionArchive{Path: archivePath}
	if err := arch.Append("message", Message{Role: RoleAssistant, Content: "probe-needle leaked " + secret + " tail"}); err != nil {
		t.Fatal(err)
	}
	w := &Workspace{manager: m}
	ctx := context.WithValue(context.Background(), workspaceContextKey{}, workspaceContext{workspace: w, role: WorkspaceMatrix})
	ctx = context.WithValue(ctx, archiveMemoryKey{}, archivePath)

	res := executeWorkspaceTool(ctx, ToolCall{
		ID:       "recall-redact",
		Function: FunctionCall{Name: "memory", Arguments: `{"action":"recall","query":"probe-needle"}`},
	})
	row, ok := res.(map[string]any)
	if !ok || row["ok"] != true {
		t.Fatalf("recall failed: %#v", res)
	}
	recs, ok := row["records"].([]map[string]any)
	if !ok || len(recs) != 1 {
		t.Fatalf("expected 1 recall record, got %#v", row["records"])
	}
	ex := memString(recs[0]["excerpt"])
	if strings.Contains(ex, secret) {
		t.Fatalf("recall leaked raw API key in excerpt: %q", ex)
	}
	if !strings.Contains(ex, "probe-needle") {
		t.Fatalf("recall lost non-secret content: %q", ex)
	}
}
