package userdata

import "testing"

func TestStage128RejectUnsafeRawPathBlocksMixedUNCAndNTDevice(t *testing.T) {
	for _, bad := range []string{
		"",
		"   ",
		`\\127.0.0.1\c$\data`,
		`//127.0.0.1/c$/data`,
		`\/127.0.0.1\c$\data`,
		`/\127.0.0.1\c$\data`,
		`\??\UNC\127.0.0.1\c$`,
		`/??/C:/Windows`,
		`\??\C:\Users`,
		"C:\\data\x00evil",
		"C:\\data\x1bevil",
	} {
		if err := rejectUnsafeRawPath(bad); err == nil {
			t.Fatalf("expected rejectUnsafeRawPath(%q) to fail", bad)
		}
		if _, err := Init(bad); err == nil {
			t.Fatalf("expected Init(%q) to fail", bad)
		}
	}
}
