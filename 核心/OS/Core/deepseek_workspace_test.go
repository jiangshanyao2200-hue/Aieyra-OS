// AI-CHAIN: workspace.canvas -> core.rpc | Offline provider contract for the paired programming tools. | partners | partners.scope
package CORE

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/api/codec"
)

func TestDeepSeekWorkspaceThinking(t *testing.T) {
	flash, ok := LookupModel(ModelFlash)
	if !ok || flash.Version != "DeepSeek-V4.1-Flash-1214" || !flash.Vision || !flash.ToolCalls {
		t.Fatal(flash)
	}
	for _, alias := range []string{"deepseek-v4-flash", "deepseek-v4-flash-vision-exp"} {
		s := Defaults()
		s.Model = alias
		s.Sanitize()
		if s.Model != ModelFlash {
			t.Fatalf("old official profile lost Flash: %s", alias)
		}
	}
	for _, model := range []string{ModelFlash, ModelV4Pro} {
		for _, wire := range []string{ProtocolChat, ProtocolResponses, ProtocolMessages} {
			t.Run(model+"/"+wire, func(t *testing.T) {
				for _, tc := range []struct {
					mode, effort, want string
					reservation        int
				}{
					{"enabled", "none", "none", 8192}, {"disabled", "max", "none", 8192},
					{"enabled", "minimal", "low", 65536}, {"enabled", "xhigh", "high", 65536},
					{"enabled", "ultra", "max", 131072},
				} {
					s := Defaults()
					s.BaseURL, s.Adapter, s.Model, s.APIProtocol = DefaultBaseURL, "deepseek", model, wire
					s.MaxTokens, s.ThinkingType, s.ReasoningEffort = 0, tc.mode, tc.effort
					b := modelConfigBody(t, s)
					if s.EffectiveMaxTokens() != tc.reservation || b["model"] != model || SupportsToolImages(s) != (model == ModelFlash) {
						t.Fatalf("inconsistent model metadata or reservation for %s", tc.effort)
					}
					if wire == ProtocolResponses {
						if b["reasoning"].(map[string]any)["effort"] != tc.want {
							t.Fatalf("responses reasoning %v", b["reasoning"])
						}
						continue
					}
					mode := b["thinking"].(map[string]any)["type"]
					effort := b["reasoning_effort"]
					if wire == ProtocolMessages {
						out, _ := b["output_config"].(map[string]any)
						effort = out["effort"]
					}
					if tc.want == "none" {
						if mode != "disabled" || effort != nil {
							t.Fatalf("contradictory off: %v %v", mode, effort)
						}
					} else if mode != "enabled" || effort != tc.want {
						t.Fatalf("wrong mode %v %v", mode, effort)
					}
				}
			})
		}
	}
}

// Interleave streamed arguments and finish the second call first. Independent
// project lookups may be batched, but every receipt must keep its own ID.
func TestDeepSeekWorkspaceToolBatch(t *testing.T) {
	type obj = map[string]any
	part := func(index int, id, name, args string) obj {
		return obj{"index": index, "id": id, "function": obj{"name": name, "arguments": args}}
	}
	var stream strings.Builder
	chunk := func(delta obj, finish string) {
		stream.WriteString("data: " + string(rawJSON(obj{"id": "batch", "choices": []obj{{"index": 0, "delta": delta, "finish_reason": finish}}})) + "\n\n")
	}
	chunk(obj{"reasoning_content": "fixture-marker"}, "")
	chunk(obj{"tool_calls": []obj{part(0, "entry", "project_map", `{"action":"find","query":"`), part(1, "tests", "project_map", `{"action":"find","query":"`)}}, "")
	chunk(obj{"tool_calls": []obj{part(1, "", "", `test"}`), part(0, "", "", `main"}`)}}, "tool_calls")
	stream.WriteString("data: [DONE]\n\n")
	var answer Message
	err := codec.ReadChatTools(strings.NewReader(stream.String()), func(e Event) error {
		if e.Kind == EventResponse {
			answer = *e.Message
		}
		return nil
	})
	if err != nil || len(answer.ToolCalls) != 2 || answer.Content != "" || answer.ReasoningContent != "fixture-marker" {
		t.Fatalf("incomplete tool stream: %v", err)
	}
	for i, key := range []string{"main", "test"} {
		var args navigationRequest
		if json.Unmarshal([]byte(answer.ToolCalls[i].Function.Arguments), &args) != nil || args.Query != key {
			t.Fatal("mixed fragments")
		}
	}
	s := Defaults()
	s.BaseURL, s.Model, s.Adapter, s.ThinkingType = DefaultBaseURL, ModelFlash, "deepseek", "enabled"
	s.APIProtocol = ProtocolChat
	answer.Provider = s.ProviderIdentity()
	history := []Message{{Role: RoleUser, Content: "check entry and tests"}, answer,
		{Role: RoleTool, Name: "project_map", ToolCallID: "entry", Content: "main.go"},
		{Role: RoleTool, Name: "project_map", ToolCallID: "tests", Content: "main_test.go"},
		{Role: RoleSystem, Name: "os_toolbox", ContextObservation: true, Content: "new-count"}}
	chat := BuildRequest(s, history, true)
	chat.Tools = []ChatToolDefinition{{Type: "function", Function: navigationDefinition()}}
	var req struct{ Messages []obj }
	if json.Unmarshal(rawJSON(chat), &req) != nil || len(req.Messages) != 5 ||
		req.Messages[1]["reasoning_content"] != "fixture-marker" || req.Messages[2]["tool_call_id"] != "entry" || req.Messages[3]["tool_call_id"] != "tests" {
		t.Fatal("missing chat tool pairing")
	}
	// Serialize the same logical batch in each protocol's own representation.
	history[1].ReasoningContent, history[1].Provider = "", ""
	s.APIProtocol = ProtocolResponses
	var resp struct{ Input []obj }
	if json.Unmarshal(rawJSON(BuildResponsesRequest(s, history, true, []ToolDefinition{navigationDefinition()})), &resp) != nil || len(resp.Input) != 6 {
		t.Fatal("missing responses history")
	}
	for i, id := range []string{"entry", "tests"} {
		call, receipt := resp.Input[1+i], resp.Input[3+i]
		if call["type"] != "function_call" || receipt["type"] != "function_call_output" || call["call_id"] != id || receipt["call_id"] != id {
			t.Fatal("interrupted responses batch")
		}
	}
	s.APIProtocol = ProtocolMessages
	var native struct {
		Messages []struct {
			Role    string
			Content []obj
		}
	}
	if json.Unmarshal(rawJSON(BuildNativeRequest(s, history, true, []ToolDefinition{navigationDefinition()})), &native) != nil || len(native.Messages) != 3 {
		t.Fatal("missing messages history")
	}
	last := native.Messages[2]
	if last.Role != "user" || len(last.Content) != 3 || last.Content[0]["tool_use_id"] != "entry" ||
		last.Content[1]["tool_use_id"] != "tests" || last.Content[2]["type"] != "text" {
		t.Fatal("messages results must precede project context")
	}
}
