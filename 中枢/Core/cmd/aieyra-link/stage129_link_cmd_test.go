package main

import (
	"path/filepath"
	"testing"
)

func TestStage129LinkUnsafeHostPaths(t *testing.T) {
	bad := []string{
		"",
		`\\server\share\link`,
		`//server/share/link`,
		`\/server\share\link`,
		`/\server\share\link`,
		`\??\C:\Windows`,
		`/??/C:/Windows`,
		`\??`,
		`/??`,
		"C:\\safe\x00path",
		"C:\\safe\tpath",
		"C:\\safe\x1bpath",
		"C:\\safe\x7fpath",
		"C:\\safe\r\npath",
	}
	for _, p := range bad {
		if !isUnsafeHostPath(p) {
			t.Fatalf("expected isUnsafeHostPath(%q) == true", p)
		}
	}
	good := filepath.Join(t.TempDir(), "link-local")
	if isUnsafeHostPath(good) {
		t.Fatalf("expected valid local path %q to be allowed", good)
	}
}

func TestStage129LinkRuntimeIDValidation(t *testing.T) {
	bad := []string{
		"",
		"   ",
		"-port",
		" --debug",
		"office\x001",
		"office\r\n1",
		"office\t1",
		"\toffice-1",
		"office\x1b[31m",
		"office\x7f",
		"office\x0b1",
	}
	for _, id := range bad {
		if isValidLinkRuntimeID(id) {
			t.Fatalf("expected isValidLinkRuntimeID(%q) == false", id)
		}
	}
	for _, id := range []string{"office-1", "prod_main", "aieyra.link.17936"} {
		if !isValidLinkRuntimeID(id) {
			t.Fatalf("expected isValidLinkRuntimeID(%q) == true", id)
		}
	}
}

func TestStage129LocateRejectsMixedUNCAndNTDevice(t *testing.T) {
	validDir := t.TempDir()
	for _, bad := range []string{`\/server\share`, `/\server\share`, `\??\C:\Users\demo`, `/??/C:/Users/demo`} {
		if _, err := locate(bad, validDir); err == nil {
			t.Fatalf("expected locate(project=%q, local=%q) to fail", bad, validDir)
		}
		if _, err := locate(validDir, bad); err == nil {
			t.Fatalf("expected locate(project=%q, local=%q) to fail", validDir, bad)
		}
	}
}
