// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: toolboxDiscoveryEntry; toolboxDirectEntry; toolboxContextEnabled; toolboxDiscoveryHost; toolboxBuiltinVisible; toolboxDiscovery; text; toolboxDiscoveryText; toolboxDiscoveryIndex; toolboxContextDefinition; toolboxOpenedDescription
// Impact: python -B scripts/code-atlas.py show Core/toolbox_discovery.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"fmt"
	"strings"

	toolboxowner "github.com/aieyra/aieyra-os/tool/toolbox"
)

// Discovery describes the actual invocation context. It never grants a tool,
// resolves private manual contents into a receipt, or preexecutes a query.
type toolboxDiscoveryEntry struct {
	Capability toolboxowner.Capability
	Queries    []toolboxowner.Query
	Recovery   bool
}

func toolboxDirectEntry(ctx context.Context, name string) bool {
	c, ok := ctx.Value(workspaceContextKey{}).(workspaceContext)
	return ok && c.role == WorkspaceMatrix && c.workspace != nil && !c.workspace.privateAgentScope && (name == "agents" || name == "community")
}

func toolboxContextEnabled(ctx context.Context) bool {
	if !CurrentReleaseStage().Toolbox {
		return false
	}
	c, ok := ctx.Value(workspaceContextKey{}).(workspaceContext)
	return !(ok && baseToolMode && c.workspace != nil && c.workspace.isTerminal())
}

func toolboxDiscoveryHost(ctx context.Context, host string) bool {
	if host == "" {
		return true
	}
	if bound, ok := ctx.Value(programAgentContextKey{}).(programAgentContext); ok {
		return host == "os_desktop" && bound.manager != nil && bound.manager.linkHome != nil && !bound.manager.linkHome.terminal
	}
	c, ok := ctx.Value(workspaceContextKey{}).(workspaceContext)
	if !ok || c.workspace == nil || c.workspace.Mode() != HostOS || c.workspace.isTerminal() {
		return false
	}
	return host == "os_desktop" || host == "os_matrix" && c.role == WorkspaceMatrix
}

func centerContactManager(ctx context.Context) bool {
	bound, ok := ctx.Value(programAgentContextKey{}).(programAgentContext)
	return ok && bound.program == "center"
}

func toolboxBuiltinVisible(ctx context.Context, entry toolboxowner.Capability) bool {
	if b, ok := ctx.Value(programAgentContextKey{}).(programAgentContext); ok {
		page := map[string]string{"agents": "contacts", "link": "link", "server": "servers", "browser": "browser"}[entry.Name]
		if entry.Name == "agents" && b.program != "center" || page != "" && b.manager != nil && b.manager.installedProgramAvailable(ctx, page) != nil {
			return false
		}
	}
	return toolboxContextEnabled(ctx) && toolAllowed(ctx, entry.Name) &&
		toolboxDiscoveryHost(ctx, entry.Host) && officialToolVisible(ctx, entry.Name)
}

func toolboxDiscovery(ctx context.Context) []toolboxDiscoveryEntry {
	if !toolboxContextEnabled(ctx) {
		return nil
	}
	ctx = withOfficialToolAdmission(ctx)
	var rows []toolboxDiscoveryEntry
	for _, capability := range toolboxowner.Catalog() {
		if !toolboxBuiltinVisible(ctx, capability) {
			continue
		}
		row := toolboxDiscoveryEntry{Capability: capability, Recovery: !officialToolEnabled(ctx, capability.Name)}
		for _, query := range toolboxowner.Queries(capability.Name) {
			if !toolboxDiscoveryHost(ctx, query.Host) {
				continue
			}
			// Disabled imagegen keeps only the original batch continuation
			// inputs. Admission remains enforced by the actual dispatcher.
			if row.Recovery && !officialToolContinuation(ToolCall{Function: FunctionCall{Name: capability.Name, Arguments: string(rawJSON(map[string]any{"action": query.Action}))}}) {
				continue
			}
			row.Queries = append(row.Queries, query)
		}
		rows = append(rows, row)
	}
	return rows
}

func (row toolboxDiscoveryEntry) text() string {
	return toolboxowner.Describe(row.Capability, row.Queries, row.Recovery)
}

// Compact and full catalogues share the same projection of authorized sections.
func toolboxPublicRows(ctx context.Context, format string) []string {
	var rows []string
	groups := map[string][]string{}
	queryInputs := map[string][]string{}
	for _, row := range toolboxDiscovery(ctx) {
		entry := row.Capability
		if toolboxDirectEntry(ctx, entry.Name) {
			continue
		}
		group, section := toolboxowner.PublicSection(entry.Name)
		if section != "" && (entry.Name != "agents" || centerContactManager(ctx)) {
			groups[group] = append(groups[group], section)
			if format == "full" && group != "system" && len(row.Queries) > 0 {
				queryInputs[group] = append(queryInputs[group], section+" "+string(rawJSON(row.Queries)))
			}
			continue
		}
		switch format {
		case "index":
			rows = append(rows, entry.Name)
		case "brief":
			rows = append(rows, toolboxowner.DescribeIndex(entry, nil, row.Recovery))
		default:
			rows = append(rows, row.text())
		}
	}
	for _, group := range []string{"browser", "center", "link", "system"} {
		if sections := groups[group]; len(sections) > 0 {
			if format == "index" {
				rows = append(rows, group)
			} else {
				line := group + ": choose section=" + strings.Join(sections, " or ") + " on open, call and close."
				if inputs := queryInputs[group]; len(inputs) > 0 {
					line += " Query inputs: " + strings.Join(inputs, ". ")
				}
				rows = append(rows, line)
			}
		}
	}
	return rows
}

func toolboxDiscoveryText(ctx context.Context) string {
	rows := toolboxPublicRows(ctx, "full")
	if len(rows) == 0 {
		return ""
	}
	return fmt.Sprintf("Toolbox discovery v%d. %s\n", toolboxowner.CatalogVersion, toolboxowner.DiscoveryInstructions) + strings.Join(rows, "\n")
}

func toolboxDiscoveryIndex(ctx context.Context) string {
	names := toolboxPublicRows(ctx, "index")
	if len(names) == 0 {
		return ""
	}
	return "Available toolbox: " + strings.Join(names, ", ") + ". Inputs and sections are in its tool description."
}

func eyraToolboxCatalogue(ctx context.Context) string {
	rows := toolboxPublicRows(ctx, "brief")
	if packages := packageToolCatalogue(ctx); packages != "" {
		rows = append(rows, packages)
	}
	var manuals []string
	for _, name := range []string{"update_plan", "community"} {
		if toolAllowed(ctx, name) {
			manuals = append(manuals, eyraPublicName(ToolCall{Function: FunctionCall{Name: name}}))
		}
	}
	if len(manuals) > 0 {
		rows = append(rows, "Detailed reference for direct tools (open/close by name): "+strings.Join(manuals, ", ")+".")
	}
	return strings.Join(rows, "\n")
}

func toolboxContextDefinition(ctx context.Context, definition ToolDefinition) ToolDefinition {
	if actor, _ := ctx.Value(motherIdentityKey{}).(*motherIdentity); actor != nil {
		return definition
	}
	definition.Description += "\n" + toolboxDiscoveryText(ctx)
	return definition
}

func toolboxOpenedDescription(ctx context.Context, name string) string {
	for _, entry := range toolboxDiscovery(ctx) {
		if entry.Capability.Name == name {
			return "Opened " + name + ". Its manual loads next request; no target action has run."
		}
	}
	return "Tool opened. Detailed instructions will be available on the next request; no target action has run."
}
