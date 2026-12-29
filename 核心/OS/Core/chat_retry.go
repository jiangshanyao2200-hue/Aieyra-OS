// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: chatRetryRequest; retryChat; chatRetryRequestID; chatRetryReadOnlyTool; retryChat
// Impact: python -B scripts/code-atlas.py show Core/chat_retry.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

type chatRetryRequest struct {
	ID         string `json:"id"`
	SessionID  string `json:"session_id"`
	Generation int    `json:"generation"`
	Attempt    int    `json:"attempt"`
}

func (w *Workspace) retryChat(raw json.RawMessage) (any, error) {
	var p chatRetryRequest
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	w.mu.Lock()
	closed := w.closed || w.updateFrozen
	matrixRoleID := w.state.Roles[WorkspaceMatrix]
	if closed || p.SessionID != w.state.ID || p.ID == "" {
		w.mu.Unlock()
		return nil, fmt.Errorf("会话已切换，请查看当前回执")
	}
	if p.ID != matrixRoleID {
		w.mu.Unlock()
		return nil, fmt.Errorf("请在 Eyra 的会话中继续任务")
	}
	if w.manualCompactID != "" {
		w.mu.Unlock()
		return nil, fmt.Errorf("首页正在压缩上下文，请稍后重试")
	}
	if w.contextClean != nil && w.contextClean.State == "running" {
		w.mu.Unlock()
		return nil, fmt.Errorf("上下文清洗正在进行中，请稍后重试")
	}
	defer w.mu.Unlock()
	session := w.contextSessionLocked()
	var archive *SessionArchive
	if session != nil && session.Archive != "" {
		archive = &SessionArchive{Path: w.contextArchivePath(session.Archive)}
	}
	value, err := w.manager.retryChat(w.state.ID, p.ID, p, archive)
	if err == nil && value["accepted"] == true {
		w.live[WorkspaceMatrix] = WorkspaceLive{Phase: "waiting", Generation: p.Generation, Revision: w.live[WorkspaceMatrix].Revision + 1}
	}
	return value, err
}

func chatRetryRequestID(r AgentRecord) string {
	var request string
	for id, generation := range r.TurnGenerations {
		if generation != r.Generation {
			continue
		}
		if request != "" {
			return ""
		}
		request = id
	}
	if _, internal := r.TurnOrigins[request]; internal {
		return ""
	}
	text, exists := r.Turns[request]
	attachments := r.TurnAttachments[request]
	if request == "" || !exists || (strings.TrimSpace(text) == "" && len(attachments) == 0) {
		return ""
	}
	return request
}

// This is deliberately explicit. Tools outside this set can publish, charge,
// execute or change local state even when their names mention reading.
func chatRetryReadOnlyTool(name string) bool {
	switch name {
	case "read_file", "list_files", "search_files":
		return true
	default:
		return false
	}
}

func (m *AgentManager) retryChat(owner, id string, p chatRetryRequest, archive *SessionArchive) (map[string]any, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if !m.ownsLocked(owner, id) || (p.ID != "" && p.ID != id) {
		return nil, fmt.Errorf("会话已变化，请刷新")
	}
	j := m.jobs[id]
	r := j.record
	if p.Generation < 1 || r.Generation != p.Generation || p.Attempt < 0 || p.Attempt > r.ChatRetryAttempt {
		return nil, fmt.Errorf("执行回执已变化，请刷新")
	}
	receipt := map[string]any{"ok": true, "id": id, "generation": p.Generation, "chat_retry_attempt": r.ChatRetryAttempt}
	if p.Attempt < r.ChatRetryAttempt {
		return receipt, nil
	}
	if m.updateFrozen || m.ctx.Err() != nil || r.DeletionPending || r.CompactionRun != "" ||
		r.LinkCancelled || r.MotherTakeover != nil || r.RepairRun != nil || len(r.PendingMessages) != 0 ||
		(r.State != "failed" && r.State != "timed_out") || r.Failure == nil || !r.Failure.Retryable || r.Delivery != nil {
		return nil, fmt.Errorf("执行回执当前不可重试")
	}
	select {
	case <-j.done:
	default:
		return nil, errAgentFinishing
	}
	if pairedProgram(j.record) == "workspace" {
		for _, other := range m.jobs {
			if other != j && activeAgent(other.record.State) && pairedProgram(other.record) == "workspace" {
				return nil, fmt.Errorf("Mira 正在另一个项目中观察，项目草稿已保留")
			}
		}
	}
	if err := m.admitFixedRole(context.Background(), r.Spec.WorkspaceRole); err != nil {
		return nil, err
	}
	active := 0
	for _, other := range m.jobs {
		if activeAgent(other.record.State) {
			active++
		}
	}
	activeLimit := 16
	if m.streamProjection != nil {
		activeLimit = 64
	}
	if active >= activeLimit {
		return nil, fmt.Errorf("at most %d active agents; wait or cancel existing work", activeLimit)
	}
	request := chatRetryRequestID(r)
	if request == "" {
		return nil, fmt.Errorf("没有找到唯一的原用户输入")
	}
	message, attachments := r.Turns[request], r.TurnAttachments[request]
	if j.archive != nil {
		archive = j.archive
	}
	if archive == nil {
		path, err := SessionPath(filepath.Join(m.dir, "config.json"), id)
		if err != nil {
			return nil, err
		}
		archive = &SessionArchive{Path: path}
	}
	restored, err := archive.read()
	if err != nil && (!os.IsNotExist(err) || r.Requests > r.TurnRequestBase) {
		return nil, err
	}
	if restored != nil && (restored.Truncated || restored.WorkspaceGeneration > r.Generation ||
		restored.WorkspaceGeneration == r.Generation && (restored.GenerationEffect || restored.GenerationUncertain)) {
		return nil, fmt.Errorf("本轮已有执行记录，请先查看原回执")
	}
	prevTurn, prevSettings := j.conversationTurn, j.conversationSettings
	var nextTurn *AgentSpec
	var nextSettings *Settings
	if r.Spec.Kind == "conversation" {
		resolved, err := m.resolveConversationSpec(r)
		if err != nil {
			return nil, err
		}
		settings, err := m.specSettings(resolved)
		if err != nil {
			return nil, err
		}
		nextTurn, nextSettings = &resolved, settings
	}
	if len(attachments) != 0 {
		attSettings := nextSettings
		if attSettings == nil {
			var err error
			attSettings, err = m.specSettings(r.Spec)
			if err != nil {
				return nil, err
			}
		}
		if r.Spec.Kind == "conversation" {
			attSettings = m.conversationImageSettings(attSettings)
		}
		if _, err = prepareComposerAttachments(m.config, attachments, attSettings); err != nil {
			return nil, err
		}
	}
	if nextTurn != nil {
		j.conversationTurn, j.conversationSettings = nextTurn, nextSettings
	}
	prevRunStarted, prevCheckpointStart := j.runStarted.Load(), j.runCheckpointStart
	j.record.ChatRetryAttempt++
	j.record.State, j.record.Result, j.record.Error, j.record.Failure = "queued", "", "", nil
	j.record.Acceptance, j.record.Evidence, j.record.CompletedAt = "pending", "", ""
	j.record.RunTime = nil
	j.runStarted.Store(0)
	j.runCheckpointStart = 0
	if err := m.saveLocked(j); err != nil {
		j.record = r
		j.conversationTurn, j.conversationSettings = prevTurn, prevSettings
		j.runStarted.Store(prevRunStarted)
		j.runCheckpointStart = prevCheckpointStart
		return nil, err
	}
	j.done = make(chan struct{})
	m.launchLocked(j, message, true, attachments...)
	receipt["chat_retry_attempt"] = j.record.ChatRetryAttempt
	receipt["accepted"] = true
	return receipt, nil
}
