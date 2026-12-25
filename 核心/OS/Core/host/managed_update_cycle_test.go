// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/host/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: cycleWrite; cycleLoad; cycleApply; cycleRollback; TestManagedUpdateCycleRetry; TestManagedUpdateCycleInterruptedBackup; TestManagedUpdateCycleStalePlan; TestManagedUpdateCyclePending; TestManagedUpdateCycleBackupScope; TestManagedUpdateCycleLaterEdit; TestManagedUpdateCycleNextRelease
// Impact: python -B scripts/code-atlas.py show Core/host/managed_update_cycle_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package host

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func cycleWrite(t *testing.T, base, name, content string) updateFile {
	t.Helper()
	file := filepath.Join(base, name)
	if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte(content), 0600); err != nil {
		t.Fatal(err)
	}
	digest, err := updateDigest(file)
	if err != nil {
		t.Fatal(err)
	}
	return digest
}

func cycleLoad(t *testing.T, file string) updatePlan {
	t.Helper()
	p, err := loadUpdatePlan(file)
	if err != nil {
		t.Fatal(err)
	}
	return p
}

func cycleApply(t *testing.T, p updatePlan, file string) updatePlan {
	t.Helper()
	if err := prepareUpdateBackup(&p, file); err != nil {
		t.Fatal(err)
	}
	marker := filepath.Join(p.Root, ".aieyra-updates", "pending.json")
	if err := writeUpdateJSON(marker, map[string]string{"plan": file}); err != nil {
		t.Fatal(err)
	}
	if err := applyUpdateFiles(&p, file); err != nil {
		t.Fatal(err)
	}
	return cycleLoad(t, file)
}

func cycleRollback(t *testing.T, p updatePlan, file string) {
	t.Helper()
	p.Reason = "test rollback"
	if err := rollbackUpdate(&p, file); err != nil {
		t.Fatal(err)
	}
	if err := finishUpdate(p, filepath.Join(p.Root, ".aieyra-updates", "pending.json")); err != nil {
		t.Fatal(err)
	}
	if err := checkUpdateFiles(p.Root, p.Previous); err != nil {
		t.Fatal(err)
	}
}

func TestManagedUpdateCycleRetry(t *testing.T) {
	const name = "Client/Desktop/a.cjs"
	for _, mode := range []string{"unchanged", "reviewedEdit", "editedBackup", "unreviewedEdit"} {
		t.Run(mode, func(t *testing.T) {
			initial, file := testUpdatePlan(t)
			cycleRollback(t, cycleApply(t, cycleLoad(t, file), file), file)
			backup := filepath.Join(filepath.Dir(file), "backup")
			saved := initial.Previous[name]
			current := saved
			switch mode {
			case "reviewedEdit", "unreviewedEdit":
				current = cycleWrite(t, initial.Root, name, "new local work after rollback")
				if mode == "reviewedEdit" {
					initial.Previous[name] = current
				}
			case "editedBackup":
				saved = cycleWrite(t, backup, name, "local copy retained after rollback")
			}
			// A fresh desktop authorization reuses release/apply.json with a new inventory.
			if err := writeUpdateJSON(file, initial); err != nil {
				t.Fatal(err)
			}
			p := cycleLoad(t, file)
			if mode == "unreviewedEdit" {
				if err := prepareUpdateBackup(&p, file); err == nil {
					t.Fatal("accepted stale review")
				}
			} else {
				cycleRollback(t, cycleApply(t, p, file), file)
			}
			if got, err := updateDigest(filepath.Join(backup, name)); err != nil || got != saved {
				t.Error("first backup overwritten during same-release retry", err)
			}
			if got, err := updateDigest(filepath.Join(p.Root, name)); err != nil || got != current {
				t.Error("retry rollback lost the later original", err)
			}
		})
	}
}

func TestManagedUpdateCycleInterruptedBackup(t *testing.T) {
	initial, file := testUpdatePlan(t)
	// Simulate a stop after one backup file and before the prepared journal.
	const name = "Core/deleted.txt"
	backup := filepath.Join(filepath.Dir(file), "backup")
	saved := cycleWrite(t, backup, name, "previous")
	initial.Previous[name] = cycleWrite(t, initial.Root, name, "later reviewed change")
	if err := writeUpdateJSON(file, initial); err != nil {
		t.Fatal(err)
	}
	cycleRollback(t, cycleApply(t, cycleLoad(t, file), file), file)
	if got, err := updateDigest(filepath.Join(backup, name)); err != nil || got != saved {
		t.Fatal("partial backup overwritten at retry", err)
	}
}

func TestManagedUpdateCycleStalePlan(t *testing.T) {
	_, file := testUpdatePlan(t)
	waiting := cycleLoad(t, file)
	cycleRollback(t, cycleApply(t, cycleLoad(t, file), file), file)
	if got := cycleLoad(t, file).Phase; got != "rolled_back" {
		t.Fatal(got)
	}
	// A new helper would reread phase. A second helper that already read ready
	// reaches backup preparation after waiting for the same old parent.
	if err := prepareUpdateBackup(&waiting, file); err == nil {
		t.Error("pre-wait snapshot reused after completed rollback")
	}
	if got := cycleLoad(t, file).Phase; got != "rolled_back" {
		t.Error("stale helper changed the terminal plan to", got)
	}
}

func TestManagedUpdateCyclePending(t *testing.T) {
	p, file := testUpdatePlan(t)
	marker := filepath.Join(p.Root, ".aieyra-updates", "pending.json")
	if err := writeUpdateJSON(marker, map[string]string{"plan": filepath.Join(filepath.Dir(marker), "older", "apply.json")}); err != nil {
		t.Fatal(err)
	}
	before, err := os.ReadFile(marker)
	if err != nil {
		t.Fatal(err)
	}
	if err := prepareUpdateBackup(&p, file); err == nil {
		t.Error("started while another recovery is pending")
	}
	if got := cycleLoad(t, file).Phase; got != "ready" {
		t.Error("mutated blocked plan", got)
	}
	if _, err := os.Stat(filepath.Join(filepath.Dir(file), "backup")); !os.IsNotExist(err) {
		t.Error("backup created while pending", err)
	}
	after, err := os.ReadFile(marker)
	if err != nil || string(before) != string(after) {
		t.Error("changed existing pending marker", err)
	}
}

func TestManagedUpdateCycleBackupScope(t *testing.T) {
	_, file := testUpdatePlan(t)
	body, err := os.ReadFile(file)
	if err != nil {
		t.Fatal(err)
	}
	var plan map[string]any
	if err := json.Unmarshal(body, &plan); err != nil {
		t.Fatal(err)
	}
	for _, test := range []struct{ phase, backup string }{
		{"ready", "backup-123"}, {"prepared", "../backup-123"}, {"applying", "candidate"}, {"starting", "backup-123/other"},
	} {
		plan["phase"], plan["backup"] = test.phase, test.backup
		if err := writeUpdateJSON(file, plan); err != nil {
			t.Fatal(err)
		}
		if _, err := loadUpdatePlan(file); err == nil {
			t.Error("accepted invalid backup", test)
		}
	}
}

func TestManagedUpdateCycleLaterEdit(t *testing.T) {
	const name = "Client/Desktop/a.cjs"
	initial, file := testUpdatePlan(t)
	cycleRollback(t, cycleApply(t, cycleLoad(t, file), file), file)
	if err := writeUpdateJSON(file, initial); err != nil {
		t.Fatal(err)
	}
	second := cycleApply(t, cycleLoad(t, file), file)
	edit := cycleWrite(t, second.Root, name, "later work after retry interruption")
	if err := rollbackUpdate(&second, file); err == nil {
		t.Fatal("overwrote a later edit during retry recovery")
	}
	if got, err := updateDigest(filepath.Join(second.Root, name)); err != nil || got != edit {
		t.Fatal("lost later edit", err)
	}
	if _, err := os.Stat(filepath.Join(second.Root, ".aieyra-updates", "pending.json")); err != nil {
		t.Fatal("lost recovery marker", err)
	}
}

func TestManagedUpdateCycleNextRelease(t *testing.T) {
	initial, file := testUpdatePlan(t)
	first := cycleApply(t, initial, file)
	first.Phase = "committed"
	first.Reason = "fixture committed"
	if err := writeUpdateJSON(file, first); err != nil {
		t.Fatal(err)
	}
	if err := finishUpdate(first, filepath.Join(first.Root, ".aieyra-updates", "pending.json")); err != nil {
		t.Fatal(err)
	}
	next := initial
	next.Release = "next"
	next.Sequence++
	next.Candidate = filepath.Join(next.Root, ".aieyra-updates", next.Release, "candidate")
	next.Previous = first.Files
	next.Files = map[string]updateFile{}
	for name := range next.Previous {
		next.Files[name] = cycleWrite(t, next.Candidate, name, "next "+name)
	}
	nextFile := filepath.Join(filepath.Dir(next.Candidate), "apply.json")
	if err := writeUpdateJSON(nextFile, next); err != nil {
		t.Fatal(err)
	}
	cycleRollback(t, cycleApply(t, cycleLoad(t, nextFile), nextFile), nextFile)
	if err := checkUpdateFiles(filepath.Join(filepath.Dir(file), "backup"), previousChangedFiles(first)); err != nil {
		t.Fatal("first release backup lost", err)
	}
	if err := checkUpdateFiles(filepath.Join(filepath.Dir(nextFile), "backup"), previousChangedFiles(next)); err != nil {
		t.Fatal("second release backup lost", err)
	}
	if err := checkUpdateFiles(initial.Root, first.Files); err != nil {
		t.Fatal("rollback should return to first release", err)
	}
}
