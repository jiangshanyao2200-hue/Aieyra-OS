package transport

import (
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
	"unicode/utf8"
)

func TestParseAPIErrorNumericCodeQuotaGuardHintsAndUTF8(t *testing.T) {
	// 1. Gemini / OpenRouter envelope with numeric error.code and quota message must NOT retry.
	body429 := `{"error":{"code":429,"message":"Quota exceeded for quota metric","status":"RESOURCE_EXHAUSTED"}}`
	resp := &http.Response{
		StatusCode: 429,
		Header:     http.Header{"Content-Type": []string{"application/json"}},
		Body:       io.NopCloser(strings.NewReader(body429)),
	}
	err := ParseAPIError(resp)
	var apiErr *APIError
	if !errors.As(err, &apiErr) {
		t.Fatalf("expected *APIError, got %T", err)
	}
	if apiErr.Code != "429" || apiErr.Type != "RESOURCE_EXHAUSTED" || !strings.Contains(apiErr.Message, "Quota exceeded") {
		t.Fatalf("failed to parse numeric error.code envelope: %+v", apiErr)
	}
	if reason := TransientRequestError(apiErr); reason != "" {
		t.Fatalf("permanent quota 429 with numeric code bypassed non-retry guard: got %q", reason)
	}

	// 2. Flat numeric code with billing/balance message on HTTP 500 must NOT retry.
	flat500 := `{"code":500,"message":"Insufficient balance for this workspace","status":"FAILED_PRECONDITION"}`
	respFlat := &http.Response{
		StatusCode: 500,
		Header:     http.Header{"Content-Type": []string{"application/json"}},
		Body:       io.NopCloser(strings.NewReader(flat500)),
	}
	var flatErr *APIError
	if !errors.As(ParseAPIError(respFlat), &flatErr) {
		t.Fatalf("expected *APIError for flat numeric code")
	}
	if flatErr.Code != "500" || !strings.Contains(flatErr.Message, "Insufficient balance") {
		t.Fatalf("failed to parse flat numeric code: %+v", flatErr)
	}
	if reason := TransientRequestError(flatErr); reason != "" {
		t.Fatalf("permanent insufficient balance 500 with numeric code bypassed non-retry guard: got %q", reason)
	}

	// 3. Actionable Hint() for HTTP 400/403 with numeric code must still trigger.
	geo403 := `{"error":{"code":403,"message":"User location is not supported for this region","status":"PERMISSION_DENIED"}}`
	var geoErr *APIError
	_ = errors.As(ParseAPIError(&http.Response{
		StatusCode: 403,
		Header:     http.Header{},
		Body:       io.NopCloser(strings.NewReader(geo403)),
	}), &geoErr)
	if !strings.Contains(geoErr.Hint(), "地区") {
		t.Fatalf("expected region hint for numeric-code 403, got %q (msg=%q)", geoErr.Hint(), geoErr.Message)
	}

	// 4. Counterexample: numeric-code transient rate-limit 429 WITHOUT quota/billing markers MUST remain retryable.
	rate429 := `{"error":{"code":429,"message":"Too many concurrent requests, please slow down","status":"RESOURCE_EXHAUSTED"}}`
	var rateErr *APIError
	_ = errors.As(ParseAPIError(&http.Response{
		StatusCode: 429,
		Header:     http.Header{},
		Body:       io.NopCloser(strings.NewReader(rate429)),
	}), &rateErr)
	if reason := TransientRequestError(rateErr); reason != "http_429" {
		t.Fatalf("transient numeric 429 rate-limit should remain retryable, got %q", reason)
	}

	// 5. Multibyte UTF-8 truncation at 8192-byte boundary must preserve valid UTF-8.
	longUTF8 := "A" + strings.Repeat("错", 3000) // 1 + 9000 bytes; byte 8192 lands inside a 3-byte rune
	var utf8Err *APIError
	_ = errors.As(ParseAPIError(&http.Response{
		StatusCode: 500,
		Header:     http.Header{},
		Body:       io.NopCloser(strings.NewReader(longUTF8)),
	}), &utf8Err)
	if !utf8.ValidString(utf8Err.Raw) {
		t.Fatalf("APIError.Raw split multibyte UTF-8 sequence at truncation boundary")
	}
}

func TestParseAPIErrorGeminiArrayWrappedEnvelope(t *testing.T) {
	// 1. Array-wrapped permanent quota 429 must parse fields and block retries.
	arrQuota := `[{"error":{"code":429,"message":"Quota exceeded for quota metric","status":"RESOURCE_EXHAUSTED"}}]`
	var quotaErr *APIError
	if !errors.As(ParseAPIError(&http.Response{
		StatusCode: 429,
		Header:     http.Header{"Content-Type": []string{"application/json"}},
		Body:       io.NopCloser(strings.NewReader(arrQuota)),
	}), &quotaErr) {
		t.Fatal("expected *APIError")
	}
	if quotaErr.Code != "429" || quotaErr.Type != "RESOURCE_EXHAUSTED" || !strings.Contains(quotaErr.Message, "Quota exceeded") {
		t.Fatalf("failed to parse array-wrapped Gemini error: %+v", quotaErr)
	}
	if reason := TransientRequestError(quotaErr); reason != "" {
		t.Fatalf("array-wrapped quota 429 bypassed non-retry guard: %q", reason)
	}

	// 2. Array-wrapped 403 preserves region Hint().
	arrGeo := `[{"error":{"code":403,"message":"User location is not supported for this region","status":"PERMISSION_DENIED"}}]`
	var geoErr *APIError
	_ = errors.As(ParseAPIError(&http.Response{
		StatusCode: 403,
		Header:     http.Header{},
		Body:       io.NopCloser(strings.NewReader(arrGeo)),
	}), &geoErr)
	if !strings.Contains(geoErr.Hint(), "地区") {
		t.Fatalf("expected region hint for array-wrapped 403, got %q", geoErr.Hint())
	}

	// 3. Counterexample: array-wrapped transient 429 rate-limit remains retryable.
	arrRate := `[{"error":{"code":429,"message":"Too many requests, try again shortly","status":"RESOURCE_EXHAUSTED"}}]`
	var rateErr *APIError
	_ = errors.As(ParseAPIError(&http.Response{
		StatusCode: 429,
		Header:     http.Header{},
		Body:       io.NopCloser(strings.NewReader(arrRate)),
	}), &rateErr)
	if reason := TransientRequestError(rateErr); reason != "http_429" {
		t.Fatalf("array-wrapped transient 429 should stay retryable, got %q", reason)
	}
}
