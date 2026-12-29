package storage

import (
	"path/filepath"
	"testing"
)

func TestCheckProfilePathRejectsUNCDeviceAndDotDotSegments(t *testing.T) {
	dir := t.TempDir()
	cases := []string{
		`\\evil.example\share\profile`,
		`//evil.example/share/profile`,
		`\\.\PhysicalDrive0`,
		`\\?\C:\Windows`,
		`/\\evil\share`,
		`\/evil/share`,
		dir + string(filepath.Separator) + "sub" + string(filepath.Separator) + ".." + string(filepath.Separator) + "real",
		dir + "\x00bad",
	}
	for _, c := range cases {
		if err := CheckProfilePath(c); err == nil {
			t.Fatalf("expected CheckProfilePath to reject %q", c)
		}
	}
	if err := CheckProfilePath(filepath.Join(dir, "clean-child")); err != nil {
		t.Fatalf("expected clean path to pass, got %v", err)
	}
}
