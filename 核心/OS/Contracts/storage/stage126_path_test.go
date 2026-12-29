package storage

import "testing"

func TestStage126IsUnsafeLocalPathAndCheckProfilePath(t *testing.T) {
	unsafe := []string{
		"",
		`\\server\share\data`,
		`//server/share/data`,
		`\/server\share\data`,
		`/\server\share\data`,
		`\??\UNC\server\share`,
		`/??/C:/Windows`,
		`\??\C:\Users`,
		`\??`,
		`/??`,
		"C:\\data\x00evil",
		"C:\\data\nevil",
		"C:\\data\x1bevil",
	}
	for _, p := range unsafe {
		if !IsUnsafeLocalPath(p) {
			t.Fatalf("expected IsUnsafeLocalPath(%q) == true", p)
		}
		if err := CheckProfilePath(p); err == nil {
			t.Fatalf("expected CheckProfilePath(%q) to fail", p)
		}
	}

	safe := []string{
		t.TempDir(),
	}
	for _, p := range safe {
		if IsUnsafeLocalPath(p) {
			t.Fatalf("expected IsUnsafeLocalPath(%q) == false", p)
		}
		if err := CheckProfilePath(p); err != nil {
			t.Fatalf("expected CheckProfilePath(%q) == nil, got %v", p, err)
		}
	}
}
