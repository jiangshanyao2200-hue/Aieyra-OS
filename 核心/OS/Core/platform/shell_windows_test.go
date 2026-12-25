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
