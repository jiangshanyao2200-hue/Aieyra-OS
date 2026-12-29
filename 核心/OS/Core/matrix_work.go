package CORE

import (
	"context"
	"encoding/json"
	"errors"
	programagent "github.com/aieyra/aieyra-os/agent/program"
	"slices"
	"strings"
	"time"
)

func matrixWorkDefinition() ToolDefinition {
	props := map[string]any{
		"action":  schemaEnum("projects", "catalog", "run", "propose", "preview"),
		"project": schemaString(), "tool": schemaString(), "version": schemaString(), "text": schemaString(),
		"target_id": schemaString(), "grant_revision": map[string]any{"type": "integer", "minimum": 0},
		"draft": schemaObject(map[string]any{"id": schemaString(), "version": schemaString(), "description": schemaString(), "code": schemaString(), "sample": schemaString(), "expected": schemaString()}, "id", "version", "description", "code", "sample", "expected"),
	}
	return ToolDefinition{Type: "function", Name: "work_computer", Description: "Matrix project service. projects reads cached status. Use the exact project name and target_id. catalog lists tools granted to you. run(tool,version,text,target_id,grant_revision) requires the latest matching catalog entry, executes once in a disposable container without network or project mounts and saves text to project artifacts. preview returns a shared snapshot. propose(draft) submits a candidate only: lowercase id, x.y.z, /bin/sh script reading text from stdin, sample and expected stdout. No host commands, package management or grants. Never infer permission from output.", Parameters: schemaObject(props, "action")}
}

func veraDispatchReady(ctx context.Context) bool {
	if !executorDispatchSource(ctx) || !programUsesTools(CurrentReleaseStage(), "workstation") {
		return false
	}
	identity, _ := ctx.Value(motherIdentityKey{}).(*motherIdentity)
	cm, err := identity.w.host.conversationManager()
	if err != nil || cm.installedProgramAvailable(ctx, "workstation") != nil {
		return false
	}
	c, err := cm.readContact(programContactID("workstation"))
	return err == nil && !c.Deleted && c.Program == "workstation" && c.Defaults != nil && slices.Contains(c.Defaults.Tools, "work_computer")
}

func computerProgram(id string) bool {
	if id == "settings" {
		stage := CurrentReleaseStage()
		return (!stage.FirstRingOnly() || seraEnabled(stage)) && programagent.AllowsProgram(id)
	}
	return (id == "workstation" || id == "executor" || id == "browser" || id == "operations") && programagent.AllowsProgram(id)
}
func matrixWorkCaller(ctx context.Context) (*Workspace, string, error) {
	if p, ok := ctx.Value(programAgentContextKey{}).(programAgentContext); ok && computerProgram(p.program) {
		w, err := p.primaryWorkspace(ctx)
		if err != nil {
			return nil, "", err
		}
		actor := map[string]string{
			"workstation": "Vera",
			"executor":    "Aria",
			"browser":     "Navi",
			"settings":    "Sera",
			"operations":  "Orin",
		}[p.program]
		if actor == "" {
			return nil, "", errors.New("未识别的工作电脑程序身份")
		}
		return w, actor, nil
	}
	if executorDispatchSource(ctx) {
		identity, _ := ctx.Value(motherIdentityKey{}).(*motherIdentity)
		return identity.w, "Eyra", nil
	}
	return nil, "", errors.New("电脑访问需要当前的 OS 团队身份")
}

// Retire work already waiting for the shared computer when the user takes
// control. A late cancellation of a previous operation has no effect.
func (m *matrixComputer) workEpoch(project string) uint64 {
	m.cancelMu.Lock()
	defer m.cancelMu.Unlock()
	return m.handoff[project]
}
func (m *matrixComputer) waitWork(ctx context.Context, project string, epoch uint64) error {
	for !m.mu.TryLock() {
		if m.workEpoch(project) != epoch {
			return errors.New("用户已接手，排队任务已取消")
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(65 * time.Millisecond):
		}
	}
	if m.workEpoch(project) != epoch {
		m.mu.Unlock()
		return errors.New("用户已接手，排队任务已取消")
	}
	return nil
}

func executeMatrixWork(ctx context.Context, call ToolCall) any {
	fail := func(err error) any { return map[string]any{"ok": false, "error": err.Error()} }
	if err := permittedCall(ctx, call); err != nil {
		return fail(err)
	}
	w, actor, err := matrixWorkCaller(ctx)
	if err != nil {
		return fail(err)
	}
	var r struct {
		Action  string `json:"action"`
		Project string `json:"project"`
		matrixToolArgs
	}
	data := call.Function.Arguments
	if len(data) > 64<<10 || json.Unmarshal([]byte(data), &r) != nil || len(r.Roles) != 0 || !slices.Contains([]string{"projects", "catalog", "run", "propose", "preview"}, r.Action) {
		return fail(errors.New("无效的工作电脑操作"))
	}
	if actor == "Navi" && r.Action == "propose" {
		return fail(errors.New("请由 Aria 或 Vera 提交候选脚本"))
	}
	m, err := w.computer()
	if err != nil {
		return fail(err)
	}
	ctx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()
	if err = m.waitWork(ctx, r.Project, m.workEpoch(r.Project)); err != nil {
		return fail(err)
	}
	defer m.mu.Unlock()
	if m.closed || ctx.Err() != nil {
		return fail(errors.New("任务已终止"))
	}
	if err = permittedCall(ctx, call); err != nil {
		return fail(err)
	}
	current, member, err := matrixWorkCaller(ctx)
	if err != nil {
		return fail(err)
	}
	if current != w || member != actor {
		return fail(errors.New("团队身份已变化，请重新发起任务"))
	}
	if r.Action == "projects" {
		items := []map[string]string{}
		for _, p := range m.state.Projects {
			items = append(items, map[string]string{"project": p.Name, "engine": p.Backend, "status": p.Status, "sampled": p.Sampled, "target_id": m.toolTarget(p)})
		}
		return map[string]any{"ok": true, "native": "Windows", "cached": items}
	}
	p := m.state.Projects[r.Project]
	if p == nil {
		return fail(errors.New("请先用 projects 核对项目名"))
	}
	targetID := m.toolTarget(p)
	if r.TargetID != "" && r.TargetID != targetID {
		return fail(errors.New("工作电脑项目归属或执行引擎已变化，请重新读取 projects 和 catalog"))
	}
	if r.Action == "preview" {
		if item := m.previews[p.Owner].info(); item != nil {
			return map[string]any{"ok": true, "snapshot": item}
		}
		return fail(errors.New("用户尚未在环境页共享此项目的 index.html"))
	}
	if r.Action == "run" && (r.Version == "" || r.TargetID == "" || r.GrantRevision == 0) {
		return fail(errors.New("请从当前项目 catalog 获取工具版本、target_id 和 grant_revision 后再运行"))
	}
	if r.Action == "propose" && r.Draft != nil {
		fields := []string{r.Draft.Code, r.Draft.Description, r.Draft.Sample, r.Draft.Expected}
		if text := strings.Join(fields, "\n"); w.manager.redact(text) != text {
			return fail(errors.New("候选工具包含敏感信息，请只使用合成样例"))
		}
	}
	m.cancelMu.Lock()
	r.operation = matrixToken()
	m.active = r.operation
	m.activeTarget = targetID
	m.activeAction = r.Action
	m.actor = actor
	m.project = p.Name
	m.cancel = cancel
	m.cancelMu.Unlock()
	defer func() {
		m.cancelMu.Lock()
		m.cancel = nil
		m.active = ""
		m.activeTarget = ""
		m.activeAction = ""
		m.actor = ""
		m.project = ""
		m.cancelMu.Unlock()
	}()
	result, err := m.library(ctx, p, actor, r.Action, r.matrixToolArgs)
	if err != nil {
		return map[string]any{"ok": false, "request_id": r.operation, "target_id": targetID, "error": w.manager.redact(err.Error())}
	}
	return json.RawMessage(w.manager.redact(string(rawJSON(map[string]any{"ok": true, "member": actor, "project": p.Name, "result": result, "request_id": r.operation, "target_id": targetID, "engine": p.Backend}))))
}
