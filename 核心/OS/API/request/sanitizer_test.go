// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/request/AGENTS.md | ring 0
// Chains: protocol.unified
// Regions: TestCrossProtocolContextSanitizerFiveHopSwitch
// Impact: python -B scripts/code-atlas.py show API/request/sanitizer_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package request

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestCrossProtocolContextSanitizerFiveHopSwitch(t *testing.T) {
	// Simulate a single long conversation jumping across:
	// GPT-6 Responses (sub2) -> Qwen4 Chat (relay.example.invalid) -> Claude Messages -> Gemini Google -> OpenAI Responses
	rawCallID := "call:sub2/weird.id#with$chars." + strings.Repeat("x", 60)
	history := []Message{
		{Role: RoleSystem, Content: "You are Eyra."},
		{Role: RoleUser, Content: "Check README."},
		{
			Role:             RoleAssistant,
			Provider:         "https://sub2.example.invalid/v1|responses|gpt-6-astra",
			ResponseID:       "resp_sub2_1",
			ResponseItems:    []json.RawMessage{json.RawMessage(`{"type":"reasoning","encrypted_content":"SECRET_GPT_BLOB"}`)},
			ReasoningContent: "gpt secret thought",
			ReasoningDetails: json.RawMessage(`[{"type":"reasoning","signature":"opaque"}]`),
			NativeContent:    json.RawMessage(`[{"type":"thinking","signature":"claude_sig"}]`),
			ToolCalls: []ToolCall{{
				ID:           rawCallID,
				Type:         "function",
				ExtraContent: json.RawMessage(`{"google":{"thought_signature":"gem_sig"}}`),
				Function:     protocol.FunctionCall{Name: "read_file", Arguments: `{"path":"README.md"}`},
			}},
		},
		{
			Role:       RoleTool,
			ToolCallID: rawCallID,
			Name:       "read_file",
			Content:    "# Aieyra OS",
		},
	}

	// Hop 1: Qwen4 on Chat Completions (different provider/protocol)
	qwenProfile := Profile{
		Model: "qwen4-max", Protocol: ProtocolChat, Generic: true,
		Provider: "https://relay.example.invalid/v1|chat_completions|qwen4-max",
	}
	chatReq := BuildChat(qwenProfile, history, true, nil)
	chatBytes, _ := json.Marshal(chatReq)
	chatJSON := string(chatBytes)
	if strings.Contains(chatJSON, "SECRET_GPT_BLOB") || strings.Contains(chatJSON, "thought_signature") || strings.Contains(chatJSON, "claude_sig") {
		t.Fatalf("foreign opaque provider blobs leaked into Chat request: %s", chatJSON)
	}
	var assistantCallID, toolResultID string
	for _, m := range chatReq.Messages {
		if len(m.ToolCalls) > 0 {
			assistantCallID = m.ToolCalls[0].ID
		}
		if m.Role == RoleTool {
			toolResultID = m.ToolCallID
		}
	}
	if assistantCallID == "" || assistantCallID != toolResultID || len(assistantCallID) > 64 {
		t.Fatalf("sanitized chat tool IDs mismatched or too long: call=%q result=%q", assistantCallID, toolResultID)
	}

	// Hop 2: Anthropic Messages
	claudeProfile := Profile{
		Model: "claude-4.5-sonnet", Protocol: ProtocolMessages, Generic: true, OutputLimit: 4096,
		Provider: "https://api.anthropic.com|anthropic_messages|claude-4.5-sonnet",
	}
	claudeBody := BuildNative(claudeProfile, history, true, nil)
	claudeBytes, _ := json.Marshal(claudeBody)
	if strings.Contains(string(claudeBytes), "SECRET_GPT_BLOB") || strings.Contains(string(claudeBytes), "claude_sig") {
		t.Fatalf("foreign opaque blobs leaked into Anthropic request: %s", string(claudeBytes))
	}

	// Hop 3: Google Generate
	googleProfile := Profile{
		Model: "gemini-3.8-flash", Protocol: ProtocolGoogle, Generic: true,
		Provider: "https://generativelanguage.googleapis.com|google_generate|gemini-3.8-flash",
	}
	googleBody := BuildNative(googleProfile, history, true, nil)
	googleBytes, _ := json.Marshal(googleBody)
	if strings.Contains(string(googleBytes), "SECRET_GPT_BLOB") {
		t.Fatalf("foreign Responses blob leaked into Google request: %s", string(googleBytes))
	}

	// Hop 4: Different Responses gateway (must NOT pass through Sub2 ResponseItems!)
	otherResponsesProfile := Profile{
		Model: "qwen4-max", Protocol: ProtocolResponses, Generic: true,
		Provider: "https://relay.example.invalid/v1|responses|qwen4-max",
	}
	respReq := BuildResponses(otherResponsesProfile, history, true, nil, nil)
	respBytes, _ := json.Marshal(respReq)
	if strings.Contains(string(respBytes), "SECRET_GPT_BLOB") {
		t.Fatalf("foreign Sub2 ResponseItems leaked into relay.example.invalid Responses request: %s", string(respBytes))
	}

	// Hop 5: Same exact Responses provider MUST still preserve ResponseItems for prompt cache hit.
	sameProfile := Profile{
		Model: "gpt-6-astra", Protocol: ProtocolResponses, Generic: true,
		Provider: "https://sub2.example.invalid/v1|responses|gpt-6-astra",
	}
	sameReq := BuildResponses(sameProfile, history, true, nil, nil)
	sameBytes, _ := json.Marshal(sameReq)
	if !strings.Contains(string(sameBytes), "SECRET_GPT_BLOB") {
		t.Fatalf("same-origin Responses request lost its native ResponseItems: %s", string(sameBytes))
	}

	// Hop 6: Foreign thinking-only empty-body turn + empty/null tool arguments + mismatched empty-provider NativeContent
	edgeHistory := []Message{
		{Role: RoleSystem, Content: "System."},
		{Role: RoleUser, Content: "Run ping."},
		// Foreign thinking-only shell turn (interrupted before emitting content or tools) -> must be dropped cleanly
		{
			Role:             RoleAssistant,
			Provider:         "https://other.invalid/v1|chat_completions|deepseek-r1",
			ReasoningContent: "abandoned foreign thought",
		},
		// Foreign tool call with empty arguments + empty-provider Anthropic NativeContent replayed onto Google & Claude
		{
			Role:          RoleAssistant,
			Provider:      "",
			NativeContent: json.RawMessage(`[{"type":"thinking","thinking":"anthropic_only","signature":"sig_1"}]`),
			ToolCalls: []ToolCall{{
				ID:       "call_empty_args",
				Type:     "function",
				Function: protocol.FunctionCall{Name: "ping", Arguments: ""},
			}},
		},
		{
			Role:       RoleTool,
			ToolCallID: "call_empty_args",
			Name:       "ping",
			Content:    `{"ok":true}`,
		},
	}

	// Replay onto Google with empty Provider: must NOT leak Anthropic `{"type":"thinking"}` block and must serialize args as `{}` (not null)
	googleLegacy := BuildNative(Profile{Model: "gemini-3.8-flash", Protocol: ProtocolGoogle}, edgeHistory, true, nil)
	gBytes, _ := json.Marshal(googleLegacy)
	gJSON := string(gBytes)
	if strings.Contains(gJSON, "anthropic_only") || strings.Contains(gJSON, "abandoned foreign thought") || strings.Contains(gJSON, `"args":null`) {
		t.Fatalf("cross-protocol NativeContent or null args leaked into Google request: %s", gJSON)
	}
	if !strings.Contains(gJSON, `"args":{}`) {
		t.Fatalf("expected empty tool arguments to serialize as {} for Google, got: %s", gJSON)
	}

	// Replay onto Claude Generic: must NOT include empty assistant turn and must serialize input as `{}` (not null)
	claudeEdge := BuildNative(claudeProfile, edgeHistory, true, nil)
	cBytes, _ := json.Marshal(claudeEdge)
	cJSON := string(cBytes)
	if strings.Contains(cJSON, "abandoned foreign thought") || strings.Contains(cJSON, `"input":null`) || !strings.Contains(cJSON, `"input":{}`) {
		t.Fatalf("Claude request leaked foreign thought or null tool_use input: %s", cJSON)
	}
}
