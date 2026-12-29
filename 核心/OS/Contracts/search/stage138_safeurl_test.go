package search

import "testing"

func TestStage138SafeURLBlocksNonCanonicalIPsSpecialRangesAndMultiDots(t *testing.T) {
	blocked := []string{
		// Non-canonical IPv4 encodings (decimal, hex, octal, shorthand)
		"http://2130706433/",
		"http://2852039166/latest/meta-data/",
		"http://0x7f000001/",
		"http://0xa9fea9fe/",
		"http://0177.0.0.1/",
		"http://127.1/",
		"http://10.1/",
		// Special-use IPv4 & IPv4-embedded IPv6 ranges
		"http://0.0.0.1/",
		"http://[::127.0.0.1]/",
		"http://[::169.254.169.254]/",
		"http://[64:ff9b::127.0.0.1]/",
		"http://[64:ff9b:1::10.0.0.1]/",
		"http://[2002:7f00:1::]/",
		"http://[2001::1]/",
		"http://198.18.0.1/",
		"http://240.0.0.1/",
		"http://255.255.255.255/",
		// Multi-dot / empty-label bypasses
		"http://localhost../",
		"http://metadata.internal../",
		"http://.example.com/",
		"http://a..example.com/",
	}
	for _, raw := range blocked {
		if SafeURL(raw) {
			t.Fatalf("SafeURL unexpectedly allowed %q", raw)
		}
	}

	allowed := []string{
		"https://example.com/path",
		"https://example.com./path",
		"https://1.1.1.1/dns-query",
		"https://[2606:4700:4700::1111]/",
		"https://v2.docs.aieyra.cn/api",
	}
	for _, raw := range allowed {
		if !SafeURL(raw) {
			t.Fatalf("SafeURL unexpectedly blocked valid public URL %q", raw)
		}
	}
}
