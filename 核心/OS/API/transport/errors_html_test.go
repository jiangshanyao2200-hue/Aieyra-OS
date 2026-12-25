// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/transport/AGENTS.md | ring 0
// Chains: protocol.unified
// Regions: TestParseAPIErrorSummarizesHTMLGatewayPages
// Impact: python -B scripts/code-atlas.py show API/transport/errors_html_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package transport

import (
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
)

func TestParseAPIErrorSummarizesHTMLGatewayPages(t *testing.T) {
	htmlBody := `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>套餐到期 - 512</title><style>body{background:#000;}</style></head><body><h1>您的套餐已到期</h1><p>` + strings.Repeat("junk ", 400) + `</p></body></html>`
	resp := &http.Response{
		StatusCode: 512,
		Header:     http.Header{"Content-Type": []string{"text/html; charset=utf-8"}},
		Body:       io.NopCloser(strings.NewReader(htmlBody)),
	}
	err := ParseAPIError(resp)
	var apiErr *APIError
	if !errors.As(err, &apiErr) {
		t.Fatalf("expected *APIError, got %T", err)
	}
	if apiErr.Code != "gateway_html_error" {
		t.Fatalf("expected code=gateway_html_error, got %q", apiErr.Code)
	}
	if !strings.Contains(apiErr.Message, "套餐到期 - 512") || strings.Contains(apiErr.Message, "<!DOCTYPE") {
		t.Fatalf("unexpected summarized message: %q", apiErr.Message)
	}
	if strings.Contains(apiErr.Raw, "<style>") {
		t.Fatalf("raw HTML leaked into APIError.Raw: %q", apiErr.Raw)
	}
	if apiErr.Hint() == "" {
		t.Fatal("expected actionable hint for gateway_html_error")
	}

	// Fragment HTML without <html> wrapper + nested inline tags + script noise
	frag := `<script>alert(1)</script><center><h1><span>502</span> &amp; Bad Gateway</h1></center>`
	respFrag := &http.Response{
		StatusCode: 502,
		Header:     http.Header{"Content-Type": []string{"application/octet-stream"}},
		Body:       io.NopCloser(strings.NewReader(frag)),
	}
	var fragErr *APIError
	if !errors.As(ParseAPIError(respFrag), &fragErr) || fragErr.Code != "gateway_html_error" || !strings.Contains(fragErr.Message, "502 & Bad Gateway") || strings.Contains(fragErr.Message, "<span>") || strings.Contains(fragErr.Message, "alert") {
		t.Fatalf("unexpected fragment summary: %+v", fragErr)
	}

	// Empty error body with non-standard status code (e.g. Cloudflare 524) produces readable summary without dangling space
	respEmpty := &http.Response{
		StatusCode: 524,
		Header:     http.Header{},
		Body:       io.NopCloser(strings.NewReader("   ")),
	}
	var emptyErr *APIError
	if !errors.As(ParseAPIError(respEmpty), &emptyErr) || emptyErr.Message == "" || strings.HasSuffix(emptyErr.Error(), " ") {
		t.Fatalf("unexpected empty 524 summary: msg=%q err=%q", emptyErr.Message, emptyErr.Error())
	}
}
