package images

import (
	"context"
	"net/http"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

type noopRoundTripper struct{}

func (noopRoundTripper) RoundTrip(*http.Request) (*http.Response, error) {
	return &http.Response{StatusCode: http.StatusOK, Body: http.NoBody}, nil
}

func TestStage118GeneratorRejectsControlCharsBeforeSubmit(t *testing.T) {
	if _, err := NewGenerator("https://api.example.com/v1", "sk-bad\r\nkey", nil, func([]byte) (string, error) { return "png", nil }); err == nil {
		t.Fatal("NewGenerator accepted CRLF in apiKey")
	}
	gen, err := NewGenerator("https://api.example.com/v1", "sk-good", nil, func([]byte) (string, error) { return "png", nil })
	if err != nil {
		t.Fatal(err)
	}
	beforeCalled := false
	_, err = gen(context.Background(), protocol.ImageRequest{Prompt: "hello", Model: "gpt-image-1", Size: "auto"}, Hooks{
		RequestID: "req-1\r\nX-Injected: yes",
		BeforeSubmit: func() error {
			beforeCalled = true
			return nil
		},
	})
	if err == nil {
		t.Fatal("Generator accepted CRLF in hooks.RequestID")
	}
	if beforeCalled {
		t.Fatal("BeforeSubmit was called despite invalid hooks.RequestID")
	}
}

func TestStage118SanitizeMultipartTokenAndGuardedRoundTripper(t *testing.T) {
	got := sanitizeMultipartToken("bad\x00\x1f\"name\\test\x7f.png")
	if strings.ContainsAny(got, "\x00\x1f\x7f") || got != `bad\"name\\test.png` {
		t.Fatalf("unexpected sanitizeMultipartToken result: %q", got)
	}

	rt := guardedImageRoundTripper{base: noopRoundTripper{}, allowedHost: "provider.example.com"}
	for _, raw := range []string{
		"http://other.example.com/a.png",
		"file:///etc/passwd",
		"https://user:pass@provider.example.com/a.png",
		"https://provider.example.com/a.png#frag",
		"https://127.0.0.1/a.png",
	} {
		req, err := http.NewRequest(http.MethodGet, raw, nil)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := rt.RoundTrip(req); err == nil {
			t.Fatalf("guardedImageRoundTripper allowed %s", raw)
		}
	}

	// Explicit local origin allows exact local test server, whereas public domain origin does NOT bypass DNS SSRF checks.
	if !isExplicitLocalOriginHost("127.0.0.1:54321") || !isExplicitLocalOriginHost("[::1]:8080") || !isExplicitLocalOriginHost("localhost:9000") {
		t.Fatal("expected local/loopback origins to be recognized as explicit local origins")
	}
	if isExplicitLocalOriginHost("provider.example.com") || isExplicitLocalOriginHost("provider.example.com:443") || isExplicitLocalOriginHost("93.184.216.34:443") {
		t.Fatal("public domain or public IP must NOT bypass DNS SSRF validation")
	}
}
