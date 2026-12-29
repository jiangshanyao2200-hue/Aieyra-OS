// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: freezeForUpdate; admissionFrozen; updateNotice
// Impact: python -B scripts/code-atlas.py show Core/workspace_updates.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
)

// TryLock avoids reversing the existing workspace -> host order used by
// configuration calls. All workspace locks are retained until frozen, so
// sends, greetings and queue dispatch cannot slip past the idle decision.
func (h *WorkspaceHost) freezeForUpdate(freeze bool) (any, error) {
	h.mu.Lock()
	defer h.mu.Unlock()
	locked := []*Workspace{}
	defer func() {
		for _, w := range locked {
			w.mu.Unlock()
		}
	}()
	for _, w := range h.workspaces {
		if !w.mu.TryLock() {
			return map[string]any{"ok": true, "idle": false}, nil
		}
		locked = append(locked, w)
	}
	// Snapshot chat/statistics before retaining manager locks: the shared
	// context catalog reads role status through those same manager locks.
	if freeze {
		if len(h.programImageRuns) > 0 {
			return map[string]any{"ok": true, "idle": false, "reason": "media_active"}, nil
		}
		for _, w := range locked {
			if w.manualCompactID != "" || w.contextClean != nil && w.contextClean.State == "running" {
				return map[string]any{"ok": true, "idle": false, "reason": "context_maintenance"}, nil
			}
			if err := w.saveLocked(); err != nil {
				return nil, err
			}
		}
	}
	// Hold manager admission and child-host publication together. Reading a
	// list and freezing later lets a private conversation start in the gap.
	managers := []*AgentManager{}
	if h.conversations != nil {
		managers = append(managers, h.conversations)
	}
	for _, w := range locked {
		managers = append(managers, w.manager)
	}
	seen := map[*AgentManager]bool{}
	unlocks := []func(){}
	defer func() {
		for i := len(unlocks) - 1; i >= 0; i-- {
			unlocks[i]()
		}
	}()
	for i := 0; i < len(managers); i++ {
		m := managers[i]
		if m == nil || seen[m] {
			continue
		}
		seen[m] = true
		if !m.packageInitMu.TryLock() {
			return map[string]any{"ok": true, "idle": false}, nil
		}
		unlocks = append(unlocks, m.packageInitMu.Unlock)
		if !m.workboxInitMu.TryLock() {
			return map[string]any{"ok": true, "idle": false}, nil
		}
		unlocks = append(unlocks, m.workboxInitMu.Unlock)
		if !m.mu.TryLock() {
			return map[string]any{"ok": true, "idle": false}, nil
		}
		unlocks = append(unlocks, m.mu.Unlock)
		if child := m.packageHost.Load(); child != nil {
			managers = append(managers, child)
		}
		if child := m.workboxHost.Load(); child != nil {
			managers = append(managers, child)
		}
		if freeze {
			for _, job := range m.jobs {
				if activeAgent(job.record.State) {
					return map[string]any{"ok": true, "idle": false, "reason": "agent_active"}, nil
				}
			}
			wfActive := false
			m.workflowRuns.Range(func(_, _ any) bool {
				wfActive = true
				return false
			})
			if wfActive {
				return map[string]any{"ok": true, "idle": false, "reason": "workflow_active"}, nil
			}
		}
	}
	if freeze {
		if len(h.programImageRuns) > 0 {
			return map[string]any{"ok": true, "idle": false, "reason": "media_active"}, nil
		}
		for _, w := range locked {
			if w.split != nil {
				w.split.mu.Lock()
				connecting := w.split.CancelJoin != nil
				w.split.mu.Unlock()
				if connecting {
					return map[string]any{"ok": true, "idle": false}, nil
				}
			}
			if w.greeting.State == "connecting" || w.startupWorkers > 0 {
				return map[string]any{"ok": true, "idle": false}, nil
			}
			for _, message := range w.state.Messages {
				// Completed patch receipts are retained for later project review.
				if message.Reference && message.From == WorkspaceMatrix && message.To == WorkspaceProject && message.State == "context" {
					continue
				}
				if message.State == "queued" || message.State == "context" {
					return map[string]any{"ok": true, "idle": false}, nil
				}
			}
		}
	}
	for _, w := range locked {
		w.updateFrozen = freeze
	}
	for m := range seen {
		m.updateFrozen = freeze
	}
	h.updateFrozen = freeze
	return map[string]any{"ok": true, "idle": true, "frozen": freeze, "agent_admission_paused": freeze}, nil
}

func (m *AgentManager) admissionFrozen() bool {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.updateFrozen
}
func (w *Workspace) updateNotice(ctx context.Context) (any, error) {
	raw, err := w.service.CallTool(ctx, "updates", w.state.ID, json.RawMessage(`{"action":"status"}`))
	if err != nil {
		return nil, err
	}
	var status struct {
		Phase    string `json:"phase"`
		Notified bool   `json:"notified"`
		Manual   bool   `json:"manual"`
		Release  *struct {
			ID      string `json:"id"`
			Version string `json:"version"`
		} `json:"release"`
	}
	if err = json.Unmarshal(raw, &status); err != nil {
		return nil, err
	}
	if status.Phase != "available" || status.Notified || status.Release == nil {
		return map[string]bool{"ok": true}, nil
	}
	// Availability is a settings notification, never an automatic model turn.
	return map[string]any{"ok": true, "pending": true, "program": "settings", "release_id": status.Release.ID, "version": status.Release.Version}, nil
}
