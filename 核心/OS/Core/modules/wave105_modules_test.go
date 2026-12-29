package modules

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWave105GrantedRejectsDuplicatesAndEnableStoresCanonicalGrants(t *testing.T) {
	m := Manifest{
		Permissions: []Permission{
			{Capability: "network.https", Scope: "https://api.example.com", Reason: "API"},
		},
	}
	dup := []Permission{
		{Capability: "network.https", Scope: "https://api.example.com", Reason: "API"},
		{Capability: "network.https", Scope: "https://api.example.com", Reason: strings.Repeat("bloat", 100)},
	}
	if err := granted(m, dup); err == nil {
		t.Fatal("granted accepted duplicate permission entries")
	}
	if err := granted(m, []Permission{{Capability: "network.https", Scope: "https://api.example.com"}}); err != nil {
		t.Fatalf("granted rejected exact matching permission: %v", err)
	}
}

func TestWave105LoadDirWalksOpenRootCleanly(t *testing.T) {
	dir := t.TempDir()
	entryBytes := []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0"}`)
	sum := sha256.Sum256(entryBytes)
	manifestBytes, err := json.Marshal(map[string]any{
		"schema":       "aieyra.mod/1",
		"id":           "example.w105",
		"kind":         "theme",
		"name":         "Wave105",
		"summary":      "Test OpenRoot WalkDir",
		"version":      "1.0.0",
		"publisher":    "example",
		"license":      "MIT",
		"contracts":    map[string]string{"core": "^1.0.0", "theme": "^1.4.0"},
		"capabilities": []string{},
		"clients":      []string{"desktop"},
		"platforms":    []string{"any"},
		"dependencies": []any{},
		"entrypoints":  map[string]string{"theme": "theme/theme.json"},
		"permissions":  []any{},
		"data":         map[string]any{"schema": 1, "uninstall": "retain"},
		"files": map[string]any{
			"theme/theme.json": map[string]any{"sha256": hex.EncodeToString(sum[:]), "size": len(entryBytes)},
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(dir, "theme"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "theme", "theme.json"), entryBytes, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "manifest.json"), manifestBytes, 0600); err != nil {
		t.Fatal(err)
	}
	pkg, err := Load(context.Background(), dir)
	if err != nil {
		t.Fatalf("Load via OpenRoot fs.WalkDir failed: %v", err)
	}
	if pkg.Manifest.ID != "example.w105" || string(pkg.Files["theme/theme.json"]) != string(entryBytes) {
		t.Fatalf("unexpected loaded package: %+v", pkg.Manifest)
	}
}
