// AI-CHAIN: link.canvas -> core.rpc | The existing ShellManager controls an isolated Matrix guest. | link | link.lino
package CORE

import (
	"bytes"
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"time"

	terminaltool "github.com/aieyra/aieyra-os/tool/base/official/terminal"
)

// A guest gets a snapshot, never a bind mount or an engine socket. Only host
// generated arguments reach matrixShell. Both the script and the source cross
// on stdin. Each exec gets a clean guest and only apply_patch changes the unit.
type linoTerminal struct {
	shell  *ShellManager
	engine matrixEngine
	guest  matrixProject
	active int
}

func (l *linoTerminal) reap() error {
	g := l.guest
	if g.Container == "" {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
	defer cancel()
	info, err := g.inspect(ctx, l.engine)
	if err != nil || info.Config.Labels[matrixHostLabel] != l.engine.binding() || info.Config.Labels["io.aieyra.project"] != g.Name {
		return errors.New("隔离终端归属无法确认")
	}
	if _, err = l.engine.run(ctx, matrixShort, "container", "rm", "--force", g.Container); err != nil {
		return errors.New("隔离终端清理未确认")
	}
	l.guest = matrixProject{}
	l.active = 0
	return nil
}

func (l *linoTerminal) close() {
	if l.shell != nil {
		l.shell.Close()
	}
	_ = l.reap()
}

// A cold local WSL engine can outlive the first metadata deadline. Only
// repeat discovery, never container creation, stdin or a command.
func linoEngine(ctx context.Context, pc *matrixComputer, backend string) (matrixEngine, error) {
	if backend != "local" {
		return pc.engine(ctx, backend)
	}
	discovery, cancel := context.WithTimeout(ctx, 24*time.Second)
	defer cancel()
	for {
		e, err := pc.engine(discovery, backend)
		if !errors.Is(err, context.DeadlineExceeded) || discovery.Err() != nil {
			return e, err
		}
	}
}

func (l *linoTerminal) start(ctx context.Context, pc *matrixComputer, root string, req ShellCommand) (r ShellResult) {
	if req.Shell != "" || req.Env != nil || req.TTY || req.Background || req.Login || req.TimeoutMS != nil || req.Parallel != nil ||
		(req.Workdir != "" && req.Workdir != ".") || strings.TrimSpace(req.Cmd) == "" || len(req.Cmd) > 32<<10 || strings.ContainsRune(req.Cmd, 0) {
		return shellFailure("invalid_arguments", "只支持隔离副本根目录下的 sh 命令")
	}
	if l.active != 0 {
		if l.shell != nil {
			if job := l.shell.job(l.active); job != nil {
				job.mu.Lock()
				pending := job.result.Pending()
				job.mu.Unlock()
				if pending {
					return shellFailure("busy", "请先等待或停止当前隔离进程")
				}
			}
		}
		if err := l.reap(); err != nil {
			return shellFailure("cleanup_unknown", err.Error())
		}
		l.active = 0
	}
	if l.guest.Container != "" {
		if err := l.reap(); err != nil {
			return shellFailure("cleanup_unknown", err.Error())
		}
	}
	data, err := linoRead(filepath.Join(root, "work"), linoUnit)
	if err != nil || len(data) > 48<<10 {
		return shellFailure("scope", "搜索副本不可用")
	}
	if l.shell == nil {
		l.shell, err = NewShellManager(root, filepath.Join(root, "sessions"))
		if err != nil {
			return shellFailure("scope", "无法打开任务终端")
		}
	}
	if err := matrixAwaitCapacity(ctx, matrixAvailableMemory); err != nil {
		return shellFailure("capacity", "隔离资源不足，本次命令未执行")
	}
	pc.mu.Lock()
	if pc.closed {
		pc.mu.Unlock()
		return shellFailure("offline", "Matrix 已关闭")
	}
	backend := "local"
	if pc.state.Distro == "ready" {
		backend = "debian"
	}
	e, err := linoEngine(ctx, pc, backend)
	if err != nil {
		pc.mu.Unlock()
		return shellFailure("offline", "本机 Matrix 引擎未就绪，命令未执行")
	}
	image, err := pc.baseImage(ctx, e, backend)
	pc.mu.Unlock()
	if err != nil {
		return shellFailure("image_unavailable", "未取得已核验的 Debian 镜像，命令未执行")
	}
	g := matrixProject{Backend: backend, Image: image, Owner: matrixToken(), Name: matrixToken()}
	args := append([]string{"create", "--init", "--name", g.containerName(), "--label", matrixOwnerLabel + "=" + g.Owner, "--label", matrixHostLabel + "=" + e.binding(), "--label", "io.aieyra.project=" + g.Name}, g.limits()...)
	// The guest also has a host-independent lifetime limit if the app exits.
	args = append(args, g.Image, "/bin/sleep", "120")
	if ctx.Err() != nil {
		return shellFailure("cancelled", "已取消")
	}
	id, err := e.run(context.WithoutCancel(ctx), 25*time.Second, args...)
	if err != nil || !matrixDigest.MatchString(id) {
		return shellFailure("create_failed", "未取得隔离终端编号")
	}
	g.Container = id
	l.engine, l.guest = e, g
	defer func() {
		if l.active == 0 {
			if e := l.reap(); e != nil {
				r = shellFailure("cleanup_unknown", e.Error())
			}
		}
	}()
	if _, err = g.inspect(ctx, e); err != nil {
		return shellFailure("scope", "隔离环境未通过归属核对")
	}
	if _, err = e.run(ctx, matrixShort, "start", id); err != nil {
		return shellFailure("start_failed", "隔离环境未启动")
	}
	for _, item := range []struct {
		name string
		data []byte
	}{{linoUnit, data}, {"/tmp/task.sh", []byte(req.Cmd)}} {
		_, err = matrixCommand(ctx, matrixShort, bytes.NewReader(item.data), e.argv("exec", "-i", id, "/usr/bin/tee", item.name)...)
		if err != nil {
			return shellFailure("copy_failed", "无法传入副本，未运行命令")
		}
	}
	timeout := 90000
	req = ShellCommand{Cmd: matrixShell(e.argv("exec", "-i", id, "/bin/sh", "/tmp/task.sh")...), YieldTimeMS: req.YieldTimeMS, MaxOutputTokens: req.MaxOutputTokens, TimeoutMS: &timeout}
	r = l.shell.start(ctx, req)
	if r.Pending() {
		l.active = r.SessionID
	}
	return r
}

func (l *linoTerminal) run(ctx context.Context, p *portableRun, t *linoTask, c ToolCall) (any, error) {
	bound, ok := ctx.Value(programAgentContextKey{}).(programAgentContext)
	if !ok || bound.manager != p.manager {
		return nil, errLinoDenied
	}
	w, e := bound.primaryWorkspace(ctx)
	if e != nil {
		return nil, errors.New("当前桌面未绑定工作电脑")
	}
	pc, e := w.computer()
	if e != nil {
		return nil, errors.New("工作电脑不可用")
	}
	return l.invoke(ctx, pc, t.root, c)
}

func (l *linoTerminal) invoke(ctx context.Context, pc *matrixComputer, root string, c ToolCall) (ShellResult, error) {
	// The standard terminal decoder owns action translation, input, log offsets
	// and cancellation. Session IDs never resolve against the desktop Shell.
	r, e := terminaltool.Execute(ctx, c, terminaltool.Service[ShellResult]{
		Start: func(ctx context.Context, req ShellCommand) ShellResult { return l.start(ctx, pc, root, req) },
		Input: func(ctx context.Context, req ShellInput) ShellResult {
			if l.shell == nil || l.shell.job(req.SessionID) == nil {
				return shellFailure("session_missing", "进程不属于此副本")
			}
			r := l.shell.input(ctx, req)
			if l.active == req.SessionID && (req.Terminate || !r.Pending() && r.SessionID == req.SessionID) {
				if e := l.reap(); e != nil {
					return shellFailure("cleanup_unknown", e.Error())
				}
			}
			return r
		},
		Read: func(_ context.Context, req ShellRead) ShellResult {
			if l.shell == nil || l.shell.job(req.SessionID) == nil {
				return shellFailure("session_missing", "进程不属于此副本")
			}
			r := l.shell.read(req)
			if l.active == req.SessionID && !r.Pending() {
				if e := l.reap(); e != nil {
					return shellFailure("cleanup_unknown", e.Error())
				}
			}
			return r
		},
	})
	if e != nil {
		return ShellResult{}, linoBadInput("terminal")
	}
	r.Cmd, r.CmdNotice, r.Description, r.Workdir, r.OutputRef, r.Shell = "", "", "", "", "", ""
	if r.Error != nil && (strings.Contains(r.Error.Message, root) || strings.Contains(r.Error.Message, os.TempDir())) {
		r.Error.Message = "隔离终端未完成操作"
	}
	return r, nil
}
