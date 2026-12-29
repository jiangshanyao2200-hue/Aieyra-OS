package tools

import (
	"path/filepath"
	"testing"
)

func TestStage114ShellGuardBlocksSingleArgQuotedCmdAndPwshScripts(t *testing.T) {
	ws := t.TempDir()
	cwd := filepath.Join(ws, "work")
	blocked := []string{
		`cmd /c "rd /s /q C:\Users"`,
		`CMD.EXE /c "rd /s /q C:\Windows"`,
		`cmd /k "rmdir /s /q 'C:\Program Files'"`,
		`cmd /k "rmdir /s /q C:\Users"`,
		`pwsh -Command "Remove-Item -Recurse -Force 'C:\Program Files'"`,
		`POWERSHELL.EXE -c "Remove-Item -Recurse -Force C:\"`,
		`cmd /c rd /s /q "C:\Program Files"`,
	}
	for _, cmd := range blocked {
		if reason := CatastrophicCommand(cmd, cwd, ws); reason == "" {
			t.Fatalf("expected catastrophic command guard to block %q", cmd)
		}
	}
	allowed := []string{
		`cmd /c "echo rd /s /q C:\Users"`,
		`cmd /c rd /s /q .\build`,
		`pwsh -Command "Remove-Item -Recurse -Force ./build"`,
	}
	for _, cmd := range allowed {
		if reason := CatastrophicCommand(cmd, cwd, ws); reason != "" {
			t.Fatalf("unexpected block on safe command %q: %s", cmd, reason)
		}
	}
}
