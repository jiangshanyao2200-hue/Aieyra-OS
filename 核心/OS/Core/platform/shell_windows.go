// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/platform/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: DefaultShell; DesktopDirectory; windowsShellProcess; StartShellProcess; Write; Stop; Wait; Resize; Close
// Impact: python -B scripts/code-atlas.py show Core/platform/shell_windows.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

//go:build windows

package platform

import (
	"fmt"
	"io"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"sync"
	"syscall"
	"time"
	"unicode/utf16"
	"unsafe"

	"github.com/aieyra/aieyra-os/contracts/storage"
	"golang.org/x/sys/windows"
)

func anchoredWindowsExecutable(envVar, fallbackRoot string, rel ...string) string {
	for _, rawRoot := range []string{os.Getenv(envVar), fallbackRoot} {
		root := strings.TrimSpace(rawRoot)
		if len(root) < 3 || root[1] != ':' || (root[2] != '\\' && root[2] != '/') {
			continue
		}
		drive := root[0]
		if !((drive >= 'A' && drive <= 'Z') || (drive >= 'a' && drive <= 'z')) {
			continue
		}
		bad := false
		for _, r := range root {
			if r < 0x20 || r == 0x7f {
				bad = true
				break
			}
		}
		if bad || strings.HasPrefix(root, `\\`) || strings.HasPrefix(root, "//") || strings.HasPrefix(root, `\??\`) || strings.HasPrefix(root, `/??/`) {
			continue
		}
		parts := append([]string{filepath.Clean(root)}, rel...)
		candidate := filepath.Join(parts...)
		st, err := os.Lstat(candidate)
		if err != nil || !st.Mode().IsRegular() || st.Mode()&os.ModeSymlink != 0 || storage.IsRedirectedEntry(candidate, st) {
			continue
		}
		return candidate
	}
	return ""
}

func DefaultShell() (string, error) {
	// Prefer anchored local drive system executables over PATH lookups so a
	// rogue pwsh.exe/powershell.exe in a writable PATH directory cannot hijack
	// the privileged ConPTY bridge.
	anchored := []string{
		anchoredWindowsExecutable("ProgramFiles", `C:\Program Files`, "PowerShell", "7", "pwsh.exe"),
		anchoredWindowsExecutable("ProgramFiles(x86)", `C:\Program Files (x86)`, "PowerShell", "7", "pwsh.exe"),
		anchoredWindowsExecutable("SystemRoot", `C:\Windows`, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
		anchoredWindowsExecutable("SystemRoot", `C:\Windows`, "System32", "cmd.exe"),
	}
	for _, candidate := range anchored {
		if candidate != "" {
			return candidate, nil
		}
	}
	for _, name := range []string{"pwsh.exe", "powershell.exe", "cmd.exe"} {
		if p, e := exec.LookPath(name); e == nil {
			return p, nil
		}
	}
	return "", fmt.Errorf("未找到 PowerShell 或 cmd")
}

func DesktopDirectory() string {
	directory, err := windows.KnownFolderPath(windows.FOLDERID_Desktop, windows.KF_FLAG_DEFAULT)
	if err != nil {
		return ""
	}
	return directory
}

type windowsShellProcess struct {
	mu                    sync.Mutex
	process, job, console windows.Handle
	consoleMu             sync.Mutex
	input, output         *os.File
	drained               chan struct{}
	closeOnce             sync.Once
}

func envKeyUpper(entry string) string {
	// Windows per-drive cwd entries have the form "=C:=C:\dir"; split after index 0.
	start := 0
	if strings.HasPrefix(entry, "=") {
		start = 1
	}
	if idx := strings.IndexByte(entry[start:], '='); idx >= 0 {
		return strings.ToUpper(entry[:start+idx])
	}
	return strings.ToUpper(entry)
}

func encodeWindowsEnvBlock(environ []string) ([]uint16, error) {
	if environ == nil {
		return nil, nil
	}
	env := make([]string, 0, len(environ))
	indexByKey := make(map[string]int, len(environ))
	for _, item := range environ {
		if item == "" || strings.ContainsRune(item, '\x00') {
			return nil, fmt.Errorf("invalid environment entry")
		}
		start := 0
		if strings.HasPrefix(item, "=") {
			start = 1
		}
		eq := strings.IndexByte(item[start:], '=')
		if eq <= 0 {
			return nil, fmt.Errorf("invalid environment entry")
		}
		key := strings.ToUpper(item[:start+eq])
		if pos, exists := indexByKey[key]; exists {
			env[pos] = item
		} else {
			indexByKey[key] = len(env)
			env = append(env, item)
		}
	}
	sort.Slice(env, func(i, j int) bool {
		ki, kj := envKeyUpper(env[i]), envKeyUpper(env[j])
		if ki != kj {
			return ki < kj
		}
		return env[i] < env[j]
	})
	return utf16.Encode([]rune(strings.Join(env, "\x00") + "\x00\x00")), nil
}

func StartShellProcess(req ProcessRequest, output io.Writer) (Process, error) {
	p := &windowsShellProcess{drained: make(chan struct{})}
	job, err := windows.CreateJobObject(nil, nil)
	if err != nil {
		return nil, err
	}
	p.job = job
	limits := windows.JOBOBJECT_EXTENDED_LIMIT_INFORMATION{}
	limits.BasicLimitInformation.LimitFlags = windows.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
	if _, err = windows.SetInformationJobObject(job, windows.JobObjectExtendedLimitInformation, uintptr(unsafe.Pointer(&limits)), uint32(unsafe.Sizeof(limits))); err != nil {
		p.Close()
		return nil, err
	}
	var ir, iw, or, ow windows.Handle
	security := &windows.SecurityAttributes{Length: uint32(unsafe.Sizeof(windows.SecurityAttributes{})), InheritHandle: 1}
	if err = windows.CreatePipe(&ir, &iw, security, 0); err != nil {
		p.Close()
		return nil, err
	}
	if err = windows.CreatePipe(&or, &ow, security, 0); err != nil {
		windows.CloseHandle(ir)
		windows.CloseHandle(iw)
		p.Close()
		return nil, err
	}
	defer windows.CloseHandle(ir)
	defer windows.CloseHandle(ow)
	p.input = os.NewFile(uintptr(iw), "shell-stdin")
	p.output = os.NewFile(uintptr(or), "shell-stdout")
	if err = windows.SetHandleInformation(iw, windows.HANDLE_FLAG_INHERIT, 0); err != nil {
		p.Close()
		return nil, err
	}
	if err = windows.SetHandleInformation(or, windows.HANDLE_FLAG_INHERIT, 0); err != nil {
		p.Close()
		return nil, err
	}
	attributeCount := uint32(1)
	attrs, err := windows.NewProcThreadAttributeList(attributeCount)
	if err != nil {
		p.Close()
		return nil, err
	}
	defer attrs.Delete()
	si := windows.StartupInfoEx{ProcThreadAttributeList: attrs.List()}
	si.Cb = uint32(unsafe.Sizeof(si))
	flags := uint32(windows.EXTENDED_STARTUPINFO_PRESENT | windows.CREATE_UNICODE_ENVIRONMENT | windows.CREATE_SUSPENDED)
	inherit := false
	var handles []windows.Handle
	if req.TTY {
		// Attach the child directly to the ConPTY pseudoconsole. Setting
		// STARTF_USESTDHANDLES with NULL handles and inherit=false prevents the
		// child from inheriting redirected pipes from a non-console/test parent
		// while letting ConPTY supply CONIN$/CONOUT$ natively.
		si.Flags = windows.STARTF_USESTDHANDLES
		if err = windows.CreatePseudoConsole(windows.Coord{X: 120, Y: 30}, ir, ow, 0, &p.console); err != nil {
			p.Close()
			return nil, fmt.Errorf("无法创建交互终端：%w", err)
		}
		update := windows.NewLazySystemDLL("kernel32.dll").NewProc("UpdateProcThreadAttribute")
		ok, _, e := update.Call(uintptr(unsafe.Pointer(attrs.List())), 0, windows.PROC_THREAD_ATTRIBUTE_PSEUDOCONSOLE, uintptr(p.console), unsafe.Sizeof(p.console), 0, 0)
		if ok == 0 {
			p.Close()
			return nil, e
		}
	} else {
		inherit = true
		flags |= windows.CREATE_NO_WINDOW
		si.Flags = windows.STARTF_USESTDHANDLES
		si.StdInput, si.StdOutput, si.StdErr = ir, ow, ow
		handles = []windows.Handle{ir, ow}
		if err = attrs.Update(windows.PROC_THREAD_ATTRIBUTE_HANDLE_LIST, unsafe.Pointer(&handles[0]), uintptr(len(handles))*unsafe.Sizeof(handles[0])); err != nil {
			p.Close()
			return nil, err
		}
	}
	defer runtime.KeepAlive(handles)
	args := append([]string{req.Shell}, req.Args...)
	for i, a := range args {
		args[i] = syscall.EscapeArg(a)
	}
	line := strings.Join(args, " ")
	if !req.TTY && ShellWordName(req.Shell) == "cmd" && req.Command != "" {
		line = syscall.EscapeArg(req.Shell) + ` /d /s /c "` + req.Command + `"`
	}
	cmd, err := windows.UTF16PtrFromString(line)
	if err != nil {
		p.Close()
		return nil, err
	}
	cwd, err := windows.UTF16PtrFromString(req.Workdir)
	if err != nil {
		p.Close()
		return nil, err
	}
	block, err := encodeWindowsEnvBlock(req.Environment)
	if err != nil {
		p.Close()
		return nil, err
	}
	var envPtr *uint16
	if len(block) > 0 {
		envPtr = &block[0]
	}
	var pi windows.ProcessInformation
	err = windows.CreateProcess(nil, cmd, nil, nil, inherit, flags, envPtr, cwd, &si.StartupInfo, &pi)
	runtime.KeepAlive(handles)
	runtime.KeepAlive(block)
	runtime.KeepAlive(si)
	if err != nil {
		p.Close()
		return nil, err
	}
	p.mu.Lock()
	p.process = pi.Process
	p.mu.Unlock()
	defer windows.CloseHandle(pi.Thread)
	// 创建时挂起，先加入 Job 再运行，消除子进程抢先逃出生命周期的窗口。
	if err = windows.AssignProcessToJobObject(job, pi.Process); err != nil {
		windows.TerminateProcess(pi.Process, 1)
		p.Close()
		return nil, err
	}
	if _, err = windows.ResumeThread(pi.Thread); err != nil {
		_ = p.Stop()
		p.Close()
		return nil, err
	}
	go func() { io.Copy(output, p.output); close(p.drained) }()
	return p, nil
}

func (p *windowsShellProcess) closeConsole() {
	p.consoleMu.Lock()
	defer p.consoleMu.Unlock()
	if p.console != 0 {
		windows.ClosePseudoConsole(p.console)
		p.console = 0
	}
}

func (p *windowsShellProcess) Write(b []byte) (int, error) { return p.input.Write(b) }
func (p *windowsShellProcess) Stop() error {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.job == 0 {
		return nil
	}
	return windows.TerminateJobObject(p.job, 1)
}
func (p *windowsShellProcess) Wait() (int, error) {
	p.mu.Lock()
	var waitProc windows.Handle
	var dupErr error
	if p.process != 0 {
		cur := windows.CurrentProcess()
		dupErr = windows.DuplicateHandle(cur, p.process, cur, &waitProc, 0, false, windows.DUPLICATE_SAME_ACCESS)
	}
	p.mu.Unlock()
	if waitProc == 0 {
		if dupErr != nil {
			return 0, dupErr
		}
		return 0, fmt.Errorf("process closed")
	}
	defer windows.CloseHandle(waitProc)
	_, err := windows.WaitForSingleObject(waitProc, windows.INFINITE)
	var code uint32
	if err == nil {
		err = windows.GetExitCodeProcess(waitProc, &code)
	}
	// 父命令结束后不遗留脱管的子进程；持续服务应让顶层命令保持运行。
	p.mu.Lock()
	if p.job != 0 {
		_ = windows.TerminateJobObject(p.job, code)
	}
	p.mu.Unlock()
	p.closeConsole()
	select {
	case <-p.drained:
	case <-time.After(2 * time.Second):
		p.output.Close()
		select {
		case <-p.drained:
		case <-time.After(time.Second):
		}
	}
	return int(code), err
}
func (p *windowsShellProcess) Resize(columns, rows int) error {
	if columns <= 0 || rows <= 0 || columns > math.MaxInt16 || rows > math.MaxInt16 {
		return fmt.Errorf("invalid PTY dimensions: %dx%d", columns, rows)
	}
	p.consoleMu.Lock()
	defer p.consoleMu.Unlock()
	if p.console == 0 {
		return fmt.Errorf("process has no PTY")
	}
	return windows.ResizePseudoConsole(p.console, windows.Coord{X: int16(columns), Y: int16(rows)})
}

func (p *windowsShellProcess) Close() {
	p.closeOnce.Do(func() {
		p.mu.Lock()
		job, proc := p.job, p.process
		p.job, p.process = 0, 0
		p.mu.Unlock()
		if job != 0 {
			windows.CloseHandle(job)
		}
		p.closeConsole()
		if p.input != nil {
			p.input.Close()
		}
		if p.output != nil {
			p.output.Close()
		}
		if proc != 0 {
			windows.CloseHandle(proc)
		}
	})
}
