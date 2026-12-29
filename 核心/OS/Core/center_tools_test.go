package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"

	centertool "github.com/aieyra/aieyra-os/tool/base/official/center"
)

func TestCenterProgramToolsMigrationAndStrictIsolation(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) { t.Error("unexpected provider call") })
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}

	// Simulate an untouched v3 Nova contact migrating to v5 first-class flat tools.
	novaID := programContactID("center")
	nova, err := cm.readContact(novaID)
	if err != nil {
		t.Fatal(err)
	}
	nova.ProgramToolsVersion = 3
	nova.Defaults.Tools = []string{"view_image", "web_search", "agents", "toolbox", "software_api", "human"}
	if err := cm.writeContact(nova); err != nil {
		t.Fatal(err)
	}
	if err := cm.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	migrated, err := cm.readContact(novaID)
	if err != nil {
		t.Fatal(err)
	}
	if migrated.ProgramToolsVersion != 5 {
		t.Fatalf("expected ProgramToolsVersion=5, got %d", migrated.ProgramToolsVersion)
	}
	for _, want := range centertool.NovaTools {
		if !slices.Contains(migrated.Defaults.Tools, want) {
			t.Fatalf("migrated Nova missing first-class tool %s: %v", want, migrated.Defaults.Tools)
		}
	}

	// Vex (center_lab) exists with isolated sandbox tools only.
	vex, err := cm.readContact(programContactID("center_lab"))
	if err != nil || vex.Program != "center_lab" || vex.Name != "Vex" {
		t.Fatalf("expected Vex center_lab contact, got %+v err=%v", vex, err)
	}
	for _, want := range centertool.VexTools {
		if !slices.Contains(vex.Defaults.Tools, want) {
			t.Fatalf("Vex missing sandbox tool %s: %v", want, vex.Defaults.Tools)
		}
	}

	// Verify conversationToolDefinitions returns deterministic sorted flat tools.
	novaCtx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{manager: cm, program: "center"})
	novaDefs := conversationToolDefinitions(novaCtx, &Settings{}, migrated.Defaults.Tools)
	novaNames := make([]string, 0, len(novaDefs))
	for _, d := range novaDefs {
		novaNames = append(novaNames, d.Name)
	}
	for _, want := range centertool.NovaTools {
		if !slices.Contains(novaNames, want) {
			t.Fatalf("Nova definitions missing %s: %v", want, novaNames)
		}
	}
	for _, forbidden := range centertool.VexTools {
		if slices.Contains(novaNames, forbidden) {
			t.Fatalf("Nova leaked Vex sandbox tool %s", forbidden)
		}
	}

	// Verify Vex conversationToolDefinitions returns only Vex sandbox tools (zero Nova leakage).
	vexCtx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{manager: cm, program: "center_lab"})
	vexDefs := conversationToolDefinitions(vexCtx, &Settings{}, vex.Defaults.Tools)
	vexNames := make([]string, 0, len(vexDefs))
	for _, d := range vexDefs {
		vexNames = append(vexNames, d.Name)
	}
	for _, want := range centertool.VexTools {
		if !slices.Contains(vexNames, want) {
			t.Fatalf("Vex definitions missing %s: %v", want, vexNames)
		}
	}
	for _, forbidden := range centertool.NovaTools {
		if slices.Contains(vexNames, forbidden) {
			t.Fatalf("Vex leaked Nova tool %s", forbidden)
		}
	}

	// Verify ordinary conversation and other programs cannot acquire or execute any center tool.
	for _, tool := range []string{"center_doctor", "sandbox_lifecycle", "wire_gateway_audit"} {
		if _, err := programToolList([]string{tool}, "browser"); err == nil {
			t.Fatalf("browser should not acquire %s", tool)
		}
		if got, err := conversationToolList([]string{tool}, false); err == nil && slices.Contains(got, tool) {
			t.Fatalf("ordinary conversation should not acquire %s: %v", tool, got)
		}
		if toolAllowed(WithToolPermissions(context.Background(), []string{tool}), tool) {
			t.Fatalf("ordinary conversation toolAllowed leaked %s", tool)
		}
	}

	// Verify Eyra Home definitions contain zero center tools.
	homeDefs := FilterToolDefinitions(WithToolPermissions(context.Background(), firstRingWorkTools()), CodingToolDefinitions(&Settings{}))
	for _, d := range homeDefs {
		if centertool.IsCenterTool(d.Name) {
			t.Fatalf("Eyra Home leaked center tool %s", d.Name)
		}
	}
}

func TestCenterCrossRoleBlockedAndDAGDelegation(t *testing.T) {
	if !partnerDelegationAllowed("center", "center_lab") {
		t.Fatal("center -> center_lab must be allowed")
	}
	for _, pair := range [][2]string{{"center_lab", "center"}, {"center_lab", "center_lab"}, {"browser", "center_lab"}, {"center", "executor"}} {
		if partnerDelegationAllowed(pair[0], pair[1]) {
			t.Fatalf("illegal delegation edge allowed: %s -> %s", pair[0], pair[1])
		}
	}

	// Direct execution without program context -> CENTER_CAPABILITY_DENIED
	res := executeCenterTool(context.Background(), ToolCall{
		ID:       "c1",
		Function: FunctionCall{Name: "center_doctor", Arguments: `{}`},
	})
	if res.OK || res.Error == nil || res.Error.Code != "CENTER_CAPABILITY_DENIED" {
		t.Fatalf("expected CENTER_CAPABILITY_DENIED, got %+v", res)
	}

	// Nova trying to invoke Vex's sandbox_lifecycle -> CENTER_CAPABILITY_DENIED
	novaCtx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{program: "center"})
	res = executeCenterTool(novaCtx, ToolCall{
		ID:       "c2",
		Function: FunctionCall{Name: "sandbox_lifecycle", Arguments: `{"action":"start"}`},
	})
	if res.OK || res.Error == nil || res.Error.Code != "CENTER_CAPABILITY_DENIED" {
		t.Fatalf("Nova must not execute sandbox_lifecycle, got %+v", res)
	}

	// Vex trying to invoke Nova's center_delegate -> CENTER_CAPABILITY_DENIED
	vexCtx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{program: "center_lab"})
	res = executeCenterTool(vexCtx, ToolCall{
		ID:       "c3",
		Function: FunctionCall{Name: "center_delegate", Arguments: `{"action":"send","goal":"loop","request_id":"r1"}`},
	})
	if res.OK || res.Error == nil || res.Error.Code != "CENTER_CAPABILITY_DENIED" {
		t.Fatalf("Vex must not execute center_delegate, got %+v", res)
	}
}

func TestCenterActivityPreview(t *testing.T) {
	act := activityPreview(ToolCall{
		ID:       "t1",
		Function: FunctionCall{Name: "center_doctor", Arguments: `{"view":"summary"}`},
	}, "t1", "")
	if act.Title != "运行态全维体检" || act.Action != "summary" {
		t.Fatalf("unexpected doctor preview: %+v", act)
	}
	act2 := activityPreview(ToolCall{
		ID:       "t2",
		Function: FunctionCall{Name: "center_map_query", Arguments: `{"action":"source_preview","path":"中枢/AIDEBUG/hub.mjs","line":42}`},
	}, "t2", "")
	if act2.Title != "只读源码片段核验" || !slices.Contains(act2.Targets, "中枢/AIDEBUG/hub.mjs") {
		t.Fatalf("unexpected map preview: %+v", act2)
	}
	var inPreview map[string]any
	if err := json.Unmarshal(act2.InputPreview, &inPreview); err != nil || !strings.Contains(string(act2.InputPreview), "hub.mjs") {
		t.Fatalf("expected InputPreview with path, got %s err=%v", string(act2.InputPreview), err)
	}
}

func TestCenterDelegateDAGSendResultCancel(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	hold := make(chan struct{})
	defer close(hold)
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		select {
		case <-r.Context().Done():
		case <-hold:
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"choices":[{"message":{"role":"assistant","content":"{\"schema\":\"aieyra.center.defect-bundle/1\",\"reproduced\":true}"}}]}`))
	})
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	// Configure both Nova (center) and Vex (center_lab) with the test model.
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
	novaBinding := novaBindingRaw.(map[string]any)
	novaSession := novaBinding["session"].(map[string]any)
	novaRec, err := cm.Status(cm.owner, novaSession["id"].(string))
	if err != nil {
		t.Fatal(err)
	}

	// Bind Nova context while still idle -> must fail closed with PROGRAM_SESSION_INACTIVE.
	idleCtx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{
		manager: cm,
		record:  novaRec,
		program: "center",
	})
	idleRes := executeCenterTool(idleCtx, ToolCall{
		ID:       "del-idle",
		Function: FunctionCall{Name: "center_delegate", Arguments: `{"action":"send","request_id":"req-idle","goal":"should fail"}`},
	})
	if idleRes.OK || idleRes.Error == nil || idleRes.Error.Code != "PROGRAM_SESSION_INACTIVE" {
		t.Fatalf("expected PROGRAM_SESSION_INACTIVE on idle Nova, got %+v", idleRes)
	}

	// Start an actual running generation on Nova (held open by test HTTP server).
	novaRunning, err := cm.Send(cm.owner, novaRec.ID, "nova-turn-1", "请帮我排查当前异常")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = cm.CancelGeneration(cm.owner, novaRunning.ID, novaRunning.Generation) }()
	novaCtx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{
		manager: cm,
		record:  novaRunning,
		program: "center",
	})
	// 1. Send delegated verification task to Vex with stable request_id.
	sendRes := executeCenterTool(novaCtx, ToolCall{
		ID: "del-1",
		Function: FunctionCall{
			Name:      "center_delegate",
			Arguments: `{"action":"send","request_id":"req-dag-1","goal":"复现脏配置问题","target_nodes":["api.models"],"budget_sec":120,"clone_sanitized_config":true}`,
		},
	})
	if !sendRes.OK {
		t.Fatalf("center_delegate send failed: %+v", sendRes)
	}
	var data map[string]any
	if err := json.Unmarshal(sendRes.Data, &data); err != nil {
		t.Fatalf("unmarshal sendRes.Data failed: %v", err)
	}
	if data["program"] != "center_lab" || int(data["max_depth"].(float64)) != 1 || int(data["max_tool_rounds"].(float64)) != 16 {
		t.Fatalf("unexpected delegate metadata: %+v", data)
	}
	gen := int(data["generation"].(float64))
	if gen < 1 {
		t.Fatalf("expected generation >= 1, got %d", gen)
	}
	vexID := data["id"].(string)
	vex, err := cm.Status(cm.owner, vexID)
	if err != nil {
		t.Fatal(err)
	}
	submitted, err := time.Parse(time.RFC3339Nano, vex.SubmittedAt)
	budget := vex.activeCenterBudget()
	if err != nil || budget == nil || budget.DeadlineMS != submitted.Add(120*time.Second).UnixMilli() || budget.ToolLimit != vex.ToolTurns+16 {
		t.Fatalf("Vex execution budget differs from its receipt: %+v", budget)
	}
	clone := copyRecord(vex)
	if clone.CenterBudget == budget || clone.CenterBudget == nil || *clone.CenterBudget != *budget {
		t.Fatal("copyRecord did not isolate the Vex budget")
	}
	clone.CompactionRun = "maintenance"
	if clone.activeCenterBudget() != nil {
		t.Fatal("maintenance inherited the Vex budget")
	}
	clone.CompactionRun = ""
	clone.Generation++
	if clone.activeCenterBudget() != nil {
		t.Fatal("another generation inherited the Vex budget")
	}

	// 2. Idempotent retry with the same request_id must return the same generation without double-dispatch.
	dupRes := executeCenterTool(novaCtx, ToolCall{
		ID: "del-2",
		Function: FunctionCall{
			Name:      "center_delegate",
			Arguments: `{"action":"send","request_id":"req-dag-1","goal":"复现脏配置问题","target_nodes":["api.models"],"budget_sec":120,"clone_sanitized_config":true}`,
		},
	})
	if !dupRes.OK {
		t.Fatalf("idempotent center_delegate send failed: %+v", dupRes)
	}
	var dupData map[string]any
	if err := json.Unmarshal(dupRes.Data, &dupData); err != nil {
		t.Fatalf("unmarshal dupRes.Data failed: %v", err)
	}
	if int(dupData["generation"].(float64)) != gen {
		t.Fatalf("idempotent send changed generation: want %d got %v", gen, dupData)
	}
	replay, err := cm.Status(cm.owner, vexID)
	if err != nil || replay.CenterBudget == nil || *replay.CenterBudget != *budget {
		t.Fatalf("replay changed Vex budget: %+v err=%v", replay.CenterBudget, err)
	}

	// 3. Defense-in-depth max_depth=1: a delegated child record (Hops >= 1) cannot re-delegate even if marked center.
	nestedRec := novaRunning
	nestedRec.TurnOrigins = map[string]conversationLinkOrigin{"x": {Kind: "message", Scope: novaRunning.ID, From: novaRunning.ID, Hops: 1}}
	nestedCtx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{
		manager: cm, record: nestedRec, program: "center",
	})
	nestedRes := executeCenterTool(nestedCtx, ToolCall{
		ID:       "del-nested",
		Function: FunctionCall{Name: "center_delegate", Arguments: `{"action":"send","request_id":"r-nest","goal":"loop"}`},
	})
	if nestedRes.OK {
		t.Fatalf("nested delegation should be blocked by max_depth=1: %+v", nestedRes)
	}

	// A generation alone cannot override a supplied, mismatched request key.
	for _, action := range []string{"result", "cancel"} {
		args, _ := json.Marshal(map[string]any{"action": action, "generation": gen, "request_id": "other"})
		got := executeCenterTool(novaCtx, ToolCall{
			ID:       "wrong-" + action,
			Function: FunctionCall{Name: "center_delegate", Arguments: string(args)},
		})
		if got.OK {
			t.Errorf("center_delegate(%s) accepted an unrelated request_id", action)
		}
	}
	missing := executeCenterTool(novaCtx, ToolCall{
		ID:       "missing-cancel-key",
		Function: FunctionCall{Name: "center_delegate", Arguments: string(rawJSON(map[string]any{"action": "cancel", "generation": gen}))},
	})
	if missing.OK {
		t.Error("center_delegate(cancel) accepted a missing request_id")
	}

	// 4. Cancel delegated Vex generation cleanly.
	cancelArgs, _ := json.Marshal(map[string]any{"action": "cancel", "generation": gen, "request_id": "req-dag-1"})
	cancelRes := executeCenterTool(novaCtx, ToolCall{
		ID:       "del-cancel",
		Function: FunctionCall{Name: "center_delegate", Arguments: string(cancelArgs)},
	})
	if !cancelRes.OK {
		t.Fatalf("center_delegate cancel failed: %+v", cancelRes)
	}

	// The parent can stop after the tool checked Nova but before Vex receives
	// the message. Reproduce this order at the actual locked admission point.
	stopped, err := cm.Wait(context.Background(), cm.owner, vexID, 5000)
	if err != nil || activeAgent(stopped.State) {
		t.Fatalf("Vex did not stop: state=%s err=%v", stopped.State, err)
	}
	key := "center-delegate:" + novaRunning.ID + ":"
	late := context.WithValue(novaCtx, conversationLinkOriginKey{}, stopped.TurnOrigins[key+"req-dag-1"])
	late = context.WithValue(late, partnerDelegateReopenKey{}, true)
	late = context.WithValue(late, centerBudgetKey{}, 120)
	if err := cm.CancelGeneration(cm.owner, novaRunning.ID, novaRunning.Generation); err != nil {
		t.Fatal(err)
	}
	if rec, err := cm.sendGenerationScoped(late, cm.owner, vexID, key+"late", "late", taskMessageHash("late"), gen, nil); err == nil {
		_ = cm.CancelGeneration(cm.owner, vexID, rec.Generation)
		t.Fatalf("cancelled Nova revived Vex at generation %d", rec.Generation)
	}
	if rec, err := cm.Status(cm.owner, vexID); err != nil || rec.Generation != gen || rec.State != stopped.State {
		t.Fatalf("rejected dispatch changed Vex: generation=%d state=%s err=%v", rec.Generation, rec.State, err)
	}
}

func TestCenterReceiptFailureWithoutMessage(t *testing.T) {
	for _, raw := range []string{`{"ok":false,"code":"FAILED"}`, `{"tool_ok":false,"data":{"x":2}}`, `null`, `{}`, "not-json"} {
		r := decodeCenterReceipt("定位", json.RawMessage(raw))
		if r.OK || r.Error == nil || r.Error.Code == "" || r.Error.Message == "" {
			t.Fatalf("accepted invalid result %s", raw)
		}
	}
	ok := decodeCenterReceipt("读图", json.RawMessage(`{"ok":true,"data":{"tool_ok":true,"rows":[]}}`))
	if !ok.OK || string(ok.Data) != `{"tool_ok":true,"rows":[]}` {
		t.Fatal("lost valid empty result")
	}
}
