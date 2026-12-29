package search

import (
	"context"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestGeminiSearchRejectsTraversalModelIdentifier(t *testing.T) {
	for _, bad := range []string{"../admin", "..", ".", "gemini?key=x", "gemini#frag", "bad\rmodel"} {
		c := New(Config{
			BaseURL:  "https://generativelanguage.googleapis.com/v1beta",
			APIKey:   "test-key",
			Model:    bad,
			Protocol: protocol.ProtocolGoogle,
		})
		if c.Endpoint != "" {
			t.Fatalf("expected empty endpoint for bad gemini model %q, got %q", bad, c.Endpoint)
		}
		if _, err := c.Search(context.Background(), "hello"); err == nil {
			t.Fatalf("expected Search error for bad gemini model %q", bad)
		}
	}
	good := New(Config{
		BaseURL:  "https://generativelanguage.googleapis.com/v1beta",
		APIKey:   "test-key",
		Model:    "models/gemini-2.5-flash",
		Protocol: protocol.ProtocolGoogle,
	})
	if good.Endpoint == "" {
		t.Fatal("expected valid gemini model to produce endpoint")
	}
}
