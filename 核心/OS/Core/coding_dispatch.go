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
)

type codingDispatchKey struct{}

// Admission is checked under the same lock as the worker's transition to
// running. A late tool call cannot revive a stopped observer or join a busy job.
func (m *AgentManager) observerDispatchAllowedLocked(o conversationLinkOrigin, child AgentRecord) bool {
	j := m.jobs[o.From]
	return j != nil && o.Scope == o.From && o.Hops == 1 && j.record.Generation == o.Generation &&
		activeAgent(j.record.State) && j.record.State != "cancelling" && !j.record.LinkCancelled &&
		pairedProgram(j.record) == "workspace" && pairedProgram(child) == "executor"
}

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
		Action, Brief, Binding string
		Project                string `json:"project_id"`
		Request                string `json:"request_id"`
		Generation             int
		Timeout                int `json:"timeout_ms"`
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
	switch a.Action {
	case "dispatch":
		out["accepted"] = true
	case "task_cancel":
		if err = cm.CancelGeneration(cm.owner, id, a.Generation); err != nil {
			return nil, err
		}
		out["accepted"] = true
		r, err = cm.Status(cm.owner, id)
	case "task_result":
		if a.Timeout > 0 && activeAgent(r.State) {
			r, err = cm.Wait(ctx, cm.owner, id, min(a.Timeout, 30000))
		}
	}
	if err != nil {
		return nil, err
	}
	if r.Generation != a.Generation || caller.valid(ctx) != nil {
		return nil, fmt.Errorf("任务代次已变化，请重新核对")
	}
	out["state"] = r.State
	if a.Action == "task_result" && !activeAgent(r.State) {
		result, err := cm.conversationResult(id, a.Generation, r.Result)
		if err != nil {
			return nil, err
		}
		out["result"] = utf8Prefix(cm.redact(result), 3600)
		if r.Error != "" {
			out["error"] = utf8Prefix(cm.redact(r.Error), 360)
		}
	}
	return out, nil
}
