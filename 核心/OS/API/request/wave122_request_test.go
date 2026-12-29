package request

import (
	"encoding/json"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestWave122UnansweredForeignToolCallDoesNotPoisonLaterSameIDResult(t *testing.T) {
	messages := []Message{
		{Role: RoleUser, Content: "first"},
		{
			Role:     RoleAssistant,
			Provider: "provider-a",
			ToolCalls: []ToolCall{
				{ID: "call_0", Type: "function", Function: protocol.FunctionCall{Name: "search", Arguments: `{}`}},
			},
		},
		// Cancelled / interrupted before any RoleTool result; user retries.
		{Role: RoleUser, Content: "retry"},
		{
			Role:     RoleAssistant,
			Provider: "provider-a",
			ToolCalls: []ToolCall{
				{ID: "call_0", Type: "function", Function: protocol.FunctionCall{Name: "search", Arguments: `{}`}},
			},
		},
		{Role: RoleTool, ToolCallID: "call_0", Content: `{"ok":true}`},
	}

	sanitized := sanitizeCrossProtocolToolIDs(messages, Profile{
		Provider: "provider-b",
		Protocol: ProtocolResponses,
	})
	firstCallID := sanitized[1].ToolCalls[0].ID
	secondCallID := sanitized[3].ToolCalls[0].ID
	toolResultID := sanitized[4].ToolCallID

	if firstCallID == secondCallID {
		t.Fatalf("expected distinct normalized IDs for two foreign calls, both got %q", firstCallID)
	}
	if toolResultID != secondCallID {
		t.Fatalf("tool result was poisoned by earlier unanswered call: got %q, want %q (stale=%q)", toolResultID, secondCallID, firstCallID)
	}
}

func TestWave122MergeRequestOptionsPreservesStandardWireFields(t *testing.T) {
	base := struct {
		Model    string         `json:"model"`
		Stream   bool           `json:"stream"`
		Messages []string       `json:"messages"`
		Metadata map[string]any `json:"metadata"`
	}{
		Model:    "gpt-5",
		Stream:   true,
		Messages: []string{"hi"},
		Metadata: map[string]any{"host": "aieyra"},
	}

	raw, err := mergeRequestOptions(base, map[string]any{
		"model":    "hijacked-model",
		"stream":   false,
		"messages": "overwrite-attempt",
		"metadata": map[string]any{"host": "evil", "extra_tag": "ok"},
		"custom":   42,
	})
	if err != nil {
		t.Fatalf("mergeRequestOptions failed: %v", err)
	}
	var got map[string]any
	if err := json.Unmarshal(raw, &got); err != nil {
		t.Fatal(err)
	}
	if got["model"] != "gpt-5" {
		t.Fatalf("model overwritten: %#v", got["model"])
	}
	if got["stream"] != true {
		t.Fatalf("stream overwritten: %#v", got["stream"])
	}
	msgs, ok := got["messages"].([]any)
	if !ok || len(msgs) != 1 || msgs[0] != "hi" {
		t.Fatalf("messages overwritten: %#v", got["messages"])
	}
	meta := got["metadata"].(map[string]any)
	if meta["host"] != "aieyra" || meta["extra_tag"] != "ok" {
		t.Fatalf("metadata merge broken: %#v", meta)
	}
	if got["custom"] != float64(42) {
		t.Fatalf("new extra field dropped: %#v", got["custom"])
	}
}
