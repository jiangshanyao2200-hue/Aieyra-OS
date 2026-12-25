// AI-CHAIN: os.matrix-library -> core.compact | Eyra journal requests the existing compaction boundary before editing memory. | eyra | eyra.chat
package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
)

// Resolve the active profile each time. The storage service independently
// checks the setting, including a change between admission and execution.
func (w *Workspace) eyraJournal(ctx context.Context, raw json.RawMessage) (any, error) {
	var a struct {
		Action, Query, ID, Cursor, Kind, Title, Content string
		Request                                         string `json:"request_id"`
		Offset                                          int
		Keywords                                        string
		Children                                        []string
		Version                                         *int64 `json:"expected_version"`
		Revision                                        int64  `json:"expected_revision"`
	}
	if err := json.Unmarshal(raw, &a); err != nil {
		return nil, err
	}
	settings, err := Load(w.config)
	if err != nil {
		return nil, err
	}
	if !w.fastMemoryOn(settings, WorkspaceMatrix) {
		if a.Action == "status" {
			return map[string]any{"enabled": false}, nil
		}
		return nil, errors.New("当前会话的永久记忆未开启")
	}
	args := map[string]any{"action": a.Action}
	switch a.Action {
	case "status":
		status, err := memoryResult(w.memory(ctx, args))
		if err != nil {
			return nil, err
		}
		return map[string]any{"enabled": true, "records": status["records"]}, nil
	case "surface":
		args["query"], args["token_budget"] = utf8Prefix(a.Query, 256), settings.MemorySurfaceTokens
	case "calendar":
		args["action"], args["cursor"] = "journal_calendar", a.Cursor
	case "packet":
		args["action"], args["id"], args["offset"], args["limit_chars"] = "pac_read", a.ID, a.Offset, 1600
	case "roots":
		snap, err := w.readPAC(ctx)
		if err != nil {
			return nil, err
		}
		roots := []memoryRow{}
		for _, packet := range snap.Packets {
			if packet.Scope == "global" {
				continue
			}
			roots = append(roots, memoryRow{"id": packet.ID, "title": utf8Prefix(packet.Title, 90), "level": packet.Level})
			if len(roots) == 12 {
				break
			}
		}
		return memoryRow{"version": snap.Version, "roots": roots, "recommended": snap.MergeRecommended && len(roots) > 1}, nil
	case "lookup", "diaries":
		args["query"], args["cursor"], args["limit"] = a.Query, a.Cursor, 3
		if a.Action == "diaries" {
			args["action"], args["kind"] = "search", "episode"
		}
	case "read":
		args["id"] = a.ID
	case "prepare":
		return requestContextCompaction(ctx, map[string]any{"action": "compact", "purpose": "memory_edit"}, "")
	case "update", "forget":
		if a.ID == "" || a.Revision < 1 || !portableRequest.MatchString(a.Request) {
			return nil, errors.New("先 read 核对原条目，提供 id、expected_revision 和 request_id")
		}
		if a.Action == "update" && strings.TrimSpace(a.Content) == "" {
			return nil, errors.New("请给出更正后的完整正文")
		}
		prior, err := memoryResult(w.memory(ctx, map[string]any{"action": "read", "id": a.ID}))
		if err != nil {
			return nil, err
		}
		var item struct {
			ID, Kind, Source, Scope string
			Revision                int64
		}
		w.mu.Lock()
		scope := w.memoryProject(w.state.Workdir)
		w.mu.Unlock()
		if json.Unmarshal(rawJSON(prior["record"]), &item) != nil || item.Scope != scope || item.ID != a.ID || item.Source != "Eyra · 用户指定" {
			return nil, errors.New("只支持更正或忘记当前项目中由用户指定的 Eyra 条目")
		}
		switch item.Kind {
		case "preference", "decision", "fact", "episode":
		default:
			return nil, errors.New("该类记录不能通过日记工具修改")
		}
		if item.Revision != a.Revision {
			return nil, errors.New("条目已变化，请重新读取并核对最新版本")
		}
		args["id"], args["expected_revision"] = a.ID, a.Revision
		args["request_id"] = "eyra/" + portableHash(scope, a.Request)
		if a.Action == "update" {
			args["content"] = a.Content
			if strings.TrimSpace(a.Title) != "" {
				args["title"] = a.Title
			}
		}
		return w.editMemory(ctx, args)
	case "record", "merge":
		if !portableRequest.MatchString(a.Request) || strings.TrimSpace(a.Title) == "" || strings.TrimSpace(a.Content) == "" {
			return nil, errors.New("需要固定 request_id、标题和正文")
		}
		w.mu.Lock()
		scope := w.memoryProject(w.state.Workdir)
		w.mu.Unlock()
		args["request_id"] = "eyra/" + portableHash(scope, a.Request)
		args["title"], args["content"] = a.Title, a.Content
		if a.Action == "merge" {
			if a.Version == nil || len(a.Children) < 2 || len(a.Children) > 12 {
				return nil, errors.New("请用 roots 的当前 version 和 2 至 12 个同项目摘要")
			}
			args["expected_version"], args["children"], args["keywords"] = *a.Version, a.Children, a.Keywords
			return w.editMemory(ctx, args)
		}
		switch a.Kind {
		case "preference", "decision", "fact":
		case "diary":
			a.Kind = "episode"
		default:
			return nil, errors.New("请选择 preference、decision、fact 或 diary")
		}
		args["source"], args["kind"] = "Eyra · 用户指定", a.Kind
		return w.editMemory(ctx, args)
	default:
		return nil, errors.New("未提供这项记忆操作")
	}
	return memoryResult(w.memory(ctx, args))
}

// A portable merge has exactly the same exclusivity requirement as native memory.
// No other toolbox action is admitted as a PAC write.
func exclusivePACCall(calls []ToolCall) bool {
	if len(calls) != 1 {
		return false
	}
	c := calls[0]
	if c.Function.Name == "memory" {
		return true
	}
	if c.Function.Name != "toolbox" {
		return false
	}
	a, err := unpackPortable(c)
	if err != nil || a.Name != "journal" || a.Action != "call" {
		return false
	}
	var inner struct{ Action string }
	return json.Unmarshal(a.Arguments, &inner) == nil && inner.Action == "merge"
}

func pacMaintenanceHint(ctx context.Context, snap pacSnapshot) string {
	p := portable(ctx)
	if p == nil {
		return runtimePrompt("Matrix/记忆/PAC合并.txt")
	}
	if _, ok := p.granted["journal"]; !ok || p.program != "eyra" || !p.host.toolEnabled("toolbox") {
		return ""
	}
	eligible := 0
	for _, packet := range snap.Packets {
		if packet.Scope != "global" {
			eligible++
		}
		if eligible >= 2 {
			return "当前项目摘要较多。先完成用户任务，有空再用 use_toolbox 打开 journal。只整理已核对的同项目摘要，保留纠正、未完成事项和来源。若用户有新输入就停止整理。"
		}
	}
	return ""
}

// For one short input followed only by the journal open and prepare calls,
// the checkpoint already retains the complete user request. Compress only
// that plumbing locally. Other content needs the normal summary provider.
// This never grants a write: only a shorter, committed PAC can do that.
func journalPreparationOnly(messages []Message) bool {
	step := 0
	var id string
	for _, msg := range messages {
		if len(msg.Images) > 0 {
			return false
		}
		if msg.ContextObservation {
			continue
		}
		switch step {
		case 0:
			if msg.Role != RoleUser || msg.Name != "" || strings.TrimSpace(msg.Content) == "" || len(msg.Content) > 600 {
				return false
			}
		case 1, 3:
			if msg.Role != RoleAssistant || strings.TrimSpace(msg.Content) != "" || len(msg.ToolCalls) != 1 {
				return false
			}
			call := msg.ToolCalls[0]
			if call.Function.Name != "toolbox" || call.ID == "" {
				return false
			}
			input, err := unpackPortable(call)
			if err != nil || input.Name != "journal" {
				return false
			}
			if step == 1 && input.Action != "open" {
				return false
			}
			if step == 3 {
				var a struct{ Action string }
				if input.Action != "call" || json.Unmarshal(input.Arguments, &a) != nil || a.Action != "prepare" {
					return false
				}
			}
			id = call.ID
		case 2, 4:
			var receipt struct{ OK bool }
			if msg.Role != RoleTool || msg.ToolCallID != id || json.Unmarshal([]byte(msg.Content), &receipt) != nil || !receipt.OK {
				return false
			}
		default:
			return false
		}
		step++
	}
	return step == 5
}
