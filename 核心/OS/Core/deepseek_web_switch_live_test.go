//go:build live

package CORE

import (
	"context"
	"strings"
	"testing"
	"time"
)

// Stay on Pro. Verify actual sources, not generated links or usage alone.
// No app prompts or automatic retry/fallback are used in this probe.
func TestLiveDeepSeekProCitations(t *testing.T) {
	s := syntheticDeepSeek(t)
	s.Model = ModelV4Pro
	ctx, cancel := context.WithTimeout(context.Background(), 55*time.Second)
	defer cancel()
	w := newWebSearcher(s).adapter()
	w.System = "Use web search once. Return one short sentence with the official site."
	w.Fallback = nil
	result, err := w.Search(ctx, "Python official website site:python.org")
	if err != nil || result.Model != ModelV4Pro || len(result.Searches) == 0 || result.Usage == nil {
		t.Fatalf("pro messages search failed: %.150v", err)
	}
	for _, round := range result.Searches {
		for _, hit := range round.Results {
			if strings.HasPrefix(hit.URL, "https://www.python.org/") || strings.HasPrefix(hit.URL, "https://python.org/") {
				t.Logf("verified official source, rounds=%d input=%d output=%d", len(result.Searches), result.Usage.PromptTokens, result.Usage.CompletionTokens)
				return
			}
		}
	}
	t.Fatal("Pro Messages supplied no official website")
}
