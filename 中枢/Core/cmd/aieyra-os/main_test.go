package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDemoReceiptOwnership(t *testing.T) {
	root := t.TempDir()
	dir := filepath.Join(root, "aieyra-foreground-42")
	t.Setenv("AIEYRA_DEMO_SCENE", "settings-controls")
	t.Setenv("AIEYRA_DEMO_SCRATCH", root)
	if !runnerOwnsDemoProfile(dir) {
		t.Fatal("the runner must be able to read receipts after desktop exit")
	}
	for _, other := range []string{"", ".", filepath.Dir(root), dir, root + "-other"} {
		t.Setenv("AIEYRA_DEMO_SCRATCH", other)
		if runnerOwnsDemoProfile(dir) {
			t.Fatalf("unexpected ownership by %q", other)
		}
	}
	t.Setenv("AIEYRA_DEMO_SCRATCH", root)
	t.Setenv("AIEYRA_DEMO_SCENE", "")
	if runnerOwnsDemoProfile(dir) {
		t.Fatal("standalone demos must retain their own cleanup")
	}
}

func TestRunArgsDispatchesManagedUpdateMaintenanceFlags(t *testing.T) {
	// Maintenance flags must be dispatched to host.RunDesktopMaintenance BEFORE flag.Parse,
	// so they never fail with "flag provided but not defined".
	for _, args := range [][]string{
		{"-update-probe", ""},
		{"-apply-update", ""},
		{"-recover-update", ""},
		{"-update-probe", "missing-candidate.json", "-apply-update", "other.json"},
	} {
		err := runArgs(args)
		if err == nil {
			t.Fatalf("expected maintenance validation error for %v", args)
		}
		if strings.Contains(err.Error(), "flag provided but not defined") {
			t.Fatalf("maintenance flag fell through to flag.Parse for %v: %v", args, err)
		}
	}
}

func TestRunArgsAcceptsManagedUpdateRelaunchFlags(t *testing.T) {
	// -config and -workdir passed by host.launchUpdated must be accepted without flag-parse failure.
	if err := runArgs([]string{"-config", "C:\\tmp\\config.json", "-workdir", "C:\\tmp\\work", "-version"}); err != nil {
		t.Fatalf("managed update relaunch flags rejected: %v", err)
	}
}

func TestLauncherEntryAndDefaultsRejectDirectoriesAndOversizedFiles(t *testing.T) {
	dir := t.TempDir()
	entryDir := filepath.Join(dir, "main.cjs")
	if err := os.Mkdir(entryDir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := checkDesktopEntry(entryDir); err == nil {
		t.Fatal("checkDesktopEntry accepted directory")
	}
	validEntry := filepath.Join(dir, "ok.cjs")
	if err := os.WriteFile(validEntry, []byte("ok"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := checkDesktopEntry(validEntry); err != nil {
		t.Fatalf("checkDesktopEntry rejected regular file: %v", err)
	}
	bigFile := filepath.Join(dir, "big.json")
	if err := os.WriteFile(bigFile, make([]byte, 2048), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := readBoundedRegularFile(bigFile, 1024); err == nil {
		t.Fatal("readBoundedRegularFile accepted oversized file")
	}
	for _, bad := range []string{`\\127.0.0.1\c$\main.cjs`, `//127.0.0.1/share/main.cjs`, validEntry + "\x00", validEntry + "\n"} {
		if err := checkDesktopEntry(bad); err == nil {
			t.Fatalf("checkDesktopEntry accepted unsafe path %q", bad)
		}
		if _, err := readBoundedRegularFile(bad, 1024); err == nil {
			t.Fatalf("readBoundedRegularFile accepted unsafe path %q", bad)
		}
	}
}
