package CORE

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestWave87ArtifactPathBlocksPrivateStateDotfilesAndSymlinks(t *testing.T) {
	root := t.TempDir()
	cfgPath := filepath.Join(root, "config.json")
	if err := os.WriteFile(cfgPath, []byte(`{"api_key":"secret"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(root, "runtime", "startup"), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "runtime", "startup", "os.json"), []byte(`{}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, ".env"), []byte("SECRET=1"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "report.md"), []byte("# ok"), 0o600); err != nil {
		t.Fatal(err)
	}

	w := &Workspace{config: cfgPath, state: workspaceState{Workdir: root}}
	call := func(p string) error {
		raw, _ := json.Marshal(map[string]string{"path": p})
		_, err := w.artifactPath(raw)
		return err
	}

	for _, bad := range []string{
		"config.json",
		"runtime/startup/os.json",
		".env",
		"report.md\x00.txt",
		"../outside.txt",
	} {
		if err := call(bad); err == nil {
			t.Fatalf("artifactPath must reject private/dotfile/invalid path %q", bad)
		}
	}

	// Symlink inside workdir pointing to real file must also be rejected
	linkPath := filepath.Join(root, "link-report.md")
	if err := os.Symlink(filepath.Join(root, "report.md"), linkPath); err == nil {
		if err := call("link-report.md"); err == nil {
			t.Fatal("artifactPath must reject symlink inside workdir")
		}
	}

	// Positive counterexample: ordinary deliverable succeeds
	if err := call("report.md"); err != nil {
		t.Fatalf("ordinary report.md must be allowed, got %v", err)
	}
}

func TestWave87ReopenReceiptBoundsSizeAndRejectsNonRegularTargets(t *testing.T) {
	dir := t.TempDir()
	config := filepath.Join(dir, "config.json")
	now := time.Now()

	// Oversized receipt (>16 KiB) must be rejected cleanly without OOM
	startupDir := filepath.Join(PrivatePaths(config).Runtime, "startup")
	if err := os.MkdirAll(startupDir, 0o700); err != nil {
		t.Fatal(err)
	}
	big := make([]byte, maxReopenReceiptBytes+4096)
	for i := range big {
		big[i] = 'a'
	}
	if err := os.WriteFile(filepath.Join(startupDir, reopenReceiptName), big, 0o600); err != nil {
		t.Fatal(err)
	}
	if _, ok := recentShutdown(config, now, 300); ok {
		t.Fatal("oversized shutdown receipt must be rejected")
	}

	// Directory planted at os.json must fail saveNormalShutdown and consumeRecentShutdown safely
	if err := os.Remove(filepath.Join(startupDir, reopenReceiptName)); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(startupDir, reopenReceiptName), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := saveNormalShutdown(config, now, "hi", 1); err == nil {
		t.Fatal("saveNormalShutdown must fail when os.json is a directory")
	}
	if _, ok := consumeRecentShutdown(config, now, 300); ok {
		t.Fatal("consumeRecentShutdown must fail when os.json is a directory")
	}
	if err := os.Remove(filepath.Join(startupDir, reopenReceiptName)); err != nil {
		t.Fatal(err)
	}

	// Positive counterexample: clean save + recentShutdown + consume works
	if err := saveNormalShutdown(config, now, strings.Repeat("好", 10), 2); err != nil {
		t.Fatalf("saveNormalShutdown failed: %v", err)
	}
	stamp, ok := consumeRecentShutdown(config, now.Add(time.Second), 300)
	if !ok || stamp.GreetingAfter != 2 || stamp.Greeting != strings.Repeat("好", 10) {
		t.Fatalf("unexpected stamp: %+v ok=%v", stamp, ok)
	}
}
