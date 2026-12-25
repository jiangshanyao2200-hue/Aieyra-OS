package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"os"

	"strings"
	"sync/atomic"
	"testing"
)

func TestEyraOldNativeToolHistoryKeepsPairingAndPositions(t *testing.T) {
	opaque := json.RawMessage(`{"type":"reasoning","encrypted_content":"unchanged"}`)
	call := ToolCall{ID: "old-id", Function: FunctionCall{Name: "agents", Arguments: `{"action":"program_send"}`}}
	oldState := Message{Role: RoleUser, Name: "aieyra_situation", Content: "outdated", ContextObservation: true}
	for _, native := range []string{
		`[{"type":"thinking","signature":"signed"},{"type":"tool_use","id":"old-id","name":"agents","input":{}}]`,
		`[{"text":"thinking","thoughtSignature":"signed"},{"functionCall":{"name":"agents","args":{}}}]`,
	} {
		messages := []Message{
			{Role: RoleUser, Content: "original"}, oldState,
			{Role: RoleAssistant, ToolCalls: []ToolCall{call}, ResponseItems: []json.RawMessage{opaque, rawJSON(map[string]string{"type": "function_call", "name": "agents", "call_id": "old-id"})}, NativeContent: json.RawMessage(native)},
			{Role: RoleTool, Name: "agents", ToolCallID: call.ID, Content: `{"ok":true}`}, oldState, {Role: RoleUser, Content: "latest"},
		}
		view := eyraHistory(messages, true, "other-provider")
		reply := view.messages[1]
		if len(view.messages) != 4 || view.archiveCut(3) != 5 || view.archiveCut(4) != 6 || view.messages[3].Content != "latest" {
			t.Fatal("lost archive coordinate or actual user turn")
		}
		if reply.ToolCalls[0].Function.Name != "delegate_task" || view.messages[2].Name != "delegate_task" || view.messages[2].ToolCallID != call.ID || string(reply.NativeContent) != native || !strings.Contains(string(reply.ResponseItems[1]), `"agents"`) || string(reply.ResponseItems[0]) != string(opaque) {
			t.Fatal("wire call, result or signed metadata lost")
		}
		same := eyraHistory(messages, true, "")
		if same.messages[1].ToolCalls[0].Function.Name != "agents" || same.messages[2].Name != "agents" || string(same.messages[1].NativeContent) != native {
			t.Fatal("native replay renamed a signed historical call or mismatched its result")
		}
		if messages[2].ToolCalls[0].Function.Name != "agents" || string(messages[2].NativeContent) != native || !strings.Contains(string(messages[2].ResponseItems[1]), `"agents"`) {
			t.Fatal("archive was mutated")
		}
	}
	for _, wireName := range []string{"terminal", "use_terminal"} {
		signed := Message{Role: RoleAssistant, Provider: "same", ToolCalls: []ToolCall{{ID: "signed", Function: FunctionCall{Name: wireName, Arguments: "{}"}, ExtraContent: json.RawMessage(`{"signature":"preserve"}`)}}}
		eyraExecutionNames(&signed)
		restored := Message{}
		if err := json.Unmarshal(rawJSON(signed), &restored); err != nil {
			t.Fatal(err)
		}
		v := eyraHistory([]Message{restored, {Role: RoleTool, ToolCallID: "signed", Name: "terminal", Content: "{}"}}, true, "same")
		if restored.ToolCalls[0].Function.Name != "terminal" || v.messages[0].ToolCalls[0].Function.Name != wireName || v.messages[1].Name != wireName {
			t.Fatal("signed Chat call lost original name", wireName)
		}
	}
}

func TestEyraHomeCurrentContextAcrossReopen(t *testing.T) {
	useTestStage(t, ReleaseStage{TeamCollaboration: true, Toolbox: true, LinkSituation: true, CLI: true})
	var err error
	var turns atomic.Int32
	var schema, prefix, openReceipt string
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Input []struct {
				Type, Role, Name, Output string
				Content                  json.RawMessage
				CallID                   string `json:"call_id"`
			}
			Tools json.RawMessage
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Error(err)
			return
		}
		n := int(turns.Add(1))
		if n == 1 {
			schema = string(req.Tools)
		}
		if string(req.Tools) != schema || !strings.Contains(schema, `"name":"use_toolbox"`) || !strings.Contains(schema, `"name":"use_center"`) {
			t.Error("schema changed or missing public tools", n)
		}
		sections := map[string]string{}
		var order []string
		var history, toolAfterOpen string
		for _, item := range req.Input {
			var content string
			if json.Unmarshal(item.Content, &content) != nil {
				content = string(item.Content)
			}
			head, body, found := strings.Cut(content, "\n")
			if found && head == "[Aieyra runtime context]" {
				key, value, _ := strings.Cut(body, "\n")
				key = strings.TrimPrefix(key, "section: ")
				if _, exists := sections[key]; exists {
					t.Error("repeated snapshot", n, key)
				}
				sections[key] = value
				order = append(order, key)
				continue
			}
			if len(order) > 0 {
				t.Error("dialogue followed snapshot", n)
			}
			history += content + item.Name + item.Output
			if item.CallID == "open-project" && item.Type == "function_call_output" {
				toolAfterOpen = item.Output
			}
		}
		if n == 1 {
			prefix = history
		}
		if !strings.HasPrefix(history, prefix) || strings.Contains(history, "OLD_SITUATION") || !strings.Contains(history, "previous original") || !strings.Contains(history, "CURRENT_USER") {
			t.Error("original/stable dialogue projection", n)
		}
		if len(order) == 0 || order[len(order)-1] != "aieyra_situation" || !strings.Contains(sections["aieyra_toolbox_catalogue"], "project:") {
			t.Error("missing catalogue or latest situation", n)
		}
		if n >= 2 && (strings.Contains(toolAfterOpen, `"open":`) || !strings.Contains(toolAfterOpen, `"ok":true`)) {
			t.Error("tool receipt missing or contains prior open state", n)
		}
		manual := sections["aieyra_toolbox_open"]
		switch n {
		case 1, 4:
			if manual != "" {
				t.Error("unexpected open manual", n)
			}
		case 2:
			if !strings.Contains(manual, "project:") || !strings.Contains(manual, "computer:") {
				t.Error("multiple open manuals lost", n)
			}
		case 3:
			if strings.Contains(manual, "project:") || !strings.Contains(manual, "computer:") {
				t.Error("closing one capability changed another", n)
			}
			if !strings.Contains(manual, "update_plan:") {
				t.Error("direct tool reference was not loaded")
			}
		}
		if _, present := sections["aieyra_dynamic_prompt"]; present {
			t.Error("retired guidance", n)
		}
		call := func(id, name string, args map[string]any) any {
			return map[string]any{"type": "function_call", "id": "fc_" + id, "call_id": id, "name": name, "arguments": string(rawJSON(args))}
		}
		switch n {
		case 1:
			fixtureAnswer(w, "open", "", []any{
				call("open-project", "use_toolbox", map[string]any{"action": "open", "name": "project"}),
				call("open-computer", "use_toolbox", map[string]any{"action": "open", "name": "computer"}),
				call("catalogue", "use_toolbox", map[string]any{"action": "list"}),
				call("current-state", "use_center", map[string]any{"action": "situation"}),
			})
		case 2:
			var opened struct {
				Key string `json:"receipt_key"`
			}
			if json.Unmarshal([]byte(toolAfterOpen), &opened) != nil || opened.Key == "" {
				t.Error("toolbox did not return a readable receipt key")
			}
			openReceipt = opened.Key
			var listOK, stateOK bool
			for _, item := range req.Input {
				if item.CallID == "catalogue" && item.Type == "function_call_output" {
					listOK = strings.Contains(item.Output, "Catalogue read") && !strings.Contains(item.Output, "project:")
				}
				if item.CallID == "current-state" && item.Type == "function_call_output" {
					stateOK = strings.Contains(item.Output, "aieyra.situation/1") && !strings.Contains(item.Output, "agent_total")
				}
			}
			if !listOK || !stateOK {
				t.Error("tool result reintroduced catalogue or situation snapshot", listOK, stateOK)
			}
			fixtureAnswer(w, "close-one", "", []any{
				call("close-project", "use_toolbox", map[string]any{"action": "close", "name": "project"}),
				call("open-plan", "use_toolbox", map[string]any{"action": "open", "name": "update_plan"}),
			})
		case 3:
			fixtureAnswer(w, "close-last", "", []any{call("close-computer", "use_toolbox", map[string]any{"action": "close", "name": "computer"}), call("close-plan", "use_toolbox", map[string]any{"action": "close", "name": "update_plan"}), call("read-receipt", "use_center", map[string]any{"action": "receipt", "id": openReceipt})})
		case 4:
			var receiptSeen bool
			for _, item := range req.Input {
				if item.CallID == "read-receipt" && item.Type == "function_call_output" {
					receiptSeen = strings.Contains(item.Output, `"ok":true`) && strings.Contains(item.Output, "open-project")
				}
			}
			if !receiptSeen {
				t.Error("center could not read earlier receipt")
			}
			fixtureAnswer(w, "finish", "FINAL", nil)
		case 5:
			if manual != "" || !strings.Contains(history, "FINAL") {
				t.Error("reopen lost dialogue or reopened a closed manual")
			}
			fixtureAnswer(w, "reopen", "REOPENED", nil)
		default:
			t.Error("unexpected model turn", n)
			fixtureAnswer(w, "end", "unexpected", nil)
		}
	})
	h, home := openCoreLinkHome(t, m.config, dir)
	home.mu.Lock()
	err = home.beginContextBookLocked()
	var archive *SessionArchive
	if err == nil {
		archive, err = home.contextArchiveLocked()
	}
	home.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	if err = archive.Append("message", Message{Role: RoleUser, Content: "previous original"}); err != nil {
		t.Fatal(err)
	}
	if err = archive.Append("runtime_context", runtimeContextUpdate{Version: 1, Messages: []Message{{Role: RoleUser, Name: "aieyra_situation", Content: "OLD_SITUATION"}}}); err != nil {
		t.Fatal(err)
	}
	run := func(w *Workspace, input, want string) {
		t.Helper()
		w.mu.Lock()
		r, e := w.dispatchLocked(WorkspaceMatrix, workspaceID(), input)
		w.mu.Unlock()
		if e != nil {
			t.Fatal(e)
		}
		r, e = w.manager.Wait(context.Background(), w.state.ID, r.ID, 30000)
		if e != nil || r.State != "completed" || r.Result != want {
			t.Fatalf("home result %s %s %v", r.State, r.Error, e)
		}
	}
	run(home, "CURRENT_USER", "FINAL")
	h.Close()
	_, reopened := openCoreLinkHome(t, m.config, dir)
	run(reopened, "continue", "REOPENED")
	raw, err := os.ReadFile(archive.Path)
	if err != nil || strings.Count(string(raw), `"kind":"runtime_context"`) != 1 || turns.Load() != 5 {
		t.Fatalf("legacy/new observations or turn count incorrect: %d, read error %v", turns.Load(), err)
	}
}
