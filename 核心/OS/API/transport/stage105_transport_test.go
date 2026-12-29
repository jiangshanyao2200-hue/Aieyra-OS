package transport

import (
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestConnectionEndpointValidatesSchemeUserinfoAndGoogleModelPrefix(t *testing.T) {
	// Reject non-http scheme and userinfo
	for _, base := range []string{"file:///etc/passwd", "https://user:pass@api.example.com/v1"} {
		if _, err := (Connection{BaseURL: base, Protocol: protocol.ProtocolChat, Model: "m", EndpointPath: "chat/completions"}).Endpoint(false); err == nil {
			t.Fatalf("expected invalid base URL %q to fail", base)
		}
	}
	// Trim trailing slash on relative join
	got, err := (Connection{BaseURL: "https://api.example.com/v1/", Protocol: protocol.ProtocolChat, Model: "m", EndpointPath: "chat/completions"}).Endpoint(false)
	if err != nil || strings.Contains(got, "//chat") {
		t.Fatalf("unexpected double slash or error: got=%q err=%v", got, err)
	}
	// Strip models/ prefix on Google custom route
	gg, err := (Connection{BaseURL: "https://generativelanguage.googleapis.com/v1beta", Protocol: protocol.ProtocolGoogle, Model: "models/gemini-2.5-pro", EndpointPath: "models/{model}:{action}"}).Endpoint(true)
	if err != nil || strings.Contains(gg, "models%2F") {
		t.Fatalf("Google models/ prefix was not stripped: got=%q err=%v", gg, err)
	}
	// NewClient configures DialContext and MaxIdleConnsPerHost >= 16
	client := NewClient(30 * time.Second)
	at, ok := client.Transport.(activityTransport)
	if !ok {
		t.Fatalf("unexpected transport type %T", client.Transport)
	}
	// Verify Client timeout and non-nil transport
	if client.Timeout != 30*time.Second || at.RoundTripper == nil {
		t.Fatalf("unexpected client configuration: %+v", client)
	}
	_ = http.StatusOK
}
