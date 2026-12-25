package request_test

import (
	"encoding/json"
	"testing"

	"github.com/aieyra/aieyra-os/api/request"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func assertNoInvalidAnthropicCacheControl(t *testing.T, body map[string]any) int {
	t.Helper()
	count := 0
	if rawSys, ok := body["system"].([]any); ok {
		for _, item := range rawSys {
			blk, ok := item.(map[string]any)
			if !ok {
				continue
			}
			if _, has := blk["cache_control"]; has {
				if blk["type"] == "text" {
					txt, _ := blk["text"].(string)
					if txt == "" {
						t.Fatalf("invalid cache_control on empty system text block: %#v", blk)
					}
				}
				count++
			}
		}
	}
	turns, _ := body["messages"].([]any)
	for ti, rawTurn := range turns {
		turn, _ := rawTurn.(map[string]any)
		blocks, _ := turn["content"].([]any)
		for bi, rawBlk := range blocks {
			blk, ok := rawBlk.(map[string]any)
			if !ok {
				continue
			}
			if _, has := blk["cache_control"]; !has {
				continue
			}
			kind, _ := blk["type"].(string)
			if kind == "thinking" || kind == "redacted_thinking" {
				t.Fatalf("turn[%d].content[%d] has invalid cache_control on %q block: %#v", ti, bi, kind, blk)
			}
			if kind == "text" {
				txt, _ := blk["text"].(string)
				if txt == "" {
					t.Fatalf("turn[%d].content[%d] has invalid cache_control on empty text block: %#v", ti, bi, blk)
				}
			}
			count++
		}
	}
	return count
}

func TestNativeAnthropicSkipsNonCacheableBlocksForRollingBreakpoint(t *testing.T) {
	p := request.Profile{Model: "claude-sonnet-5", Protocol: request.ProtocolMessages, Provider: "anthropic", OutputLimit: 4096}

	// Case 1: thinking-only assistant turn at anchorIdx falls back to earlier cacheable user block.
	thinkingNative, _ := json.Marshal([]map[string]any{
		{"type": "thinking", "thinking": "internal thoughts", "signature": "sig-1"},
	})
	body1 := request.BuildNative(p, []protocol.Message{
		{Role: "user", Content: "first question"},
		{Role: "assistant", Provider: "anthropic", NativeContent: thinkingNative},
		{Role: "user", Content: "follow up"},
	}, true, nil)
	if n := assertNoInvalidAnthropicCacheControl(t, body1); n != 1 {
		t.Fatalf("expected 1 valid fallback cache_control on earlier user block, got %d", n)
	}
	turns1 := body1["messages"].([]any)
	user0Blk := turns1[0].(map[string]any)["content"].([]any)[0].(map[string]any)
	if user0Blk["cache_control"] == nil {
		t.Fatalf("expected fallback cache_control on turn[0] user text block, got %#v", turns1)
	}

	// Case 2: assistant turn ending in redacted_thinking places breakpoint on preceding text block in same turn.
	redactedNative, _ := json.Marshal([]map[string]any{
		{"type": "text", "text": "visible reply"},
		{"type": "redacted_thinking", "data": "opaque-bytes"},
	})
	body2 := request.BuildNative(p, []protocol.Message{
		{Role: "user", Content: "first"},
		{Role: "assistant", Provider: "anthropic", NativeContent: redactedNative},
		{Role: "user", Content: "second"},
	}, true, nil)
	if n := assertNoInvalidAnthropicCacheControl(t, body2); n != 1 {
		t.Fatalf("expected 1 valid cache_control, got %d", n)
	}
	turns2 := body2["messages"].([]any)
	asstBlk0 := turns2[1].(map[string]any)["content"].([]any)[0].(map[string]any)
	if asstBlk0["cache_control"] == nil {
		t.Fatalf("expected cache_control on assistant text block ahead of redacted_thinking, got %#v", turns2[1])
	}

	// Case 3: trailing empty text block in NativeContent is skipped in favor of earlier non-empty text block.
	emptyTailNative, _ := json.Marshal([]map[string]any{
		{"type": "text", "text": "non-empty"},
		{"type": "text", "text": ""},
	})
	body3 := request.BuildNative(p, []protocol.Message{
		{Role: "user", Content: "first"},
		{Role: "assistant", Provider: "anthropic", NativeContent: emptyTailNative},
		{Role: "user", Content: "second"},
	}, true, nil)
	if n := assertNoInvalidAnthropicCacheControl(t, body3); n != 1 {
		t.Fatalf("expected 1 valid cache_control, got %d", n)
	}
	turns3 := body3["messages"].([]any)
	asst3Blk0 := turns3[1].(map[string]any)["content"].([]any)[0].(map[string]any)
	if asst3Blk0["cache_control"] == nil {
		t.Fatalf("expected cache_control on non-empty text block, got %#v", turns3[1])
	}

	// Case 4: empty system message does not emit an empty cached system block.
	body4 := request.BuildNative(p, []protocol.Message{
		{Role: "system", Content: ""},
		{Role: "user", Content: "hello"},
	}, true, nil)
	assertNoInvalidAnthropicCacheControl(t, body4)
	if _, hasSys := body4["system"]; hasSys {
		t.Fatalf("expected empty system prompt to be omitted, got %#v", body4["system"])
	}
}
