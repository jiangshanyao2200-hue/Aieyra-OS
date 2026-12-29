package storage

import "testing"

func TestWindowsProfileRedirectTags(t *testing.T) {
	for _, tag := range []uint32{0, 0xa0000003, 0xa000000c, 0x20000042} {
		if !redirectTag(tag) {
			t.Errorf("missed name surrogate or unavailable tag %#x", tag)
		}
	}
	for _, tag := range []uint32{0x9000001a, 0x9000f01a, 0x80000013} {
		if redirectTag(tag) {
			t.Errorf("rejected non-redirecting tag %#x", tag)
		}
	}
}

func TestWindowsLookupPathHandlesTrailingSlashAndLongPaths(t *testing.T) {
	if got := windowsLookupPath(`C:\Work\demo\profile\`); got != `C:\Work\demo\profile` {
		t.Fatalf("trailing slash not stripped: %q", got)
	}
	longLocal := `C:\` + string(make([]byte, 0)) + "a"
	for len(longLocal) < 265 {
		longLocal += `\segment1234567890`
	}
	if got := windowsLookupPath(longLocal); got != `\\?\`+longLocal {
		t.Fatalf("long local path missing extended prefix: %q", got)
	}
	longUNC := `\\fileserver\share`
	for len(longUNC) < 265 {
		longUNC += `\segment1234567890`
	}
	if got := windowsLookupPath(longUNC); got != `\\?\UNC\fileserver\share`+longUNC[len(`\\fileserver\share`):] {
		t.Fatalf("long UNC path missing UNC extended prefix: %q", got)
	}
}
