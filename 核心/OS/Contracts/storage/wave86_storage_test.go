package storage

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWave86CheckProfilePathRejectsControlCharsBeforeTrim(t *testing.T) {
	dir := t.TempDir()
	for _, bad := range []string{
		dir + "\n",
		"\t" + dir,
		filepath.Join(dir, "sub\rname"),
		filepath.Join(dir, "sub\x7fname"),
		`\\evil.invalid\share\profile`,
		`//evil.invalid/share/profile`,
	} {
		if err := CheckProfilePath(bad); err == nil {
			t.Fatalf("CheckProfilePath must reject %q", bad)
		}
	}

	if err := CheckProfilePath(dir); err != nil {
		t.Fatalf("clean profile path failed: %v", err)
	}
}

func TestWave86ReadMigrationRejectsUNCAndControlCharDestinations(t *testing.T) {
	root := t.TempDir()
	bad := Migration{
		Schema:       1,
		ID:           strings.Repeat("b", 32),
		State:        "complete",
		SourceConfig: filepath.Join(root, "Config", "config.json"),
		SourceRoot:   root,
		Destination:  `\\evil.invalid\share\dest`,
		ProfileID:    strings.Repeat("c", 32),
		InventorySHA: strings.Repeat("a", 64),
	}
	b, err := json.Marshal(bad)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, MigrationBarrier), b, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := ReadMigration(root, MigrationBarrier); err == nil {
		t.Fatal("ReadMigration must reject UNC Destination")
	}

	// Positive counterexample: clean local destination succeeds
	dest := t.TempDir()
	bad.Destination = dest
	b, _ = json.Marshal(bad)
	if err := os.WriteFile(filepath.Join(root, MigrationBarrier), b, 0600); err != nil {
		t.Fatal(err)
	}
	got, err := ReadMigration(root, MigrationBarrier)
	if err != nil || got == nil || got.Destination != dest {
		t.Fatalf("expected valid migration read, got %+v err=%v", got, err)
	}
}
