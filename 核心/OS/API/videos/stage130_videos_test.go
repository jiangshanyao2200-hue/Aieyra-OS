package videos

import (
	"context"
	"net/http"
	"testing"

	"github.com/aieyra/aieyra-os/api/transport"
)

func TestStage130VideosSharedTransportAndTraceUnwrap(t *testing.T) {
	c1, err := NewClient("https://fast.aieyra.cn/v1", "  secret-key  ", nil)
	if err != nil {
		t.Fatalf("NewClient c1: %v", err)
	}
	c2, err := NewClient("https://fast.aieyra.cn/v1", "secret-key", nil)
	if err != nil {
		t.Fatalf("NewClient c2: %v", err)
	}
	if c1.http.Transport != c2.http.Transport || c1.http.Transport != defaultVideoTransport {
		t.Fatal("expected NewClient to reuse shared package-level defaultVideoTransport")
	}
	if c1.key != "secret-key" {
		t.Fatalf("expected trimmed key, got %q", c1.key)
	}

	t.Setenv("AIEYRA_PROVIDER_TRACE", t.TempDir())
	traced := transport.NewClient(0)
	rt := safeMediaTransport(traced.Transport)
	tr, ok := rt.(*http.Transport)
	if !ok {
		t.Fatalf("expected safeMediaTransport to unwrap activityTransport+traceTransport to *http.Transport, got %T", rt)
	}
	if tr.Proxy != nil || !tr.DisableKeepAlives {
		t.Fatal("expected unwrapped safeMediaTransport to clear Proxy and disable keep-alives")
	}
	if _, err := tr.DialContext(context.Background(), "tcp", "127.0.0.1:443"); err == nil {
		t.Fatal("expected unwrapped safeMediaTransport to block loopback IP")
	}
	if _, err := tr.DialContext(context.Background(), "tcp", "169.254.169.254:80"); err == nil {
		t.Fatal("expected unwrapped safeMediaTransport to block link-local metadata IP")
	}

	req, err := http.NewRequest(http.MethodGet, "https://media.example.com/v.mp4", nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := (guardedMediaRoundTripper{}).RoundTrip(req); err == nil {
		t.Fatal("expected nil base guardedMediaRoundTripper to fail closed")
	}
}
