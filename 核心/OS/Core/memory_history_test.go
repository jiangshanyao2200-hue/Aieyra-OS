// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestMemoryHistoryPagesSurviveReopenAndExcludeCurrent; TestHistoryAllIncludesPreCompressionPublicMessagesWithoutRecordDuplicates; TestMemoryHistoryOriginalKeepsSurroundingWhitespace
// Impact: python -B scripts/code-atlas.py show Core/memory_history_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"fmt"
	"net/http"
	"path/filepath"
	"strings"
	"testing"
	"time"
	"unicode/utf8"
)

func TestMemoryHistoryPagesSurviveReopenAndExcludeCurrent(t *testing.T) {
	file := filepath.Join(t.TempDir(), "memory.sqlite")
	now := int64(1780000000000)
	s := nativeMemory(t, file, &now, now)
	rows := []any{}
	for i := 0; i < 60; i++ {
		rows = append(rows, map[string]any{"key": "previous/agent", "pos": i, "at": now + int64(i/3), "role": RoleAssistant, "content": fmt.Sprint("reply ", i)})
	}
	rows = append(rows, map[string]any{"key": "current/agent", "pos": 0, "at": now + 100, "role": RoleUser, "content": "current excluded"})
	fastCall(t, s, memoryRow{"action": "transcript_append", "rows": rows})
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	s = nativeMemory(t, file, &now, now)
	cursor := ""
	seen := map[string]bool{}
	for {
		r := fastCall(t, s, memoryRow{"action": "transcript_history", "exclude_prefix": "current/", "before": cursor, "limit": 17})
		batch := r["rows"].([]any)
		if len(batch) == 0 {
			break
		}
		for _, raw := range batch {
			row := raw.(map[string]any)
			id := fmt.Sprintf("memory:%s:%012d", row["session"], memInt(row["pos"]))
			if seen[id] {
				t.Fatal("repeated row", id)
			}
			seen[id] = true
			cursor = historyKey(historyEntry{ID: id, At: time.UnixMilli(memInt(row["at"])).UTC().Format(time.RFC3339Nano)})
			original := fastCall(t, s, memoryRow{"action": "transcript_history_original", "entry_id": id})
			if original["row"].(map[string]any)["content"] != row["content"] {
				t.Fatal("wrong original")
			}
		}
	}
	if len(seen) != 60 {
		t.Fatal("missing historical rows", len(seen))
	}
	for _, id := range []string{"memory:", "memory:x:", "memory::1", "memory:previous/agent:000000000001junk", "memory:previous/agent:-1"} {
		if _, err := s.Call(context.Background(), memoryRow{"action": "transcript_history_original", "entry_id": id}, "global", "test"); err == nil {
			t.Fatal("invalid history ID accepted", id)
		}
	}
}
func TestHistoryAllIncludesPreCompressionPublicMessagesWithoutRecordDuplicates(t *testing.T) {
	w, _, _ := historyFixture(t)
	m := workspaceMessage{ID: workspaceID(), From: WorkspaceMatrix, To: "user", Text: "old reply", State: "completed", At: time.Now().UTC().Format(time.RFC3339Nano)}
	w.feed.publish(WorkspaceMatrix, "message", m)
	w.mu.Lock()
	w.state.Messages = []workspaceMessage{m}
	w.state.Documents = append(w.state.Documents, WorkspaceDocument{ID: workspaceID(), Kind: "record", Title: "这次的记录", Format: "md", At: m.At})
	w.resetHistoryLocked()
	segment := w.state.HistorySegment
	w.mu.Unlock()
	r, err := w.historyPage(rawJSON(map[string]any{"segment": segment, "all_history": true}))
	if err != nil {
		t.Fatal(err)
	}
	entries := r.(map[string]any)["entries"].([]historyEntry)
	if len(entries) != 1 || entries[0].Text != m.Text {
		t.Fatalf("duplicate/hidden history: %+v", entries)
	}
	w.mu.Lock()
	w.state.Messages = nil
	w.mu.Unlock()
	r, err = w.historyPage(rawJSON(map[string]any{"segment": segment, "all_history": true}))
	if err != nil {
		t.Fatal(err)
	}
	entries = r.(map[string]any)["entries"].([]historyEntry)
	if len(entries) != 1 || entries[0].Text != m.Text {
		t.Fatal("retired chat lost its receipt")
	}
	receipt, err := w.historyReceipt(rawJSON(map[string]any{"segment": segment, "all_history": true, "entry_id": entries[0].ID}))
	if err != nil || receipt.(map[string]any)["input"] != m.Text {
		t.Fatal("original lost", err)
	}
}

// R46：查看原文必须逐字保留首尾空白（检索预览会去掉）；补充说明不一致时仍用预览。
func TestMemoryHistoryOriginalKeepsSurroundingWhitespace(t *testing.T) {
	now := int64(1780000000000)
	s := nativeMemory(t, filepath.Join(t.TempDir(), "memory.sqlite"), &now, now)
	text := "  第一行\n  代码缩进\n\n"
	rows := []any{
		map[string]any{"key": "old/agent", "pos": 0, "at": now, "role": RoleUser, "content": "第一行\n  代码缩进", "payload": `{"role":"user","content":"  第一行\n  代码缩进\n\n"}`},
		map[string]any{"key": "old/agent", "pos": 1, "at": now + 1, "role": RoleUser, "content": "看图\n[附图 1 张]", "payload": `{"role":"user","content":"看图","image_attachments":[{"asset":"x"}]}`},
	}
	fastCall(t, s, memoryRow{"action": "transcript_append", "rows": rows})
	got := fastCall(t, s, memoryRow{"action": "transcript_history_original", "entry_id": "memory:old/agent:000000000000"})["row"].(map[string]any)
	if got["content"] != text || got["payload"] != nil {
		t.Fatalf("原文空白未保留: %q", got["content"])
	}
	img := fastCall(t, s, memoryRow{"action": "transcript_history_original", "entry_id": "memory:old/agent:000000000001"})["row"].(map[string]any)
	if img["content"] != "看图\n[附图 1 张]" {
		t.Fatalf("带附图消息应沿用预览: %q", img["content"])
	}
}

func TestRecallArchiveCaseExpansionAndShrinkingNoPanic(t *testing.T) {
	f := filepath.Join(t.TempDir(), "archive-unicode.jsonl")
	a := &SessionArchive{Path: f}
	// U+023A 'Ⱥ' expands from 2 UTF-8 bytes to 3 UTF-8 bytes ('ⱥ' U+2C65) under Go's strings.ToLower:
	// 350*2+13=713 bytes in original vs 350*3=1050 in lower -> at-300=750 previously panicked content[lo].
	expanded := strings.Repeat("Ⱥ", 350) + "needle-expand"
	// U+212A 'K' shrinks from 3 UTF-8 bytes to 1 byte ('k'): 2000*3=6000 in original vs 2000 in lower -> raw at-300=1700 missed the match.
	shrunk := strings.Repeat("K", 2000) + "needle-shrink"
	normal := strings.Repeat("日常对话记录", 100) + "青竹回查标签" + strings.Repeat("尾部", 80)
	for _, msg := range []string{expanded, shrunk, normal} {
		if err := a.Append("message", Message{Role: RoleUser, Content: msg}); err != nil {
			t.Fatal(err)
		}
	}
	ctx := context.WithValue(context.Background(), archiveMemoryKey{}, f)

	for _, tc := range []struct {
		name   string
		query  string
		expect string
	}{
		{name: "expanding-U+023A", query: "NEEDLE-EXPAND", expect: "needle-expand"},
		{name: "shrinking-U+212A", query: "needle-shrink", expect: "needle-shrink"},
		{name: "normal-cjk", query: "青竹回查标签", expect: "青竹回查标签"},
	} {
		r := recallArchive(ctx, map[string]any{"query": tc.query, "limit": float64(5)}).(map[string]any)
		if r["ok"] != true {
			t.Fatalf("%s recall failed: %+v", tc.name, r)
		}
		records := r["records"].([]map[string]any)
		if len(records) != 1 {
			t.Fatalf("%s expected 1 record, got %d: %+v", tc.name, len(records), r)
		}
		excerpt, _ := records[0]["excerpt"].(string)
		if !utf8.ValidString(excerpt) || !strings.Contains(excerpt, tc.expect) {
			t.Fatalf("%s excerpt invalid or missed match: %q", tc.name, excerpt)
		}
		if records[0]["truncated"] != true {
			t.Fatalf("%s expected truncated=true, got %+v", tc.name, records[0])
		}
	}

	// Non-matching query counterexample via ephemeral archive.
	eph := &SessionArchive{ephemeral: true}
	if err := eph.Append("message", Message{Role: RoleAssistant, Content: expanded}); err != nil {
		t.Fatal(err)
	}
	ephCtx := context.WithValue(context.Background(), ephemeralArchiveKey{}, eph)
	miss := recallArchive(ephCtx, map[string]any{"query": "absent-marker"}).(map[string]any)
	if miss["ok"] != true || len(miss["records"].([]map[string]any)) != 0 {
		t.Fatalf("unexpected hit for non-matching query: %+v", miss)
	}
	ephHit := recallArchive(ephCtx, map[string]any{"query": "needle-expand"}).(map[string]any)
	if ephHit["ok"] != true || len(ephHit["records"].([]map[string]any)) != 1 || !strings.Contains(ephHit["records"].([]map[string]any)[0]["excerpt"].(string), "needle-expand") {
		t.Fatalf("ephemeral archive recall failed on case-expanding content: %+v", ephHit)
	}
}

func TestMemoryHistoryPagedSearchAbove51AndEnvelopeErrorPropagation(t *testing.T) {
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model call") })
	w := modeWorkspace(t, m.config, dir, HostOS)
	s, err := Load(w.config)
	if err != nil {
		t.Fatal(err)
	}
	s.MemoryEnabled = true
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}
	w.service = NewSettingsService(w.config)
	t.Cleanup(w.service.Close)
	w.mu.Lock()
	w.contextBook = nil
	segment := w.state.HistorySegment
	w.mu.Unlock()
	if !w.memoryHistoryEnabled() {
		t.Fatal("expected memoryHistoryEnabled() == true for HostOS with MemoryEnabled")
	}

	now := int64(1780000000000)
	var rows []any
	for i := 0; i < 75; i++ {
		text := fmt.Sprintf("older turn %d", i)
		if i == 5 {
			text = "deep-needle-beyond-51"
		}
		rows = append(rows, map[string]any{
			"key": "prev-session/agent", "pos": i, "at": now + int64(i*1000),
			"role": RoleUser, "content": text,
		})
	}
	if _, err := w.memory(context.Background(), map[string]any{"action": "transcript_append", "rows": rows}); err != nil {
		t.Fatal(err)
	}

	// 1) limit=500 (historySearchMemoryRows) must page in <=51 chunks and retrieve all 75 rows instead of silently returning empty.
	all, err := w.memoryHistory("", historySearchMemoryRows)
	if err != nil {
		t.Fatalf("memoryHistory(500) failed: %v", err)
	}
	if len(all) != 75 {
		t.Fatalf("expected 75 paged memory rows, got %d", len(all))
	}

	// 2) Cursor-based all_history search (page == 0) must find the older entry beyond row 51 with no warning.
	res, err := w.historyPage(rawJSON(map[string]any{"segment": segment, "all_history": true, "query": "deep-needle-beyond-51"}))
	if err != nil {
		t.Fatal(err)
	}
	page := res.(map[string]any)
	entries := page["entries"].([]historyEntry)
	if len(entries) != 1 || !strings.Contains(entries[0].Text, "deep-needle-beyond-51") {
		t.Fatalf("cursor search missed deep memory row: entries=%+v warning=%v", entries, page["warning"])
	}
	if wmsg, _ := page["warning"].(string); wmsg != "" {
		t.Fatalf("unexpected warning: %q", wmsg)
	}

	// 3) Missing original must propagate ok:false as a non-nil error instead of silently returning "".
	if _, _, err := w.memoryHistoryOriginal("memory:missing-session/agent:000000000001"); err == nil {
		t.Fatal("expected error for missing memory history original, got nil")
	}
}
