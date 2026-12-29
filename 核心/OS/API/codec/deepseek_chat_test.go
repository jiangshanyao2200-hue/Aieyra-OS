// AI-CHAIN: core.provider -> core.sanitizer | Partial tool packets must not become executable. | models | models.binding
package codec

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

func TestDeepSeekChatInvalidBatch(t *testing.T) {
	good := ToolCall{ID: "a", Type: "function", Function: FunctionCall{Name: "lookup", Arguments: "{}"}}
	for _, tc := range []struct {
		name   string
		alter  func(*ToolCall)
		finish string
	}{
		{"missing-id", func(c *ToolCall) { c.ID = "" }, "tool_calls"},
		{"duplicate-id", func(c *ToolCall) { c.ID = "a" }, "tool_calls"},
		{"blank-name", func(c *ToolCall) { c.Function.Name = " " }, "tool_calls"},
		{"missing-arguments", func(c *ToolCall) { c.Function.Arguments = "" }, "tool_calls"},
		{"incomplete", func(c *ToolCall) { c.Function.Arguments = "{" }, "tool_calls"},
		{"scalar", func(c *ToolCall) { c.Function.Arguments = "1" }, "tool_calls"},
		{"array", func(c *ToolCall) { c.Function.Arguments = "[]" }, "tool_calls"},
		{"null", func(c *ToolCall) { c.Function.Arguments = "null" }, "tool_calls"},
		{"wrong-type", func(c *ToolCall) { c.Type = "custom" }, "tool_calls"},
		{"missing-finish", nil, ""},
		{"wrong-finish", nil, "stop"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			second := good
			second.ID = "b"
			if tc.alter != nil {
				tc.alter(&second)
			}
			m := Message{ToolCalls: []ToolCall{good, second}, FinishReason: tc.finish}
			var invalid *InvalidToolResponseError
			if err := DeepSeekChatIdentity(&m); !errors.As(err, &invalid) {
				t.Fatalf("unexpected batch result %v", err)
			}
		})
	}
	// Compatibility repair remains opt-in to the existing generic reader.
	m := Message{ToolCalls: []ToolCall{good, good}, FinishReason: "stop"}
	if err := ChatIdentity(&m); err != nil || m.ToolCalls[0].ID == m.ToolCalls[1].ID {
		t.Fatalf("generic gateway repair regressed: %v", err)
	}
	m = Message{ToolCalls: []ToolCall{good}, FinishReason: "length"}
	if err := DeepSeekChatIdentity(&m); err != nil || len(m.ToolCalls) != 0 || len(m.IncompleteTools) != 1 {
		t.Fatalf("truncated calls must be retained only as incomplete: %v", err)
	}
}

func TestDeepSeekChatInterruptedStream(t *testing.T) {
	for _, finish := range []string{"aborted", "insufficient_system_resource", "tool_calls", ""} {
		t.Run("finish-"+finish, func(t *testing.T) {
			chunk := `data: {"choices":[{"index":0,"delta":{"content":"partial"},"finish_reason":"` + finish + `"}],"usage":{"prompt_tokens":13}}`
			usage, published := false, false
			err := ReadDeepSeekChatTools(strings.NewReader(chunk+"\n\ndata: [DONE]\n\n"), func(e Event) error {
				if e.Kind == EventUsage && e.Usage != nil && e.Usage.PromptTokens == 13 {
					usage = true
				}
				if e.Kind == EventResponse || e.Kind == EventDone {
					published = true
				}
				return nil
			})
			if err == nil || !usage || published {
				t.Fatalf("interruption error %v, usage %v, published %v", err, usage, published)
			}
		})
	}
}

func TestDeepSeekChatAmbiguousFragments(t *testing.T) {
	piece := func(index int, id, kind string) string {
		call := ToolCall{ID: id, Type: kind, Function: FunctionCall{Name: "lookup", Arguments: "{}"}}
		if index >= 0 {
			call.Index = &index
		}
		data, _ := json.Marshal(call)
		return `data: {"choices":[{"index":0,"delta":{"tool_calls":[` + string(data) + `]}}]}` + "\n\n"
	}
	tail := `data: {"choices":[{"index":0,"delta":{},"finish_reason":"tool_calls"}]}` + "\n\ndata: [DONE]\n\n"
	start := piece(0, "a", "function")
	for name, input := range map[string]string{
		"swapped-id":            start + piece(0, "b", "function"),
		"missing-slot":          piece(1, "b", "function"),
		"duplicate-id":          start + piece(1, "a", "function"),
		"unsupported-type":      piece(0, "a", "custom"),
		"unindexed-after-batch": start + piece(1, "b", "function") + piece(-1, "c", "function"),
	} {
		t.Run(name, func(t *testing.T) {
			err := ReadDeepSeekChatTools(strings.NewReader(input+tail), func(e Event) error {
				if e.Kind == EventResponse || e.Kind == EventDone {
					t.Fatal("an ambiguous tool call was published")
				}
				return nil
			})
			var invalid *InvalidToolResponseError
			if !errors.As(err, &invalid) {
				t.Fatalf("unexpected fragment result %v", err)
			}
		})
	}
}
