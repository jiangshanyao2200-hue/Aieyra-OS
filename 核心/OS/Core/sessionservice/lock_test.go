package sessionservice

import (
	"os"
	"path/filepath"
	"testing"
)

func TestOpenLockedExcludesConcurrentOwnerAndRejectsNonRegular(t *testing.T) {
	dir := t.TempDir()
	lockPath := filepath.Join(dir, "session.lock")

	f1, err := OpenLocked(lockPath)
	if err != nil {
		t.Fatalf("first OpenLocked failed: %v", err)
	}
	if _, err := OpenLocked(lockPath); err == nil || !InUse(err) {
		_ = f1.Close()
		t.Fatalf("second concurrent OpenLocked should report InUse, got %v", err)
	}
	if err := f1.Close(); err != nil {
		t.Fatalf("close first lock: %v", err)
	}
	// Counterexample: after release, re-acquiring succeeds cleanly.
	unlock, err := Lock(lockPath)
	if err != nil {
		t.Fatalf("re-acquire Lock failed: %v", err)
	}
	unlock()

	// Directory path must never be accepted as a lock file.
	subDir := filepath.Join(dir, "dir.lock")
	if err := os.MkdirAll(subDir, 0700); err != nil {
		t.Fatal(err)
	}
	if f, err := OpenLocked(subDir); err == nil {
		_ = f.Close()
		t.Fatal("OpenLocked accepted directory")
	}

	// Symlink lock path must be refused without following to the target.
	target := filepath.Join(dir, "victim.txt")
	if err := os.WriteFile(target, []byte("keep"), 0600); err != nil {
		t.Fatal(err)
	}
	symLock := filepath.Join(dir, "sym.lock")
	if err := os.Symlink(target, symLock); err == nil {
		if f, err := OpenLocked(symLock); err == nil {
			_ = f.Close()
			t.Fatal("OpenLocked followed symlink")
		}
	}
}
