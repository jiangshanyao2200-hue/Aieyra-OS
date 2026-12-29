package codec

import (
	"encoding/json"
	"errors"
	"io"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/api/transport"
)

func TestChatToolDefinitionOmitsStrictFalseAndDefaultsParameters(t *testing.T) {
	defFalse := ChatToolDefinition{
		Type:     "function",
		Function: ToolDefinition{Name: "ping", Description: "ping host"},
	}
	bFalse, err := json.Marshal(defFalse)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(bFalse), `"strict"`) {
		t.Fatalf("strict:false must be omitted: %s", string(bFalse))
	}
	if !strings.Contains(string(bFalse), `"parameters":{"properties":{},"type":"object"}`) {
		t.Fatalf("nil parameters must default to object schema: %s", string(bFalse))
	}

	defTrue := ChatToolDefinition{
		Type:     "function",
		Function: ToolDefinition{Name: "strict_fn", Strict: true, Parameters: map[string]any{"type": "object", "properties": map[string]any{}}},
	}
	bTrue, err := json.Marshal(defTrue)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(bTrue), `"strict":true`) {
		t.Fatalf("strict:true must be emitted: %s", string(bTrue))
	}
}

func TestReadChatToolsRetainsMessageExtraContent(t *testing.T) {
	sse := strings.Join([]string{
		`data: {"id":"cmpl_1","choices":[{"index":0,"delta":{"content":"Done.","extra_content":{"google":{"thought_signature":"sig-msg-xyz"}}},"finish_reason":"stop"}]}`,
		`data: [DONE]`,
		"",
	}, "\n\n")
	var resp *Message
	err := ReadChatTools(strings.NewReader(sse), func(e Event) error {
		if e.Kind == EventResponse {
			resp = e.Message
		}
		return nil
	})
	if err != nil || resp == nil {
		t.Fatalf("ReadChatTools failed: resp=%+v err=%v", resp, err)
	}
	if !strings.Contains(string(resp.ExtraContent), "sig-msg-xyz") {
		t.Fatalf("message-level extra_content lost: %s", string(resp.ExtraContent))
	}
}

func TestReadGoogleCoalescesTextPreservesSignaturesAndEmitsReasoningDone(t *testing.T) {
	sse := strings.Join([]string{
		`data: {"responseId":"g_1","candidates":[{"content":{"parts":[{"text":"Step 1. ","thought":true}]}}]}`,
		`data: {"responseId":"g_1","candidates":[{"content":{"parts":[{"text":"Step 2.","thought":true}]}}]}`,
		`data: {"responseId":"g_1","candidates":[{"content":{"parts":[{"functionCall":{"name":"read_file","args":{"path":"a.go"}},"thoughtSignature":"sig-first-call"}]}}]}`,
		`data: {"responseId":"g_1","candidates":[{"content":{"parts":[{"functionCall":{"name":"read_file","args":{"path":"b.go"}}}]},"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":2000,"candidatesTokenCount":40,"cachedContentTokenCount":1500,"thoughtsTokenCount":12}}`,
		"",
	}, "\n\n")

	var events []EventKind
	msg, usage, err := ReadGoogle(strings.NewReader(sse), func(e Event) error {
		events = append(events, e.Kind)
		return nil
	})
	if err != nil {
		t.Fatalf("ReadGoogle failed: %v", err)
	}
	if msg.ReasoningContent != "Step 1. Step 2." {
		t.Fatalf("unexpected reasoning content: %q", msg.ReasoningContent)
	}
	if len(msg.ToolCalls) != 2 {
		t.Fatalf("expected 2 parallel tool calls, got %d", len(msg.ToolCalls))
	}
	if msg.FinishReason != "tool_calls" {
		t.Fatalf("expected finishReason tool_calls, got %q", msg.FinishReason)
	}
	// NativeContent should coalesce the 2 plain thought chunks into 1 part while keeping both functionCalls intact (with thoughtSignature on first only).
	var parts []map[string]any
	if err := json.Unmarshal(msg.NativeContent, &parts); err != nil {
		t.Fatalf("invalid NativeContent: %v", err)
	}
	if len(parts) != 3 {
		t.Fatalf("expected 3 coalesced parts (1 thought + 2 functionCall), got %d: %s", len(parts), string(msg.NativeContent))
	}
	if parts[0]["text"] != "Step 1. Step 2." || parts[0]["thought"] != true {
		t.Fatalf("thought chunks not coalesced cleanly: %#v", parts[0])
	}
	if parts[1]["thoughtSignature"] != "sig-first-call" {
		t.Fatalf("first functionCall lost thoughtSignature: %#v", parts[1])
	}
	if _, hasSig := parts[2]["thoughtSignature"]; hasSig {
		t.Fatalf("second parallel functionCall must not invent thoughtSignature: %#v", parts[2])
	}

	reasoningDoneCount := 0
	for _, k := range events {
		if k == EventReasoningDone {
			reasoningDoneCount++
		}
	}
	if reasoningDoneCount != 1 {
		t.Fatalf("expected exactly 1 EventReasoningDone, got %d (events=%v)", reasoningDoneCount, events)
	}

	// Verify GoogleUsage cache accounting populates PromptTokensDetails and CacheMissKnown.
	if usage == nil || !usage.CacheHitKnown || !usage.CacheMissKnown {
		t.Fatalf("expected known cache hit and miss on GoogleUsage: %+v", usage)
	}
	if usage.PromptTokensDetails == nil || usage.PromptTokensDetails.CachedTokens != 1500 {
		t.Fatalf("expected PromptTokensDetails.CachedTokens=1500, got %+v", usage.PromptTokensDetails)
	}
	if usage.PromptCacheHitTokens != 1500 || usage.PromptCacheMissTokens != 500 {
		t.Fatalf("expected hit=1500 miss=500, got hit=%d miss=%d", usage.PromptCacheHitTokens, usage.PromptCacheMissTokens)
	}
}

func TestGoogleNativeFinishReasonsAndInlineErrors(t *testing.T) {
	// 1) MAX_TOKENS truncating a functionCall moves it to IncompleteTools, never executable ToolCalls.
	maxTokensPayload := `{"responseId":"g_trunc","candidates":[{"content":{"parts":[{"functionCall":{"name":"write_file","args":{"path":"a.go"}}}]},"finishReason":"MAX_TOKENS"}]}`
	msg, _, err := ParseGoogle([]byte(maxTokensPayload), nil)
	if err != nil {
		t.Fatalf("ParseGoogle MAX_TOKENS failed: %v", err)
	}
	if msg.FinishReason != "length" || len(msg.ToolCalls) != 0 || len(msg.IncompleteTools) != 1 || msg.IncompleteTools[0].Function.Name != "write_file" {
		t.Fatalf("MAX_TOKENS functionCall must route to IncompleteTools: %+v", msg)
	}

	// 2) MALFORMED_FUNCTION_CALL returns retryable io.ErrUnexpectedEOF.
	malformedPayload := `{"responseId":"g_bad","candidates":[{"content":{"parts":[]},"finishReason":"MALFORMED_FUNCTION_CALL"}]}`
	_, _, err = ParseGoogle([]byte(malformedPayload), nil)
	if !errors.Is(err, io.ErrUnexpectedEOF) {
		t.Fatalf("expected io.ErrUnexpectedEOF for MALFORMED_FUNCTION_CALL, got %v", err)
	}

	// 3) SAFETY maps to content_filter and clears ToolCalls.
	safetyPayload := `{"responseId":"g_safe","candidates":[{"content":{"parts":[{"text":"blocked"},{"functionCall":{"name":"run","args":{}}}]},"finishReason":"SAFETY"}]}`
	msgSafe, _, err := ParseGoogle([]byte(safetyPayload), nil)
	if err != nil {
		t.Fatalf("ParseGoogle SAFETY failed: %v", err)
	}
	if msgSafe.FinishReason != "content_filter" || len(msgSafe.ToolCalls) != 0 {
		t.Fatalf("SAFETY must map to content_filter with no executable tools: %+v", msgSafe)
	}

	// 4) Inline SSE 429 RESOURCE_EXHAUSTED and 503 UNAVAILABLE errors are classified as retryable transient errors.
	for _, tc := range []struct {
		name    string
		payload string
	}{
		{"429", `{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"Resource exhausted"}}`},
		{"503", `{"error":{"code":503,"status":"UNAVAILABLE","message":"Model overloaded"}}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			_, _, err := ReadGoogle(strings.NewReader("data: "+tc.payload+"\n\n"), nil)
			if err == nil {
				t.Fatalf("expected error for %s", tc.name)
			}
			if reason := transport.TransientRequestError(err); reason == "" {
				t.Fatalf("expected retryable transient error for %s, got %v", tc.name, err)
			}
		})
	}

	// 5) Trailing empty STOP frame with usage must NOT overwrite prior MAX_TOKENS or SAFETY terminal.
	for _, tc := range []struct {
		name       string
		first      string
		wantFinish string
		wantIncomp int
	}{
		{"max_tokens_preserved", "MAX_TOKENS", "length", 1},
		{"safety_preserved", "SAFETY", "content_filter", 0},
	} {
		t.Run(tc.name, func(t *testing.T) {
			stream := "data: " + `{"responseId":"g_sticky","candidates":[{"content":{"parts":[{"functionCall":{"name":"write_file","args":{"path":"a.go"}}}]},"finishReason":"` + tc.first + `"}]}` + "\n\n" +
				"data: " + `{"responseId":"g_sticky","candidates":[{"content":{"parts":[{"text":""}]},"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":20,"candidatesTokenCount":9}}` + "\n\n"
			msg, usage, err := ReadGoogle(strings.NewReader(stream), nil)
			if err != nil {
				t.Fatalf("ReadGoogle %s failed: %v", tc.name, err)
			}
			if msg.FinishReason != tc.wantFinish || len(msg.ToolCalls) != 0 || len(msg.IncompleteTools) != tc.wantIncomp {
				t.Fatalf("%s: trailing STOP overwrote terminal: msg=%+v", tc.name, msg)
			}
			if usage == nil || usage.PromptTokens != 20 || usage.CompletionTokens != 9 {
				t.Fatalf("%s: trailing usage was lost: %+v", tc.name, usage)
			}
		})
	}
}
