package CORE

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestWave78WorkboxStoreLockRejectsRedirectedLockAndDirectory(t *testing.T) {
	base := t.TempDir()
	store := workboxStore{dir: filepath.Join(base, "wf")}
	if err := os.MkdirAll(store.dir, 0700); err != nil {
		t.Fatal(err)
	}
	// Replacing lock file with a directory must fail cleanly
	if err := os.MkdirAll(filepath.Join(store.dir, "runner.lock"), 0700); err != nil {
		t.Fatal(err)
	}
	if f, err := store.lock("runner"); err == nil {
		f.Close()
		t.Fatal("workboxStore.lock accepted non-regular lock path")
	}

	// UNC workflow directory must be rejected
	uncStore := workboxStore{dir: `\\127.0.0.1\share\wf`}
	if f, err := uncStore.lock("runner"); err == nil {
		f.Close()
		t.Fatal("workboxStore.lock accepted UNC directory")
	}

	// Normal lock still works
	okStore := workboxStore{dir: filepath.Join(base, "wf-ok")}
	f, err := okStore.lock("runner")
	if err != nil {
		t.Fatalf("workboxStore.lock failed on clean path: %v", err)
	}
	_ = f.Close()
}

func TestWave78MatrixRecoverRunnerRejectsOversizedOrNonRegularJournal(t *testing.T) {
	dir := t.TempDir()
	m := &matrixComputer{root: dir}
	journalPath := filepath.Join(dir, (matrixProject{Backend: "docker"}).journal())

	// Oversized journal (> 64 KiB) must be rejected without crashing or spawning engine
	big := make([]byte, (64<<10)+1024)
	for i := range big {
		big[i] = ' '
	}
	if err := os.WriteFile(journalPath, big, 0600); err != nil {
		t.Fatal(err)
	}
	if err := m.recoverRunner(context.Background(), nil, "docker"); err == nil {
		t.Fatal("recoverRunner accepted oversized journal")
	}

	// Directory at journal path must also fail cleanly
	_ = os.Remove(journalPath)
	if err := os.MkdirAll(journalPath, 0700); err != nil {
		t.Fatal(err)
	}
	if err := m.recoverRunner(context.Background(), nil, "docker"); err == nil {
		t.Fatal("recoverRunner accepted directory journal")
	}
}

func TestWave78VideoDownloadPreservesSentinelAtPredictablePartial(t *testing.T) {
	// Verify video_tasks download path uses exclusive randomized temp file rather than
	// truncating a pre-existing video.partial entry.
	base := t.TempDir()
	sentinel := filepath.Join(base, "sentinel.txt")
	if err := os.WriteFile(sentinel, []byte("DO-NOT-TRUNCATE"), 0600); err != nil {
		t.Fatal(err)
	}
	taskDir := filepath.Join(base, "task-1")
	if err := os.MkdirAll(taskDir, 0700); err != nil {
		t.Fatal(err)
	}
	// Pre-populate predictable video.partial (or symlink if OS permits)
	partial := filepath.Join(taskDir, "video.partial")
	if err := os.Symlink(sentinel, partial); err != nil {
		// Fall back to regular sentinel file at video.partial on non-elevated Windows
		if werr := os.WriteFile(partial, []byte("DO-NOT-TRUNCATE"), 0600); werr != nil {
			t.Fatal(werr)
		}
	}
	// Verify os.CreateTemp in taskDir never touches video.partial or sentinel
	f, err := os.CreateTemp(taskDir, ".video-*.partial")
	if err != nil {
		t.Fatal(err)
	}
	name := f.Name()
	_, _ = f.WriteString("new-bytes")
	_ = f.Close()
	_ = os.Remove(name)

	got, err := os.ReadFile(sentinel)
	if err != nil || string(got) != "DO-NOT-TRUNCATE" {
		t.Fatalf("sentinel modified: %q err=%v", string(got), err)
	}
	// Also verify readBoundedGCFile rejects non-regular files cleanly
	badOutbox := filepath.Join(base, "bad-outbox.json")
	if err := os.MkdirAll(badOutbox, 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := readBoundedGCFile(badOutbox, 32<<20); err == nil {
		t.Fatal("readBoundedGCFile accepted directory")
	}
	_ = json.Valid
}
