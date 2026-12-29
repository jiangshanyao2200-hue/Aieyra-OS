package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
	"unicode/utf8"
)

// A verified tool never executes inside a member's interactive container.
// Each invocation has a new identity, no binds, no credentials, no network,
// a read-only image, bounded RAM and a second deadline inside the guest.
func (m *matrixComputer) runAsset(ctx context.Context, p *matrixProject, a matrixAsset, input string, timeout time.Duration, receipt *matrixReceipt) (string, error) {
	if err := matrixAwaitCapacity(ctx, matrixAvailableMemory); err != nil {
		return "", err
	}
	if err := validateMatrixDraft(a.matrixDraft); err != nil || a.SourceHash != matrixSHA([]byte(a.Code)) {
		return "", errors.New("工具静态校验失败")
	}
	if p.Backend == "debian" && m.state.Distro != "ready" {
		return "", errors.New("请先在环境页启用专用 Debian")
	}
	e, err := m.engine(ctx, p.Backend)
	if err != nil {
		return "", err
	}
	if err = m.recoverRunner(ctx, e, p.Backend); err != nil {
		return "", err
	}
	image, err := m.baseImage(ctx, e, p.Backend)
	if err != nil {
		return "", err
	}
	runner := matrixProject{Name: p.Owner, Owner: matrixToken(), Image: image, Backend: p.Backend}
	return m.runToolContainer(ctx, e, runner, a.Code, input, timeout, receipt)
}

func (m *matrixComputer) runToolContainer(ctx context.Context, e matrixEngine, runner matrixProject, code, input string, timeout time.Duration, receipt *matrixReceipt) (result string, resultErr error) {
	if err := atomicWorkspaceFile(m.root, runner.journal(), rawJSON(runner)); err != nil {
		return "", err
	}
	// Cover creation and inspection errors too. A failed recovery keeps the journal.
	defer func() {
		if err := m.recoverRunner(context.Background(), e, runner.Backend); err != nil {
			result = ""
			resultErr = errors.Join(resultErr, fmt.Errorf("临时环境清理未完成，已保留重试凭据。%w", err))
		}
	}()
	args := append([]string{"create", "-i", "--name", runner.containerName(), "--label", matrixOwnerLabel + "=" + runner.Owner, "--label", "io.aieyra.project=" + runner.Name, "--label", matrixHostLabel + "=" + e.binding()}, runner.limits()...)
	// A cancelled client can disconnect from a running guest. Bound the
	// guest independently, including short validation requests.
	guestLimit := min(10, max(1, int((timeout+time.Second-1)/time.Second)+2))
	args = append(args, runner.Image, "/usr/bin/timeout", "--kill-after=1", fmt.Sprint(guestLimit), "/bin/sh", "-ec", code)
	if err := ctx.Err(); err != nil {
		return "", err
	}
	// The daemon may finish creating the container after the CLI is cancelled.
	// Settle this bounded metadata operation, then honour cancellation before start.
	id, err := e.run(context.WithoutCancel(ctx), 25*time.Second, args...)
	if err != nil {
		return "", err
	}
	if !matrixDigest.MatchString(id) {
		return "", errors.New("缺少工具环境收据")
	}
	runner.Container = id
	if receipt != nil {
		receipt.Instance = id
	}
	if err = atomicWorkspaceFile(m.root, runner.journal(), rawJSON(runner)); err != nil {
		return "", err
	}
	if err := ctx.Err(); err != nil {
		return "", err
	}
	if _, err = runner.inspect(ctx, e); err != nil {
		return "", err
	}
	out, runErr := matrixCommand(ctx, timeout, strings.NewReader(input), e.argv("start", "--attach", "--interactive", id)...)
	if errors.Is(runErr, context.Canceled) || errors.Is(runErr, context.DeadlineExceeded) {
		// Only reap this invocation after its own deadline. Never force-remove
		// an active runner or wait on an ID restored from an old journal.
		_, _ = e.run(context.Background(), time.Duration(guestLimit+3)*time.Second, "container", "wait", id)
	}
	if runErr == nil {
		info, err := runner.inspect(ctx, e)
		if err != nil {
			return "", err
		}
		if info.State.Running || info.State.ExitCode != 0 {
			runErr = fmt.Errorf("工具退出码 %d", info.State.ExitCode)
		}
	}
	if runErr != nil {
		return "", fmt.Errorf("隔离执行失败。%w", runErr)
	}
	if !utf8.ValidString(out) || strings.ContainsRune(out, 0) {
		return "", errors.New("工具必须返回有效的 UTF-8 文本")
	}
	return out, nil
}
func (p matrixProject) journal() string { return "run-" + p.Backend + ".json" }
func (m *matrixComputer) recoverRunner(ctx context.Context, e matrixEngine, backend string) error {
	var p matrixProject
	journalName := (matrixProject{Backend: backend}).journal()
	file := filepath.Join(m.root, journalName)
	data, err := matrixOptionalFile(m.root, journalName, 64<<10)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil || len(data) > 64<<10 || json.Unmarshal(data, &p) != nil || !matrixKey.MatchString(p.Owner) || p.Backend != backend {
		return errors.New("临时环境凭据异常，已保留")
	}
	id, err := e.run(ctx, matrixShort, "ps", "-a", "-q", "--no-trunc", "--filter", "name=^/"+p.containerName()+"$", "--filter", "label="+matrixOwnerLabel+"="+p.Owner)
	if err != nil {
		return err
	}
	if id != "" {
		if p.Container != "" && p.Container != id {
			return errors.New("临时环境已被替换")
		}
		p.Container = id
		info, err := p.inspect(ctx, e)
		if err != nil {
			return err
		}
		if !matrixKey.MatchString(p.Name) || info.Config.Labels["io.aieyra.project"] != p.Name {
			return errors.New("工作容器不属于本次工具调用")
		}
		if info.State.Running {
			return errors.New("临时工具仍在执行，稍后可重新核验")
		}
		if _, err = e.run(ctx, matrixShort, "container", "rm", id); err != nil {
			return err
		}
	}
	return os.Remove(file)
}
