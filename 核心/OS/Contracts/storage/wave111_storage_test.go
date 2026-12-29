package storage

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWave111PreAbsCheckProfilePathRejectsDotDotAndNTPrefix(t *testing.T) {
	root := t.TempDir()
	sep := string(filepath.Separator)
	traversalCfg := root + sep + "sub" + sep + ".." + sep + "config.json"
	ntCfg := `\??\C:\Windows\Temp\config.json`

	for _, bad := range []string{traversalCfg, ntCfg, root + "\t"} {
		if _, err := Inspect(bad); err == nil {
			t.Fatalf("Inspect must reject %q before filepath.Abs", bad)
		}
		if _, err := Bind(bad); err == nil {
			t.Fatalf("Bind must reject %q before filepath.Abs", bad)
		}
		if _, err := ResolveConfig(bad); err == nil {
			t.Fatalf("ResolveConfig must reject %q before filepath.Abs", bad)
		}
	}

	// Positive counterexample: clean config path succeeds
	cleanCfg := filepath.Join(root, "config.json")
	p, err := Inspect(cleanCfg)
	if err != nil || p.Config != cleanCfg {
		t.Fatalf("Inspect clean path failed: %+v err=%v", p, err)
	}
	resolved, err := ResolveConfig(cleanCfg)
	if err != nil || resolved != cleanCfg {
		t.Fatalf("ResolveConfig clean path failed: %q err=%v", resolved, err)
	}
}

func TestWave111ReadMigrationRejectsDotDotInMigrationFields(t *testing.T) {
	root := t.TempDir()
	dest := t.TempDir()
	sep := string(filepath.Separator)
	bad := Migration{
		Schema:       1,
		ID:           strings.Repeat("a", 32),
		State:        "complete",
		SourceConfig: filepath.Join(root, "Config", "config.json"),
		SourceRoot:   root,
		Destination:  dest + sep + "sub" + sep + ".." + sep + "other",
		ProfileID:    strings.Repeat("b", 32),
		InventorySHA: strings.Repeat("c", 64),
	}
	raw, err := json.Marshal(bad)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, MigrationBarrier), raw, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := ReadMigration(root, MigrationBarrier); err == nil {
		t.Fatal("ReadMigration must reject Destination containing .. segment")
	}
}

func TestWave111OriginsRejectsControlCharsAndNTObjectPrefix(t *testing.T) {
	id := strings.Repeat("d", 32)
	for _, m := range []Origin{
		{From: `C:\old\dir\x1b`, To: "Data", Directory: true, Windows: true},
		{From: "C:\\old\x07dir", To: "Data", Directory: true, Windows: true},
		{From: `C:\old\dir`, To: "Data\x7fsub", Directory: true, Windows: true},
		{From: `\??\C:\old\dir`, To: "Data", Directory: true, Windows: true},
	} {
		// Ensure literal control char cases fail (note first case is literal backslash, test actual ESC below)
		if strings.Contains(m.From, `\x1b`) {
			m.From = "C:\\old\\dir\x1b"
		}
		err := ValidateOrigins(OriginDocument{Schema: 1, ProfileID: id, Mappings: []Origin{m}}, id)
		if err == nil {
			t.Fatalf("ValidateOrigins must reject %+v", m)
		}
	}

	// Relocate must not relocate suffixes containing ASCII control chars
	p := Profile{
		Root:    t.TempDir(),
		Unified: true,
		origins: &originSet{
			mappings: []Origin{{From: `C:\LegacyRoot`, To: "Data", Directory: true, Windows: true}},
		},
	}
	evil := "C:\\LegacyRoot\\notes\x1b.txt"
	if got := p.Relocate(evil); got != evil {
		t.Fatalf("Relocate should skip control-char suffix, got %q", got)
	}
	clean := `C:\LegacyRoot\notes.txt`
	want := filepath.Join(p.Root, "Data", "notes.txt")
	if got := p.Relocate(clean); got != want {
		t.Fatalf("Relocate clean path mismatch: got %q want %q", got, want)
	}
}
