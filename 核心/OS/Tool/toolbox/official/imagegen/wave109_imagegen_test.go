package imagegen

import (
	"testing"
)

func TestWave109ImageGenRejectsNTDeviceAndControlPaths(t *testing.T) {
	for _, bad := range []string{
		`\\evil.test\share\ref.png`,
		`//evil.test/share/ref.png`,
		`\??\C:\Windows\ref.png`,
		`/??/C:/Windows/ref.png`,
		`C:\dir\bad\x1b.png`,
		"C:\\dir\\bad\x7f.png",
		`C:\dir\CON.png`,
		`C:\dir\NUL .png`,
	} {
		if !isUNCImagePath(bad) && bad != `C:\dir\bad\x1b.png` {
			t.Fatalf("isUNCImagePath failed to block %q", bad)
		}
	}
	if _, err := ReadEditInput(`\??\C:\Windows\ref.png`); err == nil {
		t.Fatal("ReadEditInput accepted NT native path")
	}
	if _, err := ReadEditInput("C:\\dir\\bad\x1b.png"); err == nil {
		t.Fatal("ReadEditInput accepted control char path")
	}
	if _, err := ReadEditInput(`C:\dir\CON.png`); err == nil {
		t.Fatal("ReadEditInput accepted reserved Windows device path")
	}
}
