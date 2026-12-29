package main

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestStage134AcquireRuntimeLockAndVerifiedCopy(t *testing.T) {
	dir := t.TempDir()
	lockPath := filepath.Join(dir, ".electron-1.0.0.lock")

	unlock, err := acquireRuntimeLock(lockPath, time.Second)
	if err != nil {
		t.Fatalf("acquireRuntimeLock initial: %v", err)
	}
	// Contended acquire must time out cleanly while held.
	if _, err := acquireRuntimeLock(lockPath, 80*time.Millisecond); err == nil {
		t.Fatal("expected contended acquireRuntimeLock to fail on timeout")
	}
	unlock()

	// Re-acquire immediately after unlock must succeed.
	unlock2, err := acquireRuntimeLock(lockPath, time.Second)
	if err != nil {
		t.Fatalf("acquireRuntimeLock after release: %v", err)
	}
	unlock2()

	// copyVerifiedRuntimeDir copies normal tree and rejects symlinks when supported.
	src := filepath.Join(dir, "src")
	dst := filepath.Join(dir, "dst")
	if err := os.MkdirAll(filepath.Join(src, "locales"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(src, "locales", "en-US.pak"), []byte("pak"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := copyVerifiedRuntimeDir(src, dst); err != nil {
		t.Fatalf("copyVerifiedRuntimeDir valid tree: %v", err)
	}
	got, err := os.ReadFile(filepath.Join(dst, "locales", "en-US.pak"))
	if err != nil || string(got) != "pak" {
		t.Fatalf("copied file mismatch: %q err=%v", string(got), err)
	}

	linkPath := filepath.Join(src, "sneaky.dll")
	if err := os.Symlink(filepath.Join(src, "locales", "en-US.pak"), linkPath); err == nil {
		dst2 := filepath.Join(dir, "dst2")
		if err := copyVerifiedRuntimeDir(src, dst2); err == nil {
			t.Fatal("expected copyVerifiedRuntimeDir to reject symlink inside dist")
		}
	}
}
