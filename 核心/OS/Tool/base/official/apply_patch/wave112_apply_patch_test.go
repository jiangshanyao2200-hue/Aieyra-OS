package patch

import (
	"os"
	"path/filepath"
	"testing"
)

func TestWave112PatchPathRejectsUNCNTControlReservedAndDriveRelative(t *testing.T) {
	root := t.TempDir()
	for _, bad := range []string{
		`\\evil.invalid\share\a.txt`,
		`//evil.invalid/share/a.txt`,
		`\??\C:\Windows\win.ini`,
		`/??/C:/Windows/win.ini`,
		"bad\x1b.txt",
		"bad\x7f.txt",
		`C:relative.txt`,
		`notes.txt:stream`,
		`CON`,
		`sub/NUL .txt`,
		`COM0.go`,
		`LPT0.md`,
		`CONIN$.txt`,
		`CONOUT$.log`,
	} {
		if _, err := patchPath(root, bad); err == nil {
			t.Fatalf("patchPath must reject %q", bad)
		}
	}

	if _, err := patchPath(`\\evil.invalid\share`, "ok.txt"); err == nil {
		t.Fatal("patchPath must reject UNC root")
	}

	// Positive counterexample: clean relative path under root succeeds
	clean, err := patchPath(root, filepath.Join("sub", "hello.txt"))
	if err != nil {
		t.Fatalf("expected clean patchPath to succeed, got %v", err)
	}
	if clean != filepath.Join(root, "sub", "hello.txt") {
		t.Fatalf("unexpected clean path: %q", clean)
	}
}

func TestWave112ReadPatchFileBoundedRegularRoundTrip(t *testing.T) {
	root := t.TempDir()
	p := filepath.Join(root, "sample.txt")
	if err := os.WriteFile(p, []byte("hello wave 112\n"), 0600); err != nil {
		t.Fatal(err)
	}
	data, _, exists, err := readPatchFile(p)
	if err != nil || !exists || string(data) != "hello wave 112\n" {
		t.Fatalf("readPatchFile failed: exists=%v err=%v data=%q", exists, err, string(data))
	}
	// Directory must be rejected
	if _, _, _, err := readPatchFile(root); err == nil {
		t.Fatal("readPatchFile must reject directory target")
	}
}
