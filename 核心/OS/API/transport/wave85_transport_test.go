package transport

import (
	"context"
	"net/http"
	"os"
	"path/filepath"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestWave85CustomCATLSRejectsUNCSymlinkAndOversized(t *testing.T) {
	t.Setenv("CODEX_CA_CERTIFICATE", `\\evil.invalid\share\ca.pem`)
	if cfg := customCATLSConfig(); cfg != nil {
		t.Fatalf("UNC CA path must be rejected, got %+v", cfg)
	}

	if !isUnsafeLocalPath("/tmp/bad\x00ca.pem") {
		t.Fatal("NUL byte CA path must be flagged unsafe")
	}
	t.Setenv("CODEX_CA_CERTIFICATE", "/tmp/bad\nca.pem")
	if cfg := customCATLSConfig(); cfg != nil {
		t.Fatalf("control-char CA path must be rejected, got %+v", cfg)
	}

	tmp := t.TempDir()
	big := filepath.Join(tmp, "huge.pem")
	if err := os.WriteFile(big, make([]byte, maxCustomCABytes+1024), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("CODEX_CA_CERTIFICATE", big)
	if cfg := customCATLSConfig(); cfg != nil {
		t.Fatalf("oversized CA file must be rejected, got %+v", cfg)
	}
}

func TestWave85TurnStateAndProviderHeadersRejectControlChars(t *testing.T) {
	ts := NewTurnState("tok\x00bad")
	if got := ts.Get(); got != "" {
		t.Fatalf("NewTurnState must drop control-char initial value, got %q", got)
	}
	ts.Observe("tok\x0bbad")
	if got := ts.Get(); got != "" {
		t.Fatalf("Observe must drop vertical-tab control char, got %q", got)
	}
	ts.Observe("valid-turn-token")
	if got := ts.Get(); got != "valid-turn-token" {
		t.Fatalf("expected valid turn token, got %q", got)
	}

	req, err := http.NewRequestWithContext(WithSession(context.Background(), "sess\x00evil"), http.MethodPost, "https://OPENCODE.AI/v1/chat", nil)
	if err != nil {
		t.Fatal(err)
	}
	ProviderHeaders(req, "sk-bad\x00key")
	if req.Header.Get("Authorization") != "" {
		t.Fatalf("control-char API key must not set Authorization header, got %q", req.Header.Get("Authorization"))
	}
	if req.Header.Get("x-opencode-session") != "" {
		t.Fatalf("control-char session must not set x-opencode-session, got %q", req.Header.Get("x-opencode-session"))
	}

	req2, _ := http.NewRequestWithContext(WithSession(context.Background(), "sess-ok-1"), http.MethodPost, "https://OPENCODE.AI/v1/chat", nil)
	ProviderHeaders(req2, "sk-clean-key")
	if req2.Header.Get("Authorization") != "Bearer sk-clean-key" {
		t.Fatalf("expected clean Authorization header, got %q", req2.Header.Get("Authorization"))
	}
	if req2.Header.Get("x-opencode-session") != "sess-ok-1" {
		t.Fatalf("case-insensitive opencode.ai host must set session header, got %q", req2.Header.Get("x-opencode-session"))
	}
}

func TestWave85NewRequestValidatesBaseURLModelAndControlChars(t *testing.T) {
	for _, tc := range []struct {
		name string
		conn Connection
	}{
		{"nul_api_key", Connection{BaseURL: "https://api.example.invalid/v1", Protocol: protocol.ProtocolChat, Model: "gpt", APIKey: "sk-\x00bad"}},
		{"del_api_key", Connection{BaseURL: "https://api.example.invalid/v1", Protocol: protocol.ProtocolChat, Model: "gpt", APIKey: "sk-\x7fbad"}},
		{"bad_scheme", Connection{BaseURL: "file:///etc/passwd", Protocol: protocol.ProtocolChat, Model: "gpt", APIKey: "sk-ok"}},
		{"userinfo_base", Connection{BaseURL: "https://user:pass@api.example.invalid/v1", Protocol: protocol.ProtocolChat, Model: "gpt", APIKey: "sk-ok"}},
		{"google_empty_model", Connection{BaseURL: "https://generativelanguage.googleapis.com", Protocol: protocol.ProtocolGoogle, Model: "models/", APIKey: "AIza-ok"}},
		{"google_dotdot_model", Connection{BaseURL: "https://generativelanguage.googleapis.com", Protocol: protocol.ProtocolGoogle, Model: "..", APIKey: "AIza-ok"}},
		{"google_query_model", Connection{BaseURL: "https://generativelanguage.googleapis.com", Protocol: protocol.ProtocolGoogle, Model: "gemini?key=leak", APIKey: "AIza-ok"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if _, err := NewRequest(context.Background(), tc.conn, map[string]any{}, false); err == nil {
				t.Fatalf("expected error for %s", tc.name)
			}
		})
	}

	// Positive counterexample: clean Google request succeeds
	r, err := NewRequest(context.Background(), Connection{
		BaseURL:  "https://generativelanguage.googleapis.com",
		Protocol: protocol.ProtocolGoogle,
		Model:    "models/gemini-2.5-pro",
		APIKey:   "AIza-valid-key",
	}, map[string]any{"contents": []any{}}, false)
	if err != nil {
		t.Fatalf("unexpected error for clean Google request: %v", err)
	}
	if r.Header.Get("x-goog-api-key") != "AIza-valid-key" || r.Header.Get("Authorization") != "" {
		t.Fatalf("unexpected headers: %+v", r.Header)
	}
}
