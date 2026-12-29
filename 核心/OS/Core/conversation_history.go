// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: conversationHistory
// Impact: python -B scripts/code-atlas.py show Core/conversation_history.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"encoding/json"
	"fmt"
	"strings"
)

// Full conversation history and originals use the OS history index, search,
// pagination and receipt readers. Opening it has no execution side effects.
// AI-SPEC: chat.history-owner | 读历史前后都核对所属会话；打开档案不启动任何任务 | 知识库/共识/模块/M03-首页Eyra与历史搜索.md
func (m *AgentManager) conversationHistory(raw json.RawMessage) (any, error) {
	var args map[string]any
	if err := json.Unmarshal(raw, &args); err != nil {
		return nil, err
	}
	if args == nil {
		return nil, fmt.Errorf("历史查询参数必须为 JSON 对象")
	}
	// Reject keys that collide under Go's json.Unmarshal EqualFold matching
	// (including Unicode long-s U+017F folding onto ASCII 's'), which could
	// otherwise overwrite host-pinned task_id/segment/all_history or id/action.
	seen := make([]string, 0, len(args))
	for k := range args {
		for _, reserved := range []string{"action", "id", "task_id", "segment", "all_history"} {
			if k != reserved && strings.EqualFold(k, reserved) {
				return nil, fmt.Errorf("历史查询包含冲突字段名")
			}
		}
		for _, prev := range seen {
			if strings.EqualFold(prev, k) {
				return nil, fmt.Errorf("历史查询包含重复折叠字段名")
			}
		}
		seen = append(seen, k)
	}
	var p struct{ Action, ID string }
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	before, err := m.privateReceiptTarget(conversationReceiptRequest{ID: p.ID})
	if err != nil {
		return nil, err
	}
	m.mu.Lock()
	j := m.jobs[p.ID]
	if j == nil || j != before.target || j.record.DeletionPending {
		m.mu.Unlock()
		return nil, fmt.Errorf("会话历史已变化")
	}
	if j.historyView == nil {
		j.historyView = &Workspace{manager: m, config: m.config, dir: m.dir, historySession: p.ID, state: workspaceState{ID: m.owner, Roles: map[string]string{}}}
	}
	view := j.historyView
	m.mu.Unlock()
	args["task_id"], args["segment"], args["all_history"] = p.ID, p.ID, true
	var result any
	if p.Action == "history_receipt" {
		result, err = view.historyReceipt(rawJSON(args))
	} else {
		result, err = view.historyPage(rawJSON(args))
	}
	if err != nil {
		return nil, err
	}
	after, err := m.privateReceiptTarget(conversationReceiptRequest{ID: p.ID})
	if err != nil {
		return nil, err
	}
	if before != after {
		return nil, fmt.Errorf("会话历史所属身份已变化")
	}
	return result, nil
}
