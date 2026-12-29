// AI-CHAIN: core.provider -> core.sanitizer | Deferred tool declarations follow this request, model and grants. | models | models.binding
package request

import (
	"encoding/json"
	"strings"

	"github.com/aieyra/aieyra-os/api/codec"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

// Never defer the tool box itself, nor the primary shell or edit operations.
// A native search or URL reader and a tool search must not share a request.
// A regular web_search function is a separate operation in the OS.
func deferableTools(tools []ToolDefinition) map[string]bool {
	var deferred map[string]bool
	for _, d := range tools {
		if d.Type != "function" || d.Name == "deepseek_web_search" || d.Name == "deepseek_read_url" || d.Name == "tool_search" {
			return nil
		}
		switch d.Name {
		case "glob_files", "grep_search", "update_plan", "view_image":
			if deferred == nil {
				deferred = map[string]bool{}
			}
			deferred[d.Name] = true
		}
	}
	return deferred
}

func (r *ResponsesRequest) EnableDiscovery() {
	if r.Text == nil {
		r.deferred = deferableTools(r.Tools)
	}
}
func (r *ResponsesRequest) Features() codec.ResponseFeatures {
	return codec.ResponseFeatures{NativePatch: r.nativePatch, ToolSearch: len(r.deferred) > 0}
}
func (r *ResponsesRequest) discoverySchema() any {
	names := []string{}
	for _, d := range r.Tools {
		if r.deferred[d.Name] {
			names = append(names, d.Name)
		}
	}
	return map[string]any{"type": "tool_search", "execution": "client", "description": "Load a tool by exact name before calling it. Available names: " + strings.Join(names, ", "), "parameters": protocol.SchemaObject(map[string]any{"query": protocol.SchemaString()}, "query")}
}

type toolQueries struct {
	deferred map[string]bool
	seen     map[string]bool
	loaded   map[string]bool
}

func queries(deferred map[string]bool) toolQueries {
	return toolQueries{deferred: deferred, seen: map[string]bool{}, loaded: map[string]bool{}}
}

// Both host admission and request replay use this exact lookup. Never
// promote a name from a saved tool_search_output, even on the same account.
func (q toolQueries) lookup(raw json.RawMessage) (codec.ToolSearchCall, string, bool) {
	call, ok := codec.ReadToolSearchCall(raw)
	if !ok || q.seen[call.CallID] {
		return call, "", false
	}
	q.seen[call.CallID] = true
	name := strings.ToLower(strings.TrimSpace(call.Arguments.Query))
	if !q.deferred[name] || q.loaded[name] {
		return call, "", true
	}
	q.loaded[name] = true
	return call, name, true
}

// DiscoveryDeclarations computes what the model can call on this request.
// Rebuilding the image inputs here would waste memory and could read a file
// twice. Inspect only authorized, same-origin response items instead.
func DiscoveryDeclarations(provider string, generic bool, messages []Message, defs []ToolDefinition) ([]ToolDefinition, bool) {
	deferred := deferableTools(defs)
	if len(deferred) == 0 {
		return defs, false
	}
	q := queries(deferred)
	for _, m := range messages {
		if m.Role != RoleAssistant || len(m.ResponseItems) == 0 || !sameOrigin(m.Provider, provider, generic) {
			continue
		}
		for _, raw := range m.ResponseItems {
			q.lookup(raw)
		}
	}
	out := make([]ToolDefinition, 0, len(defs))
	for _, d := range defs {
		if !deferred[d.Name] || q.loaded[d.Name] {
			out = append(out, d)
		}
	}
	return out, true
}

func (r *ResponsesRequest) discoveryInput() []json.RawMessage {
	input := make([]json.RawMessage, 0, len(r.Input))
	q := queries(r.deferred)
	for _, raw := range r.Input {
		var kind struct{ Type string }
		if json.Unmarshal(raw, &kind) != nil || kind.Type != "tool_search_call" && kind.Type != "tool_search_output" {
			input = append(input, raw)
			continue
		}
		if kind.Type == "tool_search_output" || len(r.deferred) == 0 {
			continue
		}
		call, name, ok := q.lookup(raw)
		if !ok {
			continue
		}
		tools := []ToolDefinition{}
		if name != "" {
			for _, d := range r.Tools {
				if d.Name == name {
					tools = append(tools, d)
					break
				}
			}
		}
		output := map[string]any{"type": "tool_search_output", "call_id": call.CallID, "execution": "client", "tools": tools}
		if r.toolSearchStatus {
			output["status"] = "completed"
		}
		input = append(input, rawJSON(call), rawJSON(output))
	}
	return input
}
