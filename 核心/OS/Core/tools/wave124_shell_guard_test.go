package tools

import (
	"encoding/base64"
	"testing"
	"unicode/utf16"
)

func encodeWave124PS(s string) string {
	u16 := utf16.Encode([]rune(s))
	buf := make([]byte, len(u16)*2)
	for i, c := range u16 {
		buf[2*i] = byte(c)
		buf[2*i+1] = byte(c >> 8)
	}
	return base64.StdEncoding.EncodeToString(buf)
}

func TestWave124CatastrophicGuardCoversPosixFlagsExtraShellsAndPowerShellPrefixes(t *testing.T) {
	encoded := encodeWave124PS(`Remove-Item -Recurse -Force C:\`)
	blocked := []string{
		`bash -c -- "rm -rf /"`,
		`sh -c -e "rm -rf /"`,
		`dash -c "rm -rf /"`,
		`ash -c "rm -rf /"`,
		`ksh -c "rm -rf /"`,
		`fish -c "rm -rf /"`,
		`pwsh -com "Remove-Item -Recurse -Force C:\"`,
		`powershell -co "Remove-Item -Recurse -Force C:\"`,
		`pwsh -enc ` + encoded,
		`powershell -encodedcommand ` + encoded,
	}
	for _, cmd := range blocked {
		if reason := CatastrophicCommand(cmd, `C:\work`, `C:\work`); reason == "" {
			t.Fatalf("expected CatastrophicCommand to block %q", cmd)
		}
	}

	// Counterexamples: benign scripts through the same wrappers remain allowed.
	allowed := []string{
		`bash -c -- "echo hello"`,
		`dash -c "echo ok"`,
		`pwsh -com "Write-Output ok"`,
		`pwsh -enc ` + encodeWave124PS(`Write-Output ok`),
	}
	for _, cmd := range allowed {
		if reason := CatastrophicCommand(cmd, `C:\work`, `C:\work`); reason != "" {
			t.Fatalf("expected benign command %q to pass, blocked with %q", cmd, reason)
		}
	}
}
