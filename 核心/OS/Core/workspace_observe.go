package CORE

import (
	"encoding/json"
	"fmt"
	"reflect"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/CORE/modules"
)

// Only describe methods mounted on this owner. The existing Workspace.Call
// dispatch and its per-method authorization remain authoritative.
func workspaceDescribe(base map[string]any, w *Workspace) map[string]any {
	catalog := map[string]any{}
	schema := func(required string, args map[string]string, types ...any) map[string]any {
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
		return map[string]any{"type": "object", "properties": properties, "required": strings.Fields(required)}
	}
	// Matrix can serve activity without a Workspace. Only describe mounted actions.
	actions, _ := base["actions"].([]string)
	if slices.Contains(actions, "agents.activity") {
		activity := schema("id", nil, agentActivityRequest{})
		fields := activity["properties"].(map[string]any)
		for _, name := range []string{"since", "before", "limit"} {
			fields[name].(map[string]any)["minimum"] = 0
		}
		fields["limit"].(map[string]any)["maximum"] = 400
		fields["limit"].(map[string]any)["default"] = 120
		catalog["agents.activity"] = activity
		base["schemas"] = catalog
	}
	if w == nil {
		return base
	}
	add := func(names string, required string, args map[string]string, types ...any) {
		spec := schema(required, args, types...)
		for _, name := range strings.Fields(names) {
			catalog["workspace."+name] = spec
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
		if strings.HasPrefix(name, "workspace.") {
			names = append(names, name)
		}
	}
	sort.Strings(names)
	base["actions"] = append(actions, names...)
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

func safeTurnErrorCategory(raw string) string {
	s := strings.TrimSpace(raw)
	if len(s) == 0 || len(s) > 48 {
		return ""
	}
	lower := strings.ToLower(s)
	if strings.Contains(lower, "://") || strings.Contains(lower, "sk-") || strings.Contains(lower, "bearer") {
		return ""
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		ok := (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '.' || c == ':' || c == '-'
		if !ok {
			return ""
		}
	}
	return s
}

func normalizeTurnOutcome(u AgentUsage) string {
	switch u.Outcome {
	case "succeeded", "retried", "stream_error", "cancelled", "failed", "unknown":
		return u.Outcome
	}
	if strings.Contains(u.Kind, ":retry:") {
		return "retried"
	}
	return "unknown"
}

func normalizeTurnUsageStatus(u AgentUsage) string {
	if u.Input < 0 || u.Output < 0 {
		return "unknown"
	}
	if u.Reported {
		return "reported"
	}
	if u.Estimated {
		return "estimated"
	}
	return "unknown"
}

func normalizeTurnErrorAndHTTP(u AgentUsage) (string, int) {
	cat := safeTurnErrorCategory(u.ErrorCategory)
	if cat == "" {
		if _, suffix, ok := strings.Cut(u.Kind, ":retry:"); ok {
			cat = safeTurnErrorCategory(suffix)
		}
	}
	status := u.HTTPStatus
	if status < 100 || status > 599 {
		status = 0
	}
	if status == 0 && len(cat) == 8 && strings.HasPrefix(cat, "http_") {
		if code, err := strconv.Atoi(cat[5:]); err == nil && code >= 100 && code <= 599 {
			status = code
		}
	}
	return cat, status
}

func cloneInt64Ptr(p *int64) *int64 {
	if p == nil {
		return nil
	}
	v := *p
	return &v
}

func cloneTurnTiming(t *AgentRequestTiming) *AgentRequestTiming {
	if t == nil {
		return nil
	}
	return &AgentRequestTiming{
		QueueMS:      t.QueueMS,
		PrepareMS:    t.PrepareMS,
		ConnectionMS: cloneInt64Ptr(t.ConnectionMS),
		FirstByteMS:  cloneInt64Ptr(t.FirstByteMS),
		FirstEventMS: cloneInt64Ptr(t.FirstEventMS),
		ReasoningMS:  cloneInt64Ptr(t.ReasoningMS),
		TextMS:       cloneInt64Ptr(t.TextMS),
	}
}

func turnUsagePage(rows []AgentUsage, before, limit int) map[string]any {
	outcomes := map[string]int{
		"succeeded":    0,
		"retried":      0,
		"stream_error": 0,
		"cancelled":    0,
		"failed":       0,
		"unknown":      0,
	}
	usageStatusCounts := map[string]int{
		"reported":  0,
		"estimated": 0,
		"unknown":   0,
	}
	for _, u := range rows {
		if u.ServiceRequests > 0 {
			continue
		}
		outcomes[normalizeTurnOutcome(u)]++
		usageStatusCounts[normalizeTurnUsageStatus(u)]++
	}
	end := len(rows)
	if before > 0 && before < end {
		end = before
	}
	start := max(0, end-limit)
	turns := make([]map[string]any, 0, end-start)
	for i := start; i < end; i++ {
		u := rows[i]
		outcome := normalizeTurnOutcome(u)
		usageStatus := normalizeTurnUsageStatus(u)
		errCat, httpStatus := normalizeTurnErrorAndHTTP(u)
		var inputTokens, outputTokens, cachedTokens, reasoningTokens any
		if usageStatus != "unknown" {
			inputTokens = u.Input
			outputTokens = u.Output
		}
		if u.Reported && u.Cached != nil && *u.Cached >= 0 && *u.Cached <= u.Input {
			cachedTokens = *u.Cached
		}
		if u.Reported && u.Reasoning != nil && *u.Reasoning >= 0 {
			reasoningTokens = *u.Reasoning
		}
		turns = append(turns, map[string]any{
			"index":            i,
			"request":          u.Request,
			"kind":             u.Kind,
			"at":               u.At,
			"outcome":          outcome,
			"error_category":   errCat,
			"http_status":      httpStatus,
			"attempt":          u.Attempt,
			"partial_output":   u.PartialOutput,
			"usage_status":     usageStatus,
			"input_tokens":     inputTokens,
			"output_tokens":    outputTokens,
			"cached_tokens":    cachedTokens,
			"reasoning_tokens": reasoningTokens,
			"usage_reported":   u.Reported,
			"usage_estimated":  u.Estimated,
			"duration_ms":      u.DurationMS,
			"timing":           cloneTurnTiming(u.Timing),
			"cache_prefix":     u.CachePrefix,
		})
	}
	return map[string]any{
		"schema":              "aieyra.workspace.turn-usage/1",
		"scope":               "current-launch",
		"total":               len(rows),
		"before":              start,
		"has_more":            start > 0,
		"usage":               workspaceUsage(rows),
		"outcomes":            outcomes,
		"usage_status_counts": usageStatusCounts,
		"turns":               turns,
	}
}
