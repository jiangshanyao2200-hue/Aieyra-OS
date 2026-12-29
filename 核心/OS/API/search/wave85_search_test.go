package search

import (
	"context"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestWave85SearchKindAndClientRejectControlCharsAndMalformedOrigins(t *testing.T) {
	for _, cfg := range []Config{
		{BaseURL: "https://api.openai.com/v1", Protocol: protocol.ProtocolResponses, APIKey: "sk-bad\r\nX-Injected: 1"},
		{BaseURL: "https://api.openai.com/v1", Protocol: protocol.ProtocolResponses, APIKey: "sk-bad\x00key"},
		{BaseURL: "https://api.openai.com/v1\x00", Protocol: protocol.ProtocolResponses, APIKey: "sk-ok"},
		{BaseURL: "https://api.openai.com/v1\\evil", Protocol: protocol.ProtocolResponses, APIKey: "sk-ok"},
		{BaseURL: "https://api.openai.com/v1?", Protocol: protocol.ProtocolResponses, APIKey: "sk-ok"},
		{BaseURL: "https://api.openai.com/v1#frag", Protocol: protocol.ProtocolResponses, APIKey: "sk-ok"},
	} {
		if got := Kind(cfg); got != "" {
			t.Fatalf("expected Kind empty for malformed config %+v, got %q", cfg, got)
		}
	}

	// Direct Client.Search must fail fast BEFORE making any network call when Key has control chars.
	calledFallback := false
	c := New(Config{})
	c.Kind = "openai"
	c.Endpoint = "https://127.0.0.1:1/never-reached"
	c.Key = "sk-bad\x00key"
	c.Fallback = func(context.Context, string) (WebSearchResult, error) {
		calledFallback = true
		return WebSearchResult{}, nil
	}
	if _, err := c.Search(context.Background(), "hello"); err == nil {
		t.Fatal("expected Search error for control-char API key")
	}
	if calledFallback {
		t.Fatal("control-char API key must not trigger fallback search")
	}

	// Positive counterexample: clean config recognizes OpenAI
	if got := Kind(Config{BaseURL: "https://api.openai.com/v1", Protocol: protocol.ProtocolResponses, APIKey: "sk-clean"}); got != "openai" {
		t.Fatalf("expected openai, got %q", got)
	}
}
