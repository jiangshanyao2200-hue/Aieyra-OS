// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: systemCall; TestSystemToolboxKeepsDomainGrantsAndRestore; TestSystemToolboxCredentialArchiveAndIdentity; TestSystemToolboxDiscoverySavings
// Impact: python -B scripts/code-atlas.py show Core/toolbox_system_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	toolboxowner "github.com/aieyra/aieyra-os/tool/toolbox"
	"strings"
	"testing"
)

func systemCall(action, section string, args map[string]any) ToolCall {
	return ToolCall{ID: "system-" + action + "-" + section, Type: "function", Function: FunctionCall{Name: "toolbox", Arguments: string(rawJSON(map[string]any{"action": action, "name": "system", "section": section, "arguments": args}))}}
}
func TestSystemToolboxKeepsDomainGrantsAndRestore(t *testing.T) {
	useTestStage(t, ReleaseStage{Toolbox: true})
	ctx := WithToolPermissions(context.Background(), []string{"settings"})
	state := &ToolboxState{}
	for _, section := range []string{"software", "tools", "", "unknown"} {
		if state.Execute(ctx, "", systemCall("open", section, nil)).OK {
			t.Fatal("unauthorized domain opened", section)
		}
	}
	response := Message{Role: RoleAssistant, ToolCalls: []ToolCall{systemCall("open", "settings", nil)}}
	turn, err := ExecuteToolTurn(WithToolbox(ctx, state, ""), &PlanEngine{}, nil, response, "system-open", func(string, any) error { return nil })
	if err != nil || !state.Open["settings"] {
		t.Fatal("domain did not open", err)
	}
	restored := RestoreToolbox(turn.Messages)
	if !restored.Open["settings"] || restored.Details() != state.Details() {
		t.Fatal("legacy state recovery diverged")
	}
	if restored.Execute(WithToolPermissions(ctx, nil), "", systemCall("call", "settings", map[string]any{"action": "read"})).OK {
		t.Fatal("open state bypassed revoked grant")
	}
	if !restored.Execute(ctx, "", toolboxCall("old-close", "close", "settings")).OK || restored.Details() != "" {
		t.Fatal("legacy close did not close facade manual")
	}
	if state.Execute(ctx, "", systemCall("call", "tools", map[string]any{"action": "list"})).OK {
		t.Fatal("cross-domain call bypassed grant")
	}
}
func TestSystemToolboxCredentialArchiveAndIdentity(t *testing.T) {
	for _, name := range []string{"system", "settings", "software_api"} {
		call := systemCall("call", "settings", map[string]any{"action": "connection_update", "patch": map[string]any{"api_key": "secret-new", "api_key_history": []any{"secret-old"}}, "items": []any{map[string]any{"api_key": "secret-array"}}})
		var args map[string]any
		_ = json.Unmarshal([]byte(call.Function.Arguments), &args)
		args["name"] = name
		call.Function.Arguments = string(rawJSON(args))
		clean := archiveToolCall(call)
		if strings.Contains(clean.Function.Arguments, "secret-") || ToolArgumentHash(clean) != ToolArgumentHash(call) || archiveToolCall(clean).Function.Arguments != clean.Function.Arguments {
			t.Fatal("credential or idempotency regression", name)
		}
	}
}

func TestArchiveToolCallRedactsCaseInsensitiveKeys(t *testing.T) {
	cases := []struct {
		name   string
		args   string
		secret string
	}{
		{
			name:   "mixed-case settings envelope and API_Key",
			args:   `{"Action":"call","Name":"settings","Arguments":{"action":"connection_update","patch":{"API_Key":"sk-case-secret-1","Api_Key_History":["sk-case-old-1"]}}}`,
			secret: "sk-case-",
		},
		{
			name:   "mixed-case browser servers section and SSH secrets",
			args:   `{"action":"call","NAME":"browser","Section":"servers","ARGUMENTS":{"Password":"ssh-case-pass","PassPhrase":"ssh-case-phrase","Private_Key":"-----BEGIN OPENSSH PRIVATE KEY-----ssh-case-key"}}`,
			secret: "ssh-case-",
		},
		{
			name:   "duplicate case-variant arguments objects both redacted",
			args:   `{"action":"call","Name":"server","arguments":{"password":"dup-secret-a"},"Arguments":{"PRIVATE_KEY":"dup-secret-b"}}`,
			secret: "dup-secret-",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			call := ToolCall{
				ID:           "tc-case",
				Type:         "function",
				Function:     FunctionCall{Name: "toolbox", Arguments: tc.args},
				ExtraContent: rawJSON(map[string]any{"raw": tc.secret}),
			}
			cleanCall := archiveToolCall(call)
			if strings.Contains(cleanCall.Function.Arguments, tc.secret) {
				t.Fatalf("plaintext secret leaked in archiveToolCall: %s", cleanCall.Function.Arguments)
			}
			if !strings.Contains(cleanCall.Function.Arguments, "[credential-sha256:") {
				t.Fatalf("expected hashed credential marker, got: %s", cleanCall.Function.Arguments)
			}
			if archiveToolCall(cleanCall).Function.Arguments != cleanCall.Function.Arguments {
				t.Fatalf("archiveToolCall not idempotent on case-variant keys")
			}

			msg := Message{
				Role:             RoleAssistant,
				ToolCalls:        []ToolCall{call},
				ResponseItems:    []json.RawMessage{rawJSON(map[string]any{"leak": tc.secret})},
				NativeContent:    rawJSON([]any{map[string]any{"leak": tc.secret}}),
				ReasoningDetails: rawJSON([]any{map[string]any{"leak": tc.secret}}),
				ExtraContent:     rawJSON(map[string]any{"leak": tc.secret}),
			}
			cleanMsg := archiveToolMessage(msg)
			if cleanMsg.ResponseItems != nil || cleanMsg.NativeContent != nil || cleanMsg.ReasoningDetails != nil || cleanMsg.ExtraContent != nil || cleanMsg.ToolCalls[0].ExtraContent != nil {
				t.Fatalf("archiveToolMessage retained protocol payloads containing plaintext secret")
			}
			if strings.Contains(cleanMsg.ToolCalls[0].Function.Arguments, tc.secret) {
				t.Fatalf("archiveToolMessage leaked secret: %s", cleanMsg.ToolCalls[0].Function.Arguments)
			}
		})
	}
}

func TestProgramToolboxKeepsIndependentGrantsAndLegacyManuals(t *testing.T) {
	useTestStage(t, ReleaseStage{Toolbox: true})
	ctx := WithToolPermissions(context.Background(), []string{"browser"})
	state := &ToolboxState{}
	call := func(action, section string) ToolCall {
		return ToolCall{Function: FunctionCall{Name: "toolbox", Arguments: string(rawJSON(map[string]any{"action": action, "name": "browser", "section": section, "arguments": map[string]any{"action": "list"}}))}}
	}
	if !state.Execute(ctx, "", call("open", "web")).OK || state.Execute(ctx, "", call("open", "servers")).OK || state.Execute(ctx, "", call("call", "invalid")).OK {
		t.Fatal("browser section permissions or validation")
	}
	ctx = WithToolPermissions(ctx, []string{"browser", "server"})
	if !state.Execute(ctx, "", call("open", "servers")).OK || !state.Open["server"] {
		t.Fatal("server manual not bound to legacy grant")
	}
	if !state.Execute(ctx, "", toolboxCall("old", "close", "browser")).OK || state.Open["browser"] || !state.Open["server"] {
		t.Fatal("closing one domain affected another")
	}
	revoked := WithToolPermissions(ctx, []string{"browser"})
	if state.Execute(revoked, "", call("call", "servers")).OK || state.details(revoked) != "" {
		t.Fatal("revoked target still exposed")
	}
	for _, name := range []string{"toolbox", "use_toolbox"} {
		bad := ToolCall{Function: FunctionCall{Name: name, Arguments: `{"action":"call","name":"browser","section":"servers","arguments":{"password":"sample-secret"}}`}}
		safe := archiveToolCall(bad)
		if strings.Contains(safe.Function.Arguments, "sample-secret") || archiveToolCall(safe).Function.Arguments != safe.Function.Arguments {
			t.Fatal("server credentials escaped redaction")
		}
	}
}
func TestSystemToolboxDiscoverySavings(t *testing.T) {
	useTestStage(t, ReleaseStage{Toolbox: true})
	w := &Workspace{host: &WorkspaceHost{mode: HostOS}}
	ctx := WithToolPermissions(context.WithValue(context.Background(), workspaceContextKey{}, workspaceContext{w, WorkspaceMatrix}), toolboxowner.Names())
	before := 0
	for _, entry := range toolboxDiscovery(ctx) {
		before += len(entry.text()) + len(toolboxowner.DescribeIndex(entry.Capability, entry.Queries, entry.Recovery)) + 2
	}
	after := len(toolboxDiscoveryText(ctx)) + len(toolboxDiscoveryIndex(ctx))
	if after >= before*8/10 {
		t.Fatal("discovery overhead was not materially reduced", before, after)
	}
	if strings.Count(toolboxDiscoveryText(ctx), "system:") != 1 {
		t.Fatal("system facade must appear once")
	}
	t.Logf("public discovery UTF-8 bytes: before=%d after=%d saved=%d; provider token counts not measured", before, after, before-after)
}
