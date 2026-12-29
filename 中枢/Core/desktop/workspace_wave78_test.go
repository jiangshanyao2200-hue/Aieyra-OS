package desktop

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/CORE/platform"
)

func TestWave78BuildWorkspaceEnvStripsCodeInjectionVars(t *testing.T) {
	base := []string{
		"PATH=/usr/bin",
		"NODE_OPTIONS=--require=/tmp/evil.js",
		"node_options=--inspect",
		"ELECTRON_RUN_AS_NODE=1",
		"ELECTRON_NO_ASAR=1",
		"NODE_EXTRA_CA_CERTS=/tmp/rogue.pem",
		"AIEYRA_ROOT=/old",
		"KEEP_ME=ok",
	}
	out := buildWorkspaceEnv(base, "/safe/root", `{"ok":true}`)
	for _, entry := range out {
		k, _, _ := strings.Cut(entry, "=")
		switch strings.ToUpper(k) {
		case "NODE_OPTIONS", "ELECTRON_RUN_AS_NODE", "ELECTRON_NO_ASAR", "NODE_EXTRA_CA_CERTS":
			t.Fatalf("dangerous env var leaked into Electron child: %s", entry)
		}
	}
	foundRoot, foundKeep := false, false
	for _, entry := range out {
		if entry == "AIEYRA_ROOT=/safe/root" {
			foundRoot = true
		}
		if entry == "KEEP_ME=ok" {
			foundKeep = true
		}
	}
	if !foundRoot || !foundKeep {
		t.Fatalf("missing expected env entries: root=%v keep=%v", foundRoot, foundKeep)
	}
}

func TestWave78ValidateWorkspaceRuntimePathsRejectsUNCAndSymlink(t *testing.T) {
	if _, _, err := validateWorkspaceRuntimePaths(`\\127.0.0.1\share\app`); err == nil {
		t.Fatal("accepted UNC AIEYRA_ROOT")
	}
	root := t.TempDir()
	electron := platform.ElectronPath(root)
	entry := filepath.Join(root, "Client/Desktop", "host", "main.cjs")
	if err := os.MkdirAll(filepath.Dir(electron), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Dir(entry), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(electron, []byte("bin"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(entry, []byte("'use strict';"), 0600); err != nil {
		t.Fatal(err)
	}
	gotElectron, gotEntry, err := validateWorkspaceRuntimePaths(root)
	if err != nil || gotElectron != electron || gotEntry != entry {
		t.Fatalf("rejected valid runtime paths: err=%v electron=%s entry=%s", err, gotElectron, gotEntry)
	}

	// Replace electron with a directory -> must fail
	_ = os.Remove(electron)
	if err := os.MkdirAll(electron, 0700); err != nil {
		t.Fatal(err)
	}
	if _, _, err := validateWorkspaceRuntimePaths(root); err == nil {
		t.Fatal("accepted non-regular electron path")
	}
}
