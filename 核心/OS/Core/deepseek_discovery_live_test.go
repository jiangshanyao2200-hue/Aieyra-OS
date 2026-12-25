//go:build live

package CORE

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestLiveDeepSeekDiscovery(t *testing.T) {
	s := syntheticDeepSeek(t)
	t.Setenv("AIEYRA_DEEPSEEK_TOOL_SEARCH", "1")
	defs := []ToolDefinition{{Type: "function", Name: "glob_files", Description: "List matching files", Parameters: schemaObject(map[string]any{"pattern": schemaString()}, "pattern")}}
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()
	client := New(s)
	messages := []Message{{Role: RoleUser, Content: "Use tool_search with query glob_files first. Then use glob_files for pattern *.txt and reply with the filename it returns."}}
	var input, output int
	run := func() Message {
		t.Helper()
		msg, u, err := completeAgent(ctx, client, s, messages, defs)
		if err != nil || u == nil {
			if err != nil {
				t.Log(redactSecretEncodings(err.Error(), []string{s.APIKey}))
			}
			t.Fatalf("tool discovery request failed (%T)", err)
		}
		input += u.PromptTokens
		output += u.CompletionTokens
		messages = append(messages, msg)
		return msg
	}
	discovery := run()
	if discovery.FinishReason != "tool_search" || len(discovery.ToolCalls) != 0 {
		t.Fatal("did not return client discovery")
	}
	reply := run()
	if len(reply.ToolCalls) != 1 || reply.ToolCalls[0].Function.Name != "glob_files" {
		t.Fatal("did not call loaded function")
	}
	c := reply.ToolCalls[0]
	var args struct{ Pattern string }
	if json.Unmarshal([]byte(c.Function.Arguments), &args) != nil || args.Pattern != "*.txt" {
		t.Fatal("invalid function arguments")
	}
	messages = append(messages, Message{Role: RoleTool, ToolCallID: c.ID, Name: "glob_files", Content: "demo137.txt"})
	if !strings.Contains(run().Content, "demo137.txt") {
		t.Fatal("bad discovery history replay")
	}
	t.Logf("tool search, function call, replay passed. input=%d output=%d", input, output)
}
