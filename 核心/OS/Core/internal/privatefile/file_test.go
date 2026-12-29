// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/internal/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestCredentialReplacementAndFailedWriteKeepOriginal
// Impact: python -B scripts/code-atlas.py show Core/internal/privatefile/file_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package privatefile

import (
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestCredentialReplacementAndFailedWriteKeepOriginal(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "credential.json")
	for _, text := range []string{"first synthetic credential", "updated synthetic credential"} {
		if err := Write(path, []byte(text)); err != nil {
			t.Fatal(err)
		}
		b, err := os.ReadFile(path)
		if err != nil || string(b) != text {
			t.Fatal("credential did not persist", err)
		}
		info, err := os.Stat(path)
		if err != nil {
			t.Fatal(err)
		}
		if runtime.GOOS != "windows" && info.Mode().Perm() != 0600 {
			t.Fatal("credential permissions", info.Mode())
		}
	}
	target := filepath.Join(dir, "existing-directory")
	if err := os.Mkdir(target, 0700); err != nil {
		t.Fatal(err)
	}
	if err := Write(target, []byte("must not replace directory")); err == nil {
		t.Fatal("overwrote a directory")
	}
	if b, err := os.ReadFile(path); err != nil || string(b) != "updated synthetic credential" {
		t.Fatal("unrelated credential changed", err)
	}
	if files, _ := filepath.Glob(filepath.Join(dir, ".aieyra-private-*.tmp")); len(files) != 0 {
		t.Fatal("private temporary file was left behind")
	}
}

func TestOpenSnapshotReadsRegularFileAndRejectsDirectoryOrSymlink(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "state.json")
	if err := WriteSnapshot(file, []byte(`{"ok":true}`)); err != nil {
		t.Fatal(err)
	}
	f, err := OpenSnapshot(file)
	if err != nil {
		t.Fatalf("OpenSnapshot on regular file failed: %v", err)
	}
	_ = f.Close()

	subDir := filepath.Join(dir, "subdir")
	if err := os.Mkdir(subDir, 0700); err != nil {
		t.Fatal(err)
	}
	if sf, err := OpenSnapshot(subDir); err == nil {
		_ = sf.Close()
		t.Fatal("OpenSnapshot accepted a directory")
	}

	sym := filepath.Join(dir, "sym.json")
	if err := os.Symlink(file, sym); err == nil {
		if sf, err := OpenSnapshot(sym); err == nil {
			_ = sf.Close()
			t.Fatal("OpenSnapshot followed a symlink")
		}
	}
}
