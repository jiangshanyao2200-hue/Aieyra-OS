// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: toolPermissionsKey; liveToolPermissionKey; toolDefinitionRoleKey; projectOnDemand; WithToolPermissions; toolAllowed; permittedCall; CodingToolDefinitions; FilterToolDefinitions
// Impact: python -B scripts/code-atlas.py show Core/tool_permissions.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"

	programagent "github.com/aieyra/aieyra-os/agent/program"
	patchtool "github.com/aieyra/aieyra-os/tool/base/official/apply_patch"
	centertool "github.com/aieyra/aieyra-os/tool/base/official/center"
	fstools "github.com/aieyra/aieyra-os/tool/base/official/fs"
	toolcontract "github.com/aieyra/aieyra-os/tool/contract"
)

// Permissions constrain dispatch, including calls nested inside exec. They are
// not an OS sandbox: granting a shell grants the user's normal OS capabilities.
type toolPermissionsKey struct{}
type liveToolPermissionKey struct{}
type toolDefinitionRoleKey struct{}

func projectOnDemand(ctx context.Context) bool {
	role, _ := ctx.Value(toolDefinitionRoleKey{}).(string)
	if role == "" {
		if c, ok := ctx.Value(workspaceContextKey{}).(workspaceContext); ok && !c.workspace.privateAgentScope {
			role = c.role
		}
	}
	return (role == WorkspaceMatrix || role == WorkspaceExecution || role == "eyra" || role == "cota") && toolboxAvailable(ctx)
}

func WithToolPermissions(ctx context.Context, names []string) context.Context {
	allowed := map[string]bool{}
	for _, name := range names {
		allowed[name] = true
	}
	return context.WithValue(ctx, toolPermissionsKey{}, allowed)
}

func toolAllowed(ctx context.Context, name string) bool {
	if name == "operations_canvas" {
		allowed, _ := ctx.Value(toolPermissionsKey{}).(map[string]bool)
		if !allowed[name] || !programUsesTools(CurrentReleaseStage(), "operations") {
			return false
		}
		if p, live := ctx.Value(programAgentContextKey{}).(programAgentContext); live {
			check, _ := ctx.Value(liveToolPermissionKey{}).(func(string) bool)
			return p.program == "operations" && check != nil && check(name)
		}
		return ctx.Value(programAgentCreateKey{}) == "operations"
	}
	if p := portable(ctx); p != nil && p.program == "link" && name != "toolbox" {
		_, granted := p.granted[name]
		return granted && p.linoAllowed(ctx, name)
	}
	if name == "link_query" || name == "verify" {
		return false
	}
	if p := portable(ctx); p != nil && !p.host.toolEnabled(name) {
		return false
	}
	if name == "project_map" {
		_, _, ok := activeNavigation(ctx)
		return ok
	}
	if name == "work_computer" {
		// The primary host first admits a fixed role, then binds the live identity.
		if trusted, _ := ctx.Value(workspaceTrustedKey{}).(bool); trusted && !CurrentReleaseStage().ChatOnly {
			return true
		}
		allowed, _ := ctx.Value(toolPermissionsKey{}).(map[string]bool)
		if !allowed[name] || CurrentReleaseStage().ChatOnly {
			return false
		}
		if p, ok := ctx.Value(programAgentContextKey{}).(programAgentContext); ok {
			check, _ := ctx.Value(liveToolPermissionKey{}).(func(string) bool)
			return computerProgram(p.program) && check != nil && check(name)
		}
		if id, ok := ctx.Value(programAgentCreateKey{}).(string); ok {
			return computerProgram(id)
		}
		if c, ok := ctx.Value(workspaceContextKey{}).(workspaceContext); ok && c.workspace != nil && c.role == WorkspaceMatrix && c.workspace.Mode() == HostOS && c.workspace.split == nil && !c.workspace.privateAgentScope && !c.workspace.isTerminal() {
			return true
		}
		return executorDispatchSource(ctx)
	}
	if CurrentReleaseStage().ShellOnly && name == "browser" {
		allowed, _ := ctx.Value(toolPermissionsKey{}).(map[string]bool)
		if !allowed[name] {
			return false
		}
		// Only program_open/session_create may bind the stored grant. A live
		// call additionally needs a current generation, bridge and selection.
		if _, active := ctx.Value(programAgentContextKey{}).(programAgentContext); !active {
			return ctx.Value(programAgentCreateKey{}) == "browser" && programUsesTools(CurrentReleaseStage(), "browser")
		}
		check, _ := ctx.Value(liveToolPermissionKey{}).(func(string) bool)
		_, ok := naviBinding(ctx)
		return ok && check != nil && check(name)
	}
	if centertool.IsCenterTool(name) {
		allowed, _ := ctx.Value(toolPermissionsKey{}).(map[string]bool)
		if !allowed[name] || CurrentReleaseStage().ChatOnly {
			return false
		}
		if p, ok := ctx.Value(programAgentContextKey{}).(programAgentContext); ok {
			if !centertool.AllowedForProgram(p.program, name) || !programagent.AllowsProgram(p.program) {
				return false
			}
			if check, ok := ctx.Value(liveToolPermissionKey{}).(func(string) bool); ok && check != nil && !check(name) {
				return false
			}
			return true
		}
		if id, ok := ctx.Value(programAgentCreateKey{}).(string); ok {
			return centertool.AllowedForProgram(id, name) && programagent.AllowsProgram(id)
		}
		return false
	}
	if CurrentReleaseStage().ShellOnly && !IsFirstRingCoreTool(name) &&
		(name != "core_link" || !executorDispatchSource(ctx)) {
		return false
	}
	if name == "core_link" {
		if identity, _ := ctx.Value(motherIdentityKey{}).(*motherIdentity); identity.active() && !identity.allowed(name) {
			return false
		}
		bound, ok := ctx.Value(conversationLinkCallerKey{}).(conversationLinkCaller)
		return ok && bound.ID != "" && bound.Generation > 0
	}
	if check, ok := ctx.Value(liveToolPermissionKey{}).(func(string) bool); ok && check != nil && !check(name) {
		return false
	}
	if !stageToolAllowed(name) {
		return false
	}
	allowed, restricted := ctx.Value(toolPermissionsKey{}).(map[string]bool)
	// Query/cancel an owned cell is part of the granted package lifecycle.
	// This does not expose arbitrary exec code to the recipient.
	if name == "wait" && stageToolAllowed("tool_factory") {
		if c, ok := ctx.Value(workspaceContextKey{}).(workspaceContext); ok && (c.role == WorkspaceMatrix || c.role == WorkspaceExecution) && allowed["tool_factory"] && packageWaitAvailable(ctx) {
			return true
		}
		for capability, on := range allowed {
			if on && toolcontract.VersionedID(capability) {
				return true
			}
		}
	}
	if c, ok := ctx.Value(workspaceContextKey{}).(workspaceContext); ok && (c.role == WorkspaceMatrix || c.role == WorkspaceExecution) && allowed["tool_factory"] && (strings.HasPrefix(name, "custom:") || toolcontract.ValidPackageID(name)) {
		return true
	}
	return !restricted || allowed[name]
}

func permittedCall(ctx context.Context, call ToolCall) error {
	if p := portable(ctx); p != nil {
		name := portableID(call.Function.Name)
		if !p.host.toolEnabled(name) {
			return fmt.Errorf("工具库已关闭 %s，未执行", name)
		}
		// A terminal action and its dedicated entry share a host switch.
		if name == "terminal" {
			inner := call
			inner.Function.Name = name
			target, err := canonicalTerminalCall(inner)
			if err != nil {
				return err
			}
			if !p.host.toolEnabled(target.Function.Name) {
				return fmt.Errorf("工具库已关闭 %s，未执行", target.Function.Name)
			}
		}
		if name == "toolbox" && !slices.Contains(p.extras(ctx), "toolbox") {
			return fmt.Errorf("当前角色没有工具箱权限")
		}
	}
	if call.Function.Name == "toolbox" {
		return nil
	} // The executor returns a disabled receipt for stale calls; it cannot run a hidden capability.
	if !toolAllowed(ctx, call.Function.Name) {
		return fmt.Errorf("tool_not_assigned: %s", call.Function.Name)
	}
	if call.Function.Name == "core_link" && CurrentReleaseStage().ShellOnly {
		obj, err := decodeStrictJSONObject(json.RawMessage(call.Function.Arguments))
		if err != nil {
			return fmt.Errorf("此阶段只允许 Eyra 派发、查询或停止已启用的专业角色任务")
		}
		action, _, actErr := strictCanonicalString(obj, "action")
		program, _, progErr := strictCanonicalString(obj, "program")
		if actErr != nil || progErr != nil || !dispatchAllowed(ctx, program, action) {
			return fmt.Errorf("此阶段只允许 Eyra 派发、查询或停止已启用的专业角色任务")
		}
	}
	return nil
}

func CodingToolDefinitions(s *Settings) []ToolDefinition {
	t := append([]ToolDefinition{PlanToolDefinition(), patchtool.PatchToolDefinition()}, fstools.Definitions()...)
	t = append(t, ShellToolDefinitions()...)
	t = append(t, OrchestrationToolDefinitions()...)
	t = append(t, AgentToolDefinition())
	if CurrentReleaseStage().Toolbox {
		t = append(t, ToolboxDefinition())
	}
	// Image input, an enabled auxiliary vision model or local OCR is resolved
	// at invocation. Keep the assigned schema stable when model choice changes.
	t = append(t, ImageToolDefinition())
	if SupportsWebSearch(s) {
		t = append(t, webSearchDefinitionFor(s))
	}
	return t
}

func FilterToolDefinitions(ctx context.Context, definitions []ToolDefinition) []ToolDefinition {
	if _, ok := ctx.Value(workspaceContextKey{}).(workspaceContext); ok {
		definitions = append(append([]ToolDefinition(nil), definitions...), WorkspaceToolDefinitions()...)
	}
	var result []ToolDefinition
	seen := map[string]bool{}
	ctx = withOfficialToolAdmission(ctx)
	for _, d := range definitions {
		if d.Name == "project" && projectOnDemand(ctx) || d.Name == "models" && toolAllowed(ctx, "agents") {
			continue
		}
		if d.Name == "link" && (!toolboxDiscoveryHost(ctx, "os_desktop") || toolboxAvailable(ctx)) {
			continue
		}
		if !officialToolVisible(ctx, d.Name) {
			continue
		}
		if (d.Name == "image_gen" || d.Name == "video_gen") && toolboxAvailable(ctx) {
			continue // Images belong to the on-demand Toolbox; no duplicate schema.
		}
		if toolAllowed(ctx, "terminal") && (d.Name == "exec_command" || d.Name == "write_stdin" || d.Name == "read_shell_output") {
			continue
		}
		// toolbox 与它的目录同源：没有任何可选能力获授权时不出现，避免"目录里有、实际不能用"。
		if d.Name == "toolbox" && toolboxAvailable(ctx) || d.Name != "toolbox" && toolAllowed(ctx, d.Name) {
			if c, ok := ctx.Value(workspaceContextKey{}).(workspaceContext); ok {
				d = c.workspace.toolDefinition(d)
				if d.Name == "memory" {
					if _, allowed := centerRecallSession(ctx, c); allowed {
						d = centerRecallDefinition(d)
					}
				}
			}
			if d.Name == "toolbox" {
				d = toolboxContextDefinition(ctx, d)
			}
			if !seen[d.Name] {
				result = append(result, d)
				seen[d.Name] = true
			}
		}
	}
	return result
}
