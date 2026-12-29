package tools

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Only the policy sees these strings. No command or child process is run.
func TestProtectedHomeDirectories(t *testing.T) {
	root := t.TempDir()
	dir := func(name string) string {
		value := filepath.Join(root, name)
		if err := os.Mkdir(value, 0700); err != nil {
			t.Fatal(err)
		}
		return value
	}
	cwd := dir("workspace")
	home, profile := dir("home one"), dir("profile two")
	jobHome, jobProfile := dir("job home"), dir("job profile")
	t.Setenv("HOME", home)
	t.Setenv("USERPROFILE", profile)
	env := map[string]string{"HOME": jobHome, "UserProfile": jobProfile}

	for _, tc := range []struct {
		name      string
		cmd       string
		vars      map[string]string
		wantBlock bool
	}{
		{"process home", `rm -rf "$HOME"`, nil, true},
		{"process profile", `rd /s /q "%USERPROFILE%"`, nil, true},
		{"prepared home", `rm -rf "$HOME/*"`, env, true},
		{"prepared profile", `Remove-Item -Recurse -LiteralPath "$env:USERPROFILE"`, env, true},
		{"explicit home", `rm -rf "` + jobHome + `"`, env, true},
		{"original still protected", `rm -rf "` + home + `"`, env, true},
		{"original spelling", `rm -rf "` + profile + `"`, env, true},
		{"session home", `HOME="` + jobHome + `"; rm -rf "$HOME"`, nil, true},
		{"child only", `rm -rf "$HOME/build"`, env, false},
		{"specific extension", `rm -f "$HOME/*.tmp"`, env, false},
		{"descriptive text", `echo "rm -rf $HOME"`, env, false},
		{"sibling", `rm -rf "` + jobHome + `-tmp"`, env, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got := CatastrophicCommandWithEnv(tc.cmd, cwd, cwd, tc.vars)
			if (got != "") != tc.wantBlock {
				t.Fatalf("blocked=%v, want %v", got != "", tc.wantBlock)
			}
			if tc.name == "prepared home" && !strings.Contains(got, jobHome) {
				t.Error("prepared target was not checked")
			}
		})
	}
}
func TestGuardDoesNotMutatePreparedEnv(t *testing.T) {
	cwd := t.TempDir()
	env := map[string]string{"home": cwd}
	CatastrophicCommandWithEnv("OTHER=tmp", cwd, cwd, env)
	if len(env) != 1 || env["home"] != cwd {
		t.Fatal("mutated caller environment")
	}
}

func TestCatastrophicGuardBypasses(t *testing.T) {
	root := t.TempDir()
	ws := filepath.Join(root, "workspace")
	home := filepath.Join(root, "home")
	for _, dir := range []string{ws, home} {
		if err := os.Mkdir(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	t.Setenv("HOME", home)
	t.Setenv("USERPROFILE", home)

	cases := []struct {
		name      string
		cmd       string
		cwd       string
		wantBlock bool
	}{
		// 5 bypasses that must be blocked
		{"double-dash help escape", `rm -rf -- / --help`, ws, true},
		{"subshell trailing --help positional", `sh -c "rm -rf /" -- --help`, ws, true},
		{"subshell trailing --help without --", `sh -c "rm -rf /" --help`, ws, true},
		{"posix combined short flag -ec", `sh -ec "rm -rf $HOME"`, ws, true},
		{"posix combined short flag -euc", `bash -euc "rm -rf $HOME"`, ws, true},
		{"powershell colon-bound -Path:", `Remove-Item -Path:C:\Users -Recurse -Force`, ws, true},
		{"powershell colon-bound -LiteralPath:", `Remove-Item -LiteralPath:C:\ -Recurse -Force`, ws, true},
		{"pipeline subshell cd must not propagate cwd", `cd /tmp | rm -rf .`, home, true},
		{"or-list failed cd must not propagate cwd", `cd /tmp || rm -rf .`, home, true},
		{"command substitution $(...)", `echo $(rm -rf "$HOME")`, ws, true},
		{"double-quoted command substitution", `echo "$(rm -rf /)"`, ws, true},
		{"backtick command substitution", "echo `rm -rf \"$HOME\"`", ws, true},
		// Dry-run flag bypasses on POSIX/raw utilities must all be blocked
		{"posix glob /? bypass on rm", `rm -rf / /?`, ws, true},
		{"posix glob /? bypass on home", `rm -rf "$HOME" /?`, ws, true},
		{"powershell -whatif bypass on rm", `rm -rf / -whatif`, ws, true},
		{"powershell -whatif bypass on dd", `dd if=/dev/zero of=/dev/sda -whatif`, ws, true},
		{"windows /? bypass on mkfs", `mkfs.ext4 /dev/sda /?`, ws, true},
		{"trailing --help with destructive target", `rm -rf / --help`, ws, true},
		// Wave 19 bypasses: quoted parens inside $(...), Windows extended/device & PS provider paths, cmd /k
		{"quoted paren in cmdsub followed by rm -rf /", `echo $(echo ')') ; rm -rf /`, ws, true},
		{"double-quoted paren in cmdsub followed by rm", `echo $(echo ")") && rm -rf "$HOME"`, ws, true},
		{"double-quoted cmdsub containing single-quoted quote followed by rm", `echo "$(echo '"')" ; rm -rf /`, ws, true},
		{"windows extended-length path C:\\Windows", `rd /s /q \\?\C:\Windows`, ws, true},
		{"windows extended-length drive root", `Remove-Item -Recurse -Force \\?\C:\`, ws, true},
		{"windows device prefix C:\\Users", `rm -rf \\.\C:\Users`, ws, true},
		{"powershell FileSystem provider prefix", `Remove-Item -Recurse -Force FileSystem::C:\Windows`, ws, true},
		{"powershell full FileSystem provider prefix", `Remove-Item -Recurse -Force Microsoft.PowerShell.Core\FileSystem::\\?\C:\Users`, ws, true},
		{"cmd /k destructive delete", `cmd /k rd /s /q C:\Users`, ws, true},
		{"cmd /k trailing help flag must not dry-run", `cmd /k rd /s /q C:\Users /?`, ws, true},
		// Stage 82: wrapper flags & Windows format flag ordering bypasses
		{"env -i wrapper bypass", `env -i rm -rf /`, ws, true},
		{"env -u wrapper bypass", `env -u HOME rm -rf "$HOME"`, ws, true},
		{"env -S split-string bypass", `env -S "rm -rf /"`, ws, true},
		{"sudo -u wrapper bypass", `sudo -u root rm -rf /`, ws, true},
		{"command -p wrapper bypass", `command -p rm -rf /`, ws, true},
		{"exec -a wrapper bypass", `exec -a decoy rm -rf /`, ws, true},
		{"windows format flags before drive", `format /Q /FS:NTFS C:`, ws, true},
		{"windows format /FS before drive", `format /FS:NTFS D:\`, ws, true},
		// Safe counterexamples that must stay allowed
		{"command -v query does not execute", `command -v rm`, ws, false},
		{"env -i safe build clean", `env -i rm -rf "` + filepath.Join(ws, "build") + `"`, ws, false},
		{"quoted paren in cmdsub followed by safe subdir clean", `echo $(echo ')') ; rm -rf "` + filepath.Join(ws, "build") + `"`, ws, false},
		{"double-quoted cmdsub containing single-quoted quote with safe cmd", `echo "$(echo '"')" ; rm -rf "` + filepath.Join(ws, "build") + `"`, ws, false},
		{"windows extended-length safe build subdir", `rd /s /q \\?\` + filepath.Join(ws, "build"), ws, false},
		{"legitimate rm --help", `rm --help`, ws, false},
		{"legitimate cmd del /?", `del /?`, ws, false},
		{"legitimate powershell -WhatIf", `Remove-Item "$HOME" -WhatIf`, ws, false},
		{"single-quoted command substitution literal", `echo '$(rm -rf /)'`, ws, false},
		{"single-quoted literal delete text", `echo 'rm -rf /'`, ws, false},
		{"double-quoted literal delete text", `echo "rm -rf /"`, ws, false},
		{"sequential cd to safe subdir then clean", `cd "` + filepath.Join(ws, "build") + `" && rm -rf .`, home, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := CatastrophicCommand(tc.cmd, tc.cwd, ws)
			if (got != "") != tc.wantBlock {
				t.Fatalf("cmd=%q blocked=%v (reason=%q), want %v", tc.cmd, got != "", got, tc.wantBlock)
			}
		})
	}
}
