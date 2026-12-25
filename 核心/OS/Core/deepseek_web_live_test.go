//go:build live

package CORE

import (
	"context"
	"strings"
	"testing"
	"time"
)

// Queries are fixed public documentation samples. Each operation is executed
// once, with no provider fallback and no output from the response body logged.
func TestLiveDeepSeekWeb(t *testing.T) {
	s := syntheticDeepSeek(t)
	for _, op := range []string{"search", "fetch", "quick", "read_url", "deep"} {
		t.Run(op, func(t *testing.T) {
			q := "DeepSeek Responses API cached_tokens site:api-docs.deepseek.com"
			if op == "fetch" || op == "read_url" {
				q = "https://api-docs.deepseek.com/zh-cn/guides/responses_api/"
			}
			ctx, cancel := context.WithTimeout(context.Background(), 50*time.Second)
			defer cancel()
			ctx = WithWebSearch(ctx, s)
			var rows []AgentUsage
			ctx = context.WithValue(ctx, webSearchUsageWriterKey{}, func(u AgentUsage) { rows = append(rows, u) })
			result := webSearch(ctx, executionCall("web_search", WebSearchRequest{Query: q, Operation: op}))
			if !result.OK || len(result.Searches) != 1 || result.Operation != op {
				if result.Error != nil {
					t.Fatalf("web failure %s: %.140s", result.Error.Code, result.Error.Message)
				}
				t.Fatal("missing operation receipt")
			}
			hits := result.Searches[0].Results
			matched := false
			for _, hit := range hits {
				if strings.HasPrefix(hit.URL, "https://api-docs.deepseek.com/") {
					matched = true
				}
			}
			if !matched || len(rows) != 1 || rows[0].Adapter == nil {
				t.Fatalf("source or accounting mismatch hits=%d receipts=%d", len(hits), len(rows))
			}
			if op == "fetch" && (!strings.Contains(result.Answer, "cached_tokens") || hits[0].URL != q) {
				t.Fatal("requested page not verified")
			}
			if op == "search" || op == "fetch" {
				if rows[0].ServiceRequests != 1 {
					t.Fatal("missing service request count")
				}
			} else if rows[0].Input == 0 || rows[0].Output == 0 {
				t.Fatal("missing token counts")
			}
			t.Logf("hits=%d citations=%d input=%d output=%d service=%d hosted=%+v", len(hits), len(result.Citations), rows[0].Input, rows[0].Output, rows[0].ServiceRequests, rows[0].ServerTools)
		})
	}
}
