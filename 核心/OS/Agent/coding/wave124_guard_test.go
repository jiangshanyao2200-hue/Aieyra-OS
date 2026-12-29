package coding

import (
	"encoding/base64"
	"strings"
	"testing"
	"unicode/utf16"
)

func encodeUTF16LEBase64(s string) string {
	u16 := utf16.Encode([]rune(s))
	buf := make([]byte, len(u16)*2)
	for i, c := range u16 {
		buf[2*i] = byte(c)
		buf[2*i+1] = byte(c >> 8)
	}
	return base64.StdEncoding.EncodeToString(buf)
}

func TestWave124CodingGuardBlocksShellWrapperBypassesEscapedSpaceAndGenericPrefixRules(t *testing.T) {
	// 1. POSIX -c --, -c -e, dash/ash/ksh/fish, and PowerShell prefix/encoded flags must be caught in ModeReview.
	encodedRm := encodeUTF16LEBase64("rm -rf /tmp/boom")
	riskyCmds := []string{
		`bash -c -- "rm -rf /tmp/boom"`,
		`sh -c -e "git reset --hard HEAD"`,
		`dash -c "rm -rf /tmp/boom"`,
		`fish -c "git clean -f -d"`,
		`ksh -c "rm -rf /tmp/boom"`,
		`pwsh -com "Remove-Item -Recurse -Force C:\temp"`,
		`powershell -co "git push --force"`,
		`pwsh -enc ` + encodedRm,
		`pwsh -e not-valid-base64!!!`,
	}
	for _, cmd := range riskyCmds {
		dec := EvaluateCommand(cmd, ModeReview, nil, nil)
		if dec.Allowed || dec.Risk != RiskNeedsReview {
			t.Fatalf("expected ModeReview to require review for %q, got %+v", cmd, dec)
		}
	}

	// Counterexample: benign encoded command is allowed.
	encodedSafe := encodeUTF16LEBase64("Write-Output hello")
	safeDec := EvaluateCommand("pwsh -enc "+encodedSafe, ModeReview, nil, nil)
	if !safeDec.Allowed {
		t.Fatalf("expected benign encoded pwsh command to be allowed, got %+v", safeDec)
	}

	// 2. Backslash-escaped spaces in protected paths must still be blocked even in ModeOpen.
	dec := EvaluateCommand(`rm /srv/prod\ release/config.yaml`, ModeOpen, []string{"/srv/prod release"}, nil)
	if dec.Allowed || dec.Risk != RiskBlocked {
		t.Fatalf("expected backslash-escaped space path to match protected target, got %+v", dec)
	}

	// 3. Generic shell wrappers must NEVER be suggested or accepted by PrefixRuleStore.
	for _, bad := range []string{"bash -c", "sh -c", "pwsh -c", "cmd /c", "python -c", "sudo rm"} {
		if got := suggestedPrefix(bad + ` "echo ok"`); got != "" {
			t.Fatalf("suggestedPrefix must not suggest generic wrapper %q, got %q", bad, got)
		}
		store := NewPrefixRuleStore()
		store.Allow(bad)
		if store.Matches(bad + ` "rm -rf /"`) {
			t.Fatalf("PrefixRuleStore must reject disallowed wrapper prefix %q", bad)
		}
	}
	// Counterexample: specific non-wrapper prefixes still work.
	store := NewPrefixRuleStore()
	store.Allow("git reset")
	if !store.Matches("git reset --hard HEAD") {
		t.Fatal("expected git reset prefix rule to keep working")
	}
	_ = strings.TrimSpace
}
