// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestWorkspaceSnapshotFastPathRedactionAndConfigRefresh; TestWorkspaceStreamLateBodyBeforeAndAfterToolCall; TestPartnerPairsStopAndRetryIsolation
// Impact: python -B scripts/code-atlas.py show Core/workspace_snapshot_perf_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/api/codec"
	"github.com/aieyra/aieyra-os/api/transport"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestWorkspaceSnapshotFastPathRedactionAndConfigRefresh(t *testing.T) {
	m, project := matrixTestManager(t, func(http.ResponseWriter, *http.Request) {})
	w := modeWorkspace(t, m.config, project, HostOS)

	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	secret1 := "sk-first-secret-credential-99887766"
	if len(s.ProviderConnections) > 0 {
		s.ProviderConnections[0].APIKey = secret1
	} else {
		s.APIKey = secret1
	}
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}

	w.mu.Lock()
	w.state.Messages = append(w.state.Messages, workspaceMessage{
		ID: "msg-1", From: "user", To: WorkspaceMatrix, Text: "hello", State: "completed", At: time.Now().UTC().Format(time.RFC3339Nano),
	})
	w.state.Revision++
	rev := w.state.Revision
	w.live[WorkspaceMatrix] = WorkspaceLive{
		Generation: 1, Phase: "body", Text: "answer with " + secret1, Thought: "thought " + secret1, Revision: 5,
	}
	w.mu.Unlock()

	// Fast-path poll with matching Revision and Live cursor.
	snapSameLive, err := w.snapshot(0, WorkspaceCursor{
		Revision: rev,
		Live:     map[string]uint64{WorkspaceMatrix: 5},
	})
	if err != nil {
		t.Fatal(err)
	}
	rowSame := snapSameLive.(map[string]any)
	if rowSame["messages_unchanged"] != true {
		t.Fatalf("expected messages_unchanged=true, got %v", rowSame["messages_unchanged"])
	}
	if msgs := rowSame["messages"].([]workspaceMessage); len(msgs) != 0 {
		t.Fatalf("expected 0 copied messages on unchanged revision, got %d", len(msgs))
	}
	if liveMap := rowSame["live"].(map[string]WorkspaceLive); len(liveMap) != 0 {
		t.Fatalf("expected unchanged live cursor to omit live entry, got %+v", liveMap)
	}

	// Poll with matching Revision but older Live cursor -> redacts secret1 without touching messages.
	snapNewLive, err := w.snapshot(0, WorkspaceCursor{
		Revision: rev,
		Live:     map[string]uint64{WorkspaceMatrix: 4},
	})
	if err != nil {
		t.Fatal(err)
	}
	rawBytes, _ := json.Marshal(snapNewLive)
	if strings.Contains(string(rawBytes), secret1) {
		t.Fatalf("secret leaked in fast-path snapshot: %s", string(rawBytes))
	}

	// Rotate API key via Settings.Save() -> cache must immediately invalidate and redact the new key too.
	s2, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	secret2 := "sk-rotated-secret-credential-11223344"
	if len(s2.ProviderConnections) > 0 {
		s2.ProviderConnections[0].APIKey = secret2
	} else {
		s2.APIKey = secret2
	}
	if err := s2.Save(); err != nil {
		t.Fatal(err)
	}
	w.mu.Lock()
	w.live[WorkspaceMatrix] = WorkspaceLive{
		Generation: 1, Phase: "body", Text: "rotated " + secret2, Revision: 6,
	}
	w.mu.Unlock()
	snapRotated, err := w.snapshot(0, WorkspaceCursor{Revision: rev})
	if err != nil {
		t.Fatal(err)
	}
	rotBytes, _ := json.Marshal(snapRotated)
	if strings.Contains(string(rotBytes), secret2) {
		t.Fatalf("rotated secret leaked due to stale snapshot cache: %s", string(rotBytes))
	}
}

func TestWorkspaceStreamLateBodyBeforeAndAfterToolCall(t *testing.T) {
	t.Run("empty-added-message-then-tool-then-late-body-delta", func(t *testing.T) {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.taskRequestStart(WorkspaceMatrix, 1, true)
		var complete *Message
		addedMsg := map[string]any{"id": "item_msg_0", "type": "message", "status": "in_progress", "content": []any{}}
		doneMsg := map[string]any{"id": "item_msg_0", "type": "message", "status": "completed", "content": []any{map[string]any{"type": "output_text", "text": "先说明再调工具。"}}}
		toolItem := map[string]any{"id": "fc_1", "type": "function_call", "status": "completed", "call_id": "call_1", "name": "read_file", "arguments": `{"path":"a.go"}`}
		stream := responseFrame(map[string]any{"type": "response.output_item.added", "output_index": 0, "item": addedMsg})
		stream += responseFrame(map[string]any{"type": "response.output_item.added", "output_index": 1, "item": map[string]any{"id": "fc_1", "type": "function_call", "call_id": "call_1", "name": "read_file", "arguments": ""}})
		stream += responseFrame(map[string]any{"type": "response.function_call_arguments.delta", "output_index": 1, "item_id": "fc_1", "delta": `{"path":"a.go"}`})
		stream += responseFrame(map[string]any{"type": "response.output_text.delta", "output_index": 0, "content_index": 0, "item_id": "item_msg_0", "delta": "先说明再调工具。"})
		stream += responseFrame(map[string]any{"type": "response.output_text.done", "output_index": 0, "content_index": 0, "item_id": "item_msg_0", "text": "先说明再调工具。"})
		stream += terminalFrame("completed", rawJSON(doneMsg), rawJSON(toolItem))
		if err := codec.ReadResponseStream(strings.NewReader(stream), func(e Event) error {
			if e.Kind == EventResponse {
				complete = e.Message
			}
			w.taskStream(WorkspaceMatrix, 1, e)
			return nil
		}); err != nil {
			t.Fatal(err)
		}
		if complete == nil || complete.Content != "先说明再调工具。" {
			t.Fatalf("unexpected saved message: %+v", complete)
		}
		if got := w.live[WorkspaceMatrix].Text; got != "先说明再调工具。" {
			t.Fatalf("late body after empty output_item.added was lost: live=%q want=%q", got, complete.Content)
		}
	})

	t.Run("tool-call-first-then-trailing-body-message", func(t *testing.T) {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.taskRequestStart(WorkspaceMatrix, 2, true)
		var complete *Message
		toolItem := map[string]any{"id": "fc_0", "type": "function_call", "status": "completed", "call_id": "call_0", "name": "list_files", "arguments": `{}`}
		tailMsg := map[string]any{"id": "msg_1", "type": "message", "status": "completed", "content": []any{map[string]any{"type": "output_text", "text": "工具后紧跟的尾部说明。"}}}
		stream := responseFrame(map[string]any{"type": "response.output_item.added", "output_index": 0, "item": map[string]any{"id": "fc_0", "type": "function_call", "call_id": "call_0", "name": "list_files", "arguments": ""}})
		stream += responseFrame(map[string]any{"type": "response.function_call_arguments.delta", "output_index": 0, "item_id": "fc_0", "delta": `{}`})
		stream += responseFrame(map[string]any{"type": "response.output_text.delta", "output_index": 1, "content_index": 0, "item_id": "msg_1", "delta": "工具后紧跟的尾部说明。"})
		stream += responseFrame(map[string]any{"type": "response.output_item.done", "output_index": 0, "item": toolItem})
		stream += responseFrame(map[string]any{"type": "response.output_text.done", "output_index": 1, "content_index": 0, "item_id": "msg_1", "text": "工具后紧跟的尾部说明。"})
		stream += terminalFrame("completed", rawJSON(toolItem), rawJSON(tailMsg))
		if err := codec.ReadResponseStream(strings.NewReader(stream), func(e Event) error {
			if e.Kind == EventResponse {
				complete = e.Message
			}
			w.taskStream(WorkspaceMatrix, 2, e)
			return nil
		}); err != nil {
			t.Fatal(err)
		}
		if complete == nil || complete.Content != "工具后紧跟的尾部说明。" || len(complete.ToolCalls) != 1 {
			t.Fatalf("unexpected complete message: %+v", complete)
		}
		if got := w.live[WorkspaceMatrix].Text; got != "工具后紧跟的尾部说明。" {
			t.Fatalf("trailing body after tool call lost: live=%q", got)
		}
	})

	t.Run("newer-reasoning-still-retires-older-body-index", func(t *testing.T) {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.taskRequestStart(WorkspaceMatrix, 3, true)
		idx0, idx1, idx2, c0 := 0, 1, 2, 0
		w.taskStream(WorkspaceMatrix, 3, Event{Kind: EventDelta, OutputIndex: &idx0, ContentIndex: &c0, Text: "旧正文"})
		w.taskStream(WorkspaceMatrix, 3, Event{Kind: EventReasoning, OutputIndex: &idx1, ContentIndex: &c0, Text: "新思考"})
		// Late delta for retired idx0 must NOT resurrect old body!
		w.taskStream(WorkspaceMatrix, 3, Event{Kind: EventDelta, OutputIndex: &idx0, ContentIndex: &c0, Text: "不应复活"})
		if got := w.live[WorkspaceMatrix].Text; got != "" {
			t.Fatalf("retired body resurrected after newer reasoning: %q", got)
		}
		w.taskStream(WorkspaceMatrix, 3, Event{Kind: EventDelta, OutputIndex: &idx2, ContentIndex: &c0, Text: "新正文"})
		if got := w.live[WorkspaceMatrix].Text; got != "新正文" {
			t.Fatalf("expected new body only, got %q", got)
		}
	})
}

func TestPartnerPairsStopAndRetryIsolation(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	var failVera atomic.Bool
	holdNova := make(chan struct{})
	holdVex := make(chan struct{})
	novaEntered := make(chan struct{}, 4)
	vexEntered := make(chan struct{}, 4)
	var novaClosed, vexClosed bool

	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		raw := string(rawJSON(body))
		switch {
		case strings.Contains(raw, "VERA-RETRY-PROBE"):
			if failVera.Load() {
				w.WriteHeader(http.StatusBadGateway)
				_, _ = w.Write([]byte(`{"error":{"message":"upstream gateway 502","code":"bad_gateway"}}`))
				return
			}
			fixtureAnswer(w, "vera-ok", "Vera 重试成功", nil)
		case strings.Contains(raw, "NOVA-HOLD"):
			novaEntered <- struct{}{}
			select {
			case <-holdNova:
				fixtureAnswer(w, "nova-ok", "Nova 完成", nil)
			case <-r.Context().Done():
			}
		case strings.Contains(raw, "复现沙箱问题") || strings.Contains(raw, "VEX-HOLD"):
			vexEntered <- struct{}{}
			select {
			case <-holdVex:
				fixtureAnswer(w, "vex-ok", "Vex 验真完成", nil)
			case <-r.Context().Done():
			}
		default:
			fixtureAnswer(w, "pair-default", "ok", nil)
		}
	})
	t.Cleanup(func() {
		if !novaClosed {
			close(holdNova)
		}
		if !vexClosed {
			close(holdVex)
		}
	})

	h, home := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	if err := os.MkdirAll(folder, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-a"}]}`), 0600); err != nil {
		t.Fatal(err)
	}

	userCtx := context.WithValue(context.Background(), conversationCallerKey{}, "user")
	call := func(v map[string]any) (any, error) {
		return h.conversationCall(userCtx, rawJSON(v))
	}
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}

	// --- Pair 1: Eyra + Vera (Home partner retry routing & foreign session rejection) ---
	home.mu.Lock()
	homeID := home.state.ID
	home.mu.Unlock()

	veraOpen, err := call(map[string]any{"action": "program_open", "program": "workstation", "home_session": homeID})
	if err != nil {
		t.Fatal(err)
	}
	veraID := veraOpen.(map[string]any)["session"].(map[string]any)["id"].(string)

	ariaOpen, err := call(map[string]any{"action": "program_open", "program": "executor", "project_id": "proj-a"})
	if err != nil {
		t.Fatal(err)
	}
	ariaID := ariaOpen.(map[string]any)["session"].(map[string]any)["id"].(string)

	failVera.Store(true)
	if _, err := call(map[string]any{"action": "send", "id": veraID, "request_id": "vera-req-1", "message": "VERA-RETRY-PROBE", "home_session": homeID}); err == nil {
		t.Fatal("direct Vera input accepted")
	}
	// A failed turn persisted before the switch to lead-only chat.
	veraTurn, err := cm.Send(cm.owner, veraID, "vera-req-1", "VERA-RETRY-PROBE")
	if err != nil {
		t.Fatal(err)
	}
	veraGen := veraTurn.Generation
	veraFailed, err := cm.Wait(context.Background(), cm.owner, veraID, 10000)
	if err != nil || veraFailed.State != "failed" {
		t.Fatalf("expected retryable Vera failure, got state=%s err=%v", veraFailed.State, err)
	}

	// Reject Aria (wrong program/scope) and wrong home_session on workspace.retry_chat.
	if _, err := home.retryChat(rawJSON(map[string]any{"id": ariaID, "session_id": homeID, "generation": 1, "attempt": 0})); err == nil {
		t.Fatal("workspace.retry_chat accepted non-Vera canvas session")
	}
	if _, err := home.retryChat(rawJSON(map[string]any{"id": veraID, "session_id": "foreign-home", "generation": veraGen, "attempt": 0})); err == nil {
		t.Fatal("workspace.retry_chat accepted mismatched home session_id")
	}

	// Direct retry is closed too. Keep exercising recovery of old records at the manager.
	if _, err := home.retryChat(rawJSON(map[string]any{"id": veraID, "session_id": homeID, "generation": veraGen, "attempt": 0})); err == nil {
		t.Fatal("direct Vera retry accepted")
	}
	failVera.Store(false)
	retryReceipt, err := cm.retryChat(cm.owner, veraID, chatRetryRequest{ID: veraID, SessionID: homeID, Generation: veraGen}, nil)
	if err != nil || retryReceipt["accepted"] != true {
		t.Fatalf("Home Vera retryChat failed: receipt=%+v err=%v", retryReceipt, err)
	}
	veraDone, err := cm.Wait(context.Background(), cm.owner, veraID, 10000)
	if err != nil || veraDone.State != "completed" || veraDone.Result != "Vera 重试成功" {
		t.Fatalf("Vera did not complete after retry: %+v err=%v", veraDone, err)
	}

	// --- Pair 3: Nova + Vex (generation-guarded cancel, cancelled timeline receipt, delegated cascade vs independent isolation, and reopen after cancel) ---
	sCfg, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	for _, prog := range []string{"center", "center_lab"} {
		c, err := cm.readContact(programContactID(prog))
		if err != nil {
			t.Fatal(err)
		}
		c.Defaults.ModelID = sCfg.ActiveProfile
		if err := cm.writeContact(c); err != nil {
			t.Fatal(err)
		}
	}
	novaOpen, err := call(map[string]any{"action": "program_open", "program": "center"})
	if err != nil {
		t.Fatal(err)
	}
	novaID := novaOpen.(map[string]any)["session"].(map[string]any)["id"].(string)

	vexOpen, err := call(map[string]any{"action": "program_open", "program": "center_lab"})
	if err != nil {
		t.Fatal(err)
	}
	vexID := vexOpen.(map[string]any)["session"].(map[string]any)["id"].(string)

	// Preserve independence of a pre-existing Vex job while closing private input.
	novaRun1, err := call(map[string]any{"action": "send", "id": novaID, "request_id": "joint-center-1", "message": "NOVA-HOLD"})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := call(map[string]any{"action": "send", "id": vexID, "request_id": "joint-center-1", "message": "VEX-HOLD"}); err == nil {
		t.Fatal("direct Vex input accepted")
	}
	vexRun1, err := cm.Send(cm.owner, vexID, "joint-center-1", "VEX-HOLD")
	if err != nil {
		t.Fatal(err)
	}
	<-novaEntered
	<-vexEntered

	// Generation-less cancel on Nova/Vex MUST be rejected.
	if _, err := call(map[string]any{"action": "cancel", "id": novaID, "generation": 0}); err == nil {
		t.Fatal("Nova accepted generation=0 cancel")
	}
	if _, err := call(map[string]any{"action": "cancel", "id": vexID, "generation": 0}); err == nil {
		t.Fatal("Vex accepted generation=0 cancel")
	}

	// Stopping Nova's independent turn must NOT stop Vex's independent user turn!
	if _, err := call(map[string]any{"action": "cancel", "id": novaID, "generation": novaRun1.(AgentRecord).Generation}); err != nil {
		t.Fatal(err)
	}
	_, _ = cm.Wait(context.Background(), cm.owner, novaID, 5000)
	vexStillRunning, err := cm.Status(cm.owner, vexID)
	if err != nil || !activeAgent(vexStillRunning.State) {
		t.Fatalf("stopping Nova prematurely cancelled independent Vex user turn: %+v err=%v", vexStillRunning, err)
	}

	// Cancelled Nova turn before first token must project a cancelled reply row in joint timeline.
	novaStoppedRec, _ := cm.Status(cm.owner, novaID)
	novaMsgs, _, err := cm.conversationMessages(novaStoppedRec, 0)
	if err != nil || len(novaMsgs) != 2 || novaMsgs[1]["state"] != "cancelled" {
		t.Fatalf("Nova cancelled turn missing joint-timeline reply receipt: %#v err=%v", novaMsgs, err)
	}

	// Stop Vex's independent turn too.
	if _, err := call(map[string]any{"action": "cancel", "id": vexID, "generation": vexRun1.Generation}); err != nil {
		t.Fatal(err)
	}
	vexStoppedRec, _ := cm.Wait(context.Background(), cm.owner, vexID, 5000)
	if vexStoppedRec.State != "cancelled" {
		t.Fatalf("expected Vex cancelled, got %s", vexStoppedRec.State)
	}

	// Now start a new Nova turn and delegate to previously-cancelled Vex via center_delegate(send):
	// Vex MUST reopen cleanly (no permanent LinkCancelled deadlock!), and cancelling Nova MUST cascade to this delegated Vex turn!
	novaRun2, err := call(map[string]any{"action": "send", "id": novaID, "request_id": "nova-del-turn-2", "message": "NOVA-HOLD"})
	if err != nil {
		t.Fatal(err)
	}
	<-novaEntered
	novaActive, _ := cm.Status(cm.owner, novaID)
	novaToolCtx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{
		manager: cm, record: novaActive, program: "center",
	})
	delRes := executeCenterTool(novaToolCtx, ToolCall{
		ID: "call-del-reopen",
		Function: FunctionCall{
			Name:      "center_delegate",
			Arguments: `{"action":"send","request_id":"req-after-cancel","goal":"复现沙箱问题"}`,
		},
	})
	if !delRes.OK {
		t.Fatalf("Vex deadlocked after prior cancellation; center_delegate failed: %+v", delRes)
	}
	<-vexEntered

	// Cancelling Nova's delegating generation MUST cascade-cancel the Vex turn delegated by that generation!
	if _, err := call(map[string]any{"action": "cancel", "id": novaID, "generation": novaRun2.(AgentRecord).Generation}); err != nil {
		t.Fatal(err)
	}
	_, _ = cm.Wait(context.Background(), cm.owner, novaID, 5000)
	vexAfterCascade, err := cm.Wait(context.Background(), cm.owner, vexID, 5000)
	if err != nil || activeAgent(vexAfterCascade.State) || vexAfterCascade.State != "cancelled" {
		t.Fatalf("delegated Vex turn was not cascade-stopped when delegating Nova cancelled: %+v err=%v", vexAfterCascade, err)
	}
	_ = transport.APIError{}
}

func TestSettingsCloneDeepCopiesAllMutableFields(t *testing.T) {
	connOn := true
	orig := Defaults()
	orig.VisionTools = []string{"view_image", "web_search"}
	orig.ExecutionTools = []string{"exec_command"}
	orig.ProviderConnections = []ProviderConnection{
		{
			ID:            "conn-1",
			Provider:      "openai",
			Enabled:       &connOn,
			BaseURL:       "https://api.example.com/v1",
			APIKey:        "sk-orig",
			APIKeyHistory: []string{"sk-old-1"},
		},
	}
	orig.APIProfiles = []APIProfile{
		{
			ID:                 "prof-1",
			ConnectionID:       "conn-1",
			Model:              "gpt-test",
			TemplateParameters: json.RawMessage(`{"size":"1024x1024"}`),
			ReferenceBaseSpecs: json.RawMessage(`[{"key":"reasoning_effort"}]`),
			ModelReference:     json.RawMessage(`{"provider":"openai"}`),
			MediaParameters: map[string]mediaParameterSettings{
				"image": {
					Values: mediaValues{Size: "1024x1024", Quality: "hd"},
					Template: &mediaTemplate{
						ID:            "tpl-1",
						Model:         "img-v1",
						ProtocolModel: "muse-img",
						Values:        mediaValues{Size: "1024x1024"},
					},
				},
			},
			ParameterSpecs: []ParameterSpec{
				{Key: "reasoning_effort", Type: "enum", Values: []string{"low", "high"}, WirePath: []string{"reasoning", "effort"}},
			},
		},
	}

	cp := orig.Clone()

	// Mutate every slice, map, pointer, and json.RawMessage on the clone.
	cp.VisionTools[0] = "MUTATED_VISION"
	cp.ExecutionTools[0] = "MUTATED_EXEC"
	*cp.ProviderConnections[0].Enabled = false
	cp.ProviderConnections[0].APIKeyHistory[0] = "MUTATED_KEY"
	cp.APIProfiles[0].TemplateParameters[0] = 'X'
	cp.APIProfiles[0].ReferenceBaseSpecs[0] = 'X'
	cp.APIProfiles[0].ModelReference[0] = 'X'
	cp.APIProfiles[0].MediaParameters["image"].Template.Model = "MUTATED_TPL"
	cp.APIProfiles[0].MediaParameters["video"] = mediaParameterSettings{Values: mediaValues{Duration: 9}}
	cp.APIProfiles[0].ParameterSpecs[0].Values[0] = "MUTATED_VAL"
	cp.APIProfiles[0].ParameterSpecs[0].WirePath[0] = "MUTATED_WIRE"

	if orig.VisionTools[0] != "view_image" {
		t.Fatalf("Settings.Clone aliased VisionTools: got %q", orig.VisionTools[0])
	}
	if orig.ExecutionTools[0] != "exec_command" {
		t.Fatalf("Settings.Clone aliased ExecutionTools: got %q", orig.ExecutionTools[0])
	}
	if orig.ProviderConnections[0].Enabled == nil || !*orig.ProviderConnections[0].Enabled {
		t.Fatalf("Settings.Clone aliased ProviderConnections.Enabled")
	}
	if string(orig.APIProfiles[0].TemplateParameters) != `{"size":"1024x1024"}` {
		t.Fatalf("Settings.Clone aliased TemplateParameters: got %q", string(orig.APIProfiles[0].TemplateParameters))
	}
	if string(orig.APIProfiles[0].ReferenceBaseSpecs) != `[{"key":"reasoning_effort"}]` {
		t.Fatalf("Settings.Clone aliased ReferenceBaseSpecs: got %q", string(orig.APIProfiles[0].ReferenceBaseSpecs))
	}
	if string(orig.APIProfiles[0].ModelReference) != `{"provider":"openai"}` {
		t.Fatalf("Settings.Clone aliased ModelReference: got %q", string(orig.APIProfiles[0].ModelReference))
	}
	if _, leaked := orig.APIProfiles[0].MediaParameters["video"]; leaked {
		t.Fatalf("Settings.Clone aliased MediaParameters map")
	}
	if orig.APIProfiles[0].MediaParameters["image"].Template.Model != "img-v1" {
		t.Fatalf("Settings.Clone aliased MediaParameters.Template pointer: got %q", orig.APIProfiles[0].MediaParameters["image"].Template.Model)
	}
}

func TestWorkspaceStreamMultiPartPrefixAndTailBounds(t *testing.T) {
	t.Run("indexed-body-prefix-saturation-and-correction", func(t *testing.T) {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.taskRequestStart(WorkspaceMatrix, 1, true)
		out0, c0 := 0, 0
		chunk := strings.Repeat("正文🙂", 128) // 10*128 = 1280 bytes
		var full strings.Builder
		for i := 0; i < 160; i++ { // 204,800 bytes > 128 KiB
			w.taskStream(WorkspaceMatrix, 1, Event{Kind: EventDelta, OutputIndex: &out0, ContentIndex: &c0, Text: chunk})
			full.WriteString(chunk)
		}
		got := w.live[WorkspaceMatrix].Text
		want := utf8Prefix(full.String(), workspaceStreamTextLimit)
		if got != want || !utf8.ValidString(got) {
			t.Fatalf("indexed body prefix mismatch: len=%d want=%d valid=%v", len(got), len(want), utf8.ValidString(got))
		}
		// Correction after saturation must still replace cleanly.
		before := w.live[WorkspaceMatrix]
		w.taskStream(WorkspaceMatrix, 1, Event{Kind: EventTextCorrection, CorrectionKind: EventDelta, OutputIndex: &out0, ContentIndex: &c0, Text: "已纠偏正文"})
		if w.live[WorkspaceMatrix].Text != "已纠偏正文" {
			t.Fatalf("correction after saturation failed: got %q", w.live[WorkspaceMatrix].Text)
		}
		if before.StreamBodyParts[0].Text == "已纠偏正文" {
			t.Fatalf("correction mutated prior snapshot StreamBodyParts")
		}
	})

	t.Run("non-indexed-body-prefix-saturation", func(t *testing.T) {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.taskRequestStart(WorkspaceMatrix, 2, true)
		chunk := strings.Repeat("abcd", 1024) // 4096 bytes
		for i := 0; i < 40; i++ {             // 163,840 bytes > 128 KiB
			w.taskStream(WorkspaceMatrix, 2, Event{Kind: EventDelta, Text: chunk})
		}
		if len(w.live[WorkspaceMatrix].Text) != workspaceStreamTextLimit {
			t.Fatalf("non-indexed saturated body len=%d want=%d", len(w.live[WorkspaceMatrix].Text), workspaceStreamTextLimit)
		}
	})

	t.Run("indexed-reasoning-large-tail-and-multipart", func(t *testing.T) {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.taskRequestStart(WorkspaceMatrix, 3, true)
		out0, c0, c1 := 0, 0, 1
		var full strings.Builder
		for i := 0; i < 300; i++ { // ~360 KB > 2*128 KiB
			s := fmt.Sprintf("step-%04d %s\n", i, strings.Repeat("思考🙂", 120))
			w.taskStream(WorkspaceMatrix, 3, Event{Kind: EventReasoning, OutputIndex: &out0, ContentIndex: &c0, Text: s})
			full.WriteString(s)
		}
		suffix := "最后一段多块尾声🙂"
		w.taskStream(WorkspaceMatrix, 3, Event{Kind: EventReasoning, OutputIndex: &out0, ContentIndex: &c1, Text: suffix})
		full.WriteString(suffix)
		got := w.live[WorkspaceMatrix].Thought
		want := workspaceThoughtTail(full.String())
		if got != want || !utf8.ValidString(got) {
			t.Fatalf("large reasoning tail mismatch: len=%d want=%d valid=%v", len(got), len(want), utf8.ValidString(got))
		}
	})
}

func TestActivityIdlePollPreservesBackgroundRetentionAndRedaction(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) {})
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	secret := "sk-activity-poll-secret-77889900"
	if len(s.ProviderConnections) > 0 {
		s.ProviderConnections[0].APIKey = secret
	} else {
		s.APIKey = secret
	}
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}

	id := "agent-activity-idle-test"
	c := newAgentActivityCache()
	c.put(AgentActivity{
		ID: "call-done", Tool: "exec_command", State: "completed", Session: 11,
		Preview: json.RawMessage(`{"ok":true,"state":"exited","output":"ok ` + secret + `"}`),
	})
	c.put(AgentActivity{
		ID: "call-bg", Tool: "exec_command", State: "running", Session: 12,
		Preview: json.RawMessage(`{"ok":true,"state":"running","background":true,"session_id":12}`),
	})
	c.put(AgentActivity{
		ID: "call-fg-orphan", Tool: "exec_command", State: "running", Session: 13,
		Preview: json.RawMessage(`{"ok":true,"state":"running","background":false,"session_id":13}`),
	})
	j := &agentJob{
		record:   AgentRecord{ID: id, Parent: testMatrixOwner, State: "completed"},
		shell:    &ShellManager{dir: t.TempDir(), jobs: map[int]*shellJob{}},
		activity: c,
	}
	m.mu.Lock()
	m.jobs[id] = j
	m.mu.Unlock()

	// Initial poll must redact secret and preserve background running row while interrupting foreground orphan.
	first, err := m.Activity(testMatrixOwner, id, 0, 0, 120)
	if err != nil {
		t.Fatal(err)
	}
	firstMap := first.(map[string]any)
	rawFirst, _ := json.Marshal(firstMap)
	if strings.Contains(string(rawFirst), secret) {
		t.Fatalf("Activity leaked secret on non-empty poll: %s", string(rawFirst))
	}
	if c.items["call-bg"].State != "running" {
		t.Fatalf("background pending shell was incorrectly marked %q", c.items["call-bg"].State)
	}
	if c.items["call-fg-orphan"].State != "interrupted_unknown" {
		t.Fatalf("foreground orphan shell expected interrupted_unknown, got %q", c.items["call-fg-orphan"].State)
	}
	cursor := int64(firstMap["cursor"].(float64))

	// Steady-state incremental poll (no changes) must preserve exact JSON-compatible dynamic types.
	empty, err := m.Activity(testMatrixOwner, id, cursor, 0, 120)
	if err != nil {
		t.Fatal(err)
	}
	emptyMap := empty.(map[string]any)
	items, ok := emptyMap["items"].([]any)
	if !ok || len(items) != 0 {
		t.Fatalf("empty incremental poll items dynamic type mismatch: %T %#v", emptyMap["items"], emptyMap["items"])
	}
	if _, ok := emptyMap["cursor"].(float64); !ok {
		t.Fatalf("empty incremental poll cursor dynamic type mismatch: %T", emptyMap["cursor"])
	}
	if _, ok := emptyMap["total"].(float64); !ok {
		t.Fatalf("empty incremental poll total dynamic type mismatch: %T", emptyMap["total"])
	}
	if _, ok := emptyMap["archived_count"].(float64); !ok {
		t.Fatalf("empty incremental poll archived_count dynamic type mismatch: %T", emptyMap["archived_count"])
	}
}

func TestStreamNativeKeepAliveConnectionReuse(t *testing.T) {
	for _, proto := range []string{ProtocolMessages, ProtocolGoogle} {
		t.Run(proto, func(t *testing.T) {
			var mu sync.Mutex
			addrs := []string{}
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				mu.Lock()
				addrs = append(addrs, r.RemoteAddr)
				mu.Unlock()
				w.Header().Set("Content-Type", "text/event-stream")
				fl, _ := w.(http.Flusher)
				if proto == ProtocolMessages {
					_, _ = fmt.Fprint(w, "event: message_start\ndata: {\"type\":\"message_start\",\"message\":{\"id\":\"msg_1\",\"usage\":{\"input_tokens\":10}}}\n\n")
					_, _ = fmt.Fprint(w, "event: content_block_start\ndata: {\"type\":\"content_block_start\",\"index\":0,\"content_block\":{\"type\":\"text\",\"text\":\"\"}}\n\n")
					_, _ = fmt.Fprint(w, "event: content_block_delta\ndata: {\"type\":\"content_block_delta\",\"index\":0,\"delta\":{\"type\":\"text_delta\",\"text\":\"hello\"}}\n\n")
					_, _ = fmt.Fprint(w, "event: content_block_stop\ndata: {\"type\":\"content_block_stop\",\"index\":0}\n\n")
					_, _ = fmt.Fprint(w, "event: message_delta\ndata: {\"type\":\"message_delta\",\"delta\":{\"stop_reason\":\"end_turn\"},\"usage\":{\"output_tokens\":5}}\n\n")
					_, _ = fmt.Fprint(w, "event: message_stop\ndata: {\"type\":\"message_stop\"}\n\n")
				} else {
					_, _ = fmt.Fprint(w, "data: {\"responseId\":\"resp_1\",\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"hello\"}]},\"finishReason\":\"STOP\"}],\"usageMetadata\":{\"promptTokenCount\":10,\"candidatesTokenCount\":5}}\n\n")
				}
				if fl != nil {
					fl.Flush()
				}
			}))
			defer srv.Close()

			s := Defaults()
			s.Adapter = "openai"
			s.APIProtocol = proto
			s.BaseURL = srv.URL
			s.Model = "native-keepalive-test"
			s.APIKey = "sk-local-test"
			s.ModelContextWindow = 65536
			s.SetStream(true)

			client := newModelClient(s, srv.Client())
			for turn := 0; turn < 2; turn++ {
				var got string
				for ev := range client.StreamNative(context.Background(), s, []Message{{Role: RoleUser, Content: "hi"}}, nil) {
					if ev.Kind == EventError {
						t.Fatalf("turn %d error: %v", turn, ev.Err)
					}
					if ev.Kind == EventResponse && ev.Message != nil {
						got = ev.Message.Content
					}
				}
				if got != "hello" {
					t.Fatalf("turn %d content=%q want hello", turn, got)
				}
			}
			mu.Lock()
			defer mu.Unlock()
			if len(addrs) != 2 || addrs[0] != addrs[1] {
				t.Fatalf("%s did not reuse HTTP/1.1 connection across turns: addrs=%v", proto, addrs)
			}
		})
	}
}

func BenchmarkWorkspaceStreamResponsesDeltas(b *testing.B) {
	out0, c0 := 0, 0
	delta := strings.Repeat("a", 32)
	b.ReportAllocs()
	for i := 0; i < b.N; i++ {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.live[WorkspaceMatrix] = WorkspaceLive{Generation: 1, Phase: "waiting"}
		for j := 0; j < 6000; j++ { // 192 KB (> 128 KiB limit)
			w.streamLocked(WorkspaceMatrix, Event{Kind: EventDelta, OutputIndex: &out0, ContentIndex: &c0, Text: delta})
		}
	}
}

func BenchmarkWorkspaceStreamResponsesReasoning(b *testing.B) {
	out0, c0 := 0, 0
	delta := strings.Repeat("r", 64)
	b.ReportAllocs()
	for i := 0; i < b.N; i++ {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.live[WorkspaceMatrix] = WorkspaceLive{Generation: 1, Phase: "waiting"}
		for j := 0; j < 4000; j++ { // 256 KB (> 128 KiB tail)
			w.streamLocked(WorkspaceMatrix, Event{Kind: EventReasoning, OutputIndex: &out0, ContentIndex: &c0, Text: delta})
		}
	}
}

func BenchmarkActivityIncrementalPoll(b *testing.B) {
	dir := b.TempDir()
	cfg := filepath.Join(dir, "config.json")
	s := Defaults()
	s.SetPath(cfg)
	s.APIKey = strings.Repeat("x", 26) // Synthetic non-empty setting for the benchmark.
	_ = s.Save()
	m, err := NewAgentManager(cfg, testMatrixOwner, nil)
	if err != nil {
		b.Fatal(err)
	}
	b.Cleanup(func() { m.Close() })
	id := "agent-bench-activity"
	sm := &ShellManager{dir: dir, jobs: map[int]*shellJob{}}
	c := newAgentActivityCache()
	closedDone := make(chan struct{})
	close(closedDone)
	preview := json.RawMessage(`{"ok":true,"state":"exited","exit_code":0,"background":false,"output":"` + strings.Repeat("line output payload ", 160) + `"}`)
	for i := 1; i <= 120; i++ {
		key := fmt.Sprintf("call-%03d", i)
		c.put(AgentActivity{ID: key, Tool: "exec_command", State: "completed", Session: i, Preview: preview})
		if i <= 10 {
			code := 0
			c.sessions[i] = key
			sm.jobs[i] = &shellJob{
				result: ShellResult{OK: true, SessionID: i, State: "exited", ExitCode: &code, Output: strings.Repeat("ok ", 200), LoggedBytes: 600, OutputBytes: 600},
				tail:   []byte(strings.Repeat("ok ", 200)),
				done:   closedDone,
			}
		}
	}
	j := &agentJob{record: AgentRecord{ID: id, Parent: testMatrixOwner, State: "completed"}, shell: sm, activity: c}
	m.mu.Lock()
	m.jobs[id] = j
	m.mu.Unlock()
	first, err := m.Activity(testMatrixOwner, id, 0, 0, 120)
	if err != nil {
		b.Fatal(err)
	}
	since := int64(first.(map[string]any)["cursor"].(float64))
	_ = protocol.WorkspaceStreamPart{}
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		res, err := m.Activity(testMatrixOwner, id, since, 0, 120)
		if err != nil {
			b.Fatal(err)
		}
		if len(res.(map[string]any)["items"].([]any)) != 0 {
			b.Fatalf("expected 0 delta items")
		}
	}
}
