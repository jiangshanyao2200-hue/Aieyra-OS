package tools

import (
	"path/filepath"
	"testing"
)

func TestStage122WindowsDriveCdEnvCmdPwshWslAndNtDeviceBypasses(t *testing.T) {
	ws := `C:\repo`
	cwd := `C:\repo\sub`

	blocked := []struct {
		name string
		cmd  string
		cwd  string
	}{
		{"windows root-relative cd backslash", `cd \ && rd /s /q .`, cwd},
		{"windows root-relative cd slash", `cd / && rd /s /q .`, cwd},
		{"windows root-relative cd Windows", `cd \Windows && rd /s /q .`, cwd},
		{"powershell Set-Location root-relative", `Set-Location \ ; Remove-Item -Recurse -Force *`, cwd},
		{"powershell Set-Location trailing switch flag", `Set-Location C:\ -PassThru ; Remove-Item -Recurse -Force .`, cwd},
		{"powershell Set-Location -LiteralPath colon", `Set-Location -LiteralPath:C:\Windows -PassThru ; Remove-Item -Recurse -Force .`, cwd},
		{"cmd cd /d to drive root", `cd /d C:\ && rd /s /q .`, cwd},
		{"env -C root-relative /Windows preserves drive", `env -C /Windows rd /s /q .`, cwd},
		{"env --chdir=/Windows preserves drive", `env --chdir=/Windows rd /s /q .`, cwd},
		{"cmd no-space /c quoted body", `cmd /c"rd /s /q C:\Users"`, cwd},
		{"cmd no-space /k quoted body", `cmd /k"rd /s /q C:\Windows"`, cwd},
		{"cmd no-space /c with trailing /? dry-run trick", `cmd /c"rd /s /q C:\Users" /?`, cwd},
		{"pwsh trailing comment token bypass", `pwsh -Command "Remove-Item -Recurse -Force C:\Users" #`, cwd},
		{"pwsh quoted spaces with trailing comment", `pwsh -Command "Remove-Item -Recurse -Force 'C:\Program Files'" #`, cwd},
		{"wsl inner double-quoted script body", `wsl -- sh -c 'rm -rf "/mnt/c/Windows"'`, cwd},
		{"wsl inner cd POSIX /etc from Windows cwd", `wsl -- sh -c 'cd /etc && rm -rf .'`, cwd},
		{"wsl inner cd /mnt/c/Windows then rm .", `wsl -- sh -c 'cd /mnt/c/Windows && rm -rf .'`, cwd},
		{"NT root-device prefix \\??\\C:\\Windows", `rd /s /q \??\C:\Windows`, cwd},
		{"NT root-device prefix \\??\\C:\\Windows\\*", `Remove-Item -Recurse -Force \??\C:\Windows\*`, cwd},
		{"NT root-device raw disk \\??\\PhysicalDrive0", `dd if=/dev/zero of=\??\PhysicalDrive0`, cwd},
		{"nested escaped backtick command substitution", "echo `echo \\`rm -rf /\\``", cwd},
	}

	for _, tc := range blocked {
		t.Run("block/"+tc.name, func(t *testing.T) {
			if reason := CatastrophicCommand(tc.cmd, tc.cwd, ws); reason == "" {
				t.Fatalf("expected catastrophic guard to block %q (cwd=%q)", tc.cmd, tc.cwd)
			}
		})
	}

	safeWs := t.TempDir()
	safeCwd := filepath.Join(safeWs, "work")
	allowed := []struct {
		name string
		cmd  string
		cwd  string
	}{
		{"safe subdir cd then clean", `cd ./build && rm -rf .`, safeCwd},
		{"safe Set-Location subdir with -PassThru", `Set-Location ./build -PassThru ; Remove-Item -Recurse -Force .`, safeCwd},
		{"safe cmd no-space echo", `cmd /c"echo rd /s /q C:\Users"`, safeCwd},
		{"safe pwsh -WhatIf trailing arg", `pwsh -Command "Remove-Item -Recurse -Force C:\Users" -WhatIf`, safeCwd},
		{"safe wsl subdir clean", `wsl -- sh -c 'rm -rf ./build'`, safeCwd},
		{"safe NT prefix on workspace subdir", `rd /s /q \??\` + filepath.Join(safeWs, "build"), safeCwd},
	}

	for _, tc := range allowed {
		t.Run("allow/"+tc.name, func(t *testing.T) {
			if reason := CatastrophicCommand(tc.cmd, tc.cwd, safeWs); reason != "" {
				t.Fatalf("unexpected block on safe command %q: %s", tc.cmd, reason)
			}
		})
	}
}
