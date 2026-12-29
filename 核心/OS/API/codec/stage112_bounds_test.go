package codec

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestStage112ChatCodecBoundsToolNameExtraContentAndDetails(t *testing.T) {
	// 1) Oversized streamed tool name (>256 bytes) rejected
	longName := strings.Repeat("a", 300)
	sseName := "data: {\"id\":\"c1\",\"choices\":[{\"index\":0,\"delta\":{\"tool_calls\":[{\"index\":0,\"id\":\"call_1\",\"function\":{\"name\":\"" + longName + "\",\"arguments\":\"{}\"}}]}}]}\n\ndata: [DONE]\n\n"
	if err := ReadChatTools(strings.NewReader(sseName), func(Event) error { return nil }); err == nil || !strings.Contains(err.Error(), "工具名称过长") {
		t.Fatalf("expected oversized tool name rejection, got err=%v", err)
	}

	// 2) Oversized ExtraContent (>256 KiB) rejected
	bigExtra := "\"" + strings.Repeat("x", (256<<10)+64) + "\""
	sseExtra := "data: {\"id\":\"c2\",\"choices\":[{\"index\":0,\"delta\":{\"extra_content\":" + bigExtra + "}}]}\n\ndata: [DONE]\n\n"
	if err := ReadChatTools(strings.NewReader(sseExtra), func(Event) error { return nil }); err == nil || !strings.Contains(err.Error(), "扩展内容过大") {
		t.Fatalf("expected oversized extra_content rejection, got err=%v", err)
	}

	// 3) Too many keys (>64) in reasoning_details object rejected
	var sb strings.Builder
	sb.WriteString(`data: {"id":"c3","choices":[{"index":0,"delta":{"reasoning_details":[{"index":0`)
	for i := 0; i < 70; i++ {
		sb.WriteString(`,"k`)
		sb.WriteString(strings.Repeat("a", i%3+1))
		sb.WriteByte(byte('0' + i/10))
		sb.WriteByte(byte('0' + i%10))
		sb.WriteString(`":1`)
	}
	sb.WriteString("}]}}]}\n\ndata: [DONE]\n\n")
	if err := ReadChatTools(strings.NewReader(sb.String()), func(Event) error { return nil }); err == nil || !strings.Contains(err.Error(), "推理块字段过多") {
		t.Fatalf("expected oversized reasoning_details key count rejection, got err=%v", err)
	}
}

func TestStage112GoogleUsageClampsNegativeTokensAndResponsesCapsDoneArgs(t *testing.T) {
	u := GoogleUsage(map[string]any{
		"promptTokenCount":     json.Number("-500"),
		"candidatesTokenCount": json.Number("-200"),
		"thoughtsTokenCount":   json.Number("10"),
	})
	if u.PromptTokens != 0 || u.CompletionTokens != 10 || u.TotalTokens != 10 {
		t.Fatalf("GoogleUsage accepted negative tokens: %+v", u)
	}

	// Oversized function_call arguments in response.function_call_arguments.done must be rejected (>256 KiB)
	dec := NewResponseDecoder(nil)
	bigArgs := `{"x":"` + strings.Repeat("a", (256<<10)+16) + `"}`
	payload, _ := json.Marshal(map[string]any{
		"type":         "response.function_call_arguments.done",
		"output_index": 0,
		"item_id":      "fc_1",
		"arguments":    bigArgs,
	})
	if _, err := dec.Feed(string(payload), "response.function_call_arguments.done"); err == nil || !strings.Contains(err.Error(), "256 KiB") {
		t.Fatalf("expected oversized done arguments rejection, got err=%v", err)
	}
}
