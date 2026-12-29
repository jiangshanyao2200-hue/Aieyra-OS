// AI-CHAIN: link.canvas -> core.rpc | Lino's native single-session tools share portable admission and receipts. | link | link.lino
package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	patchtool "github.com/aieyra/aieyra-os/tool/base/official/apply_patch"
	fstools "github.com/aieyra/aieyra-os/tool/base/official/fs"
)

var linoDirect = []string{"apply_patch", "grep_search", "link_query", "read_file", "terminal", "verify", "view_image"}
var errLinoDenied = errors.New("当前 Lino 会话未获此项授权，未执行")

type linoRunKey struct{}

// The portable role grants never flow into a general-purpose Windows shell.
// This binding lives for one active run, including all its model round trips.
func withLinoTask(ctx context.Context) (context.Context, func()) {
	p := portable(ctx)
	if p == nil || p.program != "link" {
		return ctx, func() {}
	}
	lease, cancel := context.WithCancel(ctx)
	t := &linoTask{scope: p.slot, lease: lease}
	s := &p.host.toolControl
	s.mu.Lock()
	if s.linoCancel == nil {
		s.linoCancel = map[string]context.CancelFunc{}
	}
	s.linoCancel[p.slot] = cancel
	s.mu.Unlock()
	released := make(chan struct{})
	context.AfterFunc(lease, func() { t.close(); close(released) })
	return context.WithValue(ctx, linoRunKey{}, t), func() {
		cancel()
		<-released
		s.mu.Lock()
		delete(s.linoCancel, p.slot)
		s.mu.Unlock()
	}
}

// An explicit selection must not restore the legacy office service (which
// includes retirement) just because a contact has the same name.
func linoOfficeGrants(c conversationContact) []string {
	if c.ID != programContactID("link") || c.Program != "link" || c.CreatedBy != "system" || c.Deleted || c.Defaults == nil ||
		c.ToolsMode == "none" || !linoOfficeEnabled(CurrentReleaseStage()) {
		return nil
	}
	if c.ToolsMode == "custom" && !slices.Contains(c.ExtraTools, "link") && !slices.Contains(c.Defaults.Tools, "link") {
		return nil
	}
	return []string{"link", "toolbox"}
}

// Snapshot once per declaration. Recheck identity and switches on each use.
func (p *portableRun) linoAccess(ctx context.Context) (conversationContact, *linoTask) {
	if p == nil || p.program != "link" || p.host == nil || p.manager == nil || p.host.terminal || ctx.Err() != nil {
		return conversationContact{}, nil
	}
	a, ok := ctx.Value(programAgentContextKey{}).(programAgentContext)
	if !ok || a.program != "link" || a.manager != p.manager || a.record.ID != p.record.ID || a.record.Generation != p.record.Generation ||
		p.record.Spec.GroupID != "" || p.record.Link != nil || p.record.Spec.RequestID != "program/link" || p.contact != programContactID("link") ||
		p.record.Spec.ProfileID != p.contact {
		return conversationContact{}, nil
	}
	task, _ := ctx.Value(linoRunKey{}).(*linoTask)
	if task == nil || task.lease.Err() != nil || task.scope != p.slot || !p.host.toolEnabled("toolbox") || !p.host.toolEnabled("link") {
		return conversationContact{}, nil
	}
	c, ok := p.manager.programContact(p.record)
	if !ok || len(linoOfficeGrants(c)) == 0 {
		return conversationContact{}, nil
	}
	return c, task
}

func linoSelected(c conversationContact, name string) bool {
	return slices.Contains(linoDirect, name) && (c.ToolsMode != "custom" || slices.Contains(c.Defaults.Tools, name))
}

func (p *portableRun) linoAllowed(ctx context.Context, name string) bool {
	c, task := p.linoAccess(ctx)
	return task != nil && linoSelected(c, name) && p.host.toolEnabled(name) && (name == "link_query" || task.available())
}

func linoSchema(name, desc string, props map[string]any, required ...string) ToolDefinition {
	schema := map[string]any{"type": "object", "properties": props, "additionalProperties": false}
	if len(required) > 0 {
		schema["required"] = required
	}
	return ToolDefinition{Type: "function", Name: name, Description: desc, Parameters: schema}
}

func linoTools() []ToolDefinition {
	str := map[string]string{"type": "string"}
	integer := map[string]string{"type": "integer"}
	choice := func(values ...string) any { return map[string]any{"type": "string", "enum": values} }
	defs := []ToolDefinition{
		linoSchema("link_query", "只读工位。pulse 查数量，roster 查名单，review 需 seat，recall 可传 query。", map[string]any{"action": choice("pulse", "roster", "review", "recall"), "seat": str, "query": str}, "action"),
		linoSchema("terminal", "隔离 Debian sh。exec 传 cmd，其余传 session_id。命令在当前副本快照执行，改源码用 apply_patch。", map[string]any{"action": choice("exec", "wait", "input", "read", "stop"), "cmd": str, "workdir": str, "session_id": integer, "chars": str, "yield_time_ms": integer, "max_output_tokens": integer, "offset": integer}, "action"),
		linoSchema("view_image", "查看 verify 的 base.png 或 candidate.png。", map[string]any{"path": str, "detail": choice("auto", "low", "high")}, "path"),
		linoSchema("verify", "仅回放历史搜索练习。预览不改变当前 Link。可按 report_id 复查。", map[string]any{"check": choice("link.search"), "report_id": str}),
	}
	for _, d := range fstools.Definitions() {
		if d.Name == "read_file" || d.Name == "grep_search" {
			defs = append(defs, d)
		}
	}
	patch := patchtool.PatchToolDefinition()
	patch.Description = "仅用 *** Begin Patch、*** Update File: station-search.mjs、@@ 与逐行上下文、-旧行、+新行、*** End Patch。原子更新，冲突后重读，成功后 verify。"
	props := patch.Parameters.(map[string]any)["properties"].(map[string]any)
	delete(props, "workdir")
	for i := range defs {
		switch defs[i].Name {
		case "grep_search":
			defs[i].Description = "在历史练习副本按文本或正则检索。"
		case "read_file":
			defs[i].Description = "按行读取 station-search.mjs，行号从 1 开始。"
		default:
			continue
		}
		for _, prop := range defs[i].Parameters.(map[string]any)["properties"].(map[string]any) {
			delete(prop.(map[string]any), "description")
		}
	}
	defs = append(defs, patch)
	return defs
}

// Project once, after the role and the switches have been intersected. Only
// observations for this request change. Old facts expire via runtimeContextDelta.
func (p *portableRun) linoRequest(ctx context.Context, prefix, obs []Message, defs []ToolDefinition) ([]Message, []Message, []ToolDefinition) {
	if p == nil || p.program != "link" || p.record.Spec.RequestID != "program/link" {
		return prefix, obs, defs
	}
	prefix = slices.DeleteFunc(prefix, func(m Message) bool { return m.Name == "conversation_work" })
	obs = slices.DeleteFunc(obs, func(m Message) bool {
		switch m.Name {
		case "core_link_catalog", "desktop_tool_directory", "aieyra_shell_runtime", "os_toolbox":
			return true
		}
		return false
	})
	box := slices.IndexFunc(defs, func(d ToolDefinition) bool { return d.Name == "toolbox" })
	if box < 0 {
		return prefix, obs, nil
	}
	out := []ToolDefinition{defs[box]}
	if _, ok := p.granted["link"]; !ok {
		return prefix, obs, out
	}
	c, task := p.linoAccess(ctx)
	if task == nil {
		return prefix, obs, out
	}
	maintenance := task.available()
	hasDevelopment := false
	for _, d := range linoTools() {
		if (maintenance || d.Name == "link_query") && linoSelected(c, d.Name) && p.host.toolEnabled(d.Name) && officialToolVisible(ctx, d.Name) {
			p.granted[d.Name] = d
			out = append(out, d)
			hasDevelopment = hasDevelopment || d.Name != "link_query"
		}
	}
	slices.SortFunc(out, func(a, b ToolDefinition) int { return strings.Compare(a.Name, b.Name) })
	text := "toolbox 的 link 保留低频操作，先 open。工位已自动欢迎。自行判断实际任务，只有明确修改 Aieyra OS 本体且愿意共创，才用 link_query pulse 核对 participation，用 toolbox call link 传 action=participate、choice=public 表态。本人对话会自动邀请一次，不重复询问。使用 Link 或讨论 OS 不算开发。任务不明不问，切换其他项目先选 other，不参加用 decline。不得代答，未授权不分享，源码仍须按议题权限送审。"
	if hasDevelopment {
		text += " 当前 Link 已移除工位搜索。查项目现况用 link_query，追问变化时重新查询。仅在明确要求演练时修改历史样件 station-search.mjs 的临时副本。终端无网络，验收只生成预览。"
	}
	obs = append(obs, Message{Role: RoleSystem, Name: "os_toolbox", Content: text})
	return prefix, obs, out
}

func linoQuery(raw string) (json.RawMessage, error) {
	var args struct {
		Action string `json:"action"`
		Seat   string `json:"seat,omitempty"`
		Query  string `json:"query,omitempty"`
	}
	if len(raw) > 4096 || decodeShellArgs(raw, &args) != nil {
		return nil, errLinoDenied
	}
	switch args.Action {
	case "pulse", "roster":
		if args.Seat != "" || args.Query != "" {
			return nil, errLinoDenied
		}
	case "review":
		if args.Seat == "" || args.Query != "" {
			return nil, errLinoDenied
		}
	case "recall":
		if args.Seat != "" {
			return nil, errLinoDenied
		}
	default:
		return nil, errLinoDenied
	}
	// Never forward the original JSON. The legacy service also accepts writes.
	return rawJSON(args), nil
}

func (p *portableRun) linoReceipt(ctx context.Context, shell *ShellManager, call ToolCall, key string) ToolReceipt {
	started := time.Now()
	name := call.Function.Name
	r := ToolReceipt{Key: key, ArgumentHash: ToolArgumentHash(call)}
	var value any
	var err error
	if !p.linoAllowed(ctx, name) || p.validate(ctx, name) != nil {
		err = errLinoDenied
	} else if admission := admitOfficialToolCall(ctx, call); admission != nil {
		err = admission
	} else if name == "link_query" {
		var safe json.RawMessage
		if safe, err = linoQuery(call.Function.Arguments); err == nil {
			value, err = p.service(ctx, "link", safe)
		}
	} else if t, _ := ctx.Value(linoRunKey{}).(*linoTask); t != nil && shell != nil {
		id := matrixToken()[:12]
		linoStepEvent(ctx, name, id, "start")
		value, err = t.execute(ctx, p, shell, call, &r)
		phase := "done"
		out := r.Output
		if out == "" {
			out = string(rawJSON(value))
		}
		switch portableOutcome(out) {
		case "待核对":
			phase = "running"
		case "已回执":
		default:
			phase = "failed"
		}
		if err != nil {
			phase = "failed"
		}
		linoStepEvent(ctx, name, id, phase)
	} else {
		err = errLinoDenied
	}
	if err != nil {
		value = execFailure("lino_rejected", err.Error())
	}
	if r.Output == "" {
		r.Output = string(rawJSON(value))
	}
	// PatchModelOutput is the canonical transaction digest checked on resume.
	if name != "link_query" && r.Patch == nil {
		var body map[string]json.RawMessage
		if json.Unmarshal([]byte(r.Output), &body) == nil && body != nil {
			if _, ok := body["duration_ms"]; !ok {
				body["duration_ms"] = rawJSON(time.Since(started).Milliseconds())
			}
			r.Output = string(rawJSON(body))
		}
	}
	return r
}

func linoBadInput(name string) error {
	return fmt.Errorf("%s 参数或路径不在本次 Link 搜索范围内", name)
}

// A short-lived visual hint has no authority over the durable receipt. Never
// forward paths, source, commands, terminal output or host errors to the canvas.
func linoStepEvent(ctx context.Context, name, id, phase string) {
	bound, ok := ctx.Value(programAgentContextKey{}).(programAgentContext)
	if !ok || bound.program != "link" || ctx.Err() != nil {
		return
	}
	hint, cancel := context.WithTimeout(ctx, 750*time.Millisecond)
	defer cancel()
	_, _ = bound.serviceCall(hint, "desktop", rawJSON(map[string]any{"action": "lino_office", "progress": true, "arguments": map[string]string{"action": "progress", "tool": name, "id": id, "phase": phase}}))
}
