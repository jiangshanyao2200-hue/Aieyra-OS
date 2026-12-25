// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/host/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: guardSnapshot; TestManagedUpdateGuardNoWrites; TestManagedUpdateGuardLegacyRecovery; TestManagedUpdateGuardTerminal
// Impact: python -B scripts/code-atlas.py show Core/host/managed_update_guard_windows_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

//go:build windows

package host

import (
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func guardSnapshot(t *testing.T, root string) map[string]string {
	t.Helper()
	entries := map[string]string{}
	err := filepath.WalkDir(root, func(name string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		// Read current handle metadata rather than stale directory entries.
		f, err := os.Open(name)
		if err != nil {
			return err
		}
		info, err := f.Stat()
		f.Close()
		if err != nil {
			return err
		}
		var data []byte
		if !d.IsDir() {
			data, err = os.ReadFile(name)
			if err != nil {
				return err
			}
		}
		entries[name] = fmt.Sprintf("%d %x", info.ModTime().UnixNano(), data)
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	return entries
}

func TestManagedUpdateGuardNoWrites(t *testing.T) {
	p, file := testUpdatePlan(t)
	before := guardSnapshot(t, p.Root)
	_, release, err := waitUpdateParent(os.Getpid(), file)
	if err != nil {
		t.Fatal(err)
	}
	defer release()
	_, otherFile := testUpdatePlan(t)
	_, otherRelease, err := waitUpdateParent(os.Getpid(), otherFile)
	if err != nil {
		t.Fatal("unrelated installation blocked", err)
	}
	otherRelease()
	if err := RunManagedUpdate(file, os.Getpid()); err == nil || err.Error() != "another update helper is active" {
		t.Fatal("second apply should fail before writing", err)
	}
	if !reflect.DeepEqual(before, guardSnapshot(t, p.Root)) {
		t.Fatal("a blocked helper wrote to the installation")
	}
}

func TestManagedUpdateGuardLegacyRecovery(t *testing.T) {
	p, file := testUpdatePlan(t)
	p = cycleApply(t, p, file)
	before := guardSnapshot(t, p.Root)
	_, release, err := waitUpdateParent(os.Getpid(), file)
	if err != nil {
		t.Fatal(err)
	}
	failed := RecoverUpdatePlan(file, os.Getpid())
	release()
	if failed == nil || failed.Error() != "another update helper is active" {
		t.Fatal("recovery should not overtake an active helper", failed)
	}
	if !reflect.DeepEqual(before, guardSnapshot(t, p.Root)) {
		t.Fatal("blocked recovery changed the partial update")
	}
	// No new marker fields, lock-file removal or manual lease expiry is needed.
	_, again, err := waitUpdateParent(os.Getpid(), file)
	if err != nil {
		t.Fatal("recovery guard did not release", err)
	}
	defer again()
	cycleRollback(t, cycleLoad(t, file), file)
	if _, err := os.Stat(filepath.Join(p.Root, ".aieyra-updates", "pending.json")); !os.IsNotExist(err) {
		t.Fatal("legacy marker still pending", err)
	}
}

func TestManagedUpdateGuardTerminal(t *testing.T) {
	p, file, _, _ := terminalUpdateFixture(t, "committed")
	before := guardSnapshot(t, p.Root)
	_, release, err := waitUpdateParent(os.Getpid(), file)
	if err != nil {
		t.Fatal(err)
	}
	launched, blocked := RecoverManagedUpdate(p.Root)
	release()
	if launched || blocked == nil {
		t.Error("attempted terminal recovery during another handoff", launched, blocked)
	}
	if !reflect.DeepEqual(before, guardSnapshot(t, p.Root)) {
		t.Fatal("blocked terminal recovery wrote a receipt or removed the pending marker")
	}
	if launched, err := RecoverManagedUpdate(p.Root); launched || err != nil {
		t.Fatal("terminal recovery after release failed", launched, err)
	}
}
