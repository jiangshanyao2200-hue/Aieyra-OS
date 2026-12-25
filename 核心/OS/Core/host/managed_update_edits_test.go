// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/host/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestManagedUpdatePreparedBackupRequired; TestManagedUpdateStagedCopyEdit; TestManagedUpdateRecoveryPartialConflict
// Impact: python -B scripts/code-atlas.py show Core/host/managed_update_edits_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package host

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestManagedUpdatePreparedBackupRequired(t *testing.T) {
	for _, name := range []string{"Client/Desktop/a.cjs", "Core/deleted.txt"} {
		t.Run(name, func(t *testing.T) {
			p, file := testUpdatePlan(t)
			if err := prepareUpdateBackup(&p, file); err != nil {
				t.Fatal(err)
			}
			p = cycleLoad(t, file)
			if p.Phase != "prepared" {
				t.Fatal(p.Phase)
			}
			saved := filepath.Join(filepath.Dir(file), "backup", name)
			if err := os.WriteFile(saved, []byte("edited backup"), 0600); err != nil {
				t.Fatal(err)
			}
			if err := applyUpdateFiles(&p, file); err == nil {
				t.Fatal("applied without an intact backup")
			}
			if p.Phase != "prepared" || len(p.Applied) != 0 {
				t.Fatal("started replacement before verifying originals")
			}
			if err := checkUpdateFiles(p.Root, p.Previous); err != nil {
				t.Fatal(err)
			}
			if err := rollbackUpdate(&p, file); err != nil {
				t.Fatal("rollback with no replacements needs no backup", err)
			}
			if got, err := os.ReadFile(saved); err != nil || string(got) != "edited backup" {
				t.Fatal("lost the edited backup", err)
			}
		})
	}
}

func TestManagedUpdateStagedCopyEdit(t *testing.T) {
	const name = "Client/Desktop/a.cjs"
	for _, mode := range []string{"new", "edited", "inPlace", "replaced", "removed"} {
		t.Run(mode, func(t *testing.T) {
			p, _ := testUpdatePlan(t)
			source := filepath.Join(p.Candidate, name)
			target := filepath.Join(p.Root, name)
			_, before, err := inspectUpdateFile(target)
			if err != nil {
				t.Fatal(err)
			}
			switch mode {
			case "new":
				before = nil
			case "edited":
				if err := os.WriteFile(target, []byte("later edit"), 0600); err != nil {
					t.Fatal(err)
				}
			case "inPlace":
				if err := os.WriteFile(target, []byte("alt"), 0600); err != nil {
					t.Fatal(err)
				}
				if err := os.Chtimes(target, before.ModTime(), before.ModTime()); err != nil {
					t.Fatal(err)
				}
				if err := checkUpdateTarget(target, before); err != nil {
					t.Fatal("test requires unchanged metadata", err)
				}
			case "replaced":
				// A save-by-rename can retain both length and timestamp.
				stage := target + ".save"
				if err := os.WriteFile(stage, []byte("alt"), 0600); err != nil {
					t.Fatal(err)
				}
				if err := os.Chtimes(stage, before.ModTime(), before.ModTime()); err != nil {
					t.Fatal(err)
				}
				if err := os.Rename(stage, target); err != nil {
					t.Fatal(err)
				}
			case "removed":
				if err := os.Remove(target); err != nil {
					t.Fatal(err)
				}
			}
			snapshot := updateSnapshot{before, p.Previous[name]}
			if err := copyUpdateFile(source, target, p.Files[name], snapshot); !errors.Is(err, errUpdateTargetChanged) {
				t.Fatal("copy failed to notice local edit", err)
			}
			if mode == "removed" {
				if _, err := os.Stat(target); !os.IsNotExist(err) {
					t.Fatal("recreated deleted file", err)
				}
				return
			}
			if err := removeUpdateFile(target, snapshot); !errors.Is(err, errUpdateTargetChanged) {
				t.Fatal("delete failed to notice local edit", err)
			}
			want := map[string]string{"new": "old", "edited": "later edit", "inPlace": "alt", "replaced": "alt"}[mode]
			if got, err := os.ReadFile(target); err != nil || string(got) != want {
				t.Fatalf("local file changed: %q %v", got, err)
			}
		})
	}
}

func TestManagedUpdateRecoveryPartialConflict(t *testing.T) {
	for _, name := range []string{"Core/added.txt", "Core/deleted.txt"} {
		t.Run(name, func(t *testing.T) {
			p, file := testUpdatePlan(t)
			p = cycleApply(t, p, file)
			target := filepath.Join(p.Root, name)
			if err := os.WriteFile(target, []byte("new local work"), 0600); err != nil {
				t.Fatal(err)
			}
			for attempt := 0; attempt < 2; attempt++ {
				p = cycleLoad(t, file)
				if err := rollbackUpdate(&p, file); err == nil {
					t.Fatal("conflicting rollback marked complete")
				}
				if got, err := os.ReadFile(target); err != nil || string(got) != "new local work" {
					t.Fatal("overwrote edit", err)
				}
				if got, err := os.ReadFile(filepath.Join(p.Root, "Client/Desktop/a.cjs")); err != nil || string(got) != "old" {
					t.Fatal("unrelated earlier replacement was not rolled back", err)
				}
				if _, err := os.Stat(filepath.Join(p.Root, ".aieyra-updates", "pending.json")); err != nil {
					t.Fatal("recovery marker lost", err)
				}
			}
		})
	}
}
