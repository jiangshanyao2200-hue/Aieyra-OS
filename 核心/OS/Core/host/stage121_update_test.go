package host

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStage121FilterUpdateEnvStripsShadowAndInjectionVars(t *testing.T) {
	base := []string{
		"PATH=/usr/bin",
		"AIEYRA_UPDATE_HEALTH=http://127.0.0.1:9999/tok",
		"AIEYRA_SHADOW_LAUNCHED=1",
		"AIEYRA_INSTALL_EXE=C:\\Old\\Aieyra OS.exe",
		"NODE_OPTIONS=--require=/evil.js",
		"NODE_EXTRA_CA_CERTS=/evil.pem",
		"NODE_TLS_REJECT_UNAUTHORIZED=0",
		"NODE_PATH=/evil/modules",
		"NODE_V8_COVERAGE=/tmp/cov",
		"ELECTRON_RUN_AS_NODE=1",
		"ELECTRON_NO_ASAR=1",
		"ELECTRON_FORCE_IS_PACKAGED=1",
		"ELECTRON_OVERRIDE_DIST_PATH=/tmp/dist",
		"KEEP_ME=ok",
	}
	out := filterUpdateEnv(base, "/safe/root")
	for _, entry := range out {
		k, _, _ := strings.Cut(entry, "=")
		switch strings.ToUpper(k) {
		case "AIEYRA_UPDATE_HEALTH", "AIEYRA_SHADOW_LAUNCHED", "AIEYRA_INSTALL_EXE",
			"NODE_OPTIONS", "NODE_EXTRA_CA_CERTS", "NODE_TLS_REJECT_UNAUTHORIZED",
			"NODE_PATH", "NODE_V8_COVERAGE", "ELECTRON_RUN_AS_NODE", "ELECTRON_NO_ASAR",
			"ELECTRON_FORCE_IS_PACKAGED", "ELECTRON_OVERRIDE_DIST_PATH":
			t.Fatalf("dangerous env var leaked into updated child: %s", entry)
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
		t.Fatalf("expected AIEYRA_ROOT and KEEP_ME preserved: root=%v keep=%v", foundRoot, foundKeep)
	}
}

func TestStage121AssertRegularUpdateExecutableRejectsUNCDirectoryAndHardlink(t *testing.T) {
	if err := assertRegularUpdateExecutable(`\\attacker.invalid\share\update-helper.exe`); err == nil {
		t.Fatal("assertRegularUpdateExecutable accepted UNC path")
	}
	dir := t.TempDir()
	asDir := filepath.Join(dir, "Aieyra OS.exe")
	if err := os.Mkdir(asDir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := assertRegularUpdateExecutable(asDir); err == nil {
		t.Fatal("assertRegularUpdateExecutable accepted directory")
	}

	regular := filepath.Join(dir, "helper.exe")
	if err := os.WriteFile(regular, []byte("exe"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := assertRegularUpdateExecutable(regular); err != nil {
		t.Fatalf("assertRegularUpdateExecutable rejected clean regular file: %v", err)
	}
	// Hardlink must be rejected
	hard := filepath.Join(dir, "helper-hard.exe")
	if err := os.Link(regular, hard); err == nil {
		if err := assertRegularUpdateExecutable(regular); err == nil {
			t.Fatal("assertRegularUpdateExecutable accepted hardlinked executable")
		}
	}

	// ProbeManagedUpdate must reject UNC root immediately before running anything
	if err := ProbeManagedUpdate(`\\attacker.invalid\share\root`); err == nil {
		t.Fatal("ProbeManagedUpdate accepted UNC root")
	}
}
