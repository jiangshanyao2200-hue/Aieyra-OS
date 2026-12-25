package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
)

func TestDynamicPromptArchivedOutsideRequests(t *testing.T) {
	var requests atomic.Int32
	manager, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var payload json.RawMessage
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
			t.Error(err)
		}
		for _, key := range []string{"dynamic_prompt", "ARCHIVED_PREFERENCE", "<work_guidance>"} {
			if strings.Contains(string(payload), key) {
				t.Errorf("retired prompt leaked: %s", key)
			}
		}
		n := requests.Add(1)
		fixtureAnswer(w, fmt.Sprintf("final_%d", n), fmt.Sprintf("done-%d", n), nil)
	})
	workspace := modeWorkspace(t, manager.config, dir, HostOS)
	workspace.service = NewSettingsService(manager.config)
	t.Cleanup(workspace.service.Close)
	if _, err := workspace.dynamicPromptCall(map[string]any{"action": "upsert", "id": "retired", "scope": "global", "reason": "legacy", "text": "ARCHIVED_PREFERENCE", "expected_version": float64(0)}); err != nil {
		t.Fatal(err)
	}
	for i, prompt := range []string{"长期约定：今后请先写结论。", "请更正长期约定，改为先写两句摘要。", "撤回刚才的长期约定。", "现在没有这条长期约定了。"} {
		workspace.mu.Lock()
		record, err := workspace.dispatchLocked(WorkspaceMatrix, fmt.Sprintf("preference-%d", i), prompt)
		workspace.mu.Unlock()
		if err != nil {
			t.Fatal(err)
		}
		record, err = workspace.manager.Wait(context.Background(), workspace.state.ID, record.ID, 10000)
		if err != nil || record.State != "completed" || record.Result != fmt.Sprintf("done-%d", i+1) {
			t.Fatalf("turn %d: state %q result %q error %q wait %v", i+1, record.State, record.Result, record.Error, err)
		}
	}
	state, err := workspace.loadDynamicPrompts()
	if err != nil || state.Version != 1 || len(state.Entries) != 1 || requests.Load() != 4 {
		t.Fatalf("final state %+v, requests %d, err %v", state, requests.Load(), err)
	}
	t.Log("Four turns omit legacy guidance without deleting the archive")
}

func TestDynamicPromptMotherToolBoundaries(t *testing.T) {
	desktop := &WorkspaceHost{mode: HostOS}
	for _, test := range []struct {
		name, role string
		workspace  *Workspace
	}{
		{"member", WorkspaceProject, &Workspace{host: desktop}},
		{"private", WorkspaceMatrix, &Workspace{host: desktop, privateAgentScope: true}},
		{"split", WorkspaceMatrix, &Workspace{host: desktop, split: &workspaceSplit{}}},
		{"terminal", WorkspaceMatrix, &Workspace{host: &WorkspaceHost{mode: HostOS, terminal: true}}},
	} {
		t.Run(test.name, func(t *testing.T) {
			if slices.Contains(test.workspace.permissions(test.role), "dynamic_prompt") {
				t.Fatal("granted dynamic_prompt")
			}
			ctx := WithToolPermissions(context.Background(), []string{"dynamic_prompt"})
			ctx = context.WithValue(ctx, workspaceContextKey{}, workspaceContext{test.workspace, test.role})
			result := executeWorkspaceTool(ctx, ToolCall{Function: FunctionCall{Name: "dynamic_prompt", Arguments: `{"action":"upsert","text":"x","expected_version":0}`}})
			reply, ok := result.(map[string]any)
			if !ok || reply["ok"] != false || reply["error"] != "旧动态提示词已归档" {
				t.Fatalf("role authorization failed: %+v", result)
			}
		})
	}
}
