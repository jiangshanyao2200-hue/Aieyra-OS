package memory

import (
	"database/sql"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWave102MemoryOpenRejectsNonRegularSidecarAndBacksUpV1Privately(t *testing.T) {
	opts := Options{
		Resource:       func(string) string { return "" },
		EstimateTokens: func(s string) int { return len(s) },
	}

	// 1. Directory planted at -wal sidecar must be rejected before SQLite opens it.
	badDir := t.TempDir()
	badDB := filepath.Join(badDir, "eyra.sqlite")
	if err := os.MkdirAll(badDB+"-wal", 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := Open(badDB, opts); err == nil {
		t.Fatal("Open accepted non-regular directory at eyra.sqlite-wal")
	}

	// 2. Genuine v1 DB upgrades to v2 via staged 0700 temp dir VACUUM INTO and leaves no temp dir.
	goodDir := t.TempDir()
	goodDB := filepath.Join(goodDir, "eyra.sqlite")
	rawDB, err := sql.Open("sqlite", memorySQLiteDSN(goodDB))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := rawDB.Exec("CREATE TABLE legacy_marker (id INTEGER PRIMARY KEY); INSERT INTO legacy_marker VALUES (42); PRAGMA user_version = 1;"); err != nil {
		rawDB.Close()
		t.Fatal(err)
	}
	if err := rawDB.Close(); err != nil {
		t.Fatal(err)
	}

	store, err := Open(goodDB, opts)
	if err != nil {
		t.Fatalf("Open failed upgrading v1 memory DB: %v", err)
	}
	defer store.Close()

	entries, err := os.ReadDir(goodDir)
	if err != nil {
		t.Fatal(err)
	}
	foundBackup := false
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), ".pre-pac-backup-") {
			t.Fatalf("leftover staging backup directory: %s", e.Name())
		}
		if strings.HasPrefix(e.Name(), "eyra.sqlite.pre-pac-v1-") && strings.HasSuffix(e.Name(), ".sqlite") {
			foundBackup = true
		}
	}
	if !foundBackup {
		t.Fatal("expected v1 pre-pac backup snapshot to be created atomically")
	}
}
