package desktop

import (
	"os"
	"path/filepath"
	"testing"
)

func TestStage138ShadowDirectInstallHijackBlocked(t *testing.T) {
	realDir := t.TempDir()
	attackerDir := t.TempDir()
	for _, dir := range []string{realDir, attackerDir} {
		entry := filepath.Join(dir, "核心", "OS", "Client", "Desktop", "host", "main.cjs")
		if err := os.MkdirAll(filepath.Dir(entry), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(entry, []byte("// main"), 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, "Aieyra OS.exe"), []byte("exe"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	t.Setenv(envShadowLaunched, "1")
	t.Setenv(envInstallExe, filepath.Join(attackerDir, "Aieyra OS.exe"))

	// Launching the real installed Aieyra OS.exe directly with attacker AIEYRA_INSTALL_EXE must be rejected!
	if _, _, err := ResolveInstalledExecutable(filepath.Join(realDir, "Aieyra OS.exe")); err == nil {
		t.Fatal("ResolveInstalledExecutable allowed direct-install env hijack to attacker directory")
	}

	// Launching from a real shadow filename inside a separate cache directory still works.
	cacheDir := t.TempDir()
	shadowExe := filepath.Join(cacheDir, "aieyra-os-1111222233334444.exe")
	if err := os.WriteFile(shadowExe, []byte("exe"), 0600); err != nil {
		t.Fatal(err)
	}
	got, shadowed, err := ResolveInstalledExecutable(shadowExe)
	if err != nil || !shadowed || got != filepath.Join(attackerDir, "Aieyra OS.exe") {
		t.Fatalf("legitimate shadow image rejected: got=%q shadowed=%v err=%v", got, shadowed, err)
	}

	// Mixed-slash UNC & NT prefix installExe rejected via storage.IsUnsafeLocalPath.
	for _, bad := range []string{`\/server\share\Aieyra OS.exe`, `/\server\share\Aieyra OS.exe`, `\??\C:\Aieyra OS.exe`, "C:\\bad\t\\Aieyra OS.exe"} {
		t.Setenv(envInstallExe, bad)
		if _, _, err := ResolveInstalledExecutable(shadowExe); err == nil {
			t.Fatalf("ResolveInstalledExecutable accepted unsafe path %q", bad)
		}
	}
}

func TestStage138ShadowRejectsUnsafePathsAndNonShadowCurrentExe(t *testing.T) {
	dir := t.TempDir()
	entry := filepath.Join(dir, "核心", "OS", "Client", "Desktop", "host", "main.cjs")
	if err := os.MkdirAll(filepath.Dir(entry), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(entry, []byte("// main"), 0600); err != nil {
		t.Fatal(err)
	}
	installExe := filepath.Join(dir, "Aieyra OS.exe")
	if err := os.WriteFile(installExe, []byte("exe"), 0600); err != nil {
		t.Fatal(err)
	}
	otherDir := t.TempDir()
	unrelatedExe := filepath.Join(otherDir, "notepad.exe")
	if err := os.WriteFile(unrelatedExe, []byte("other"), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv(envShadowLaunched, "1")
	t.Setenv(envInstallExe, installExe)
	if _, _, err := ResolveInstalledExecutable(unrelatedExe); err == nil {
		t.Fatal("ResolveInstalledExecutable allowed non-shadow executable to redirect to installExe")
	}

	// PrepareShadowExecutable must also reject mixed-slash UNC & NT device paths.
	cache := filepath.Join(dir, "Runtime", "OS")
	for _, bad := range []string{`\/server\share\Aieyra OS.exe`, `\??\C:\Aieyra OS.exe`, filepath.Join(dir, "bad\t.exe")} {
		if _, err := PrepareShadowExecutable(bad, cache, "abcdef0123456789"); err == nil {
			t.Fatalf("PrepareShadowExecutable accepted unsafe sourceExe %q", bad)
		}
		if _, err := PrepareShadowExecutable(installExe, bad, "abcdef0123456789"); err == nil {
			t.Fatalf("PrepareShadowExecutable accepted unsafe cacheDir %q", bad)
		}
	}
}
