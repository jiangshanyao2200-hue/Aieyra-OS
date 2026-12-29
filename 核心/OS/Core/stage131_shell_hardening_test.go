package CORE

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"testing"
)

func TestStage131ShellRejectsUnsafeWorkdirAndNonShellBinaries(t *testing.T) {
	root := t.TempDir()
	logDir := filepath.Join(t.TempDir(), "logs")
	m, err := NewShellManager(root, logDir)
	if err != nil {
		t.Fatalf("NewShellManager: %v", err)
	}
	defer m.Close()

	badWorkdirs := []string{
		`\\attacker\share\dir`,
		`//attacker/share/dir`,
		`\/attacker\share\dir`,
		`/\attacker\share\dir`,
		`\??\C:\Windows`,
		`/??/C:/Windows`,
		filepath.Join(root, "sub\x1bdir"),
		filepath.Join(root, "sub\r\ndir"),
	}
	for _, wd := range badWorkdirs {
		r := m.start(context.Background(), ShellCommand{Cmd: "echo ok", Workdir: wd})
		if r.OK || r.Error == nil || r.Error.Code != "invalid_workdir" {
			t.Fatalf("expected invalid_workdir for %q, got %+v", wd, r)
		}
	}

	badShells := []string{
		`\\attacker\share\pwsh.exe`,
		`\/attacker\share\pwsh.exe`,
		`/\attacker\share\cmd.exe`,
		`\??\C:\Windows\System32\cmd.exe`,
		"python",
		"python3",
		"python.exe",
		"node",
		"ruby",
		"rundll32.exe",
		"mshta.exe",
		"cmd.exe\x00",
		"bash\r\n",
	}
	for _, sh := range badShells {
		r := m.start(context.Background(), ShellCommand{Cmd: "print(1)", Shell: sh})
		if r.OK || r.Error == nil || r.Error.Code != "shell_unavailable" {
			t.Fatalf("expected shell_unavailable for %q, got %+v", sh, r)
		}
	}

	for _, allowed := range []string{"pwsh", "powershell.exe", "cmd.exe", "wsl.exe", "/bin/bash", "/bin/sh", "zsh"} {
		if !isAllowedShellBinary(allowed) {
			t.Fatalf("expected %q to be in shell allowlist", allowed)
		}
	}
}

func TestStage131ShellSnapshotPreservesSplitMultibyteUTF8(t *testing.T) {
	dir := t.TempDir()
	logPath := filepath.Join(dir, "1.log")
	f, err := os.OpenFile(logPath, os.O_CREATE|os.O_RDWR|os.O_TRUNC, 0600)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()

	m := &ShellManager{dir: dir, jobs: map[int]*shellJob{}}
	j := &shellJob{
		result: ShellResult{
			OK:        true,
			SessionID: 1,
			State:     "running",
			OutputRef: logPath,
		},
		log:     f,
		done:    make(chan struct{}),
		changed: make(chan struct{}, 1),
		manager: m,
	}

	// Write "hi" + first 2 bytes of '中' (E4 B8 AD).
	part1 := []byte{'h', 'i', 0xE4, 0xB8}
	if _, err := j.Write(part1); err != nil {
		t.Fatal(err)
	}
	s1 := j.snapshot(200, true)
	if s1.Output != "hi" {
		t.Fatalf("expected first poll output 'hi' without replacement rune, got %q", s1.Output)
	}
	if s1.NextOffset != 2 || j.cursor != 2 {
		t.Fatalf("expected cursor/nextOffset=2 holding partial rune, got nextOffset=%d cursor=%d", s1.NextOffset, j.cursor)
	}

	// Write final byte of '中' + "!" -> second poll must emit complete "中!".
	part2 := []byte{0xAD, '!'}
	if _, err := j.Write(part2); err != nil {
		t.Fatal(err)
	}
	s2 := j.snapshot(200, true)
	if s2.Output != "中!" {
		t.Fatalf("expected second poll output '中!', got %q", s2.Output)
	}
	if s2.NextOffset != 6 || j.cursor != 6 {
		t.Fatalf("expected cursor/nextOffset=6, got nextOffset=%d cursor=%d", s2.NextOffset, j.cursor)
	}

	// Once exited, a truncated trailing byte must still flush & advance cursor.
	if _, err := j.Write([]byte{0xE4}); err != nil {
		t.Fatal(err)
	}
	code := 0
	j.mu.Lock()
	j.result.State = "exited"
	j.result.ExitCode = &code
	j.mu.Unlock()
	s3 := j.snapshot(200, true)
	if s3.NextOffset != 7 || j.cursor != 7 {
		t.Fatalf("expected exited job to advance past trailing invalid byte, got nextOffset=%d cursor=%d", s3.NextOffset, j.cursor)
	}
}

func TestStage131UnsafePathsInShellFilesAndProfileImage(t *testing.T) {
	for _, bad := range []string{`\\srv\share\1.log`, `\/srv\share\1.log`, `\??\C:\1.log`, `/??/C:/1.log`, `\??`, `/??`} {
		if _, err := readShellRange(bad, 0, 16); err == nil {
			t.Fatalf("expected readShellRange(%q) to fail", bad)
		}
		if _, err := readBoundedShellFile(bad, 1024); err == nil {
			t.Fatalf("expected readBoundedShellFile(%q) to fail", bad)
		}
		if !isUNCOrDevicePath(bad) {
			t.Fatalf("expected isUNCOrDevicePath(%q) == true", bad)
		}
	}
	if isUNCOrDevicePath("") {
		t.Fatal("expected empty string not to trip isUNCOrDevicePath")
	}
}

func TestStage131DrainModelWorkerProcessCleanDrain(t *testing.T) {
	var cmd *exec.Cmd
	if runtime.GOOS == "windows" {
		cmd = exec.Command("cmd.exe", "/d", "/c", "echo ok")
	} else {
		cmd = exec.Command("/bin/sh", "-c", "echo ok")
	}
	in, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		_ = in.Close()
		t.Fatal(err)
	}
	if err := cmd.Start(); err != nil {
		_ = in.Close()
		t.Fatal(err)
	}
	exited, stopErr := drainModelWorkerProcess(cmd, in, out)
	if !exited || stopErr != nil {
		t.Fatalf("expected clean worker drain, got exited=%v err=%v", exited, stopErr)
	}
}
