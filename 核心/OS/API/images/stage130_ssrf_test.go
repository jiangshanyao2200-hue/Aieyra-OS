package images

import (
	"context"
	"net/http"
	"testing"

	"github.com/aieyra/aieyra-os/api/transport"
)

func TestStage130SafeImageTransportUnwrapsTraceTransport(t *testing.T) {
	t.Setenv("AIEYRA_PROVIDER_TRACE", t.TempDir())
	client := transport.NewClient(0)

	rt := safeImageTransport(client.Transport, "provider.example.com")
	tr, ok := rt.(*http.Transport)
	if !ok {
		t.Fatalf("expected safeImageTransport to unwrap activityTransport+traceTransport to *http.Transport, got %T", rt)
	}
	if tr.Proxy != nil || !tr.DisableKeepAlives {
		t.Fatal("expected unwrapped safeImageTransport to clear Proxy and disable keep-alives")
	}
	if _, err := tr.DialContext(context.Background(), "tcp", "127.0.0.1:443"); err == nil {
		t.Fatal("expected unwrapped safeImageTransport to block loopback IP")
	}
	if _, err := tr.DialContext(context.Background(), "tcp", "169.254.169.254:80"); err == nil {
		t.Fatal("expected unwrapped safeImageTransport to block link-local metadata IP")
	}
}

func TestStage130GuardedImageRoundTripperNilBaseFailsClosed(t *testing.T) {
	req, err := http.NewRequest(http.MethodGet, "https://provider.example.com/img.png", nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := (guardedImageRoundTripper{allowedHost: "provider.example.com"}).RoundTrip(req); err == nil {
		t.Fatal("expected nil base round tripper to fail closed")
	}
}
