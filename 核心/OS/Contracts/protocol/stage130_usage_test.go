package protocol

import (
	"encoding/json"
	"testing"
)

func TestStage130UsageUnmarshalClampsNegativeTokens(t *testing.T) {
	raw := []byte(`{
		"prompt_tokens":-500,
		"completion_tokens":-100,
		"total_tokens":-600,
		"prompt_cache_hit_tokens":-10,
		"prompt_cache_miss_tokens":-20,
		"safety_tokens":-5,
		"prompt_tokens_details":{"cached_tokens":-3},
		"completion_tokens_details":{"reasoning_tokens":-7},
		"server_tool_use":{"tool_search":-1}
	}`)
	var u Usage
	if err := json.Unmarshal(raw, &u); err != nil {
		t.Fatalf("Unmarshal: %v", err)
	}
	if u.PromptTokens != 0 || u.CompletionTokens != 0 || u.TotalTokens != 0 {
		t.Fatalf("expected non-negative token counts, got %+v", u)
	}
	if u.CacheHitKnown || u.CacheMissKnown || u.Safety != nil || u.ServerTools != nil || u.PromptTokensDetails != nil || u.CompletionTokensDetails != nil {
		t.Fatalf("expected negative optional usage fields to be rejected, got %+v", u)
	}

	valid := []byte(`{
		"prompt_tokens":120,
		"completion_tokens":40,
		"total_tokens":160,
		"prompt_cache_hit_tokens":60,
		"prompt_cache_miss_tokens":60,
		"safety_tokens":4,
		"prompt_tokens_details":{"cached_tokens":60},
		"completion_tokens_details":{"reasoning_tokens":12},
		"server_tool_use":{"tool_search":1}
	}`)
	var ok Usage
	if err := json.Unmarshal(valid, &ok); err != nil {
		t.Fatalf("Unmarshal valid: %v", err)
	}
	if ok.PromptTokens != 120 || ok.CompletionTokens != 40 || !ok.CacheHitKnown || ok.PromptCacheHitTokens != 60 || !ok.CacheMissKnown || ok.Safety == nil || *ok.Safety != 4 || ok.ServerTools == nil || ok.ServerTools.Search != 1 {
		t.Fatalf("valid usage was altered unexpectedly: %+v", ok)
	}
}
