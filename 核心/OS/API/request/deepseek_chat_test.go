// AI-CHAIN: core.provider -> core.sanitizer | DeepSeek thinking and tool-result wire presence. | models | models.binding
package request_test

import (
	"encoding/json"
	"testing"

	"github.com/aieyra/aieyra-os/api/request"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestDeepSeekChatEmptyToolResult(t *testing.T) {
	for _, mode := range []string{"enabled", "disabled"} {
		t.Run(mode, func(t *testing.T) {
			p := request.Profile{Protocol: request.ProtocolChat, Provider: "fixture", ThinkingEnabled: mode == "enabled",
				ThinkingType: mode, ReasoningEffort: "high", Model: "deepseek-flash"}
			messages := []protocol.Message{
				{Role: "user", Content: "check"},
				{Role: "assistant", Provider: p.Provider, ToolCalls: []protocol.ToolCall{
					{Type: "function", ID: "empty", Function: protocol.FunctionCall{Name: "lookup", Arguments: "{}"}},
					{Type: "function", ID: "ready", Function: protocol.FunctionCall{Name: "lookup", Arguments: "{}"}},
				}},
				{Role: "tool", ToolCallID: "empty"},
				{Role: "tool", ToolCallID: "ready", Content: "ok"},
			}
			before, _ := json.Marshal(messages)
			r := request.BuildChat(p, messages, false, nil)
			// No endpoint opt-in yet, so maintain relay compatibility.
			relay := wire(t, r)
			if _, present := relay["messages"].([]any)[2].(map[string]any)["content"]; present {
				t.Fatal("DeepSeek model name changed a gateway request")
			}
			r.UseDeepSeekChat()
			body := wire(t, r)
			rows := body["messages"].([]any)
			empty, full := rows[2].(map[string]any), rows[3].(map[string]any)
			if empty["content"] != "" || empty["tool_call_id"] != "empty" || full["content"] != "ok" || full["tool_call_id"] != "ready" {
				t.Fatal("tool-result content or call binding was lost")
			}
			thinking := body["thinking"].(map[string]any)
			if len(thinking) != 1 || thinking["type"] != mode {
				t.Fatalf("wrong thinking options: %#v", thinking)
			}
			if mode == "enabled" {
				if body["reasoning_effort"] != "high" || r.Thinking.ReasoningEffort != "high" || rows[1].(map[string]any)["reasoning_content"] != "" {
					t.Fatal("lost top-level effort, request snapshot or empty continuation")
				}
			} else if _, present := body["reasoning_effort"]; present {
				t.Fatal("disabled thinking retained effort")
			}
			after, _ := json.Marshal(messages)
			if string(before) != string(after) {
				t.Fatal("a wire conversion mutated the original history")
			}
		})
	}
}
