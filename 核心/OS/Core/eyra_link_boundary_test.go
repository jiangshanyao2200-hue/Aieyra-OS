// AI-CHAIN: core.rpc -> link.canvas | Offline home dispatch, Lino query and same-turn delivery recovery. | eyra | eyra.chat
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

type eyraLinkFixture struct {
	Tools []ToolDefinition
	Input []struct {
		CallID       string `json:"call_id"`
		Type, Output string
		Content      json.RawMessage
	}
}

func (b eyraLinkFixture) has(name string) bool {
	for _, def := range b.Tools {
		if def.Name == name {
			return true
		}
	}
	return false
}

func (b eyraLinkFixture) receipt(id string) string {
	for _, item := range b.Input {
		if item.Type == "function_call_output" && item.CallID == id {
			return item.Output
		}
	}
	return ""
}

func eyraFixtureTool(w http.ResponseWriter, id, name string, args map[string]any) {
	fixtureAnswer(w, id, "", []any{map[string]any{"type": "function_call", "name": name,
		"id": "fc_" + id, "call_id": id, "arguments": string(rawJSON(args))}})
}

// The two model roles and desktop bridge are local fixtures. Both execution
// paths, the generation-bound dispatch and the returned tool receipts are real.
func TestEyraLinoDelegationRoundTrip(t *testing.T) {
	root, err := filepath.Abs("..")
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("AIEYRA_ROOT", root)
	t.Setenv("AIEYRA_CONFIG_URL", "")
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	var calls, homeCalls, linoCalls atomic.Int32
	desktop := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		var q struct {
			Session   string `json:"session_id"`
			Action    string
			Arguments struct {
				Action    string
				Arguments struct{ Action string }
			}
		}
		if err := json.NewDecoder(req.Body).Decode(&q); err != nil {
			t.Error(err)
			w.WriteHeader(400)
			return
		}
		if q.Action == "home_digest" {
			fmt.Fprint(w, `{"ok":true,"signedIn":false,"events":[]}`)
			return
		}
		if q.Action != "_desktop" {
			t.Error("invalid desktop request", q.Action)
			w.WriteHeader(400)
			return
		}
		if q.Arguments.Action == "modules" {
			fmt.Fprint(w, `{"ok":true,"main_open":true,"active_page":"home","modules":[]}`)
			return
		}
		if q.Session == "" || q.Arguments.Action != "lino_office" || q.Arguments.Arguments.Action != "pulse" {
			t.Error("unexpected office operation", q.Arguments.Action, q.Arguments.Arguments.Action)
			w.WriteHeader(400)
			return
		}
		calls.Add(1)
		fmt.Fprint(w, `{"ok":true,"stations":37,"claims":2,"issues":0,"pending":0}`)
	}))
	defer desktop.Close()
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, req *http.Request) {
		var body eyraLinkFixture
		if err := json.NewDecoder(req.Body).Decode(&body); err != nil {
			t.Error(err)
			return
		}
		if body.has("delegate_task") {
			switch homeCalls.Add(1) {
			case 1:
				eyraFixtureTool(w, "handoff", "delegate_task", map[string]any{"action": "program_send", "program": "link",
					"request_id": "handoff-one", "reason": "offline fixture", "message": "Report the current station count."})
				return
			case 2:
				var receipt struct{ Data struct{ Generation int } }
				if err := json.Unmarshal([]byte(body.receipt("handoff")), &receipt); err != nil || receipt.Data.Generation < 1 {
					t.Errorf("missing delegated generation: %.240s", body.receipt("handoff"))
					break
				}
				eyraFixtureTool(w, "poll", "delegate_task", map[string]any{"action": "program_result", "program": "link",
					"generation": receipt.Data.Generation, "timeout_ms": 5000})
				return
			case 3:
				if !strings.Contains(body.receipt("poll"), "checked-stations-37") {
					t.Errorf("missing verified Lino result: %.280s", body.receipt("poll"))
				}
				fixtureAnswer(w, "verified", "received", nil)
				return
			}
		} else {
			if !body.has("link_query") || strings.Contains(string(rawJSON(body.Input)), "PRIVATE_HOME_MARKER") {
				t.Error("wrong Lino authority or leaked home context")
			}
			switch linoCalls.Add(1) {
			case 1:
				eyraFixtureTool(w, "pulse", "link_query", map[string]any{"action": "pulse"})
				return
			case 2:
				if !strings.Contains(body.receipt("pulse"), "stations") || !strings.Contains(body.receipt("pulse"), "37") {
					t.Errorf("missing office receipt: %.200s", body.receipt("pulse"))
				}
				fixtureAnswer(w, "member", "checked-stations-37", nil)
				return
			}
		}
		t.Error("unexpected provider request")
		fixtureAnswer(w, "unexpected", "stop", nil)
	})
	sessionExperienceModels(t, m)
	h, home := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	if err := h.service.SetCommunityBridge(desktop.URL + "/" + strings.Repeat("b", 64)); err != nil {
		t.Fatal(err)
	}
	contextTestTurn(t, home, "PRIVATE_HOME_MARKER: ask Link to check the station count")
	if calls.Load() != 1 || linoCalls.Load() != 2 || homeCalls.Load() != 3 {
		t.Fatal("wrong request counts", calls.Load(), linoCalls.Load(), homeCalls.Load())
	}
}

// Only a role already granted the terminal may receive continuation instructions.
// Test the model-facing tool projection directly, without broadening home defaults.
func TestEyraForegroundRecoveryUsesDeclaredTool(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	manager := shellTestManager(t)
	command := shellTestCommand(t, "input")
	zero := 0
	command.YieldTimeMS = &zero
	var args map[string]any
	if err := json.Unmarshal(rawJSON(command), &args); err != nil {
		t.Fatal(err)
	}
	start := manager.Execute(context.Background(), terminalCall("exec", args))
	if !start.Pending() || start.SessionID <= 0 {
		t.Fatalf("missing foreground process: %+v", start.Error)
	}
	host := context.WithValue(context.Background(), motherIdentityKey{}, &motherIdentity{})
	denied := WithToolPermissions(host, []string{})
	if notice, err := pendingDeliveryBoundary(denied, manager); notice != "" || err != errUnfinishedShell {
		t.Error("denied terminal offered a continuation")
	}
	ctx := WithToolPermissions(host, []string{"terminal", "exec_command", "write_stdin", "read_shell_output"})
	definitions := FilterToolDefinitions(ctx, ShellToolDefinitions())
	eyraToolDefinitions(definitions, false)
	notice, err := pendingDeliveryBoundary(ctx, manager)
	if err != errUnfinishedShell || notice == "" || strings.Contains(notice, command.Cmd) {
		t.Fatal("invalid foreground boundary", err)
	}
	var pending []struct {
		Tool      string
		Arguments struct {
			Action    string
			SessionID int `json:"session_id"`
		}
	}
	for _, line := range strings.Split(notice, "\n") {
		if strings.HasPrefix(strings.TrimSpace(line), "[{") {
			if e := json.Unmarshal([]byte(line), &pending); e != nil {
				t.Fatal(e)
			}
		}
	}
	if len(pending) != 1 || pending[0].Arguments.Action != "wait" || pending[0].Arguments.SessionID != start.SessionID {
		t.Fatal("recovery lost original identity", pending)
	}
	if len(definitions) != 1 || definitions[0].Name != "use_terminal" || pending[0].Tool != definitions[0].Name {
		t.Errorf("recovery named %q instead of the declared use_terminal", pending[0].Tool)
	}
	result := manager.Execute(context.Background(), terminalCall("input", map[string]any{"session_id": start.SessionID, "chars": "HOME_RECOVERED\n", "yield_time_ms": 2000}))
	result = shellDone(t, manager, result)
	if result.ExitCode == nil || *result.ExitCode != 0 || result.SessionID != start.SessionID || !strings.Contains(result.Output, "HOME_RECOVERED") {
		t.Fatal("original session was not completed")
	}
	if notice, e := pendingDeliveryBoundary(ctx, manager); notice != "" || e != nil {
		t.Error("completed execution remained pending")
	}
}

// A workspace mailbox has no executable job of its own. The callback already
// delivered to this actor must be observable during the same real home run.
func TestEyraLinkReadDuringDeliveredResult(t *testing.T) {
	started, reply := make(chan struct{}), make(chan struct{})
	release, finish := make(chan struct{}), make(chan struct{})
	var calls atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, req *http.Request) {
		var body eyraLinkFixture
		if err := json.NewDecoder(req.Body).Decode(&body); err != nil {
			t.Error(err)
			return
		}
		if !body.has("delegate_task") {
			fixtureAnswer(w, "research", "fixture-member-result", nil)
			return
		}
		switch calls.Add(1) {
		case 1:
			close(started)
			select {
			case <-release:
			case <-req.Context().Done():
				return
			}
		case 2:
			if !strings.Contains(string(rawJSON(body.Input)), "fixture-member-result") {
				t.Error("home did not receive member result")
			}
			close(reply)
			select {
			case <-finish:
			case <-req.Context().Done():
				return
			}
		default:
			t.Error("reading a receipt started another home turn")
		}
		fixtureAnswer(w, "home", "ok", nil)
	})
	h, home := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	defer func() {
		for _, ch := range []chan struct{}{release, finish} {
			select {
			case <-ch:
			default:
				close(ch)
			}
		}
	}()
	contact, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "contact_create",
		"request_id": "reader", "name": "reader", "prompt_text": "Only report the sample.", "model_id": "local-model", "tools": []string{}, "workdir": dir}))
	if err != nil {
		t.Fatal(err)
	}
	if _, err = home.Send("start", "read the member receipt"); err != nil {
		t.Fatal(err)
	}
	select {
	case <-started:
	case <-time.After(10 * time.Second):
		t.Fatal("home did not begin")
	}
	home.mu.Lock()
	actor := home.state.Roles[WorkspaceMatrix]
	home.mu.Unlock()
	invoke := func(params map[string]any) map[string]any {
		t.Helper()
		rec, e := home.manager.Status(home.state.ID, actor)
		if e != nil {
			t.Fatal(e)
		}
		ctx := WithAgentManager(context.Background(), home.manager, actor, nil)
		ctx = context.WithValue(ctx, conversationLinkCallerKey{}, conversationLinkCaller{ID: actor, Generation: rec.Generation})
		result := executeAgents(ctx, ToolCall{Function: FunctionCall{Name: "core_link", Arguments: string(rawJSON(params))}})
		var data map[string]any
		if !result.OK || json.Unmarshal(result.Data, &data) != nil {
			t.Fatal("core link call rejected", params["action"], result.Error)
		}
		return data
	}
	id := invoke(map[string]any{"action": "link_invite", "contact_id": contact.(map[string]any)["id"], "request_id": "invite"})["id"]
	invoke(map[string]any{"action": "link_send", "id": id, "generation": 0, "request_id": "one", "message": "one sample", "brief": "summary"})
	waitCoreLink(t, "missing inbound receipt", func() bool {
		home.mu.Lock()
		defer home.mu.Unlock()
		for _, msg := range home.state.Messages {
			if msg.CoreLink != nil && msg.From == id {
				return true
			}
		}
		return false
	})
	queued := invoke(map[string]any{"action": "link_read"})
	incoming, ok := queued["messages"].([]any)
	if !ok || len(incoming) != 2 || incoming[1].(map[string]any)["state"] != "queued" {
		t.Error("inbox admission not visible while home is busy")
	}
	close(release)
	select {
	case <-reply:
	case <-time.After(10 * time.Second):
		t.Fatal("no resumed home request")
	}
	page := invoke(map[string]any{"action": "link_read"})
	rows, ok := page["messages"].([]any)
	if !ok || len(rows) != 2 || page["has_more"] != false {
		t.Fatal("wrong first page", page)
	}
	member := rows[1].(map[string]any)
	if member["from"] != id || member["kind"] != "result" || member["state"] != "delivered" {
		t.Errorf("received result still reports state=%v kind=%v", member["state"], member["kind"])
	}
	beyond := invoke(map[string]any{"action": "link_read", "after": int64(math.MaxInt64)})
	if beyond["cursor"] != page["cursor"] || beyond["has_more"] != false || len(beyond["messages"].([]any)) != 0 {
		t.Errorf("out-of-range cursor restarted historical pagination: %v", beyond)
	}
	close(finish)
	waitCoreLink(t, "home did not finish", func() bool {
		rec, e := home.manager.Status(home.state.ID, actor)
		return e == nil && rec.State == "completed" && len(rec.TurnOrigins) == 1
	})
	if calls.Load() != 2 {
		t.Fatal("unexpected turn count", calls.Load())
	}
}
