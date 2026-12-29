package CORE

import (
	"context"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestMatrixLifetimePerComputer(t *testing.T) {
	win := &matrixProject{Status: "运行中", Backend: "local", Container: "a"}
	d1 := &matrixProject{Status: "已休眠", Backend: "debian", Container: "b"}
	d2 := &matrixProject{Status: "待核验", Backend: "debian", Container: "c"}
	m := &matrixComputer{state: matrixRecord{Projects: map[string]*matrixProject{"a": win, "b": d1, "c": d2}}}
	if m.needsGuest() {
		t.Fatal("local and sleeping containers need no guest")
	}
	d1.Status = "运行中"
	if !m.needsGuest() {
		t.Fatal("running project lost its guest")
	}
	d2.Status = "运行中"
	d1.Container = ""
	if !m.needsGuest() {
		t.Fatal("one project detached the other")
	}
	m.closed = true
	if m.needsGuest() {
		t.Fatal("guest holds shutdown")
	}
}

func observeMatrixIdle(t *testing.T, ctx context.Context, m *matrixComputer, p *matrixProject, e matrixEngine) {
	t.Helper()
	started := time.Now()
	p.LastUse = started
	idleCtx, stop := context.WithCancel(ctx)
	defer stop()
	go m.reaper(idleCtx)
	for _, delta := range []time.Duration{time.Minute, 5 * time.Minute} {
		time.Sleep(time.Until(started.Add(delta + 3*time.Second)))
		m.mu.Lock()
		exists := p.Container != ""
		if exists {
			if err := m.probe(ctx, e, p); err != nil {
				m.mu.Unlock()
				t.Fatal(err)
			}
		}
		held := m.guest.alive()
		status := p.Status
		t.Log(delta, status, p.Stats, "attached", held, "availableMiB", matrixAvailableMemory()>>20)
		m.mu.Unlock()
		if exists != (delta == time.Minute) || exists && status != "运行中" || !exists && status != "已回收" || held != (exists && p.Backend == "debian") {
			t.Fatal("idle policy mismatch", exists, status, held)
		}
	}
}

// A failed long replay deliberately keeps its own test fixture. Resume
// only a pinned synthetic receipt, never select a distro by name prefix.
func TestMatrixResumeIdleFixture(t *testing.T) {
	dir := os.Getenv("AIEYRA_TEST_FIXTURE")
	if os.Getenv("AIEYRA_TEST_PC") != "debian" || dir == "" {
		t.Skip("existing opt-in synthetic private computer only")
	}
	root := os.Getenv("AIEYRA_PC_TEST_ROOT")
	if !filepath.IsAbs(root) || !matrixBoundDirectory(root, filepath.Dir(dir)) || !strings.HasPrefix(filepath.Base(dir), "Matrix 合成测试 ") || !matrixBoundDirectory(dir, dir) {
		t.Fatal("unbound fixture")
	}
	data, err := os.ReadFile(filepath.Join(dir, "computer.json"))
	if err != nil || matrixSHA(data) != os.Getenv("AIEYRA_TEST_FIXTURE_SHA") {
		t.Fatal("fixture changed")
	}
	manager, _ := matrixTestManager(t, nil)
	m, err := newMatrixComputer(manager.config, dir)
	if err != nil {
		t.Fatal(err)
	}
	p := m.state.Projects["默认项目"]
	if p == nil || len(m.state.Projects) != 1 || p.Backend != "debian" || p.Keep || p.Container == "" || m.state.Distro != "ready" || m.state.ID != os.Getenv("AIEYRA_TEST_FIXTURE_ID") || m.state.Images["debian"] != p.Image {
		t.Fatal("wrong computer")
	}
	sample := filepath.Join(m.projectPath(p), "output", "sample.txt")
	before, err := os.ReadFile(sample)
	if err != nil || string(before) != "内容 42\n" {
		t.Fatal("unexpected fixture artifact")
	}
	ctx := context.Background()
	m.base, err = filepath.Abs("../../../中枢/依赖/Matrix/Debian-13-amd64.wsl")
	if err != nil {
		t.Fatal(err)
	}
	e, err := m.engine(ctx, "debian")
	if err != nil || !p.idleGuest(ctx, e) {
		t.Fatal("busy or unverifiable guest", err)
	}
	// On failure, preserve the evidence until this same check can be retried.
	defer func() {
		if t.Failed() {
			p.Keep = true
		}
		m.close()
	}()
	if err = m.prepare(ctx, e, p); err != nil {
		t.Fatal(err)
	}
	session := m.guest
	if !session.alive() {
		t.Fatal("guest not held")
	}
	if err = m.prepare(ctx, e, p); err != nil || m.guest != session {
		t.Fatal("duplicate session", err)
	}
	if err = m.hibernate(ctx, e, p); err != nil || m.guest.alive() || session.alive() {
		t.Fatal("guest survived hibernation", err)
	}
	if err = m.prepare(ctx, e, p); err != nil || !m.guest.alive() {
		t.Fatal("guest did not resume", err)
	}
	observeMatrixIdle(t, ctx, m, p, e)
	after, err := os.ReadFile(sample)
	if err != nil || matrixSHA(before) != matrixSHA(after) {
		t.Fatal("output changed")
	}
	t.Logf("resumed isolated Debian, immutable output sha256=%s", matrixSHA(after))
	if err = m.uninstall(ctx, m.state.ID); err != nil {
		t.Fatal(err)
	}
	if m.state.Distro != "" || m.guest.alive() {
		t.Fatal("dedicated instance not released")
	}
}

func TestMatrixLifetimeStubChild(t *testing.T) {
	if os.Getenv("AIEYRA_TEST_MATRIX_HANG") == "" {
		return
	}
	// Deliberately ignore stdin EOF and hang until killed.
	time.Sleep(30 * time.Second)
	os.Exit(0)
}

func TestReleaseGuestKillsUnresponsiveProcess(t *testing.T) {
	cmd := exec.Command(os.Args[0], "-test.run=^TestMatrixLifetimeStubChild$")
	cmd.Env = append(os.Environ(), "AIEYRA_TEST_MATRIX_HANG=1")
	inPipe, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	outR, outW, err := os.Pipe()
	if err != nil {
		_ = inPipe.Close()
		t.Fatal(err)
	}
	cmd.Stdout = outW
	if err := cmd.Start(); err != nil {
		_ = inPipe.Close()
		_ = outW.Close()
		_ = outR.Close()
		t.Fatal(err)
	}
	_ = outW.Close()
	lease := &matrixLifetime{
		input: inPipe,
		done:  make(chan struct{}),
		grace: 120 * time.Millisecond,
		kill: func() {
			if cmd.Process != nil {
				_ = cmd.Process.Kill()
			}
			_ = outR.Close()
		},
	}
	go func() {
		defer close(lease.done)
		defer outR.Close()
		_, _ = io.Copy(io.Discard, outR)
		_ = cmd.Wait()
	}()
	mc := &matrixComputer{guest: lease}
	started := time.Now()
	mc.releaseGuest()
	elapsed := time.Since(started)
	if lease.alive() {
		t.Fatal("releaseGuest returned with unresponsive child still alive")
	}
	if elapsed > 4*time.Second {
		t.Fatalf("releaseGuest took too long to kill hung guest: %v", elapsed)
	}
}
