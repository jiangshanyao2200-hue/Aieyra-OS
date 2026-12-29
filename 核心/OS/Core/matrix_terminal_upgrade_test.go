package CORE

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

func TestInteractiveShellEnvironmentSeparation(t *testing.T) {
	t.Setenv("OPENAI_API_KEY", "sk-secret-do-not-leak")
	t.Setenv("ANTHROPIC_API_KEY", "sk-ant-secret")
	t.Setenv("NO_COLOR", "1")
	t.Setenv("WSLENV", "EXISTING_VAR/u")

	interactive := interactiveShellEnvironment(nil)
	envMap := map[string]string{}
	for _, kv := range interactive {
		if k, v, ok := strings.Cut(kv, "="); ok {
			envMap[strings.ToUpper(k)] = v
		}
	}
	if envMap["TERM"] != "xterm-256color" {
		t.Fatalf("expected TERM=xterm-256color, got %q", envMap["TERM"])
	}
	if envMap["COLORTERM"] != "truecolor" {
		t.Fatalf("expected COLORTERM=truecolor, got %q", envMap["COLORTERM"])
	}
	if _, hasNoColor := envMap["NO_COLOR"]; hasNoColor {
		t.Fatalf("interactive shell must not inherit NO_COLOR, got %q", envMap["NO_COLOR"])
	}
	if _, hasPager := envMap["GIT_PAGER"]; hasPager {
		t.Fatalf("interactive shell must not force GIT_PAGER=cat, got %q", envMap["GIT_PAGER"])
	}
	if _, leaked := envMap["OPENAI_API_KEY"]; leaked {
		t.Fatal("interactive shell leaked OPENAI_API_KEY")
	}
	if _, leaked := envMap["ANTHROPIC_API_KEY"]; leaked {
		t.Fatal("interactive shell leaked ANTHROPIC_API_KEY")
	}
	if !strings.Contains(envMap["WSLENV"], "TERM/u") || !strings.Contains(envMap["WSLENV"], "COLORTERM/u") {
		t.Fatalf("expected WSLENV to propagate TERM/u and COLORTERM/u, got %q", envMap["WSLENV"])
	}

	// Non-interactive agent shell must retain deterministic NO_COLOR & pager guards.
	nonInteractive := shellEnvironment(nil)
	agentMap := map[string]string{}
	for _, kv := range nonInteractive {
		if k, v, ok := strings.Cut(kv, "="); ok {
			agentMap[strings.ToUpper(k)] = v
		}
	}
	if agentMap["NO_COLOR"] != "1" || agentMap["GIT_PAGER"] != "cat" || agentMap["PAGER"] != "cat" {
		t.Fatalf("agent shell environment changed unexpectedly: NO_COLOR=%q GIT_PAGER=%q PAGER=%q", agentMap["NO_COLOR"], agentMap["GIT_PAGER"], agentMap["PAGER"])
	}
	if _, leaked := agentMap["OPENAI_API_KEY"]; leaked {
		t.Fatal("agent shell leaked OPENAI_API_KEY")
	}
}

func TestMatrixTerminalProfilesAndComplete(t *testing.T) {
	root := t.TempDir()
	m, err := newMatrixComputer("", root)
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	ctx := context.Background()

	profAny, err := m.manage(ctx, pcRequest{Action: "profiles", Project: "默认项目"})
	if err != nil {
		t.Fatal(err)
	}
	profMap, ok := profAny.(map[string]any)
	if !ok {
		t.Fatalf("unexpected profiles payload: %T", profAny)
	}
	profiles, ok := profMap["profiles"].([]terminalProfile)
	if !ok || len(profiles) == 0 {
		t.Fatalf("expected non-empty profiles, got %#v", profMap)
	}
	seenIDs := map[string]bool{}
	for _, p := range profiles {
		seenIDs[p.ID] = true
	}
	if !seenIDs["debian"] {
		t.Fatalf("missing expected debian profile: %#v", seenIDs)
	}
	if seenIDs["cli:claude"] || seenIDs["cli:codex"] || seenIDs["cli:gemini"] {
		t.Fatalf("third-party AI CLI presets must stay removed: %#v", seenIDs)
	}
	if runtime.GOOS == "windows" && !seenIDs["cmd"] {
		t.Fatalf("expected cmd profile on Windows: %#v", seenIDs)
	}

	// Prepare a fake workspace with .git branches, package.json scripts, and subdirectories.
	work := t.TempDir()
	if err := os.MkdirAll(filepath.Join(work, ".git", "refs", "heads", "feat"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(work, ".git", "refs", "heads", "main"), []byte("deadbeef\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(work, ".git", "refs", "heads", "feat", "terminal-v2"), []byte("deadbeef\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(work, "package.json"), []byte(`{"scripts":{"build":"vite build","dev":"vite","test":"node --test"}}`), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(work, "src-core"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(work, "src-readme.md"), []byte("hi"), 0o644); err != nil {
		t.Fatal(err)
	}

	readItems := func(query string) []terminalCompletionItem {
		t.Helper()
		v, err := m.manage(ctx, pcRequest{Action: "complete", Project: "默认项目", Workdir: work, Query: query})
		if err != nil {
			t.Fatal(query, err)
		}
		return v.(map[string]any)["items"].([]terminalCompletionItem)
	}

	branches := readItems("git switch fe")
	if len(branches) == 0 || branches[0].Kind != "branch" || branches[0].Insert != "feat/terminal-v2" {
		t.Fatalf("expected feat/terminal-v2 branch completion, got %#v", branches)
	}

	scripts := readItems("npm run bu")
	if len(scripts) == 0 || scripts[0].Kind != "script" || scripts[0].Insert != "build" {
		t.Fatalf("expected npm build script completion, got %#v", scripts)
	}

	paths := readItems("cd src")
	foundDir, foundFile := false, false
	for _, it := range paths {
		if it.Kind == "dir" && it.Label == "src-core" {
			foundDir = true
		}
		if it.Kind == "path" && it.Label == "src-readme.md" {
			foundFile = true
		}
	}
	if !foundDir || !foundFile {
		t.Fatalf("expected both dir and file completions, got %#v", paths)
	}
}

func TestMatrixTerminalMultiShellAndLongPoll(t *testing.T) {
	if runtime.GOOS != "windows" {
		t.Skip("native Windows PTY")
	}
	root := t.TempDir()
	m, err := newMatrixComputer("", root)
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	ctx := context.Background()
	p := m.state.Projects["默认项目"]

	// 1. Open primary PowerShell session (single-process interactive mode).
	v1, err := m.manage(ctx, pcRequest{
		Action:  "open",
		Project: p.Name,
		Target:  "windows",
		Shell:   "powershell",
		Confirm: p.Owner,
	})
	if err != nil {
		t.Fatal("open ps:", err)
	}
	s1 := v1.(ShellResult)
	if !s1.Pending() || s1.Description != "PS" {
		t.Fatalf("unexpected s1: %#v", s1)
	}

	// 2. Opening a second session without multi=true must still be rejected.
	if _, err := m.manage(ctx, pcRequest{
		Action:  "open",
		Project: p.Name,
		Target:  "windows",
		Shell:   "cmd",
		Confirm: p.Owner,
	}); err == nil {
		t.Fatal("expected single-session guard without multi=true")
	}

	// 3. Opening a second session WITH multi=true succeeds concurrently (CMD).
	v2, err := m.manage(ctx, pcRequest{
		Action:  "open",
		Project: p.Name,
		Target:  "windows",
		Shell:   "cmd",
		Multi:   true,
		Confirm: p.Owner,
	})
	if err != nil {
		t.Fatal("open cmd multi:", err)
	}
	s2 := v2.(ShellResult)
	if !s2.Pending() || s2.SessionID == s1.SessionID || s2.Description != "CMD" {
		t.Fatalf("unexpected s2: %#v", s2)
	}

	// 4. Drive CMD session via long-poll read (WaitMS: 200) and verify fast wake + exit code 3.
	time.Sleep(600 * time.Millisecond)
	if _, err := m.manage(ctx, pcRequest{
		Action:            "input",
		Project:           p.Name,
		Target:            "windows",
		Confirm:           p.Owner,
		workspaceTerminalRequest: workspaceTerminalRequest{
			SessionID:         s2.SessionID,
			SessionGeneration: s2.Generation,
			RequestID:         matrixToken(),
			Chars:             "echo AIEYRA_CMD_OK & exit 3\r",
		},
	}); err != nil {
		t.Fatal("cmd input:", err)
	}
	var cmdOut strings.Builder
	var offset int64
	deadline := time.Now().Add(15 * time.Second)
	for time.Now().Before(deadline) {
		r, err := m.manage(ctx, pcRequest{
			Action:  "read",
			Project: p.Name,
			Target:  "windows",
			Confirm: p.Owner,
			workspaceTerminalRequest: workspaceTerminalRequest{
				SessionID:         s2.SessionID,
				SessionGeneration: s2.Generation,
				Offset:            offset,
				WaitMS:            200,
			},
		})
		if err != nil {
			t.Fatal("cmd read:", err)
		}
		res := r.(ShellResult)
		cmdOut.WriteString(res.TerminalOutput)
		offset = res.NextOffset
		if res.ExitCode != nil && offset >= res.LoggedBytes {
			if *res.ExitCode != 3 || !strings.Contains(CleanShellText(cmdOut.String()), "AIEYRA_CMD_OK") {
				t.Fatalf("unexpected cmd exit=%d output=%q", *res.ExitCode, CleanShellText(cmdOut.String()))
			}
			break
		}
	}

	// 5. Drive PowerShell session and confirm OSC 133 semantic prompt + TrueColor env + exit 0.
	time.Sleep(800 * time.Millisecond)
	if _, err := m.manage(ctx, pcRequest{
		Action:  "input",
		Project: p.Name,
		Target:  "windows",
		Confirm: p.Owner,
		workspaceTerminalRequest: workspaceTerminalRequest{
			SessionID:         s1.SessionID,
			SessionGeneration: s1.Generation,
			RequestID:         matrixToken(),
			Chars:             "Write-Output ('TC='+$env:COLORTERM+' TERM='+$env:TERM); exit 0\r",
		},
	}); err != nil {
		t.Fatal("ps input:", err)
	}
	var psRaw strings.Builder
	offset = 0
	deadline = time.Now().Add(20 * time.Second)
	for time.Now().Before(deadline) {
		r, err := m.manage(ctx, pcRequest{
			Action:  "read",
			Project: p.Name,
			Target:  "windows",
			Confirm: p.Owner,
			workspaceTerminalRequest: workspaceTerminalRequest{
				SessionID:         s1.SessionID,
				SessionGeneration: s1.Generation,
				Offset:            offset,
				WaitMS:            200,
			},
		})
		if err != nil {
			t.Fatal("ps read:", err)
		}
		res := r.(ShellResult)
		psRaw.WriteString(res.TerminalOutput)
		offset = res.NextOffset
		if res.ExitCode != nil && offset >= res.LoggedBytes {
			clean := CleanShellText(psRaw.String())
			if *res.ExitCode != 0 || !strings.Contains(clean, "TC=truecolor") || !strings.Contains(clean, "TERM=xterm-256color") {
				t.Fatalf("unexpected ps exit=%d clean=%q", *res.ExitCode, clean)
			}
			if !strings.Contains(psRaw.String(), "\x1b]133;A") {
				t.Fatalf("expected OSC 133;A prompt marker in raw PTY output, got %q", psRaw.String())
			}
			return
		}
	}
	t.Fatalf("ps session timed out: %q", CleanShellText(psRaw.String()))
}
