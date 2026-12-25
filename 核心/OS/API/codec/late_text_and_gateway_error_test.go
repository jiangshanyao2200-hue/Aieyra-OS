// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/codec/AGENTS.md | ring 0
// Chains: protocol.unified
// Regions: TestFourProtocolsPreserveLateTrailingBodyAfterToolCall; TestFourProtocolsDirtyHTMLAndEmptyPayloadSummaries
// Impact: python -B scripts/code-atlas.py show API/codec/late_text_and_gateway_error_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package codec

import (
	"errors"
	"io"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/api/transport"
)

func TestFourProtocolsPreserveLateTrailingBodyAfterToolCall(t *testing.T) {
	t.Run("openai_chat_tool_call_then_late_body_and_end_turn", func(t *testing.T) {
		sse := strings.Join([]string{
			`data: {"id":"chat_late_1","choices":[{"index":0,"delta":{"content":"先看目录。"},"finish_reason":null}]}`,
			`data: {"id":"chat_late_1","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"call_1","function":{"name":"list_files","arguments":"{\"dir\":\".\"}"}}]},"finish_reason":"tool_calls"}]}`,
			`data: {"id":"chat_late_1","choices":[{"index":0,"delta":{"content":"再核对文件。"},"finish_reason":"end_turn"}]}`,
			`data: [DONE]`,
		}, "\n\n") + "\n\n"
		var resp *Message
		var streamed strings.Builder
		err := ReadChatTools(strings.NewReader(sse), func(ev Event) error {
			if ev.Kind == EventDelta {
				streamed.WriteString(ev.Text)
			}
			if ev.Kind == EventResponse {
				resp = ev.Message
			}
			return nil
		})
		if err != nil || resp == nil {
			t.Fatalf("ReadChatTools failed: resp=%+v err=%v", resp, err)
		}
		if resp.Content != "先看目录。再核对文件。" || streamed.String() != resp.Content {
			t.Fatalf("late trailing body lost in Chat: got=%q streamed=%q", resp.Content, streamed.String())
		}
		if len(resp.ToolCalls) != 1 || resp.FinishReason != "tool_calls" {
			t.Fatalf("unexpected tool calls or finish reason: %+v", resp)
		}
	})

	t.Run("openai_responses_tool_call_then_trailing_text_slot", func(t *testing.T) {
		frames := []string{
			`{"type":"response.created","response":{"id":"resp_late_1","status":"in_progress"}}`,
			`{"type":"response.output_item.added","output_index":0,"item":{"type":"function_call","id":"fc_0","call_id":"call_r1","name":"read_file","arguments":""}}`,
			`{"type":"response.function_call_arguments.delta","output_index":0,"item_id":"fc_0","delta":"{\"path\":\"main.go\"}"}`,
			`{"type":"response.output_item.done","output_index":0,"item":{"type":"function_call","id":"fc_0","call_id":"call_r1","name":"read_file","arguments":"{\"path\":\"main.go\"}"}}`,
			`{"type":"response.output_item.added","output_index":1,"item":{"type":"message","id":"msg_1","status":"in_progress","content":[]}}`,
			`{"type":"response.output_text.delta","output_index":1,"content_index":0,"item_id":"msg_1","delta":"工具后的尾部补充正文。"}`,
			`{"type":"response.output_text.done","output_index":1,"content_index":0,"item_id":"msg_1","text":"工具后的尾部补充正文。"}`,
			`{"type":"response.output_item.done","output_index":1,"item":{"type":"message","id":"msg_1","status":"completed","content":[{"type":"output_text","text":"工具后的尾部补充正文。"}]}}`,
			`{"type":"response.completed","response":{"id":"resp_late_1","status":"completed","output":[{"type":"function_call","id":"fc_0","call_id":"call_r1","name":"read_file","arguments":"{\"path\":\"main.go\"}"},{"type":"message","id":"msg_1","status":"completed","content":[{"type":"output_text","text":"工具后的尾部补充正文。"}]}]}}`,
		}
		stream := "data: " + strings.Join(frames, "\n\ndata: ") + "\n\n"
		var resp *Message
		var streamed strings.Builder
		err := ReadResponseStream(strings.NewReader(stream), func(ev Event) error {
			if ev.Kind == EventDelta {
				streamed.WriteString(ev.Text)
			}
			if ev.Kind == EventResponse {
				resp = ev.Message
			}
			return nil
		})
		if err != nil || resp == nil {
			t.Fatalf("ReadResponseStream failed: resp=%+v err=%v", resp, err)
		}
		if resp.Content != "工具后的尾部补充正文。" || streamed.String() != resp.Content || len(resp.ToolCalls) != 1 || resp.FinishReason != "tool_calls" {
			t.Fatalf("late trailing body lost in Responses: msg=%+v streamed=%q", resp, streamed.String())
		}
	})

	t.Run("google_gemini_early_stop_on_tool_then_late_body_and_empty_trailer", func(t *testing.T) {
		sse := strings.Join([]string{
			`data: {"responseId":"gem_late_1","candidates":[{"index":0,"content":{"parts":[{"functionCall":{"name":"read_file","args":{"path":"a.go"}}}]},"finishReason":"STOP"}]}`,
			`data: {"responseId":"gem_late_1","candidates":[{"index":0,"content":{"parts":[{"text":"迟到的 Gemini 尾部说明。"}]},"finishReason":"STOP"}]}`,
			`data: {"responseId":"gem_usage_tail","candidates":[{"index":0,"content":{"parts":[{"text":""}]},"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":120,"candidatesTokenCount":15}}`,
		}, "\n\n") + "\n\n"
		var streamed strings.Builder
		msg, u, err := ReadGoogle(strings.NewReader(sse), func(ev Event) error {
			if ev.Kind == EventDelta {
				streamed.WriteString(ev.Text)
			}
			return nil
		})
		if err != nil {
			t.Fatalf("ReadGoogle rejected late body or empty trailer after STOP: %v", err)
		}
		if msg.Content != "迟到的 Gemini 尾部说明。" || streamed.String() != msg.Content || len(msg.ToolCalls) != 1 || msg.FinishReason != "tool_calls" || u == nil {
			t.Fatalf("unexpected Google message/usage: msg=%+v streamed=%q usage=%+v", msg, streamed.String(), u)
		}
	})

	t.Run("anthropic_claude_tool_use_then_trailing_text_block", func(t *testing.T) {
		sse := strings.Join([]string{
			`data: {"type":"message_start","message":{"id":"msg_claude_1","usage":{"input_tokens":30}}}`,
			`data: {"type":"content_block_start","index":0,"content_block":{"type":"tool_use","id":"toolu_1","name":"read_file","input":{}}}`,
			`data: {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":"{\"path\":\"b.go\"}"}}`,
			`data: {"type":"content_block_stop","index":0}`,
			`data: {"type":"content_block_start","index":1,"content_block":{"type":"text","text":""}}`,
			`data: {"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"Claude 工具调用后的尾部正文。"}}`,
			`data: {"type":"content_block_stop","index":1}`,
			`data: {"type":"message_delta","delta":{"stop_reason":"tool_use"},"usage":{"output_tokens":18}}`,
			`data: {"type":"message_stop"}`,
		}, "\n\n") + "\n\n"
		var streamed strings.Builder
		msg, _, err := ReadAnthropic(strings.NewReader(sse), func(ev Event) error {
			if ev.Kind == EventDelta {
				streamed.WriteString(ev.Text)
			}
			return nil
		})
		if err != nil {
			t.Fatalf("ReadAnthropic failed: %v", err)
		}
		if msg.Content != "Claude 工具调用后的尾部正文。" || streamed.String() != msg.Content || len(msg.ToolCalls) != 1 || msg.FinishReason != "tool_calls" {
			t.Fatalf("unexpected Claude message: msg=%+v streamed=%q", msg, streamed.String())
		}
	})
}

func TestFourProtocolsDirtyHTMLAndEmptyPayloadSummaries(t *testing.T) {
	dirtyHTML := `<center><h1><span>502</span> Bad Gateway</h1></center><hr><center>openresty</center>`

	// 1) HTTP 200 non-streaming dirty HTML & 0-byte empty body across DecodeCompletion, ParseAnthropic, ParseGoogle.
	var dummy map[string]any
	for name, fn := range map[string]func([]byte) error{
		"DecodeCompletion": func(b []byte) error { return DecodeCompletion(strings.NewReader(string(b)), &dummy) },
		"ParseAnthropic":   func(b []byte) error { _, _, e := ParseAnthropic(b, nil); return e },
		"ParseGoogle":      func(b []byte) error { _, _, e := ParseGoogle(b, nil); return e },
	} {
		errHTML := fn([]byte(dirtyHTML))
		var apiErr *transport.APIError
		if !errors.As(errHTML, &apiErr) || apiErr.Code != "gateway_html_error" || strings.Contains(apiErr.Message, "<span>") || !strings.Contains(apiErr.Message, "502 Bad Gateway") {
			t.Fatalf("%s did not cleanly summarize dirty HTML fragment: %v", name, errHTML)
		}

		errEmpty := fn([]byte("   \r\n "))
		if !errors.As(errEmpty, &apiErr) || apiErr.Code != "empty_response" {
			t.Fatalf("%s did not classify 0-byte empty payload as empty_response: %v", name, errEmpty)
		}
	}

	// 2) ParseAnthropic with `"error": null` MUST succeed instead of failing false-positive `len(env.Error) > 0`.
	msgNullErr, _, err := ParseAnthropic([]byte(`{"id":"msg_ok","content":[{"type":"text","text":"正常返回"}],"stop_reason":"end_turn","error":null,"usage":{"input_tokens":10,"output_tokens":4}}`), nil)
	if err != nil || msgNullErr.Content != "正常返回" {
		t.Fatalf("ParseAnthropic falsely failed on error:null: msg=%+v err=%v", msgNullErr, err)
	}

	// 3) HTTP 200 streaming dirty HTML & empty SSE streams across all 4 protocols.
	for name, run := range map[string]func(string) error{
		"Chat":      func(s string) error { return ReadChatTools(strings.NewReader(s), func(Event) error { return nil }) },
		"Responses": func(s string) error { return ReadResponseStream(strings.NewReader(s), func(Event) error { return nil }) },
		"Anthropic": func(s string) error { _, _, e := ReadAnthropic(strings.NewReader(s), nil); return e },
		"Google":    func(s string) error { _, _, e := ReadGoogle(strings.NewReader(s), nil); return e },
	} {
		errHTML := run(dirtyHTML)
		var apiErr *transport.APIError
		if !errors.As(errHTML, &apiErr) || apiErr.Code != "gateway_html_error" || !strings.Contains(apiErr.Message, "502 Bad Gateway") {
			t.Fatalf("%s stream did not summarize raw HTML page: %v", name, errHTML)
		}
		errEmpty := run(": heartbeat\n\n")
		if !errors.Is(errEmpty, io.ErrUnexpectedEOF) {
			t.Fatalf("%s empty heartbeat stream did not wrap io.ErrUnexpectedEOF: %v", name, errEmpty)
		}
	}

	// 4) Responses nested & numeric-code SSE error event preserves upstream detail and transient classification.
	respErrStream := "event: error\ndata: " + `{"type":"error","error":{"code":503,"type":"overloaded_error","message":"Upstream overloaded, try again"}}` + "\n\n"
	errResp := ReadResponseStream(strings.NewReader(respErrStream), func(Event) error { return nil })
	if errResp == nil || transport.TransientRequestError(errResp) != "http_503" || !strings.Contains(errResp.Error(), "Upstream overloaded") {
		t.Fatalf("Responses error event lost detail or transient 503 classification: %v", errResp)
	}
}
