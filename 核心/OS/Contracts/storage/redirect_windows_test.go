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
