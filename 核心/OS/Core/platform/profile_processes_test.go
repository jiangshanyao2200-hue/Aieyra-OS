// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/platform/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestProfileProcessExplicitConfigMustBeAnExactArgument
// Impact: python -B scripts/code-atlas.py show Core/platform/profile_processes_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package platform

import (
	"bytes"
	"path/filepath"
	"reflect"
	"runtime"
	"testing"
)

func TestProfileProcessExplicitConfigMustBeAnExactArgument(t *testing.T) {
	app := t.TempDir()
	config := filepath.Join(app, "Config", "config.json")
	data := filepath.Join(app, "Data")
	other := filepath.Join(t.TempDir(), "alternate config.json")
	exe := filepath.Join(app, "Aieyra OS.exe")
	rows := []profileProcess{
		{PID: 1, Executable: exe, Command: `"` + exe + `" --description "has-config-in-text"`},
		{PID: 2, Executable: exe, Command: `"` + exe + `" --config "` + other + `"`},
		{PID: 3, Executable: exe, Command: `"` + exe + `" --config="` + other + `"`},
		{PID: 4, Executable: exe, Command: `"` + exe + `" --config relative.json`},
		{PID: 5, Executable: exe, Command: `"` + exe + `" --config "` + config + `"`},
		{PID: 6, Executable: exe, Command: `"` + exe + `" --config "unterminated`},
	}
	if got := matchingProfileProcesses(rows, app, config, data); !reflect.DeepEqual(got, []int{1, 4, 5, 6}) {
		t.Fatal(got)
	}
}

func TestUnixShellStopAfterWaitAndLinuxProcTolerance(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("unix/linux platform behavior verified via Linux test binary")
	}
	// 1. profileProcesses on Linux must tolerate unreadable root/exiting /proc entries without error.
	if runtime.GOOS == "linux" {
		if _, err := profileProcesses(); err != nil {
			t.Fatalf("profileProcesses() failed on Linux /proc: %v", err)
		}
	}
	// 2. nativeShellProcess.Wait() marks process reaped so a post-Wait Stop() is a safe no-op.
	shell, err := DefaultShell()
	if err != nil {
		t.Skip(err)
	}
	var out bytes.Buffer
	proc, err := StartShellProcess(ProcessRequest{
		Shell:   shell,
		Args:    []string{"-c", "echo ok"},
		Workdir: t.TempDir(),
	}, &out)
	if err != nil {
		t.Fatal(err)
	}
	defer proc.Close()
	code, err := proc.Wait()
	if err != nil || code != 0 {
		t.Fatalf("Wait() = (%d, %v), want (0, nil)", code, err)
	}
	if err := proc.Stop(); err != nil {
		t.Fatalf("post-Wait Stop() returned error: %v", err)
	}
}

func TestProfileProcessesDataFlagsApostrophesAndEmptyBounds(t *testing.T) {
	app := t.TempDir()
	config := filepath.Join(app, "Config", "config.json")
	data := filepath.Join(app, "Data")
	exe := filepath.Join(app, "Aieyra OS.exe")
	apostropheOther := filepath.Join(t.TempDir(), "O'Brien", "other", "config.json")

	rows := []profileProcess{
		// Non-installed exe with --data <data> followed by another flag must still be matched.
		{PID: 10, Executable: "/other/core", Command: "/other/core --data " + data + " --port 8080"},
		// --data=<data> form must be matched.
		{PID: 11, Executable: "/other/core", Command: "/other/core --data=" + data},
		// Linux /proc cmdline Args with spaces in path and trailing NUL removed must match exact config/data.
		{PID: 12, Executable: "/opt/Aieyra OS/core", Command: "/opt/Aieyra OS/core --data " + data + " ", Args: []string{"/opt/Aieyra OS/core", "--data", data}},
		// Unquoted Windows path containing an apostrophe must NOT break quote parsing and falsely block.
		{PID: 13, Executable: exe, Command: `"` + exe + `" --config ` + apostropheOther},
		// Unrelated process must never match.
		{PID: 14, Executable: "/usr/bin/sleep", Command: "sleep 60"},
	}
	// Trailing separator on data must still match cleanly.
	got := matchingProfileProcesses(rows, app+string(filepath.Separator), config, data+string(filepath.Separator))
	if !reflect.DeepEqual(got, []int{10, 11, 12}) {
		t.Fatalf("matchingProfileProcesses = %v, want [10 11 12]", got)
	}
	// Empty config/data must NOT match every process on the OS.
	if empty := matchingProfileProcesses([]profileProcess{{PID: 99, Executable: "/bin/sh", Command: "sh -c echo"}}, "", "", ""); len(empty) != 0 {
		t.Fatalf("empty matchers falsely matched %v", empty)
	}
}
