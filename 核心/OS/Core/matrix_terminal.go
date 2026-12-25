package CORE

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"time"

	"github.com/aieyra/aieyra-os/CORE/platform"
)

func (m *matrixComputer) projectPath(p *matrixProject) string {
	return filepath.Join(m.root, "projects", p.Owner)
}

// A minimized PTY should not have to stream its output just to paint
// a task indicator. A contended observation is unavailable, never "idle".
type desktopTerminal struct {
	Project    string `json:"project"`
	Owner      string `json:"owner"`
	Target     string `json:"target"`
	Session    int    `json:"session_id"`
	Generation int    `json:"generation"`
}

func (m *matrixComputer) activeTerminals() ([]desktopTerminal, bool) {
	if !m.mu.TryLock() {
		return nil, false
	}
	defer m.mu.Unlock()
	if m.closed {
		return nil, false
	}
	list := make([]desktopTerminal, 0, 5)
	for name, p := range m.state.Projects {
		for _, target := range []string{"windows", "debian"} {
			s := m.shells[p.Owner+"-"+target]
			if s == nil {
				continue
			}
			jobs, ok := s.TrySnapshots()
			if !ok {
				return nil, false
			}
			for _, job := range jobs {
				if job.Pending() && job.SessionID > 0 {
					list = append(list, desktopTerminal{Project: name, Owner: p.Owner, Target: target, Session: job.SessionID, Generation: job.Generation})
				}
			}
		}
	}
	sort.Slice(list, func(i, j int) bool {
		a, b := list[i], list[j]
		if a.Project != b.Project {
			return a.Project < b.Project
		}
		if a.Target != b.Target {
			return a.Target < b.Target
		}
		return a.Session < b.Session
	})
	return list, true
}

func (m *matrixComputer) hasTerminal(p *matrixProject, target string) bool {
	if s := m.shells[p.Owner+"-"+target]; s != nil {
		for _, r := range s.Snapshots() {
			if r.Pending() {
				return true
			}
		}
	}
	return false
}
func (m *matrixComputer) mounts(ctx context.Context, p *matrixProject) ([]string, error) {
	var args []string
	for _, name := range []string{"input", "output"} {
		path := filepath.Join(m.projectPath(p), name)
		if err := matrixEnsureDir(path); err != nil {
			return nil, err
		}
		if p.Backend == "debian" {
			var err error
			path, err = matrixCommand(ctx, matrixShort, nil, m.wslCommand("/usr/bin/wslpath", "-u", path)...)
			if err != nil {
				return nil, err
			}
		}
		access := "rw"
		if name == "input" {
			access = "ro"
		}
		args = append(args, "--volume", path+":/"+name+":"+access)
	}
	return args, nil
}
func sameMatrixDir(a, b string) bool {
	x, err := os.Stat(a)
	if err != nil {
		return false
	}
	y, err := os.Stat(b)
	if err != nil {
		return false
	}
	return os.SameFile(x, y) && filepath.Clean(a) == filepath.Clean(b)
}

func (m *matrixComputer) terminal(ctx context.Context, p *matrixProject, r pcRequest) (any, error) {
	if r.Target != "windows" && r.Target != "debian" {
		return nil, errors.New("请选择 Windows 或 Debian 终端")
	}
	if r.Confirm != "" && r.Confirm != p.Owner {
		return nil, errors.New("终端项目已变化，请重新选择")
	}
	key := p.Owner + "-" + r.Target
	s := m.shells[key]
	if s == nil {
		dir := m.projectPath(p)
		if err := matrixEnsureDir(dir); err != nil {
			return nil, err
		}
		logDir := filepath.Join(m.root, "terminals", key)
		if err := matrixEnsureDir(logDir); err != nil {
			return nil, err
		}
		var err error
		s, err = newPrivateShellManager(m.config, dir, logDir)
		if err != nil {
			return nil, err
		}
		m.shells[key] = s
	}
	var result ShellResult
	switch r.Action {
	case "terminals":
		rows := s.Snapshots()
		for i := range rows {
			rows[i] = cleanMatrixSession(rows[i])
		}
		return rows, nil
	case "open":
		if m.hasTerminal(p, r.Target) {
			return nil, errors.New("此项目已有同类终端，请直接接管")
		}
		live := 0
		for _, shell := range m.shells {
			for _, job := range shell.Snapshots() {
				if job.Pending() {
					live++
				}
			}
		}
		if live >= 5 {
			return nil, errors.New("已打开 5 个终端，请先停止一个会话")
		}
		var cmd string
		if r.Target == "debian" {
			if p.Container == "" {
				return nil, errors.New("请先创建项目环境")
			}
			e, err := m.engine(ctx, p.Backend)
			if err != nil {
				return nil, err
			}
			if err = m.prepare(ctx, e, p); err != nil {
				return nil, err
			}
			cmd = matrixShell(e.argv("exec", "-it", p.Container, "/bin/sh", "-i")...)
		} else {
			shell, err := platform.DefaultShell()
			if err != nil {
				return nil, err
			}
			if runtime.GOOS == "windows" {
				cmd = matrixShell(shell, "-NoLogo", "-NoProfile")
			} else {
				cmd = matrixShell(shell, "-i")
			}
		}
		result = s.Execute(ctx, ToolCall{ID: matrixToken(), Function: FunctionCall{Name: "exec_command", Arguments: string(rawJSON(map[string]any{"cmd": cmd, "tty": true, "background": true, "yield_time_ms": 180, "timeout_ms": 0}))}})
	default:
		job := s.job(r.SessionID)
		if job == nil {
			return nil, errors.New("此项目没有该终端")
		}
		if r.Confirm != "" || r.SessionGeneration != 0 {
			job.mu.Lock()
			generation := job.result.Generation
			job.mu.Unlock()
			if generation != r.SessionGeneration {
				return nil, errors.New("终端代次已变化，请重新选择")
			}
		}
		switch r.Action {
		case "read":
			result = job.terminalRead(r.Offset, r.secrets...)
		case "input", "stop":
			r.Terminate = r.Action == "stop"
			result = job.userInput(ctx, r.workspaceTerminalRequest)
		case "resize":
			result = job.resize(r.Columns, r.Rows)
		default:
			return nil, errors.New("未知终端操作")
		}
	}
	if !result.OK && result.Error != nil && result.SessionID == 0 {
		return nil, errors.New(result.Error.Message)
	}
	if r.Target == "debian" && r.Action != "read" {
		p.LastUse = time.Now().UTC()
	}
	return cleanMatrixSession(result), nil
}
func cleanMatrixSession(r ShellResult) ShellResult {
	r.Output, r.OutputRef, r.Cmd, r.Shell, r.Workdir = "", "", "", "", ""
	return r
}
