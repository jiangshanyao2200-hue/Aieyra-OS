package internallink

import "testing"

func TestStage118ValidateMessageRejectsNegativeHopsControlCharsAndInvalidUTF8(t *testing.T) {
	if err := ValidateMessage("req-ok-1", "hello world", 0, 100); err != nil {
		t.Fatalf("valid message rejected: %v", err)
	}
	if err := ValidateMessage("req-ok-2", "hello world", maxHops, 100); err != nil {
		t.Fatalf("valid maxHops message rejected: %v", err)
	}

	cases := []struct {
		name      string
		req, text string
		hops, lim int
	}{
		{"negative_hops", "req-1", "hi", -1, 100},
		{"excess_hops", "req-1", "hi", maxHops + 1, 100},
		{"whitespace_req", "   ", "hi", 0, 100},
		{"ctrl_in_req", "req\x00bad", "hi", 0, 100},
		{"newline_in_req", "req\nbad", "hi", 0, 100},
		{"invalid_utf8_req", "req\xff", "hi", 0, 100},
		{"invalid_utf8_text", "req-1", "hi\xff", 0, 100},
		{"zero_limit", "req-1", "hi", 0, 0},
	}
	for _, tc := range cases {
		if err := ValidateMessage(tc.req, tc.text, tc.hops, tc.lim); err == nil {
			t.Errorf("case %s unexpectedly succeeded", tc.name)
		}
	}
}
