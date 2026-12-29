//go:build !windows

package platform

import (
	"bytes"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

func TestStage131NativeShellProcessKillsOrphanProcessGroupOnWait(t *testing.T) {
	var buf bytes.Buffer
	proc, err := StartShellProcess(ProcessRequest{
		Shell:   "/bin/sh",
		Args:    []string{"-c", "sleep 30 >/dev/null 2>&1 & echo $!"},
		Workdir: t.TempDir(),
	}, &buf)
	if err != nil {
		t.Fatalf("StartShellProcess: %v", err)
	}
	defer proc.Close()

	code, err := proc.Wait()
	if err != nil || code != 0 {
		t.Fatalf("Wait failed: code=%d err=%v", code, err)
	}
	pidStr := strings.TrimSpace(buf.String())
	childPID, err := strconv.Atoi(pidStr)
	if err != nil || childPID <= 0 {
		t.Fatalf("expected numeric child pid, got %q", pidStr)
	}

	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		if err := syscall.Kill(childPID, 0); err == syscall.ESRCH {
			return
		}
		time.Sleep(25 * time.Millisecond)
	}
	_ = syscall.Kill(childPID, syscall.SIGKILL)
	t.Fatalf("background child pid %d survived parent shell exit", childPID)
}
