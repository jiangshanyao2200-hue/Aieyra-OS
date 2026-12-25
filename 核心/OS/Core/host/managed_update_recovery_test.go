// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/host/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: terminalUpdateFixture; TestManagedUpdateTerminalReceipt; TestManagedUpdateReceiptRetry; TestManagedUpdateRecoveryBoundToInstallation; TestManagedUpdateRollbackKeepsUntouchedFiles
// Impact: python -B scripts/code-atlas.py show Core/host/managed_update_recovery_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package host

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// Stop after the plan reaches its terminal phase, before the companion receipt.
// Only temporary files are installed. Recovery must not dispatch a helper here.
func terminalUpdateFixture(t *testing.T, phase string) (updatePlan, string, string, string) {
	t.Helper()
	p, file := testUpdatePlan(t)
	store := filepath.Join(p.Root, ".aieyra-updates")
	marker, receipt := filepath.Join(store, "pending.json"), filepath.Join(store, "transaction.json")
	if err := prepareUpdateBackup(&p, file); err != nil {
		t.Fatal(err)
	}
	if err := writeUpdateJSON(marker, map[string]string{"plan": file}); err != nil {
		t.Fatal(err)
	}
	if err := applyUpdateFiles(&p, file); err != nil {
		t.Fatal(err)
	}
	p.Reason = "fixture: " + phase
	if phase == "rolled_back" {
		if err := rollbackUpdate(&p, file); err != nil {
			t.Fatal(err)
		}
	} else {
		p.Phase = phase
		if err := writeUpdateJSON(file, p); err != nil {
			t.Fatal(err)
		}
	}
	return p, file, marker, receipt
}

func TestManagedUpdateTerminalReceipt(t *testing.T) {
	for _, phase := range []string{"committed", "rolled_back"} {
		for _, prior := range []string{"missing", "previousRelease", "retrySameRelease", "alreadyWritten", "legacyRollback"} {
			if prior == "legacyRollback" && phase != "rolled_back" {
				continue
			}
			t.Run(phase+"/"+prior, func(t *testing.T) {
				p, file, marker, receipt := terminalUpdateFixture(t, phase)
				switch prior {
				case "previousRelease", "retrySameRelease":
					release := p.Release
					if prior == "previousRelease" {
						release = "earlier"
					}
					if err := writeUpdateJSON(receipt, map[string]string{"phase": phase, "reason": p.Reason, "release": release, "at": "2000-01-01T00:00:00Z"}); err != nil {
						t.Fatal(err)
					}
					// This receipt precedes the terminal write in a previous attempt.
					old := time.Date(2000, 1, 1, 0, 0, 0, 0, time.UTC)
					if err := os.Chtimes(receipt, old, old); err != nil {
						t.Fatal(err)
					}
				case "alreadyWritten":
					if err := updateReceipt(p); err != nil {
						t.Fatal(err)
					}
					if err := os.Mkdir(receipt+".next", 0700); err != nil {
						t.Fatal(err)
					}
				case "legacyRollback":
					// Older recovery helpers wrote the reason only after saving the plan.
					var old map[string]any
					b, err := os.ReadFile(file)
					if err != nil {
						t.Fatal(err)
					}
					if err := json.Unmarshal(b, &old); err != nil {
						t.Fatal(err)
					}
					delete(old, "receiptAt")
					old["reason"] = ""
					if err := writeUpdateJSON(file, old); err != nil {
						t.Fatal(err)
					}
					p.Reason = "中断的更新已从本地完整备份恢复"
				}
				before, _ := os.ReadFile(receipt)
				if launched, err := RecoverManagedUpdate(p.Root); err != nil || launched {
					t.Fatalf("terminal recovery launched=%v err=%v", launched, err)
				}
				b, err := os.ReadFile(receipt)
				if err != nil {
					t.Fatal("lost terminal receipt", err)
				}
				var got struct {
					Phase, Reason, Release string
					At                     time.Time
				}
				if err := json.Unmarshal(b, &got); err != nil || got.Phase != phase || got.Reason != p.Reason || got.Release != p.Release || got.At.IsZero() || got.At.Year() == 2000 {
					t.Fatalf("wrong terminal receipt %s (%v)", b, err)
				}
				if prior == "alreadyWritten" && !bytes.Equal(before, b) {
					t.Fatal("same receipt has a new identity")
				}
				if _, err := os.Stat(marker); !os.IsNotExist(err) {
					t.Fatal("terminal marker remains", err)
				}
				if launched, err := RecoverManagedUpdate(p.Root); err != nil || launched {
					t.Fatalf("second recovery launched=%v err=%v", launched, err)
				}
				after, err := os.ReadFile(receipt)
				if err != nil || !bytes.Equal(b, after) {
					t.Fatal("replayed an existing receipt", err)
				}
				inventory := p.Files
				if phase == "rolled_back" {
					inventory = p.Previous
				}
				if err := checkUpdateFiles(p.Root, inventory); err != nil {
					t.Fatal(err)
				}
			})
		}
	}
}

func TestManagedUpdateReceiptRetry(t *testing.T) {
	for _, phase := range []string{"committed", "rolled_back"} {
		t.Run(phase, func(t *testing.T) {
			p, _, marker, receipt := terminalUpdateFixture(t, phase)
			if err := os.Mkdir(receipt+".next", 0700); err != nil {
				t.Fatal(err)
			}
			if launched, err := RecoverManagedUpdate(p.Root); err == nil || launched {
				t.Errorf("receipt failure ignored, launched=%v err=%v", launched, err)
			}
			if _, err := os.Stat(marker); err != nil {
				t.Fatal("recovery marker lost after receipt failure", err)
			}
			if err := os.Remove(receipt + ".next"); err != nil {
				t.Fatal(err)
			}
			if launched, err := RecoverManagedUpdate(p.Root); err != nil || launched {
				t.Fatalf("retry launched=%v err=%v", launched, err)
			}
			if _, err := os.Stat(receipt); err != nil {
				t.Fatal(err)
			}
			if _, err := os.Stat(marker); !os.IsNotExist(err) {
				t.Fatal("marker remains after successful retry", err)
			}
		})
	}
}

func TestManagedUpdateRecoveryBoundToInstallation(t *testing.T) {
	first, _, firstMarker, firstReceipt := terminalUpdateFixture(t, "rolled_back")
	_, secondFile, secondMarker, secondReceipt := terminalUpdateFixture(t, "committed")
	if err := writeUpdateJSON(firstMarker, map[string]string{"plan": secondFile}); err != nil {
		t.Fatal(err)
	}
	if launched, err := RecoverManagedUpdate(first.Root); err == nil || launched {
		t.Errorf("accepted another installation, launched=%v err=%v", launched, err)
	}
	for _, path := range []string{firstMarker, secondMarker} {
		if _, err := os.Stat(path); err != nil {
			t.Error("removed another transaction marker", err)
		}
	}
	for _, path := range []string{firstReceipt, secondReceipt} {
		if _, err := os.Stat(path); !os.IsNotExist(err) {
			t.Error("unexpected receipt", err)
		}
	}
}

func TestManagedUpdateRollbackKeepsUntouchedFiles(t *testing.T) {
	p, file := testUpdatePlan(t)
	if err := prepareUpdateBackup(&p, file); err != nil {
		t.Fatal(err)
	}
	name := "Client/Desktop/a.cjs"
	target := filepath.Join(p.Root, name)
	// Intent persisted just before replacement. The old bytes and file are intact.
	p.Applied = []string{name}
	p.Phase = "applying"
	if err := writeUpdateJSON(file, p); err != nil {
		t.Fatal(err)
	}
	old := time.Date(2000, 1, 1, 0, 0, 0, 0, time.UTC)
	if err := os.Chtimes(target, old, old); err != nil {
		t.Fatal(err)
	}
	before, err := os.Stat(target)
	if err != nil {
		t.Fatal(err)
	}
	if err := rollbackUpdate(&p, file); err != nil {
		t.Fatal(err)
	}
	after, err := os.Stat(target)
	if err != nil {
		t.Fatal(err)
	}
	if !before.ModTime().Equal(after.ModTime()) || !os.SameFile(before, after) {
		t.Fatal("replaced original file even though the journaled write had not started")
	}
}
