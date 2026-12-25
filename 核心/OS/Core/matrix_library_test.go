package CORE

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func sampleMatrixTool() matrixDraft {
	return matrixDraft{"outline", "1.0.0", "去掉重复的行并排序", "LC_ALL=C sort -u", "z\nb\nz\n", "b\nz"}
}

func TestMatrixLibraryStaticAndRecovery(t *testing.T) {
	m, err := newMatrixComputer("", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	ctx := context.Background()
	s, err := m.shelf()
	if err != nil {
		t.Fatal(err)
	}
	p := m.state.Projects["默认项目"]
	d := sampleMatrixTool()
	for _, name := range []string{"abc/../x", "tool.a", "..", "bad command", ""} {
		bad := d
		bad.ID = name
		if _, err = m.propose(ctx, s, p, bad, "Aria", ""); err == nil {
			t.Fatal(name)
		}
	}
	hash, err := m.propose(ctx, s, p, d, "Aria", "")
	if err != nil {
		t.Fatal(err)
	}
	if hash2, err := m.propose(ctx, s, p, d, "Aria", ""); err != nil || hash2 != hash {
		t.Fatal("duplicate", err)
	}
	bad := d
	bad.Code = "exit 1"
	if _, err = m.propose(ctx, s, p, bad, "Aria", ""); err == nil {
		t.Fatal("conflict")
	}
	r := matrixToolArgs{Tool: d.ID, Version: d.Version, Text: "x"}
	for _, action := range []string{"activate", "trial", "verify", "disable", "run", "rollback"} {
		if _, err = m.library(ctx, p, "Aria", action, r); err == nil {
			t.Fatal("agent approved", action)
		}
	}
	if _, err = m.library(ctx, p, "用户", "activate", r); err == nil {
		t.Fatal("unverified")
	}
	delete(s.Versions, d.ID)
	if err = m.saveShelf(s); err != nil {
		t.Fatal(err)
	}
	if again, err := m.propose(ctx, s, p, d, "Aria", ""); err != nil || again != hash {
		t.Fatal("recovery", err)
	}
	if err = os.WriteFile(filepath.Join(m.shelfRoot(), "versions", d.ID, d.Version, "manifest.json"), []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err = m.asset(s, d.ID, d.Version); err == nil {
		t.Fatal("corruption")
	}
}

func TestMatrixLibraryLive(t *testing.T) {
	if os.Getenv("AIEYRA_TEST_PC") != "local" {
		t.Skip("requires explicitly enabled local Docker test")
	}
	ctx := context.Background()
	root, err := os.MkdirTemp(os.Getenv("AIEYRA_PC_TEST_ROOT"), "工具库独立验证 ")
	if err != nil {
		t.Fatal(err)
	}
	m, err := newMatrixComputer("", root)
	if err != nil {
		t.Fatal(err)
	}
	p := m.state.Projects["默认项目"]
	e, err := m.engine(ctx, "local")
	if err != nil {
		t.Fatal(err)
	}
	base, err := filepath.Abs("../../../中枢/依赖/Matrix/Debian-13-amd64.wsl")
	if err != nil {
		t.Fatal(err)
	}
	m.base = base
	defer func() {
		if m == nil {
			t.Log("retained test", root)
			return
		}
		if image := m.state.Images["local"]; image != "" {
			if _, err := m.manage(ctx, pcRequest{Action: "purge", Backend: "local", Project: p.Name, Confirm: image}); err != nil {
				t.Error("test image", err)
			}
		}
		m.close()
		if t.Failed() || m.state.Images["local"] != "" {
			t.Log("retained test", root)
		} else if err := os.RemoveAll(root); err != nil {
			t.Error(err)
		}
	}()
	d := sampleMatrixTool()
	a := matrixToolArgs{Tool: d.ID, Version: d.Version, Draft: &d, Roles: []string{"Vera", "Aria", "Sera"}, Text: "d\nc\nd\n"}
	run := func(action, actor string) any {
		t.Helper()
		result, err := m.library(ctx, p, actor, action, a)
		if err != nil {
			t.Fatal(action, err)
		}
		if action == "activate" || action == "disable" || action == "rollback" {
			a.GrantRevision++
		}
		return result
	}
	expect := func(actor, want string) {
		t.Helper()
		data := run("run", actor).(map[string]any)
		if out := data["output"]; out != want {
			t.Fatal(out, want)
		}
		rec := data["receipt"].(matrixReceipt)
		t.Log("verified", actor, rec.Version, rec.Millis, rec.Digest[:10])
		if b, err := os.ReadFile(filepath.Join(m.projectPath(p), "artifacts", rec.Artifact)); err != nil || string(b) != want {
			t.Fatal(err)
		}
	}
	reject := func(action, actor string) {
		t.Helper()
		if _, err := m.library(ctx, p, actor, action, a); err == nil {
			t.Fatal("should reject", action, actor)
		}
	}
	run("propose", "Aria")
	reject("run", "Vera")
	reject("run", "Sera")
	run("verify", "用户")
	reject("run", "Aria")
	run("activate", "用户")
	expect("Vera", "c\nd")
	expect("Aria", "c\nd")
	expect("Sera", "c\nd")
	reject("run", "Navi")
	a.Text = strings.Repeat("a", 16385)
	reject("run", "Aria")
	a.Text = "d\nc\nd\n"
	if _, err = m.manage(ctx, pcRequest{Action: "new", Project: "外部"}); err != nil {
		t.Fatal(err)
	}
	if _, err = m.library(ctx, m.state.Projects["外部"], "Vera", "run", a); err == nil {
		t.Fatal("cross project")
	}
	m.close()
	m, err = newMatrixComputer("", root)
	if err != nil {
		t.Fatal(err)
	}
	m.base = base
	p = m.state.Projects["默认项目"]
	expect("Vera", "c\nd")
	d.Code = "LC_ALL=C sort -ru"
	d.Expected = "z\nb"
	d.Version = "1.1.0"
	a.Version = d.Version
	run("propose", "Aria")
	run("verify", "用户")
	run("activate", "用户")
	expect("Vera", "d\nc")
	reject("rollback", "用户")
	a.Roles = nil
	run("rollback", "用户")
	a.Version = "1.0.0"
	reject("run", "Vera")
	expect("用户", "c\nd")
	a.Roles = []string{"Vera"}
	run("activate", "用户")
	expect("Vera", "c\nd")
	reject("run", "Sera")
	a.Roles = nil
	run("disable", "用户")
	reject("run", "Vera")
	d.Version = "2.0.0"
	a.Version = d.Version
	d.Code = "test ! -e /output && test ! -e /input && test ! -S /var/run/docker.sock && test ! -w /etc && test $(id -u) = 65534 && printf 'isolated'"
	d.Expected = "isolated"
	run("propose", "Vera")
	run("verify", "用户")
	d.Version = "3.0.0"
	a.Version = d.Version
	d.Code = "exit 9"
	run("propose", "Aria")
	reject("verify", "用户")
	d.Version = "4.0.0"
	a.Version = d.Version
	d.Code = "sleep 20"
	run("propose", "Aria")
	s, err := m.shelf()
	if err != nil {
		t.Fatal(err)
	}
	stuck, err := m.asset(s, d.ID, d.Version)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = m.runAsset(ctx, p, stuck, "ok", 300*time.Millisecond, nil); !errors.Is(err, context.DeadlineExceeded) {
		t.Fatal("timeout", err)
	}
	if _, err := os.Stat(filepath.Join(root, p.journal())); !os.IsNotExist(err) {
		t.Fatal("unfinished timeout", err)
	}
	child, stop := context.WithCancel(ctx)
	defer stop()
	timer := time.AfterFunc(1300*time.Millisecond, stop)
	defer timer.Stop()
	if _, err = m.runAsset(child, p, stuck, "ok", 8*time.Second, nil); !errors.Is(err, context.Canceled) || child.Err() == nil {
		t.Fatal("cancel", err)
	}
	if _, err := os.Stat(filepath.Join(root, p.journal())); !os.IsNotExist(err) {
		t.Fatal("unfinished cancellation", err)
	}
	if ids, err := e.run(ctx, matrixShort, "ps", "-aq", "--filter", "label=io.aieyra.project="+p.Owner); err != nil || ids != "" {
		t.Fatal("tool leak", ids, err)
	}
}
