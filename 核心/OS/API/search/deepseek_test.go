package search

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"strings"
	"testing"
)

type dsRoundTrip func(*http.Request) (*http.Response, error)

func (f dsRoundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestDeepSeekTools(t *testing.T) {
	const url = "https://example.org/page?x=a%2Fb"
	const hosted = `{"status":"completed","output":[{"type":"web_search_call","status":"completed","kind":"read_link","page":{"url":"` + url + `"},"signature":"private-sig"},{"type":"message","content":[{"type":"output_text","text":"🐦开"},{"type":"output_text","text":"abc","annotations":[{"type":"url_citation","start_index":0,"end_index":3,"url":"` + url + `"}]}]}],"usage":{"input_tokens":10,"output_tokens":5,"server_tool_use":{"tool_fetch":1}}}`
	c := New(Config{BaseURL: DefaultBaseURL, Native: true, Model: ModelFlash, APIKey: "dummy"})
	var called int
	var payload string
	var status int
	c.Client.Transport = dsRoundTrip(func(req *http.Request) (*http.Response, error) {
		called++
		if req.Method != "POST" || req.URL.Host != "api.deepseek.com" || req.URL.Scheme != "https" || req.Header.Get("Authorization") != "Bearer dummy" {
			t.Error("bad destination")
		}
		return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(payload)), Header: http.Header{"Location": {"https://invalid.example"}}}, nil
	})
	c.Fallback = func(context.Context, string) (WebSearchResult, error) {
		t.Fatal("fallback")
		return WebSearchResult{}, nil
	}
	ctx := context.Background()
	for _, tc := range []struct {
		op, q string
		code  int
		data  string
		ok    bool
		calls int
	}{
		{"search", strings.Repeat("界", 128), 200, `{"results":[]}`, true, 1},
		{"search", strings.Repeat("界", 129), 200, "", false, 0},
		{"search", "q", 200, `{}`, false, 1},
		{"search", "q", 200, `{"results":[{"url":"javascript:bad"}]}`, false, 1},
		{"search", "q", 429, "dummy", false, 1},
		{"fetch", url, 200, `{"content":"# A"}`, true, 1},
		{"fetch", url, 200, `{"content":""}`, false, 1},
		{"fetch", url, 302, "", false, 1},
		{"fetch", "https://user:pass@example.org", 200, "", false, 0},
		{"fetch", "file:///private", 200, "", false, 0},
		{"read_url", url, 200, hosted, true, 1},
		{"read_url", url + "a", 200, hosted, false, 1},
		{"read_url", url, 200, strings.Replace(hosted, "private-sig", "", 1), false, 1},
		{"quick", "q", 200, `{"status":"completed","output":[{"type":"message","content":[{"type":"output_text","text":"no search"}]}]}`, false, 1},
		{"quick", "q", 200, strings.Replace(hosted, "completed", "incomplete", 1), false, 1},
		{"deep", "q", 200, strings.Replace(hosted, `"status":"completed","kind"`, `"status":"failed","kind"`, 1), false, 1},
		{"pro_search", "q", 200, "", false, 0},
	} {
		status, payload, called = tc.code, tc.data, 0
		res, err := c.DeepSeekWeb(ctx, tc.op, tc.q)
		if (err == nil) != tc.ok || called != tc.calls || strings.Contains(fmt.Sprint(err), "dummy") {
			t.Fatalf("%s %d %v calls=%d", tc.op, tc.code, err, called)
		}
		if tc.ok && tc.op == "read_url" {
			if len(res.Citations) != 1 || res.Citations[0].Start != 2 || res.Citations[0].End != 5 || res.Usage.ServerTools.Fetch != 1 || strings.Contains(fmt.Sprint(res), "private-sig") {
				t.Fatal("citation, signature or usage leak")
			}
		}
	}
	stopped, cancel := context.WithCancel(ctx)
	cancel()
	if _, err := c.DeepSeekWeb(stopped, "search", "test"); err == nil || called != 0 {
		t.Fatal("cancelled request reached network")
	}
}
