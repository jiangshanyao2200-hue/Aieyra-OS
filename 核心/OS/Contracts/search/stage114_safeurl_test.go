package search

import "testing"

func TestSafeURLBlocksSSRFPrivateAndControlBypass(t *testing.T) {
	blocked := []string{
		"http://127.0.0.1:4321/api",
		"http://127.0.0.2/",
		"http://[::1]/",
		"http://[::ffff:127.0.0.1]/",
		"http://localhost/admin",
		"http://sub.localhost/",
		"http://printer.local/",
		"http://metadata.internal/",
		"http://169.254.169.254/latest/meta-data/",
		"http://10.0.0.1/",
		"http://172.16.0.1/",
		"http://192.168.1.1/",
		"http://100.64.0.1/",
		"http://0.0.0.0/",
		"https://evil.com\\@trusted.com/",
		" https://example.com/",
		"https://example.com/\u202etest",
		"https://example.com/a\nb",
		"javascript:alert(1)",
	}
	for _, raw := range blocked {
		if SafeURL(raw) {
			t.Fatalf("expected SafeURL to reject %q", raw)
		}
	}

	allowed := []string{
		"https://example.com/docs?q=go",
		"http://93.184.216.34/page",
		"https://aieyra.cn/news/1",
	}
	for _, raw := range allowed {
		if !SafeURL(raw) {
			t.Fatalf("expected SafeURL to allow %q", raw)
		}
	}
}
