package memory

import (
	"context"
	"path/filepath"
	"strings"
	"testing"
)

func TestMemoryStoreSQLitePragmasPersistAcrossReconnectAndSpecialPath(t *testing.T) {
	// Include spaces, '#', '%', and CJK characters to verify file: URI encoding on Windows & POSIX.
	dir := filepath.Join(t.TempDir(), "记忆 测试 #1 100%")
	file := filepath.Join(dir, "eyra.sqlite")
	now := int64(1700000000000)
	s := nativeMemory(t, file, &now, now)

	assertPragmas := func(stage string) {
		t.Helper()
		var busyTimeout int
		if err := s.db.QueryRow("PRAGMA busy_timeout").Scan(&busyTimeout); err != nil {
			t.Fatalf("%s: PRAGMA busy_timeout failed: %v", stage, err)
		}
		if busyTimeout != 5000 {
			t.Fatalf("%s: busy_timeout = %d, want 5000", stage, busyTimeout)
		}
		var foreignKeys int
		if err := s.db.QueryRow("PRAGMA foreign_keys").Scan(&foreignKeys); err != nil {
			t.Fatalf("%s: PRAGMA foreign_keys failed: %v", stage, err)
		}
		if foreignKeys != 1 {
			t.Fatalf("%s: foreign_keys = %d, want 1", stage, foreignKeys)
		}
		var journalMode string
		if err := s.db.QueryRow("PRAGMA journal_mode").Scan(&journalMode); err != nil {
			t.Fatalf("%s: PRAGMA journal_mode failed: %v", stage, err)
		}
		if strings.ToLower(journalMode) != "wal" {
			t.Fatalf("%s: journal_mode = %q, want wal", stage, journalMode)
		}
		var secureDelete int
		if err := s.db.QueryRow("PRAGMA secure_delete").Scan(&secureDelete); err != nil {
			t.Fatalf("%s: PRAGMA secure_delete failed: %v", stage, err)
		}
		if secureDelete != 1 {
			t.Fatalf("%s: secure_delete = %d, want 1", stage, secureDelete)
		}
	}

	assertPragmas("initial")

	// Insert a memory with indexed terms before forcing a connection reconnect.
	rec := memoryCall(t, s, memoryRow{
		"action":     "record",
		"title":      "Reconnect Cascade Test",
		"content":    "AlphaCascadeTerm BetaCascadeTerm",
		"request_id": "req-pragma-reconnect-1",
		"source":     "explicit user request",
	}, "project:pragma", "os")["record"].(memoryRow)

	var termsBefore int
	if err := s.db.QueryRow("SELECT count(*) FROM memory_terms WHERE id = ?", rec["id"]).Scan(&termsBefore); err != nil || termsBefore == 0 {
		t.Fatalf("expected indexed memory_terms rows before reconnect, got %d (err=%v)", termsBefore, err)
	}

	// Force database/sql to discard the pooled connection and open a fresh SQLite connection
	// by setting MaxIdleConns(0), verifying OpenConnections drops to 0, and executing a cancelled-context query.
	s.db.SetMaxIdleConns(0)
	if open := s.db.Stats().OpenConnections; open != 0 {
		t.Fatalf("expected pooled connection to close before reconnect test, open=%d", open)
	}
	canceledCtx, cancel := context.WithCancel(context.Background())
	cancel()
	_, _ = s.db.QueryContext(canceledCtx, "SELECT 1")
	s.db.SetMaxIdleConns(1)

	// Re-verify all 4 PRAGMAs on the brand-new SQLite connection opened after reconnect.
	assertPragmas("after_reconnect")

	// Verify ON DELETE CASCADE still enforces foreign_keys=ON on the reconnected handle.
	if _, err := s.db.Exec("DELETE FROM memories WHERE id = ?", rec["id"]); err != nil {
		t.Fatalf("delete memory failed after reconnect: %v", err)
	}
	var termsAfter int
	if err := s.db.QueryRow("SELECT count(*) FROM memory_terms WHERE id = ?", rec["id"]).Scan(&termsAfter); err != nil {
		t.Fatalf("count memory_terms after delete failed: %v", err)
	}
	if termsAfter != 0 {
		t.Fatalf("ON DELETE CASCADE failed after reconnect: %d orphaned memory_terms rows remain", termsAfter)
	}
}

func TestMemoryStoreInMemoryDSNAppliesPragmas(t *testing.T) {
	now := int64(1700000000000)
	s := nativeMemory(t, ":memory:", &now, now)
	var busyTimeout, foreignKeys, secureDelete int
	if err := s.db.QueryRow("PRAGMA busy_timeout").Scan(&busyTimeout); err != nil || busyTimeout != 5000 {
		t.Fatalf(":memory: busy_timeout = %d (err=%v), want 5000", busyTimeout, err)
	}
	if err := s.db.QueryRow("PRAGMA foreign_keys").Scan(&foreignKeys); err != nil || foreignKeys != 1 {
		t.Fatalf(":memory: foreign_keys = %d (err=%v), want 1", foreignKeys, err)
	}
	if err := s.db.QueryRow("PRAGMA secure_delete").Scan(&secureDelete); err != nil || secureDelete != 1 {
		t.Fatalf(":memory: secure_delete = %d (err=%v), want 1", secureDelete, err)
	}
}
