package images

import (
	"net/netip"
	"testing"
)

func TestWave82DisallowedImageIPBlocksIPv6Tunnels(t *testing.T) {
	blocked := []string{
		"2002:7f00:1::1",
		"2001:0:4136:e378:8000:63bf:3fff:fdd2",
		"2001:2::1",
		"2001:10::1",
		"2001:20::1",
	}
	for _, raw := range blocked {
		ip := netip.MustParseAddr(raw)
		if !isDisallowedImageIP(ip) {
			t.Fatalf("isDisallowedImageIP allowed special IPv6 %s", raw)
		}
	}
}
