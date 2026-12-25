package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestHomeManualCompactWhileForegroundIdle(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	f := &workspaceCompactFixture{t: t, mode: HostOS, scenario: "cancelled",
		entered: make(chan struct{}), release: make(chan struct{}), returned: make(chan struct{})}
	m, dir := matrixTestManager(t, f.serve)
	w := modeWorkspace(t, m.config, dir, HostOS)
	defer f.releaseLate()
	contextTestAction(t, w, "new", nil)
	contextTestTurn(t, w, strings.Repeat("compress this synthetic test input. ", 250))
	view := contextTestAction(t, w, "compact", nil)
	id := view["compaction"].(*CompactionState).RequestID
	select {
	case <-f.entered:
	case <-time.After(5 * time.Second):
		t.Fatal("manual summary did not start")
	}
	status := func() *CompactionState {
		result, err := w.contextCall(context.Background(), rawJSON(map[string]any{"action": "status"}))
		if err != nil {
			t.Fatal(err)
		}
		return result.(map[string]any)["compaction"].(*CompactionState)
	}
	if v := status(); v.RequestID != id || v.State != "running" {
		t.Fatalf("idle foreground reported a false interruption: %+v", v)
	}
	for _, action := range []string{"compact", "new"} {
		if _, err := w.contextCall(context.Background(), rawJSON(map[string]any{"action": action, "source": contextTestView(t, w)["source"]})); err == nil {
			t.Fatal("allowed a concurrent context mutation", action)
		}
	}
	f.releaseLate()
	waitCoreLink(t, "manual summary completion", func() bool { return status().State != "running" })
	if v := status(); v.RequestID != id || v.State != "completed" || v.Compression == nil || v.Compression.AfterTokens >= v.Compression.BeforeTokens {
		t.Fatalf("summary was not committed: %+v", v)
	}
	w.mu.Lock()
	w.compaction.set(&CompactionState{RequestID: "leftover", State: "running", Trigger: "manual"})
	w.mu.Unlock()
	if status().State != "interrupted" {
		t.Fatal("stale task was presented as live")
	}
}

func TestHomeResetPreservesHistoryAndOnlyDismissesReviewedErrors(t *testing.T) {
	m, dir := matrixTestManager(t, func(rw http.ResponseWriter, _ *http.Request) {
		fixtureAnswer(rw, "reset", "prior response", nil)
	})
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestAction(t, w, "new", nil)
	contextTestTurn(t, w, "prior input")
	w.mu.Lock()
	prior := w.contextArchivePath(w.contextSessionLocked().Archive)
	w.mu.Unlock()
	notice := func() string {
		id := workspaceID()
		w.mu.Lock()
		_, err := w.publishMessageLocked(id, "system", "需要留意", "md", "read ECONNRESET")
		w.mu.Unlock()
		if err != nil {
			t.Fatal(err)
		}
		return id
	}
	first, second := notice(), notice()
	if _, err := PrepareHomeTest(m.config, true, nil); err == nil {
		t.Fatal("modified a running desktop")
	}
	w.Close()
	before, err := PrepareHomeTest(m.config, false, nil)
	if err != nil || before.Messages == 0 || len(before.Errors) != 2 {
		t.Fatalf("inspection: %+v %v", before, err)
	}
	original, err := os.ReadFile(prior)
	if err != nil || !strings.Contains(string(original), "prior input") {
		t.Fatal("no test history", err)
	}
	for i := 0; i < 2; i++ {
		after, err := PrepareHomeTest(m.config, true, []string{first})
		if err != nil || after.Messages != 0 || after.HasUsage || after.Archives != before.Archives+1 || len(after.Errors) != 1 || after.Errors[0] != second {
			t.Fatalf("reset %d: %+v %v", i, after, err)
		}
	}
	if data, err := os.ReadFile(prior); err != nil || string(data) != string(original) {
		t.Fatal("original history changed", err)
	}
	reopened := modeWorkspace(t, m.config, dir, HostOS)
	if contextTestView(t, reopened)["message_count"] != 0 || len(reopened.historySources()) < 2 {
		t.Fatal("reopened workspace lost the archive or replayed history")
	}
}

func TestHomeDirectWorkTools(t *testing.T) {
	checkHomeTools(t, nil)
}

type homeToolProbe func(t *testing.T, defs []ToolDefinition, name string, args map[string]any) ToolCall

func checkHomeTools(t *testing.T, probe homeToolProbe) {
	t.Setenv("AIEYRA_PRODUCT_EDITION", "research")
	t.Setenv("AIEYRA_EDITION_MODULES", "")
	t.Setenv("AIEYRA_EDITION_CAPABILITIES", "")
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	type step struct {
		name string
		args map[string]any
		want string
	}
	steps := []step{
		{"read_file", map[string]any{"path": "home-fixture.txt"}, "BEFORE_EDIT"},
		{"grep_search", map[string]any{"query": "BEFORE_EDIT", "include": "*.txt"}, "home-fixture.txt"},
		{"glob_files", map[string]any{"pattern": "home-*.txt"}, "home-fixture.txt"},
		{"update_plan", map[string]any{"summary": "Check local tools", "plan": []any{map[string]any{"description": "Check results", "status": "in_progress"}}}, "Check results"},
	}
	verified := map[string]ToolCall{}
	var calls atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Tools []ToolDefinition
			Input []struct {
				CallID string `json:"call_id"`
				Output json.RawMessage
			}
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
			return
		}
		tools := map[string]bool{}
		for _, def := range body.Tools {
			tools[def.Name] = true
		}
		if len(tools) == 0 {
			fixtureAnswer(w, "probe", "ok", nil)
			return
		}
		i := int(calls.Add(1)) - 1
		if i == 0 {
			t.Log("sent to provider", tools)
			if tools["use_terminal"] || tools["edit_file"] || tools["apply_patch"] {
				t.Error("research home has direct mutations")
			}
			if !tools["delegate_task"] || !tools["view_image"] || !tools["ask_user"] {
				t.Errorf("wrong home declarations: %v", tools)
			}
		}
		if i > 0 && i <= len(steps) {
			prev := steps[i-1]
			output := ""
			for _, item := range body.Input {
				if item.CallID == verified[prev.name].ID && len(item.Output) > 0 {
					_ = json.Unmarshal(item.Output, &output)
				}
			}
			if !strings.Contains(output, prev.want) {
				t.Errorf("%s receipt: %.350s", prev.name, output)
			}
		}
		if i >= len(steps) {
			fixtureAnswer(w, "verified", "verified", nil)
			return
		}
		s := steps[i]
		if !tools[s.name] {
			t.Errorf("tool not declared: %s", s.name)
			fixtureAnswer(w, "missing", "missing", nil)
			return
		}
		c := verified[s.name]
		fixtureAnswer(w, s.name, "", []any{map[string]any{"type": "function_call", "id": "fc_" + s.name, "call_id": c.ID, "name": c.Function.Name, "arguments": c.Function.Arguments}})
	})
	if err := os.WriteFile(filepath.Join(dir, "home-fixture.txt"), []byte("BEFORE_EDIT\n"), 0600); err != nil {
		t.Fatal(err)
	}
	_, w := openCoreLinkHome(t, m.config, dir)
	profile := &Settings{Model: ModelFlash, APIProtocol: ProtocolResponses, Adapter: "deepseek", BaseURL: DefaultBaseURL, APIKey: "fixture-only"}
	ctx := WithToolPermissions(context.WithValue(context.Background(), workspaceContextKey{}, workspaceContext{w, WorkspaceMatrix}), w.permissions(WorkspaceMatrix))
	defs := FilterToolDefinitions(ctx, CodingToolDefinitions(profile))
	eyraToolDefinitions(defs, false)
	declared := map[string]bool{}
	for _, def := range defs {
		declared[def.Name] = true
	}
	if !declared["search_web"] || !declared["view_image"] || !SupportsToolImages(profile) {
		t.Fatalf("DeepSeek home search/vision unavailable: %v", declared)
	}
	for _, s := range steps {
		verified[s.name] = ToolCall{ID: "check-" + s.name, Function: FunctionCall{Name: s.name, Arguments: string(rawJSON(s.args))}}
		if probe != nil {
			verified[s.name] = probe(t, defs, s.name, s.args)
		}
	}
	contextTestTurn(t, w, "Test direct local file tools")
	want := map[string]string{"home-fixture.txt": "BEFORE_EDIT"}
	if _, e := os.Stat(filepath.Join(dir, "home-new.txt")); !os.IsNotExist(e) {
		t.Fatal("unexpected home write")
	}
	for file, text := range want {
		data, err := os.ReadFile(filepath.Join(dir, file))
		if err != nil || strings.TrimSpace(string(data)) != text {
			t.Fatalf("missing actual file edit: %s: %v", file, err)
		}
	}
	if calls.Load() != int32(len(steps)+1) {
		t.Fatal("incomplete tool loop", calls.Load())
	}
}
