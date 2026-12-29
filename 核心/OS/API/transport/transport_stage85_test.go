package transport

import (
	"context"
	"errors"
	"net"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestEndpointRejectsModelDotSegmentTraversalAndInvalidBase(t *testing.T) {
	for _, model := range []string{"..", ".", "", "bad\nmodel"} {
		c := Connection{
			BaseURL:      "https://api.example.test/v1",
			Protocol:     protocol.ProtocolGoogle,
			Model:        model,
			EndpointPath: "/models/{model}/generate",
		}
		if _, err := c.Endpoint(false); err == nil {
			t.Fatalf("Endpoint accepted traversal model %q", model)
		}
	}
	badBase := Connection{
		BaseURL:      "not-a-valid-base",
		Protocol:     protocol.ProtocolChat,
		Model:        "m1",
		EndpointPath: "/v1/chat",
	}
	if _, err := badBase.Endpoint(false); err == nil {
		t.Fatal("Endpoint accepted invalid BaseURL without scheme/host")
	}
}

func TestNewRequestTrimsAPIKeyAndOmitsEmptyProtocolHeaders(t *testing.T) {
	// Trimmed whitespace API key succeeds without CRLF failure
	req, err := NewRequest(context.Background(), Connection{
		BaseURL:  "https://api.example.test/v1",
		Protocol: protocol.ProtocolMessages,
		Model:    "claude-test",
		APIKey:   "  sk-test-trimmed  \n",
	}, map[string]any{"model": "claude-test"}, false)
	if err != nil {
		t.Fatalf("NewRequest failed on whitespace-padded key: %v", err)
	}
	if got := req.Header.Get("Authorization"); got != "Bearer sk-test-trimmed" {
		t.Fatalf("Authorization not trimmed: %q", got)
	}
	if got := req.Header.Get("x-api-key"); got != "sk-test-trimmed" {
		t.Fatalf("x-api-key not trimmed: %q", got)
	}

	// Empty API key must NOT emit empty x-api-key / x-goog-api-key headers
	reqAnthropic, err := NewRequest(context.Background(), Connection{
		BaseURL:  "http://127.0.0.1:8080/v1",
		Protocol: protocol.ProtocolMessages,
		Model:    "local",
		APIKey:   "   ",
	}, map[string]any{}, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, has := reqAnthropic.Header["X-Api-Key"]; has {
		t.Fatal("empty x-api-key header was emitted")
	}
	reqGoogle, err := NewRequest(context.Background(), Connection{
		BaseURL:  "http://127.0.0.1:8080/v1",
		Protocol: protocol.ProtocolGoogle,
		Model:    "local",
		APIKey:   "",
	}, map[string]any{}, false)
	if err != nil {
		t.Fatal(err)
	}
	if _, has := reqGoogle.Header["X-Goog-Api-Key"]; has {
		t.Fatal("empty x-goog-api-key header was emitted")
	}

	// Internal newline in API key must be rejected
	if _, err := NewRequest(context.Background(), Connection{
		BaseURL:  "https://api.example.test/v1",
		Protocol: protocol.ProtocolChat,
		Model:    "m1",
		APIKey:   "sk-a\r\nEvil: 1",
	}, map[string]any{}, false); err == nil {
		t.Fatal("CRLF in APIKey was not rejected")
	}
}

func TestNewClientTransportUnwrapsToHTTPTransport(t *testing.T) {
	c := NewClient(5 * time.Second)
	u, ok := c.Transport.(interface{ Unwrap() http.RoundTripper })
	if !ok {
		t.Fatalf("NewClient().Transport (%T) must implement Unwrap()", c.Transport)
	}
	if _, ok := u.Unwrap().(*http.Transport); !ok {
		// When AIEYRA_PROVIDER_TRACE is unset, inner must be *http.Transport.
		t.Fatalf("expected unwrapped *http.Transport, got %T", u.Unwrap())
	}
}

func TestWSConnWriteTextContextHonorsDeadlineOnStalledPeer(t *testing.T) {
	clientConn, serverConn := net.Pipe()
	defer clientConn.Close()
	defer serverConn.Close()

	ws := &WSConn{conn: clientConn}
	ctx, cancel := context.WithTimeout(context.Background(), 120*time.Millisecond)
	defer cancel()

	// net.Pipe has zero internal buffer, so any write without a reader blocks until deadline!
	start := time.Now()
	err := ws.WriteTextContext(ctx, []byte(strings.Repeat("x", 64*1024)))
	elapsed := time.Since(start)
	if !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("expected context.DeadlineExceeded on stalled pipe, got %v", err)
	}
	if elapsed > 2*time.Second {
		t.Fatalf("WriteTextContext took too long to abort: %v", elapsed)
	}
}
