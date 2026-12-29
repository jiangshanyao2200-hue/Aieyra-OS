package protocol

import (
	"strings"
	"testing"
)

func TestVideoRequestValidateRejectsControlModelAndCountsPromptRunes(t *testing.T) {
	for _, bad := range []VideoRequest{
		{Model: "veo\r\nX-Injected: 1", Prompt: "ok", Duration: 5},
		{Model: "veo\x00", Prompt: "ok", Duration: 5},
		{Model: "   ", Prompt: "ok", Duration: 5},
		{Model: "veo", Prompt: string([]byte{0xff}), Duration: 5},
		{Model: "veo", Prompt: strings.Repeat("风", 16001), Duration: 5},
	} {
		if err := bad.Validate(); err == nil {
			t.Fatalf("accepted invalid VideoRequest: %+v", bad)
		}
	}
	// Counterexample: 6,000 CJK runes (18,000 UTF-8 bytes) is within the 16,000-rune limit.
	validCJK := VideoRequest{Model: "veo-2", Prompt: strings.Repeat("风", 6000), Duration: 5, Size: "1280x720"}
	if err := validCJK.Validate(); err != nil {
		t.Fatalf("rejected valid 6000-rune CJK VideoRequest: %v", err)
	}
}
