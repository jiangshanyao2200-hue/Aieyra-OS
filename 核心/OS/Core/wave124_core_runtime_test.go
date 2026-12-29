package CORE

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestWave124ShellRejectsRelativeAndUntrustedPathShellBinary(t *testing.T) {
	work := t.TempDir()
	fakeShell := filepath.Join(work, "bash.exe")
	if err := os.WriteFile(fakeShell, []byte("not-a-real-shell"), 0700); err != nil {
		t.Fatal(err)
	}
	outsideDir := t.TempDir()
	outsideFake := filepath.Join(outsideDir, "pwsh.exe")
	if err := os.WriteFile(outsideFake, []byte("not-a-real-shell"), 0700); err != nil {
		t.Fatal(err)
	}
	m, err := NewShellManager(work, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer m.Close()

	// Relative shell paths are always rejected even on internal start().
	for _, relShell := range []string{`.\bash.exe`, `./bash`, `sub/pwsh.exe`} {
		r := m.start(context.Background(), ShellCommand{Cmd: "echo hi", Shell: relShell})
		if r.Error == nil || r.Error.Code != "shell_unavailable" {
			t.Fatalf("expected shell_unavailable for relative shell %q, got %+v", relShell, r)
		}
	}

	// Tool Execute boundary rejects workspace-planted and untrusted absolute paths.
	for _, badShell := range []string{`.\bash.exe`, `./bash`, fakeShell, outsideFake} {
		rawArgs, _ := json.Marshal(ShellCommand{Cmd: "echo hi", Shell: badShell})
		r := m.Execute(context.Background(), ToolCall{
			Function: FunctionCall{Name: "exec_command", Arguments: string(rawArgs)},
		})
		if r.Error == nil || r.Error.Code != "shell_unavailable" {
			t.Fatalf("expected Execute shell_unavailable for untrusted shell %q, got %+v", badShell, r)
		}
	}
}

func TestWave124WorkspaceMapLockSerializesWithoutUnlinkRaceAndRejectsRedirectedDir(t *testing.T) {
	dir := t.TempDir()
	release1, err := acquireWorkspaceMapLock(dir, time.Millisecond)
	if err != nil {
		t.Fatalf("first lock acquisition failed: %v", err)
	}

	// Even with staleAfter=1ms, a second acquisition MUST fail while holder 1 is alive
	// instead of unlinking holder 1's lock file.
	time.Sleep(15 * time.Millisecond)
	if release2, err := acquireWorkspaceMapLock(dir, time.Millisecond); err == nil {
		release2()
		release1()
		t.Fatal("second concurrent acquisition succeeded while first kernel lock was still held")
	}

	release1()

	// After release, re-acquisition succeeds cleanly.
	release3, err := acquireWorkspaceMapLock(dir, time.Millisecond)
	if err != nil {
		t.Fatalf("lock acquisition after release failed: %v", err)
	}
	release3()

	// Redirected directory must be rejected.
	realOut := t.TempDir()
	linkDir := filepath.Join(t.TempDir(), "map-link")
	createWave119RedirectedDir(t, linkDir, realOut)
	if release, err := acquireWorkspaceMapLock(linkDir, time.Minute); err == nil {
		release()
		t.Fatal("expected acquireWorkspaceMapLock to reject redirected directory")
	}
}

func TestWave124MatrixComputerReaperStopsWhenClosed(t *testing.T) {
	m := &matrixComputer{
		closed: true,
		state: matrixRecord{
			Projects: map[string]*matrixProject{
				"p1": {Name: "p1", Container: "c1", Status: "运行中"},
			},
		},
	}
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() {
		defer close(done)
		m.reaper(ctx)
	}()
	cancel()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("reaper did not exit after cancel")
	}
}

func TestWave124OpsReadAndSummaryRejectRedirectedDirectory(t *testing.T) {
	realDir := t.TempDir()
	linkDir := filepath.Join(t.TempDir(), "ops-link")
	createWave119RedirectedDir(t, linkDir, realDir)

	if err := os.WriteFile(filepath.Join(realDir, "module.json"), []byte(`{"id":"m1"}`), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(realDir, "new-api.json"), []byte(`{"Name":"New API","At":1798358000,"Quoted":1798358000,"Groups":[{"Requests":1}]}`), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := opsReadFile(filepath.Join(linkDir, "module.json"), 65536); err == nil {
		t.Fatal("expected opsReadFile to reject redirected directory")
	}
	if got := opsSummary(linkDir); got != nil {
		t.Fatalf("expected opsSummary to return nil on redirected directory, got %#v", got)
	}

	// Counterexample: ordinary directory succeeds.
	normalDir := t.TempDir()
	if err := os.WriteFile(filepath.Join(normalDir, "module.json"), []byte(`{"id":"m1"}`), 0600); err != nil {
		t.Fatal(err)
	}
	raw, err := opsReadFile(filepath.Join(normalDir, "module.json"), 65536)
	if err != nil || !strings.Contains(string(raw), `"m1"`) {
		t.Fatalf("expected opsReadFile to succeed on ordinary directory, got %q err=%v", string(raw), err)
	}
}
