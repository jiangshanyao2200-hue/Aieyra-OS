// AI-CHAIN: os.matrix -> core.rpc | Check the bundled payload and project ownership independently. | workspace | workspace.computer
package CORE

import (
	"context"
	"errors"
	"fmt"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

func (m *matrixComputer) installStep(n int) {
	m.cancelMu.Lock()
	m.installPhase = n
	m.cancelMu.Unlock()
}
func (m *matrixComputer) bundled() error {
	if err := verifyMatrixBase(m.base); err != nil {
		return fmt.Errorf("Debian 13 离线包不可用。%w", err)
	}
	if err := verifyMatrixFile(filepath.Join(filepath.Dir(m.base), "docker-debian13-amd64.tar"), matrixEngineArchive, "a6a3eb67a283624a5d4afcc67a1912b4fc8b2b03af06e2bbde677d00631c15cf"); err != nil {
		return fmt.Errorf("Docker 离线包不可用。%w", err)
	}
	return nil
}

// A project can still be active after its terminal window was folded or
// its command returned. A preview lease and a live shell both protect it.
func (m *matrixComputer) mayCollect(p *matrixProject, now time.Time) bool {
	if p.Container == "" || p.Keep || p.Status != "运行中" {
		return false
	}
	if m.hasTerminal(p, "debian") || m.hasTerminal(p, "windows") || m.previews[p.Owner].info() != nil {
		p.LastUse = now
		return false
	}
	return now.Sub(p.LastUse) >= 5*time.Minute
}

// The base command is --init /bin/sleep infinity. Query only PIDs,
// never process arguments. Skip automatic reclamation if anything else
// is running or if the engine cannot prove the baseline.
func (p matrixProject) idleGuest(ctx context.Context, e matrixEngine) bool {
	status, err := p.inspect(ctx, e)
	if err != nil {
		return false
	}
	if !status.State.Running {
		return true
	}
	list, err := e.run(ctx, matrixShort, "top", p.Container, "-eo", "pid")
	if err != nil {
		return false
	}
	fields := strings.Fields(list)
	if len(fields) != 3 || fields[0] != "PID" || fields[1] == fields[2] {
		return false
	}
	for _, s := range fields[1:] {
		if n, err := strconv.ParseUint(s, 10, 64); err != nil || n == 0 {
			return false
		}
	}
	return true
}

func (m *matrixComputer) hibernate(ctx context.Context, e matrixEngine, p *matrixProject) error {
	if m.hasTerminal(p, "debian") {
		return errors.New("项目内有活动终端，先退出终端即可休眠")
	}
	entry, err := p.inspect(ctx, e)
	if err != nil {
		return err
	}
	if entry.State.Running {
		// No forced exit. A busy process may outlive the client's wait budget.
		if _, err = e.run(ctx, 25*time.Second, "container", "stop", "-t", "-1", p.Container); err != nil {
			return err
		}
		entry, err = p.inspect(ctx, e)
		if err != nil {
			return err
		}
		if entry.State.Running {
			return errors.New("仍在运行，保留当前容器")
		}
	}
	p.Status = "已休眠"
	p.Stats = ""
	p.Keep = false
	return m.saveProjectState(ctx)
}
