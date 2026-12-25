package context

import (
	"strings"
	"testing"
)

func TestProviderDigestFormat(t *testing.T) {
	for _, tc := range []struct {
		digest string
		valid  bool
	}{
		{"", true}, {strings.Repeat("af09", 16), true}, {strings.Repeat("f", 63), false},
		{strings.Repeat("f", 65), false}, {strings.Repeat("A", 64), false}, {strings.Repeat("g", 64), false},
	} {
		ref := Reference{ID: "sample", Version: "1.0.0", StateSchema: 1, Digest: tc.digest}
		if (ref.Validate() == nil) != tc.valid {
			t.Errorf("digest length=%d, expected valid=%v", len(tc.digest), tc.valid)
		}
	}
}

func BenchmarkProviderReference(b *testing.B) {
	ref := Reference{ID: "sample", Version: "1.0.0", StateSchema: 1, Digest: strings.Repeat("af09", 16)}
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		if err := ref.Validate(); err != nil {
			b.Fatal(err)
		}
	}
}
