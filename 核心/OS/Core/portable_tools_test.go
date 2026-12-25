package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
)

func TestPortableVera(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	var n atomic.Int32
	target := filepath.Join(t.TempDir(), "proof.txt")
	if err := os.WriteFile(target, []byte("role-access-proof"), 0600); err != nil {
		t.Fatal(err)
	}
	inputs := []string{
		`{"action":"open","name":"members"}`,
		`{"action":"call","name":"members","arguments":{"action":"create","name":"构图","toolsMode":"none","request_id":"p1"}}`,
		`{"action":"open","name":"members"}`,
		`{"action":"call","name":"members","arguments":{"action":"create","name":"构图","toolsMode":"none","request_id":"p1"}}`,
		`{"action":"open","name":"members"}`,
		`{"action":"call","name":"members","arguments":{"action":"create","name":"索引","toolsMode":"custom","tools":["read_file"],"request_id":"p2"}}`,
	}
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		i := int(n.Add(1))
		data, _ := io.ReadAll(r.Body)
		var q struct {
			Tools []ToolDefinition
			Model string
		}
		_ = json.Unmarshal(data, &q)
		var names []string
		for _, d := range q.Tools {
			names = append(names, d.Name)
		}
		id := fmt.Sprintf("v%d", i)
		if i <= len(inputs) {
			if !slices.Contains(names, "toolbox") {
				t.Error("missing toolbox", i, names)
			}
			fixtureAnswer(w, id, "", []any{map[string]any{"type": "function_call", "id": "fc_" + id, "call_id": "call_" + id, "name": "toolbox", "arguments": inputs[i-1]}})
			return
		}
		if (i == 3 || i == 5 || i == 7) && !strings.Contains(string(data), "created_by") {
			t.Errorf("creation receipt %d %s", i, string(data[max(0, len(data)-520):]))
		}
		if i == 7 && !strings.Contains(string(data), "索引") {
			t.Errorf("missing member receipt %s", string(data[max(0, len(data)-480):]))
		}
		if i >= 8 && q.Model != "session-model" {
			t.Errorf("session binding lost %d %q", i, q.Model)
		}
		if i == 8 {
			if strings.Contains(string(data), "computer 观察") || strings.Contains(string(data), "OS 首页公共工具") {
				t.Error("pure chat still advertises a working tool", i)
			}
		}
		if i == 8 && len(names) != 0 {
			t.Error("pure chat leaked", names)
		}
		if i >= 9 && (len(names) != 1 || names[0] != "read_file") {
			t.Error("restricted contact", names)
		}
		if i == 9 {
			fixtureAnswer(w, id, "", []any{map[string]any{"type": "function_call", "id": "fc_test_read", "call_id": "call_test_read", "name": "read_file", "arguments": string(rawJSON(map[string]any{"path": target}))}})
			return
		}
		if i == 10 && !strings.Contains(string(data), "role-access-proof") {
			t.Error("no read receipt")
		}
		fixtureAnswer(w, id, "end", nil)
	})
	sessionExperienceModels(t, m)
	settings, e := Load(m.config)
	if e != nil {
		t.Fatal(e)
	}
	profile := settings.APIProfiles[0]
	profile.ID, profile.Model = "session-choice", "session-model"
	settings.APIProfiles = append(settings.APIProfiles, profile)
	if e = settings.Save(); e != nil {
		t.Fatal(e)
	}
	h, home := openCoreLinkHome(t, m.config, dir)
	ctx := context.Background()
	call := func(host *WorkspaceHost, v map[string]any) any {
		t.Helper()
		res, e := host.conversationCall(ctx, rawJSON(v))
		if e != nil {
			t.Fatal(e)
		}
		return res
	}
	send := func(host *WorkspaceHost, id, scope string) {
		t.Helper()
		args := map[string]any{"action": "send", "id": id, "message": "test", "request_id": "sample-" + id, "home_session": scope}
		program := ""
		if scope != "" {
			program = "workstation"
		}
		sent, err := programTaskFixture(t, host, program, args)
		if err != nil {
			t.Fatal(err)
		}
		x := sent.(AgentRecord)
		manager, _ := host.conversationManager()
		r, e := manager.Wait(ctx, manager.owner, x.ID, 28000)
		if e != nil || activeAgent(r.State) || r.Error != "" {
			t.Fatalf("turn %v %s %v, requests=%d", e, r.State, r.Error, n.Load())
		}
	}
	home.mu.Lock()
	homeID := home.state.ID
	home.mu.Unlock()
	view := call(h, map[string]any{"action": "program_open", "program": "workstation", "home_session": homeID}).(map[string]any)
	send(h, view["session"].(map[string]any)["id"].(string), homeID)
	if s, e := h.conversations.Status(h.conversations.owner, view["session"].(map[string]any)["id"].(string)); e != nil || len(s.MemberCards) != 2 {
		t.Fatalf("member cards %+v %v", s.MemberCards, e)
	}
	if n.Load() != 7 {
		t.Fatal(n.Load())
	}
	h.Close()
	next, _ := openCoreLinkHome(t, m.config, dir)
	contacts, _ := next.conversationManager()
	rows, e := contacts.listContacts()
	if e != nil {
		t.Fatal(e)
	}
	names := map[string]string{}
	for _, row := range rows {
		if row["created_by"] == "Vera" {
			names[row["name"].(string)] = row["id"].(string)
		}
	}
	if len(names) != 2 {
		t.Fatal("creation replay", names)
	}
	defer next.Close()
	for _, id := range names {
		r, e := contacts.Status(contacts.owner, id)
		if e != nil {
			t.Fatal(e)
		}
		call(next, map[string]any{"action": "session_model", "id": id, "revision": r.ConversationRevision, "model_id": profile.ID})
	}
	send(next, names["构图"], "")
	send(next, names["索引"], "")
	if n.Load() != 10 {
		t.Fail()
	}
}

func TestPortableReceipts(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) { t.Error("unexpected call") })
	h, _ := openCoreLinkHome(t, m.config, dir)
	ctx := context.Background()
	eyra := &portableRun{host: h, manager: m, scope: "home/test", program: "eyra", who: "Eyra", slot: "unit", open: map[string]bool{}}
	vera := &portableRun{host: h, manager: m, scope: "home/test", program: "workstation"}
	req := portableArgs{Action: "send", To: "Vera", Brief: "核对状态", Request: "q1", Task: "job1"}
	x, e := eyra.deliver(ctx, req)
	if e != nil {
		t.Fatal(e)
	}
	first := x.(linkBrief)
	if first.State != "delivered" || first.Completed != "" {
		t.Fatal(first)
	}
	if dup, e := eyra.deliver(ctx, req); e != nil || dup != first {
		t.Fatal(dup, e)
	}
	req.Brief = "changed"
	if _, e := eyra.deliver(ctx, req); e == nil {
		t.Error("request collision")
	}
	inbox, e := vera.deliver(ctx, portableArgs{Action: "inbox"})
	if e != nil || len(inbox.([]linkBrief)) != 1 {
		t.Fatal(e)
	}
	ack := portableArgs{Action: "finish", Delivery: first.ID, Result: "完成"}
	if _, e = eyra.deliver(ctx, ack); e == nil {
		t.Error("sender completed")
	}
	if _, e = vera.deliver(ctx, ack); e != nil {
		t.Fatal(e)
	}
	status, e := eyra.deliver(ctx, portableArgs{Action: "status", Delivery: first.ID})
	if e != nil || status.(linkBrief).State != "completed" {
		t.Fatal(status, e)
	}
	vera.scope = "home/other"
	if _, e = vera.deliver(ctx, portableArgs{Action: "status", Delivery: first.ID}); e == nil {
		t.Error("cross room")
	}
	ctx = context.WithValue(WithToolPermissions(ctx, []string{"read_file"}), portableKey{}, eyra)
	defs, _ := eyra.definitions(ctx, []ToolDefinition{{Name: "read_file"}})
	eyra.publish(defs)
	defer eyra.finish()
	ready := func() bool {
		t.Helper()
		r, e := h.portableOffice(ctx, rawJSON(map[string]any{"action": "tool_directory"}))
		if e != nil {
			t.Fatal(e)
		}
		for _, row := range r.(map[string]any)["rows"].([]map[string]any) {
			if row["id"] == "read_file" {
				return row["ready"].(bool)
			}
		}
		t.Fatal("missing read_file")
		return false
	}
	if ready() {
		t.Fatal("only declared, not admitted")
	}
	eyra.admitted("read_file")
	if !ready() {
		t.Fatal("admission not reported")
	}
	open := ToolCall{ID: "a", Function: FunctionCall{Name: "toolbox", Arguments: `{"action":"open","name":"read_file"}`}}
	if r := eyra.toolbox(ctx, open); !r.OK {
		t.Fatal(r)
	}
	if _, e = h.portableOffice(ctx, rawJSON(map[string]any{"action": "tool_switch", "revision": 0, "name": "read_file", "enabled": false})); e != nil {
		t.Fatal(e)
	}
	if ready() {
		t.Fatal("stale admission after switch")
	}
	open.Function.Arguments = `{"action":"call","name":"read_file","arguments":{"path":"any"}}`
	if _, e = eyra.unwrap(ctx, open); e == nil || !strings.Contains(e.Error(), "关闭") {
		t.Fatal(e)
	}
	if toolAllowed(ctx, "read_file") {
		t.Error("direct bypass")
	}
	ctx = WithToolPermissions(ctx, []string{"terminal", "exec_command", "write_stdin"})
	cmd := terminalCall("exec", map[string]any{"cmd": "echo example"})
	if e = permittedCall(ctx, cmd); e != nil {
		t.Fatal(e)
	}
	if _, e = h.portableOffice(ctx, rawJSON(map[string]any{"action": "tool_switch", "revision": 1, "name": "exec_command", "enabled": false})); e != nil {
		t.Fatal(e)
	}
	if e = permittedCall(ctx, cmd); e == nil || !strings.Contains(e.Error(), "exec_command") {
		t.Fatal("terminal wrapper bypass", e)
	}
	if e = permittedCall(ctx, terminalCall("wait", map[string]any{"session_id": 1})); e != nil {
		t.Fatal(e)
	}
	if _, e = os.Stat(filepath.Join(PrivatePaths(h.config).Programs, "os", "tool-permissions.json")); e != nil {
		t.Error(e)
	}
}
