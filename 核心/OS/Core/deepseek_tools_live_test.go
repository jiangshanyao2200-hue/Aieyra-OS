//go:build live

package CORE

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

// Never forward the actual Home prompt, work directory, files or conversation.
// Only compare requests for the fixed test fixtures, and rebuild arguments from
// the allowlist after equality (duplicate keys cannot reach the executor).
func TestLiveDeepSeekHome(t *testing.T) {
	edition := strings.ToLower(os.Getenv("AIEYRA_ACCEPTANCE_EDITION"))
	if edition != "research" {
		t.Skip("select the installed product fixture")
	}
	settings := syntheticDeepSeek(t)
	client := New(settings)
	ctx, cancel := context.WithTimeout(context.Background(), 120*time.Second)
	defer cancel()
	var schema []ToolDefinition
	var inputs, outputs int
	var probe homeToolProbe = func(t *testing.T, defs []ToolDefinition, name string, args map[string]any) ToolCall {
		t.Helper()
		if schema == nil {
			allowed := map[string]bool{"read_file": true, "view_image": true, "grep_search": true, "glob_files": true, "update_plan": true, "search_web": true}
			for _, d := range defs {
				if !allowed[d.Name] {
					continue
				}
				delete(allowed, d.Name)
				d.Description = "Synthetic test fixture for " + d.Name
				schema = append(schema, d)
			}
			if len(allowed) != 0 {
				t.Fatalf("missing published declarations: %v", allowed)
			}
			schema = append(schema, AskUserToolDefinition())
			schema = append(schema, executorDispatchDefinition())
			for i := range schema {
				schema[i].Description = "Test " + schema[i].Name + " with exactly the requested arguments."
			}
		}
		msg := "This is a controlled tool interoperability test. Call exactly " + name + " once with precisely this JSON argument object. No extra fields. Do not return prose.\n" + string(rawJSON(args))
		reply, usage, err := completeAgent(ctx, client, settings, []Message{{Role: RoleUser, Content: msg}}, schema)
		if err != nil || len(reply.ToolCalls) != 1 || usage == nil {
			t.Fatalf("%s expected exactly one validated call, error type %T, count %d", name, err, len(reply.ToolCalls))
		}
		inputs += usage.PromptTokens
		outputs += usage.CompletionTokens
		c := reply.ToolCalls[0]
		var actual, expected any
		if c.ID == "" || c.Function.Name != name || json.Unmarshal([]byte(c.Function.Arguments), &actual) != nil || json.Unmarshal(rawJSON(args), &expected) != nil || !reflect.DeepEqual(actual, expected) {
			t.Fatalf("unapproved parameters or tool name for %s, no execution", name)
		}
		c.Function.Arguments = string(rawJSON(args))
		t.Logf("%s valid call, input=%d output=%d", name, usage.PromptTokens, usage.CompletionTokens)
		return c
	}
	checkHomeTools(t, probe)
	m := shellTestManager(t)
	path := imageFixture(t, m)
	c := probe(t, nil, "view_image", map[string]any{"path": filepath.Base(path)})
	im, payload := m.viewImage(WithToolImages(ctx, true), c)
	if !im.OK || len(payload) != 1 {
		t.Fatal("image execution failed")
	}
	c = probe(t, nil, "search_web", map[string]any{"operation": "search", "query": "DeepSeek Responses API site:api-docs.deepseek.com"})
	c.Function.Name = eyraInternalName(c.Function.Name)
	web := webSearch(WithWebSearch(ctx, settings), c)
	if !web.OK || len(web.Searches) == 0 || len(web.Searches[0].Results) == 0 {
		t.Fatal("search did not reach official results")
	}
	c = probe(t, nil, "ask_user", map[string]any{"question": "Select a color?", "recommendation": "Blue"})
	w := askFixture(t)
	receipt, err := w.askUser(context.WithValue(ctx, toolInvocationKey{}, c.ID), WorkspaceMatrix, json.RawMessage(c.Function.Arguments))
	if err != nil || receipt == nil {
		t.Fatal("synthetic question not registered")
	}
	// Probe the declared schema only. Never dispatch to a real executor.
	probe(t, nil, "delegate_task", map[string]any{"program": "executor", "action": "program_result", "generation": 1})
	t.Logf("edition=%s declarations=%d input=%d output=%d", edition, len(schema), inputs, outputs)
}
