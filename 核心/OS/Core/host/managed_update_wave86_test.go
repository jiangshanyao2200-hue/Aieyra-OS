package host

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWave86CopyUpdateFileBoundsSizeAndWritesExclusiveTemp(t *testing.T) {
	tmp := t.TempDir()
	src := filepath.Join(tmp, "src.txt")
	dst := filepath.Join(tmp, "dst.txt")
	payload := []byte("hello wave86 update payload")
	if err := os.WriteFile(src, payload, 0600); err != nil {
		t.Fatal(err)
	}
	sum := sha256.Sum256(payload)
	goodMeta := updateFile{SHA256: hex.EncodeToString(sum[:]), Size: int64(len(payload))}

	// Size mismatch (source larger than declared want.Size) must fail boundedly without creating dst.
	if err := copyUpdateFile(src, dst, updateFile{SHA256: goodMeta.SHA256, Size: 5}, updateSnapshot{}); err == nil {
		t.Fatal("expected error when source exceeds declared want.Size")
	}
	if _, err := os.Stat(dst); !os.IsNotExist(err) {
		t.Fatalf("dst should not exist after rejected copy, err=%v", err)
	}

	// Positive counterexample: exact size and digest succeeds.
	if err := copyUpdateFile(src, dst, goodMeta, updateSnapshot{}); err != nil {
		t.Fatalf("expected clean copy to succeed, got %v", err)
	}
	got, err := os.ReadFile(dst)
	if err != nil || string(got) != string(payload) {
		t.Fatalf("unexpected dst content: %q err=%v", string(got), err)
	}
}

func TestWave86LoadUpdatePlanRejectsUNCControlCharsAndNonHexSHA(t *testing.T) {
	if _, err := loadUpdatePlan(`\\evil.invalid\share\apply.json`); err == nil {
		t.Fatal("UNC plan path must be rejected")
	}
	root := t.TempDir()
	relDir := filepath.Join(root, ".aieyra-updates", "r1")
	if err := os.MkdirAll(filepath.Join(relDir, "candidate"), 0700); err != nil {
		t.Fatal(err)
	}
	planFile := filepath.Join(relDir, "apply.json")

	writePlan := func(p updatePlan) {
		t.Helper()
		b, err := json.Marshal(p)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(planFile, b, 0600); err != nil {
			t.Fatal(err)
		}
	}

	// Non-hex 64-byte SHA256 must fail
	writePlan(updatePlan{
		Schema:    1,
		Root:      root,
		Candidate: filepath.Join(relDir, "candidate"),
		Release:   "r1",
		Files:     map[string]updateFile{"README.md": {SHA256: strings.Repeat("Z", 64), Size: 4}},
		Config:    filepath.Join(root, "config.json"),
		Workdir:   root,
		Phase:     "ready",
	})
	if _, err := loadUpdatePlan(planFile); err == nil {
		t.Fatal("non-hex SHA256 must be rejected")
	}

	// UNC Config path must fail
	writePlan(updatePlan{
		Schema:    1,
		Root:      root,
		Candidate: filepath.Join(relDir, "candidate"),
		Release:   "r1",
		Files:     map[string]updateFile{"README.md": {SHA256: strings.Repeat("a", 64), Size: 4}},
		Config:    `\\evil.invalid\share\config.json`,
		Workdir:   root,
		Phase:     "ready",
	})
	if _, err := loadUpdatePlan(planFile); err == nil {
		t.Fatal("UNC config path inside plan must be rejected")
	}

	// Positive counterexample: clean plan loads
	writePlan(updatePlan{
		Schema:    1,
		Root:      root,
		Candidate: filepath.Join(relDir, "candidate"),
		Release:   "r1",
		Files:     map[string]updateFile{"README.md": {SHA256: strings.Repeat("a", 64), Size: 4}},
		Config:    filepath.Join(root, "config.json"),
		Workdir:   root,
		Phase:     "ready",
	})
	if _, err := loadUpdatePlan(planFile); err != nil {
		t.Fatalf("clean plan should load, got %v", err)
	}
}

func TestWave86RecoverTerminalUpdateRejectsNonRegularReceipt(t *testing.T) {
	root := t.TempDir()
	updatesDir := filepath.Join(root, ".aieyra-updates")
	if err := os.MkdirAll(updatesDir, 0700); err != nil {
		t.Fatal(err)
	}
	// Placing a directory at transaction.json must be rejected by readUpdateJSONFile (non-regular target).
	txPath := filepath.Join(updatesDir, "transaction.json")
	if err := os.Mkdir(txPath, 0700); err != nil {
		t.Fatal(err)
	}
	marker := filepath.Join(updatesDir, "pending.json")
	if err := os.WriteFile(marker, []byte(`{}`), 0600); err != nil {
		t.Fatal(err)
	}
	err := recoverTerminalUpdate(updatePlan{Root: root, Release: "r1", Phase: "rolled_back"}, filepath.Join(updatesDir, "r1", "apply.json"), marker)
	if err == nil {
		t.Fatal("recoverTerminalUpdate must reject non-regular transaction.json")
	}
}
