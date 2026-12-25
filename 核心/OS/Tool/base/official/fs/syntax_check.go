package fstools

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"go/parser"
	"go/token"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// SyntaxCheckResult reports the syntax check on a candidate before publication.
// External checks are bounded and may be unavailable.
type SyntaxCheckResult struct {
	Checked bool   `json:"checked"`
	OK      bool   `json:"ok"`
	Tool    string `json:"tool,omitempty"`
	Error   string `json:"error,omitempty"`
}

func runQuickSyntaxCheck(ctx context.Context, absPath, candidate string, content []byte) *SyntaxCheckResult {
	ext := strings.ToLower(filepath.Ext(absPath))
	switch ext {
	case ".go":
		fset := token.NewFileSet()
		if _, err := parser.ParseFile(fset, absPath, content, parser.AllErrors); err != nil {
			return &SyntaxCheckResult{Checked: true, OK: false, Tool: "go/parser", Error: truncateDiag(err.Error(), 600)}
		}
		return &SyntaxCheckResult{Checked: true, OK: true, Tool: "go/parser"}

	case ".json":
		if !json.Valid(content) {
			var v any
			err := json.Unmarshal(content, &v)
			msg := "invalid JSON syntax"
			if err != nil {
				msg = err.Error()
			}
			return &SyntaxCheckResult{Checked: true, OK: false, Tool: "encoding/json", Error: truncateDiag(msg, 400)}
		}
		return &SyntaxCheckResult{Checked: true, OK: true, Tool: "encoding/json"}

	case ".js", ".cjs", ".mjs":
		return runSubprocessCheck(ctx, "node", []string{"--check", candidate}, "node --check", candidate, absPath)

	case ".py":
		args := []string{"-I", "-B", "-c", "import sys; compile(open(sys.argv[1], 'rb').read(), sys.argv[2], 'exec')", candidate, absPath}
		if _, err := exec.LookPath("python"); err == nil {
			return runSubprocessCheck(ctx, "python", args, "python compile", candidate, absPath)
		}
		if _, err := exec.LookPath("python3"); err == nil {
			return runSubprocessCheck(ctx, "python3", args, "python compile", candidate, absPath)
		}
		return nil
	default:
		return nil
	}
}

func runSubprocessCheck(parent context.Context, bin string, args []string, label, candidate, target string) *SyntaxCheckResult {
	if _, err := exec.LookPath(bin); err != nil {
		return nil
	}
	ctx, cancel := context.WithTimeout(parent, 800*time.Millisecond)
	defer cancel()
	cmd := exec.CommandContext(ctx, bin, args...)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	cmd.Stdout = &stderr
	err := cmd.Run()
	if ctx.Err() == context.DeadlineExceeded {
		// Never hold up edit_file if the checker is slow.
		return nil
	}
	if err != nil {
		msg := strings.TrimSpace(stderr.String())
		if msg == "" {
			msg = err.Error()
		}
		msg = strings.ReplaceAll(msg, candidate, target)
		return &SyntaxCheckResult{Checked: true, OK: false, Tool: label, Error: truncateDiag(msg, 600)}
	}
	return &SyntaxCheckResult{Checked: true, OK: true, Tool: label}
}

func truncateDiag(s string, maxChars int) string {
	s = strings.TrimSpace(s)
	if len(s) <= maxChars {
		return s
	}
	return fmt.Sprintf("%s...(truncated)", s[:maxChars])
}

// VerifyFileOnDisk runs the quick syntax check against an existing file on disk.
func VerifyFileOnDisk(ctx context.Context, absPath string) *SyntaxCheckResult {
	data, err := os.ReadFile(absPath)
	if err != nil {
		return nil
	}
	return runQuickSyntaxCheck(ctx, absPath, absPath, data)
}
