package search

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestGeminiNumericCodeErrorTriggersFallbackAndPreservesDiagnostic(t *testing.T) {
	gemini400 := `{"error":{"code":400,"message":"Tool google_search is not supported by this model","status":"INVALID_ARGUMENT"}}`
	if !nativeSearchUnsupported(400, []byte(gemini400)) {
		t.Fatalf("nativeSearchUnsupported must recognize numeric-code Gemini 400 google_search error")
	}

	// End-to-end Client.Search fallback when Gemini returns numeric 400 unsupported grounding/google_search.
	s400 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(400)
		fmt.Fprint(w, gemini400)
	}))
	defer s400.Close()
	fallbackCalls := 0
	c := New(Config{})
	c.Kind = "gemini"
	c.Endpoint = s400.URL
	c.Key = "fixture-secret"
	c.Fallback = func(context.Context, string) (WebSearchResult, error) {
		fallbackCalls++
		return WebSearchResult{Provider: "ddgs", Answer: "ok"}, nil
	}
	got, err := c.Search(context.Background(), "test query")
	if err != nil || fallbackCalls != 1 || got.FallbackReason != "native_search_unsupported" {
		t.Fatalf("expected Gemini numeric 400 to trigger fallback: calls=%d got=%+v err=%v", fallbackCalls, got, err)
	}

	// Counterexample: Gemini numeric 429 quota error must NOT trigger fallback, must retain code & message, and redact key.
	gemini429 := `{"error":{"code":429,"message":"Quota exceeded for fixture-secret","status":"RESOURCE_EXHAUSTED"}}`
	s429 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(429)
		fmt.Fprint(w, gemini429)
	}))
	defer s429.Close()
	fallbackCalls = 0
	c.Endpoint = s429.URL
	_, err = c.Search(context.Background(), "test query")
	if err == nil || fallbackCalls != 0 {
		t.Fatalf("expected Gemini 429 to fail without fallback: calls=%d err=%v", fallbackCalls, err)
	}
	if !strings.Contains(err.Error(), "429") || !strings.Contains(err.Error(), "Quota exceeded") {
		t.Fatalf("expected diagnostic to preserve numeric code and message, got %q", err.Error())
	}
	if strings.Contains(err.Error(), "fixture-secret") {
		t.Fatalf("secret leaked in diagnostic: %q", err.Error())
	}
}
