package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestMatrixReimportChecksRemainingSpace(t *testing.T) {
	p := matrixInstallation{WSL: true, Measured: true, Available: matrixEngineArchive + 1, Payload: matrixInstallPayload, EngineArchive: matrixEngineArchive}
	if p.check("importing") == nil {
		t.Error("missing distribution bypassed full space check")
	}
	p.Registered = true
	if err := p.check("importing"); err != nil {
		t.Error("charged for a registered distribution", err)
	}
	p.Available = 0
	if p.check("importing") == nil {
		t.Error("missing engine space was ignored")
	}
	if p.check("engine") != nil {
		t.Error("charged for an installed engine")
	}
}

func TestMatrixInstallDiagnosisAndRecovery(t *testing.T) {
	dir := t.TempDir()
	p := matrixInstallation{Directory: dir, WSL: false, Available: 10 << 30, Measured: true, Payload: matrixInstallPayload}
	if err := p.check(""); err == nil || !strings.Contains(err.Error(), "WSL") {
		t.Fatal("missing WSL reported ready", err)
	}
	p.WSL = true
	p.Available = 6 << 20
	if p.check("") == nil || p.check("imported") == nil {
		t.Fatal("out of space passed")
	}
	p.Available = matrixEngineArchive + 1
	if p.check("") == nil || p.check("imported") != nil || p.check("engine") != nil {
		t.Fatal("charged for a saved installation")
	}
	p.Measured = false
	if err := p.check(""); err != nil {
		t.Fatal("unknown free space is not proof of a shortage")
	}
	m, err := newMatrixComputer("", dir)
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	if err = os.Mkdir(m.distroDir(), 0700); err != nil {
		t.Fatal(err)
	}
	if !matrixBoundDirectory(m.distroDir(), m.distroDir()) || matrixBoundDirectory(m.distroDir(), dir) {
		t.Fatal("wrong registration directory")
	}
	if m.importDistro(context.Background()) == nil || m.state.Distro != "" {
		t.Fatal("adopted a pre-existing directory")
	}
	if plan := m.installation(); !plan.DestinationBlocked || plan.Registered {
		t.Fatal("existing unbound directory allowed by preflight")
	}
	for _, s := range []string{"importing", "registered", "imported", "engine", "ready"} {
		if err = m.checkpoint(s); err != nil {
			t.Fatal(err)
		}
		reopened, e := newMatrixComputer("", dir)
		if e != nil {
			t.Fatal(e)
		}
		if reopened.state.ID != m.state.ID || reopened.state.Distro != s {
			t.Fatal("checkpoint lost on restart", s)
		}
		ctx, cancel := context.WithCancel(context.Background())
		cancel()
		if !errors.Is(reopened.importDistro(ctx), context.Canceled) {
			t.Fatal("cancellation ignored before import", s)
		}
		reopened.close()
	}
	if m.checkpoint("corrupt") == nil || m.state.Distro != "ready" {
		t.Fatal("bad checkpoint accepted")
	}
	m.state.Distro = "corrupt"
	if err = m.save(); err != nil {
		t.Fatal(err)
	}
	if bad, e := newMatrixComputer("", dir); e == nil {
		bad.close()
		t.Fatal("unknown state accepted")
	}
}

type matrixIdleProbe struct {
	matrixCLI
	tasks   string
	failure error
}

func (e matrixIdleProbe) run(_ context.Context, _ time.Duration, args ...string) (string, error) {
	if args[0] == "container" {
		return string(rawJSON(matrixInstance{State: struct {
			Running  bool
			ExitCode int
		}{Running: true}, ID: args[len(args)-1], Name: "/aieyra-private", Image: "expected", Config: struct{ Labels map[string]string }{map[string]string{matrixOwnerLabel: "private"}}})), nil
	}
	if args[0] != "top" || args[len(args)-1] != "pid" {
		return "", errors.New("unexpected command")
	}
	return e.tasks, e.failure
}

func TestMatrixReaperChecksUsersAndPrivateGuest(t *testing.T) {
	ctx := context.Background()
	now := time.Now()
	p := &matrixProject{Owner: "private", Status: "运行中", Container: strings.Repeat("b", 64), Image: "expected", LastUse: now.Add(-10 * time.Minute)}
	m := &matrixComputer{}
	if !m.mayCollect(p, now) {
		t.Fatal("idle")
	}
	m.previews = map[string]*matrixPreview{p.Owner: {expires: now.Add(20 * time.Second)}}
	if m.mayCollect(p, now) {
		t.Fatal("live preview not protected")
	}
	m.previews = nil
	if m.mayCollect(p, now.Add(time.Minute)) {
		t.Fatal("lease release did not refresh activity")
	}
	e := matrixIdleProbe{tasks: "PID\n  41\n 42"}
	if !p.idleGuest(ctx, e) {
		t.Fatal("idle guest rejected")
	}
	e.tasks += "\n434"
	if p.idleGuest(ctx, e) {
		t.Fatal("additional job not protected")
	}
	for _, v := range []string{"", "PID 1", "PID 0 2", "PID 4 4", "PID 12 unknown"} {
		e.tasks = v
		if p.idleGuest(ctx, e) {
			t.Fatal("bad evidence accepted", v)
		}
	}
	e.tasks = "PID 1 2"
	e.failure = errors.New("inspection unavailable")
	if p.idleGuest(ctx, e) {
		t.Fatal("missing proof")
	}
	p.Owner = "elsewhere"
	e.failure = nil
	if p.idleGuest(ctx, e) {
		t.Fatal("foreign guest")
	}
}

type matrixWakeFixture struct {
	matrixCLI
	calls     int
	actions   []string
	unhealthy int
	result    string
}

func (e *matrixWakeFixture) run(_ context.Context, _ time.Duration, args ...string) (string, error) {
	e.calls++
	e.actions = append(e.actions, args[0])
	if e.calls <= e.unhealthy {
		return "", errors.New("not yet ready")
	}
	return e.result, nil
}
func TestMatrixLifetimeHealthAndFirstReading(t *testing.T) {
	ctx := context.Background()
	e := &matrixWakeFixture{unhealthy: 2, result: "linux/amd64"}
	if err := awaitMatrixEngine(ctx, e, time.Millisecond); err != nil || strings.Join(e.actions, ",") != "version,version,version" {
		t.Fatal(e.actions, err)
	}
	cancel, stop := context.WithCancel(ctx)
	stop()
	if err := awaitMatrixEngine(cancel, e, time.Millisecond); !errors.Is(err, context.Canceled) || e.calls != 3 {
		t.Fatal("cancel", err, e.calls)
	}
	e.result = "windows/arm64"
	if err := awaitMatrixEngine(ctx, e, time.Millisecond); err == nil || e.calls != 4 {
		t.Fatal("foreign engine")
	}
	e.result = "0.02%  /  648KiB / 256MiB"
	p := matrixProject{Container: "test", Status: "运行中"}
	p.sampleUsage(ctx, e)
	if p.Sampled == "" || p.Stats != e.result || e.actions[4] != "stats" {
		t.Fatal(p.Stats)
	}
	e.result += "\nother"
	p.sampleUsage(ctx, e)
	if p.Stats != "" {
		t.Fatal("multi-project sample")
	}
	p.Status = "已休眠"
	p.sampleUsage(ctx, e)
	if e.calls != 6 {
		t.Fatal("poll during hibernate")
	}
}

func TestMatrixImageOwnershipAndLegacyRead(t *testing.T) {
	ctx := context.Background()
	m := matrixComputer{root: t.TempDir(), state: matrixRecord{ID: matrixToken()}}
	e := &matrixWakeFixture{matrixCLI: matrixCLI{profile: m.engineScope("local")}}
	id := "sha256:" + strings.Repeat("b", 64)
	expected := id + " " + matrixBaseSHA
	e.result = expected
	if owned, err := matrixImageIdentity(ctx, e, id); err != nil || owned {
		t.Fatal("legacy", owned, err)
	}
	e.result = expected + " " + e.profile
	if owned, err := matrixImageIdentity(ctx, e, id); err != nil || !owned {
		t.Fatal("own image", owned, err)
	}
	e.profile = m.engineScope("debian")
	if _, err := matrixImageIdentity(ctx, e, id); err == nil {
		t.Fatal("backend changed")
	}
	m.root = t.TempDir()
	e.profile = m.engineScope("local")
	if _, err := matrixImageIdentity(ctx, e, id); err == nil {
		t.Fatal("copied index accepted")
	}
	e.result = "sha256:" + strings.Repeat("c", 64) + " " + matrixBaseSHA + " " + e.profile
	if _, err := matrixImageIdentity(ctx, e, id); err == nil {
		t.Fatal("changed image")
	}
	if _, err := matrixImageIdentity(ctx, e, "--help"); err == nil || e.calls != 5 {
		t.Fatal("invalid id reached engine")
	}
}

func TestMatrixImportVerifiesStreamedDigestAndCleansUpTamperedImage(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "base.wsl")
	original := []byte("verified-matrix-base-image-bytes")
	if err := os.WriteFile(file, original, 0600); err != nil {
		t.Fatal(err)
	}
	sum := sha256.Sum256(original)
	expectedSHA := hex.EncodeToString(sum[:])

	e := &matrixWakeFixture{matrixCLI: matrixCLI{profile: strings.Repeat("a", 64)}}
	importedID := "sha256:" + strings.Repeat("d", 64)

	origCmd := matrixImportCommand
	t.Cleanup(func() { matrixImportCommand = origCmd })

	// 1. Positive case: streamed bytes match verified digest -> returns imported image ID without rm.
	matrixImportCommand = func(_ context.Context, _ time.Duration, stdin io.Reader, _ ...string) (string, error) {
		if _, err := io.ReadAll(stdin); err != nil {
			return "", err
		}
		return importedID, nil
	}
	id, err := matrixImportVerified(context.Background(), e, file, int64(len(original)), expectedSHA)
	if err != nil || id != importedID || len(e.actions) != 0 {
		t.Fatalf("valid streamed import failed: id=%q err=%v actions=%v", id, err, e.actions)
	}

	// 2. Tampered / truncated stream mismatch -> must reject AND call `image rm -f <id>`.
	matrixImportCommand = func(_ context.Context, _ time.Duration, stdin io.Reader, _ ...string) (string, error) {
		buf := make([]byte, len(original)/2)
		_, _ = io.ReadFull(stdin, buf)
		return importedID, nil
	}
	if _, err := matrixImportVerified(context.Background(), e, file, int64(len(original)), expectedSHA); err == nil {
		t.Fatal("expected digest mismatch error when streamed bytes did not match expected digest")
	}
	if len(e.actions) == 0 || e.actions[len(e.actions)-1] != "image" {
		t.Fatalf("expected tampered image cleanup (`image rm -f`), got actions=%v", e.actions)
	}
}
