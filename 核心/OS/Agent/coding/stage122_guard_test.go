package coding

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStage122SplitShellChainDepthBoundAndUnescaping(t *testing.T) {
	// Deeply nested $(...) must terminate immediately without O(D^2) blowup or stack overflow.
	depth := 120
	deep := strings.Repeat("$(", depth) + "rm -rf /tmp/x" + strings.Repeat(")", depth)
	parts := SplitShellChain(deep)
	if len(parts) > maxSplitShellParts {
		t.Fatalf("expected bounded parts <= %d, got %d", maxSplitShellParts, len(parts))
	}

	// Guarded modes and protected-path checks must fail closed when nesting exceeds inspection depth.
	if dec := EvaluateCommand(deep, ModeReview, nil, nil); dec.Allowed || dec.Risk != RiskNeedsReview {
		t.Fatalf("expected ModeReview fail-closed on deep nesting, got %+v", dec)
	}
	if dec := EvaluateCommand(deep, ModePlan, nil, nil); dec.Allowed || dec.Risk != RiskNeedsReview {
		t.Fatalf("expected ModePlan fail-closed on deep nesting, got %+v", dec)
	}
	if dec := EvaluateCommand(deep, ModeOpen, []string{"/prod/release"}, nil); dec.Allowed || dec.Risk != RiskBlocked {
		t.Fatalf("expected protected-path fail-closed on deep nesting, got %+v", dec)
	}
	// Default open mode with no protected paths still returns cleanly without crashing.
	if dec := EvaluateCommand(deep, ModeOpen, nil, nil); !dec.Allowed {
		t.Fatalf("expected ModeOpen without protected paths to stay open, got %+v", dec)
	}

	// Escaped nested backticks inside outer backticks must be unescaped and inspected.
	nestedBacktick := "echo `echo \\`rm -r -f ./dist\\``"
	if dec := EvaluateCommand(nestedBacktick, ModeReview, nil, nil); dec.Allowed || dec.Risk != RiskNeedsReview {
		t.Fatalf("expected ModeReview to catch nested escaped backtick command, got %+v", dec)
	}
}

func TestStage122ModeReviewSubshellGroupAndWrapperBypasses(t *testing.T) {
	risky := []string{
		`(rm -r -f ./dist)`,
		`{ rm -r -f ./dist; }`,
		`echo ok; { git reset --hard HEAD; }`,
		`nohup rm -r -f ./dist`,
		`exec -a decoy rm -r -f ./dist`,
		`time -p nice -n 10 rm -r -f ./dist`,
		`! rm -r -f ./dist`,
		`bash -c "rm -r -f ./dist"`,
		`sh -euc "echo hi && rm -r -f ./dist"`,
		`zsh -c "git push --force-with-lease origin main"`,
		`pwsh -Command "Remove-Item -Recurse ./dist"`,
		`cmd /c"rmdir /s /q build"`,
		`wsl -- sh -c "rm -r -f ./dist"`,
	}
	for _, cmd := range risky {
		if dec := EvaluateCommand(cmd, ModeReview, nil, nil); dec.Allowed || dec.Risk != RiskNeedsReview {
			t.Fatalf("ModeReview missed risky command %q: %+v", cmd, dec)
		}
	}

	// Safe brace expansion must NOT break ModePlan read-only allowlist.
	if dec := EvaluateCommand(`ls *.{go,md}`, ModePlan, nil, nil); !dec.Allowed {
		t.Fatalf("ModePlan falsely blocked brace expansion ls *.{go,md}: %+v", dec)
	}
	// Subshell hiding write command must be blocked in ModePlan.
	if dec := EvaluateCommand(`(ls && rm -f tmp.txt)`, ModePlan, nil, nil); dec.Allowed {
		t.Fatalf("ModePlan allowed destructive subshell command: %+v", dec)
	}
}

func TestStage122LoadWorkspaceAgentsMDRejectsMixedUNCAndNTDevicePaths(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "AGENTS.md"), []byte("valid rules"), 0644); err != nil {
		t.Fatal(err)
	}
	if got := LoadWorkspaceAgentsMD(dir, 1024); got != "valid rules" {
		t.Fatalf("expected normal workdir to load AGENTS.md, got %q", got)
	}
	for _, bad := range []string{
		`\\127.0.0.1\c$`,
		`//127.0.0.1/c$`,
		`\/127.0.0.1\c$`,
		`/\127.0.0.1\c$`,
		`\??\UNC\127.0.0.1\c$`,
		`/??/C:/Windows`,
		`\??\` + dir,
		dir + "\x1b",
	} {
		if got := LoadWorkspaceAgentsMD(bad, 1024); got != "" {
			t.Fatalf("expected LoadWorkspaceAgentsMD to reject %q, got %q", bad, got)
		}
	}
}
