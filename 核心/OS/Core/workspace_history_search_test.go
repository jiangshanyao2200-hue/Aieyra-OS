// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestHistorySearchFindsMessagesNewestFirstAndPages
// Impact: python -B scripts/code-atlas.py show Core/workspace_history_search_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestHistorySearchFindsMessagesNewestFirstAndPages(t *testing.T) {
	var calls atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		n := calls.Add(1)
		fixtureAnswer(w, fmt.Sprintf("search-history-%d", n), fmt.Sprintf("回复编号%d", n), nil)
	})
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestAction(t, w, "new", nil)
	inputs := []string{"苹果 Alpha 第一条", "香蕉第二条", "APPLE alpha 第三条", "橙子第四条"}
	for n, text := range inputs {
		request := fmt.Sprintf("search-%d", n)
		if _, err := w.controlSend(request, text); err != nil {
			t.Fatal(err)
		}
		deadline := time.Now().Add(10 * time.Second)
		for done := false; !done; {
			if time.Now().After(deadline) {
				t.Fatal("send did not complete", request)
			}
			w.mu.Lock()
			for _, msg := range w.state.Messages {
				if msg.ID == request && msg.State == "completed" {
					done = w.contextIdleLocked() == nil
				}
			}
			w.mu.Unlock()
			time.Sleep(10 * time.Millisecond)
		}
	}
	w.mu.Lock()
	segment := w.state.HistorySegment
	w.mu.Unlock()
	search := func(query, before string, limit int) map[string]any {
		t.Helper()
		value, err := w.historyPage(rawJSON(map[string]any{"segment": segment, "all_history": true, "limit": limit, "query": query, "before": before}))
		if err != nil {
			t.Fatal(err)
		}
		return value.(map[string]any)
	}
	texts := func(page map[string]any) []string {
		var out []string
		for _, e := range page["entries"].([]historyEntry) {
			if e.Kind != "message" {
				t.Fatal("search returned a non-message row", e.Kind)
			}
			out = append(out, e.Text)
		}
		return out
	}
	page := search("alpha", "", 50)
	got := texts(page)
	if len(got) != 2 || !strings.Contains(got[0], "第一条") || !strings.Contains(got[1], "第三条") || page["has_more"] != false {
		t.Fatal("case-insensitive search must return both matches in time order", got, page["has_more"])
	}
	first := search("alpha", "", 1)
	if got := texts(first); len(got) != 1 || !strings.Contains(got[0], "第三条") || first["has_more"] != true {
		t.Fatal("first page holds the newest match", got)
	}
	older := search("alpha", first["before"].(string), 1)
	if got := texts(older); len(got) != 1 || !strings.Contains(got[0], "第一条") {
		t.Fatal("before cursor continues to older matches", got)
	}
	if got := texts(search("回复编号", "", 50)); len(got) != len(inputs) {
		t.Fatal("replies are searchable too", got)
	}
	if got := texts(search("不存在的词", "", 50)); len(got) != 0 {
		t.Fatal("no match yields no rows", got)
	}
	if _, err := w.historyPage(rawJSON(map[string]any{"segment": segment, "query": strings.Repeat("长", 201)})); err == nil {
		t.Fatal("overlong query must be rejected")
	}
}

func seedArchivedHistory(tb testing.TB, count int) (*Workspace, string, string) {
	tb.Helper()
	secret := "sk-live-secret-token-9876543210"
	dir := tb.TempDir()
	cfgPath := filepath.Join(dir, "config.json")
	s := Defaults()
	s.SetPath(cfgPath)
	s.ModelPoolVersion = 1
	s.ActiveProfile = "local-model"
	s.ProviderConnections = []ProviderConnection{{ID: "local", Provider: "custom", BaseURL: "http://127.0.0.1:1", APIKey: secret, RequestTimeout: 5}}
	s.APIProfiles = []APIProfile{{ID: "local-model", ConnectionID: "local", Model: "fixture", Adapter: "openai", Protocol: ProtocolResponses, BaseURL: "http://127.0.0.1:1", ToolCalls: true, ContextWindow: 128000}}
	s.applyPoolProfile()
	if err := s.Save(); err != nil {
		tb.Fatal(err)
	}
	hHost := NewWorkspaceHost(cfgPath, "", "")
	tb.Cleanup(hHost.Close)
	if err := hHost.SetMode(HostOS); err != nil {
		tb.Fatal(err)
	}
	w, err := newWorkspace(cfgPath, "", dir, "", nil, hHost)
	if err != nil {
		tb.Fatal(err)
	}
	tb.Cleanup(w.Close)
	w.mu.Lock()
	segment := w.state.HistorySegment
	w.mu.Unlock()

	archivePath := filepath.Join(dir, "archive.jsonl")
	var b strings.Builder
	base := time.Date(2026, 12, 20, 10, 0, 0, 0, time.UTC)
	for i := 0; i < count; i++ {
		at := base.Add(time.Duration(i) * time.Second).Format(time.RFC3339Nano)
		role := "user"
		text := fmt.Sprintf("第 %d 轮提问，普通内容 %d", i, i)
		if i%2 == 1 {
			role = "assistant"
			text = fmt.Sprintf("第 %d 轮回复，普通回复 %d", i, i)
		}
		if i%100 == 0 {
			text = fmt.Sprintf("第 %d 轮命中关键词 NeedleMarker 且包含敏感凭据 %s", i, secret)
		}
		rec := rawJSON(map[string]any{
			"kind":  "message",
			"at":    at,
			"value": Message{Role: role, Content: text},
		})
		b.Write(rec)
		b.WriteByte('\n')
	}
	if err := os.WriteFile(archivePath, []byte(b.String()), 0600); err != nil {
		tb.Fatal(err)
	}
	src := historySource{key: "bench-archive", agent: segment, path: archivePath, managed: true}
	h := &w.history
	h.mu.Lock()
	h.initReceiptIndex()
	budget := 64 << 20
	if _, _, err := historyScan(src, 0, &budget, h.visit); err != nil {
		h.mu.Unlock()
		tb.Fatal(err)
	}
	h.mu.Unlock()
	return w, segment, secret
}

func TestHistoryPaginatedSearchRedactionAndScale(t *testing.T) {
	w, segment, secret := seedArchivedHistory(t, 400)
	// Paginated search for real keyword returns expected matches, redacted.
	val, err := w.historyPage(rawJSON(map[string]any{"segment": segment, "all_history": true, "page": 1, "query": "needlemarker"}))
	if err != nil {
		t.Fatal(err)
	}
	res := val.(map[string]any)
	entries := res["entries"].([]historyEntry)
	if len(entries) != 4 {
		t.Fatalf("expected 4 matches out of 400 archived messages, got %d", len(entries))
	}
	for _, e := range entries {
		if strings.Contains(e.Text, secret) {
			t.Fatalf("returned entry leaked secret key: %q", e.Text)
		}
		if !strings.Contains(e.Text, "[redacted]") {
			t.Fatalf("expected redacted marker in %q", e.Text)
		}
	}
	// Counterexample: searching for the raw secret key MUST NOT match any entry!
	valSecret, err := w.historyPage(rawJSON(map[string]any{"segment": segment, "all_history": true, "page": 1, "query": secret}))
	if err != nil {
		t.Fatal(err)
	}
	if got := valSecret.(map[string]any)["entries"].([]historyEntry); len(got) != 0 {
		t.Fatalf("secret key search must yield 0 matches after redaction, got %d", len(got))
	}
}

func BenchmarkHistoryPaginatedSearch(b *testing.B) {
	w, segment, _ := seedArchivedHistory(b, 1200)
	req := rawJSON(map[string]any{"segment": segment, "all_history": true, "page": 1, "query": "needlemarker"})
	// Warm once
	if _, err := w.historyPage(req); err != nil {
		b.Fatal(err)
	}
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		if _, err := w.historyPage(req); err != nil {
			b.Fatal(err)
		}
	}
}
