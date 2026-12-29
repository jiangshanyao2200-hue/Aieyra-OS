// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: motherProgramCall; ownsProgramDelegation; programAssignmentBrief; programDelegationAction; programReceiptInput; programReceiptOutput; pendingProgramResult; archivedProgramResultReadLocked; programResultRead; programResultArguments; programResultTarget; pendingProgramWaits; awaitProgramDelivery; codingResultBrief; recordCodingLinkBrief
// Impact: python -B scripts/code-atlas.py show Core/program_delegation.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"time"

	programagent "github.com/aieyra/aieyra-os/agent/program"
)

func executorDispatchSource(ctx context.Context) bool {
	identity, _ := ctx.Value(motherIdentityKey{}).(*motherIdentity)
	return programagent.AllowsProgram("executor") && identity != nil && !identity.active() && identity.w != nil &&
		identity.w.Mode() == HostOS && !identity.w.isTerminal() && identity.w.split == nil && !identity.w.privateAgentScope
}

func browserDispatchReady(ctx context.Context) bool {
	identity, _ := ctx.Value(motherIdentityKey{}).(*motherIdentity)
	if !executorDispatchSource(ctx) || !programUsesTools(CurrentReleaseStage(), "browser") || identity.w.host == nil || !identity.w.host.service.browserReady() {
		return false
	}
	cm, err := identity.w.host.conversationManager()
	if err != nil || cm.installedProgramAvailable(ctx, "browser") != nil {
		return false
	}
	c, err := cm.readContact(programContactID("browser"))
	return err == nil && c.Program == "browser" && !c.Deleted && c.Defaults != nil && slices.Contains(c.Defaults.Tools, "browser")
}

func executorDispatchDefinition() ToolDefinition { return specialistDispatchDefinition(false) }

func specialistDispatchDefinition(browser bool, computer ...bool) ToolDefinition {
	programs := []string{"executor"}
	if len(computer) > 0 && computer[0] {
		programs = append(programs, "workstation")
	}
	if browser {
		programs = append(programs, "browser")
	}
	return dispatchSchema(programs)
}

// Eligible programs own a durable non-project session. Iris and Mira depend
// on a project binding, and only Nova may start Vex's independent checks.
func departmentReady(ctx context.Context, id string, settings *Settings) bool {
	switch id {
	case "operations", "link", "settings", "center":
	default:
		return false
	}
	stage := CurrentReleaseStage()
	if !stage.PortableToolbox || !executorDispatchSource(ctx) || !programagent.AllowsProgram(id) ||
		!(programUsesTools(stage, id) || id == "link" && linoOfficeEnabled(stage)) {
		return false
	}
	identity, _ := ctx.Value(motherIdentityKey{}).(*motherIdentity)
	if identity.w.host == nil {
		return false
	}
	cm, err := identity.w.host.conversationManager()
	if err != nil || cm.installedProgramAvailable(ctx, id) != nil {
		return false
	}
	c, err := cm.readContact(programContactID(id))
	if err != nil || c.Program != id || c.Deleted || c.Defaults == nil || c.ToolsMode == "none" {
		return false
	}
	if settings == nil {
		settings, err = Load(cm.config)
		if err != nil {
			return false
		}
	}
	_, err = selectedProgramModel(settings, c)
	return err == nil
}

func homeDispatchRoutes(ctx context.Context, settings *Settings) []string {
	routes := []string{"executor"}
	if veraDispatchReady(ctx) {
		routes = append(routes, "workstation")
	}
	if browserDispatchReady(ctx) {
		routes = append(routes, "browser")
	}
	for _, id := range []string{"settings", "center", "operations", "link"} {
		if departmentReady(ctx, id, settings) {
			routes = append(routes, id)
		}
	}
	return routes
}

// Always re-check before sending. Result/cancel still have the original
// owner and generation fences, even after the model or grants changed.
func dispatchAllowed(ctx context.Context, id, action string) bool {
	if !programDelegationAction("core_link", action) {
		return false
	}
	query := action != "program_send"
	switch id {
	case "executor":
		return true
	case "workstation":
		return query || veraDispatchReady(ctx)
	case "browser":
		return programUsesTools(CurrentReleaseStage(), id) && (query || browserDispatchReady(ctx))
	case "operations", "settings", "link", "center":
		return CurrentReleaseStage().PortableToolbox && (query || departmentReady(ctx, id, nil))
	}
	return false
}

func dispatchSchema(programs []string) ToolDefinition {
	properties := map[string]any{
		"action":     schemaEnum("program_send", "program_result", "program_cancel"),
		"program":    schemaEnum(programs...),
		"request_id": schemaString(),
		"message":    schemaString(),
		"reason":     schemaString(),
		"brief":      schemaString(),
		"generation": map[string]any{"type": "integer"},
		"timeout_ms": map[string]any{"type": "integer"},
	}
	return ToolDefinition{
		Type: "function", Name: "delegate_task",
		Description: "program_send 交给一位合适的专业成员。用稳定 request_id、reason 和 message 传目标、范围、约束与验收。program_result 传返回的 generation，可设 timeout_ms。program_cancel 需原 generation、request_id、reason。仅依据实际回执报告结果。",
		Parameters:  schemaObject(properties, "action", "program"),
	}
}

// Program delegation uses the mother's existing durable Core Link mailbox.
// The member is the program's own persistent session, never an invitation copy.
// The caller has already acquired the real mother's admission fence and audit.
func (w *Workspace) motherProgramCall(ctx context.Context, real AgentRecord, scope string, raw json.RawMessage) (any, error) {
	return w.motherProgramCallWithSession(ctx, real, scope, "", false, raw)
}

func (w *Workspace) motherProgramCallWithSession(ctx context.Context, real AgentRecord, scope, homeSession string, hasHomeSession bool, raw json.RawMessage) (any, error) {
	var p struct {
		Action, Program, Message, Reason, Brief string
		RequestID                               string `json:"request_id"`
		Generation                              *int   `json:"generation"`
		TimeoutMS                               int    `json:"timeout_ms"`
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	cm, err := w.host.conversationManager()
	if err != nil {
		return nil, err
	}
	action := "program"
	if p.Action == "program_send" {
		action = "program_open"
	} else if owner := programagent.Owner(p.Program); owner != p.Program {
		// Generation numbers are local to each session. An old child's result
		// or cancellation must never be applied to the parent's current run.
		return nil, fmt.Errorf("原程序代次归旧会话，请按原记录查询。新委派请用 %s 查询或停止", owner)
	}
	lookup := map[string]any{"action": action, "program": p.Program}
	if p.Program == "workstation" {
		// The assistant uses the same home binding the desktop observes. Never
		// silently fall back to a generic Vera with independent memory and grants.
		// Capture homeSession before releasing w.mu in motherConversationCall to
		// avoid acquiring w.mu while w.manager.linkOperation is already held.
		if !hasHomeSession {
			w.mu.Lock()
			homeSession = w.state.ID
			w.mu.Unlock()
		}
		lookup["home_session"] = homeSession
		ctx = context.WithValue(ctx, homeDispatchKey{}, w)
	}
	value, err := w.host.programAgentCall(ctx, cm, rawJSON(lookup))
	if err != nil {
		return nil, err
	}
	binding := value.(map[string]any)
	p.Program = programagent.Owner(p.Program)
	if p.Action == "program_send" && binding["configured"] != true {
		return nil, fmt.Errorf("程序 %s 尚未配置模型，请在联系人中设置", p.Program)
	}
	session, ok := binding["session"].(map[string]any)
	if !ok {
		return nil, fmt.Errorf("程序尚无会话")
	}
	target, err := cm.Status(cm.owner, session["id"].(string))
	if err != nil {
		return nil, err
	}
	if p.Action == "program_result" {
		if p.Generation == nil || target.Generation != *p.Generation {
			return nil, fmt.Errorf("程序代次已变化，请先读取程序状态")
		}
		if !ownsProgramDelegation(target, scope) {
			return nil, fmt.Errorf("只能读取本会话委派的相同程序代次")
		}
		if p.TimeoutMS > 0 && activeAgent(target.State) && target.State != "waiting_user" {
			if p.TimeoutMS >= 10000 {
				waitMS := max(p.TimeoutMS, 300000)
				target, err = cm.WaitUntil(ctx, cm.owner, target.ID, time.Duration(min(waitMS, 600000))*time.Millisecond)
			} else {
				target, err = cm.Wait(ctx, cm.owner, target.ID, p.TimeoutMS)
			}
			if err != nil {
				return nil, err
			}
			if target.Generation != *p.Generation {
				return nil, fmt.Errorf("程序代次已变化，请先读取程序状态")
			}
		}
		text, err := cm.conversationResult(target.ID, *p.Generation, target.Result)
		out := map[string]any{"id": target.ID, "program": p.Program, "generation": *p.Generation, "state": target.State, "result": cm.redact(text), "error": cm.redact(target.Error)}
		if activeAgent(target.State) {
			if progress := cm.workerProgressSummary(target.ID, *p.Generation); progress != nil {
				out["progress"] = progress
			}
		}
		return out, err
	}
	if p.Action == "program_cancel" {
		if p.Generation == nil || target.Generation != *p.Generation || !ownsProgramDelegation(target, scope) {
			return nil, fmt.Errorf("只能停止当前母体委派的相同程序代次")
		}
		err := cm.CancelGeneration(cm.owner, target.ID, *p.Generation)
		return map[string]any{"accepted": err == nil, "id": target.ID, "generation": *p.Generation}, err
	}
	if strings.TrimSpace(p.Message) == "" {
		return nil, fmt.Errorf("程序委派需要任务正文 message")
	}
	w.manager.linkRootService.Store(cm)
	conversationGroupsMu.Lock()
	defer conversationGroupsMu.Unlock()
	target, err = cm.Status(cm.owner, target.ID)
	if err != nil {
		return nil, err
	}
	mother, room, err := cm.bindWorkspaceLink(real, scope)
	if err != nil {
		return nil, err
	}
	if room.ProgramMembers == nil {
		room.ProgramMembers = map[string]string{}
	}
	if room.ProgramMembers[target.ID] != p.Program {
		room.ProgramMembers[target.ID] = p.Program
		if err = cm.writeGroup(room); err != nil {
			return nil, err
		}
	}
	text := "[Eyra 程序委派；原因：" + p.Reason + "]\n" + p.Message
	brief := programAssignmentBrief(p.Program, p.Brief, p.Message, text)
	generation := target.Generation
	if p.Generation != nil {
		generation = *p.Generation
	} else if prior, found, e := cm.groupFindRequest(room, linkMessageRequest(mother.ID, p.RequestID)); e != nil {
		return nil, e
	} else if found {
		generation = prior.TargetGeneration
	}
	return cm.linkPost(ctx, room, mother, target, generation, p.RequestID, text, brief, "message", 0)
}

func ownsProgramDelegation(target AgentRecord, scope string) bool {
	for request, origin := range target.TurnOrigins {
		if origin.Scope == scope && origin.From == scope && origin.Kind == "message" && target.TurnGenerations[request] == target.Generation {
			return true
		}
	}
	return false
}

func programAssignmentBrief(program, brief, message, envelope string) string {
	brief = briefText(brief, talkBriefLimit)
	if brief != "" && brief != briefText(message, talkBriefLimit) && brief != briefText(envelope, talkBriefLimit) {
		return brief
	}
	if program == "coding" {
		return "Cota，这项编程任务交给你。"
	}
	return "这项任务交给你。"
}

func programDelegationAction(tool, action string) bool {
	return (tool == "agents" || tool == "core_link") && (action == "program_send" || action == "program_result" || action == "program_cancel")
}

func programReceiptInput(action string, args map[string]json.RawMessage) json.RawMessage {
	program := activityText(args, "program")
	public := map[string]string{"action": action, "program": program}
	if action == "program_send" {
		message := activityText(args, "message")
		envelope := "[Eyra 程序委派；原因：" + activityText(args, "reason") + "]\n" + message
		public["brief"] = programAssignmentBrief(program, activityText(args, "brief"), message, envelope)
	}
	return rawJSON(public)
}

func programReceiptOutput(output string) json.RawMessage {
	if output == "" {
		return nil
	}
	var receipt struct {
		OK    bool   `json:"ok"`
		State string `json:"state"`
		Data  *struct {
			State      string `json:"state,omitempty"`
			Generation int    `json:"generation,omitempty"`
			Accepted   *bool  `json:"accepted,omitempty"`
			Queued     *bool  `json:"queued,omitempty"`
			Committed  *bool  `json:"committed,omitempty"`
			Progress   *struct {
				Worker      string         `json:"worker,omitempty"`
				State       string         `json:"state,omitempty"`
				Phase       string         `json:"phase,omitempty"`
				ToolCount   int            `json:"tool_count,omitempty"`
				Requests    int            `json:"requests,omitempty"`
				ElapsedS    int            `json:"elapsed_s,omitempty"`
				WaitHint    string         `json:"wait_hint,omitempty"`
				CurrentStep map[string]any `json:"current_step,omitempty"`
				LastStep    map[string]any `json:"last_step,omitempty"`
			} `json:"progress,omitempty"`
		} `json:"data,omitempty"`
	}
	if json.Unmarshal([]byte(output), &receipt) != nil {
		return nil
	}
	return rawJSON(receipt)
}

func pendingProgramResult(msg workspaceMessage) bool {
	return msg.To == WorkspaceMatrix && msg.Repair == nil && msg.CoreLink != nil && msg.CoreLink.Kind == "result"
}

func (w *Workspace) archivedProgramResultReadLocked(msg workspaceMessage) bool {
	if !pendingProgramResult(msg) {
		return false
	}
	archive, err := w.contextArchiveLocked()
	if err != nil {
		return false
	}
	restored, err := archive.read()
	if err != nil {
		return false
	}
	history := restored.Messages
	if turn := restored.RecoveredTool; turn != nil {
		history = history[:len(history)-len(turn.Messages)]
	}
	return programResultRead(history, msg)
}

// Match a result only against the successful tool transaction that returned
// that member's completed generation. Pending reads and repair events still
// need the mailbox.
func programResultRead(history []Message, msg workspaceMessage) bool {
	if !pendingProgramResult(msg) {
		return false
	}
	var calls []ToolCall
	for _, message := range history {
		switch message.Role {
		case RoleAssistant:
			calls = message.ToolCalls
		case RoleTool:
			for _, call := range calls {
				if call.ID != message.ToolCallID {
					continue
				}
				args := programResultArguments(call)
				if activityText(args, "action") != "program_result" {
					continue
				}
				var result struct {
					OK   bool
					Data struct {
						ID, State  string
						Generation int
					}
				}
				if json.Unmarshal([]byte(message.Content), &result) == nil && result.OK &&
					result.Data.State == "completed" && result.Data.ID == msg.From &&
					result.Data.Generation == msg.CoreLink.Generation {
					return true
				}
			}
		default:
			calls = nil
		}
	}
	return false
}

func programResultArguments(call ToolCall) map[string]json.RawMessage {
	args := activityArgs(call)
	switch call.Function.Name {
	case "agents", "core_link":
		return args
	case "toolbox":
		if activityText(args, "action") == "call" && activityText(args, "name") == "agents" {
			var nested map[string]json.RawMessage
			if json.Unmarshal(args["arguments"], &nested) == nil {
				return nested
			}
		}
	}
	return nil
}

type programResultTarget struct {
	ID         string `json:"id"`
	Generation int    `json:"generation"`
}

// Current-turn tool receipts prove an explicit wait and its identity, even
// if context compaction already hid the tool exchange from the model.
func pendingProgramWaits(history []Message) []programResultTarget {
	var calls []ToolCall
	var order []programResultTarget
	pending := map[programResultTarget]bool{}
	for _, message := range history {
		if message.Role == RoleAssistant {
			calls = message.ToolCalls
			continue
		}
		if message.Role != RoleTool {
			calls = nil
			continue
		}
		for _, call := range calls {
			if call.ID != message.ToolCallID {
				continue
			}
			args := programResultArguments(call)
			if activityText(args, "action") != "program_result" {
				break
			}
			var result struct {
				OK   bool
				Data struct {
					programResultTarget
					State string
				}
			}
			if json.Unmarshal([]byte(message.Content), &result) != nil || !result.OK || result.Data.ID == "" || result.Data.Generation < 1 {
				break
			}
			target := result.Data.programResultTarget
			if !activeAgent(result.Data.State) || result.Data.State == "waiting_user" {
				pending[target] = false
				break
			}
			var timeout int
			_ = json.Unmarshal(args["timeout_ms"], &timeout)
			if _, seen := pending[target]; !seen {
				order = append(order, target)
			}
			pending[target] = pending[target] || timeout > 0
			break
		}
	}
	waits := order[:0]
	for _, target := range order {
		if pending[target] {
			waits = append(waits, target)
		}
	}
	return waits
}

func (w *Workspace) awaitProgramDelivery(ctx context.Context, history []Message, observed map[programResultTarget]bool) (string, error) {
	targets := pendingProgramWaits(history)
	if len(targets) == 0 {
		return "", nil
	}
	manager := w.manager.linkRootService.Load()
	if manager == nil {
		return "", nil
	}
	w.mu.Lock()
	scope := w.coreLinkScopeLocked()
	w.mu.Unlock()
	var ready []programResultTarget
	for _, target := range targets {
		if observed[target] {
			continue
		}
		record, err := manager.Status(manager.owner, target.ID)
		for err == nil && record.Generation == target.Generation && ownsProgramDelegation(record, scope) &&
			activeAgent(record.State) && record.State != "waiting_user" {
			record, err = manager.Wait(ctx, manager.owner, target.ID, 25000)
		}
		if err != nil {
			return "", err
		}
		observed[target] = true
		ready = append(ready, target)
	}
	if len(ready) == 0 {
		return "", nil
	}
	return "刚才的回复是等待进度。请按本轮原委派及代次核对实际回报，再给出最终答复。程序实例：" + string(rawJSON(ready)), nil
}

func codingResultBrief(record AgentRecord) string {
	switch record.State {
	case "completed":
		return resultBrief(record)
	case "cancelled", "interrupted":
		return "这次编程任务已停止，进度已保留。"
	case "persistence_failed":
		return "结果保存遇到问题，已有回执可查。"
	case "timed_out":
		if record.Failure == nil || record.Failure.Code != modelFirstResponseTimeout && record.Failure.Code != modelStreamIdleTimeout {
			return "这次编程任务等待超时，进度已保留。"
		}
	}
	if record.Failure != nil {
		switch record.Failure.Code {
		case "provider_unavailable", "timeout", modelFirstResponseTimeout, modelStreamIdleTimeout, "rate_limit", "quota", "model_unavailable",
			"model_retired", "account_cooling", "access_denied", "unfinished_shell", "unfinished_execution",
			"task_request_limit", "task_token_limit":
			return record.Failure.Title + "，这次编程任务未完成。"
		case "empty_final":
			return "这次编程任务没有收到最终回复，已有进度可查。"
		case "invalid_tool_response", "tool_package_disabled":
			return "执行所需的工具遇到问题，这次编程任务未完成。"
		}
	}
	return "这次编程任务未完成，已有回执可查。"
}

// Keep the public line in the managed group's ordered history. The mailbox
// remains responsible for dispatch and durable Agent-to-Agent delivery.
func (m *AgentManager) recordCodingLinkBrief(room *conversationGroup, msg groupMessage, generation int) error {
	if generation < 1 || room.WorkspaceLink == nil && room.LinkScope != codingScopeID() {
		return nil
	}
	member, from, brief := "", "", msg.Brief
	if room.WorkspaceLink != nil {
		switch {
		case msg.Kind == "message" && msg.From == room.Host.Session && room.ProgramMembers[msg.To] == "coding":
			member, from = msg.To, "eyra"
			if brief == "" {
				brief = "Cota，这项编程任务交给你。"
			}
		case msg.Kind == "result" && msg.To == room.Host.Session && room.ProgramMembers[msg.From] == "coding":
			member, from = msg.From, groupHost
		default:
			return nil
		}
	} else if msg.Kind != "message" && msg.Kind != "result" || msg.SenderGeneration < 1 {
		return nil
	}
	g, err := m.readGroup(codingScopeID())
	if err != nil {
		return err
	}
	if g.ManagedProgram != "coding" || member != "" && g.Host.Session != member {
		return nil
	}
	if room.WorkspaceLink == nil {
		var to string
		for _, member := range append([]groupMember{g.Host}, g.Members...) {
			if member.Session == msg.From {
				from = member.Contact
			}
			if member.Session == msg.To {
				to = member.Contact
			}
		}
		if from == "" || to == "" || from == to {
			return nil
		}
		generation = msg.SenderGeneration
		private, _, _ := strings.Cut(msg.Text, "\n完整结果引用：instance=")
		if brief == "" || brief == briefText(private, talkBriefLimit) {
			if msg.Kind == "message" {
				brief = "请你协助处理这项工作。"
			} else {
				brief = "已回报这项工作的结果。"
			}
		}
	}
	request := "coding-brief:" + msg.Request
	if _, found, err := m.groupFindRequest(g, request); found || err != nil {
		return err
	}
	_, err = m.appendGroupMessage(g, groupMessage{From: from, Kind: "brief", Brief: m.redact(briefText(brief, talkBriefLimit)), Text: "", Request: request, SenderGeneration: generation})
	return err
}

type partnerDelegateReopenKey struct{}

type centerBudgetKey struct{}

const centerToolRoundLimit = 16

// An admitted generation owns one wall-clock deadline and one absolute
// cutoff in the worker's cumulative tool counter, including human resumes.
type centerTurnBudget struct {
	Generation int   `json:"generation"`
	DeadlineMS int64 `json:"deadline_ms"`
	ToolLimit  int   `json:"tool_limit"`
}

func (r *AgentRecord) activeCenterBudget() *centerTurnBudget {
	if r.CenterBudget == nil || r.CenterBudget.Generation != r.Generation || r.CompactionRun != "" {
		return nil
	}
	return r.CenterBudget
}

// Check the sender under the same lock as the worker's transition to running.
// Cancellation before admission must win even if opening the worker took time.
func (m *AgentManager) partnerDispatchAllowedLocked(o conversationLinkOrigin, child AgentRecord, coding bool) bool {
	j := m.jobs[o.From]
	if j == nil || o.Scope != o.From || o.Kind != "message" || o.Hops != 1 || j.record.Generation != o.Generation ||
		!activeAgent(j.record.State) || j.record.State == "cancelling" || j.record.LinkCancelled || j.finishing {
		return false
	}
	if coding {
		return pairedProgram(j.record) == "workspace" && pairedProgram(child) == "executor"
	}
	return j.record.Spec.RequestID == "program/center" && child.Spec.RequestID == "program/center_lab" &&
		isCenterPartnerRecord(j.record) && isCenterPartnerRecord(child)
}

// One-way acyclic partner delegation table (max depth = 1, zero recursion).
// Only Nova ("center") may delegate isolated-sandbox verification to Vex ("center_lab").
var partnerDelegationEdges = map[string][]string{
	"center": {"center_lab"},
}

func partnerDelegationAllowed(fromProgram, toProgram string) bool {
	return slices.Contains(partnerDelegationEdges[fromProgram], toProgram)
}

func (p programAgentContext) partnerDelegate(ctx context.Context, args map[string]any) (map[string]any, error) {
	if err := p.valid(ctx); err != nil {
		return nil, err
	}
	targetProgram := "center_lab"
	if explicit, _ := args["target"].(string); strings.TrimSpace(explicit) != "" {
		targetProgram = strings.TrimSpace(explicit)
	}
	if !partnerDelegationAllowed(p.program, targetProgram) {
		return nil, fmt.Errorf("禁止跨角色或反向委派：%s -> %s（仅允许 center -> center_lab 单向委派）", p.program, targetProgram)
	}
	// Defense-in-depth DAG max_depth=1 fence: a delegated child turn (Hops >= 1) must never re-delegate.
	for req, origin := range p.record.TurnOrigins {
		if origin.Hops >= 1 && (p.record.TurnGenerations[req] == 0 || p.record.TurnGenerations[req] == p.record.Generation) {
			return nil, fmt.Errorf("禁止嵌套委派（max_depth=1）：当前会话本身来自搭档委派")
		}
	}
	if p.manager == nil || p.manager.linkHome == nil {
		return nil, fmt.Errorf("中枢搭档委派需要在线桌面宿主")
	}
	action, _ := args["action"].(string)
	requestID, _ := args["request_id"].(string)
	reason, _ := args["reason"].(string)
	goal, _ := args["goal"].(string)
	cloneSanitized, _ := args["clone_sanitized_config"].(bool)
	budgetSec := 180
	if rawBudget, ok := args["budget_sec"].(float64); ok && rawBudget >= 30 && rawBudget <= 600 {
		budgetSec = int(rawBudget)
	}
	timeoutMS := 0
	if rawTimeout, ok := args["timeout_ms"].(float64); ok && rawTimeout > 0 {
		timeoutMS = min(int(rawTimeout), 600000)
	}
	var genPtr *int
	if rawGen, ok := args["generation"].(float64); ok && rawGen >= 1 {
		g := int(rawGen)
		genPtr = &g
	}
	openAction := "program"
	if action == "send" {
		openAction = "program_open"
	}
	cm := p.manager
	// Strip Nova's live programAgentContext & liveToolPermissionKey when opening Vex's own session
	// so Vex is created under programAgentCreateKey("center_lab") with its own sandbox tools.
	openCtx := context.WithValue(ctx, programAgentContextKey{}, nil)
	openCtx = context.WithValue(openCtx, liveToolPermissionKey{}, (func(string) bool)(nil))
	value, err := cm.linkHome.programAgentCall(openCtx, cm, rawJSON(map[string]any{"action": openAction, "program": targetProgram}))
	if err != nil {
		return nil, err
	}
	binding, _ := value.(map[string]any)
	if action == "send" && binding["configured"] != true {
		return nil, fmt.Errorf("副角色 Vex (%s) 尚未配置模型，请先在中枢或设置中为其选择模型", targetProgram)
	}
	session, ok := binding["session"].(map[string]any)
	if !ok {
		return nil, fmt.Errorf("副角色 Vex (%s) 尚无活动会话", targetProgram)
	}
	targetID, _ := session["id"].(string)
	target, err := cm.Status(cm.owner, targetID)
	if err != nil {
		return nil, err
	}
	ownerScope := p.record.ID
	scopedKey := "center-delegate:" + ownerScope + ":" + requestID
	ownsPartnerTurn := func(rec AgentRecord) bool {
		for req, origin := range rec.TurnOrigins {
			if (requestID == "" || req == scopedKey) && origin.Scope == ownerScope && origin.From == ownerScope &&
				origin.Kind == "message" && origin.Hops == 1 && rec.TurnGenerations[req] == rec.Generation {
				return true
			}
		}
		return false
	}
	switch action {
	case "result":
		if genPtr == nil || target.Generation != *genPtr {
			return nil, fmt.Errorf("Vex 代次已变化（当前 %d），请先核对状态", target.Generation)
		}
		if !ownsPartnerTurn(target) {
			return nil, fmt.Errorf("只能读取本 Nova 会话委派的 Vex 代次")
		}
		if timeoutMS > 0 && activeAgent(target.State) && target.State != "waiting_user" {
			// Preserve targetID across Wait errors: Wait returns a zero AgentRecord
			// on context cancellation, which previously blanked target.ID and broke
			// cascading cancellation of Vex.
			var waited AgentRecord
			if timeoutMS >= 10000 {
				waitMS := max(timeoutMS, 300000)
				waited, err = cm.WaitUntil(ctx, cm.owner, targetID, time.Duration(min(waitMS, 600000))*time.Millisecond)
			} else {
				waited, err = cm.Wait(ctx, cm.owner, targetID, timeoutMS)
			}
			if err != nil {
				if ctx.Err() != nil {
					_ = cm.CancelGeneration(cm.owner, targetID, *genPtr)
				}
				return nil, err
			}
			target = waited
			if target.Generation != *genPtr {
				return nil, fmt.Errorf("Vex 代次在等待期间已切换")
			}
		}
		text, err := cm.conversationResult(target.ID, *genPtr, target.Result)
		if err != nil {
			return nil, err
		}
		return map[string]any{
			"schema":     "aieyra.center.delegate-result/1",
			"tool_ok":    true,
			"id":         target.ID,
			"program":    targetProgram,
			"generation": *genPtr,
			"state":      target.State,
			"result":     utf8Prefix(cm.redact(text), 3500),
			"error":      cm.redact(target.Error),
		}, nil
	case "cancel":
		if strings.TrimSpace(requestID) == "" {
			return nil, fmt.Errorf("停止 Vex 需要原委派的 request_id")
		}
		if genPtr == nil || target.Generation != *genPtr || !ownsPartnerTurn(target) {
			return nil, fmt.Errorf("只能停止本 Nova 会话委派的当前 Vex 代次")
		}
		if err := cm.CancelGeneration(cm.owner, target.ID, *genPtr); err != nil {
			return nil, err
		}
		return map[string]any{
			"schema":     "aieyra.center.delegate-result/1",
			"tool_ok":    true,
			"accepted":   true,
			"id":         target.ID,
			"program":    targetProgram,
			"generation": *genPtr,
		}, nil
	case "send":
		if strings.TrimSpace(goal) == "" || strings.TrimSpace(requestID) == "" {
			return nil, fmt.Errorf("center_delegate(send) 需要 goal 与稳定 request_id")
		}
		var nodes []string
		if rawNodes, ok := args["target_nodes"].([]any); ok {
			for _, n := range rawNodes {
				if s, ok := n.(string); ok && strings.TrimSpace(s) != "" {
					nodes = append(nodes, strings.TrimSpace(s))
				}
			}
		}
		var body strings.Builder
		body.WriteString("[Nova 中枢委派验真 · DAG深度=1]\n")
		if reason != "" {
			body.WriteString("原因：")
			body.WriteString(reason)
			body.WriteString("\n")
		}
		body.WriteString("目标：")
		body.WriteString(goal)
		body.WriteString("\n")
		if len(nodes) > 0 {
			body.WriteString("关注节点：")
			body.WriteString(strings.Join(nodes, ", "))
			body.WriteString("\n")
		}
		fmt.Fprintf(&body, "预算上限：%d 秒 · 脱敏脏配置克隆：%v · 最多工具轮次：%d\n", budgetSec, cloneSanitized, centerToolRoundLimit)
		body.WriteString("请仅在隔离沙箱验真，完成后返回不超过 3 KB 的标准化缺陷证据包（是否复现、节点与源码行号、协议或截图证据、建议负责工位）。")
		text := body.String()
		sendCtx := context.WithValue(ctx, conversationLinkOriginKey{}, conversationLinkOrigin{
			Scope:      ownerScope,
			From:       p.record.ID,
			Generation: p.record.Generation,
			Kind:       "message",
			Hops:       1,
		})
		sendCtx = context.WithValue(sendCtx, partnerDelegateReopenKey{}, true)
		sendCtx = context.WithValue(sendCtx, centerBudgetKey{}, budgetSec)
		rec, err := cm.sendGenerationScoped(sendCtx, cm.owner, target.ID, scopedKey, text, taskMessageHash(text), target.Generation, nil)
		if err != nil {
			return nil, err
		}
		gen := rec.TurnGenerations[scopedKey]
		// A replay returns the current record, which can already be running
		// the next task. Report the state of the originally admitted turn.
		state := rec.State
		if gen < 1 {
			return nil, fmt.Errorf("Vex 原委派缺少代次记录，请核对历史回执")
		}
		if gen != rec.Generation {
			i := slices.IndexFunc(rec.History, func(v AgentOutcome) bool { return v.Generation == gen })
			if i < 0 {
				return nil, fmt.Errorf("Vex 第 %d 代状态不可用，请核对历史回执", gen)
			}
			state = rec.History[i].State
		}
		return map[string]any{
			"schema":                 "aieyra.center.delegate-result/1",
			"tool_ok":                true,
			"accepted":               true,
			"id":                     rec.ID,
			"program":                targetProgram,
			"generation":             gen,
			"state":                  state,
			"max_depth":              1,
			"max_tool_rounds":        centerToolRoundLimit,
			"budget_sec":             budgetSec,
			"clone_sanitized_config": cloneSanitized,
			"request_id":             requestID,
		}, nil
	default:
		return nil, fmt.Errorf("未知委派动作：%s", action)
	}
}
