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
	"unicode/utf8"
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
		return runSubprocessCheck(ctx, "node", []string{"--check", candidate}, "node --check", candidate, absPath, 0)

	case ".py":
		pyScript := "import sys\ntry:\n compile(open(sys.argv[1], 'rb').read(), sys.argv[2], 'exec')\nexcept (SyntaxError, ValueError) as exc:\n sys.stderr.write(f'{type(exc).__name__}: {exc}\\n')\n sys.exit(2)\n"
		args := []string{"-I", "-B", "-c", pyScript, candidate, absPath}
		for _, bin := range []string{"python", "python3"} {
			if res := runSubprocessCheck(ctx, bin, args, "python compile", candidate, absPath, 2); res != nil {
				return res
			}
		}
		return nil
	default:
		return nil
	}
}

// runSubprocessCheck runs a bounded external syntax checker. When syntaxExitCode > 0,
// only that exact exit code reports a syntax error; launch failures, WindowsApps
// Store stub exit 9009, or runtime/flag crashes degrade gracefully to nil so
// missing/broken interpreters never wedge edit_file.
type limitedBuffer struct {
	buf bytes.Buffer
	max int
}

func (l *limitedBuffer) Write(p []byte) (int, error) {
	origLen := len(p)
	if remain := l.max - l.buf.Len(); remain > 0 {
		if len(p) > remain {
			p = p[:remain]
		}
		_, _ = l.buf.Write(p)
	}
	return origLen, nil
}

func (l *limitedBuffer) String() string { return l.buf.String() }

func cleanSyntaxCheckEnv(environ []string) []string {
	out := make([]string, 0, len(environ))
	for _, entry := range environ {
		k, _, _ := strings.Cut(entry, "=")
		switch strings.ToUpper(strings.TrimSpace(k)) {
		case "NODE_OPTIONS", "NODE_PATH", "ELECTRON_RUN_AS_NODE", "PYTHONSTARTUP", "PYTHONPATH", "PYTHONHOME":
			continue
		}
		out = append(out, entry)
	}
	return out
}

func runSubprocessCheck(parent context.Context, bin string, args []string, label, candidate, target string, syntaxExitCode int) *SyntaxCheckResult {
	if _, err := exec.LookPath(bin); err != nil {
		return nil
	}
	ctx, cancel := context.WithTimeout(parent, 800*time.Millisecond)
	defer cancel()
	cmd := exec.CommandContext(ctx, bin, args...)
	cmd.Env = cleanSyntaxCheckEnv(os.Environ())
	configureHiddenCmd(cmd)
	stderr := &limitedBuffer{max: 64 << 10}
	cmd.Stderr = stderr
	cmd.Stdout = stderr
	err := cmd.Run()
	if parent.Err() != nil || ctx.Err() == context.DeadlineExceeded {
		// Never misreport caller cancellation as a syntax error or hold up edit_file on slow checkers.
		return nil
	}
	if err != nil {
		exitErr, ok := err.(*exec.ExitError)
		if !ok {
			return nil
		}
		code := exitErr.ExitCode()
		// 9009 is the WindowsApps Microsoft Store execution-alias stub ("Python was not found").
		if code == 9009 {
			return nil
		}
		if syntaxExitCode > 0 && code != syntaxExitCode {
			return nil
		}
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
	if maxChars <= 0 {
		return ""
	}
	if len(s) <= maxChars {
		return s
	}
	n := maxChars
	for n > 0 && !utf8.RuneStart(s[n]) {
		n--
	}
	return fmt.Sprintf("%s...(truncated)", s[:n])
}

// VerifyFileOnDisk runs the quick syntax check against an existing file on disk.
func VerifyFileOnDisk(ctx context.Context, absPath string) *SyntaxCheckResult {
	if hasControlRune(absPath) || isUNCPath(absPath) || hasReservedDeviceSegment(absPath) {
		return nil
	}
	if err := rejectSymlinkAncestors(absPath); err != nil {
		return nil
	}
	data, err := readBoundedRegularFile(absPath, MaxEditableFileSize)
	if err != nil {
		return nil
	}
	return runQuickSyntaxCheck(ctx, absPath, absPath, data)
}
