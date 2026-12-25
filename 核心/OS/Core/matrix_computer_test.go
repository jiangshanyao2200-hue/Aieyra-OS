package CORE

import (
	"bytes"
	"context"
	"crypto/sha256"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

func TestMatrixComputerLimitsAndRestart(t *testing.T) {
	root := t.TempDir()
	m, err := newMatrixComputer("", root)
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	for _, n := range []string{"../x", "默认项目", "x ", "", "\\x"} {
		if _, err := m.manage(ctx, pcRequest{Action: "new", Project: n}); err == nil {
			t.Fatal(n)
		}
	}
	if _, err := m.manage(ctx, pcRequest{Action: "new", Project: "测试 项目"}); err != nil {
		t.Fatal(err)
	}
	p := m.state.Projects["测试 项目"]
	p.Container = strings.Repeat("a", 64)
	if err := m.save(); err != nil {
		t.Fatal(err)
	}
	m.close()
	n, err := newMatrixComputer("", root)
	if err != nil {
		t.Fatal(err)
	}
	defer n.close()
	if n.state.Projects[p.Name].Status != "待核验" || n.state.ID != m.state.ID {
		t.Fatal("lost state")
	}
	var buf matrixBuffer
	buf.Write(bytes.Repeat([]byte("x"), 1<<20))
	if !buf.clipped || buf.buf.Len() != 65536 {
		t.Fatal("unbounded output")
	}
	if err := verifyMatrixBase(filepath.Join(root, "computer.json")); err == nil {
		t.Fatal("unverified base")
	}
}

func TestMatrixComputerWindows(t *testing.T) {
	if runtime.GOOS != "windows" {
		t.Skip("native Windows PTY")
	}
	manager, dir := matrixTestManager(t, nil)
	_, w := openCoreLinkHome(t, manager.config, dir)
	ctx := context.Background()
	m, err := w.computer()
	if err != nil {
		t.Fatal(err)
	}
	if _, err = w.Call(ctx, "workspace.computer", rawJSON(map[string]string{"action": "list"})); err != nil {
		t.Fatal(err)
	}
	if _, err = w.Call(ctx, "workspace.computer", rawJSON(map[string]string{"action": "list", "agent_id": "untrusted"})); err == nil {
		t.Fatal("wrong scope")
	}
	p := m.state.Projects["默认项目"]
	runMatrixTerminal(t, m, p, "windows", "Write-Output ('测试 '+(21*2)); exit 7\r", "测试 42", 7)
}

func runMatrixTerminal(t *testing.T, m *matrixComputer, p *matrixProject, target, cmd, expected string, code int) {
	t.Helper()
	ctx := context.Background()
	r := pcRequest{Project: p.Name, Target: target}
	call := func(action string) ShellResult {
		t.Helper()
		r.Action = action
		v, err := m.manage(ctx, r)
		if err != nil {
			t.Fatal(action, err)
		}
		res := v.(ShellResult)
		if res.Error != nil && !res.Pending() && res.ExitCode == nil {
			t.Fatal(action, res.Error)
		}
		return res
	}
	opened := call("open")
	if !opened.Pending() {
		t.Fatal(opened.State, opened.Error)
	}
	r.SessionID = opened.SessionID
	r.SessionGeneration = opened.Generation
	r.Confirm = p.Owner
	// This must remain a metadata-only path when the terminal is minimized.
	var active []desktopTerminal
	for end := time.Now().Add(time.Second); time.Now().Before(end); {
		var ok bool
		active, ok = m.activeTerminals()
		if ok {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	if len(active) != 1 || active[0].Session != opened.SessionID || active[0].Owner != p.Owner || active[0].Target != target || active[0].Generation != opened.Generation {
		t.Fatal("wrong task indicator", active)
	}
	m.mu.Lock()
	_, readable := m.activeTerminals()
	m.mu.Unlock()
	if readable {
		t.Fatal("a busy project was reported idle")
	}
	for _, wrongOwner := range []bool{true, false} {
		stale := r
		stale.Action = "read"
		if wrongOwner {
			stale.Confirm = matrixToken()
		} else {
			stale.SessionGeneration++
		}
		if _, err := m.manage(ctx, stale); err == nil {
			t.Fatal("accepted stale terminal identity")
		}
	}
	r.Columns = 84
	r.Rows = 20
	call("resize")
	time.Sleep(1200 * time.Millisecond)
	r.RequestID = matrixToken()
	r.Chars = cmd
	call("input")
	deadline := time.Now().Add(30 * time.Second)
	var output strings.Builder
	for time.Now().Before(deadline) {
		time.Sleep(150 * time.Millisecond)
		result := call("read")
		output.WriteString(result.TerminalOutput)
		r.Offset = result.NextOffset
		if result.ExitCode != nil && r.Offset >= result.LoggedBytes {
			if *result.ExitCode != code || !strings.Contains(CleanShellText(output.String()), expected) {
				t.Fatalf("exit=%v output=%q", *result.ExitCode, CleanShellText(output.String()))
			}
			t.Logf("%s terminal verified bytes=%d exit=%d", target, result.LoggedBytes, *result.ExitCode)
			return
		}
	}
	t.Fatalf("terminal timed out: %q", CleanShellText(output.String()))
}

// Explicit opt-in. Run inside a fresh local profile, never a daily project.
func TestMatrixComputerLive(t *testing.T) {
	backend := os.Getenv("AIEYRA_TEST_PC")
	if backend != "local" && backend != "debian" {
		t.Skip("set AIEYRA_TEST_PC to opt into a real environment")
	}
	manager, _ := matrixTestManager(t, nil)
	root, err := os.MkdirTemp(os.Getenv("AIEYRA_PC_TEST_ROOT"), "Matrix 合成测试 ")
	if err != nil {
		t.Fatal(err)
	}
	m, err := newMatrixComputer(manager.config, root)
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	m.base, err = filepath.Abs("../../../中枢/依赖/Matrix/Debian-13-amd64.wsl")
	if err != nil {
		t.Fatal(err)
	}
	p := m.state.Projects["默认项目"]
	clean := false
	defer func() {
		m.close()
		if clean && m.state.Distro == "" {
			if err := os.RemoveAll(root); err != nil {
				t.Error(err)
			}
		} else {
			t.Log("retained test", root, m.wslName(), p.Container, m.state.Images[backend])
		}
	}()
	do := func(action string) {
		t.Helper()
		start := time.Now()
		_, err := m.manage(ctx, pcRequest{Action: action, Project: p.Name, Backend: backend, Confirm: m.state.ID})
		if err != nil {
			t.Fatal(action, err)
		}
		t.Log(action, time.Since(start), p.EngineVersion, p.Stats)
	}
	if backend == "debian" {
		if os.Getenv("AIEYRA_TEST_PC_RESUME") == "1" {
			if err = m.beginInstall(ctx); err != nil {
				t.Fatal(err)
			}
			initial := m.installation()
			if m.state.Distro != "imported" || !initial.Registered || initial.VirtualDisk <= 0 {
				t.Fatal("private import not verifiable", m.state.Distro, initial.Registered, initial.VirtualDisk)
			}
			identity := m.state.ID
			m.close()
			copyDir := t.TempDir()
			if err = atomicWorkspaceFile(copyDir, "computer.json", rawJSON(m.state)); err != nil {
				t.Fatal(err)
			}
			duplicate, err := newMatrixComputer(manager.config, copyDir)
			if err != nil {
				t.Fatal(err)
			}
			if duplicate.ownsDistro(ctx) == nil {
				t.Fatal("a copied index was allowed to control the original distro")
			}
			duplicate.close()
			again, err := newMatrixComputer(manager.config, root)
			if err != nil {
				t.Fatal(err)
			}
			again.base = m.base
			m = again
			p = m.state.Projects[p.Name]
			if m.state.ID != identity || m.state.Distro != "imported" {
				t.Fatal("checkpoint lost across restart")
			}
			t.Logf("private import resumed, copied index refused, file=%d", initial.VirtualDisk)
		}
		do("install")
		if m.state.Distro != "ready" {
			t.Fatal("incomplete installation")
		}
	}
	do("prepare")
	e, err := m.engine(ctx, backend)
	if err != nil {
		t.Fatal(err)
	}
	id := p.Container
	if !p.idleGuest(ctx, e) {
		t.Fatal("could not confirm init and sleep in new dedicated guest")
	}
	if backend == "local" {
		copyComputer := &matrixComputer{state: m.state, root: t.TempDir()}
		clone, err := copyComputer.engine(ctx, backend)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = p.inspect(ctx, clone); err == nil {
			t.Fatal("copied profile owns the container")
		}
		if _, err = matrixImageIdentity(ctx, clone, p.Image); err == nil {
			t.Fatal("copied profile owns the image")
		}
		t.Log("copied profile refused by engine labels")
	}
	do("prepare")
	if id != p.Container {
		t.Fatal("not reused")
	}
	do("probe")
	p.Keep = true
	if err = m.save(); err != nil {
		t.Fatal(err)
	}
	m.close()
	base := m.base
	restored, err := newMatrixComputer(manager.config, root)
	if err != nil {
		t.Fatal(err)
	}
	m = restored
	m.base = base
	p = m.state.Projects[p.Name]
	if p.Status != "待核验" {
		t.Fatal("expected unverified state")
	}
	do("probe")
	if p.Container != id || p.Status != "运行中" {
		t.Fatal("restart lost original instance")
	}
	p.Keep = false
	p.Status = "创建中"
	p.Container = ""
	do("probe")
	if p.Container != id {
		t.Fatal("failed to reconcile interrupted create")
	}
	owner := p.Owner
	p.Owner = matrixToken()
	if _, err := p.inspect(ctx, e); err == nil {
		t.Fatal("wrong owner accepted")
	}
	p.Owner = owner
	runMatrixTerminal(t, m, p, "debian", ". /etc/os-release; test \"$ID-$VERSION_ID\" = debian-13 && test \"$PWD\" = /work && printf '内容 %d\\n' $((6*7)) | tee /output/sample.txt; exit 3\r", "内容 42", 3)
	artifact := filepath.Join(m.projectPath(p), "output", "sample.txt")
	before, readErr := os.ReadFile(artifact)
	if readErr != nil || strings.TrimSpace(string(before)) != "内容 42" {
		t.Fatal("missing synthetic output", readErr)
	}
	do("hibernate")
	if p.Status != "已休眠" || p.Container != id {
		t.Fatal("lost suspended project")
	}
	do("prepare")
	if p.Container != id || p.Status != "运行中" {
		t.Fatal("lost project on wake")
	}
	after, readErr := os.ReadFile(artifact)
	if readErr != nil || sha256.Sum256(after) != sha256.Sum256(before) {
		t.Fatal("project output changed")
	}
	t.Logf("backend=%s cwd=/work output=/output/sample.txt sha256=%x", backend, sha256.Sum256(after))
	if os.Getenv("AIEYRA_TEST_PC_IDLE") == "1" {
		observeMatrixIdle(t, ctx, m, p, e)
	} else {
		do("remove")
	}
	if data, err := os.ReadFile(filepath.Join(m.projectPath(p), "output", "sample.txt")); err != nil || strings.TrimSpace(string(data)) != "内容 42" {
		t.Fatal("output missing", err)
	}
	image := m.state.Images[backend]
	if owned, err := matrixImageIdentity(ctx, e, image); err != nil || !owned {
		t.Fatal("test image is not ours", err)
	}
	do("reimport")
	if image != m.state.Images[backend] {
		t.Fatal("healthy image duplicated")
	}
	if _, err = m.manage(ctx, pcRequest{Action: "purge", Backend: backend, Project: p.Name, Confirm: image}); err != nil {
		t.Fatal("release owned image", err)
	}
	if m.state.Images[backend] != "" {
		t.Fatal("stale image reference")
	}
	if backend == "debian" {
		// All test processes have already returned. No forced stop or global WSL shutdown.
		do("uninstall")
	}
	clean = true
}

func TestMatrixComputerResourceGate(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	ready := make(chan struct{})
	done := make(chan error, 1)
	go func() {
		done <- matrixAwaitCapacity(ctx, func() uint64 {
			select {
			case <-ready:
			default:
				close(ready)
			}
			return 32 << 20
		})
	}()
	<-ready
	cancel()
	if err := <-done; err != context.Canceled {
		t.Fatal("did not cancel at resource gate", err)
	}
	if err := matrixAwaitCapacity(context.Background(), func() uint64 { return 1 << 30 }); err != nil {
		t.Fatal(err)
	}
}

func TestDesktopToolsDirectoryMatchesAgents(t *testing.T) {
	directory := desktopDirectory()
	ids := make(map[string]bool)
	for _, tool := range desktopTools {
		if ids[tool.ID] || tool.Purpose == "" || !strings.Contains(directory, tool.Name+"（"+tool.Purpose+"）") {
			t.Fatal("目录与工具入口不一致", tool.ID)
		}
		ids[tool.ID] = true
	}
	if !ids["servers"] || !ids["terminal"] || ids["browser"] || ids["link"] || !strings.Contains(directory, "切勿索取凭据") {
		t.Fatal("公共工具边界变化")
	}
}
