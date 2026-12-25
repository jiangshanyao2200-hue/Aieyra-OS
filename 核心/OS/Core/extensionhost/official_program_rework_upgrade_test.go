// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/extensionhost/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestCodingAndSurfaceUpgrade; TestOfficialFusedToolBindings; TestOfficialProgramReworkPreviousPackages
// Impact: python -B scripts/code-atlas.py show Core/extensionhost/official_program_rework_upgrade_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package extensionhost

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"github.com/aieyra/aieyra-os/CORE/modules"
)

// A previous desktop's isolated package registry supplies the exact public
// objects. The release rehearsal never opens an active user's registry.
func TestCodingAndSurfaceUpgrade(t *testing.T) {
	objects := os.Getenv("AIEYRA_PRIOR_DESKTOP_OBJECTS")
	if objects == "" {
		t.Skip("requires the prior desktop's isolated public package objects")
	}
	for _, entry := range []struct{ name, digest, file string }{
		{"cota", "224461bb51876d6a9c33856c413b266e4a3e8eb44448d1bfc973ee39dee54afd", ""},
		{"vaya", "47c5dbd2925b04b2aee23a867a9762f1cd81cb27fbe199f8512486f021c5e58a", ""},
		{"coding", "dd7f6335098759a79025e39218d5f4a86d0698cea7ca2abd032172bc2707a3b7", "ui/coding.mjs"},
		{"center", "7daae6b3ff9e7ab85e63e05bea157d786a6de336ab8f53887828dd15a6f7e3e5", "ui/center.mjs"},
		{"browser", "1d5cc7090e562866958db91d49199639a6f55b36b75f365d76d02edc9f722d41", "ui/browser-shell.css"},
	} {
		t.Run(entry.name, func(t *testing.T) {
			prior, err := modules.Load(context.Background(), filepath.Join(objects, entry.digest))
			if err != nil || prior.Digest != entry.digest || prior.Manifest.ID != "aieyra."+entry.name {
				t.Fatalf("prior object does not match the release: %v", err)
			}
			if entry.file == "" {
				assertOfficialEyraRetainsBindings(t, prior)
			} else {
				verifyOfficialProgramUpgrade(t, prior, entry.file)
			}
		})
	}
}

// Rehearse against the last public desktop's package objects in disposable profiles.
func TestOfficialFusedToolBindings(t *testing.T) {
	objects := os.Getenv("AIEYRA_PRE_FUSION_OBJECTS")
	if objects == "" {
		t.Skip("requires pre-fusion public package objects")
	}
	for _, row := range []struct{ id, digest string }{
		{"aieyra.eyra", "ba8137049e5af15459024f472783accf725a97dfa1a7eeaf81a27aaf001b8e2f"},
		{"aieyra.servers", "3287a02bf17ab8a1d1f3460175bd87f25424e00555ef66840ac8e67668bc251e"},
	} {
		t.Run(row.id, func(t *testing.T) {
			prior, err := modules.Load(context.Background(), filepath.Join(objects, row.digest))
			if err != nil || prior.Digest != row.digest || prior.Manifest.ID != row.id {
				t.Fatalf("pre-fusion fixture differs from the shipped package: %v", err)
			}
			if row.id == "aieyra.eyra" {
				assertOfficialEyraRetainsBindings(t, prior)
			} else {
				verifyOfficialProgramUpgrade(t, prior, "service.cjs")
			}
		})
	}
}

// The release rehearsal consumes exact prior public bytes from the external
// evidence directory. It never opens a user's registry or conversations.
func TestOfficialProgramReworkPreviousPackages(t *testing.T) {
	root := os.Getenv("AIEYRA_PREVIOUS_PROGRAM_PACKAGES")
	if root == "" {
		t.Skip("exact prior packages supplied by the release rehearsal")
	}
	for _, name := range []string{"coding", "workspace", "browser"} {
		t.Run(name, func(t *testing.T) {
			dir := filepath.Join(root, name)
			raw, err := os.ReadFile(filepath.Join(dir, "manifest.json"))
			if err != nil {
				t.Fatal(err)
			}
			var manifest struct {
				Files map[string]json.RawMessage `json:"files"`
			}
			if err = json.Unmarshal(raw, &manifest); err != nil {
				t.Fatal(err)
			}
			files := map[string][]byte{"manifest.json": raw}
			for file := range manifest.Files {
				files[file], err = os.ReadFile(filepath.Join(dir, filepath.FromSlash(file)))
				if err != nil {
					t.Fatal(err)
				}
			}
			prior, err := modules.FromFiles(files)
			if err != nil {
				t.Fatal(err)
			}
			if prior.Manifest.ID != "aieyra."+name {
				t.Fatal("unexpected prior identity")
			}
			entry := "service.cjs"
			if name == "browser" {
				entry = "service/browser-runtime.cjs"
			}
			verifyOfficialProgramUpgrade(t, prior, entry)
		})
	}
}
