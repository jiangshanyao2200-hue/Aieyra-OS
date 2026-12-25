//go:build live

package CORE

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestLiveDeepSeekPatch(t *testing.T) {
	s := syntheticDeepSeek(t)
	t.Setenv("AIEYRA_DEEPSEEK_NATIVE_PATCH", "1")
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Second)
	defer cancel()
	const patch = "*** Begin Patch\n*** Add File: probe.txt\n+SAMPLE\n*** End Patch"
	messages := []Message{{Role: RoleUser, Content: "Call apply_patch once with the exact following raw patch text, wait for its output, then reply only DONE.\n" + patch}}
	defs := []ToolDefinition{{Type: "function", Name: "apply_patch", Parameters: schemaObject(map[string]any{"patch": schemaString()}, "patch")}}
	client := New(s)
	reply, u, err := completeAgent(ctx, client, s, messages, defs)
	if err != nil || len(reply.ToolCalls) != 1 || u == nil {
		if err != nil {
			t.Log(redactSecretEncodings(err.Error(), []string{s.APIKey}))
		}
		t.Fatalf("native patch request failed (%T)", err)
	}
	c := reply.ToolCalls[0]
	var args PatchRequest
	if c.Function.Name != "apply_patch" || json.Unmarshal([]byte(c.Function.Arguments), &args) != nil || strings.TrimSpace(args.Patch) != patch || args.Workdir != "" {
		t.Fatal("non-fixture patch rejected")
	}
	var native bool
	for _, item := range reply.ResponseItems {
		var meta struct{ Type string }
		if json.Unmarshal(item, &meta) == nil && meta.Type == "custom_tool_call" {
			native = true
		}
	}
	if !native {
		t.Fatal("expected native call")
	}
	m := shellTestManager(t)
	safe := patchCall(patch)
	safe.ID = c.ID
	_, err = ExecuteToolTurn(ctx, &PlanEngine{}, m, Message{Role: RoleAssistant, ToolCalls: []ToolCall{safe}}, "patch-probe", func(string, any) error { return nil })
	data, readErr := os.ReadFile(filepath.Join(m.root, "probe.txt"))
	if err != nil || readErr != nil || strings.TrimSpace(string(data)) != "SAMPLE" {
		t.Fatal("native patch did not commit")
	}
	messages = append(messages, reply, Message{Role: RoleTool, Name: "apply_patch", ToolCallID: c.ID, Content: "success"})
	final, v, err := completeAgent(ctx, client, s, messages, defs)
	if err != nil || v == nil || len(final.ToolCalls) != 0 || strings.TrimSpace(final.Content) != "DONE" {
		t.Fatalf("replay failed (%T)", err)
	}
	t.Logf("native patch, file verification, output replay passed. input=%d output=%d", u.PromptTokens+v.PromptTokens, u.CompletionTokens+v.CompletionTokens)
}
