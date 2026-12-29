// AI-CHAIN: code.entry -> executor.entry | Mira delegates to a distinct, versioned project worker. | partners | partners.navigation
package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
)

type codingDispatchKey struct{}

type codingProjectInfo struct {
	ID         string `json:"project_id"`
	Name       string `json:"name"`
	Binding    string `json:"binding,omitempty"`
	State      string `json:"state,omitempty"`
	Generation int    `json:"generation,omitempty"`
	Request    string `json:"request_id,omitempty"`
	Current    bool   `json:"current,omitempty"`
}

// Only the owner of a dispatch gets its request key. The catalogue contains
// no absolute paths, prompts, conversation bodies, drafts or other projects' results.
func (p *portableRun) codingProjects(ctx context.Context, current string) ([]codingProjectInfo, error) {
	var index struct {
		Version  int
		Projects []struct{ ID, Name string }
	}
	b, err := os.ReadFile(filepath.Join(PrivatePaths(p.manager.config).Programs, "workspace", "projects.json"))
	if err != nil || json.Unmarshal(b, &index) != nil || index.Version != 1 {
		return nil, errors.New("项目列表暂不可用")
	}
	rows := []codingProjectInfo{}
	for _, project := range index.Projects {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if !canvasProjectID.MatchString(project.ID) {
			continue
		}
		g, ok := navigationLoad(navigationDir(p.manager.config, project.ID), project.ID)
		if !ok && project.ID != current {
			continue
		}
		row := codingProjectInfo{ID: project.ID, Name: utf8Prefix(project.Name, 96), Current: project.ID == current}
		if ok {
			row.Binding = navigationBinding(g)
			row.Name = utf8Prefix(filepath.Base(g.Root), 96)
		}
		rows = append(rows, row)
	}
	byProject := map[string]*codingProjectInfo{}
	for i := range rows {
		byProject[rows[i].ID] = &rows[i]
	}
	p.manager.mu.Lock()
	defer p.manager.mu.Unlock()
	for _, job := range p.manager.jobs {
		r := &job.record
		if pairedProgram(*r) != "executor" {
			continue
		}
		row := byProject[strings.TrimPrefix(r.Spec.RequestID, "program/executor/pair/")]
		if row == nil {
			continue
		}
		row.State, row.Generation = r.State, r.Generation
		prefix := "mira:" + p.record.ID + ":"
		for req, origin := range r.TurnOrigins {
			if r.TurnGenerations[req] == r.Generation && origin.From == p.record.ID && strings.HasPrefix(req, prefix) {
				row.Request = strings.TrimPrefix(req, prefix)
				break
			}
		}
	}
	return rows, nil
}

func (p *portableRun) codingDispatch(ctx context.Context, raw json.RawMessage) (any, error) {
	var a struct {
		Action, Brief, Binding, Say string
		Project                     string `json:"project_id"`
		Request                     string `json:"request_id"`
		Generation                  int
		Timeout                     int   `json:"timeout_ms"`
		Wait                        *bool `json:"wait"`
	}
	caller, ok := ctx.Value(programAgentContextKey{}).(programAgentContext)
	if !ok || caller.program != "workspace" || p.program != "workspace" || p.manager == nil || caller.manager != p.manager ||
		caller.record.ID != p.record.ID || caller.record.Generation != p.record.Generation || pairedProgram(p.record) != "workspace" ||
		caller.valid(ctx) != nil || p.manager.linkHome == nil || json.Unmarshal(raw, &a) != nil {
		return nil, errors.New("仅当前项目的 Mira 可以调度执行者")
	}
	current := strings.TrimPrefix(p.record.Spec.RequestID, "program/workspace/pair/")
	if !canvasProjectID.MatchString(current) || p.scope != "project/"+current {
		return nil, errors.New("观察者项目已改变")
	}
	cm := p.manager
	for k, o := range p.record.TurnOrigins {
		if p.record.TurnGenerations[k] == p.record.Generation && o.Hops > 0 {
			return nil, errors.New("不可转委派")
		}
	}
	if a.Action == "projects" {
		return p.codingProjects(ctx, current)
	}
	if a.Project == "" {
		a.Project = current
	}
	if !canvasProjectID.MatchString(a.Project) || !portableRequest.MatchString(a.Request) || len(a.Request) > 80 {
		return nil, errors.New("请核对项目和固定请求编号（最多 80 字符）")
	}
	checkGrant := func() bool {
		g, connected := navigationLoad(navigationDir(cm.config, a.Project), a.Project)
		if a.Project != current {
			return connected && a.Binding == navigationBinding(g)
		}
		original, was := ctx.Value(navigationKey{}).(navigationGrant)
		return was == connected && (!connected || original == g)
	}
	op := "program"
	switch a.Action {
	case "dispatch":
		if strings.TrimSpace(a.Brief) == "" || len(a.Brief) > 8192 {
			return nil, errors.New("需要明确、简短的任务与验收要求")
		}
		if !checkGrant() {
			return nil, errors.New("项目授权已改变，请用 projects 核对当前目录")
		}
		op = "program_open"
	case "task_result", "task_cancel":
		if a.Generation < 1 {
			return nil, errors.New("需要原代次")
		}
	default:
		return nil, errors.New("未知的执行者操作")
	}
	// The receiver is resolved by the host, never by an agent-supplied session ID.
	open := context.WithValue(ctx, programAgentContextKey{}, nil)
	open = context.WithValue(open, liveToolPermissionKey{}, (func(string) bool)(nil))
	v, err := cm.linkHome.programAgentCall(open, cm, rawJSON(map[string]any{"action": op, "program": "executor", "project_id": a.Project}))
	if err != nil {
		return nil, err
	}
	binding, _ := v.(map[string]any)
	session, _ := binding["session"].(map[string]any)
	id, _ := session["id"].(string)
	if id == "" || op == "program_open" && binding["configured"] != true {
		return nil, errors.New("该项目的 Aria 尚未就绪，请检查模型配置")
	}
	r, err := cm.Status(cm.owner, id)
	if err != nil || r.Spec.RequestID != "program/executor/pair/"+a.Project || pairedProgram(r) != "executor" {
		return nil, errors.New("执行者项目不匹配")
	}
	request := "mira:" + p.record.ID + ":" + a.Request
	out := map[string]any{"project_id": a.Project, "request_id": a.Request, "program": "executor"}
	if a.Action == "dispatch" {
		if !checkGrant() {
			return nil, errors.New("目录已改变，未派工")
		}
		origin := conversationLinkOrigin{Scope: p.record.ID, From: p.record.ID, Generation: p.record.Generation, Kind: "message", Hops: 1}
		source := context.WithValue(ctx, conversationLinkOriginKey{}, origin)
		source = context.WithValue(source, partnerDelegateReopenKey{}, true)
		source = context.WithValue(source, codingDispatchKey{}, true)
		text := "Mira 委派 · 仅处理当前项目，完成后返回改动、验证依据和未验项。\n" + a.Brief
		r, err = cm.sendGenerationScoped(source, cm.owner, id, request, text, taskMessageHash(text), r.Generation, nil)
		if err != nil {
			return nil, err
		}
		a.Generation = r.TurnGenerations[request]
	}
	o := r.TurnOrigins[request]
	if a.Generation < 1 || r.Generation != a.Generation || r.TurnGenerations[request] != a.Generation || o.Scope != p.record.ID || o.From != p.record.ID || o.Hops != 1 {
		return nil, errors.New("请核对此观察者派发的原任务和当前代次")
	}
	out["generation"] = a.Generation
	// A task can finish after its original folder has been detached or its
	// permission changed. Keep the text receipt compatible across projects.
	allowEvidence := a.Action == "task_result" && a.Project == current && toolAllowed(ctx, "project_map")
	switch a.Action {
	case "dispatch":
		out["accepted"] = true
		handoff := utf8Prefix(strings.Join(strings.Fields(a.Say), " "), 120)
		if handoff == "" {
			handoff = "Aria 开工了，这项任务交给你实现，我来同步观察和复核。"
		}
		out["handoff"] = handoff
	case "task_cancel":
		if err = cm.CancelGeneration(cm.owner, id, a.Generation); err != nil {
			return nil, err
		}
		out["accepted"] = true
		r, err = cm.Status(cm.owner, id)
	case "task_result":
		if activeAgent(r.State) && r.State != "waiting_user" {
			wantLongWait := (a.Wait != nil && *a.Wait) || a.Timeout >= 10000
			if wantLongWait {
				waitMS := max(a.Timeout, 300000)
				r, err = cm.WaitUntil(ctx, cm.owner, id, time.Duration(min(waitMS, 600000))*time.Millisecond)
			} else if a.Timeout > 0 {
				r, err = cm.Wait(ctx, cm.owner, id, a.Timeout)
			}
		}
	}
	if err != nil {
		return nil, err
	}
	if r.Generation != a.Generation || caller.valid(ctx) != nil {
		return nil, fmt.Errorf("任务代次已变化，请重新核对")
	}
	out["state"] = r.State
	if a.Action == "task_result" && activeAgent(r.State) {
		if progress := cm.workerProgressSummary(id, a.Generation); progress != nil {
			out["progress"] = progress
		}
	}
	if a.Action == "task_result" && !activeAgent(r.State) {
		result, err := cm.conversationResult(id, a.Generation, r.Result)
		if err != nil {
			return nil, err
		}
		out["result"] = utf8Prefix(cm.redact(result), 3600)
		if allowEvidence {
			p.codingResultEvidence(ctx, r, request, out)
		}
		if r.Error != "" {
			out["error"] = utf8Prefix(cm.redact(r.Error), 360)
		}
	}
	return out, nil
}

// workerProgressSummary builds a bounded, credential-free execution snapshot of
// a running delegated worker so callers (Mira/Nova/Eyra) can observe real step
// progress and slow-model wait times instead of blindly polling in tight loops.
func (m *AgentManager) workerProgressSummary(id string, generation int) map[string]any {
	if m == nil || id == "" {
		return nil
	}
	m.mu.Lock()
	job := m.jobs[id]
	if job == nil {
		m.mu.Unlock()
		return nil
	}
	rec := job.record
	runStart := job.runStarted.Load()
	actCache := job.activity
	proj := m.streamProjection
	m.mu.Unlock()

	if generation > 0 && rec.Generation != generation {
		return nil
	}
	var live WorkspaceLive
	if proj != nil {
		proj.mu.Lock()
		if v, ok := proj.live[id]; ok && v.Generation == rec.Generation {
			live = v
		}
		proj.mu.Unlock()
	}
	var activeStep, lastStep *AgentActivity
	toolCount := 0
	if actCache != nil {
		actCache.mu.Lock()
		for _, item := range actCache.items {
			if item.Generation != rec.Generation || item.Hidden || item.Tool == "" {
				continue
			}
			if item.Tool == "load_tool" || item.Tool == "unload_tool" || item.Tool == "toolbox" {
				continue
			}
			toolCount++
			if item.State == "running" || item.State == "queued" {
				if activeStep == nil || item.Sequence > activeStep.Sequence {
					cp := item
					activeStep = &cp
				}
			} else if lastStep == nil || item.Sequence > lastStep.Sequence {
				cp := item
				lastStep = &cp
			}
		}
		actCache.mu.Unlock()
	}

	now := time.Now()
	elapsedS := 0
	if runStart > 0 {
		elapsedS = max(0, int(now.Sub(time.UnixMilli(runStart)).Seconds()))
	} else if t, err := time.Parse(time.RFC3339, rec.SubmittedAt); err == nil {
		elapsedS = max(0, int(now.Sub(t).Seconds()))
	} else if t, err := time.Parse(time.RFC3339, rec.Updated); err == nil {
		elapsedS = max(0, int(now.Sub(t).Seconds()))
	}

	worker := strings.TrimSpace(rec.Spec.Title)
	if worker == "" {
		switch pairedProgram(rec) {
		case "executor":
			worker = "Aria"
		case "center_lab":
			worker = "Vex"
		case "workstation":
			worker = "Vera"
		default:
			worker = "执行者"
		}
	}

	phase := rec.State
	if activeStep != nil {
		phase = "tool"
	} else if live.Phase != "" {
		phase = live.Phase
	} else if live.Text != "" {
		phase = "body"
	} else if live.Thought != "" {
		phase = "thinking"
	}

	safeStep := func(item *AgentActivity) map[string]any {
		if item == nil {
			return nil
		}
		step := map[string]any{"tool": item.Tool, "state": item.State}
		if item.Action != "" {
			step["action"] = item.Action
		}
		if item.Tool != "settings" && item.Tool != "browser" && item.Tool != "operations_canvas" {
			if title := strings.Join(strings.Fields(item.Title), " "); title != "" {
				step["title"] = utf8Prefix(title, 72)
			}
		}
		return step
	}

	out := map[string]any{
		"worker":     utf8Prefix(worker, 48),
		"state":      rec.State,
		"phase":      phase,
		"tool_count": toolCount,
		"requests":   max(0, rec.Requests-rec.TurnRequestBase),
		"elapsed_s":  elapsedS,
	}
	formatZhDuration := func(sec int) string {
		if sec < 60 {
			return fmt.Sprintf("%d 秒", sec)
		}
		m, rem := sec/60, sec%60
		if rem == 0 {
			return fmt.Sprintf("%d 分钟", m)
		}
		return fmt.Sprintf("%d 分 %d 秒", m, rem)
	}
	if activeStep != nil {
		out["current_step"] = safeStep(activeStep)
		out["wait_hint"] = "执行者正在运行工具，系统将自动等待完成，无需高频轮询。"
	} else {
		if lastStep != nil {
			out["last_step"] = safeStep(lastStep)
		}
		if elapsedS >= 90 {
			out["wait_hint"] = fmt.Sprintf("执行者正在深度思考或生成长内容（已用时 %s），请耐心等待或使用 wait=true 单次等待完成。", formatZhDuration(elapsedS))
		} else if elapsedS >= 30 {
			out["wait_hint"] = fmt.Sprintf("执行者正在思考与生成（已用时 %s），系统可单次阻塞等待无需高频轮询。", formatZhDuration(elapsedS))
		}
	}
	return out
}
