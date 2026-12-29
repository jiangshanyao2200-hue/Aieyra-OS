package host

import (
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestStage127UnsafeUpdatePathsAndExtendedReservedNames(t *testing.T) {
	for _, bad := range []string{
		`\\127.0.0.1\c$\apply.json`,
		`//127.0.0.1/c$/apply.json`,
		`\/127.0.0.1\c$\apply.json`,
		`/\127.0.0.1\c$\apply.json`,
		`\??\UNC\127.0.0.1\c$\apply.json`,
		`/??/C:/Windows`,
		"C:\\tmp\x00evil",
	} {
		if !isUnsafeUpdatePath(bad) {
			t.Fatalf("expected isUnsafeUpdatePath(%q) == true", bad)
		}
		if err := ProbeManagedUpdate(bad); err == nil {
			t.Fatalf("expected ProbeManagedUpdate(%q) to fail", bad)
		}
		if err := RecoverUpdatePlan(bad, 1); err == nil {
			t.Fatalf("expected RecoverUpdatePlan(%q) to fail pre-validation", bad)
		}
	}

	root := t.TempDir()
	for _, badName := range []string{
		"Core/CONIN$",
		"Core/CONOUT$.txt",
		"Core/COM\u00b9.go",
		"Core/LPT\u00b2.txt",
		"Core/CON .txt",
		"Core/NUL  .json",
	} {
		if _, err := updatePath(root, badName); err == nil {
			t.Fatalf("expected updatePath(%q) to reject extended Windows reserved device name", badName)
		}
	}
}

func TestStage127InstallDirectoryAndConfigGUIEnvWindows(t *testing.T) {
	if runtime.GOOS != "windows" {
		t.Skip("windows-only host checks")
	}
	for _, bad := range []string{
		`\/127.0.0.1\c$\install`,
		`/\127.0.0.1\c$\install`,
		`\??\C:\install`,
		`/??/C:/install`,
	} {
		if _, err := installDirectory(bad); err == nil {
			t.Fatalf("expected installDirectory(%q) to fail", bad)
		}
	}
	validTarget := filepath.Join(t.TempDir(), "fresh-sub", "install")
	if got, err := installDirectory(validTarget); err != nil || !strings.EqualFold(got, validTarget) {
		t.Fatalf("expected valid top-down installDirectory(%q) to succeed, got %q err=%v", validTarget, got, err)
	}

	// Empty SystemRoot must fail cleanly instead of invoking relative powershell.exe.
	t.Setenv("SystemRoot", "")
	if err := installShortcuts(t.TempDir(), ""); err == nil {
		t.Fatalf("expected installShortcuts with empty SystemRoot to fail")
	}

	// filterConfigGUIEnv must strip ELECTRON_RUN_AS_NODE case-insensitively.
	filtered := filterConfigGUIEnv([]string{"PATH=C:\\Windows", "ELECTRON_RUN_AS_NODE=1", "electron_run_as_node=true", "KEEP=yes"})
	joined := strings.Join(filtered, "\n")
	if strings.Contains(strings.ToLower(joined), "electron_run_as_node") {
		t.Fatalf("ELECTRON_RUN_AS_NODE leaked into ConfigGUI env: %v", filtered)
	}
	if !strings.Contains(joined, "KEEP=yes") {
		t.Fatalf("unrelated env dropped: %v", filtered)
	}
}
