package modules

import (
	"os"
	"path/filepath"
	"testing"
)

func TestStage126FileNameBlocksExtendedWindowsReservedDeviceNames(t *testing.T) {
	blocked := []string{
		"CONIN$",
		"conout$",
		"sub/CONIN$.txt",
		"sub/CONOUT$.json",
		"COM\u00b9",
		"com\u00b2.txt",
		"LPT\u00b3.js",
		"CON .txt",
		"NUL   .json",
		"PRN .md",
		"AUX .cjs",
		"COM1 .txt",
	}
	for _, p := range blocked {
		if err := FileName(p); err == nil {
			t.Fatalf("expected FileName(%q) to reject Windows reserved device name", p)
		}
	}

	allowed := []string{
		"manifest.json",
		"src/console.mjs",
		"src/com10.js",
		"src/lpt0.js",
		"docs/conin_helper.md",
	}
	for _, p := range allowed {
		if err := FileName(p); err != nil {
			t.Fatalf("unexpected FileName(%q) error: %v", p, err)
		}
	}
}

func TestStage126LockRegistryRejectsNonRegularLockAndAcquiresCleanly(t *testing.T) {
	dir := t.TempDir()
	mgr := &Manager{Root: dir}
	f, err := mgr.lockRegistry()
	if err != nil {
		t.Fatalf("lockRegistry failed on clean dir: %v", err)
	}
	_ = f.Close()

	// Replace registry.lock with a directory -> must fail closed.
	lockPath := filepath.Join(dir, "registry.lock")
	if err := os.Remove(lockPath); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(lockPath, 0700); err != nil {
		t.Fatal(err)
	}
	if f2, err := mgr.lockRegistry(); err == nil {
		_ = f2.Close()
		t.Fatalf("expected lockRegistry to reject directory at registry.lock")
	}
}
