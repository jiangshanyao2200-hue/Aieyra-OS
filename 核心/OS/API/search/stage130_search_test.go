package search

import (
	"context"
	"testing"
)

func TestStage130SearchSharedTransportAndDeepSeekKeyValidation(t *testing.T) {
	c1 := New(Config{BaseURL: DefaultBaseURL, APIKey: "k1", Model: ModelFlash, Native: true})
	c2 := New(Config{BaseURL: DefaultBaseURL, APIKey: "k2", Model: ModelFlash, Native: true})
	if c1.Client.Transport != c2.Client.Transport || c1.Client.Transport != defaultSearchTransport {
		t.Fatal("expected search.New to share defaultSearchTransport across calls")
	}

	bad := c1
	bad.Key = "bad\r\nkey"
	if _, err := bad.DeepSeekWeb(context.Background(), "search", "test"); err == nil {
		t.Fatal("expected DeepSeekWeb to reject control characters in API key")
	}
}

func TestStage130ParseOpenAIAndAnthropicUsageClampingAndCacheMiss(t *testing.T) {
	var openRes WebSearchResult
	openPayload := []byte(`{
		"status":"completed",
		"usage":{"input_tokens":100,"output_tokens":-50,"total_tokens":-10,"input_tokens_details":{"cached_tokens":40}},
		"output":[{"type":"web_search_call","status":"completed","action":{"sources":[{"title":"A","url":"https://example.com"}]}}]
	}`)
	if err := ParseOpenAI(openPayload, &openRes); err != nil {
		t.Fatalf("ParseOpenAI: %v", err)
	}
	if openRes.Usage == nil {
		t.Fatal("expected non-nil usage")
	}
	if openRes.Usage.PromptTokens != 100 || openRes.Usage.CompletionTokens != 0 || openRes.Usage.TotalTokens != 100 {
		t.Fatalf("unexpected clamped OpenAI usage: %+v", openRes.Usage)
	}
	if !openRes.Usage.CacheHitKnown || openRes.Usage.PromptCacheHitTokens != 40 || !openRes.Usage.CacheMissKnown || openRes.Usage.PromptCacheMissTokens != 60 {
		t.Fatalf("unexpected OpenAI cache accounting: %+v", openRes.Usage)
	}

	var openBadCache WebSearchResult
	openPayloadBadCache := []byte(`{
		"status":"completed",
		"usage":{"input_tokens":10,"output_tokens":5,"input_tokens_details":{"cached_tokens":99}},
		"output":[{"type":"web_search_call","status":"completed","action":{"sources":[{"title":"A","url":"https://example.com"}]}}]
	}`)
	if err := ParseOpenAI(openPayloadBadCache, &openBadCache); err != nil {
		t.Fatalf("ParseOpenAI bad cache: %v", err)
	}
	if openBadCache.Usage.CacheHitKnown || openBadCache.Usage.CacheMissKnown {
		t.Fatalf("expected out-of-range cached_tokens to remain unknown: %+v", openBadCache.Usage)
	}

	var anthRes WebSearchResult
	anthPayload := []byte(`{
		"stop_reason":"end_turn",
		"usage":{
			"input_tokens":80,
			"output_tokens":-20,
			"cache_creation_input_tokens":-5,
			"cache_read_input_tokens":30,
			"server_tool_use":{"web_search_requests":-1}
		},
		"content":[
			{"type":"server_tool_use","id":"srv_1","input":{"query":"go"}},
			{"type":"web_search_tool_result","tool_use_id":"srv_1","content":[{"type":"web_search_result","title":"Go","url":"https://go.dev"}]},
			{"type":"text","text":"answer"}
		]
	}`)
	if err := ParseAnthropic(anthPayload, &anthRes); err != nil {
		t.Fatalf("ParseAnthropic: %v", err)
	}
	if anthRes.Usage == nil {
		t.Fatal("expected non-nil Anthropic usage")
	}
	if anthRes.Usage.PromptTokens != 110 || anthRes.Usage.CompletionTokens != 0 || anthRes.Usage.TotalTokens != 110 {
		t.Fatalf("unexpected clamped Anthropic usage: %+v", anthRes.Usage)
	}
	if !anthRes.Usage.CacheHitKnown || anthRes.Usage.PromptCacheHitTokens != 30 || !anthRes.Usage.CacheMissKnown || anthRes.Usage.PromptCacheMissTokens != 80 {
		t.Fatalf("unexpected Anthropic cache accounting: %+v", anthRes.Usage)
	}
	if anthRes.Usage.ServerTools != nil {
		t.Fatalf("expected negative server_tool_use to be dropped, got %+v", anthRes.Usage.ServerTools)
	}
}
