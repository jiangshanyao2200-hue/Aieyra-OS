package tools

import (
	"strings"
	"testing"
)

func TestCatastrophicCommandBlocksStage105Bypasses(t *testing.T) {
	cwd := `C:\work\proj`
	ws := `C:\work\proj`
	cases := []struct {
		name string
		cmd  string
	}{
		{"subshell parens", `(rm -rf /)`},
		{"brace group", `{ rm -rf /; }`},
		{"negation bang", `! rm -rf /`},
		{"posix backslash escape", `r\m -rf /`},
		{"deep recursion fail-closed", `sh -c "sh -c 'sh -c \"sh -c \\\"sh -c \\\\\\\"sh -c \\\\\\\\\\\\\\\"sh -c \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"sh -c id\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"\\\\\\\"\\\"'\" "`},
		{"cmd help dash-dash bypass", `cmd --help -- /c rd /s /q C:\Windows`},
		{"cmd quoted space path", `cmd /c rd /s /q "C:\Program Files"`},
		{"pwsh quoted space path", `pwsh -Command Remove-Item -Recurse -Force "C:\Program Files"`},
		{"wsl quoted space path", `wsl --exec rm -rf "/mnt/c/Program Files"`},
		{"env -C root wipe", `env -C / rm -rf .`},
		{"bare cd home wipe", `cd && rm -rf *`},
		{"windows drive-root backslash", `rd /s /q \Windows`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			reason := CatastrophicCommandWithEnv(tc.cmd, cwd, ws, map[string]string{"HOME": `C:\Users\Alice`})
			if reason == "" {
				t.Fatalf("expected catastrophic command to be blocked, cmd=%q", tc.cmd)
			}
		})
	}
}

func TestCatastrophicCommandStillAllowsBenignHelpAndLocalCleanup(t *testing.T) {
	cwd := `C:\work\proj`
	ws := `C:\work\proj`
	for _, cmd := range []string{
		`rm --help`,
		`rm -rf ./tmp/cache`,
		`echo "hello (world)"`,
		`cmd /?`,
	} {
		if reason := CatastrophicCommand(cmd, cwd, ws); reason != "" {
			if strings.Contains(cmd, "rm --help") || strings.Contains(cmd, "tmp/cache") || strings.Contains(cmd, "echo") || strings.Contains(cmd, "cmd /?") {
				t.Fatalf("benign command %q was falsely blocked: %s", cmd, reason)
			}
		}
	}
}
