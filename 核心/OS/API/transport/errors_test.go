package transport

import (
	"testing"
	"time"
)

func TestTransientRequestErrorClassifiesOverloadedAndCloudflareStatuses(t *testing.T) {
	for _, code := range []int{408, 429, 500, 502, 503, 504, 520, 521, 522, 523, 524, 529} {
		got := TransientRequestError(&APIError{StatusCode: code, Message: "upstream temporary failure"})
		if got == "" {
			t.Fatalf("status %d should be classified as transient", code)
		}
	}
	for _, tc := range []struct {
		name string
		err  *APIError
	}{
		{"auth", &APIError{StatusCode: 401, Message: "invalid api key"}},
		{"quota_529", &APIError{StatusCode: 529, Code: "insufficient_quota", Message: "quota exceeded"}},
		{"cooling_down", &APIError{StatusCode: 503, Code: "accounts_cooling_down", Message: "cooling"}},
	} {
		if got := TransientRequestError(tc.err); got != "" {
			t.Fatalf("%s should not retry, got %q", tc.name, got)
		}
	}
}

func TestRetryAfterTrimsWhitespaceAndParsesDates(t *testing.T) {
	now := time.Date(2026, 12, 26, 20, 0, 0, 0, time.UTC)
	if got := RetryAfter("  7 \r\n", now); got != 7*time.Second {
		t.Fatalf("expected 7s, got %v", got)
	}
	if got := RetryAfter(" 120 ", now); got != 31*time.Second {
		t.Fatalf("expected capped 31s, got %v", got)
	}
	future := now.Add(12 * time.Second).Format("Mon, 02 Jan 2006 15:04:05 GMT")
	if got := RetryAfter(" "+future+" ", now); got != 12*time.Second {
		t.Fatalf("expected 12s from HTTP-date, got %v", got)
	}
	if got := RetryAfter("   ", now); got != 0 {
		t.Fatalf("expected 0 for blank value, got %v", got)
	}
}
