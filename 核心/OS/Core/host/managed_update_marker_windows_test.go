//go:build windows

package host

import (
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// The fixture contains no executable. Observe the original version's failed
// launch through its joined error without running a real desktop.
func TestManagedUpdateBeforeFirstWrite(t *testing.T) {
	if ready := os.Getenv("AIEYRA_TEST_PARENT_RECEIPT"); ready != "" {
		deadline := time.Now().Add(6 * time.Second)
		for time.Now().Before(deadline) {
			if _, err := os.Stat(ready); err == nil {
				return
			}
			time.Sleep(10 * time.Millisecond)
		}
		t.Fatal("test parent did not see helper receipt")
	}
	for _, mode := range []string{"marker", "marker-receipt", "backup"} {
		t.Run(mode, func(t *testing.T) {
			p, plan := testUpdatePlan(t)
			store := filepath.Dir(filepath.Dir(plan))
			marker := filepath.Join(store, "pending.json")
			receipt := filepath.Join(store, "transaction.json")
			ready := filepath.Join(filepath.Dir(plan), "helper-ready.json")
			if _, err := os.Stat(filepath.Join(p.Root, "Aieyra OS.exe")); !os.IsNotExist(err) {
				t.Fatal("unexpected executable")
			}
			if mode == "backup" {
				if err := os.WriteFile(filepath.Join(p.Candidate, "Client/Desktop/a.cjs"), []byte("changed"), 0600); err != nil {
					t.Fatal(err)
				}
			} else if err := os.Mkdir(marker+".next", 0700); err != nil {
				t.Fatal(err)
			}
			if mode == "marker-receipt" {
				if err := os.Mkdir(receipt+".next", 0700); err != nil {
					t.Fatal(err)
				}
			}
			parent := exec.Command(os.Args[0], "-test.run=^TestManagedUpdateBeforeFirstWrite$")
			parent.Env = append(os.Environ(), "AIEYRA_TEST_PARENT_RECEIPT="+ready)
			hideUpdateProcess(parent)
			if err := parent.Start(); err != nil {
				t.Fatal(err)
			}
			err := RunManagedUpdate(plan, parent.Process.Pid)
			if waitErr := parent.Wait(); waitErr != nil {
				t.Fatal(waitErr)
			}
			if err == nil {
				t.Fatal("interruption treated as success")
			}
			if mode != "backup" && !strings.Contains(err.Error(), "pending.json.next") {
				t.Fatal("missing marker error", err)
			}
			if _, e := os.Stat(marker); !os.IsNotExist(e) {
				t.Fatal("unexpected pending marker", e)
			}
			if e := checkUpdateFiles(p.Root, p.Previous); e != nil {
				t.Fatal(e)
			}
			if _, e := os.Stat(filepath.Join(p.Root, "Core/added.txt")); !os.IsNotExist(e) {
				t.Fatal("candidate already applied", e)
			}
			current, e := loadUpdatePlan(plan)
			if e != nil || len(current.Applied) != 0 {
				t.Fatal("unexpected changes", e)
			}
			if !strings.Contains(err.Error(), "Aieyra OS.exe") || !errors.Is(err, os.ErrNotExist) {
				t.Error("restart attempt not reported", err)
			}
			if mode == "marker-receipt" {
				if !strings.Contains(err.Error(), "transaction.json.next") {
					t.Error("receipt failure hidden", err)
				}
			} else {
				var outcome struct{ Phase, Release, Reason string }
				data, e := os.ReadFile(receipt)
				if e != nil || json.Unmarshal(data, &outcome) != nil || outcome.Phase != "rolled_back" || outcome.Release != p.Release || outcome.Reason == "" {
					t.Error("missing unchanged version receipt", e)
				}
			}
		})
	}
}
