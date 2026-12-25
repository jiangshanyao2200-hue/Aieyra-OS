// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: center, program
// Regions: centerProgram; centerToolDefinitions; centerActivityPreview; executeCenterTool
// Rules: Strict capability isolation — only Nova (center) receives read-only/board/delegation tools, only Vex (center_lab) receives isolated sandbox tools; zero exposure to Eyra or ordinary contacts.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"

	programagent "github.com/aieyra/aieyra-os/agent/program"
	centertool "github.com/aieyra/aieyra-os/tool/base/official/center"
)

func centerProgram(id string) bool {
	return id == "center" || id == "center_lab"
}

func centerToolDefinitions(program string, granted []string) []ToolDefinition {
	specs := centertool.SpecsForProgram(program, granted)
	if len(specs) == 0 {
		return nil
	}
	defs := make([]ToolDefinition, 0, len(specs))
	for _, spec := range specs {
		defs = append(defs, ToolDefinition{
			Type:        "function",
			Name:        spec.Name,
			Description: spec.Description,
			Parameters:  spec.Parameters,
		})
	}
	return defs
}

func centerToolTitle(name, action string) string {
	switch name {
	case "center_doctor":
		return "运行态全维体检"
	case "center_observe_live":
		return "在线实例实时观测"
	case "center_map_query":
		if action == "source_preview" {
			return "只读源码片段核验"
		}
		if action == "impact" {
			return "上游影响面追踪"
		}
		if action == "trace" {
			return "下游调用链追踪"
		}
		return "工程拓扑与代码城检索"
	case "center_board_view":
		return "中枢二维地图定位"
	case "center_knowledge":
		return "活态知识库与基建检索"
	case "center_plan_verify":
		return "精准最小验证规划"
	case "center_link_report":
		if action == "relay" {
			return "向 Link 工位派发报障"
		}
		if action == "draft_issue" {
			return "生成结构化报障草案"
		}
		return "同步 Link 工位态势"
	case "center_delegate":
		if action == "cancel" {
			return "停止 Vex 沙箱验真"
		}
		if action == "result" {
			return "读取 Vex 缺陷证据包"
		}
		return "委派 Vex 沙箱验真"
	case "sandbox_lifecycle":
		if action == "stop" {
			return "关闭隔离沙箱"
		}
		if action == "status" {
			return "查看隔离沙箱状态"
		}
		return "启动隔离沙箱"
	case "sandbox_interact":
		return "隔离沙箱实窗交互"
	case "center_run_verify":
		return "静默执行最小验证"
	case "wire_gateway_audit":
		return "四协议抓包与缓存审计"
	case "center_diff_evidence":
		return "对比构建与回放证据"
	case "knowledge_propose":
		return "提交知识库修订草案"
	default:
		return "中枢诊断"
	}
}

func centerActivityPreview(v *AgentActivity, a map[string]json.RawMessage) {
	action := activityText(a, "action")
	if action == "" {
		action = activityText(a, "aspect")
	}
	if action == "" {
		action = activityText(a, "view")
	}
	if action == "" {
		action = activityText(a, "stage")
	}
	v.Action = action
	if v.Title == "" {
		v.Title = centerToolTitle(v.Tool, action)
	}
	for _, key := range []string{"node_id", "path", "query", "scene", "sandbox_id", "to_seat", "doc_path", "current_run"} {
		if val := activityText(a, key); val != "" && !slices.Contains(v.Targets, val) {
			v.Targets = append(v.Targets, val)
		}
	}
	for _, listKey := range []string{"node_ids", "targets", "target_nodes", "evidence_nodes"} {
		var items []string
		if json.Unmarshal(a[listKey], &items) == nil {
			for _, item := range items {
				item = strings.TrimSpace(item)
				if item != "" && len(v.Targets) < 6 && !slices.Contains(v.Targets, item) {
					v.Targets = append(v.Targets, item)
				}
			}
		}
	}
	compact := map[string]any{}
	for _, key := range []string{"action", "aspect", "view", "stage", "node_id", "path", "line", "query", "scene", "sandbox_id", "clone_sanitized_config", "to_seat", "goal", "doc_path"} {
		if raw, ok := a[key]; ok && len(raw) > 0 && string(raw) != "null" {
			compact[key] = raw
		}
	}
	if len(compact) > 0 {
		v.InputPreview = rawJSON(compact)
	}
}

func centerActionableFailure(title string, ae *centertool.ActionableError) ToolboxResult {
	data, _ := json.Marshal(ae)
	return ToolboxResult{
		OK:          false,
		State:       "failed",
		Description: title,
		Error:       &ShellError{Code: ae.Code, Message: ae.Error()},
		Data:        data,
	}
}

func executeCenterTool(ctx context.Context, call ToolCall) ToolboxResult {
	name := call.Function.Name
	title := centerToolTitle(name, "")
	if !centertool.IsCenterTool(name) {
		return centerActionableFailure(title, &centertool.ActionableError{
			ToolOK:     false,
			Code:       "UNKNOWN_CENTER_TOOL",
			Message:    "未知中枢工具：" + name,
			NextAction: "请仅使用本会话声明的中枢工具",
		})
	}
	bound, ok := ctx.Value(programAgentContextKey{}).(programAgentContext)
	if !ok || !centertool.AllowedForProgram(bound.program, name) {
		return centerActionableFailure(title, &centertool.ActionableError{
			ToolOK:     false,
			Code:       "CENTER_CAPABILITY_DENIED",
			Message:    fmt.Sprintf("当前会话角色无权调用中枢工具 %s（严格按 Nova/Vex 权限隔离，不向普通联系人或首页 Eyra 开放）", name),
			NextAction: "请在中枢专员会话（Nova 观诊 / Vex 沙箱验真）中执行对应操作",
		})
	}
	if !programagent.AllowsProgram(bound.program) || CurrentReleaseStage().ChatOnly {
		return centerActionableFailure(title, &centertool.ActionableError{
			ToolOK:     false,
			Code:       "EDITION_NOT_ENABLED",
			Message:    "当前发行版未装配研发中枢能力（hub-dev）",
			NextAction: "请在研发版中枢环境下调用该能力",
		})
	}
	if err := bound.valid(ctx); err != nil {
		return centerActionableFailure(title, &centertool.ActionableError{
			ToolOK:     false,
			Code:       "PROGRAM_SESSION_INACTIVE",
			Message:    err.Error(),
			NextAction: "请确认当前中枢会话仍在有效代次内",
		})
	}
	args, vErr := centertool.ValidateArguments(name, []byte(call.Function.Arguments))
	if vErr != nil {
		return centerActionableFailure(title, vErr)
	}
	if action, _ := args["action"].(string); action != "" {
		title = centerToolTitle(name, action)
	}

	// One-way DAG delegation from Nova (center) -> Vex (center_lab).
	if name == "center_delegate" {
		res, err := bound.partnerDelegate(ctx, args)
		if err != nil {
			return centerActionableFailure(title, &centertool.ActionableError{
				ToolOK:     false,
				Code:       "DELEGATE_FAILED",
				Message:    err.Error(),
				NextAction: "请核对 Vex (center_lab) 是否已配置可用模型、request_id 与 generation 是否一致后重试",
			})
		}
		data, _ := json.Marshal(res)
		return ToolboxResult{
			OK:          true,
			State:       "completed",
			Description: title,
			Data:        data,
		}
	}

	serviceChannel := "center"
	if centertool.IsVexTool(name) {
		serviceChannel = "center_lab"
	}
	payload, err := json.Marshal(map[string]any{
		"tool":    name,
		"program": bound.program,
		"args":    args,
	})
	if err != nil {
		return centerActionableFailure(title, &centertool.ActionableError{
			ToolOK:     false,
			Code:       "ENCODE_ERROR",
			Message:    "无法编码中枢工具参数",
			NextAction: "请简化入参后重试",
		})
	}
	raw, err := bound.serviceCall(ctx, serviceChannel, payload)
	if err != nil {
		return centerActionableFailure(title, &centertool.ActionableError{
			ToolOK:     false,
			Code:       "CENTER_BRIDGE_ERROR",
			Message:    err.Error(),
			NextAction: "请先确认 Aieyra OS 桌面宿主在线；如为沙箱任务请先检查 sandbox_id 或 Link 构建队列状态",
		})
	}
	return decodeCenterReceipt(title, raw)
}

func decodeCenterReceipt(title string, raw json.RawMessage) ToolboxResult {
	var envelope struct {
		OK         *bool           `json:"ok"`
		ToolOK     *bool           `json:"tool_ok"`
		Code       string          `json:"code"`
		Error      string          `json:"error"`
		NextAction string          `json:"next_action"`
		Data       json.RawMessage `json:"data"`
	}
	if json.Unmarshal(raw, &envelope) != nil || (envelope.OK == nil && envelope.ToolOK == nil) {
		return centerActionableFailure(title, &centertool.ActionableError{Code: "CENTER_INVALID_RECEIPT", Message: "中枢没有返回可核对的结果", NextAction: "请核对桌面端状态后重试"})
	}
	failed := (envelope.ToolOK != nil && !*envelope.ToolOK) || (envelope.OK != nil && !*envelope.OK)
	if failed {
		return centerActionableFailure(title, &centertool.ActionableError{
			ToolOK:     false,
			Code:       firstNonEmpty(envelope.Code, "CENTER_TOOL_ERROR"),
			Message:    firstNonEmpty(envelope.Error, "中枢工具未完成"),
			NextAction: envelope.NextAction,
		})
	}
	if len(envelope.Data) > 0 && string(envelope.Data) != "null" {
		return ToolboxResult{
			OK:          true,
			State:       "completed",
			Description: title,
			Data:        envelope.Data,
		}
	}
	return ToolboxResult{
		OK:          true,
		State:       "completed",
		Description: title,
		Data:        raw,
	}
}

func firstNonEmpty(values ...string) string {
	for _, v := range values {
		if strings.TrimSpace(v) != "" {
			return v
		}
	}
	return ""
}
