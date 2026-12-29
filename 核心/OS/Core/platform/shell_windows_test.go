//go:build windows

package platform

import (
	"bytes"
	"os"
	"strings"
	"sync"
	"testing"
)

func TestWindowsShellProcessCloseClearsConsoleAndRejectsResize(t *testing.T) {
	p := &windowsShellProcess{
		drained: make(chan struct{}),
	}
	if err := p.Resize(100, 30); err == nil || !strings.Contains(err.Error(), "no PTY") {
		t.Fatalf("expected no PTY error on zero console, got %v", err)
	}
	// Idempotent Close on an already-empty process must never panic.
	p.Close()
	p.Close()
	// Post-Close Stop must be a safe no-op (no UAF on closed job handle).
	if err := p.Stop(); err != nil {
		t.Fatalf("post-Close Stop returned error: %v", err)
	}
	// Invalid/overflowing PTY dimensions must be rejected.
	for _, dims := range [][2]int{{0, 24}, {-1, 24}, {80, 0}, {40000, 24}, {80, 40000}} {
		if err := p.Resize(dims[0], dims[1]); err == nil {
			t.Fatalf("accepted invalid Resize(%d, %d)", dims[0], dims[1])
		}
	}
}

func TestWindowsEnvBlockEncodingAndNilInherit(t *testing.T) {
	// nil environment must produce nil block so CreateProcess inherits parent env.
	if block, err := encodeWindowsEnvBlock(nil); err != nil || block != nil {
		t.Fatalf("nil env produced block=%v err=%v, want nil, nil", block, err)
	}
	// Empty, malformed (missing '='), or NUL-containing env entries must be rejected.
	for _, bad := range [][]string{{"A=1", ""}, {"A=1\x00B=2"}, {"MISSING_EQUALS"}, {"=NO_KEY"}} {
		if _, err := encodeWindowsEnvBlock(bad); err == nil {
			t.Fatalf("accepted invalid env entry: %v", bad)
		}
	}
	// Case-insensitive duplicate keys deduplicate (last wins) while preserving distinct =C:/=D: drive keys.
	dedupBlock, err := encodeWindowsEnvBlock([]string{"=D:=D:\\work", "=C:=C:\\root", "Path=old", "PATH=new"})
	if err != nil {
		t.Fatal(err)
	}
	dedupDecoded := string(utf16ToRunes(dedupBlock))
	if dedupDecoded != "=C:=C:\\root\x00=D:=D:\\work\x00PATH=new\x00\x00" {
		t.Fatalf("unexpected deduped Windows env block: %q", dedupDecoded)
	}
	// Key-only sort orders ProgramFiles before ProgramFiles(x86).
	block, err := encodeWindowsEnvBlock([]string{"ProgramFiles(x86)=C:\\x86", "ProgramFiles=C:\\pf"})
	if err != nil {
		t.Fatal(err)
	}
	decoded := string(utf16ToRunes(block))
	if !strings.HasPrefix(decoded, "ProgramFiles=C:\\pf\x00ProgramFiles(x86)=C:\\x86\x00\x00") {
		t.Fatalf("unexpected Windows env block order: %q", decoded)
	}
}

func utf16ToRunes(u []uint16) []rune {
	out := make([]rune, len(u))
	for i, v := range u {
		out[i] = rune(v)
	}
	return out
}

func TestWindowsShellProcessConcurrentResizeWaitAndClose(t *testing.T) {
	shell, err := DefaultShell()
	if err != nil {
		t.Skip("no Windows shell available:", err)
	}
	cmd, err := DefaultShell()
	if err != nil {
		t.Skip(err)
	}
	if ShellWordName(cmd) != "pwsh" && ShellWordName(cmd) != "powershell" {
		t.Skip("ConPTY bridge requires PowerShell")
	}
	dir := t.TempDir()
	env := os.Environ()
	for i := 0; i < 6; i++ {
		var out bytes.Buffer
		proc, err := StartShellProcess(ProcessRequest{
			Shell:       shell,
			Args:        []string{"-NoLogo", "-NoProfile", "-Command", "Write-Output ok; exit 0"},
			Workdir:     dir,
			Environment: env,
			TTY:         true,
		}, &out)
		if err != nil {
			t.Fatalf("iteration %d StartShellProcess failed: %v", i, err)
		}
		wp, ok := proc.(*windowsShellProcess)
		if !ok {
			t.Fatalf("iteration %d expected *windowsShellProcess, got %T", i, proc)
		}
		stopResize := make(chan struct{})
		var wg sync.WaitGroup
		wg.Add(1)
		go func() {
			defer wg.Done()
			cols := 80
			for {
				select {
				case <-stopResize:
					return
				default:
					cols = 80 + (cols+7)%60
					_ = wp.Resize(cols, 28)
				}
			}
		}()
		code, waitErr := wp.Wait()
		close(stopResize)
		wg.Wait()
		wp.Close()
		if waitErr != nil || code != 0 {
			t.Fatalf("iteration %d Wait code=%d err=%v out=%q", i, code, waitErr, out.String())
		}
		if err := wp.Resize(100, 30); err == nil {
			t.Fatalf("iteration %d Resize succeeded after Wait/Close", i)
		}
	}
}

func TestWindowsShellProcessDoesNotMutateCallerEnvironment(t *testing.T) {
	shell, err := DefaultShell()
	if err != nil {
		t.Skip("no Windows shell available:", err)
	}
	dir := t.TempDir()
	// Deliberately unsorted environment slice shared across concurrent starts.
	orig := append([]string{"ZZZ_ORDER_CHECK=1", "AAA_ORDER_CHECK=2", "MMM_ORDER_CHECK=3"}, os.Environ()...)
	expected := append([]string(nil), orig...)
	var wg sync.WaitGroup
	errCh := make(chan error, 2)
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			var out bytes.Buffer
			proc, startErr := StartShellProcess(ProcessRequest{
				Shell:       shell,
				Args:        []string{"-NoLogo", "-NoProfile", "-Command", "exit 0"},
				Workdir:     dir,
				Environment: orig,
				TTY:         false,
			}, &out)
			if startErr != nil {
				errCh <- startErr
				return
			}
			_, waitErr := proc.Wait()
			proc.Close()
			if waitErr != nil {
				errCh <- waitErr
			}
		}()
	}
	wg.Wait()
	close(errCh)
	for e := range errCh {
		t.Fatalf("StartShellProcess failed: %v", e)
	}
	if len(orig) != len(expected) {
		t.Fatalf("environment slice length changed: got %d want %d", len(orig), len(expected))
	}
	for i := range expected {
		if orig[i] != expected[i] {
			t.Fatalf("StartShellProcess mutated caller Environment slice in place at index %d: got %q want %q", i, orig[i], expected[i])
		}
	}
}
