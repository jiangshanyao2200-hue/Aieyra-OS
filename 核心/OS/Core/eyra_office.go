// AI-CHAIN: os.matrix-library -> core.rpc | Home capabilities share live grants, actor checks and durable receipts. | eyra | eyra.chat
package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"

	programagent "github.com/aieyra/aieyra-os/agent/program"
)

func eyraOfficeTools() []string {
	return []string{"link", "toolbox", "computer", "eyra_prompt", "members", "journal", "programs"}
}

func matchesTool(query string, fields ...string) bool {
	query = strings.TrimSpace(strings.ToLower(query))
	if query == "" {
		return true
	}
	for _, field := range fields {
		if strings.Contains(strings.ToLower(field), query) {
			return true
		}
	}
	return false
}

type matrixProgram struct {
	ID    string   `json:"id"`
	Name  string   `json:"name"`
	Duty  string   `json:"duty"`
	Tools []string `json:"tools"`
	Route string   `json:"route,omitempty"`
}

// This is an index, never an execution grant. Only the owning program resolves
// its project, session and current user restrictions at dispatch time.
func matrixPrograms(routes []string, query string) []matrixProgram {
	rows := []matrixProgram{}
	for _, d := range programagent.Catalog() {
		tools := d.Tools
		switch d.ID {
		case "iris":
			for _, def := range irisTools(true, 1) {
				tools = append(tools, def.Name)
			}
			tools = append(tools, "iris_view_image")
		case "workstation":
			tools = append(tools, "members", "link", "computer", "toolbox")
		case "executor", "workspace":
			tools = append(tools, "canvas", "project_map", "link", "toolbox")
		case "link":
			tools = append(tools, linoDirect...)
		}
		if !matchesTool(query, d.ID, d.Name, d.Duty, d.Description) && !matchesTool(query, tools...) {
			continue
		}
		slices.Sort(tools)
		row := matrixProgram{ID: d.ID, Name: d.Name, Duty: d.Duty, Tools: slices.Compact(tools)}
		if routes != nil {
			row.Route = "program"
			if slices.Contains(routes, d.ID) {
				row.Route = "delegate_task"
			}
		}
		rows = append(rows, row)
	}
	return rows
}

func (p *portableRun) matrixService(ctx context.Context, name string, raw json.RawMessage) (any, error) {
	if p.program != "eyra" || p.manager == nil || p.manager.workspace == nil || p.manager.workspace.host != p.host || !p.manager.primaryCoreLink(p.record) {
		return nil, errors.New("仅首页 Eyra 可调用")
	}
	w := p.manager.workspace
	_, _, err := w.coreLinkActor(p.record.ID, p.record.Generation)
	if err != nil {
		return nil, err
	}
	switch name {
	case "members":
		return p.eyraMembers(ctx, raw)
	case "journal":
		return w.eyraJournal(ctx, raw)
	case "programs":
		return p.eyraPrograms(ctx, raw)
	}
	return nil, errors.New("工具不可用")
}

func (p *portableRun) eyraPrograms(ctx context.Context, raw json.RawMessage) (any, error) {
	var a struct {
		Action, Query, Module string
		Request               string `json:"request_id"`
		Session               string `json:"operation_session"`
	}
	if err := json.Unmarshal(raw, &a); err != nil {
		return nil, err
	}
	args := map[string]any{"action": a.Action}
	switch a.Action {
	case "catalog":
		return matrixPrograms(p.routes, a.Query), nil
	case "modules":
	case "open", "receipt":
		if !portableRequest.MatchString(a.Request) {
			return nil, errors.New("需要固定 request_id")
		}
		args["request_id"] = a.Request
		if a.Action == "open" {
			if strings.TrimSpace(a.Module) == "" {
				return nil, errors.New("请从 modules 选择 module")
			}
			args["action"], args["operation"], args["module"] = "module", "open", a.Module
		} else if a.Session != "" {
			args["operation_session"] = a.Session
		}
	default:
		return nil, errors.New("仅支持 catalog、modules、open、receipt")
	}
	data, _, _, err := softwareAPICall(ctx, rawJSON(args), a.Request)
	if err != nil {
		return data, err
	}
	var response struct {
		OK    bool
		Error string
	}
	if json.Unmarshal(data, &response) != nil || !response.OK {
		if response.Error == "" {
			response.Error = "桌面未确认操作，请核对原回执"
		}
		return data, errors.New(response.Error)
	}
	return data, nil
}

type eyraContactIntentKey struct{}

func (p *portableRun) eyraMembers(ctx context.Context, raw json.RawMessage) (any, error) {
	var a struct {
		portableArgs
		Reason, Query string
		Model         string `json:"model_id"`
		Members       []string
		Host          string `json:"host_contact"`
	}
	if err := json.Unmarshal(raw, &a); err != nil {
		return nil, err
	}
	args := map[string]any{"action": a.Action}
	switch a.Action {
	case "contacts", "groups":
	case "contact_create", "group_create":
		if strings.TrimSpace(a.Name) == "" || !portableRequest.MatchString(a.Request) || len(a.Request) > 96 || strings.TrimSpace(a.Reason) == "" {
			return nil, errors.New("需要姓名或群名、原因和固定的 request_id")
		}
		args["request_id"] = "eyra/" + portableHash(p.scope, a.Action, a.Request)
		args["name"], args["reason"] = strings.TrimSpace(a.Name), a.Reason
		if a.Action == "group_create" {
			args["members"], args["host_contact"] = a.Members, a.Host
		} else {
			if a.ToolsMode == "" {
				a.ToolsMode = "none"
			}
			switch a.ToolsMode {
			case "none":
				if a.Tools != nil && len(*a.Tools) > 0 {
					return nil, errors.New("请用 custom 明确选择工具")
				}
				args["tools"] = []string{}
			case "custom":
				if a.Tools == nil || len(*a.Tools) == 0 {
					return nil, errors.New("请选择具体工具")
				}
				for _, name := range *a.Tools {
					id := portableID(name)
					if !slices.Contains(portableChoices(), id) || !p.host.toolEnabled(id) {
						return nil, fmt.Errorf("当前不可分配 %s", id)
					}
				}
				args["tools"] = *a.Tools
			default:
				return nil, errors.New("仅可创建纯聊天或指定工具的联系人")
			}
			args["toolsMode"], args["prompt_text"], args["model_id"] = a.ToolsMode, a.Prompt, a.Model
			if a.Description != "" {
				args["description"] = a.Description
			}
			ctx = context.WithValue(ctx, eyraContactIntentKey{}, portableHash(string(rawJSON(args))))
		}
	default:
		return nil, errors.New("仅支持 contacts、groups、contact_create、group_create")
	}
	result, err := p.manager.workspace.motherConversationCall(ctx, p.record.ID, rawJSON(args))
	if err != nil {
		return nil, err
	}
	// Never project templates, avatars or group messages into Eyra's memory.
	card := func(row map[string]any) map[string]any {
		info := map[string]any{}
		for _, k := range []string{"id", "name", "program", "builtin", "host_contact", "toolsMode", "tool_grants", "active"} {
			if v, ok := row[k]; ok && v != nil && v != "" {
				info[k] = v
			}
		}
		return info
	}
	switch v := result.(type) {
	case map[string]any:
		answer := card(v)
		answer["request_id"] = a.Request
		return answer, nil
	case []map[string]any:
		items := make([]map[string]any, 0, min(len(v), 48))
		for _, r := range v {
			if !matchesTool(a.Query, memString(r["name"]), memString(r["id"])) {
				continue
			}
			items = append(items, card(r))
			if len(items) == 48 {
				break
			}
		}
		return map[string]any{"items": items, "total": len(v)}, nil
	}
	return nil, errors.New("无法核对联系人服务回执")
}
