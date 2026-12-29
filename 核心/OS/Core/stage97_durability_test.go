package CORE

import (
	"bytes"
	"image"
	"image/color"
	"image/jpeg"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestStage97IrisPreviewUsesPrivateDirAndCleansUp(t *testing.T) {
	img := image.NewRGBA(image.Rect(0, 0, 16, 16))
	img.Set(0, 0, color.RGBA{255, 0, 0, 255})
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, img, nil); err != nil {
		t.Fatal(err)
	}
	privateDir := filepath.Join(t.TempDir(), "private-iris")
	att, release, err := irisPreviewInDir(privateDir, buf.Bytes())
	if err != nil {
		t.Fatalf("irisPreviewInDir failed: %v", err)
	}
	if !strings.HasPrefix(filepath.Clean(att.Asset), filepath.Clean(privateDir)) {
		t.Fatalf("preview written outside private dir: %s not under %s", att.Asset, privateDir)
	}
	release()
	if _, err := os.Stat(att.Asset); !os.IsNotExist(err) {
		t.Fatalf("preview temp file was not cleaned up: %v", err)
	}
}

func TestStage97WorkspaceMapLockRecoversStaleAndBlocksLive(t *testing.T) {
	dir := t.TempDir()
	// Live lock must block concurrent caller
	release, err := acquireWorkspaceMapLock(dir, 10*time.Minute)
	if err != nil {
		t.Fatalf("first lock failed: %v", err)
	}
	if _, err := acquireWorkspaceMapLock(dir, 10*time.Minute); err == nil {
		t.Fatalf("concurrent lock unexpectedly succeeded")
	}
	release()

	// Stale lock left by crashed process (> staleAfter) must auto-recover
	lockPath := filepath.Join(dir, "write.lock")
	staleTime := time.Now().UTC().Add(-20 * time.Minute)
	if err := os.WriteFile(lockPath, []byte("pid=999999\ntime="+staleTime.Format(time.RFC3339)), 0600); err != nil {
		t.Fatal(err)
	}
	_ = os.Chtimes(lockPath, staleTime, staleTime)
	release2, err := acquireWorkspaceMapLock(dir, 10*time.Minute)
	if err != nil {
		t.Fatalf("stale lock did not recover: %v", err)
	}
	release2()
	if _, err := os.Stat(lockPath); !os.IsNotExist(err) {
		t.Fatalf("lock file left behind after release")
	}
}
