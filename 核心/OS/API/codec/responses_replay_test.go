// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/codec/AGENTS.md | ring 0
// Chains: protocol.unified
// Regions: TestResponsesReplayAfterZeroHeader
// Impact: python -B scripts/code-atlas.py show API/codec/responses_replay_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package codec

import (
	"fmt"
	"strings"
	"testing"
)

func TestResponsesReplayAfterZeroHeader(t *testing.T) {
	const args = `{"a":{"id":9007199254740993}}`
	for _, tc := range []struct {
		name        string
		placeholder bool
	}{
		{"numbered_retransmission", false},
		{"all_zero_placeholders", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var stream strings.Builder
			frame := func(seq int, event string) {
				if tc.placeholder {
					seq = 0
				}
				fmt.Fprintf(&stream, "data: "+event+"\n\n", seq)
			}
			frame(0, `{"sequence_number":%d,"type":"response.created","response":{"id":"r","status":"in_progress"}}`)
			frame(1, `{"sequence_number":%d,"type":"response.output_item.added","output_index":0,"item":{"type":"message","id":"m","role":"assistant","content":[]}}`)
			frame(2, `{"sequence_number":%d,"type":"response.output_text.delta","output_index":0,"content_index":0,"item_id":"m","delta":"1"}`)
			const zero = `{"sequence_number":%d,"type":"response.output_text.delta","output_index":0,"content_index":0,"item_id":"m","delta":"0"}`
			frame(3, zero)
			frame(4, zero)
			if !tc.placeholder {
				frame(4, zero)
			}
			frame(5, `{"sequence_number":%d,"type":"response.output_item.done","output_index":0,"item":{"type":"message","id":"m","role":"assistant","status":"completed","content":[{"type":"output_text","text":"100"}]}}`)
			frame(6, `{"sequence_number":%d,"type":"response.output_item.added","output_index":1,"item":{"type":"function_call","id":"fc","call_id":"c","name":"lookup","arguments":""}}`)
			frame(7, `{"sequence_number":%d,"type":"response.function_call_arguments.delta","output_index":1,"item_id":"fc","delta":"{\"a\":{\"id\":9007199254740993"}`)
			const brace = `{"sequence_number":%d,"type":"response.function_call_arguments.delta","output_index":1,"item_id":"fc","delta":"}"}`
			frame(8, brace)
			frame(9, brace)
			if !tc.placeholder {
				frame(9, brace)
			}
			// Empty done must not repair lost braces by copying the full arguments.
			frame(10, `{"sequence_number":%d,"type":"response.function_call_arguments.done","output_index":1,"item_id":"fc","arguments":""}`)
			frame(11, `{"sequence_number":%d,"type":"response.completed","response":{"id":"r","status":"completed","usage":{"input_tokens":12,"output_tokens":5,"total_tokens":17},"output":[{"type":"message","id":"m","role":"assistant","status":"completed","content":[{"type":"output_text","text":"100"}]},{"type":"function_call","id":"fc","call_id":"c","name":"lookup","arguments":"{\"a\":{\"id\":9007199254740993}}"}]}}`)
			var body string
			var final *Message
			counts := map[EventKind]int{}
			err := ReadResponseStream(strings.NewReader(stream.String()), func(ev Event) error {
				counts[ev.Kind]++
				switch ev.Kind {
				case EventDelta:
					body += ev.Text
				case EventResponse:
					final = ev.Message
				}
				return nil
			})
			if body != "100" || counts[EventTextCorrection] != 0 {
				t.Errorf("streamed %q with %d corrections", body, counts[EventTextCorrection])
			}
			if err != nil {
				t.Fatal(err)
			}
			for _, kind := range []EventKind{EventUsage, EventResponse, EventFinish, EventDone} {
				if counts[kind] != 1 {
					t.Errorf("event %v delivered %d times", kind, counts[kind])
				}
			}
			if final == nil || final.Content != "100" || len(final.ToolCalls) != 1 || final.ToolCalls[0].ID != "c" || final.ToolCalls[0].Function.Arguments != args {
				t.Fatalf("expected one complete, exact tool call: %+v", final)
			}
		})
	}

	t.Run("monotonic_zero_header_rejects_out_of_order_sequence", func(t *testing.T) {
		frames := []string{
			`{"sequence_number":0,"type":"response.created","response":{"id":"r_ooo","status":"in_progress"}}`,
			`{"sequence_number":1,"type":"response.output_item.added","output_index":0,"item":{"type":"message","id":"m","role":"assistant","content":[]}}`,
			`{"sequence_number":3,"type":"response.output_text.delta","output_index":0,"content_index":0,"item_id":"m","delta":"B"}`,
			`{"sequence_number":2,"type":"response.output_text.delta","output_index":0,"content_index":0,"item_id":"m","delta":"A"}`,
		}
		err := ReadResponseStream(strings.NewReader("data: "+strings.Join(frames, "\n\ndata: ")+"\n\n"), func(Event) error { return nil })
		if err == nil || !strings.Contains(err.Error(), "SSE 序号逆序") {
			t.Fatalf("expected out-of-order sequence error after seq=0 header, got %v", err)
		}
	})

	t.Run("monotonic_zero_header_rejects_conflicting_duplicate_sequence", func(t *testing.T) {
		frames := []string{
			`{"sequence_number":0,"type":"response.created","response":{"id":"r_dup","status":"in_progress"}}`,
			`{"sequence_number":1,"type":"response.output_item.added","output_index":0,"item":{"type":"message","id":"m1","role":"assistant","content":[]}}`,
			`{"sequence_number":1,"type":"response.output_item.added","output_index":0,"item":{"type":"message","id":"m2","role":"assistant","content":[]}}`,
		}
		err := ReadResponseStream(strings.NewReader("data: "+strings.Join(frames, "\n\ndata: ")+"\n\n"), func(Event) error { return nil })
		if err == nil || !strings.Contains(err.Error(), "重复序号内容冲突") {
			t.Fatalf("expected duplicate sequence conflict error after seq=0 header, got %v", err)
		}
	})
}
