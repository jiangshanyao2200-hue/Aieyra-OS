package codec

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestStage130ChatParallelToolCallsZeroArgAndDuplicateID(t *testing.T) {
	t.Run("zero-arg parallel calls with empty id and type function split cleanly", func(t *testing.T) {
		sse := strings.Join([]string{
			`data: {"id":"cmpl-1","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"type":"function","function":{"name":"list_tabs","arguments":""}}]}}]}`,
			"",
			`data: {"id":"cmpl-1","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"type":"function","function":{"name":"read_status","arguments":""}}]}}]}`,
			"",
			`data: {"id":"cmpl-1","choices":[{"index":0,"delta":{},"finish_reason":"tool_calls"}]}`,
			"",
			`data: [DONE]`,
			"",
		}, "\n")
		var msg Message
		err := ReadChatTools(strings.NewReader(sse), func(e Event) error {
			if e.Kind == EventResponse && e.Message != nil {
				msg = *e.Message
			}
			return nil
		})
		if err != nil {
			t.Fatalf("ReadChatTools: %v", err)
		}
		if len(msg.ToolCalls) != 2 {
			t.Fatalf("expected 2 tool calls, got %d: %+v", len(msg.ToolCalls), msg.ToolCalls)
		}
		if msg.ToolCalls[0].Function.Name != "list_tabs" || msg.ToolCalls[1].Function.Name != "read_status" {
			t.Fatalf("unexpected tool names: %+v", msg.ToolCalls)
		}
	})

	t.Run("duplicate non-empty id parallel calls at same index split cleanly", func(t *testing.T) {
		sse := strings.Join([]string{
			`data: {"id":"cmpl-2","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"dup_call","type":"function","function":{"name":"tool_a","arguments":"{\"a\":1}"}}]}}]}`,
			"",
			`data: {"id":"cmpl-2","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"dup_call","type":"function","function":{"name":"tool_b","arguments":"{\"b\":2}"}}]}}]}`,
			"",
			`data: {"id":"cmpl-2","choices":[{"index":0,"delta":{},"finish_reason":"tool_calls"}]}`,
			"",
			`data: [DONE]`,
			"",
		}, "\n")
		var msg Message
		err := ReadChatTools(strings.NewReader(sse), func(e Event) error {
			if e.Kind == EventResponse && e.Message != nil {
				msg = *e.Message
			}
			return nil
		})
		if err != nil {
			t.Fatalf("ReadChatTools duplicate id: %v", err)
		}
		if len(msg.ToolCalls) != 2 {
			t.Fatalf("expected 2 tool calls, got %d: %+v", len(msg.ToolCalls), msg.ToolCalls)
		}
		if msg.ToolCalls[0].Function.Name != "tool_a" || msg.ToolCalls[1].Function.Name != "tool_b" {
			t.Fatalf("unexpected tool names: %+v", msg.ToolCalls)
		}
		if msg.ToolCalls[0].ID == msg.ToolCalls[1].ID {
			t.Fatalf("expected deduplicated distinct call IDs, both got %q", msg.ToolCalls[0].ID)
		}
	})

	t.Run("fragmented single tool name without new call markers still concatenates", func(t *testing.T) {
		sse := strings.Join([]string{
			`data: {"id":"cmpl-3","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"read_","arguments":""}}]}}]}`,
			"",
			`data: {"id":"cmpl-3","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"name":"file","arguments":""}}]}}]}`,
			"",
			`data: {"id":"cmpl-3","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"arguments":"{\"path\":\"a.go\"}"}}]}}]}`,
			"",
			`data: {"id":"cmpl-3","choices":[{"index":0,"delta":{},"finish_reason":"tool_calls"}]}`,
			"",
			`data: [DONE]`,
			"",
		}, "\n")
		var msg Message
		err := ReadChatTools(strings.NewReader(sse), func(e Event) error {
			if e.Kind == EventResponse && e.Message != nil {
				msg = *e.Message
			}
			return nil
		})
		if err != nil {
			t.Fatalf("ReadChatTools fragmented name: %v", err)
		}
		if len(msg.ToolCalls) != 1 || msg.ToolCalls[0].Function.Name != "read_file" {
			t.Fatalf("expected single reconstructed read_file call, got %+v", msg.ToolCalls)
		}
	})
}

func TestStage130AnthropicWhitespaceInputDeltaPreservesEmptyObject(t *testing.T) {
	sse := strings.Join([]string{
		`event: message_start`,
		`data: {"type":"message_start","message":{"id":"msg_1","usage":{"input_tokens":10,"output_tokens":1}}}`,
		"",
		`event: content_block_start`,
		`data: {"type":"content_block_start","index":0,"content_block":{"type":"tool_use","id":"toolu_1","name":"ping","input":{}}}`,
		"",
		`event: content_block_delta`,
		`data: {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":"  \n "}}`,
		"",
		`event: content_block_stop`,
		`data: {"type":"content_block_stop","index":0}`,
		"",
		`event: message_delta`,
		`data: {"type":"message_delta","delta":{"stop_reason":"tool_use"},"usage":{"output_tokens":5}}`,
		"",
		`event: message_stop`,
		`data: {"type":"message_stop"}`,
		"",
	}, "\n")
	msg, _, err := ReadAnthropic(strings.NewReader(sse), nil)
	if err != nil {
		t.Fatalf("expected whitespace-only partial_json not to fail tool_use: %v", err)
	}
	if len(msg.ToolCalls) != 1 || msg.ToolCalls[0].Function.Name != "ping" || msg.ToolCalls[0].Function.Arguments != "{}" {
		t.Fatalf("unexpected tool calls: %+v", msg.ToolCalls)
	}
}

func TestStage130ResponseEnvelopeClampsNegativeUsage(t *testing.T) {
	var env ResponseEnvelope
	raw := []byte(`{
		"id":"resp_1",
		"status":"completed",
		"usage":{
			"input_tokens":-100,
			"output_tokens":-25,
			"total_tokens":-125,
			"output_tokens_details":{"reasoning_tokens":-10}
		}
	}`)
	if err := json.Unmarshal(raw, &env); err != nil {
		t.Fatal(err)
	}
	u := env.UsageValue()
	if u == nil {
		t.Fatal("expected usage")
	}
	if u.PromptTokens != 0 || u.CompletionTokens != 0 || u.TotalTokens != 0 {
		t.Fatalf("expected negative usage fields clamped to 0, got %+v", u)
	}
	if u.CompletionTokensDetails != nil {
		t.Fatalf("expected negative reasoning_tokens to be omitted, got %+v", u.CompletionTokensDetails)
	}
}
