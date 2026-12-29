package images

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestRecoverBlocksHTTPSDowngradeAndTestNetIPs(t *testing.T) {
	raw := []byte(`{"data":[{"url":"http://api.example.com/image.png"}]}`)
	_, err := Recover(context.Background(), raw, Recovery{
		BaseURL:        "https://api.example.com/v1",
		Model:          "img-1",
		Inspect:        func([]byte) (string, error) { return "png", nil },
		BeforeDownload: func() error { return nil },
	})
	if err == nil {
		t.Fatal("expected Recover to reject http:// downgrade from https:// origin")
	}

	for _, addr := range []string{"192.0.2.1", "198.51.100.5", "203.0.113.9", "192.88.99.1", "255.255.255.255"} {
		ip := netip.MustParseAddr(addr)
		if !isDisallowedImageIP(ip) {
			t.Fatalf("expected %s to be disallowed for image SSRF protection", addr)
		}
	}
}

func TestGeneratorMarks3xxRedirectAsUnknownToPreventDoubleBilling(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "https://other.invalid/images", http.StatusTemporaryRedirect)
	}))
	defer srv.Close()
	gen, err := NewGenerator(srv.URL, "k", srv.Client(), func([]byte) (string, error) { return "png", nil })
	if err != nil {
		t.Fatal(err)
	}
	_, err = gen(context.Background(), protocol.ImageRequest{Prompt: "hi", Model: "gpt-image-1", Size: "auto"}, Hooks{})
	var pe *protocol.ImageProviderError
	if !errors.As(err, &pe) || !pe.Unknown {
		t.Fatalf("expected 3xx redirect to return Unknown=true ImageProviderError, got %#v", err)
	}
}

func TestImagePartMetaStripsWindowsDirectoriesOnAllOS(t *testing.T) {
	name, _ := imagePartMeta(`C:\Users\secret\desktop\photo.png`, nil)
	if name != "photo.png" || strings.Contains(name, "\\") || strings.Contains(name, "secret") {
		t.Fatalf("expected sanitized basename photo.png, got %q", name)
	}
}
