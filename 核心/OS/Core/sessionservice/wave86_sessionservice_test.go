package sessionservice

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

type wave86Session struct {
	ID      string `json:"id"`
	Archive string `json:"archive"`
}

func (s wave86Session) SessionIdentity() Identity {
	return Identity{ID: s.ID, Archive: s.Archive}
}

func TestWave86CatalogCleanupRecordsRejectUNCControlCharsAndFixedTempCollision(t *testing.T) {
	sessID := strings.Repeat("a", 32)
	archID := strings.Repeat("b", 32)
	if _, _, err := LoadCatalog[wave86Session](`\\evil.invalid\share\sess`); err == nil {
		t.Fatal("LoadCatalog must reject UNC directory")
	}
	if _, err := ReadCleanup(`\\evil.invalid\share\sess`, sessID); err == nil {
		t.Fatal("ReadCleanup must reject UNC directory")
	}
	if _, err := (RecordFile{Directory: `\\evil.invalid\share`, Name: "a.json", MaxBytes: 1024}).Read(); err == nil {
		t.Fatal("RecordFile must reject UNC directory")
	}
	if _, err := (RecordFile{Directory: t.TempDir(), Name: "a\x00.json", MaxBytes: 1024}).Read(); err == nil {
		t.Fatal("RecordFile must reject control-char name")
	}
	if _, err := LoadRecordDirectory[map[string]any](`\\evil.invalid\share`, 1024, func(string) bool { return true }, func(string, map[string]any) error { return nil }); err == nil {
		t.Fatal("LoadRecordDirectory must reject UNC directory")
	}

	dir := t.TempDir()
	// validateTargets rejects control chars and colons
	if _, err := Cleanup(context.Background(), dir, sessID, []Target{{ID: "t1", Path: "bad:stream"}}, nil); err == nil {
		t.Fatal("Cleanup must reject colon in target path")
	}
	if _, err := Cleanup(context.Background(), dir, sessID, []Target{{ID: "t1", Path: "bad\npath"}}, nil); err == nil {
		t.Fatal("Cleanup must reject control char in target path")
	}

	// Pre-existing directory at legacy fixed ".tmp" name must NOT break unique-temp saveCleanup!
	if err := os.MkdirAll(filepath.Join(dir, cleanupDir, sessID+".json.tmp"), 0700); err != nil {
		t.Fatal(err)
	}
	victim := filepath.Join(dir, "old.jsonl")
	if err := os.WriteFile(victim, []byte("{}\n"), 0600); err != nil {
		t.Fatal(err)
	}
	rec, err := Cleanup(context.Background(), dir, sessID, []Target{{ID: "t1", Path: "old.jsonl"}}, nil)
	if err != nil || rec.State != "completed" {
		t.Fatalf("Cleanup with unique temp should succeed even when legacy .tmp dir exists: rec=%+v err=%v", rec, err)
	}

	// Positive counterexample: catalog Commit + Load round-trip works cleanly
	cat := &Catalog[wave86Session]{
		Version:  1,
		Revision: 1,
		Active:   sessID,
		Sessions: []wave86Session{{ID: sessID, Archive: archID}},
	}
	dig, err := CommitCatalog(dir, cat, "")
	if err != nil || dig == "" {
		t.Fatalf("CommitCatalog failed: %v", err)
	}
	loaded, loadedDig, err := LoadCatalog[wave86Session](dir)
	if err != nil || loadedDig != dig || loaded.Active != sessID {
		t.Fatalf("LoadCatalog mismatch: %+v %q %v", loaded, loadedDig, err)
	}
}
