// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/codec/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestToolArgumentsAgree; TestResponsesEmptyArgumentsDoneRetainsStreamUntilFinalValidation
// Impact: python -B scripts/code-atlas.py show API/codec/responses_args_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package codec

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"testing"
)

func TestToolArgumentsAgree(t *testing.T) {
	cases := []struct {
		streamed, full string
		done, want     bool
	}{
		{`{"a":1}`, `{"a":1}`, false, true},
		{`{"a":`, `{"a":1}`, false, true},
		{`{"a":1,"b":[2]}`, "{\n \"b\": [2],\n \"a\": 1\n}", false, true},
		{`{"a":1}`, `{ "a": 1 }`, true, true},
		{`{"a":1}`, `{"a":2}`, false, false},
		{`{"a":1}`, `{"a":1,"b":2}`, true, false},
		{`{"a":`, `{"b":1}`, false, false},
		{"", `{"a":1}`, false, true},
		// 64-bit integers beyond IEEE-754 float64 precision must not collide.
		{`{"id":9007199254740993}`, `{"id":9007199254740992}`, true, false},
		{`{"id":9007199254740993,"k":"v"}`, `{"k":"v","id":9007199254740993}`, true, true},
		{`{"id":1} trailing`, `{"id":1}`, true, false},
	}
	for _, c := range cases {
		if got := toolArgumentsAgree(c.streamed, c.full, c.done); got != c.want {
			t.Errorf("toolArgumentsAgree(%q,%q,%v)=%v want %v", c.streamed, c.full, c.done, got, c.want)
		}
	}
}

func TestResponsesEmptyArgumentsDoneRetainsStreamUntilFinalValidation(t *testing.T) {
	const arguments = `{"cmd":"Write-Output 791"}`
	const added = `{"type":"response.output_item.added","output_index":0,"item":{"type":"function_call","id":"item_1","call_id":"call_1","name":"terminal","arguments":""}}`
	const delta = `{"type":"response.function_call_arguments.delta","output_index":0,"item_id":"item_1","delta":"{\"cmd\":\"Write-Output 791\"}"}`
	const done = `{"type":"response.function_call_arguments.done","output_index":0,"item_id":"item_1","arguments":""}`
	const item = `{"type":"function_call","id":"item_1","call_id":"call_1","name":"terminal","arguments":%q}`
	for _, c := range []struct {
		name, outputItem, completed, lateDelta string
		wantCall                               bool
	}{
		{name: "same final arguments", outputItem: arguments, completed: arguments, wantCall: true},
		{name: "conflicting item", outputItem: `{"cmd":"different"}`, completed: arguments},
		{name: "conflicting completed response", outputItem: arguments, completed: `{"cmd":"different"}`},
		{name: "empty final arguments", outputItem: "", completed: ""},
		{name: "delta after completion marker", outputItem: arguments, completed: arguments, lateDelta: delta},
	} {
		t.Run(c.name, func(t *testing.T) {
			frames := []string{added, delta, done}
			if c.lateDelta != "" {
				frames = append(frames, c.lateDelta)
			}
			frames = append(frames,
				`{"type":"response.output_item.done","output_index":0,"item":`+fmt.Sprintf(item, c.outputItem)+`}`,
				`{"type":"response.completed","response":{"id":"resp_1","status":"completed","output":[`+fmt.Sprintf(item, c.completed)+`]}}`,
			)
			stream := "data: " + strings.Join(frames, "\n\ndata: ") + "\n\n"
			calls := 0
			err := ReadResponseStream(strings.NewReader(stream), func(event Event) error {
				if event.Kind == EventResponse {
					if len(event.Message.ToolCalls) != 1 || event.Message.ToolCalls[0].Function.Arguments != arguments {
						t.Fatalf("unexpected tool calls: %+v", event.Message.ToolCalls)
					}
					calls++
				}
				return nil
			})
			if c.wantCall && (err != nil || calls != 1) || !c.wantCall && (err == nil || calls != 0) {
				t.Fatalf("calls=%d, err=%v, wantCall=%v", calls, err, c.wantCall)
			}
		})
	}
}

func TestResponsesGatewayZeroOrRepeatedDeltaSequenceNumbers(t *testing.T) {
	frames := []string{
		`{"type":"response.created","sequence_number":0,"response":{"id":"resp_qwen","status":"in_progress"}}`,
		`{"type":"response.output_item.added","sequence_number":0,"output_index":0,"item":{"type":"message","id":"msg_1","role":"assistant","status":"in_progress","content":[]}}`,
		`{"type":"response.output_text.delta","sequence_number":0,"output_index":0,"content_index":0,"item_id":"msg_1","delta":"你好"}`,
		`{"type":"response.output_text.delta","sequence_number":0,"output_index":0,"content_index":0,"item_id":"msg_1","delta":"，世界"}`,
		`{"type":"response.output_text.done","sequence_number":0,"output_index":0,"content_index":0,"item_id":"msg_1","text":"你好，世界"}`,
		`{"type":"response.output_item.done","sequence_number":0,"output_index":0,"item":{"type":"message","id":"msg_1","role":"assistant","status":"completed","content":[{"type":"output_text","text":"你好，世界"}]}}`,
		`{"type":"response.completed","sequence_number":0,"response":{"id":"resp_qwen","status":"completed","output":[{"type":"message","id":"msg_1","role":"assistant","status":"completed","content":[{"type":"output_text","text":"你好，世界"}]}]}}`,
	}
	stream := "data: " + strings.Join(frames, "\n\ndata: ") + "\n\n"
	var got string
	err := ReadResponseStream(strings.NewReader(stream), func(event Event) error {
		if event.Kind == EventResponse && event.Message != nil {
			got = event.Message.Content
		}
		return nil
	})
	if err != nil {
		t.Fatalf("gateway sequence_number=0 stream failed: %v", err)
	}
	if got != "你好，世界" {
		t.Fatalf("unexpected content %q", got)
	}
}

func TestResponsesGatewayRewrittenResponseIDAndItemID(t *testing.T) {
	frames := []string{
		`{"type":"response.created","sequence_number":0,"response":{"id":"resp_sub2_synth_1","status":"in_progress"}}`,
		`{"type":"response.in_progress","sequence_number":0,"response":{"id":"resp_sub2_synth_2","status":"in_progress"}}`,
		`{"type":"response.output_item.added","sequence_number":0,"output_index":0,"item":{"type":"message","id":"msg_tmp_1","role":"assistant","status":"in_progress","content":[]}}`,
		`{"type":"response.output_text.delta","sequence_number":0,"output_index":0,"content_index":0,"item_id":"msg_tmp_1","delta":"中转"}`,
		`{"type":"response.output_text.delta","sequence_number":0,"output_index":0,"content_index":0,"item_id":"msg_tmp_1","delta":"兼容成功"}`,
		`{"type":"response.output_item.done","sequence_number":0,"output_index":0,"item":{"type":"message","id":"msg_final_99","role":"assistant","status":"completed","content":[{"type":"output_text","text":"中转兼容成功"}]}}`,
		`{"type":"response.completed","sequence_number":0,"response":{"id":"resp_upstream_real_99","status":"completed","output":[{"type":"message","id":"msg_final_99","role":"assistant","status":"completed","content":[{"type":"output_text","text":"中转兼容成功"}]}]}}`,
	}
	stream := "data: " + strings.Join(frames, "\n\ndata: ") + "\n\n"
	var got ContentMsg
	var warns int
	err := ReadResponseStream(strings.NewReader(stream), func(event Event) error {
		if event.Kind == EventWarn {
			warns++
		}
		if event.Kind == EventResponse && event.Message != nil {
			got.content = event.Message.Content
			got.responseID = event.Message.ResponseID
		}
		return nil
	})
	if err != nil {
		t.Fatalf("rewritten response/item ID stream failed: %v", err)
	}
	if got.content != "中转兼容成功" || got.responseID != "resp_upstream_real_99" {
		t.Fatalf("unexpected result: %+v", got)
	}
	if warns == 0 {
		t.Fatalf("expected compatibility warning events")
	}
}

type ContentMsg struct {
	content    string
	responseID string
}

func TestResponsesContentPartSummaryAndRefusalIsolation(t *testing.T) {
	frames := []string{
		`{"type":"response.created","response":{"id":"resp_sr","status":"in_progress"}}`,
		`{"type":"response.output_item.added","output_index":0,"item":{"type":"reasoning","id":"rs_1","status":"in_progress","content":[],"summary":[]}}`,
		`{"type":"response.content_part.added","output_index":0,"content_index":0,"item_id":"rs_1","part":{"type":"summary_text","text":"内部摘要"}}`,
		`{"type":"response.content_part.done","output_index":0,"content_index":0,"item_id":"rs_1","part":{"type":"summary_text","text":"内部摘要"}}`,
		`{"type":"response.output_item.done","output_index":0,"item":{"type":"reasoning","id":"rs_1","status":"completed","content":[],"summary":[{"type":"summary_text","text":"内部摘要"}]}}`,
		`{"type":"response.output_item.added","output_index":1,"item":{"type":"message","id":"msg_1","role":"assistant","status":"in_progress","content":[]}}`,
		`{"type":"response.content_part.added","output_index":1,"content_index":0,"item_id":"msg_1","part":{"type":"output_text","text":"公开正文"}}`,
		`{"type":"response.output_item.done","output_index":1,"item":{"type":"message","id":"msg_1","role":"assistant","status":"completed","content":[{"type":"output_text","text":"公开正文"}]}}`,
		`{"type":"response.completed","response":{"id":"resp_sr","status":"completed","output":[{"type":"reasoning","id":"rs_1","status":"completed","content":[],"summary":[{"type":"summary_text","text":"内部摘要"}]},{"type":"message","id":"msg_1","role":"assistant","status":"completed","content":[{"type":"output_text","text":"公开正文"}]}]}}`,
	}
	var deltas, summaries []string
	err := ReadResponseStream(strings.NewReader("data: "+strings.Join(frames, "\n\ndata: ")+"\n\n"), func(ev Event) error {
		if ev.Kind == EventDelta {
			deltas = append(deltas, ev.Text)
		}
		if ev.Kind == EventReasoning && ev.ReasoningKind == "summary" {
			summaries = append(summaries, ev.Text)
		}
		return nil
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if strings.Join(deltas, "") != "公开正文" {
		t.Fatalf("summary_text leaked into deltas: %q", strings.Join(deltas, ""))
	}
	if strings.Join(summaries, "") != "内部摘要" {
		t.Fatalf("expected summary reasoning event, got %q", strings.Join(summaries, ""))
	}

	// Refusal content_part must not stream as EventDelta before terminal rejection.
	refusalFrames := []string{
		`{"type":"response.output_item.added","output_index":0,"item":{"type":"message","id":"msg_ref","role":"assistant","status":"in_progress","content":[]}}`,
		`{"type":"response.content_part.added","output_index":0,"content_index":0,"item_id":"msg_ref","part":{"type":"refusal","text":"不能执行"}}`,
		`{"type":"response.completed","response":{"id":"resp_ref","status":"completed","output":[{"type":"message","id":"msg_ref","role":"assistant","status":"completed","content":[{"type":"refusal","text":"不能执行"}]}]}}`,
	}
	var leakedDelta string
	err = ReadResponseStream(strings.NewReader("data: "+strings.Join(refusalFrames, "\n\ndata: ")+"\n\n"), func(ev Event) error {
		if ev.Kind == EventDelta {
			leakedDelta += ev.Text
		}
		return nil
	})
	if err == nil {
		t.Fatalf("expected refusal error")
	}
	if leakedDelta != "" {
		t.Fatalf("refusal text leaked into EventDelta: %q", leakedDelta)
	}
}

func TestReadAnthropicPreserves64BitIntegerToolArgs(t *testing.T) {
	stream := strings.Join([]string{
		`data: {"type":"message_start","message":{"id":"msg_i64","usage":{"input_tokens":10,"output_tokens":1}}}`,
		`data: {"type":"content_block_start","index":0,"content_block":{"type":"tool_use","id":"toolu_1","name":"lookup","input":{}}}`,
		`data: {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":"{\"id\":9007199254740993}"}}`,
		`data: {"type":"content_block_stop","index":0}`,
		`data: {"type":"message_delta","delta":{"stop_reason":"tool_use"},"usage":{"output_tokens":8}}`,
		`data: {"type":"message_stop"}`,
	}, "\n\n") + "\n\n"
	msg, _, err := ReadAnthropic(strings.NewReader(stream), func(Event) error { return nil })
	if err != nil {
		t.Fatalf("ReadAnthropic failed: %v", err)
	}
	if len(msg.ToolCalls) != 1 || !strings.Contains(msg.ToolCalls[0].Function.Arguments, "9007199254740993") {
		t.Fatalf("64-bit integer precision lost in tool arguments: %+v", msg.ToolCalls)
	}
}

func TestSSEBoundedLineAndEventByteLimits(t *testing.T) {
	// Single >16 MiB line without newline must fail cleanly in ReadResponseStream.
	oversized := "data: " + strings.Repeat("x", maxSSELineBytes+128)
	if err := ReadResponseStream(strings.NewReader(oversized), func(Event) error { return nil }); err == nil || !strings.Contains(err.Error(), "16 MiB") {
		t.Fatalf("expected 16 MiB bound error on oversized Responses line, got %v", err)
	}
	// Multi-line data exceeding 16 MiB in ReadSSE must fail cleanly.
	chunk := "data: " + strings.Repeat("a", 1<<20) + "\n"
	multi := strings.Repeat(chunk, 17) + "\n"
	if err := ReadSSE(strings.NewReader(multi), func([]byte) error { return nil }); err == nil || !strings.Contains(err.Error(), "16 MiB") {
		t.Fatalf("expected 16 MiB bound error on multi-line ReadSSE event, got %v", err)
	}
	// Oversized line in ReadChat drops the bad frame and records warning/error without OOM.
	var warned bool
	if err := ReadChat(strings.NewReader(oversized+"\n\ndata: [DONE]\n\n"), func(ev Event) bool {
		if ev.Kind == EventWarn || ev.Kind == EventError {
			warned = true
		}
		return true
	}); err != nil {
		t.Fatalf("ReadChat returned unexpected error: %v", err)
	}
	if !warned {
		t.Fatalf("expected ReadChat to record warning for oversized line")
	}
	// ReadSSE must accept a valid >4 MiB single line (up to 16 MiB) and reject >16 MiB single lines.
	fiveMiB := strings.Repeat("b", 5<<20)
	var gotFive int
	if err := ReadSSE(strings.NewReader("data: "+fiveMiB+"\n\n"), func(b []byte) error {
		gotFive = len(b)
		return nil
	}); err != nil || gotFive != len(fiveMiB) {
		t.Fatalf("ReadSSE failed on valid 5 MiB line: got=%d err=%v", gotFive, err)
	}
	if err := ReadSSE(strings.NewReader(oversized+"\n\n"), func([]byte) error { return nil }); err == nil || !strings.Contains(err.Error(), "16 MiB") {
		t.Fatalf("expected 16 MiB bound error on oversized ReadSSE line, got %v", err)
	}
}

func TestResponsesSeqZeroConsecutiveIdenticalDeltasAndStrictDialect(t *testing.T) {
	// Consecutive identical deltas under sequence_number=0 ("0"+"0" in "100", "}"+"}" in tool JSON)
	// must NEVER be dropped as duplicates.
	frames := []string{
		`{"type":"response.created","sequence_number":0,"response":{"id":"resp_dup","status":"in_progress"}}`,
		`{"type":"response.output_item.added","sequence_number":0,"output_index":0,"item":{"type":"message","id":"msg_1","role":"assistant","status":"in_progress","content":[]}}`,
		`{"type":"response.output_text.delta","sequence_number":0,"output_index":0,"content_index":0,"item_id":"msg_1","delta":"1"}`,
		`{"type":"response.output_text.delta","sequence_number":0,"output_index":0,"content_index":0,"item_id":"msg_1","delta":"0"}`,
		`{"type":"response.output_text.delta","sequence_number":0,"output_index":0,"content_index":0,"item_id":"msg_1","delta":"0"}`,
		`{"type":"response.output_item.done","sequence_number":0,"output_index":0,"item":{"type":"message","id":"msg_1","role":"assistant","status":"completed","content":[{"type":"output_text","text":"100"}]}}`,
		`{"type":"response.output_item.added","sequence_number":0,"output_index":1,"item":{"type":"function_call","id":"fc_1","call_id":"call_1","name":"lookup","arguments":""}}`,
		`{"type":"response.function_call_arguments.delta","sequence_number":0,"output_index":1,"item_id":"fc_1","delta":"{\"a\":{\"id\":9007199254740993"}`,
		`{"type":"response.function_call_arguments.delta","sequence_number":0,"output_index":1,"item_id":"fc_1","delta":"}"}`,
		`{"type":"response.function_call_arguments.delta","sequence_number":0,"output_index":1,"item_id":"fc_1","delta":"}"}`,
		`{"type":"response.function_call_arguments.done","sequence_number":0,"output_index":1,"item_id":"fc_1","arguments":"{\"a\":{\"id\":9007199254740993}}"}`,
		`{"type":"response.output_item.done","sequence_number":0,"output_index":1,"item":{"type":"function_call","id":"fc_1","call_id":"call_1","name":"lookup","arguments":"{\"a\":{\"id\":9007199254740993}}"}}`,
		`{"type":"response.completed","sequence_number":0,"response":{"id":"resp_dup","status":"completed","output":[{"type":"message","id":"msg_1","role":"assistant","status":"completed","content":[{"type":"output_text","text":"100"}]},{"type":"function_call","id":"fc_1","call_id":"call_1","name":"lookup","arguments":"{\"a\":{\"id\":9007199254740993}}"}]}}`,
	}
	var streamed strings.Builder
	var finalMsg *Message
	err := ReadResponseStream(strings.NewReader("data: "+strings.Join(frames, "\n\ndata: ")+"\n\n"), func(ev Event) error {
		if ev.Kind == EventDelta {
			streamed.WriteString(ev.Text)
		}
		if ev.Kind == EventResponse && ev.Message != nil {
			finalMsg = ev.Message
		}
		return nil
	})
	if err != nil {
		t.Fatalf("seq=0 identical deltas failed: %v", err)
	}
	if streamed.String() != "100" {
		t.Fatalf("streamed text dropped duplicate '0': got %q want %q", streamed.String(), "100")
	}
	if finalMsg == nil || len(finalMsg.ToolCalls) != 1 || finalMsg.ToolCalls[0].Function.Arguments != `{"a":{"id":9007199254740993}}` {
		t.Fatalf("tool call arguments corrupted: %+v", finalMsg)
	}

	// Counterexample: strict dialect (AllowZeroOrRepeatedSeq=false) must reject repeated seq=0 conflict.
	strictDec := NewResponseDecoder(func(Event) error { return nil })
	strictDec.dialect = DialectCompat{}
	if _, err := strictDec.Feed(frames[0], ""); err != nil {
		t.Fatalf("first seq=0 frame failed under strict dialect: %v", err)
	}
	if _, err := strictDec.Feed(frames[1], ""); err == nil || !strings.Contains(err.Error(), "重复序号内容冲突") {
		t.Fatalf("expected strict dialect to reject conflicting seq=0, got %v", err)
	}
}

func TestResponsesDrainWaitsForLeadingOutputIndexZero(t *testing.T) {
	var deltas []string
	dec := NewResponseDecoder(func(ev Event) error {
		if ev.Kind == EventDelta {
			deltas = append(deltas, ev.Text)
		}
		return nil
	})
	// output_index=1 arrives before output_index=0.
	if _, err := dec.Feed(`{"type":"response.output_item.added","output_index":1,"item":{"type":"message","id":"msg_1","role":"assistant","status":"in_progress","content":[]}}`, ""); err != nil {
		t.Fatal(err)
	}
	if _, err := dec.Feed(`{"type":"response.output_text.delta","output_index":1,"content_index":0,"item_id":"msg_1","delta":"second"}`, ""); err != nil {
		t.Fatal(err)
	}
	if len(deltas) != 0 {
		t.Fatalf("output_index=1 leaked before output_index=0 arrived: %v", deltas)
	}
	if _, err := dec.Feed(`{"type":"response.output_item.added","output_index":0,"item":{"type":"message","id":"msg_0","role":"assistant","status":"in_progress","content":[]}}`, ""); err != nil {
		t.Fatal(err)
	}
	if _, err := dec.Feed(`{"type":"response.output_text.delta","output_index":0,"content_index":0,"item_id":"msg_0","delta":"first"}`, ""); err != nil {
		t.Fatal(err)
	}
	if _, err := dec.Feed(`{"type":"response.output_item.done","output_index":0,"item":{"type":"message","id":"msg_0","role":"assistant","status":"completed","content":[{"type":"output_text","text":"first"}]}}`, ""); err != nil {
		t.Fatal(err)
	}
	if strings.Join(deltas, "|") != "first|second" {
		t.Fatalf("expected ordered emission first|second, got %v", deltas)
	}
}

func TestNativeStreamingAndNonStreaming64BitPrecisionParityAndCancelStop(t *testing.T) {
	const bigID = "9007199254740993"
	// Anthropic: non-streaming ParseAnthropic == streaming ReadAnthropic (including nil send!).
	anthroNonStream := `{"id":"msg_p64","content":[{"type":"tool_use","id":"toolu_1","name":"lookup","input":{"id":9007199254740993}}],"stop_reason":"tool_use","usage":{"input_tokens":10,"output_tokens":5}}`
	anthroStream := strings.Join([]string{
		`data: {"type":"message_start","message":{"id":"msg_p64","usage":{"input_tokens":10,"output_tokens":1}}}`,
		`data: {"type":"content_block_start","index":0,"content_block":{"type":"tool_use","id":"toolu_1","name":"lookup","input":{}}}`,
		`data: {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":"{\"id\":9007199254740993}"}}`,
		`data: {"type":"content_block_stop","index":0}`,
		`data: {"type":"message_delta","delta":{"stop_reason":"tool_use"},"usage":{"output_tokens":5}}`,
		`data: {"type":"message_stop"}`,
	}, "\n\n") + "\n\n"
	mA1, _, err := ParseAnthropic([]byte(anthroNonStream), nil)
	if err != nil {
		t.Fatalf("ParseAnthropic failed: %v", err)
	}
	mA2, _, err := ReadAnthropic(strings.NewReader(anthroStream), nil)
	if err != nil {
		t.Fatalf("ReadAnthropic(nil send) failed: %v", err)
	}
	if len(mA1.ToolCalls) != 1 || len(mA2.ToolCalls) != 1 || mA1.ToolCalls[0].Function.Arguments != mA2.ToolCalls[0].Function.Arguments || !strings.Contains(mA1.ToolCalls[0].Function.Arguments, bigID) {
		t.Fatalf("Anthropic >2^53 parity mismatch: non-stream=%+v stream=%+v", mA1.ToolCalls, mA2.ToolCalls)
	}

	// Google: non-streaming ParseGoogle == streaming ReadGoogle.
	googleJSON := `{"responseId":"g_p64","candidates":[{"content":{"parts":[{"functionCall":{"id":"gc_1","name":"lookup","args":{"id":9007199254740993}}}]},"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":10,"candidatesTokenCount":5}}`
	mG1, _, err := ParseGoogle([]byte(googleJSON), nil)
	if err != nil {
		t.Fatalf("ParseGoogle failed: %v", err)
	}
	mG2, _, err := ReadGoogle(strings.NewReader("data: "+googleJSON+"\n\n"), nil)
	if err != nil {
		t.Fatalf("ReadGoogle failed: %v", err)
	}
	if len(mG1.ToolCalls) != 1 || len(mG2.ToolCalls) != 1 || mG1.ToolCalls[0].Function.Arguments != mG2.ToolCalls[0].Function.Arguments || !strings.Contains(mG1.ToolCalls[0].Function.Arguments, bigID) {
		t.Fatalf("Google >2^53 parity mismatch: non-stream=%+v stream=%+v", mG1.ToolCalls, mG2.ToolCalls)
	}

	// Cancel stops delivery immediately across Responses (including item_id warn), Anthropic, and Google.
	respFrames := []string{
		`{"type":"response.output_item.added","output_index":0,"item":{"type":"message","id":"msg_old","role":"assistant","status":"in_progress","content":[]}}`,
		`{"type":"response.output_text.delta","output_index":0,"content_index":0,"item_id":"msg_new","delta":"hello"}`,
		`{"type":"response.output_text.delta","output_index":0,"content_index":0,"item_id":"msg_new","delta":"world"}`,
		`{"type":"response.completed","response":{"id":"resp_c","status":"completed","output":[{"type":"message","id":"msg_new","role":"assistant","status":"completed","content":[{"type":"output_text","text":"helloworld"}]}]}}`,
	}
	respDelivered := 0
	err = ReadResponseStream(strings.NewReader("data: "+strings.Join(respFrames, "\n\ndata: ")+"\n\n"), func(Event) error {
		respDelivered++
		return context.Canceled
	})
	if !errors.Is(err, context.Canceled) || respDelivered != 1 {
		t.Fatalf("Responses did not stop immediately on cancel: delivered=%d err=%v", respDelivered, err)
	}

	anthroDelivered := 0
	_, _, err = ReadAnthropic(strings.NewReader(anthroStream), func(Event) error {
		anthroDelivered++
		return context.Canceled
	})
	if !errors.Is(err, context.Canceled) || anthroDelivered != 1 {
		t.Fatalf("ReadAnthropic did not stop immediately on cancel: delivered=%d err=%v", anthroDelivered, err)
	}

	googleMulti := "data: " + `{"responseId":"g_c","candidates":[{"content":{"parts":[{"text":"part1"}]}}]}` + "\n\ndata: " + `{"responseId":"g_c","candidates":[{"content":{"parts":[{"text":"part2"}]},"finishReason":"STOP"}]}` + "\n\n"
	googleDelivered := 0
	_, _, err = ReadGoogle(strings.NewReader(googleMulti), func(Event) error {
		googleDelivered++
		return context.Canceled
	})
	if !errors.Is(err, context.Canceled) || googleDelivered != 1 {
		t.Fatalf("ReadGoogle did not stop immediately on cancel: delivered=%d err=%v", googleDelivered, err)
	}
}

func TestResponsesSettleTextRepeatedCorrectionNeverPanics(t *testing.T) {
	cases := []struct {
		name   string
		frames []string
		want   string
	}{
		{
			name: "cross_slot_reasoning_to_message_blocks_drain",
			frames: []string{
				`{"type":"response.created","response":{"id":"resp_corr_1","status":"in_progress"}}`,
				`{"type":"response.output_item.added","output_index":0,"item":{"type":"reasoning","id":"rs_0","status":"in_progress","content":[],"summary":[]}}`,
				`{"type":"response.output_item.added","output_index":1,"item":{"type":"message","id":"msg_1","role":"assistant","status":"in_progress","content":[]}}`,
				`{"type":"response.output_text.delta","output_index":1,"content_index":0,"item_id":"msg_1","delta":"hello world"}`,
				// Slot 0 transitions to message and stays open, holding drain before slot 1.
				`{"type":"response.output_text.delta","output_index":0,"content_index":0,"item_id":"rs_0","delta":"a"}`,
				// Slot 1 shrinks to 2 bytes (< p.sent=11), then expands to 12 bytes (>= p.sent=11) before drain reaches it.
				`{"type":"response.output_text.done","output_index":1,"content_index":0,"item_id":"msg_1","text":"hi"}`,
				`{"type":"response.output_item.done","output_index":1,"item":{"type":"message","id":"msg_1","role":"assistant","status":"completed","content":[{"type":"output_text","text":"hello world!"}]}}`,
				`{"type":"response.output_item.done","output_index":0,"item":{"type":"message","id":"rs_0","role":"assistant","status":"completed","content":[{"type":"output_text","text":"a"}]}}`,
				`{"type":"response.completed","response":{"id":"resp_corr_1","status":"completed","output":[{"type":"message","id":"rs_0","role":"assistant","status":"completed","content":[{"type":"output_text","text":"a"}]},{"type":"message","id":"msg_1","role":"assistant","status":"completed","content":[{"type":"output_text","text":"hello world!"}]}]}}`,
			},
			want: "ahello world!",
		},
		{
			name: "same_slot_reasoning_part_to_output_text_blocks_drain",
			frames: []string{
				`{"type":"response.created","response":{"id":"resp_corr_2","status":"in_progress"}}`,
				`{"type":"response.output_item.added","output_index":0,"item":{"type":"message","id":"msg_0","role":"assistant","status":"in_progress","content":[]}}`,
				`{"type":"response.reasoning_text.delta","output_index":0,"content_index":0,"item_id":"msg_0","delta":"think"}`,
				`{"type":"response.output_text.delta","output_index":0,"content_index":1,"item_id":"msg_0","delta":"hello world"}`,
				`{"type":"response.output_text.delta","output_index":0,"content_index":0,"item_id":"msg_0","delta":"a"}`,
				`{"type":"response.output_text.done","output_index":0,"content_index":1,"item_id":"msg_0","text":"hi"}`,
				`{"type":"response.output_item.done","output_index":0,"item":{"type":"message","id":"msg_0","role":"assistant","status":"completed","content":[{"type":"output_text","text":"a"},{"type":"output_text","text":"hello world!"}]}}`,
				`{"type":"response.completed","response":{"id":"resp_corr_2","status":"completed","output":[{"type":"message","id":"msg_0","role":"assistant","status":"completed","content":[{"type":"output_text","text":"a"},{"type":"output_text","text":"hello world!"}]}]}}`,
			},
			want: "ahello world!",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			stream := "data: " + strings.Join(tc.frames, "\n\ndata: ") + "\n\n"
			var corrections []string
			var final *Message
			err := ReadResponseStream(strings.NewReader(stream), func(ev Event) error {
				if ev.Kind == EventTextCorrection {
					corrections = append(corrections, ev.Text)
				}
				if ev.Kind == EventResponse {
					final = ev.Message
				}
				return nil
			})
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if final == nil || final.Content != tc.want {
				t.Fatalf("unexpected final message: %+v, want %q", final, tc.want)
			}
			if len(corrections) == 0 || !strings.Contains(strings.Join(corrections, ""), "hello world!") {
				t.Fatalf("expected EventTextCorrection containing corrected text, got %v", corrections)
			}
		})
	}
}
