// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/platform/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: profileProcesses
// Impact: python -B scripts/code-atlas.py show Core/platform/profile_processes_windows.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

//go:build windows

package platform

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

func isSafeWindowsRoot(root string) bool {
	if len(root) < 3 {
		return false
	}
	c := root[0]
	if !((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')) || root[1] != ':' || (root[2] != '\\' && root[2] != '/') {
		return false
	}
	for _, r := range root {
		if r < 0x20 || r == 0x7f {
			return false
		}
	}
	for _, seg := range strings.FieldsFunc(root[3:], func(r rune) bool { return r == '\\' || r == '/' }) {
		if seg == ".." {
			return false
		}
	}
	return true
}

func anchoredWindowsPowerShell() string {
	const fallback = `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`
	if root := os.Getenv("SystemRoot"); isSafeWindowsRoot(root) {
		candidate := filepath.Join(filepath.Clean(root), "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
		if st, err := os.Lstat(candidate); err == nil && st.Mode().IsRegular() && st.Mode()&os.ModeSymlink == 0 {
			return candidate
		}
	}
	return fallback
}

func profileProcesses() ([]profileProcess, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, anchoredWindowsPowerShell(), "-NoLogo", "-NoProfile", "-NonInteractive", "-Command", `[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); ConvertTo-Json -InputObject @(Get-CimInstance Win32_Process -ErrorAction Stop | Select-Object ProcessId,ExecutablePath,CommandLine) -Compress`)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return nil, fmt.Errorf("cannot verify whether older profile processes have exited")
	}
	if err := cmd.Start(); err != nil {
		return nil, fmt.Errorf("cannot verify whether older profile processes have exited")
	}
	const maxProcessInventoryBytes = 16 << 20
	data, readErr := io.ReadAll(io.LimitReader(stdout, maxProcessInventoryBytes+1))
	waitErr := cmd.Wait()
	if readErr != nil || waitErr != nil || len(data) > maxProcessInventoryBytes {
		return nil, fmt.Errorf("cannot verify whether older profile processes have exited")
	}
	var rows []struct {
		ProcessId                   int
		ExecutablePath, CommandLine string
	}
	if json.Unmarshal(data, &rows) != nil {
		return nil, fmt.Errorf("invalid process inventory")
	}
	selfPID := os.Getpid()
	childPID := -1
	if cmd.Process != nil {
		childPID = cmd.Process.Pid
	}
	var out []profileProcess
	for _, p := range rows {
		if p.ProcessId != selfPID && p.ProcessId != childPID {
			out = append(out, profileProcess{PID: p.ProcessId, Executable: p.ExecutablePath, Command: p.CommandLine})
		}
	}
	return out, nil
}
