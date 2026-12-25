// AI-CHAIN: os.matrix-library -> core.rpc | Prove the short catalogue reaches only its own Windows test window. | workspace | workspace.library
package CORE

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestPortableComputerSelection(t *testing.T) {
	for _, mode := range []string{"custom", "none", "all"} {
		ids := []string{"computer", "computer"}
		patch := contactPatch{ToolsMode: mode, Tools: &ids}
		extra, err := portableSelection(&patch, true)
		if err != nil {
			t.Fatal(err)
		}
		enabled := mode != "none"
		if slices.Contains(extra, "toolbox") != enabled || slices.Contains(extra, "computer") != enabled || slices.Contains(*patch.Tools, "computer") {
			t.Fatal(mode, extra, *patch.Tools)
		}
		if mode == "custom" && (len(extra) != 2 || len(*patch.Tools) != 0) {
			t.Fatal(extra)
		}
	}
	for _, program := range []string{"workstation", "workspace", "executor", "eyra"} {
		c := conversationContact{Program: program}
		if program == "eyra" {
			c = conversationContact{Builtin: "eyra"}
		}
		row := map[string]any{}
		projectPortableContact(row, c, nil)
		if slices.Contains(row["tool_grants"].([]string), "computer") != (program != "workspace") {
			t.Fatal(program, row)
		}
	}
}

func portableWindowTest(t *testing.T, h *WorkspaceHost) (*portableRun, context.Context) {
	t.Helper()
	m := &AgentManager{service: h.service, linkHome: h, owner: testMatrixOwner, config: h.config}
	p := &portableRun{host: h, manager: m, record: AgentRecord{ID: "private-observer"}, scope: "home/" + m.owner, slot: matrixToken(), who: "Eyra", program: "eyra"}
	ctx := WithSettingsService(context.WithValue(context.Background(), portableKey{}, p), m.service, p.record.ID)
	t.Cleanup(p.finish)
	return p, ctx
}

func windowBox(t *testing.T, ctx context.Context, action string, args map[string]any) ToolboxResult {
	t.Helper()
	p := portable(ctx)
	call := ToolCall{ID: matrixToken(), Function: FunctionCall{Name: "toolbox", Arguments: string(rawJSON(map[string]any{"action": action, "name": "computer", "arguments": args}))}}
	if e := p.declared(call); e != nil {
		t.Fatal(e)
	}
	var state ToolboxState
	r := state.Execute(ctx, p.host.config, call)
	p.received(call, ToolReceipt{Output: string(rawJSON(r))})
	return r
}

func TestPortableComputerGrant(t *testing.T) {
	if runtime.GOOS != "windows" {
		t.Skip("Windows only")
	}
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected provider") })
	h, _ := openCoreLinkHome(t, m.config, dir)
	p, ctx := portableWindowTest(t, h)
	for _, off := range []context.Context{context.Background(), WithSettingsService(ctx, h.service, "wrong"), WithSettingsService(ctx, NewSettingsService(m.config), p.record.ID)} {
		if _, cat := p.definitions(off, nil); strings.Contains(cat, "computer") {
			t.Fatal("unbound service", cat)
		}
	}
	defs, cat := p.definitions(ctx, []ToolDefinition{{Name: "computer"}})
	if len(defs) != 1 || defs[0].Name != "use_toolbox" || !strings.Contains(cat, "computer") || strings.Contains(cat, "element_id") {
		t.Fatal(cat)
	}
	p.publish(defs)
	if p.declared(ToolCall{Function: FunctionCall{Name: "computer"}}) == nil {
		t.Fatal("undeclared outer computer")
	}
	open := func() {
		t.Helper()
		if r := windowBox(t, ctx, "open", nil); !r.OK || !strings.Contains(string(r.Data), "window_id") {
			t.Fatal("manual", r.Error)
		}
	}
	switchTool := func(rev int, id string, on bool) {
		t.Helper()
		if _, e := h.portableOffice(ctx, rawJSON(map[string]any{"action": "tool_switch", "revision": rev, "name": id, "enabled": on})); e != nil {
			t.Fatal(e)
		}
	}
	open()
	switchTool(0, "computer", false)
	if r := windowBox(t, ctx, "open", nil); r.OK || p.isOpen("computer") {
		t.Fatal("opened while disabled")
	}
	switchTool(1, "computer", true)
	args := map[string]any{"action": "list", "pid": os.Getpid()}
	if r := windowBox(t, ctx, "call", args); r.OK || r.Error.Code != "toolbox_denied" {
		t.Fatal("restored old grant")
	}
	// Block inside the local RPC. Turning the library off must reach this
	// pending request; no Windows action or network provider is involved.
	entered := make(chan struct{})
	stop := make(chan struct{})
	stub := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct{ Method string }
		if json.NewDecoder(r.Body).Decode(&body) != nil || body.Method != "agent:computer" {
			t.Error("unknown request")
			return
		}
		close(entered)
		select {
		case <-stop:
		case <-r.Context().Done():
		}
	}))
	defer stub.Close()
	defer close(stop)
	h.service.mu.Lock()
	h.service.endpoint = stub.URL + "/renderer/index.html"
	h.service.mu.Unlock()
	open()
	done := make(chan ToolboxResult, 1)
	go func() { done <- windowBox(t, ctx, "call", args) }()
	select {
	case <-entered:
	case r := <-done:
		t.Fatal("RPC did not start", r.Error)
	case <-time.After(5 * time.Second):
		t.Fatal("RPC timeout")
	}
	switchTool(2, "toolbox", false)
	select {
	case r := <-done:
		if r.OK || !strings.Contains(r.Error.Message, "重新观察") {
			t.Fatal(r.Error)
		}
	case <-time.After(4 * time.Second):
		t.Fatal("revocation did not cancel pending operation")
	}
	switchTool(3, "toolbox", true)
	if p.isOpen("computer") {
		t.Fatal("stale grant")
	}
}

func verifyPortableWindowBridge(t *testing.T, m *AgentManager, pid int) {
	t.Helper()
	t.Setenv("AIEYRA_COMPUTER_LAB_PID", strconv.Itoa(pid))
	t.Setenv("AIEYRA_CONFIG_URL", "")
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	p, ctx := portableWindowTest(t, h)
	defer p.finish()
	defs, cat := p.definitions(ctx, nil)
	p.publish(defs)
	if !strings.Contains(cat, "computer") {
		t.Fatal("window tool unavailable")
	}
	invoke := func(args map[string]any, want bool) map[string]any {
		t.Helper()
		if r := windowBox(t, ctx, "open", nil); !r.OK || !strings.Contains(string(r.Data), "window_id") {
			t.Fatal("no window manual", r.Error)
		}
		defs, _ = p.definitions(ctx, nil)
		p.publish(defs)
		r := windowBox(t, ctx, "call", args)
		var v map[string]any
		if r.OK != want || json.Unmarshal(r.Data, &v) != nil || v["ok"] != want {
			t.Fatalf("computer %v: unexpected receipt %v %v", args["action"], r.Error, v["error"])
		}
		if p.isOpen("computer") {
			t.Fatal("not single use")
		}
		return v
	}
	list := invoke(map[string]any{"action": "list", "pid": pid}, true)
	entries, _ := list["windows"].([]any)
	var target map[string]any
	for _, item := range entries {
		w := item.(map[string]any)
		if w["pid"] != float64(pid) {
			t.Fatal("unrelated window")
		}
		if w["title"] == "Matrix" {
			target = w
		}
	}
	if target == nil {
		t.Fatal("owned Matrix window absent")
	}
	attached := invoke(map[string]any{"action": "attach", "pid": pid, "path": target["path"], "handle": target["handle"], "started": target["started"]}, true)
	if attached["presentation"] != "display" || attached["window_id"] == nil {
		t.Fatal("not read only")
	}
	inspect := map[string]any{"action": "observe", "window_id": attached["window_id"], "limit": 5}
	seen := invoke(inspect, true)
	path, _ := seen["path"].(string)
	if f, e := os.Stat(path); e != nil || f.Size() < 100 || seen["revision"] == nil || seen["content_trust"] != "untrusted_window_data" {
		t.Fatal("missing owned capture", e)
	}
	owner := p.windows.owner
	other, otherCtx := portableWindowTest(t, h)
	otherDefs, _ := other.definitions(otherCtx, nil)
	other.publish(otherDefs)
	if !windowBox(t, otherCtx, "open", nil).OK || windowBox(t, otherCtx, "call", inspect).OK {
		t.Fatal("run lease escaped")
	}
	other.finish()
	if owner == "" {
		t.Fatal("no lease")
	}
	p.finish()
	raw, e := h.service.CallTool(ctx, "computer", owner, rawJSON(inspect))
	if e != nil || !strings.Contains(string(raw), "Unknown window") {
		t.Fatal("window survived run cleanup", e)
	}
	t.Log("Toolbox: opened short catalogue, listed only owned PID, attached display-only, observed native pixels, rejected foreign run, released observations")
}

// Use the normal paired conversation, model request assembler and durable
// tool loop. The only provider is a local synthetic Responses server.
func verifyVeraWindowTurn(t *testing.T, pid int) {
	t.Helper()
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	var steps atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		step := int(steps.Add(1))
		data, err := io.ReadAll(r.Body)
		var q struct{ Tools []ToolDefinition }
		if err != nil || json.Unmarshal(data, &q) != nil {
			t.Error("no request")
			return
		}
		var box bool
		for _, d := range q.Tools {
			if d.Name == "toolbox" {
				box = true
			}
			if d.Name == "computer" {
				t.Error("catalogue tool declared directly")
			}
		}
		if !box || !strings.Contains(string(data), "computer 观察") || !strings.Contains(string(data), "OS 首页公共工具") || !strings.Contains(string(data), "当前职责为系统协作") {
			t.Errorf("missing active toolbox, program role or public desktop directory at %d", step)
		}
		id := "vera-window-" + strconv.Itoa(step)
		if step > 2 {
			if strings.Contains(string(data), "element_id") || !strings.Contains(string(data), "manual_state") {
				t.Error("closed manual still takes up the following request")
			}
			if !strings.Contains(string(data), "untrusted_window_data") || !strings.Contains(string(data), "window_state") || !strings.Contains(string(data), "Matrix") {
				t.Error("no native observation in tool history")
			}
			fixtureAnswer(w, id, "已核对样窗", nil)
			return
		}
		order := map[string]any{"action": "open", "name": "computer"}
		if step == 1 && strings.Contains(string(data), "element_id") {
			t.Error("computer manual inflated first request")
		}
		if step == 2 {
			if !strings.Contains(string(data), "window_id") {
				t.Error("no manual on open")
			}
			order["action"] = "call"
			order["arguments"] = map[string]any{"action": "list", "pid": pid}
		}
		fixtureAnswer(w, id, "", []any{map[string]any{"type": "function_call", "id": "fc_" + id, "call_id": "call_" + id, "name": "toolbox", "arguments": string(rawJSON(order))}})
	})
	sessionExperienceModels(t, m)
	h, home := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	home.mu.Lock()
	homeID := home.state.ID
	home.mu.Unlock()
	ctx := context.Background()
	v, e := h.conversationCall(ctx, rawJSON(map[string]any{"action": "program_open", "program": "workstation", "home_session": homeID}))
	if e != nil {
		t.Fatal(e)
	}
	id := v.(map[string]any)["session"].(map[string]any)["id"].(string)
	turn, e := programTaskFixture(t, h, "workstation", map[string]any{"action": "send", "id": id, "message": "检查本次测试样窗", "request_id": "verify-owned-pid", "home_session": homeID})
	if e != nil {
		t.Fatal(e)
	}
	manager, e := h.conversationManager()
	if e != nil {
		t.Fatal(e)
	}
	state, e := manager.Wait(ctx, manager.owner, turn.(AgentRecord).ID, 28000)
	if e != nil || activeAgent(state.State) || state.Error != "" || steps.Load() != 3 {
		t.Fatalf("paired turn: %v, state %s, requests %d", e, state.State, steps.Load())
	}
	h.toolControl.mu.Lock()
	stamp := h.toolControl.last["computer"]
	h.toolControl.mu.Unlock()
	if stamp.Who != "Vera" || stamp.State != "已回执" {
		t.Fatalf("wrong computer receipt %+v", stamp)
	}
	t.Log("Vera: original paired chat → 3 local Responses requests → toolbox open/call → authenticated native listing → committed receipt")
}
