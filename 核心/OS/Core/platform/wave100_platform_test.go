package platform

import (
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestWave100PlatformPathsRejectsUNCAndControlChars(t *testing.T) {
	for _, bad := range []string{
		`\\evil.invalid\share\work`,
		`//evil.invalid/share/work`,
		`\??\C:\work`,
		"C:\\bad\npath",
	} {
		if _, err := defaultOSWorkdir(t.TempDir(), bad, os.UserConfigDir, func(string) error { return nil }); err == nil {
			t.Fatalf("expected defaultOSWorkdir to reject unsafe explicit path %q", bad)
		}
	}
	// AppRoot ignores unsafe UNC AIEYRA_ROOT
	t.Setenv("AIEYRA_ROOT", `\\evil.invalid\share\app`)
	if got := AppRoot(); got == `\\evil.invalid\share\app` {
		t.Fatalf("AppRoot accepted UNC AIEYRA_ROOT: %q", got)
	}
	// writableWorkdir rejects symlinked/junctioned target directory
	if runtime.GOOS == "windows" || runtime.GOOS == "linux" {
		outer := t.TempDir()
		realTarget := t.TempDir()
		linkPath := filepath.Join(outer, "linked-work")
		if err := os.Symlink(realTarget, linkPath); err == nil {
			if err := writableWorkdir(linkPath); err == nil {
				t.Fatal("expected writableWorkdir to reject symlinked directory")
			}
		}
	}
}
