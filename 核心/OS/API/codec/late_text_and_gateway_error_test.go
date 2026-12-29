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

func TestReadChatStreamErrorsAndNonSSEJSONAcrossAllProtocols(t *testing.T) {
	// 1) ReadChat inline SSE error, HTML error page, and empty stream must NOT silently succeed.
	inlineErr := "data: {\"error\":{\"code\":503,\"message\":\"Upstream overloaded\"}}\n\ndata: [DONE]\n\n"
	if err := ReadChat(strings.NewReader(inlineErr), func(Event) bool { return true }); err == nil || transport.TransientRequestError(err) != "http_503" || !strings.Contains(err.Error(), "Upstream overloaded") {
		t.Fatalf("ReadChat swallowed inline SSE error: %v", err)
	}
	html502 := "<html><head><title>502 Bad Gateway</title></head><body><center><h1>502 Bad Gateway</h1></center></body></html>"
	var apiErr *transport.APIError
	if err := ReadChat(strings.NewReader(html502), func(Event) bool { return true }); !errors.As(err, &apiErr) || apiErr.Code != "gateway_html_error" {
		t.Fatalf("ReadChat swallowed HTML 502 page: %v", err)
	}
	if err := ReadChat(strings.NewReader(": keepalive\n\n"), func(Event) bool { return true }); !errors.Is(err, io.ErrUnexpectedEOF) {
		t.Fatalf("ReadChat swallowed empty/heartbeat stream: %v", err)
	}

	// 2) HTTP 200 non-SSE JSON error bodies across ALL 5 streaming decoders preserve message and never misclassify quota as retryable EOF.
	quotaJSON := `{"error":{"code":"insufficient_quota","message":"Quota exceeded on billing account"}}`
	geminiArrayQuota := `[{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"Quota exceeded for quota metric"}}]`
	transientJSON := `{"error":{"code":503,"message":"Upstream overloaded"}}`

	runners := map[string]func(string) error{
		"ReadChat":  func(s string) error { return ReadChat(strings.NewReader(s), func(Event) bool { return true }) },
		"ChatTools": func(s string) error { return ReadChatTools(strings.NewReader(s), func(Event) error { return nil }) },
		"Responses": func(s string) error { return ReadResponseStream(strings.NewReader(s), func(Event) error { return nil }) },
		"Anthropic": func(s string) error { _, _, e := ReadAnthropic(strings.NewReader(s), nil); return e },
		"Google":    func(s string) error { _, _, e := ReadGoogle(strings.NewReader(s), nil); return e },
	}
	for name, run := range runners {
		for kind, body := range map[string]string{"quota": quotaJSON, "gemini_array_quota": geminiArrayQuota} {
			err := run(body)
			if err == nil || !strings.Contains(err.Error(), "Quota exceeded") {
				t.Fatalf("%s/%s lost upstream error detail: %v", name, kind, err)
			}
			if reason := transport.TransientRequestError(err); reason != "" {
				t.Fatalf("%s/%s misclassified permanent quota error as retryable %q: %v", name, kind, reason, err)
			}
		}
		// Counterexample: transient 503 non-SSE JSON remains retryable.
		err503 := run(transientJSON)
		if err503 == nil || transport.TransientRequestError(err503) != "http_503" {
			t.Fatalf("%s transient non-SSE 503 must remain retryable http_503: %v", name, err503)
		}
	}
}

func TestResponsesEnvelopeNumericErrorCodePreservesUsage(t *testing.T) {
	wire := `data: {"type":"response.failed","response":{"id":"resp_num_1","status":"failed","usage":{"input_tokens":100,"output_tokens":5,"total_tokens":105},"error":{"code":503,"type":"overloaded_error","message":"Upstream overloaded"}}}` + "\n\n"
	var gotUsage *Usage
	err := ReadResponseStream(strings.NewReader(wire), func(e Event) error {
		if e.Kind == EventUsage {
			gotUsage = e.Usage
		}
		return nil
	})
	var apiErr *transport.APIError
	if !errors.As(err, &apiErr) || apiErr.Code != "503" || apiErr.Message != "Upstream overloaded" {
		t.Fatalf("numeric response.failed error code failed: err=%v", err)
	}
	if gotUsage == nil || gotUsage.PromptTokens != 100 || gotUsage.CompletionTokens != 5 {
		t.Fatalf("response.failed usage was lost on numeric error code: %+v", gotUsage)
	}
}

func TestReadChatToolsTrailingStopNeverOverwritesRestrictiveFinish(t *testing.T) {
	// 1) finish_reason="length" followed by empty trailing finish_reason="stop" must keep IncompleteTools and zero executable ToolCalls.
	lengthStream := strings.Join([]string{
		`data: {"id":"chat_len","choices":[{"index":0,"delta":{"role":"assistant","tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"write_file","arguments":""}}]},"finish_reason":"length"}]}`,
		`data: {"id":"chat_len","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}`,
		`data: [DONE]`,
	}, "\n\n") + "\n\n"
	var lengthMsg *Message
	if err := ReadChatTools(strings.NewReader(lengthStream), func(ev Event) error {
		if ev.Kind == EventResponse {
			lengthMsg = ev.Message
		}
		return nil
	}); err != nil {
		t.Fatalf("ReadChatTools length+stop failed: %v", err)
	}
	if lengthMsg == nil || lengthMsg.FinishReason != "length" || len(lengthMsg.ToolCalls) != 0 || len(lengthMsg.IncompleteTools) != 1 {
		t.Fatalf("trailing stop overwrote length terminal: %+v", lengthMsg)
	}

	// 2) finish_reason="content_filter" followed by empty trailing finish_reason="stop" must reject tool execution.
	filterStream := strings.Join([]string{
		`data: {"id":"chat_cf","choices":[{"index":0,"delta":{"role":"assistant","tool_calls":[{"index":0,"id":"call_2","type":"function","function":{"name":"run","arguments":"{}"}}]},"finish_reason":"content_filter"}]}`,
		`data: {"id":"chat_cf","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}`,
		`data: [DONE]`,
	}, "\n\n") + "\n\n"
	var filterErr error
	var gotToolCalls int
	filterErr = ReadChatTools(strings.NewReader(filterStream), func(ev Event) error {
		if ev.Kind == EventResponse && ev.Message != nil {
			gotToolCalls = len(ev.Message.ToolCalls)
		}
		return nil
	})
	if filterErr == nil || gotToolCalls != 0 {
		t.Fatalf("trailing stop overwrote content_filter and admitted tools: err=%v toolCalls=%d", filterErr, gotToolCalls)
	}
}
