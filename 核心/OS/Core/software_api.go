// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: softwareAPICall
// Impact: python -B scripts/code-atlas.py show Core/software_api.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
)

// Only this facade selects a desktop operation versus the shared settings
// dispatcher. Existing settings aliases retain exactly the same implementation.
func softwareAPICall(ctx context.Context, raw json.RawMessage, callID string) (json.RawMessage, bool, json.RawMessage, error) {
	p, err := decodeStrictJSONObject(raw)
	if err != nil {
		return nil, true, nil, fmt.Errorf("software_api arguments 必须为对象")
	}
	action, hasAction, err := strictCanonicalString(p, "action")
	if err != nil || !hasAction || action == "" {
		return nil, true, nil, fmt.Errorf("software_api action 必须为非空字符串")
	}
	p["action"] = rawJSON(action)
	if runtime, ok := ctx.Value(packageRuntimeKey{}).(packageRuntimeContext); ok {
		data, err := runtime.program(ctx, rawJSON(p))
		return data, true, nil, err
	}
	if action == "settings" {
		if len(p) != 2 {
			return nil, true, nil, fmt.Errorf("settings 委托只接受 action 和 arguments")
		}
		nested, err := decodeStrictJSONObject(p["arguments"])
		if err != nil {
			return nil, true, nil, fmt.Errorf("settings arguments 必须为对象")
		}
		return nil, false, rawJSON(nested), nil
	}
	desktop := false
	switch action {
	case "package", "program", "describe", "modules", "module", "order", "receipt", "link_status", "link_open", "eyra_open", "eyra_close", "control":
		desktop = true
	}
	if !desktop {
		data, err := toolboxRouted(ctx, "software_api", raw)
		return data, data != nil || err != nil, raw, err
	}
	if bound, ok := ctx.Value(programAgentContextKey{}).(programAgentContext); ok {
		operation, hasOp, err := strictCanonicalString(p, "operation")
		if err != nil {
			return nil, true, nil, fmt.Errorf("software_api operation 无效")
		}
		if hasOp && operation != "" {
			// Normalize JSON-escaped operation strings so capability gates and desktop receivers see the same token.
			p["operation"] = rawJSON(operation)
		}
		if action == "program" && (operation == "invoke" || operation == "snapshot") {
			nestedArgs, err := decodeStrictJSONObject(p["arguments"])
			if err != nil {
				return nil, true, nil, err
			}
			targetID, hasID, err := strictCanonicalString(nestedArgs, "id")
			if err != nil {
				return nil, true, nil, err
			}
			targetOp, hasTargetOp, err := strictCanonicalString(nestedArgs, "operation")
			if err != nil {
				return nil, true, nil, err
			}
			if hasID {
				nestedArgs["id"] = rawJSON(targetID)
			}
			if hasTargetOp {
				nestedArgs["operation"] = rawJSON(targetOp)
			}
			p["arguments"] = rawJSON(nestedArgs)
			required := map[string]string{"aieyra.servers": "server", "aieyra.browser": "browser"}[targetID]
			if targetID == "aieyra.center" && targetOp == "project_knowledge" {
				required = "link"
			}
			if required != "" && !toolAllowed(ctx, required) {
				return nil, true, nil, fmt.Errorf("tool_not_assigned: %s", required)
			}
		}
		if action == "control" {
			p["action"] = rawJSON("link_open")
		}
		data, err := bound.serviceCall(ctx, "desktop", rawJSON(p))
		return data, true, nil, err
	}
	c, ok := ctx.Value(workspaceContextKey{}).(workspaceContext)
	if !ok || c.workspace == nil || c.role != WorkspaceMatrix || c.workspace.Mode() != HostOS || c.workspace.isTerminal() {
		return nil, true, nil, fmt.Errorf("software_api 模块操作仅属于 OS 主会话，专项 Agent 请交回 Eyra")
	}
	if err := ctx.Err(); err != nil {
		return nil, true, nil, err
	}
	if action == "control" {
		action = "link_open"
		p["action"] = rawJSON(action)
	}
	if action == "module" || action == "order" || action == "link_open" {
		if _, exists := p["request_id"]; !exists {
			identity, _ := ctx.Value(toolInvocationKey{}).(string)
			if identity == "" {
				identity = callID
			}
			if identity == "" {
				return nil, true, nil, fmt.Errorf("窗口变更需要 request_id 或持久工具调用编号")
			}
			hash := sha256.Sum256([]byte(identity))
			p["request_id"] = rawJSON("tool-" + hex.EncodeToString(hash[:16]))
		}
	}
	request := rawJSON(p)
	if c.workspace.service == nil {
		return nil, true, nil, fmt.Errorf("OS 桌面服务尚未就绪")
	}
	data, err := c.workspace.service.CallTool(ctx, "desktop", c.workspace.state.ID, request)
	if err != nil {
		result := map[string]any{"ok": false, "state": "unknown", "operation_session": c.workspace.state.ID, "code": "DESKTOP_TRANSPORT_UNCONFIRMED", "error": "桌面操作结果未确认；先查询原 request_id 与 operation_session 回执和 modules 状态，勿盲目重复窗口变更。"}
		if scope, exists := p["operation_session"]; exists {
			result["operation_session"] = scope
		}
		if id, exists := p["request_id"]; exists {
			result["request_id"] = id
		}
		return rawJSON(result), true, nil, err
	}
	return data, true, nil, nil
}
