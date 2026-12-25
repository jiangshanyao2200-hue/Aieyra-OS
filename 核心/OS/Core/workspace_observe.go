package CORE

import (
	"encoding/json"
	"fmt"
	"reflect"
	"sort"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/CORE/modules"
)

// Only describe methods mounted on this owner. The existing Workspace.Call
// dispatch and its per-method authorization remain authoritative.
func workspaceDescribe(base map[string]any, w *Workspace) map[string]any {
	if w == nil {
		return base
	}
	catalog := map[string]any{}
	add := func(names string, required string, args map[string]string, types ...any) {
		properties := map[string]any{}
		for _, arg := range types {
			t := reflect.TypeOf(arg)
			for _, field := range reflect.VisibleFields(t) {
				key, _, _ := strings.Cut(field.Tag.Get("json"), ",")
				if key == "" || key == "-" || !field.IsExported() {
					continue
				}
				typ := field.Type
				for typ.Kind() == reflect.Pointer {
					typ = typ.Elem()
				}
				kind := "object"
				switch typ.Kind() {
				case reflect.Bool:
					kind = "boolean"
				case reflect.String:
					kind = "string"
				case reflect.Int, reflect.Int32, reflect.Int64, reflect.Uint, reflect.Uint32, reflect.Uint64:
					kind = "integer"
				case reflect.Float32, reflect.Float64:
					kind = "number"
				case reflect.Slice, reflect.Array:
					kind = "array"
				}
				properties[key] = map[string]any{"type": kind}
			}
		}
		for kind, fields := range args {
			for _, key := range strings.Fields(fields) {
				properties[key] = map[string]any{"type": kind}
			}
		}
		for _, name := range strings.Fields(names) {
			catalog["workspace."+name] = map[string]any{"type": "object", "properties": properties, "required": strings.Fields(required)}
		}
	}
	type params = map[string]string
	add("paths tasks sessions shutdown activate cancel update_notice update_freeze update_unfreeze workflow", "", nil)
	add("packages", "action", nil, modules.Request{})
	add("agents", "action", nil, agentPackageCommand{})
	add("workflows", "action", params{"string": "action package owner command", "integer": "offset limit"})
	add("project_navigation", "project_id", nil, navigationRequest{})
	add("canvas_clipboard", "", nil, canvasClipboardRequest{})
	add("program_images", "action", nil, imageBatchArgs{}, canvasImageBinding{})
	add("program_videos", "action", nil, videoArgs{})
	// A detached workspace describes the complete desktop catalog. Attached
	// hosts advertise the canvas only when their dispatcher can serve it.
	if w.host == nil || w.operationsAvailable() {
		add("operations", "action", nil, opsRequest{})
	}
	add("context", "action", params{"string": "action source text title id provider", "boolean": "auto_memory"})
	add("dynamic_prompt", "action", params{"string": "action id text", "integer": "version"})
	add("conversation", "action", params{"string": "action id message reason prompt_hash prompt_text image_id member_id request_id session_id", "integer": "generation revision since before limit", "boolean": "all"})
	add("ask_reply", "action id", params{"string": "id request_id action text", "integer": "option"})
	add("withdraw", "request_id", params{"string": "request_id"})
	add("community_bridge browser_bridge", "url", params{"string": "url"})
	add("updates", "action", params{"string": "action"})
	add("collaboration", "action", params{"string": "action mode", "array": "roles"})
	add("computer", "action", nil, pcRequest{})
	add("terminals terminal_read terminal_input terminal_resize tool_image", "", nil, workspaceTerminalRequest{})
	add("task_snapshot task_status task_cancel", "", params{"string": "task_id request_id", "integer": "generation"})
	add("task_send send send_receipt", "request_id", params{"string": "task_id request_id message", "array": "attachments"})
	add("send_scoped", "request_id core_epoch", params{"string": "task_id request_id core_epoch message", "array": "attachments"})
	add("snapshot", "", params{"integer": "cursor", "string": "view task_id"}, WorkspaceCursor{})
	add("turn_usage", "", params{"integer": "limit before"})
	add("artifact", "path", params{"string": "path"})
	add("messages", "", params{"integer": "before", "string": "task_id"})
	add("history", "", params{"string": "task_id segment before query locate_id", "integer": "limit chat_rounds page", "boolean": "all_history", "array": "match_authors"})
	add("receipt", "", nil, toolReceiptRequest{})
	add("retry_chat", "id session_id generation attempt", nil, chatRetryRequest{})
	add("link_notice", "request_id message", params{"string": "request_id message display"})
	add("open", "", params{"string": "id workdir"})
	add("configure", "action", params{"string": "action session_id workdir role model_id expected_model", "object": "theme"})
	add("selfcheck greet", "", params{"boolean": "retry skip", "string": "name"})
	add("document acknowledge", "id", params{"string": "id"})
	add("system_error_records", "", params{"integer": "before limit"})
	add("diary", "action", params{"string": "diary_id action"})
	add("notice", "", params{"string": "id text", "boolean": "error"})
	add("document_state", "action id", params{"string": "action id", "boolean": "pinned", "integer": "expected_revision"})
	if w.host != nil && w.host.terminal {
		for _, name := range []string{"community_bridge", "browser_bridge", "updates", "update_notice", "update_freeze", "update_unfreeze", "configure"} {
			delete(catalog, "workspace."+name)
		}
	}
	names := make([]string, 0, len(catalog))
	for name := range catalog {
		names = append(names, name)
	}
	sort.Strings(names)
	base["actions"] = append(base["actions"].([]string), names...)
	base["schemas"] = catalog
	return base
}

// workspaceDescribeWithArgs preserves full describe({}) compatibility while
// supporting low-token compact discovery ({compact:true}) and on-demand schema
// lookup ({action:"workspace.turn_usage"} / {actions:[...]}).
func workspaceDescribeWithArgs(base map[string]any, w *Workspace, raw json.RawMessage) (map[string]any, error) {
	full := workspaceDescribe(base, w)
	trimmed := strings.TrimSpace(string(raw))
	if trimmed == "" || trimmed == "null" || trimmed == "{}" {
		return full, nil
	}
	var p struct {
		Compact bool     `json:"compact"`
		Action  string   `json:"action"`
		Actions []string `json:"actions"`
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, fmt.Errorf("invalid describe arguments")
	}
	if len(p.Actions) > 32 {
		return nil, fmt.Errorf("describe actions limit is 32")
	}
	allActions, _ := full["actions"].([]string)
	schemas, _ := full["schemas"].(map[string]any)
	requested := make([]string, 0, len(p.Actions)+1)
	if a := strings.TrimSpace(p.Action); a != "" {
		requested = append(requested, a)
	}
	for _, a := range p.Actions {
		if a = strings.TrimSpace(a); a != "" {
			requested = append(requested, a)
		}
	}
	if len(requested) > 0 {
		known := make(map[string]bool, len(allActions))
		for _, name := range allActions {
			known[name] = true
		}
		matched := map[string]any{}
		missing := make([]string, 0)
		for _, name := range requested {
			if sc, ok := schemas[name]; ok {
				matched[name] = sc
			} else if known[name] {
				matched[name] = map[string]any{"type": "object", "properties": map[string]any{}, "required": []string{}}
			} else {
				missing = append(missing, name)
			}
		}
		out := map[string]any{
			"version":         full["version"],
			"mode":            "schema",
			"schemas":         matched,
			"available_count": len(allActions),
		}
		if len(missing) > 0 {
			out["missing"] = missing
		}
		return out, nil
	}
	if !p.Compact {
		return full, nil
	}
	groups := map[string][]string{}
	for _, name := range allActions {
		prefix, _, hasDot := strings.Cut(name, ".")
		if !hasDot {
			prefix = "core"
		}
		groups[prefix] = append(groups[prefix], name)
	}
	out := map[string]any{
		"version":                     full["version"],
		"mode":                        "compact",
		"generation_guarded_commands": full["generation_guarded_commands"],
		"human_callback_version":      full["human_callback_version"],
		"control_registration":        full["control_registration"],
		"session_id":                  full["session_id"],
		"scope":                       full["scope"],
		"actions":                     allActions,
		"action_groups":               groups,
		"schema_count":                len(schemas),
		"schema_hint":                 `call describe with {"action":"<name>"} or {"actions":["..."]} for full JSON schema`,
	}
	return out, nil
}

// AI-CHAIN: core.rpc -> core.usage | workspace.turn_usage 按本次启动、当前首页与既有请求收据归属读取 | topbar | topbar.usage.source
// Keep top-bar input totals independent of pagination. No prompts, host,
// model payload, tool arguments or paths are part of this projection.
func (w *Workspace) turnUsage(raw json.RawMessage) (any, error) {
	var p struct {
		Limit  int
		Before int
		TaskID string `json:"task_id"`
	}
	if json.Unmarshal(raw, &p) != nil || p.TaskID != "" || p.Limit < 0 || p.Limit > 200 || p.Before < 0 {
		return nil, fmt.Errorf("turn_usage requires current workspace, limit 1..200 and nonnegative before")
	}
	if p.Limit == 0 {
		p.Limit = 40
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.closed || w.privateAgentScope || w.split != nil || w.manager == nil {
		return nil, fmt.Errorf("current workspace required")
	}
	launch := time.Time{}
	if w.host != nil {
		launch = w.host.startedAt
	}
	scope := w.backgroundUsageScopeLocked()
	var rows []AgentUsage
	for i, u := range w.greetingUsage {
		owner := w.state.ID
		if i < len(w.greetingScopes) {
			owner = w.greetingScopes[i]
		}
		if owner == w.state.ID && w.initialContextID != "" {
			owner = w.initialContextID
		}
		if owner == scope {
			rows = append(rows, u)
		}
	}
	if id := w.state.Roles[WorkspaceMatrix]; id != "" {
		m := w.manager
		m.mu.Lock()
		if !m.ownsLocked(w.state.ID, id) || m.jobs[id] == nil {
			m.mu.Unlock()
			return nil, fmt.Errorf("workspace role changed")
		}
		rows = append(rows, m.jobs[id].record.Usage...)
		m.mu.Unlock()
	}
	rows = filterUsageSince(rows, launch)
	sort.SliceStable(rows, func(i, j int) bool {
		a, _ := time.Parse(time.RFC3339Nano, rows[i].At)
		b, _ := time.Parse(time.RFC3339Nano, rows[j].At)
		return a.Before(b)
	})
	return turnUsagePage(rows, p.Before, p.Limit), nil
}

func turnUsagePage(rows []AgentUsage, before, limit int) map[string]any {
	end := len(rows)
	if before > 0 && before < end {
		end = before
	}
	start := max(0, end-limit)
	turns := make([]map[string]any, 0, end-start)
	for i := start; i < end; i++ {
		u := rows[i]
		turns = append(turns, map[string]any{"index": i, "request": u.Request, "kind": u.Kind, "at": u.At, "input_tokens": u.Input, "output_tokens": u.Output, "cached_tokens": u.Cached, "reasoning_tokens": u.Reasoning, "usage_reported": u.Reported, "usage_estimated": u.Estimated, "duration_ms": u.DurationMS, "cache_prefix": u.CachePrefix})
	}
	return map[string]any{"schema": "aieyra.workspace.turn-usage/1", "scope": "current-launch", "total": len(rows), "before": start, "has_more": start > 0, "usage": workspaceUsage(rows), "turns": turns}
}
