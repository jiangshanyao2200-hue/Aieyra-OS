// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/codec/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: chatFramingProbe; Read; chatFramingChunk; TestChatSingleNewlineStreamsBeforeNextChunk; TestChatMultilineSSEPreservesPayloadAndRequiresTerminal
// Impact: python -B scripts/code-atlas.py show API/codec/chat_framing_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package codec

import (
	"encoding/json"
	"io"
	"strings"
	"testing"
)

// A read boundary is a deterministic latency probe: output from the preceding
// chunk must be delivered before the decoder asks the network for more bytes.
type chatFramingProbe struct {
	chunks []string
	read   int
	before func(int)
}

func (r *chatFramingProbe) Read(p []byte) (int, error) {
	if r.before != nil {
		r.before(r.read)
	}
	if r.read == len(r.chunks) {
		return 0, io.EOF
	}
	chunk := r.chunks[r.read]
	n := copy(p, chunk)
	if n != len(chunk) {
		r.chunks[r.read] = chunk[n:]
	} else {
		r.read++
	}
	return n, nil
}

func chatFramingChunk(delta any, finish string) map[string]any {
	return map[string]any{"id": "chat_framing", "choices": []any{map[string]any{"index": 0, "delta": delta, "finish_reason": finish}}}
}

func TestChatSingleNewlineStreamsBeforeNextChunk(t *testing.T) {
	frame := func(v any) string { b, _ := json.Marshal(v); return "data: " + string(b) + "\n" }
	reader := &chatFramingProbe{chunks: []string{
		frame(chatFramingChunk(map[string]any{"reasoning_content": "先想一想。"}, "")),
		frame(chatFramingChunk(map[string]any{"content": "我来检查。"}, "")),
		frame(chatFramingChunk(map[string]any{"tool_calls": []any{map[string]any{"index": 0, "id": "call_framing", "function": map[string]any{"name": "inspect", "arguments": "{\"path\":"}}}}, "")),
		frame(chatFramingChunk(map[string]any{"tool_calls": []any{map[string]any{"index": 0, "function": map[string]any{"arguments": "\"file.txt\"}"}}}}, "tool_calls")),
		"data: [DONE]\n",
	}}
	var thought, body string
	preparing := 0
	var response *Message
	reader.before = func(next int) {
		if next >= 1 && thought != "先想一想。" {
			t.Error("reasoning waited for another network chunk", next, thought)
		}
		if next >= 2 && body != "我来检查。" {
			t.Error("body waited for another network chunk", next, body)
		}
		if next >= 3 && preparing == 0 {
			t.Error("tool activity waited for another network chunk", next)
		}
		if response != nil {
			t.Error("tool response was released before the terminal marker")
		}
	}
	err := ReadChatTools(reader, func(e Event) error {
		switch e.Kind {
		case EventReasoning:
			thought += e.Text
		case EventDelta:
			body += e.Text
		case EventToolPreparing:
			preparing++
		case EventResponse:
			response = e.Message
		}
		return nil
	})
	if err != nil || response == nil || len(response.ToolCalls) != 1 || response.ToolCalls[0].Function.Arguments != `{"path":"file.txt"}` || response.Content != body || response.ReasoningContent != thought {
		t.Fatal("single-newline stream lost or repeated content", response, err)
	}
}

func TestChatMultilineSSEPreservesPayloadAndRequiresTerminal(t *testing.T) {
	chunk := chatFramingChunk(map[string]any{"content": "正文\n第二行"}, "stop")
	b, _ := json.MarshalIndent(chunk, "", "  ")
	multiline := "data: " + strings.ReplaceAll(string(b), "\n", "\ndata: ") + "\n\n"
	for _, ending := range []string{"data: [DONE]\n", "", "data: {broken\n\n"} {
		t.Run(map[string]string{"data: [DONE]\n": "complete", "": "interrupted", "data: {broken\n\n": "invalid-next-frame"}[ending], func(t *testing.T) {
			var body string
			var response *Message
			err := ReadChatTools(strings.NewReader(multiline+ending), func(e Event) error {
				if e.Kind == EventDelta {
					body += e.Text
				}
				if e.Kind == EventResponse {
					response = e.Message
				}
				return nil
			})
			if body != "正文\n第二行" {
				t.Fatal("multi-line JSON changed the text", body, err)
			}
			if ending == "data: [DONE]\n" {
				if err != nil || response == nil || response.Content != body {
					t.Fatal(response, err)
				}
			} else if err == nil || response != nil {
				t.Fatal("incomplete or invalid stream released a usable response", response, err)
			}
		})
	}
}

func TestChatToolsPreservesThoughtSignatureAcrossNullDeltaAndDeferredReasoningSig(t *testing.T) {
	t.Run("tool_extra_content_null_preserves_thought_signature", func(t *testing.T) {
		stream := strings.Join([]string{
			`data: {"id":"gem_chat_1","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"call_1","type":"function","extra_content":{"google":{"thought_signature":"sig_abc_123"}},"function":{"name":"read_file","arguments":"{\"path\":"}}]},"finish_reason":null}]}`,
			`data: {"id":"gem_chat_1","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"extra_content":null,"function":{"arguments":"\"a.go\"}"}}]},"finish_reason":"tool_calls"}]}`,
			`data: [DONE]`,
		}, "\n\n") + "\n\n"
		var resp *Message
		if err := ReadChatTools(strings.NewReader(stream), func(e Event) error {
			if e.Kind == EventResponse {
				resp = e.Message
			}
			return nil
		}); err != nil {
			t.Fatalf("ReadChatTools failed: %v", err)
		}
		if resp == nil || len(resp.ToolCalls) != 1 {
			t.Fatalf("unexpected resp: %+v", resp)
		}
		if !strings.Contains(string(resp.ToolCalls[0].ExtraContent), "sig_abc_123") {
			t.Fatalf("thought_signature was overwritten by trailing extra_content:null: got %q", string(resp.ToolCalls[0].ExtraContent))
		}
	})

	t.Run("reasoning_details_deferred_signature_allowed_and_conflict_rejected", func(t *testing.T) {
		okStream := strings.Join([]string{
			`data: {"id":"or_1","choices":[{"index":0,"delta":{"reasoning_details":[{"index":0,"type":"reasoning.text","text":"先分析","signature":null}]},"finish_reason":null}]}`,
			`data: {"id":"or_1","choices":[{"index":0,"delta":{"reasoning_details":[{"index":0,"type":"reasoning.text","text":"再总结","signature":""}]},"finish_reason":null}]}`,
			`data: {"id":"or_1","choices":[{"index":0,"delta":{"reasoning_details":[{"index":0,"type":"reasoning.text","text":"","signature":"ErUB123"}]},"finish_reason":null}]}`,
			`data: {"id":"or_1","choices":[{"index":0,"delta":{"reasoning_details":[{"index":0,"type":"reasoning.text","text":"","signature":null}],"content":"完成"},"finish_reason":"stop"}]}`,
			`data: [DONE]`,
		}, "\n\n") + "\n\n"
		var resp *Message
		if err := ReadChatTools(strings.NewReader(okStream), func(e Event) error {
			if e.Kind == EventResponse {
				resp = e.Message
			}
			return nil
		}); err != nil {
			t.Fatalf("expected deferred signature to succeed, got err=%v", err)
		}
		var rd []map[string]any
		if resp == nil || json.Unmarshal(resp.ReasoningDetails, &rd) != nil || len(rd) != 1 || StringValue(rd[0]["signature"]) != "ErUB123" {
			t.Fatalf("expected preserved signature ErUB123, got resp=%+v rd=%v", resp, rd)
		}

		// Counterexample: conflicting non-empty signatures must still be rejected.
		badStream := strings.Join([]string{
			`data: {"id":"or_2","choices":[{"index":0,"delta":{"reasoning_details":[{"index":0,"type":"reasoning.text","text":"a","signature":"sig_a"}]},"finish_reason":null}]}`,
			`data: {"id":"or_2","choices":[{"index":0,"delta":{"reasoning_details":[{"index":0,"type":"reasoning.text","text":"b","signature":"sig_b"}]},"finish_reason":"stop"}]}`,
			`data: [DONE]`,
		}, "\n\n") + "\n\n"
		if err := ReadChatTools(strings.NewReader(badStream), func(Event) error { return nil }); err == nil || !strings.Contains(err.Error(), "推理块身份发生变化") {
			t.Fatalf("expected conflicting signatures to fail, got err=%v", err)
		}
	})
}

func TestReadChatToolsBoundedEventLimitAndLargeSingleLine(t *testing.T) {
	// 1. Multi-line unclosed SSE event exceeding 16 MiB must fail cleanly instead of OOM.
	chunk := "data: " + strings.Repeat("x", 1<<20) + "\n"
	oversized := "data: {\n" + strings.Repeat(chunk, 17)
	if err := ReadChatTools(strings.NewReader(oversized), func(Event) error { return nil }); err == nil || !strings.Contains(err.Error(), "16 MiB") {
		t.Fatalf("expected 16 MiB bound error on unclosed multi-line SSE, got %v", err)
	}

	// 2. Counterexample: valid 5 MiB single-line Chat SSE chunk (above old 4 MiB scanner cap) succeeds.
	bigText := strings.Repeat("a", 5<<20)
	wire := `data: {"id":"big_1","choices":[{"index":0,"delta":{"content":"` + bigText + `"},"finish_reason":"stop"}]}` + "\n\n" +
		"data: [DONE]\n\n"
	var resp *Message
	if err := ReadChatTools(strings.NewReader(wire), func(e Event) error {
		if e.Kind == EventResponse {
			resp = e.Message
		}
		return nil
	}); err != nil {
		t.Fatalf("valid 5 MiB single-line Chat SSE chunk failed: %v", err)
	}
	if resp == nil || len(resp.Content) != len(bigText) {
		t.Fatalf("unexpected big content length: resp=%v", resp != nil)
	}
}
