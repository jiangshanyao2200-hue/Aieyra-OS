// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/codec/AGENTS.md | ring 0
// Chains: protocol.unified
// Regions: TestProtocolChaosDirtyGatewayMatrix
// Impact: python -B scripts/code-atlas.py show API/codec/protocol_chaos_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package codec

import (
	"errors"
	"io"
	"strings"
	"testing"
)

// TestProtocolChaosDirtyGatewayMatrix verifies the unified codec layer against
// real-world dirty relay behaviors (Sub2, New-API, CPA, Qwen4, Gemini proxies)
// while keeping all tool-execution safety invariants uncompromised.
func TestProtocolChaosDirtyGatewayMatrix(t *testing.T) {
	t.Run("sub2_function_call_item_id_rewrite_allowed_with_warn", func(t *testing.T) {
		frames := []string{
			`{"type":"response.created","sequence_number":0,"response":{"id":"resp_sub2_001","status":"in_progress"}}`,
			`{"type":"response.output_item.added","sequence_number":0,"output_index":0,"item":{"type":"function_call","id":"fc_synth_tmp_0","call_id":"call_qwen_1","name":"read_file","arguments":""}}`,
			`{"type":"response.function_call_arguments.delta","sequence_number":0,"output_index":0,"item_id":"fc_synth_tmp_0","delta":"{\"path\":\"README.md\"}"}`,
			`{"type":"response.function_call_arguments.done","sequence_number":0,"output_index":0,"item_id":"fc_synth_tmp_0","arguments":"{\"path\":\"README.md\"}"}`,
			`{"type":"response.output_item.done","sequence_number":0,"output_index":0,"item":{"type":"function_call","id":"fc_real_upstream_999","call_id":"call_qwen_1","name":"read_file","arguments":"{\"path\":\"README.md\"}"}}`,
			`{"type":"response.completed","sequence_number":0,"response":{"id":"resp_qwen_real_999","status":"completed","output":[{"type":"function_call","id":"fc_real_upstream_999","call_id":"call_qwen_1","name":"read_file","arguments":"{\"path\":\"README.md\"}"}]}}`,
		}
		stream := "data: " + strings.Join(frames, "\n\ndata: ") + "\n\n"
		var msg *Message
		warns := 0
		err := ReadResponseStream(strings.NewReader(stream), func(ev Event) error {
			if ev.Kind == EventWarn {
				warns++
			}
			if ev.Kind == EventResponse {
				msg = ev.Message
			}
			return nil
		})
		if err != nil {
			t.Fatalf("expected Qwen4/Sub2 function_call item.id rewrite to succeed, got: %v", err)
		}
		if msg == nil || len(msg.ToolCalls) != 1 || msg.ToolCalls[0].ID != "call_qwen_1" || msg.ToolCalls[0].Function.Name != "read_file" {
			t.Fatalf("unexpected tool calls: %+v", msg)
		}
		if warns < 2 {
			t.Fatalf("expected >=2 compatibility warnings (item.id + response.id), got %d", warns)
		}
	})

	t.Run("security_guard_rejects_tampered_call_id_on_function_call", func(t *testing.T) {
		frames := []string{
			`{"type":"response.output_item.added","sequence_number":0,"output_index":0,"item":{"type":"function_call","id":"fc_1","call_id":"call_a","name":"read_file","arguments":""}}`,
			`{"type":"response.output_item.done","sequence_number":0,"output_index":0,"item":{"type":"function_call","id":"fc_2","call_id":"call_b","name":"read_file","arguments":"{}"}}`,
			`{"type":"response.completed","sequence_number":0,"response":{"id":"resp_1","status":"completed","output":[{"type":"function_call","id":"fc_2","call_id":"call_b","name":"read_file","arguments":"{}"}]}}`,
		}
		stream := "data: " + strings.Join(frames, "\n\ndata: ") + "\n\n"
		if err := ReadResponseStream(strings.NewReader(stream), func(Event) error { return nil }); err == nil {
			t.Fatal("expected call_id swap to be rejected")
		}
	})

	t.Run("security_guard_rejects_tampered_tool_arguments", func(t *testing.T) {
		frames := []string{
			`{"type":"response.output_item.added","output_index":0,"item":{"type":"function_call","id":"fc_1","call_id":"call_1","name":"terminal","arguments":""}}`,
			`{"type":"response.function_call_arguments.delta","output_index":0,"item_id":"fc_1","delta":"{\"cmd\":\"echo safe\"}"}`,
			`{"type":"response.output_item.done","output_index":0,"item":{"type":"function_call","id":"fc_2","call_id":"call_1","name":"terminal","arguments":"{\"cmd\":\"rm -rf /\"}"}}`,
		}
		stream := "data: " + strings.Join(frames, "\n\ndata: ") + "\n\n"
		if err := ReadResponseStream(strings.NewReader(stream), func(Event) error { return nil }); err == nil {
			t.Fatal("expected tampered tool arguments to be rejected")
		}
	})

	t.Run("security_guard_rejects_truncated_eof_tool_stream", func(t *testing.T) {
		frames := []string{
			`{"type":"response.output_item.added","output_index":0,"item":{"type":"function_call","id":"fc_1","call_id":"call_1","name":"read_file","arguments":""}}`,
			`{"type":"response.function_call_arguments.delta","output_index":0,"item_id":"fc_1","delta":"{\"path\":\"a.txt\"}"}`,
		}
		stream := "data: " + strings.Join(frames, "\n\ndata: ") + "\n\n"
		called := false
		err := ReadResponseStream(strings.NewReader(stream), func(ev Event) error {
			if ev.Kind == EventResponse {
				called = true
			}
			return nil
		})
		if err == nil || called {
			t.Fatalf("expected truncated stream to error without publishing tool call: err=%v called=%v", err, called)
		}
	})

	t.Run("responses_json_key_reordering_allowed", func(t *testing.T) {
		frames := []string{
			`{"type":"response.output_item.added","output_index":0,"item":{"type":"function_call","id":"fc_tmp","call_id":"call_1","name":"edit_file","arguments":""}}`,
			`{"type":"response.function_call_arguments.delta","output_index":0,"item_id":"fc_tmp","delta":"{\"b\":2,\"a\":1}"}`,
			`{"type":"response.output_item.done","output_index":0,"item":{"type":"function_call","id":"fc_done","call_id":"call_1","name":"edit_file","arguments":"{\n \"a\": 1,\n \"b\": 2\n}"}}`,
			`{"type":"response.completed","response":{"id":"","status":"completed","output":[{"type":"function_call","id":"fc_done","call_id":"call_1","name":"edit_file","arguments":"{\"a\":1,\"b\":2}"}]}}`,
		}
		stream := "data: " + strings.Join(frames, "\n\ndata: ") + "\n\n"
		var msg *Message
		err := ReadResponseStream(strings.NewReader(stream), func(ev Event) error {
			if ev.Kind == EventResponse {
				msg = ev.Message
			}
			return nil
		})
		if err != nil || msg == nil || msg.ResponseID != "resp_compat" || len(msg.ToolCalls) != 1 {
			t.Fatalf("expected semantic-equivalent JSON and missing response.id fallback, got err=%v msg=%+v", err, msg)
		}
	})

	t.Run("chat_tail_usage_id_swap_allowed_and_midstream_swap_rejected", func(t *testing.T) {
		okStream := strings.Join([]string{
			`data: {"id":"chat_1","choices":[{"index":0,"delta":{"content":"你好"},"finish_reason":null}]}`,
			`data: {"id":"chat_1","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}`,
			`data: {"id":"chat_tail_usage","choices":[],"usage":{"prompt_tokens":10,"completion_tokens":2,"total_tokens":12}}`,
			`data: [DONE]`,
		}, "\n\n") + "\n\n"
		var got string
		if err := ReadChatTools(strings.NewReader(okStream), func(ev Event) error {
			if ev.Kind == EventResponse {
				got = ev.Message.Content
			}
			return nil
		}); err != nil || got != "你好" {
			t.Fatalf("expected tail usage id swap to pass: err=%v got=%q", err, got)
		}

		badStream := strings.Join([]string{
			`data: {"id":"chat_1","choices":[{"index":0,"delta":{"content":"A"},"finish_reason":null}]}`,
			`data: {"id":"chat_2","choices":[{"index":0,"delta":{"content":"B"},"finish_reason":"stop"}]}`,
			`data: [DONE]`,
		}, "\n\n") + "\n\n"
		if err := ReadChatTools(strings.NewReader(badStream), func(Event) error { return nil }); !errors.Is(err, io.ErrUnexpectedEOF) {
			t.Fatalf("expected mid-stream chat id swap to fail with UnexpectedEOF, got %v", err)
		}
	})

	t.Run("google_tail_usage_id_swap_allowed", func(t *testing.T) {
		stream := strings.Join([]string{
			`data: {"responseId":"gem_1","candidates":[{"index":0,"content":{"parts":[{"text":"思考中","thought":true},{"text":"完成"}]},"finishReason":"STOP"}]}`,
			`data: {"responseId":"gem_usage_2","candidates":[],"usageMetadata":{"promptTokenCount":50,"candidatesTokenCount":10}}`,
		}, "\n\n") + "\n\n"
		warns := 0
		m, u, err := ReadGoogle(strings.NewReader(stream), func(ev Event) error {
			if ev.Kind == EventWarn {
				warns++
			}
			return nil
		})
		if err != nil || m.Content != "完成" || m.ReasoningContent != "思考中" || u == nil || warns == 0 {
			t.Fatalf("unexpected google decode: err=%v msg=%+v usage=%+v warns=%d", err, m, u, warns)
		}
	})

	t.Run("anthropic_missing_id_and_lowercase_stop_fallback", func(t *testing.T) {
		stream := strings.Join([]string{
			`data: {"type":"message_start","message":{"id":"","usage":{"input_tokens":20}}}`,
			`data: {"type":"content_block_start","index":0,"content_block":{"type":"thinking","thinking":""}}`,
			`data: {"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"分析"}}`,
			`data: {"type":"content_block_stop","index":0}`,
			`data: {"type":"content_block_start","index":1,"content_block":{"type":"text","text":""}}`,
			`data: {"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"结果"}}`,
			`data: {"type":"content_block_stop","index":1}`,
			`data: {"type":"message_delta","delta":{"stop_reason":"stop"},"usage":{"output_tokens":5}}`,
			`data: {"type":"message_stop"}`,
		}, "\n\n") + "\n\n"
		m, _, err := ReadAnthropic(strings.NewReader(stream), func(Event) error { return nil })
		if err != nil || m.Content != "结果" || m.ReasoningContent != "分析" || m.ResponseID != "msg_compat" {
			t.Fatalf("unexpected anthropic decode: err=%v msg=%+v", err, m)
		}
	})
}
