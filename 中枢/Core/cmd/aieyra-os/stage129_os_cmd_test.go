package main

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestStage129OSUnsafeHostPaths(t *testing.T) {
	bad := []string{
		"",
		`\\server\share`,
		`//server/share`,
		`\/server\share`,
		`/\server\share`,
		`\??\C:\Windows`,
		`/??/C:/Windows`,
		`\??`,
		`/??`,
		"C:\\demo\x00",
		"C:\\demo\x1b",
		"C:\\demo\t",
		"C:\\demo\x7f",
	}
	for _, p := range bad {
		if !isUnsafeHostPath(p) {
			t.Fatalf("expected isUnsafeHostPath(%q) == true", p)
		}
	}
	good := t.TempDir()
	if isUnsafeHostPath(good) {
		t.Fatalf("expected valid local dir %q to be allowed", good)
	}
}

func TestStage129ValidateDemoProfileDirAndAwaitBinding(t *testing.T) {
	dir := t.TempDir()
	if err := validateDemoProfileDir(dir); err != nil {
		t.Fatalf("expected real temp dir to validate: %v", err)
	}

	// Regular file must be rejected as a demo profile dir.
	file := filepath.Join(dir, "not-a-dir")
	if err := os.WriteFile(file, []byte("x"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := validateDemoProfileDir(file); err == nil {
		t.Fatalf("expected regular file to be rejected by validateDemoProfileDir")
	}

	// Unsafe NT/UNC paths must be rejected without touching the filesystem.
	for _, bad := range []string{`\/srv\share\demo`, `\??\C:\demo`, filepath.Join(dir, "missing")} {
		if err := validateDemoProfileDir(bad); err == nil {
			t.Fatalf("expected validateDemoProfileDir(%q) to fail", bad)
		}
		if err := awaitAgentBinding(bad, 10*time.Millisecond); err == nil {
			t.Fatalf("expected awaitAgentBinding(%q) to fail", bad)
		}
	}

	// Symlink directory must be rejected when symlink creation is permitted.
	realSub := filepath.Join(dir, "real")
	if err := os.Mkdir(realSub, 0700); err != nil {
		t.Fatal(err)
	}
	linkSub := filepath.Join(dir, "link")
	if err := os.Symlink(realSub, linkSub); err == nil {
		if err := validateDemoProfileDir(linkSub); err == nil {
			t.Fatalf("expected symlinked demo dir %q to be rejected", linkSub)
		}
		if err := awaitAgentBinding(linkSub, 10*time.Millisecond); err == nil {
			t.Fatalf("expected awaitAgentBinding on symlinked dir to fail")
		}
		if _, err := os.Lstat(filepath.Join(realSub, ".agent-ready")); !os.IsNotExist(err) {
			t.Fatalf("expected .agent-ready not to be written through symlink")
		}
	}
}
