//go:build windows

package host

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"golang.org/x/sys/windows"
)

func TestClaimUpdateStoreRequiresSharedGuard(t *testing.T) {
	store := t.TempDir()
	orig := createUpdateMutexFn
	t.Cleanup(func() { createUpdateMutexFn = orig })

	func() {
		release, err := claimUpdateStore(store)
		if err != nil {
			t.Fatal(err)
		}
		defer release()
		if second, err := claimUpdateStore(store); err == nil || err.Error() != "another update helper is active" {
			if second != nil {
				second()
			}
			t.Fatalf("expected an active writer, got %v", err)
		}

		// One writer can still own the shared object when a different caller
		// cannot open it. A session-local guard would admit that second writer.
		for _, failure := range []error{windows.ERROR_ACCESS_DENIED, windows.ERROR_INVALID_NAME} {
			var tried []string
			createUpdateMutexFn = func(name string) (windows.Handle, error) {
				tried = append(tried, name)
				if strings.HasPrefix(name, "Global\\") {
					return 0, failure
				}
				return orig(name)
			}
			second, err := claimUpdateStore(store)
			if second != nil {
				second()
				t.Fatal("admitted another writer under a different guard")
			}
			if !errors.Is(err, failure) || len(tried) != 1 || !strings.HasPrefix(tried[0], "Global\\AieyraManagedUpdate-") {
				t.Fatalf("expected only the shared guard and %v, got %v, %v", failure, tried, err)
			}
		}
	}()
	createUpdateMutexFn = orig
	release, err := claimUpdateStore(store)
	if err != nil {
		t.Fatalf("store remained locked after release: %v", err)
	}
	release()
}

func TestManagedUpdateRejectsNTFSJunctions(t *testing.T) {
	outside := t.TempDir()
	if err := os.WriteFile(filepath.Join(outside, "victim.txt"), []byte("keep"), 0600); err != nil {
		t.Fatal(err)
	}

	root := t.TempDir()
	coreJunction := filepath.Join(root, "Core")
	if out, err := exec.Command("cmd.exe", "/c", "mklink", "/J", coreJunction, outside).CombinedOutput(); err != nil {
		t.Skipf("mklink /J unavailable: %v (%s)", err, out)
	}
	t.Cleanup(func() { _ = os.Remove(coreJunction) })

	if _, err := updatePath(root, "Core/victim.txt"); err == nil {
		t.Fatal("updatePath allowed Windows NTFS directory junction")
	}

	// Junction at .aieyra-updates store must be rejected by claimUpdateStore, loadUpdatePlan, and recoverPendingUpdate.
	storeJunction := filepath.Join(root, ".aieyra-updates")
	if out, err := exec.Command("cmd.exe", "/c", "mklink", "/J", storeJunction, outside).CombinedOutput(); err != nil {
		t.Skipf("mklink /J unavailable: %v (%s)", err, out)
	}
	t.Cleanup(func() { _ = os.Remove(storeJunction) })

	if release, err := claimUpdateStore(storeJunction); err == nil {
		release()
		t.Fatal("claimUpdateStore accepted Windows NTFS directory junction")
	}
	if _, err := recoverPendingUpdate(filepath.Join(storeJunction, "pending.json")); err == nil {
		t.Fatal("recoverPendingUpdate accepted junctioned update store")
	}
	if _, err := loadUpdatePlan(filepath.Join(storeJunction, "r1", "apply.json")); err == nil {
		t.Fatal("loadUpdatePlan accepted junctioned update store")
	}

	// Counterexample: normal directory passes updatePath and claimUpdateStore.
	normalRoot := t.TempDir()
	if err := os.MkdirAll(filepath.Join(normalRoot, "Core"), 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := updatePath(normalRoot, "Core/ok.txt"); err != nil {
		t.Fatalf("normal directory rejected by updatePath: %v", err)
	}
	normalStore := filepath.Join(normalRoot, ".aieyra-updates")
	if err := os.MkdirAll(normalStore, 0700); err != nil {
		t.Fatal(err)
	}
	rel, err := claimUpdateStore(normalStore)
	if err != nil {
		t.Fatalf("normal update store rejected: %v", err)
	}
	rel()
}
