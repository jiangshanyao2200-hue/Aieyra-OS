package videos

import (
	"context"
	"net/netip"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestWave82DisallowedMediaIPBlocksIPv6TunnelsAndControlKeyBeforeSubmit(t *testing.T) {
	blocked := []string{
		"2002:7f00:1::1",
		"2001:0:4136:e378:8000:63bf:3fff:fdd2",
		"2001:2::1",
		"2001:10::1",
		"2001:20::1",
	}
	for _, raw := range blocked {
		ip := netip.MustParseAddr(raw)
		if !isDisallowedMediaIP(ip) {
			t.Fatalf("isDisallowedMediaIP allowed special IPv6 %s", raw)
		}
	}
	if _, err := NewClient("https://api.muse.aieyra.cn/v1", "sk-bad\r\nkey", nil); err == nil {
		t.Fatal("NewClient accepted CRLF in API key")
	}
	// Direct Client struct with control-char key must fail BEFORE BeforeSubmit runs
	called := false
	c := &Client{base: "https://api.muse.aieyra.cn/v1", key: "sk-bad\r\nkey"}
	_, err := c.request(context.Background(), "POST", c.base+"/videos", []byte(`{}`), "", Hooks{
		BeforeSubmit: func() error {
			called = true
			return nil
		},
		PreserveResponse: func([]byte) error { return nil },
	})
	if err == nil {
		t.Fatal("request accepted control-char key")
	}
	if called {
		t.Fatal("BeforeSubmit was invoked despite invalid control-char key")
	}
	_ = protocol.VideoRequest{}
}
