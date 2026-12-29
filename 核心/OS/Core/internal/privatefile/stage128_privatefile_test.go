package privatefile

import (
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestStage128PrivateFileLongPathAndSnapshotDiskCheck(t *testing.T) {
	base := t.TempDir()
	// Build a deep path exceeding 240 chars so createTemp & OpenSnapshot exercise
	// extended-length path handling on Windows as well as normal POSIX paths.
	deep := base
	for len(deep) < 230 {
		deep = filepath.Join(deep, "segment_0123456789abcdef")
	}
	if err := os.MkdirAll(deep, 0700); err != nil {
		t.Fatalf("MkdirAll(%d chars): %v", len(deep), err)
	}
	target := filepath.Join(deep, "snapshot.json")
	payload := []byte(`{"ok":true}`)
	if err := WriteSnapshot(target, payload); err != nil {
		t.Fatalf("WriteSnapshot(%d chars): %v", len(target), err)
	}
	f, err := OpenSnapshot(target)
	if err != nil {
		t.Fatalf("OpenSnapshot(%d chars): %v", len(target), err)
	}
	got, err := io.ReadAll(f)
	_ = f.Close()
	if err != nil || string(got) != string(payload) {
		t.Fatalf("OpenSnapshot content=%q err=%v", got, err)
	}

	if runtime.GOOS == "windows" {
		// Opening a non-disk Windows device like NUL must be rejected by FILE_TYPE_DISK check.
		if dev, err := OpenSnapshot(`\\.\NUL`); err == nil {
			_ = dev.Close()
			t.Fatalf("expected OpenSnapshot on NUL device to fail")
		}
		// Short paths stay unmodified; long drive paths get \\?\ prefix.
		if strings.HasPrefix(winExtendedPath(`C:\short\file.json`), `\\?\`) {
			t.Fatalf("short path unexpectedly prefixed")
		}
		long := `C:\` + strings.Repeat(`abcdefghij\`, 26) + `file.json`
		if !strings.HasPrefix(winExtendedPath(long), `\\?\C:\`) {
			t.Fatalf("expected long drive path to get \\\\?\\ prefix, got %q", winExtendedPath(long))
		}
	}
}
