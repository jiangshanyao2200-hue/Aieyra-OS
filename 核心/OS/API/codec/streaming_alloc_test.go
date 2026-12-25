package codec

import (
	"fmt"
	"runtime"
	"strings"
	"testing"
)

func measureAllocBytes(fn func()) uint64 {
	runtime.GC()
	var before, after runtime.MemStats
	runtime.ReadMemStats(&before)
	fn()
	runtime.ReadMemStats(&after)
	if after.TotalAlloc < before.TotalAlloc {
		return 0
	}
	return after.TotalAlloc - before.TotalAlloc
}

func TestStreamingCodecsAvoidQuadraticAllocations(t *testing.T) {
	const chunks = 8000
	const piece = "0123456789abcdef" // 16 bytes -> 128 KiB total payload
	// Quadratic O(N^2) concatenation allocates ~512 MiB for 8000 x 16-byte chunks.
	// Linear O(N) accumulation stays well under 64 MiB including JSON frame decoding.
	const maxAllowedBytes = 64 << 20

	t.Run("ReadChat_ToolArgsAndDetails", func(t *testing.T) {
		var sse strings.Builder
		sse.WriteString(`data: {"id":"chat-q1","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"write_file","arguments":"{\"body\":\""}}]}}]}` + "\n\n")
		for i := 0; i < chunks; i++ {
			sse.WriteString(`data: {"id":"chat-q1","choices":[{"index":0,"delta":{"reasoning_details":[{"index":0,"type":"reasoning.text","text":"` + piece + `"}],"tool_calls":[{"index":0,"function":{"arguments":"` + piece + `"}}]}}]` + "}\n\n")
		}
		sse.WriteString(`data: {"id":"chat-q1","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"arguments":"\"}"}}]},"finish_reason":"tool_calls"}]}` + "\n\n")
		sse.WriteString("data: [DONE]\n\n")
		payload := sse.String()

		var got *Message
		alloc := measureAllocBytes(func() {
			err := ReadChatTools(strings.NewReader(payload), func(ev Event) error {
				if ev.Kind == EventResponse {
					got = ev.Message
				}
				return nil
			})
			if err != nil {
				t.Fatalf("ReadChatTools failed: %v", err)
			}
		})
		if got == nil || len(got.ToolCalls) != 1 {
			t.Fatalf("missing tool call: %+v", got)
		}
		wantArgs := `{"body":"` + strings.Repeat(piece, chunks) + `"}`
		if got.ToolCalls[0].Function.Arguments != wantArgs {
			t.Fatalf("tool arguments length mismatch: got %d want %d", len(got.ToolCalls[0].Function.Arguments), len(wantArgs))
		}
		if len(got.ReasoningDetails) < len(piece)*chunks {
			t.Fatalf("reasoning details truncated: len=%d", len(got.ReasoningDetails))
		}
		t.Logf("ReadChat 8000 chunks TotalAlloc = %.1f MiB", float64(alloc)/(1<<20))
		if alloc > maxAllowedBytes {
			t.Fatalf("ReadChat quadratic allocation detected: %.1f MiB > %d MiB", float64(alloc)/(1<<20), maxAllowedBytes/(1<<20))
		}
	})

	t.Run("ReadAnthropic_TextThinkingToolArgs", func(t *testing.T) {
		var sse strings.Builder
		sse.WriteString(`data: {"type":"message_start","message":{"id":"msg_q1","usage":{"input_tokens":10,"output_tokens":1}}}` + "\n\n")
		sse.WriteString(`data: {"type":"content_block_start","index":0,"content_block":{"type":"thinking","thinking":"","signature":""}}` + "\n\n")
		for i := 0; i < chunks/2; i++ {
			sse.WriteString(`data: {"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"` + piece + `"}}` + "\n\n")
		}
		sse.WriteString(`data: {"type":"content_block_stop","index":0}` + "\n\n")
		sse.WriteString(`data: {"type":"content_block_start","index":1,"content_block":{"type":"tool_use","id":"tu_1","name":"write_file","input":{}}}` + "\n\n")
		sse.WriteString(`data: {"type":"content_block_delta","index":1,"delta":{"type":"input_json_delta","partial_json":"{\"body\":\""}}` + "\n\n")
		for i := 0; i < chunks; i++ {
			sse.WriteString(`data: {"type":"content_block_delta","index":1,"delta":{"type":"input_json_delta","partial_json":"` + piece + `"}}` + "\n\n")
		}
		sse.WriteString(`data: {"type":"content_block_delta","index":1,"delta":{"type":"input_json_delta","partial_json":"\"}"}}` + "\n\n")
		sse.WriteString(`data: {"type":"content_block_stop","index":1}` + "\n\n")
		sse.WriteString(`data: {"type":"message_delta","delta":{"stop_reason":"tool_use"},"usage":{"output_tokens":50}}` + "\n\n")
		sse.WriteString(`data: {"type":"message_stop"}` + "\n\n")
		payload := sse.String()

		var got Message
		alloc := measureAllocBytes(func() {
			var err error
			got, _, err = ReadAnthropic(strings.NewReader(payload), func(Event) error { return nil })
			if err != nil {
				t.Fatalf("ReadAnthropic failed: %v", err)
			}
		})
		if len(got.ToolCalls) != 1 || len(got.ReasoningContent) != (chunks/2)*len(piece) {
			t.Fatalf("unexpected Anthropic result: calls=%d reasoningLen=%d", len(got.ToolCalls), len(got.ReasoningContent))
		}
		t.Logf("ReadAnthropic 12000 chunks TotalAlloc = %.1f MiB", float64(alloc)/(1<<20))
		if alloc > maxAllowedBytes {
			t.Fatalf("ReadAnthropic quadratic allocation detected: %.1f MiB > %d MiB", float64(alloc)/(1<<20), maxAllowedBytes/(1<<20))
		}
	})

	t.Run("ReadGoogle_TextAndThought", func(t *testing.T) {
		var sse strings.Builder
		for i := 0; i < chunks/2; i++ {
			sse.WriteString(`data: {"responseId":"g_q1","candidates":[{"content":{"parts":[{"text":"` + piece + `","thought":true}]}}]}` + "\n\n")
		}
		for i := 0; i < chunks; i++ {
			sse.WriteString(`data: {"responseId":"g_q1","candidates":[{"content":{"parts":[{"text":"` + piece + `"}]}}]}` + "\n\n")
		}
		sse.WriteString(`data: {"responseId":"g_q1","candidates":[{"content":{"parts":[]},"finishReason":"STOP"}]}` + "\n\n")
		payload := sse.String()

		var got Message
		alloc := measureAllocBytes(func() {
			var err error
			got, _, err = ReadGoogle(strings.NewReader(payload), func(Event) error { return nil })
			if err != nil {
				t.Fatalf("ReadGoogle failed: %v", err)
			}
		})
		if len(got.Content) != chunks*len(piece) || len(got.ReasoningContent) != (chunks/2)*len(piece) {
			t.Fatalf("unexpected Google result: content=%d reasoning=%d", len(got.Content), len(got.ReasoningContent))
		}
		t.Logf("ReadGoogle 12000 chunks TotalAlloc = %.1f MiB", float64(alloc)/(1<<20))
		if alloc > maxAllowedBytes {
			t.Fatalf("ReadGoogle quadratic allocation detected: %.1f MiB > %d MiB", float64(alloc)/(1<<20), maxAllowedBytes/(1<<20))
		}
	})

	t.Run("ReadResponseStream_FunctionCallArgs", func(t *testing.T) {
		var sse strings.Builder
		fullArgs := `{"body":"` + strings.Repeat(piece, chunks) + `"}`
		sse.WriteString(`event: response.output_item.added` + "\n" + `data: {"type":"response.output_item.added","output_index":0,"item":{"id":"fc_1","type":"function_call","call_id":"call_r1","name":"write_file","arguments":""}}` + "\n\n")
		sse.WriteString(`event: response.function_call_arguments.delta` + "\n" + `data: {"type":"response.function_call_arguments.delta","output_index":0,"item_id":"fc_1","delta":"{\"body\":\""}` + "\n\n")
		for i := 0; i < chunks; i++ {
			sse.WriteString(`event: response.function_call_arguments.delta` + "\n" + `data: {"type":"response.function_call_arguments.delta","output_index":0,"item_id":"fc_1","delta":"` + piece + `"}` + "\n\n")
		}
		sse.WriteString(`event: response.function_call_arguments.delta` + "\n" + `data: {"type":"response.function_call_arguments.delta","output_index":0,"item_id":"fc_1","delta":"\"}"}` + "\n\n")
		sse.WriteString(`event: response.function_call_arguments.done` + "\n" + `data: {"type":"response.function_call_arguments.done","output_index":0,"item_id":"fc_1","arguments":` + fmt.Sprintf("%q", fullArgs) + `}` + "\n\n")
		sse.WriteString(`event: response.completed` + "\n" + `data: {"type":"response.completed","response":{"id":"resp_q1","status":"completed","output":[{"id":"fc_1","type":"function_call","call_id":"call_r1","name":"write_file","arguments":` + fmt.Sprintf("%q", fullArgs) + `}]}}` + "\n\n")
		payload := sse.String()

		var got *Message
		alloc := measureAllocBytes(func() {
			err := ReadResponseStream(strings.NewReader(payload), func(ev Event) error {
				if ev.Kind == EventResponse {
					got = ev.Message
				}
				return nil
			})
			if err != nil {
				t.Fatalf("ReadResponseStream failed: %v", err)
			}
		})
		if got == nil || len(got.ToolCalls) != 1 || got.ToolCalls[0].Function.Arguments != fullArgs {
			t.Fatalf("unexpected Responses result: %+v", got)
		}
		t.Logf("ReadResponseStream 8000 chunks TotalAlloc = %.1f MiB", float64(alloc)/(1<<20))
		if alloc > maxAllowedBytes {
			t.Fatalf("ReadResponseStream quadratic allocation detected: %.1f MiB > %d MiB", float64(alloc)/(1<<20), maxAllowedBytes/(1<<20))
		}
	})
}
