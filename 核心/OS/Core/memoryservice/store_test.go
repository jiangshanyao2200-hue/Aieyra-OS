// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/memoryservice/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: nativeMemory; memoryCall; TestNativeMemoryConnectionsCASCorrectionForgetAndReplay; TestNativeMemoryIdempotencyIsolationAndRevision; TestNativeDreamLeaseDeliveryAndPreStartBoundary
// Impact: python -B scripts/code-atlas.py show Core/memoryservice/store_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package memory

import (
	"context"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func nativeMemory(t *testing.T, file string, now *int64, started int64) *Store {
	t.Helper()
	s, err := openMemoryStore(file, func() int64 { return *now }, started)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = s.Close() })
	return s
}

func memoryCall(t *testing.T, s *Store, a memoryRow, project, session string) memoryRow {
	t.Helper()
	v, err := s.Call(context.Background(), a, project, session)
	if err != nil {
		t.Fatal(err)
	}
	return v.(memoryRow)
}

func TestNativeMemoryConnectionsCASCorrectionForgetAndReplay(t *testing.T) {
	file := filepath.Join(t.TempDir(), "eyra.sqlite")
	now := int64(1700000000000)
	a, b := nativeMemory(t, file, &now, now), nativeMemory(t, file, &now, now)
	read := func(s *Store) memoryRow {
		return memoryCall(t, s, memoryRow{"action": "continuity_snapshot"}, "project:p", "cli")
	}
	commit := func(s *Store, state memoryRow, id, content string) memoryRow {
		return memoryCall(t, s, memoryRow{"action": "continuity_commit", "expected_epoch": state["epoch"], "expected_version": state["version"], "request_id": id, "content": content}, "project:p", "cli")
	}
	start := read(a)
	if commit(a, start, "one", "semantic first")["ok"] != true {
		t.Fatal("initial commit")
	}
	if commit(b, start, "two", "stale")["conflict"] != true {
		t.Fatal("second connection overwrote newer data")
	}
	if commit(b, read(b), "two", "semantic first plus second")["ok"] != true {
		t.Fatal("merge")
	}
	r := memoryCall(t, a, memoryRow{"action": "read", "id": "os-continuity"}, "project:p", "os")["record"].(memoryRow)
	late := read(b)
	memoryCall(t, a, memoryRow{"action": "update", "id": r["id"], "expected_revision": r["revision"], "content": "user correction"}, "project:p", "os")
	if commit(b, late, "late", "old content")["forgotten_or_corrected"] != true {
		t.Fatal("correction fence bypassed")
	}
	current := read(b)
	if current["content"] != "user correction" {
		t.Fatal(current)
	}
	r = memoryCall(t, b, memoryRow{"action": "read", "id": "os-continuity"}, "project:p", "cli")["record"].(memoryRow)
	memoryCall(t, a, memoryRow{"action": "forget", "id": r["id"], "expected_revision": r["revision"]}, "project:p", "os")
	if commit(b, current, "forgotten-late", "user correction")["forgotten_or_corrected"] != true {
		t.Fatal("forget fence bypassed")
	}
	if commit(a, start, "one", "semantic first")["replayed"] != true || read(b)["content"] != "" {
		t.Fatal("replay resurrected forgotten data")
	}
	if commit(b, read(b), "fresh", "new semantic memory")["ok"] != true {
		t.Fatal("fresh epoch cannot commit")
	}
	for _, table := range []string{"memory_revisions"} {
		var count int
		if err := a.db.QueryRow("SELECT count(*) FROM " + table).Scan(&count); err != nil || count != 0 {
			t.Fatal("old raw fragments retained", count, err)
		}
	}
	c := nativeMemory(t, file, &now, now)
	if read(c)["content"] != "new semantic memory" {
		t.Fatal("SQLite reopen lost shared memory")
	}
}

func TestNativeMemoryIdempotencyIsolationAndRevision(t *testing.T) {
	now := int64(1700000000000)
	s := nativeMemory(t, filepath.Join(t.TempDir(), "eyra.sqlite"), &now, now)
	request := memoryRow{"action": "record", "title": "editor preference", "content": "Use Chinese", "request_id": "once", "source": "explicit user request"}
	r := memoryCall(t, s, request, "project:p", "cli")["record"].(memoryRow)
	if memoryCall(t, s, request, "project:p", "cli")["replayed"] != true {
		t.Fatal("record retry duplicated")
	}
	request["content"] = "different"
	if _, err := s.Call(context.Background(), request, "project:p", "cli"); err == nil {
		t.Fatal("conflicting ID accepted")
	}
	if _, err := s.Call(context.Background(), memoryRow{"action": "read", "id": r["id"]}, "project:q", "os"); err == nil {
		t.Fatal("project memory leaked")
	}
	if _, err := s.Call(context.Background(), memoryRow{"action": "update", "id": r["id"], "expected_revision": 0, "content": "stale"}, "project:p", "os"); err == nil {
		t.Fatal("stale update accepted")
	}
	memoryCall(t, s, memoryRow{"action": "update", "id": r["id"], "expected_revision": 1, "content": "Use English"}, "project:p", "os")
	memoryCall(t, s, memoryRow{"action": "forget", "id": r["id"], "expected_revision": 2}, "project:p", "os")
	for _, table := range []string{"memories", "memory_terms", "memory_revisions"} {
		var count int
		if err := s.db.QueryRow("SELECT count(*) FROM " + table).Scan(&count); err != nil || count != 0 {
			t.Fatal(table, count, err)
		}
	}
}

func TestNativeDreamLeaseDeliveryAndPreStartBoundary(t *testing.T) {
	now := int64(1700000000000)
	file := filepath.Join(t.TempDir(), "eyra.sqlite")
	a := nativeMemory(t, file, &now, now+1000)
	record := memoryCall(t, a, memoryRow{"action": "record", "title": "森林 银河", "content": "森林里的散步与银河的光。", "scope": "global"}, "p", "os")["record"].(memoryRow)
	now += 2000
	b := nativeMemory(t, file, &now, 1700000001000)
	memoryCall(t, a, memoryRow{"action": "record", "title": "CURRENT_SECRET_TOPIC", "content": "new material after process start"}, "p", "os")
	claim := func(s *Store) memoryRow {
		return memoryCall(t, s, memoryRow{"action": "dream", "mode": "claim"}, "p", "cli")
	}
	dream := claim(a)["dream"].(memoryRow)
	if dream["fiction"] != true || strings.Contains(memString(dream["content"]), "CURRENT") {
		t.Fatal("new task entered dream", dream)
	}
	if claim(b)["dream"] != nil {
		t.Fatal("dream delivered twice concurrently")
	}
	ack := func(s *Store, d memoryRow, mode string) error {
		_, err := s.Call(context.Background(), memoryRow{"action": "dream", "mode": mode, "id": d["id"], "claim": d["claim"]}, "p", "cli")
		return err
	}
	wrong := memoryRow{"id": dream["id"], "claim": "wrong"}
	if ack(b, wrong, "ack") == nil {
		t.Fatal("wrong claim acknowledged")
	}
	if err := ack(a, dream, "release"); err != nil {
		t.Fatal(err)
	}
	second := claim(b)["dream"].(memoryRow)
	if second["id"] != dream["id"] || second["claim"] == dream["claim"] {
		t.Fatal("release did not renew exclusive lease")
	}
	if ack(a, dream, "ack") == nil {
		t.Fatal("released claimant acknowledged")
	}
	now += 120001
	third := claim(a)["dream"].(memoryRow)
	if ack(b, second, "ack") == nil {
		t.Fatal("expired claimant acknowledged")
	}
	if err := ack(a, third, "ack"); err != nil {
		t.Fatal(err)
	}
	now += 7 * 3600000
	if claim(b)["dream"] != nil {
		t.Fatal("unchanged source replayed after cooldown")
	}
	memoryCall(t, a, memoryRow{"action": "update", "id": record["id"], "expected_revision": 1, "content": "用户纠正：海洋与书页。"}, "p", "os")
	c := nativeMemory(t, file, &now, now+1)
	fresh := claim(c)["dream"].(memoryRow)
	if fresh["id"] == third["id"] {
		t.Fatal("new pre-start source not eligible")
	}
	memoryCall(t, a, memoryRow{"action": "forget", "id": record["id"], "expected_revision": 2}, "p", "os")
	if ack(c, fresh, "ack") == nil {
		t.Fatal("forgotten dream still deliverable")
	}
}

func TestMemoryStoreConcurrentWALReadDuringWrite(t *testing.T) {
	file := filepath.Join(t.TempDir(), "wal-concurrent.sqlite")
	now := int64(1700000000000)
	writer := nativeMemory(t, file, &now, now)
	reader := nativeMemory(t, file, &now, now)

	rec := memoryCall(t, writer, memoryRow{
		"action":  "record",
		"title":   "wal read concurrency",
		"content": "pure reads must not take SQLite WAL write locks",
	}, "project:wal", "os")["record"].(memoryRow)
	// Prime one-time migrations before testing steady-state concurrent reads.
	memoryCall(t, writer, memoryRow{"action": "pac_snapshot"}, "project:wal", "os")
	memoryCall(t, writer, memoryRow{"action": "fast_snapshot"}, "project:wal", "os")
	// Refresh reader handle after initial migrations so its cached migration state sees committed state.
	reader2 := nativeMemory(t, file, &now, now)

	// Hold the SQLite WAL writer lock on the writer handle.
	wConn, err := writer.db.Conn(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer wConn.Close()
	if _, err := wConn.ExecContext(context.Background(), "BEGIN IMMEDIATE"); err != nil {
		t.Fatal(err)
	}
	defer wConn.ExecContext(context.Background(), "ROLLBACK")

	// Set a short busy_timeout on reader2 so any blocked BEGIN IMMEDIATE fails fast instead of waiting 5s.
	if _, err := reader2.db.Exec("PRAGMA busy_timeout=150"); err != nil {
		t.Fatal(err)
	}

	readActions := []memoryRow{
		{"action": "status"},
		{"action": "read", "id": rec["id"]},
		{"action": "search", "query": "concurrency"},
		{"action": "surface", "query": "concurrency"},
		{"action": "journal_calendar"},
		{"action": "continuity_snapshot"},
		{"action": "pac_snapshot"},
		{"action": "pac_profile"},
		{"action": "lookup", "query": "concurrency"},
		{"action": "fast_snapshot"},
		{"action": "dream_state"},
	}
	for _, req := range readActions {
		ctx, cancel := context.WithTimeout(context.Background(), 400*time.Millisecond)
		res, err := reader2.Call(ctx, req, "project:wal", "os")
		cancel()
		if err != nil {
			t.Fatalf("read action %q blocked by concurrent WAL writer: %v", req["action"], err)
		}
		if res.(memoryRow)["ok"] != true {
			t.Fatalf("read action %q unexpected response: %#v", req["action"], res)
		}
	}
	_ = reader
}

func TestTranscriptPendingPreservesContiguousTailOnBudgetOverflow(t *testing.T) {
	now := int64(1700000000000)
	s := nativeMemory(t, filepath.Join(t.TempDir(), "pending-contiguous.sqlite"), &now, now)
	rows := []any{
		map[string]any{"key": "old-launch/eyra", "pos": 0, "at": now + 1, "role": "user", "content": "msg-0-tiny"},
		map[string]any{"key": "old-launch/eyra", "pos": 1, "at": now + 2, "role": "assistant", "content": "msg-1-tiny"},
		map[string]any{"key": "old-launch/eyra", "pos": 2, "at": now + 3, "role": "user", "content": strings.Repeat("大", 1900)},
		map[string]any{"key": "old-launch/eyra", "pos": 3, "at": now + 4, "role": "assistant", "content": strings.Repeat("尾", 200)},
	}
	memoryCall(t, s, memoryRow{"action": "transcript_append", "rows": rows}, "project:p", "s1")

	pending := memoryCall(t, s, memoryRow{
		"action":         "transcript_pending",
		"exclude_prefix": "current-launch/",
		"limit_chars":    2000,
	}, "project:p", "s2")
	got, _ := pending["rows"].([]memoryRow)
	if len(got) != 1 || memInt(got[0]["pos"]) != 3 {
		t.Fatalf("expected strictly contiguous tail [pos=3] without skipping pos=2, got %d rows: %#v", len(got), got)
	}
	if memInt(pending["omitted"]) != 3 {
		t.Fatalf("expected omitted=3 for remaining older rows, got %v", pending["omitted"])
	}
}

func TestDreamWriteRedactsExpandedMemorySecrets(t *testing.T) {
	now := int64(1700000000000)
	s := nativeMemory(t, filepath.Join(t.TempDir(), "dream-secrets.sqlite"), &now, now)
	raw := "keep-note sk-live1234567890abcdef ghp_1234567890abcdefghij1234 github_pat_1234567890abcdefghij1234 AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz123 AKIAIOSFODNN7EXAMPLE Bearer abcdefghijklmnopqrstuvwxyz123 Basic dXNlcjpwYXNzd29yZDEyMzQ1Ng== end"
	memoryCall(t, s, memoryRow{"action": "dream_write", "content": raw}, "project:p", "os")
	var stored string
	if err := s.db.QueryRow("SELECT content FROM dreams ORDER BY id DESC LIMIT 1").Scan(&stored); err != nil {
		t.Fatal(err)
	}
	for _, leak := range []string{"sk-live", "ghp_", "github_pat_", "AIzaSy", "AKIAIOSFODNN7EXAMPLE", "Bearer ", "Basic "} {
		if strings.Contains(stored, leak) {
			t.Fatalf("secret %q leaked into dreams table: %q", leak, stored)
		}
	}
	if !strings.Contains(stored, "keep-note") || !strings.Contains(stored, "end") {
		t.Fatalf("benign dream text unexpectedly stripped: %q", stored)
	}
}

func BenchmarkMemoryStoreStatus(b *testing.B) {
	file := filepath.Join(b.TempDir(), "bench.sqlite")
	now := int64(1700000000000)
	s, err := openMemoryStore(file, func() int64 { return now }, now)
	if err != nil {
		b.Fatal(err)
	}
	defer s.Close()
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		if _, err := s.Call(context.Background(), memoryRow{"action": "status"}, "project:bench", "os"); err != nil {
			b.Fatal(err)
		}
	}
}
