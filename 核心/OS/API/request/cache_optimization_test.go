package request_test

import (
	"encoding/json"
	"testing"

	"github.com/aieyra/aieyra-os/api/request"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestResponsesToolsDeterministicallySortedAndRetentionSet(t *testing.T) {
	tools := []protocol.ToolDefinition{
		{Type: "function", Name: "z_tool", Description: "z"},
		{Type: "function", Name: "a_tool", Description: "a"},
		{Type: "function", Name: "m_tool", Description: "m"},
	}
	p := request.Profile{Model: "gpt-6.2-sol", Protocol: request.ProtocolResponses, Provider: "p", Generic: true}
	r := request.BuildResponses(p, []protocol.Message{{Role: "user", Content: "hi"}}, true, tools, nil)
	r.SetPromptCacheKey("key-1")
	r.SetPromptCacheRetention("24h")
	if len(r.Tools) != 3 || r.Tools[0].Name != "a_tool" || r.Tools[1].Name != "m_tool" || r.Tools[2].Name != "z_tool" {
		t.Fatalf("tools not sorted deterministically: %+v", r.Tools)
	}
	body := wire(t, r)
	if body["prompt_cache_retention"] != "24h" || body["prompt_cache_key"] != "key-1" {
		t.Fatalf("missing cache options: %v", body)
	}
}

func TestNativeClaudeInjectsThreeEphemeralCacheBreakpointsAndSortsTools(t *testing.T) {
	p := request.Profile{Model: "claude-sonnet-5", Protocol: request.ProtocolMessages, Provider: "anthropic", OutputLimit: 4096}
	tools := []protocol.ToolDefinition{
		{Type: "function", Name: "terminal", Description: "run", Parameters: map[string]any{"type": "object"}},
		{Type: "function", Name: "edit_file", Description: "edit", Parameters: map[string]any{"type": "object"}},
	}
	messages := []protocol.Message{
		{Role: "system", Content: "static system prompt"},
		{Role: "user", Content: "read main.go"},
		{Role: "assistant", Content: "reading", ToolCalls: []protocol.ToolCall{{ID: "tc_1", Function: protocol.FunctionCall{Name: "edit_file", Arguments: `{}`}}}},
		{Role: "tool", ToolCallID: "tc_1", Content: `{"ok":true}`},
	}
	body := request.BuildNative(p, messages, true, tools)

	// 1) System prompt is a structured block with cache_control
	sysBlocks, ok := body["system"].([]any)
	if !ok || len(sysBlocks) != 1 {
		t.Fatalf("expected structured system blocks, got %#v", body["system"])
	}
	sys0 := sysBlocks[0].(map[string]any)
	if sys0["cache_control"] == nil || sys0["text"] != "static system prompt" {
		t.Fatalf("system block missing cache_control: %#v", sys0)
	}

	// 2) Tools sorted alphabetically with cache_control on last tool
	rawTools := body["tools"].([]any)
	if rawTools[0].(map[string]any)["name"] != "edit_file" || rawTools[1].(map[string]any)["name"] != "terminal" {
		t.Fatalf("claude tools not sorted: %#v", rawTools)
	}
	if rawTools[1].(map[string]any)["cache_control"] == nil {
		t.Fatalf("last claude tool missing cache_control: %#v", rawTools[1])
	}

	// 3) History rolling breakpoint placed on second-to-last turn
	turns := body["messages"].([]any)
	anchor := turns[len(turns)-2].(map[string]any)
	blocks := anchor["content"].([]any)
	lastBlock := blocks[len(blocks)-1].(map[string]any)
	if lastBlock["cache_control"] == nil {
		b, _ := json.Marshal(turns)
		t.Fatalf("rolling history breakpoint missing: %s", string(b))
	}
}

func TestNativeGoogleSortsFunctionDeclarationsAndStripsAdditionalProperties(t *testing.T) {
	p := request.Profile{Model: "gemini-4-carbon", Protocol: request.ProtocolGoogle, Provider: "google"}
	tools := []protocol.ToolDefinition{
		{Type: "function", Name: "write_file", Description: "w", Parameters: map[string]any{
			"type":                 "object",
			"additionalProperties": false,
			"properties": map[string]any{
				"nested": map[string]any{"type": "object", "additionalProperties": false},
			},
		}},
		{Type: "function", Name: "grep_search", Description: "g"},
	}
	body := request.BuildNative(p, []protocol.Message{{Role: "user", Content: "hi"}}, true, tools)
	decls := body["tools"].([]any)[0].(map[string]any)["functionDeclarations"].([]any)
	if decls[0].(map[string]any)["name"] != "grep_search" || decls[1].(map[string]any)["name"] != "write_file" {
		t.Fatalf("google tools not sorted: %#v", decls)
	}
	schema := decls[1].(map[string]any)["parametersJsonSchema"].(map[string]any)
	if _, has := schema["additionalProperties"]; has {
		t.Fatalf("google schema must strip top-level additionalProperties: %#v", schema)
	}
	nested := schema["properties"].(map[string]any)["nested"].(map[string]any)
	if _, has := nested["additionalProperties"]; has {
		t.Fatalf("google schema must strip nested additionalProperties: %#v", nested)
	}
}
