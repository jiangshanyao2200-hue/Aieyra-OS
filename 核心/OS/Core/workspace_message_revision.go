package CORE

import (
	"encoding/json"
	"fmt"
	"strings"
	"unicode/utf8"
)

type messageMark struct {
	Start int `json:"start"`
	End   int `json:"end"`
}
type messageRevision struct {
	Offset   int64         `json:"offset"`
	Entry    string        `json:"entry"`
	Snapshot string        `json:"snapshot,omitempty"`
	Role     string        `json:"role"`
	Before   string        `json:"before"`
	Version  int           `json:"version"`
	Body     string        `json:"body"`
	Marks    []messageMark `json:"marks,omitempty"`
}

func (v messageRevision) apply(r *RestoredSession, index int) error {
	m := &r.Messages[index]
	if v.Offset < 0 || !strings.HasPrefix(v.Entry, "context-message:") || v.Role != m.Role || (m.Role != RoleAssistant && m.Role != RoleUser) || m.Name != "" || len(m.ToolCalls)+len(m.IncompleteTools) > 0 || v.Before != workspaceTextHash(m.Content) || v.Version != r.revisions[v.Offset].Version+1 || strings.TrimSpace(v.Body) == "" || len(v.Body) > 16<<10 || strings.ContainsRune(v.Body, 0) {
		return fmt.Errorf("消息修订与原记录不匹配")
	}
	last := 0
	for _, mark := range v.Marks {
		if mark.Start < last || mark.End <= mark.Start || mark.End > utf8.RuneCountInString(v.Body) {
			return fmt.Errorf("消息标记范围无效")
		}
		last = mark.End
	}
	if m.Content != v.Body {
		if r.Checkpoint != nil && index < r.Checkpoint.Covered {
			return fmt.Errorf("这一条已在旧摘要内，不能只修改原文")
		}
		// Provider-native items can override Content in a Responses/Claude request.
		// The original signed reply stays in the preceding immutable archive record.
		*m = Message{Role: m.Role, Content: v.Body, Images: m.Images}
	}
	return nil
}

// AI-CHAIN: eyra.history -> core.history | selection -> owned archive append -> next managed conversation request | eyra | eyra.history
func (w *Workspace) reviseHistory(raw json.RawMessage) (any, error) {
	var p struct {
		Action      string `json:"action"`
		Task        string `json:"task_id"`
		Segment     string `json:"segment"`
		ID          string `json:"entry_id"`
		Version     int    `json:"version"`
		Start       int    `json:"start"`
		End         int    `json:"end"`
		Selected    string `json:"selected"`
		Replacement string `json:"replacement"`
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	h := &w.history
	h.mu.Lock()
	defer h.mu.Unlock()
	if _, err := w.indexHistoryLocked(); err != nil {
		return nil, err
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	s := w.contextSessionLocked()
	row, ok := h.entries[p.ID]
	if !ok || s == nil || w.historySession != "" || p.Task != w.state.ID || s.Archive != p.Segment || row.input.source.key != "context/"+s.Archive || row.chatKey == "" || row.chatName != "" {
		return nil, fmt.Errorf("请重新打开当前会话的原消息")
	}
	if err := w.contextIdleLocked(); err != nil {
		return nil, err
	}
	a, err := w.contextArchiveLocked()
	if err != nil {
		return nil, err
	}
	r, err := a.readMessageAt(row.input.offset)
	if err != nil {
		return nil, err
	}
	if r.Truncated || r.RecoveredTool != nil {
		return nil, fmt.Errorf("会话尚未完整结算")
	}
	m := r.Messages[r.targetMessage]
	if m.Content == "" || len(m.Content) > 16<<10 || w.manager.redact(m.Content) != m.Content || historySupplementText(m.Role, m.Name, m.Content) != m.Content {
		return nil, fmt.Errorf("此条不是可修改的完整对话正文")
	}
	prior := r.revisions[row.input.offset]
	chars := []rune(m.Content)
	if p.Version != prior.Version || (prior.Version > 0 && prior.Entry != p.ID) || p.Start < 0 || p.End <= p.Start || p.End > len(chars) || string(chars[p.Start:p.End]) != p.Selected {
		return nil, fmt.Errorf("原文或选区已变化，请重新选择")
	}
	_, projected := managedHistoryChat(h.entries, w.state.Messages)
	v := messageRevision{Offset: row.input.offset, Entry: p.ID, Role: m.Role, Snapshot: projected[p.ID].ID, Before: workspaceTextHash(m.Content), Version: prior.Version + 1, Body: m.Content}
	if v.Snapshot == "" {
		v.Snapshot = prior.Snapshot
	}
	switch p.Action {
	case "message_edit":
		v.Body = string(chars[:p.Start]) + p.Replacement + string(chars[p.End:])
		if len(v.Body) > 16<<10 || strings.TrimSpace(v.Body) == "" || w.manager.redact(v.Body) != v.Body || historySupplementText(m.Role, m.Name, v.Body) != v.Body {
			return nil, fmt.Errorf("修改后的正文为空、过长或含受保护内容")
		}
		delta := utf8.RuneCountInString(p.Replacement) - (p.End - p.Start)
		for _, span := range prior.Marks {
			if span.End <= p.Start {
				v.Marks = append(v.Marks, span)
			} else if span.Start >= p.End {
				v.Marks = append(v.Marks, messageMark{span.Start + delta, span.End + delta})
			}
		}
	case "message_mark":
		// Selecting an already highlighted range removes only that portion.
		item := messageMark{p.Start, p.End}
		remove := false
		for _, old := range prior.Marks {
			if old.Start <= p.Start && old.End >= p.End {
				remove = true
				break
			}
		}
		for _, old := range prior.Marks {
			if remove {
				if old.End <= p.Start || old.Start >= p.End {
					v.Marks = append(v.Marks, old)
				} else {
					if old.Start < p.Start {
						v.Marks = append(v.Marks, messageMark{old.Start, p.Start})
					}
					if old.End > p.End {
						v.Marks = append(v.Marks, messageMark{p.End, old.End})
					}
				}
				continue
			}
			if old.End < item.Start {
				v.Marks = append(v.Marks, old)
			} else if old.Start > item.End {
				v.Marks = append(v.Marks, item)
				item = old
			} else {
				item.Start = min(item.Start, old.Start)
				item.End = max(item.End, old.End)
			}
		}
		if !remove {
			v.Marks = append(v.Marks, item)
		}
	default:
		return nil, fmt.Errorf("未知消息操作")
	}
	if err = v.apply(r, r.targetMessage); err != nil {
		return nil, err
	}
	if err = a.Append("message_revision", v); err != nil {
		return nil, err
	}
	if v.Snapshot != "" {
		if w.chatRevisions == nil {
			w.chatRevisions = map[string]messageRevision{}
		}
		w.chatRevisions[v.Snapshot] = v
	}
	w.state.Revision++
	w.feed.publish(WorkspaceMatrix, "message_revised", map[string]any{"entry_id": v.Entry, "version": v.Version})
	return map[string]any{"ok": true, "version": v.Version}, nil
}
