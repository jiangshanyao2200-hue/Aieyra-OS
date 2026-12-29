// AI-CHAIN: os.matrix-library -> core.rpc | Catalogue visibility never substitutes for a current host grant. | workspace | workspace.library
package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
)

type portableEntry struct{ ID, Group, Purpose string }

var portableCatalogue = []portableEntry{
	{"terminal", "系统程序", "命令、进程和终端输入输出"},
	{"exec_command", "系统程序", "执行并取得进程编号"},
	{"write_stdin", "系统程序", "向已打开的进程输入"},
	{"read_shell_output", "系统程序", "读取已启动进程的输出"},
	{"work_computer", "系统程序", "访问当前项目工作环境"},
	{"computer", "系统程序", "观察和操作指定的 Windows 窗口，默认只读"},
	{"read_file", "系统程序", "读取文件和行号"},
	{"glob_files", "系统程序", "按路径模式列出文件"},
	{"grep_search", "系统程序", "在项目内查找内容"},
	{"edit_file", "系统程序", "按原文核对并编辑"},
	{"apply_patch", "系统程序", "原子应用多文件补丁"},
	{"browser", "系统程序", "操作已绑定的浏览器页面"},
	{"view_image", "系统程序", "查看可用图片"},
	{"web_search", "系统程序", "搜索并核对网页来源"},
	{"ask_user", "系统程序", "请求用户补充信息"},
	{"update_plan", "系统程序", "更新当前工作计划"},
	{"eyra_prompt", "设置", "查看、预检、保存或恢复自己的分区提示词"},
	{"core_link", "系统程序", "派发或停止已登记的专业任务"},
	{"project_map", "领域模块", "查询并复核已关联项目地图"},
	{"canvas", "领域模块", "按坐标查作品与绘图请求的归属和进度"},
	{"members", "领域模块", "管理联系人与群聊，按需分配工具"},
	{"journal", "中枢", "回忆事实、偏好和日记，检索封存的对话"},
	{"programs", "系统程序", "查各部门工具、查看桌面状态与打开程序"},
	{"link", "Link", "向获准成员投递去重简报并查询回执"},
	{"link_query", "Link", "只读查询工位与提要"},
	{"verify", "Link", "独立回放 Link 搜索候选，不启用"},
	{"settings", "设置", "Sera 读取与验证设置、管理角色媒体与模型、查看生效状态和撤销"},
	{"toolbox", "工具箱", "查询目录，展开单项参数并调用"},
}

func portableID(id string) string { return eyraInternalName(id) }
func portableRegistered(id string) bool {
	for _, v := range portableCatalogue {
		if v.ID == id {
			return true
		}
	}
	return false
}

type toolSwitches struct {
	Revision int             `json:"revision"`
	Disabled map[string]bool `json:"disabled"`
}
type portableStamp struct{ Who, When, State string }
type toolControl struct {
	mu                  sync.Mutex
	file                string
	state               toolSwitches
	last                map[string]portableStamp
	active              map[string]map[string]string
	ready               map[string]map[string]bool
	epoch               uint64
	generation, changes map[string]uint64
	contacts            map[string]string
	preserve            bool
	warning             string
	direct              map[string]map[string]bool
	windowCancel        map[string]context.CancelFunc
	linoCancel          map[string]context.CancelFunc
}

func (s *toolControl) load(config string) error {
	if s.file != "" {
		return nil
	}
	f := filepath.Join(PrivatePaths(config).Programs, "os", "tool-permissions.json")
	data, e := os.ReadFile(f)
	var state toolSwitches
	if e == nil {
		if json.Unmarshal(data, &state) != nil || state.Disabled == nil || state.Revision < 1 {
			return errors.New("工具开关损坏，已暂停调用，请恢复上份配置")
		}
	} else if !errors.Is(e, os.ErrNotExist) {
		return e
	} else {
		state.Disabled = map[string]bool{}
	}
	s.state = state
	s.file = f
	s.last = map[string]portableStamp{}
	s.active = map[string]map[string]string{}
	s.ready = map[string]map[string]bool{}
	s.direct = map[string]map[string]bool{}
	s.contacts = map[string]string{}
	s.generation = map[string]uint64{}
	s.changes = map[string]uint64{}
	s.readReceipts(filepath.Join(filepath.Dir(f), "tool-receipts.json"))
	return nil
}
func (h *WorkspaceHost) toolEnabled(id string) bool {
	s := &h.toolControl
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.load(h.config) == nil && s.enabledLocked(portableID(id))
}
func (h *WorkspaceHost) portableOffice(ctx context.Context, raw json.RawMessage) (any, error) {
	if !CurrentReleaseStage().PortableToolbox {
		return nil, errors.New("工具总览未开放")
	}
	var p struct {
		Action, Name string
		Enabled      *bool
		Revision     *int
	}
	if json.Unmarshal(raw, &p) != nil {
		return nil, errors.New("工具请求不完整")
	}
	m, e := h.conversationManager()
	if e != nil {
		return nil, e
	}
	// If a contact changes during projection, the next lightweight tick
	// must see a different epoch even if the switch revision stayed still.
	observed := h.toolControl.currentEpoch()
	members, e := m.listContacts()
	if e != nil {
		return nil, e
	}
	s := &h.toolControl
	s.mu.Lock()
	defer s.mu.Unlock()
	if e := s.load(h.config); e != nil {
		return nil, e
	}
	if p.Action == "tool_switch" {
		if p.Enabled == nil || !portableRegistered(p.Name) || p.Revision == nil || *p.Revision != s.state.Revision {
			return nil, errors.New("工具库已更新，请刷新后重试")
		}
		next := toolSwitches{Revision: s.state.Revision + 1, Disabled: map[string]bool{}}
		for id, off := range s.state.Disabled {
			if off {
				next.Disabled[id] = true
			}
		}
		if !*p.Enabled {
			next.Disabled[p.Name] = true
		} else {
			delete(next.Disabled, p.Name)
		}
		if e = os.MkdirAll(filepath.Dir(s.file), 0700); e != nil {
			return nil, e
		}
		if e = privatefile.WriteSnapshot(s.file, rawJSON(next)); e != nil {
			return nil, e
		}
		same := s.epoch == observed
		changed := s.state.Disabled[p.Name] != next.Disabled[p.Name]
		s.state = next
		if changed {
			s.changedLocked(p.Name)
		}
		if same {
			observed = s.epoch
		}
	}
	rows := []map[string]any{}
	for _, entry := range portableCatalogue {
		var assigned []string
		for _, c := range members {
			tools, _ := c["tool_grants"].([]string)
			name, _ := c["name"].(string)
			if slices.Contains(tools, entry.ID) {
				assigned = append(assigned, name)
			}
		}
		rows = append(rows, s.directoryRow(entry, assigned))
	}
	return map[string]any{"ok": true, "rows": rows, "programs": matrixPrograms(nil, ""), "revision": s.state.Revision, "epoch": observed, "warning": s.warning}, nil
}

// Explicit roles get a portable short catalogue. A role never implies permission
// to operate another project's browser, shell or paid image session.
type portableKey struct{}
type portableRun struct {
	host                               *WorkspaceHost
	manager                            *AgentManager
	record                             AgentRecord
	program, contact, who, scope, slot string
	routes                             []string
	granted                            map[string]ToolDefinition
	open                               map[string]bool
	issued                             map[string]portableGrant
	awaiting                           map[string]string // manual -> call awaiting a durable receipt
	windows                            windowLease
	inbox                              projectInboxView
}

func portable(ctx context.Context) *portableRun {
	v, _ := ctx.Value(portableKey{}).(*portableRun)
	return v
}

func (m *AgentManager) portableContext(ctx context.Context, r AgentRecord) context.Context {
	stage := CurrentReleaseStage()
	if !stage.PortableToolbox || stage.ChatOnly || !stage.ShellOnly || r.Spec.GroupID != "" || r.Link != nil {
		return ctx
	}
	p := &portableRun{manager: m, record: r, slot: matrixToken(), open: map[string]bool{}, granted: map[string]ToolDefinition{}}
	if m.primaryCoreLink(r) {
		p.host = m.workspace.host
		p.who = "Eyra"
		p.program = "eyra"
		p.scope = "home/" + m.owner
	} else if r.Spec.Kind == "conversation" && m.linkHome != nil {
		c, e := m.contactOf(r)
		if e != nil {
			return ctx
		}
		p.host = m.linkHome
		p.program = c.Program
		p.contact = c.ID
		p.who = c.Name
		if p.who == "" {
			p.who = r.Spec.Title
		}
		if p.program != "" {
			if _, ok := m.programContact(r); !ok {
				return ctx
			}
			if p.program == "settings" && r.Spec.RequestID == "program/settings" && seraEnabled(stage) {
				p.scope = "settings/" + c.ID
			}
			if pairedProgram(r) != "" {
				id := strings.Split(r.Spec.RequestID, "/")[3]
				if p.program == "workstation" {
					p.scope = "home/" + id
				} else if canvasProjectID.MatchString(id) {
					p.scope = "project/" + id
				}
			}
		} else {
			p.scope = "contacts"
		}
	} else {
		return ctx
	}
	return context.WithValue(ctx, portableKey{}, p)
}
func (p *portableRun) finish() {
	if p == nil {
		return
	}
	s := &p.host.toolControl
	s.mu.Lock()
	if len(s.active[p.slot]) > 0 || len(s.ready[p.slot]) > 0 {
		s.epoch++
	}
	delete(s.active, p.slot)
	delete(s.ready, p.slot)
	delete(s.contacts, p.slot)
	delete(s.changes, p.slot)
	delete(s.direct, p.slot)
	p.resetManuals()
	s.mu.Unlock()
	p.windows.release()
}
func (p *portableRun) extras(ctx context.Context) []string {
	ids := p.roleExtras(ctx)
	if slices.Contains(ids, "computer") && !p.windowServiceReady(ctx) {
		return slices.DeleteFunc(slices.Clone(ids), func(id string) bool { return id == "computer" })
	}
	return ids
}

func (p *portableRun) roleExtras(ctx context.Context) []string {
	if p == nil || ctx.Err() != nil {
		return nil
	}
	if identity, _ := ctx.Value(motherIdentityKey{}).(*motherIdentity); identity.active() {
		return nil
	}
	if p.program == "eyra" {
		return eyraOfficeTools()
	}
	c, e := p.manager.contactOf(p.record)
	if e != nil || c.ToolsMode == "none" {
		return nil
	}
	if p.program == "" {
		return personalExtras(c)
	}
	if p.program == "settings" && c.Program == "settings" && p.record.Spec.RequestID == "program/settings" && seraEnabled(CurrentReleaseStage()) {
		return []string{"settings", "toolbox", "computer"}
	}
	if p.program == "link" && p.record.Spec.RequestID == "program/link" {
		return linoOfficeGrants(c)
	}
	if p.scope == "" {
		return nil
	}
	if p.program == "workstation" {
		return []string{"members", "link", "toolbox", "computer"}
	}
	if p.program == "workspace" {
		return []string{"link", "canvas", "toolbox"}
	}
	if p.program == "executor" {
		return []string{"link", "canvas", "toolbox", "computer"}
	}
	return nil
}
func (p *portableRun) definitions(ctx context.Context, defs []ToolDefinition) ([]ToolDefinition, string) {
	if p == nil {
		return defs, ""
	}
	previous := p.granted
	p.granted = map[string]ToolDefinition{}
	extra := p.extras(ctx)
	for _, id := range extra {
		if id != "toolbox" && p.host.toolEnabled(id) {
			p.granted[id] = ToolDefinition{Name: id, Type: "function", Description: portableManual(id, p.program)}
		}
	}
	hasBox := slices.Contains(extra, "toolbox") && p.host.toolEnabled("toolbox")
	filtered := make([]ToolDefinition, 0, len(defs)+1)
	for _, d := range defs {
		id := portableID(d.Name)
		if codeRoleRejects(p.program, id) {
			continue
		}
		if !p.host.toolEnabled(id) || id == "toolbox" || portableService(id) {
			continue
		}
		if portableRegistered(id) {
			p.granted[id] = d
		}
		if hasBox && p.program == "" && portableRegistered(id) && id != "web_search" && id != "view_image" {
			continue
		}
		filtered = append(filtered, d)
	}
	if !hasBox {
		p.resetManuals()
		for _, id := range extra {
			delete(p.granted, id)
		}
		return filtered, ""
	}
	d := ToolDefinition{Type: "function", Name: "toolbox", Parameters: schemaObject(map[string]any{
		"action":    schemaEnum("list", "open", "call", "close"),
		"query":     schemaString(),
		"name":      map[string]any{"type": "string", "description": "目录中的工具名，list 可省略。"},
		"arguments": map[string]any{"type": "object", "additionalProperties": true, "description": "仅 call 必填，包含目标工具的完整输入。"},
	}, "action")}
	if p.program == "eyra" {
		d.Name = "use_toolbox"
	}
	d.Description = "list 可按 query 查工具。先 open(name) 读说明，再 call(name,arguments)，可连续使用。独立只读项可同轮调用。close 收起。computer 每次须 open。"
	p.granted["toolbox"] = d
	var lines []string
	for _, item := range portableCatalogue {
		current, ok := p.granted[item.ID]
		if !ok || item.ID == "toolbox" {
			p.closeManual(item.ID)
			continue
		}
		if _, issued := p.issued[item.ID]; issued && !reflect.DeepEqual(previous[item.ID], current) {
			p.closeManual(item.ID)
		}
		if p.program == "eyra" && !portableService(item.ID) {
			// Direct functions already carry their schema in this request.
			continue
		}
		label := item.Purpose
		if item.ID == "link" {
			if p.program == "link" {
				label = "协作态势、工位回收与要点"
			} else {
				label += p.projectInboxHint(ctx)
			}
		}
		lines = append(lines, item.ID+" "+label)
	}
	return append(filtered, d), d.Name + " 目录。" + strings.Join(lines, "，")
}
func (p *portableRun) publish(defs []ToolDefinition) {
	if p == nil {
		return
	}
	active := map[string]string{}
	direct := map[string]bool{}
	for _, d := range defs {
		name := portableID(d.Name)
		active[name] = p.who
		direct[name] = true
		if name == "toolbox" {
			for id := range p.granted {
				if p.isOpen(id) {
					active[id] = p.who
				}
			}
		}
	}
	s := &p.host.toolControl
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.load(p.host.config) == nil {
		if !direct["toolbox"] {
			p.resetManuals()
		}
		s.direct[p.slot] = direct
		s.publishedLocked(p, active)
	}
}

// Declaration alone is not evidence that the host admitted an operation.
func (p *portableRun) admitted(id string) {
	if p == nil {
		return
	}
	s := &p.host.toolControl
	s.mu.Lock()
	defer s.mu.Unlock()
	id = portableID(id)
	if s.active[p.slot][id] == "" || !s.enabledLocked(id) || s.ready[p.slot][id] {
		return
	}
	if s.ready[p.slot] == nil {
		s.ready[p.slot] = map[string]bool{}
	}
	s.ready[p.slot][id] = true
	s.epoch++
}

func (p *portableRun) received(call ToolCall, result ToolReceipt) {
	if p == nil {
		return
	}
	name := portableID(call.Function.Name)
	if !portableRegistered(name) {
		return
	}
	if name == "toolbox" {
		p.memberReceipt(call, result.Output)
	}
	status := portableOutcome(result.Output)
	s := &p.host.toolControl
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.load(p.host.config) != nil {
		return
	}
	receipt := portableStamp{Who: p.who, When: time.Now().UTC().Format(time.RFC3339Nano), State: status}
	s.last[name] = receipt
	if name == "toolbox" {
		a, _ := unpackPortable(call)
		if a.Action == "call" && a.Name != "toolbox" && portableRegistered(a.Name) {
			s.last[a.Name] = receipt
			p.resumeManualLocked(s, a.Name, call.ID, status)
		}
	}
	s.persistReceipts()
}

type portableInput struct {
	Action, Name, Query string
	Arguments           json.RawMessage
}

func unpackPortable(call ToolCall) (a portableInput, e error) {
	e = json.Unmarshal([]byte(call.Function.Arguments), &a)
	a.Name = portableID(a.Name)
	return
}

// Enforce the same boundary when an old turn still holds a cached grant.
func codeRoleRejects(program, name string) bool {
	if program != "executor" && program != "workspace" {
		return false
	}
	switch name {
	case "members", "agents", "image_gen", "video_gen":
		return true
	}
	return program == "workspace" && name == "computer"
}

func (p *portableRun) validate(ctx context.Context, name string) error {
	if codeRoleRejects(p.program, name) {
		return errors.New("Code 仅处理编程和项目任务")
	}
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if !p.host.toolEnabled("toolbox") || !p.host.toolEnabled(name) {
		return fmt.Errorf("工具库已关闭 %s，未执行", name)
	}
	if p.program != "eyra" {
		r, e := p.manager.Status(p.manager.owner, p.record.ID)
		if e != nil || r.Generation != p.record.Generation || !activeAgent(r.State) || r.State == "cancelling" || r.LinkCancelled {
			return errors.New("本次成员任务已停止")
		}
		if e = p.manager.checkConversationAuthority(p.record); e != nil {
			return e
		}
	}
	extras := p.extras(ctx)
	if !slices.Contains(extras, "toolbox") {
		return errors.New("成员工具箱已收起")
	}
	if _, ok := p.granted[name]; !ok {
		return fmt.Errorf("%s 未在本轮开放", name)
	}
	if !slices.Contains(extras, name) && !toolAllowed(ctx, name) {
		return fmt.Errorf("成员已无 %s 权限", name)
	}
	return nil
}
func portableService(id string) bool {
	switch id {
	case "members", "link", "canvas", "computer", "settings", "eyra_prompt", "programs", "journal":
		return true
	}
	return false
}

// Only unwrap to a declared operation. The outer call owns the transaction key,
// replay hash and provider message even for a terminal or an image observation.
func (p *portableRun) unwrap(ctx context.Context, call ToolCall) (ToolCall, error) {
	if p == nil || call.Function.Name != "toolbox" {
		return call, nil
	}
	a, e := unpackPortable(call)
	if e != nil || a.Action != "call" || portableService(a.Name) {
		return call, nil
	}
	if e = p.validate(ctx, a.Name); e != nil {
		return call, e
	}
	if !p.isOpen(a.Name) || a.Name == "toolbox" {
		return call, fmt.Errorf("先 open %s", a.Name)
	}
	var obj map[string]json.RawMessage
	if json.Unmarshal(a.Arguments, &obj) != nil || obj == nil {
		return call, errors.New("arguments 必须为对象")
	}
	inner := call
	inner.Function.Name = a.Name
	inner.Function.Arguments = string(a.Arguments)
	if e = permittedCall(ctx, inner); e != nil {
		return call, e
	}
	if e = admitOfficialToolCall(ctx, inner); e != nil {
		return call, e
	}
	canonical, e := canonicalTerminalCall(inner)
	if e != nil {
		return call, e
	}
	if !p.host.toolEnabled(canonical.Function.Name) {
		return call, fmt.Errorf("工具库已关闭 %s", canonical.Function.Name)
	}
	p.consumeManual(a.Name, call.ID)
	return inner, nil
}
func (p *portableRun) toolbox(ctx context.Context, call ToolCall) ToolboxResult {
	fail := func(e error) ToolboxResult {
		code := "toolbox_error"
		switch {
		case errors.Is(e, errCanvasOriginalMissing):
			code = "canvas_original_missing"
		case errors.Is(e, errCanvasOriginalChanged):
			code = "canvas_original_changed"
		}
		return ToolboxResult{State: "failed", Description: "工具箱", Error: &ShellError{Code: code, Message: e.Error()}}
	}
	deny := func(e error) ToolboxResult {
		r := fail(e)
		r.Error.Code = "toolbox_denied"
		return r
	}
	a, e := unpackPortable(call)
	if e != nil {
		return fail(e)
	}
	if e = p.validate(ctx, "toolbox"); e != nil {
		return deny(e)
	}
	r := ToolboxResult{State: "completed", OK: true, Description: "工具箱"}
	if a.Action == "list" {
		items := []portableEntry{}
		for _, item := range portableCatalogue {
			if _, granted := p.granted[item.ID]; !granted || !matchesTool(a.Query, item.ID, item.Group, item.Purpose) {
				continue
			}
			if item.ID != "toolbox" && p.validate(ctx, item.ID) == nil {
				if item.ID == "link" && p.program == "link" {
					item.Purpose = "协作态势、工位回收与要点"
				}
				items = append(items, item)
			}
		}
		r.Data = rawJSON(items)
		return r
	}
	if a.Action == "close" {
		p.closeManual(a.Name)
		return r
	}
	if a.Name == "toolbox" {
		return fail(errors.New("不可嵌套工具箱"))
	}
	if e = p.validate(ctx, a.Name); e != nil {
		p.closeManual(a.Name)
		return deny(e)
	}
	switch a.Action {
	case "open":
		d := p.granted[a.Name]
		d.Name = a.Name
		if a.Name == "computer" {
			d.Description = runtimePrompt("Matrix/工具说明/电脑操作.txt")
			if strings.TrimSpace(d.Description) == "" {
				return fail(errors.New("未找到 Windows 窗口操作说明，未开放工具"))
			}
		}
		r.Data = rawJSON(d)
		if !p.issue(a.Name) {
			return deny(errors.New("工具库权限已更新，请重新读取目录"))
		}
	case "call":
		if !p.isOpen(a.Name) {
			return deny(fmt.Errorf("请先 open %s", a.Name))
		}
		p.consumeManual(a.Name, call.ID)
		data, e := p.service(ctx, a.Name, a.Arguments)
		if e != nil {
			if (a.Name == "computer" || a.Name == "settings" || a.Name == "eyra_prompt" || a.Name == "programs") && data != nil {
				r := fail(e)
				r.Data = rawJSON(data)
				return failWithData(r, e.Error())
			}
			return fail(e)
		}
		if ticket, ok := data.(*canvasViewTicket); ok {
			r.canvasImage = ticket
			r.Data = rawJSON(ticket.facts)
		} else {
			r.Data = rawJSON(data)
		}
	default:
		return fail(errors.New("支持 list、open、close、call"))
	}
	return r
}

func portableChoices() []string { return append(firstRingWorkTools(), "toolbox", "link", "computer") }
func portableSelection(p *contactPatch, create bool) ([]string, error) {
	if p.ToolsMode == "" {
		if create && p.Tools == nil {
			p.ToolsMode = "all"
		} else {
			p.ToolsMode = "custom"
		}
	}
	var chosen, extra []string
	switch p.ToolsMode {
	case "all":
		chosen = portableChoices()
	case "custom":
		if p.Tools == nil {
			return nil, errors.New("请提供选中的工具")
		}
		chosen = *p.Tools
	case "none":
	default:
		return nil, errors.New("未知工具预设")
	}
	tools := []string{}
	for _, id := range chosen {
		id = portableID(id)
		if !slices.Contains(portableChoices(), id) {
			return nil, fmt.Errorf("联系人无法分配 %s", id)
		}
		if id == "toolbox" || id == "link" || id == "computer" {
			if !slices.Contains(extra, id) {
				extra = append(extra, id)
			}
		} else if !slices.Contains(tools, id) {
			tools = append(tools, id)
		}
	}
	if len(extra) != 0 && !slices.Contains(extra, "toolbox") {
		extra = append(extra, "toolbox")
	}
	if len(tools)+len(extra) == 0 {
		p.ToolsMode = "none"
	}
	p.Tools = &tools
	return extra, nil
}
func projectPortableContact(row map[string]any, c conversationContact, tools []string) {
	ids := slices.Clone(tools)
	mode := c.ToolsMode
	if c.Program == "" && c.Builtin == "" {
		if mode == "" {
			mode = "custom"
			if len(ids) == 0 {
				mode = "none"
			}
		}
		if mode == "none" {
			ids = []string{}
		} else {
			ids = append(ids, personalExtras(c)...)
		}
		row["role_tools"] = portableChoices()
		row["toolsMode"] = mode
	} else {
		switch c.Program {
		case "settings":
			if mode != "none" && seraEnabled(CurrentReleaseStage()) {
				ids = append(ids, "toolbox", "settings", "computer")
			}
		case "link":
			ids = []string{}
			if len(linoOfficeGrants(c)) > 0 {
				ids = append(ids, "toolbox", "link")
				for _, name := range linoDirect {
					if linoSelected(c, name) {
						ids = append(ids, name)
					}
				}
			}
		case "workstation":
			ids = append(ids, "toolbox", "members", "link", "computer")
		case "workspace":
			ids = append(ids, "toolbox", "link", "canvas", "project_map")
		case "executor":
			ids = append(ids, "toolbox", "link", "canvas", "project_map", "computer")
		}
		if c.Builtin == "eyra" {
			ids = append(append(primaryDesktopWorkTools(), "ask_user", "core_link"), eyraOfficeTools()...)
		}
	}
	row["tool_grants"] = ids
}
