// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: newPrivateShellManager; shellForRun
// Impact: python -B scripts/code-atlas.py show Core/matrix_shell.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"fmt"
	"path/filepath"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

func newPrivateShellManager(config, root, dir string) (*ShellManager, error) {
	shell, err := NewShellManager(storage.Relocate(config, root), dir)
	if shell != nil {
		shell.config = config
	}
	if err == nil {
		shell.relocate = func(value string) string { return storage.Relocate(config, value) }
	}
	return shell, err
}

// Caller holds m.mu. Reading an archived image must not retarget a live turn.
func (m *AgentManager) shellOwnerLocked(job *agentJob, record AgentRecord) error {
	if job == nil || m.jobs[record.ID] != job || job.record.ID != record.ID || job.record.DeletionPending {
		return fmt.Errorf("会话不存在或正在清理")
	}
	if job.record.Generation != record.Generation {
		return fmt.Errorf("会话代次已变化，请刷新后重试")
	}
	return m.ctx.Err()
}

// One runtime owns each agent's processes for the life of the manager. A new
// model turn changes only the generation stamped on newly started processes;
// existing sessions never migrate their identity or replay after a restart.
func (m *AgentManager) shellForRun(job *agentJob, record AgentRecord) (*ShellManager, error) {
	check := func() error {
		if err := m.shellOwnerLocked(job, record); err != nil {
			return err
		}
		if job.record.State != record.State || job.record.State == "cancelling" || job.record.State == "cancelled" {
			return fmt.Errorf("任务已停止或状态已变化")
		}
		return nil
	}
	m.mu.Lock()
	if err := check(); err != nil {
		m.mu.Unlock()
		return nil, err
	}
	if job.shell == nil {
		// Restoring journals can take time. Revalidate after I/O and keep
		// the first runtime installed for this job, releasing any spare.
		m.mu.Unlock()
		candidate, err := newPrivateShellManager(m.config, record.Spec.Workdir, filepath.Join(m.dir, record.ID+".shell"))
		if err != nil {
			return nil, err
		}
		m.mu.Lock()
		if err = check(); err != nil {
			m.mu.Unlock()
			candidate.Close()
			return nil, err
		}
		if job.shell == nil {
			job.shell = candidate
		} else {
			defer candidate.Close()
		}
	}
	defer m.mu.Unlock()
	shell := job.shell
	shell.mu.Lock()
	defer shell.mu.Unlock()
	if shell.closed || shell.generation > record.Generation {
		return nil, fmt.Errorf("终端已关闭或代次已变化")
	}
	shell.generation = record.Generation
	return shell, nil
}
