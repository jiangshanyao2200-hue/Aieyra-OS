package search

import "testing"

func TestPrefixBytesHandlesNegativeZeroAndUTF8Boundaries(t *testing.T) {
	if got := PrefixBytes("hello", -1); got != "" {
		t.Fatalf("PrefixBytes(-1) = %q, want empty", got)
	}
	if got := PrefixBytes("hello", -100); got != "" {
		t.Fatalf("PrefixBytes(-100) = %q, want empty", got)
	}
	if got := PrefixBytes("hello", 0); got != "" {
		t.Fatalf("PrefixBytes(0) = %q, want empty", got)
	}
	if got := PrefixBytes("中文测试", 4); got != "中" {
		t.Fatalf("PrefixBytes UTF-8 boundary = %q, want %q", got, "中")
	}
	if got := PrefixBytes("abc", 10); got != "abc" {
		t.Fatalf("PrefixBytes(10) = %q, want %q", got, "abc")
	}
}
