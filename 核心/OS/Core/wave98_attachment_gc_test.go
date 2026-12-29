package CORE

import (
	"database/sql"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWave98AttachmentGCNoStrayLocksAndVirtualTableSafety(t *testing.T) {
	config, base := gcFixture(t)
	h := gcAsset(t, base, "referenced-in-jsonl")
	orphan := gcAsset(t, base, "orphan-asset")

	// Unrelated .jsonl under Programs/ without an existing .lock must NOT create a stray .lock file!
	jsonlPath := filepath.Join(base, "Programs", "custom", "log.jsonl")
	gcWrite(t, jsonlPath, map[string]any{"ref": h})

	// SQLite DB with a regular table AND a virtual table (FTS5) should scan cleanly without failing on virtual table.
	memdir := filepath.Join(base, "memory")
	if err := os.MkdirAll(memdir, 0o700); err != nil {
		t.Fatal(err)
	}
	dbPath := filepath.Join(memdir, "wave98.sqlite")
	db, err := sql.Open("sqlite", dbPath)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`CREATE TABLE notes(body TEXT); INSERT INTO notes VALUES ('keep ` + h + `');`); err != nil {
		t.Fatal(err)
	}
	_, _ = db.Exec(`CREATE VIRTUAL TABLE notes_fts USING fts5(body);`)
	db.Close()

	got := collectAttachments(config)
	if got.Skipped != "" || got.Removed != 1 {
		t.Fatalf("unexpected GC result: %+v", got)
	}
	if !gcExists(t, base, h) || gcExists(t, base, orphan) {
		t.Fatalf("expected referenced kept and orphan removed")
	}
	// Verify NO stray .lock file was created next to Programs/custom/log.jsonl!
	strayLock := strings.TrimSuffix(jsonlPath, ".jsonl") + ".lock"
	if _, err := os.Stat(strayLock); !os.IsNotExist(err) {
		t.Fatalf("collectAttachments created stray .lock file at %s", strayLock)
	}
}
