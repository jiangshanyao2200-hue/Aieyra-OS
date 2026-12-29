// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: contextTestView; TestContextStatisticsRestoreWithoutReplayingRequests; TestEyraContextProjectReferencesDoNotLockFinishedWork; TestEyraContextCleaningUsesFreshRequestAndRejectsLateApply; TestEyraContextCleaningNativeAdapterReturnsEditableText; contextTestAction; contextTestTurn; TestEyraContextFreshEditRestoreSwitchAndReopen; TestEyraContextVersionConflictAndWriteFailureKeepOriginal; TestGroupLongResultCanBeRetrievedThroughActualMemberConversation; TestEyraContextRestoreIncludesMemorySetting; TestEyraContextMutationWaitsForRunningTask; TestEyraContextCleaningFailureAndCancellationPreserveOriginal; TestManualCompactPreservesPlanBlocksPumpRaceAndEnforcesShrinkAndPAC; TestManualCompactPACSealAndRecovery; TestManualCompactRejectsOversizedFirstToolBatch; TestManualCompactKeepsOversizedToolTail; checkManualCompactInputWindow
// Impact: python -B scripts/code-atlas.py show Core/workspace_context_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func contextTestView(t *testing.T, w *Workspace) map[string]any {
	t.Helper()
	v, e := w.contextCall(context.Background(), rawJSON(map[string]any{"action": "view"}))
	if e != nil {
		t.Fatal(e)
	}
	return v.(map[string]any)
}

func TestEyraReusesProviderConnectionAcrossHomeTurns(t *testing.T) {
	peers := make(chan string, 2)
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		peers <- r.RemoteAddr
		fixtureAnswer(w, "reuse", "received", nil)
		// A chunked gateway may finish the JSON before writing the last
		// whitespace and HTTP trailer. Read through EOF to reuse the connection.
		w.(http.Flusher).Flush()
		_, _ = w.Write([]byte(strings.Repeat(" ", 8192)))
	})
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestTurn(t, w, "first conversation turn")
	contextTestTurn(t, w, "second conversation turn")
	if first, second := <-peers, <-peers; first != second {
		t.Fatalf("the second home turn opened a new provider connection: %s -> %s", first, second)
	}
}

func TestEyraReusesStreamingConnectionAcrossHomeTurns(t *testing.T) {
	for _, protocol := range []string{ProtocolChat, ProtocolResponses} {
		t.Run(protocol, func(t *testing.T) { checkStreamingConnectionAcrossHomeTurns(t, protocol) })
	}
}

func checkStreamingConnectionAcrossHomeTurns(t *testing.T, protocol string) {
	peers := make(chan string, 2)
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		peers <- r.RemoteAddr
		w.Header().Set("Content-Type", "text/event-stream")
		frame := terminalFrame("completed", responseTextItem("received"))
		if protocol == ProtocolChat {
			frame = responseFrame(map[string]any{"id": "reply", "choices": []any{map[string]any{
				"index": 0, "delta": map[string]string{"content": "received"}, "finish_reason": "stop"}}}) + "data: [DONE]\n\n"
		}
		_, _ = w.Write([]byte(frame))
		w.(http.Flusher).Flush()
		// The application terminator can precede the HTTP trailer on a real gateway.
		time.Sleep(35 * time.Millisecond)
	})
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.APIProfiles[0].Protocol = protocol
	s.APIProfiles[0].Parameters = rawJSON(map[string]any{"stream": true})
	s.applyPoolProfile()
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestTurn(t, w, "first streamed turn")
	contextTestTurn(t, w, "second streamed turn")
	if first, second := <-peers, <-peers; first != second {
		t.Fatalf("stream completed before the HTTP trailer: %s -> %s", first, second)
	}
}

func TestContextStatisticsRestoreWithoutReplayingRequests(t *testing.T) {
	var calls int
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		calls++
		time.Sleep(60 * time.Millisecond)
		fixtureAnswer(w, "metrics", "done", nil)
	})
	w := modeWorkspace(t, m.config, dir, HostOS)
	created := contextTestAction(t, w, "new", map[string]any{"title": "metrics"})
	id := created["session_id"].(string)
	contextTestTurn(t, w, "measure one synthetic request")
	w.mu.Lock()
	err := w.saveLocked()
	agent := w.state.Roles[WorkspaceMatrix]
	w.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	r, err := w.manager.Status(w.state.ID, agent)
	if err != nil {
		t.Fatal(err)
	}
	u := r.Usage[len(r.Usage)-1]
	if u.Timing == nil || u.Timing.FirstByteMS == nil || *u.Timing.FirstByteMS < 40 || u.Timing.FirstEventMS == nil || u.Timing.TextMS == nil || u.Timing.ReasoningMS != nil {
		t.Fatalf("incorrect request milestones: %+v", u.Timing)
	}
	before := workspaceRecordStatus(r, "")
	w.Close()
	count := calls
	reopened := modeWorkspace(t, m.config, dir, HostOS)
	snapshot, err := reopened.Snapshot(0)
	if err != nil {
		t.Fatal(err)
	}
	row := snapshot.(map[string]any)["roles"].([]any)[0].(map[string]any)
	// Restore the conversation totals, but never charge a previous launch to this one.
	if row["statistics_restored"] != true || row["state"] != "idle" || row["execution_started"] != false || string(rawJSON(row["context"])) != string(rawJSON(before["context"])) {
		t.Fatal("restored context or execution state changed")
	}
	if string(rawJSON(row["usage"])) != string(rawJSON(workspaceUsage(nil))) {
		t.Fatal("previous launch usage leaked into this launch")
	}
	if got := snapshot.(map[string]any)["conversation_usage"]; string(rawJSON(got)) != string(rawJSON(mergeWorkspaceUsage(before["usage"].(map[string]any)))) {
		t.Fatal("conversation lost its historical usage")
	}
	if calls != count {
		t.Fatal("restoring statistics made a model request")
	}
	contextTestAction(t, reopened, "new", map[string]any{"title": "empty"})
	snapshot, _ = reopened.Snapshot(0)
	row = snapshot.(map[string]any)["roles"].([]any)[0].(map[string]any)
	if row["context"] != nil || row["usage"] != nil {
		t.Fatal("statistics leaked into another conversation")
	}
	contextTestAction(t, reopened, "switch", map[string]any{"id": id})
	snapshot, _ = reopened.Snapshot(0)
	row = snapshot.(map[string]any)["roles"].([]any)[0].(map[string]any)
	if row["statistics_restored"] != true {
		t.Fatal("switch lost saved statistics")
	}
	contextTestAction(t, reopened, "edit", map[string]any{"text": "different context"})
	snapshot, _ = reopened.Snapshot(0)
	row = snapshot.(map[string]any)["roles"].([]any)[0].(map[string]any)
	if row["context"] != nil {
		t.Fatal("edited context reused an unrelated estimate")
	}
}

func TestEyraContextProjectReferencesDoNotLockFinishedWork(t *testing.T) {
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) { fixtureAnswer(w, "done", "finished", nil) })
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestTurn(t, w, "finish the file")
	w.mu.Lock()
	w.state.Messages = append(w.state.Messages, workspaceMessage{ID: "file-reference", From: WorkspaceMatrix, To: "project", Reference: true, State: "context", Text: "completed file changes"})
	w.mu.Unlock()
	if contextTestView(t, w)["busy"] != false {
		t.Fatal("completed file reference locks context management")
	}
	contextTestAction(t, w, "new", map[string]any{"title": "next task"})
	w.mu.Lock()
	w.state.Messages = append(w.state.Messages, workspaceMessage{ID: "queued-user", From: "user", To: WorkspaceMatrix, State: "queued", Text: "actual pending input"})
	w.mu.Unlock()
	v := contextTestView(t, w)
	if v["busy"] != true {
		t.Fatal("actual pending user input is not protected")
	}
	if _, err := w.contextCall(context.Background(), rawJSON(map[string]any{"action": "new", "source": v["source"]})); err == nil {
		t.Fatal("context switched with pending user input")
	}
}

func TestEyraContextCleaningUsesFreshRequestAndRejectsLateApply(t *testing.T) {
	entered, release := make(chan struct{}), make(chan struct{})
	var cleanupRequest map[string]any
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		if tools, ok := body["tools"].([]any); !ok || len(tools) == 0 {
			cleanupRequest = body
			close(entered)
			<-release
			fixtureAnswer(w, "clean", "CLEANED_CONTEXT_56", nil)
			return
		}
		fixtureAnswer(w, "ctx", "normal result", nil)
	})
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestTurn(t, w, "OLD_TASK_56")
	v := contextTestAction(t, w, "clean", map[string]any{"text": "整理纠正过的目标"})
	select {
	case <-entered:
	case <-time.After(5 * time.Second):
		t.Fatal("cleaner did not start")
	}
	defer func() {
		select {
		case <-release:
		default:
			close(release)
		}
	}()
	if strings.Contains(string(rawJSON(cleanupRequest)), "aieyra_shell_runtime") || strings.Contains(string(rawJSON(cleanupRequest)), "matrix_assignment") {
		t.Fatal("cleaner inherited working system context")
	}
	if !strings.Contains(string(rawJSON(cleanupRequest)), "OLD_TASK_56") {
		t.Fatal("cleaner did not receive source material")
	}
	contextTestAction(t, w, "edit", map[string]any{"text": "NEW_USER_CORRECTION_56"})
	close(release)
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		if c := contextTestView(t, w)["cleaning"].(*contextCleaning); c.State == "ready" {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	clean := contextTestView(t, w)["cleaning"].(*contextCleaning)
	if clean.State != "ready" || clean.Text != "CLEANED_CONTEXT_56" {
		t.Fatal(clean.State, clean.Error)
	}
	_, err := w.contextCall(context.Background(), rawJSON(map[string]any{"action": "edit", "source": v["source"], "text": clean.Text}))
	if err == nil {
		t.Fatal("late cleaner overwrote user correction")
	}
	if !strings.Contains(contextTestView(t, w)["text"].(string), "NEW_USER_CORRECTION_56") {
		t.Fatal("correction lost")
	}
}
func TestEyraContextCleaningNativeAdapterReturnsEditableText(t *testing.T) {
	requests := make(chan map[string]any, 1)
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		requests <- body
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"choices": []any{map[string]any{"finish_reason": "stop", "message": map[string]any{"role": "assistant", "content": "白鹭项目\n测试失败，待修复配置文件。"}}}})
	})
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.APIProfiles[0].Adapter = "deepseek"
	s.APIProfiles[0].Model = "deepseek-flash"
	s.APIProfiles[0].Protocol = ProtocolChat
	s.applyPoolProfile()
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestAction(t, w, "edit", map[string]any{"text": "白鹭项目，配置文件缺失，测试失败。"})
	before := contextTestView(t, w)
	contextTestAction(t, w, "clean", map[string]any{"text": "整理待办"})
	select {
	case body := <-requests:
		if f, ok := body["response_format"].(map[string]any); ok && f["type"] != "text" {
			t.Fatalf("cleaner forced structured output: %v", f)
		}
		if tools, _ := body["tools"].([]any); len(tools) != 0 {
			t.Fatal("cleaner exposed tools")
		}
	case <-time.After(5 * time.Second):
		t.Fatal("native cleaning request did not start")
	}
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		v := contextTestView(t, w)
		c := v["cleaning"].(*contextCleaning)
		if c.State == "ready" {
			if c.Text != "白鹭项目\n测试失败，待修复配置文件。" || v["source"] != before["source"] {
				t.Fatal("draft corrupted or applied automatically")
			}
			return
		}
		if c.State == "failed" {
			t.Fatal(c.Error)
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("native cleaner did not return an editable draft")
}

func contextTestAction(t *testing.T, w *Workspace, action string, extra map[string]any) map[string]any {
	t.Helper()
	args := map[string]any{"action": action, "source": contextTestView(t, w)["source"]}
	for k, v := range extra {
		args[k] = v
	}
	r, e := w.contextCall(context.Background(), rawJSON(args))
	if e != nil {
		t.Fatal(action, e)
	}
	return r.(map[string]any)
}
func contextTestTurn(t *testing.T, w *Workspace, text string) {
	t.Helper()
	w.mu.Lock()
	r, e := w.dispatchLocked(WorkspaceMatrix, workspaceID(), text)
	w.mu.Unlock()
	if e != nil {
		t.Fatal(e)
	}
	r, e = w.manager.Wait(context.Background(), w.state.ID, r.ID, 10000)
	if e != nil || r.State != "completed" {
		t.Fatalf("%s: %s %v", r.State, r.Error, e)
	}
}

func TestEyraContextFreshEditRestoreSwitchAndReopen(t *testing.T) {
	var mu sync.Mutex
	var wires []string
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body any
		_ = json.NewDecoder(r.Body).Decode(&body)
		mu.Lock()
		wires = append(wires, string(rawJSON(body)))
		mu.Unlock()
		fixtureAnswer(w, "ctx", "result", nil)
	})
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestTurn(t, w, "OLD_UNWANTED_BEHAVIOUR_56")
	created := contextTestAction(t, w, "new", map[string]any{"title": "隔离会话"})
	oldID := created["sessions"].([]map[string]any)[0]["id"].(string)
	newID := created["session_id"].(string)
	if created["auto_memory"] != false || created["text"] != "" {
		t.Fatalf("new context: %#v", created)
	}
	contextTestTurn(t, w, "FRESH_TASK_56")
	mu.Lock()
	second := wires[len(wires)-1]
	mu.Unlock()
	if strings.Contains(second, "OLD_UNWANTED_BEHAVIOUR_56") || !strings.Contains(second, "FRESH_TASK_56") {
		t.Fatal("old history leaked into new session", second)
	}
	contextTestAction(t, w, "edit", map[string]any{"text": "USER_CORRECTED_CONTEXT_56"})
	contextTestTurn(t, w, "AFTER_EDIT_56")
	mu.Lock()
	edited := wires[len(wires)-1]
	mu.Unlock()
	if strings.Contains(edited, "FRESH_TASK_56") || !strings.Contains(edited, "USER_CORRECTED_CONTEXT_56") {
		t.Fatal("edit did not replace effective context")
	}
	contextTestAction(t, w, "restore", nil)
	if text := contextTestView(t, w)["text"].(string); !strings.Contains(text, "FRESH_TASK_56") || strings.Contains(text, "USER_CORRECTED_CONTEXT_56") {
		t.Fatal("restore", text)
	}
	contextTestAction(t, w, "switch", map[string]any{"id": oldID})
	if !strings.Contains(contextTestView(t, w)["text"].(string), "OLD_UNWANTED_BEHAVIOUR_56") {
		t.Fatal("old session missing")
	}
	contextTestAction(t, w, "switch", map[string]any{"id": newID})
	w.Close()
	reopened := modeWorkspace(t, m.config, dir, HostOS)
	if contextTestView(t, reopened)["session_id"] != newID {
		t.Fatal("session selection not durable")
	}
	contextTestTurn(t, reopened, "AFTER_REOPEN_56")
	mu.Lock()
	last := wires[len(wires)-1]
	mu.Unlock()
	if !strings.Contains(last, "FRESH_TASK_56") || strings.Contains(last, "OLD_UNWANTED_BEHAVIOUR_56") {
		t.Fatal("reopen did not restore selected context")
	}
}

func TestEyraContextVersionConflictAndWriteFailureKeepOriginal(t *testing.T) {
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) { fixtureAnswer(w, "ctx", "result", nil) })
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestAction(t, w, "new", nil)
	contextTestAction(t, w, "edit", map[string]any{"text": "KEEP_ORIGINAL_56"})
	source := contextTestView(t, w)["source"]
	contextTestTurn(t, w, "NEW_WORK_56")
	if _, err := w.contextCall(context.Background(), rawJSON(map[string]any{"action": "edit", "source": source, "text": "STALE"})); err == nil {
		t.Fatal("stale edit accepted")
	}
	file := filepath.Join(w.contextDirectory(), "sessions.json")
	data, err := os.ReadFile(file)
	if err != nil {
		t.Fatal(err)
	}
	if err = os.Rename(file, file+".fixture-backup"); err != nil {
		t.Fatal(err)
	}
	if err = os.Mkdir(file, 0700); err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(filepath.Join(file, "block"), []byte("fixture"), 0600); err != nil {
		t.Fatal(err)
	}
	before := contextTestView(t, w)
	_, err = w.contextCall(context.Background(), rawJSON(map[string]any{"action": "reset", "source": before["source"]}))
	if err == nil {
		t.Fatal("fault did not reject mutation")
	}
	if got := contextTestView(t, w); got["source"] != before["source"] || got["text"] != before["text"] {
		t.Fatal("failed save changed active context")
	}
	if err = os.Remove(filepath.Join(file, "block")); err != nil {
		t.Fatal(err)
	}
	if err = os.Remove(file); err != nil {
		t.Fatal(err)
	}
	if err = os.Rename(file+".fixture-backup", file); err != nil {
		t.Fatal(err)
	}
	after, _ := os.ReadFile(file)
	if string(after) != string(data) {
		t.Fatal("original pointer changed")
	}
}

func TestGroupLongResultCanBeRetrievedThroughActualMemberConversation(t *testing.T) {
	long := strings.Repeat("完整长报告", 5000) + "END_OF_COMPLETE_RESULT_56"
	f := newGroupFixture(t, func(who string, n int) string {
		if who == "jia" {
			return long
		}
		return groupPass
	})
	id := f.group()
	f.must(map[string]any{"action": "group_post", "id": id, "text": "@甲 生成完整报告", "request_id": "full-56"})
	f.settle(id)
	group := f.must(map[string]any{"action": "group", "id": id})
	var member map[string]any
	for _, row := range group["members"].([]map[string]any) {
		if row["name"] == "甲" {
			member = row
			break
		}
	}
	if member == nil {
		t.Fatal("fixture member missing")
	}
	view := f.must(map[string]any{"action": "snapshot", "id": member["session"]})
	if !strings.Contains(string(rawJSON(view)), long) {
		t.Fatal("group advertises a complete result that the actual member conversation cannot retrieve")
	}
}

func TestEyraContextRestoreIncludesMemorySetting(t *testing.T) {
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) { fixtureAnswer(w, "ctx", "result", nil) })
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestAction(t, w, "new", nil)
	contextTestAction(t, w, "edit", map[string]any{"text": "retained", "auto_memory": true})
	contextTestAction(t, w, "reset", nil)
	if v := contextTestAction(t, w, "restore", nil); v["auto_memory"] != true || !strings.Contains(v["text"].(string), "retained") {
		t.Fatal("previous version incomplete", v)
	}
	w.Close()
	w = modeWorkspace(t, m.config, dir, HostOS)
	if v := contextTestView(t, w); v["auto_memory"] != true {
		t.Fatal("restored setting not durable")
	}
}

func TestEyraContextMutationWaitsForRunningTask(t *testing.T) {
	entered, release := make(chan struct{}), make(chan struct{})
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		close(entered)
		<-release
		fixtureAnswer(w, "ctx", "result", nil)
	})
	w := modeWorkspace(t, m.config, dir, HostOS)
	defer close(release)
	w.mu.Lock()
	_, err := w.dispatchLocked(WorkspaceMatrix, workspaceID(), "RUNNING_TASK")
	w.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	select {
	case <-entered:
	case <-time.After(5 * time.Second):
		t.Fatal("no request")
	}
	v := contextTestView(t, w)
	for _, action := range []string{"new", "reset", "edit", "memory", "switch", "restore"} {
		if _, err := w.contextCall(context.Background(), rawJSON(map[string]any{"action": action, "source": v["source"], "text": "replace"})); err == nil {
			t.Fatal("running mutation accepted", action)
		}
	}
}

func TestEyraContextCleaningFailureAndCancellationPreserveOriginal(t *testing.T) {
	for _, kind := range []string{"error", "length", "cancel"} {
		t.Run(kind, func(t *testing.T) {
			entered, release := make(chan struct{}), make(chan struct{})
			m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
				close(entered)
				if kind == "cancel" {
					<-release
				}
				if kind == "error" {
					w.WriteHeader(http.StatusServiceUnavailable)
					return
				}
				_ = json.NewEncoder(w).Encode(map[string]any{"id": "clean", "choices": []any{map[string]any{"index": 0, "finish_reason": "length", "message": map[string]any{"role": "assistant", "content": "INCOMPLETE"}}}})
			})
			w := modeWorkspace(t, m.config, dir, HostOS)
			contextTestAction(t, w, "edit", map[string]any{"text": "ORIGINAL_56"})
			before := contextTestView(t, w)
			contextTestAction(t, w, "clean", nil)
			select {
			case <-entered:
			case <-time.After(5 * time.Second):
				t.Fatal("cleaner not called")
			}
			if kind == "cancel" {
				contextTestAction(t, w, "cancel_clean", nil)
				close(release)
			}
			deadline := time.Now().Add(5 * time.Second)
			for time.Now().Before(deadline) {
				c := contextTestView(t, w)["cleaning"].(*contextCleaning)
				if c.State != "running" {
					break
				}
				time.Sleep(10 * time.Millisecond)
			}
			after := contextTestView(t, w)
			clean := after["cleaning"].(*contextCleaning)
			want := "failed"
			if kind == "cancel" {
				want = "cancelled"
			}
			if clean.State != want || clean.Text != "" || after["text"] != before["text"] || after["source"] != before["source"] {
				t.Fatal("original not preserved", clean.State, clean.Error)
			}
		})
	}
}

func TestManualCompactPreservesPlanBlocksPumpRaceAndEnforcesShrinkAndPAC(t *testing.T) {
	// A real compact request carries its source digest in the last user input.
	// A tool-free request alone does not distinguish compaction from a pump turn.
	compactSummary := func(req *http.Request) (CompactSummary, bool) {
		var body struct {
			Input []struct{ Content json.RawMessage }
			Tools []json.RawMessage
		}
		var input string
		var source struct {
			Digest string `json:"source_digest"`
		}
		if json.NewDecoder(req.Body).Decode(&body) != nil || len(body.Tools) != 0 || len(body.Input) == 0 ||
			json.Unmarshal(body.Input[len(body.Input)-1].Content, &input) != nil ||
			json.Unmarshal([]byte(input), &source) != nil || source.Digest == "" {
			return CompactSummary{}, false
		}
		return CompactSummary{
			SourceDigest: source.Digest, Goals: []string{"Ship Wave 30 safely"},
			Constraints: []string{}, Decisions: []string{}, Progress: []string{"step1"},
			CriticalFacts: []string{"kept"}, OpenTasks: []string{"step2"},
			NextSteps: []string{"continue"}, Uncertainties: []string{},
		}, true
	}
	t.Run("preserves_plan_and_blocks_pump_dispatch_during_manual_compact", func(t *testing.T) {
		entered, release := make(chan struct{}), make(chan struct{})
		var compactOnce sync.Once
		var nonCompactCalls int
		var mu sync.Mutex
		m, dir := matrixTestManager(t, func(rw http.ResponseWriter, req *http.Request) {
			if summary, ok := compactSummary(req); ok {
				compactOnce.Do(func() { close(entered) })
				select {
				case <-release:
				case <-req.Context().Done():
					return
				}
				fixtureAnswer(rw, "compact", string(rawJSON(summary)), nil)
				return
			}
			mu.Lock()
			nonCompactCalls++
			mu.Unlock()
			fixtureAnswer(rw, "turn", "unexpected concurrent turn", nil)
		})
		host, w := workspaceCompactHost(t, m.config, dir, HostOS, "")
		var releaseOnce sync.Once
		unblock := func() { releaseOnce.Do(func() { close(release) }) }
		defer unblock()
		contextTestAction(t, w, "new", map[string]any{"title": "manual-compact-race"})
		// Seed archive with verbose conversation (>500 tokens) + active PlanState.
		w.mu.Lock()
		a, err := w.contextArchiveLocked()
		w.mu.Unlock()
		if err != nil {
			t.Fatal(err)
		}
		longBody := strings.Repeat("detailed discussion about architecture and context preservation. ", 60)
		if err := a.Append("message", Message{Role: RoleUser, Content: "Task: " + longBody}); err != nil {
			t.Fatal(err)
		}
		if err := a.Append("message", Message{Role: RoleAssistant, Content: "Analysis: " + longBody}); err != nil {
			t.Fatal(err)
		}
		// Session recovery reconstructs the plan from persisted update_plan receipts.
		engine := &PlanEngine{}
		call := ToolCall{ID: "plan-wave30", Function: FunctionCall{Name: "update_plan", Arguments: string(rawJSON(samplePlanUpdate()))}}
		reply := Message{Role: RoleAssistant, ResponseID: "wave30", ToolCalls: []ToolCall{call}}
		if _, err := ExecutePlanTools(engine, reply, "wave30", func(turn ToolTurn) error {
			return a.Append("tool_turn", turn)
		}); err != nil {
			t.Fatal(err)
		}
		if engine.State == nil || engine.State.ID == "" || engine.State.Status != "active" {
			t.Fatalf("fixture failed to create an active plan: %+v", engine.State)
		}

		res, err := w.contextCall(context.Background(), rawJSON(map[string]any{"action": "compact"}))
		if err != nil {
			t.Fatalf("compact call failed: %v", err)
		}
		if res.(map[string]any)["started"] != true {
			t.Fatalf("expected manual compact to start, got %+v", res)
		}
		select {
		case <-entered:
		case <-time.After(10 * time.Second):
			t.Fatal("manual compact did not call model")
		}
		if v, err := host.freezeForUpdate(true); err != nil || v.(map[string]any)["idle"] != false {
			t.Fatal("update took ownership while the checkpoint was in flight", v, err)
		}
		if _, err := w.contextCall(context.Background(), rawJSON(map[string]any{"action": "clean"})); err == nil {
			t.Fatal("manual compaction overlapped context cleaning")
		}
		// A parked background wakeup keeps its request id across pump ticks.
		wakeup := "non-user-concurrent-" + workspaceID()
		w.mu.Lock()
		_, dispatchErr := w.dispatchLocked(WorkspaceMatrix, wakeup, "background wakeup")
		retired := workspaceMessage{ID: "manual-retired", From: "user", To: WorkspaceMatrix, State: "completed"}
		w.retiredMessages = map[string]workspaceRetiredMessage{retired.ID: {Message: retired, TextHash: attachmentMessageHash("saved", nil)}}
		prior, priorErr := w.enqueueAttachmentsLocked("user", WorkspaceMatrix, retired.ID, "saved", "queued", "", nil)
		_, newErr := w.enqueueAttachmentsLocked("user", WorkspaceMatrix, "manual-fresh", "new", "queued", "", nil)
		w.state.Messages = append(w.state.Messages, workspaceMessage{
			ID:    wakeup,
			From:  "system",
			To:    WorkspaceMatrix,
			Text:  "background wakeup during manual compact",
			State: "queued",
			At:    time.Now().UTC().Format(time.RFC3339Nano),
		})
		w.mu.Unlock()
		if dispatchErr != errAgentFinishing || priorErr != nil || prior.State != "completed" {
			t.Fatalf("dispatch=%v, previous receipt=%s err=%v", dispatchErr, prior.State, priorErr)
		}
		if rejection, ok := newErr.(*composerSendRejection); !ok || rejection.RequestID != "manual-fresh" || rejection.Code != "not_admitted" {
			t.Fatalf("unexpected disposition for a new draft: %v", newErr)
		}
		time.Sleep(350 * time.Millisecond)
		mu.Lock()
		duringCalls := nonCompactCalls
		mu.Unlock()
		if duringCalls != 0 {
			t.Fatalf("pump dispatched %d concurrent WorkspaceMatrix turns during manual compaction", duringCalls)
		}
		w.mu.Lock()
		queued := false
		for i, msg := range w.state.Messages {
			if msg.ID == wakeup {
				queued = msg.State == "queued"
				w.state.Messages = append(w.state.Messages[:i], w.state.Messages[i+1:]...)
				break
			}
		}
		w.mu.Unlock()
		if !queued {
			t.Fatal("queued wakeup was consumed or failed during manual compaction")
		}
		unblock()

		deadline := time.Now().Add(10 * time.Second)
		for time.Now().Before(deadline) {
			w.mu.Lock()
			inFlight := w.manualCompactID != ""
			w.mu.Unlock()
			if !inFlight {
				break
			}
			time.Sleep(15 * time.Millisecond)
		}
		restored, err := a.read()
		if err != nil {
			t.Fatal(err)
		}
		if restored.Checkpoint == nil {
			t.Fatal("expected checkpoint to be committed after manual compaction")
		}
		if restored.Checkpoint.Plan == nil || string(rawJSON(restored.Checkpoint.Plan)) != string(rawJSON(engine.State)) {
			t.Fatalf("manual compaction wiped active PlanState: %+v", restored.Checkpoint.Plan)
		}
		if v, err := host.freezeForUpdate(true); err != nil || v.(map[string]any)["idle"] != true {
			t.Fatal("update still blocked after the checkpoint was committed", v, err)
		}
		if _, err := host.freezeForUpdate(false); err != nil {
			t.Fatal(err)
		}
	})

	t.Run("skips_non_reducing_summary_and_protects_pac_chain", func(t *testing.T) {
		answered := make(chan struct{}, 1)
		m, dir := matrixTestManager(t, func(rw http.ResponseWriter, req *http.Request) {
			bloated, ok := compactSummary(req)
			if !ok {
				t.Error("expected a compact request with a source digest")
				http.Error(rw, "invalid compact request", http.StatusBadRequest)
				return
			}
			bloated.Goals = []string{strings.Repeat("very verbose bloated summary text ", 80)}
			fixtureAnswer(rw, "compact-bloat", string(rawJSON(bloated)), nil)
			select {
			case answered <- struct{}{}:
			default:
			}
		})
		w := modeWorkspace(t, m.config, dir, HostOS)
		contextTestAction(t, w, "new", map[string]any{"title": "manual-compact-shrink-pac"})
		w.mu.Lock()
		a, err := w.contextArchiveLocked()
		w.mu.Unlock()
		if err != nil {
			t.Fatal(err)
		}
		if err := a.Append("message", Message{Role: RoleUser, Content: "hi"}); err != nil {
			t.Fatal(err)
		}
		if err := a.Append("message", Message{Role: RoleAssistant, Content: "hello"}); err != nil {
			t.Fatal(err)
		}
		if _, err := w.contextCall(context.Background(), rawJSON(map[string]any{"action": "compact"})); err != nil {
			t.Fatal(err)
		}
		deadline := time.Now().Add(10 * time.Second)
		for time.Now().Before(deadline) {
			w.mu.Lock()
			inFlight := w.manualCompactID != ""
			w.mu.Unlock()
			if !inFlight {
				break
			}
			time.Sleep(15 * time.Millisecond)
		}
		restored, err := a.read()
		if err != nil {
			t.Fatal(err)
		}
		select {
		case <-answered:
		default:
			t.Fatal("manual compaction skipped without exercising a non-reducing summary")
		}
		if restored.Checkpoint != nil {
			t.Fatalf("non-reducing manual compaction should have been skipped, but committed checkpoint: %+v", restored.Checkpoint.Compression)
		}
		if restored.Compaction == nil || restored.Compaction.State != "skipped" || restored.Compaction.Code != "NOT_SMALLER" {
			t.Fatalf("expected compaction state=skipped, got %+v", restored.Compaction)
		}

		// PAC chain protection: if archive has a PAC checkpoint (Packet != "") and memory service is off,
		// manual compact must refuse instead of overwriting Packet with "".
		if err := a.Append("checkpoint", &Checkpoint{First: 0, Covered: 1, Packet: "pac-seg-1", PacketText: "sealed summary"}); err != nil {
			t.Fatal(err)
		}
		if err := a.Append("message", Message{Role: RoleUser, Content: "more work"}); err != nil {
			t.Fatal(err)
		}
		if err := a.Append("message", Message{Role: RoleAssistant, Content: "done work"}); err != nil {
			t.Fatal(err)
		}
		if _, err := w.contextCall(context.Background(), rawJSON(map[string]any{"action": "compact"})); err == nil {
			t.Fatal("expected manual compaction to reject overwriting PAC checkpoint when PAC memory is unavailable")
		}
		restoredAfter, err := a.read()
		if err != nil {
			t.Fatal(err)
		}
		if restoredAfter.Checkpoint == nil || restoredAfter.Checkpoint.Packet != "pac-seg-1" {
			t.Fatalf("PAC checkpoint was corrupted: %+v", restoredAfter.Checkpoint)
		}
	})
}

func TestManualCompactPACSealAndRecovery(t *testing.T) {
	for _, scenario := range []string{"seal", "recover", "not_smaller", "structured_to_pac"} {
		t.Run(scenario, func(t *testing.T) {
			const task = "Check the draft and leave publication pending."
			const marker = "MANUAL_PAC_ORIGINAL"
			const decision = "DECISION_703_KEEP_DRAFT_PRIVATE"
			const older = "先核对初稿，保留所有批注。"
			const correction = "更正：只核对第二稿。\n不要代我发布。"
			const oldReply = "COVERED_ASSISTANT_BODY_703"
			bridge := scenario == "structured_to_pac"
			reply := marker + strings.Repeat(" checked the draft in staging.", 160)
			summary := "草稿已经核对，发布仍待用户确认。"
			if bridge {
				summary += decision
			}
			if scenario == "not_smaller" {
				reply = marker
				summary = strings.Repeat(summary, 180)
			}
			var mu sync.Mutex
			calls := 0
			m, dir := memoryTestManager(t, func(rw http.ResponseWriter, req *http.Request) {
				var body struct {
					Input, Tools []json.RawMessage
					Instructions json.RawMessage
				}
				if err := json.NewDecoder(req.Body).Decode(&body); err != nil {
					t.Error(err)
				}
				mu.Lock()
				calls++
				n := calls
				mu.Unlock()
				if n == 1 {
					fixtureAnswer(rw, "work", reply, nil)
					return
				}
				if scenario == "recover" || n != 2 || len(body.Tools) != 0 ||
					!strings.Contains(string(rawJSON(body.Input)), marker) || len(body.Input) == 0 ||
					!strings.Contains(string(body.Input[len(body.Input)-1]), "【工作上下文封存】") {
					t.Error("unexpected model request during manual PAC compaction")
				}
				if bridge {
					wire := string(body.Instructions) + string(rawJSON(body.Input))
					if !strings.Contains(wire, decision) || strings.Contains(wire, oldReply) {
						t.Error("PAC request must carry the previous decision without replaying covered messages")
						fixtureAnswer(rw, "missing-decision", "缺少上次决策。", nil)
						return
					}
				}
				fixtureAnswer(rw, "seal", summary, nil)
			})
			w := modeWorkspace(t, m.config, dir, HostOS)
			w.service = NewSettingsService(m.config)
			t.Cleanup(w.service.Close)
			defer w.Close()
			contextTestAction(t, w, "new", map[string]any{"auto_memory": true})
			first := 0
			var exactPlan string
			if bridge {
				// Only the structured checkpoint contains the decision. Use the real
				// migration path, then let the next foreground turn bind its own agent.
				contextTestAction(t, w, "provider", map[string]any{"provider": legacyContextProvider(false)})
				w.mu.Lock()
				a, err := w.contextArchiveLocked()
				w.mu.Unlock()
				if err != nil {
					t.Fatal(err)
				}
				for _, msg := range []Message{{Role: RoleUser, Content: older}, {Role: RoleAssistant, Content: oldReply}, {Role: RoleUser, Content: correction}} {
					if err := a.Append("message", msg); err != nil {
						t.Fatal(err)
					}
				}
				engine := &PlanEngine{}
				call := ToolCall{ID: "bridge-plan", Function: FunctionCall{Name: "update_plan", Arguments: string(rawJSON(samplePlanUpdate()))}}
				_, err = ExecutePlanTools(engine, Message{Role: RoleAssistant, ToolCalls: []ToolCall{call}}, "bridge-turn",
					func(turn ToolTurn) error { return a.Append("tool_turn", turn) })
				if err != nil || engine.State == nil || engine.State.Status != "active" {
					t.Fatal("could not seed active plan", err)
				}
				history, err := a.read()
				if err != nil {
					t.Fatal(err)
				}
				first = len(history.Messages)
				exactPlan = string(rawJSON(engine.State))
				old := &Checkpoint{Covered: first, Plan: ClonePlan(engine.State), LastUser: correction, RecentUsers: []string{older},
					Summary: CompactSummary{Goals: []string{"Review the draft"}, Decisions: []string{decision}}}
				if err := a.Append("checkpoint", old); err != nil {
					t.Fatal(err)
				}
				contextTestAction(t, w, "provider", map[string]any{"provider": legacyContextProvider(true)})
			}
			contextTestTurn(t, w, task)
			w.mu.Lock()
			agent := w.state.Roles[WorkspaceMatrix]
			w.mu.Unlock()
			_, before := workspaceCompactArchive(t, w, agent)
			if agent == "" || len(before.Messages)-first < 2 || !bridge && before.Checkpoint != nil {
				t.Fatal("expected an uncompressed foreground turn")
			}
			if bridge && (before.Checkpoint == nil || before.Checkpoint.Covered != first ||
				!strings.Contains(before.Checkpoint.Message().Content, decision) || strings.Contains(string(rawJSON(before.Messages)), decision) ||
				string(rawJSON(before.Plan.State)) != exactPlan) {
				t.Fatal("migration did not preserve a decision exclusive to the old summary and the active plan")
			}
			ctx := context.Background()
			var prior string
			if scenario == "recover" {
				// Simulate a durable seal before the archive checkpoint was written.
				var err error
				prior, err = w.sealPAC(ctx, agent, before.Messages, 0, len(before.Messages), "工作上下文检查点", summary, "草稿")
				if err != nil || prior == "" {
					t.Fatal("could not seed the pending seal", err)
				}
			}
			started := contextTestAction(t, w, "compact", nil)
			if started["started"] != true {
				t.Fatal("manual compaction did not start", started)
			}
			waitTrue(t, "manual PAC compaction did not finish", func() bool {
				w.mu.Lock()
				defer w.mu.Unlock()
				return w.manualCompactID == ""
			})
			_, after := workspaceCompactArchive(t, w, agent)
			snap, err := w.readPAC(ctx)
			if err != nil || string(rawJSON(after.Messages)) != string(rawJSON(before.Messages)) {
				t.Fatal("PAC unavailable or archive originals changed", err)
			}
			mu.Lock()
			got := calls
			mu.Unlock()
			want := 2
			if scenario == "recover" {
				want = 1
			}
			state := after.Compaction
			if got != want || state == nil || state.RequestID != started["compaction"].(*CompactionState).RequestID {
				t.Fatalf("calls=%d want=%d compaction=%+v", got, want, state)
			}
			cp := after.Checkpoint
			if scenario == "not_smaller" {
				if cp != nil || len(snap.Packets) != 0 || state.State != "skipped" || state.Code != "NOT_SMALLER" {
					t.Fatalf("non-reducing summary changed PAC: packets=%d state=%+v", len(snap.Packets), state)
				}
				return
			}
			if cp == nil || cp.First != first || cp.Covered != len(before.Messages) || cp.LastUser != task ||
				cp.Compression == nil || cp.Compression.AfterTokens >= cp.Compression.BeforeTokens ||
				state.State != "completed" || state.Packet != cp.Packet || cp.Packet == "" || cp.PacketText != summary ||
				len(snap.Packets) != 1 || snap.Packets[0].ID != cp.Packet || snap.Packets[0].Content != summary ||
				prior != "" && prior != cp.Packet {
				t.Fatalf("manual PAC checkpoint disagrees with stored seal: packets=%d state=%+v", len(snap.Packets), state)
			}
			if bridge && (string(rawJSON(cp.Plan)) != exactPlan || len(cp.RecentUsers) != 2 ||
				cp.RecentUsers[0] != older || cp.RecentUsers[1] != correction) {
				t.Fatal("PAC checkpoint lost the exact plan or changed previous user instructions")
			}
			recovered, err := w.recoverPAC(ctx, agent, before.Messages, before.Checkpoint, before.Plan.State)
			if err != nil || recovered == nil || recovered.Packet != cp.Packet || recovered.Covered != cp.Covered ||
				recovered.First != first || recovered.LastUser != cp.LastUser || string(rawJSON(recovered.RecentUsers)) != string(rawJSON(cp.RecentUsers)) ||
				string(rawJSON(recovered.Plan)) != string(rawJSON(cp.Plan)) {
				t.Fatal("could not recover the seal from its original messages", err)
			}
		})
	}
}

func TestManualCompactRejectsOversizedFirstToolBatch(t *testing.T) {
	checkManualCompactInputWindow(t, false)
}

func TestManualCompactKeepsOversizedToolTail(t *testing.T) {
	checkManualCompactInputWindow(t, true)
}

func checkManualCompactInputWindow(t *testing.T, withPrefix bool) {
	t.Helper()
	var mu sync.Mutex
	var requests []string
	m, dir := matrixTestManager(t, func(rw http.ResponseWriter, req *http.Request) {
		var body struct{ Input []struct{ Content string } }
		var input string
		if json.NewDecoder(req.Body).Decode(&body) == nil && len(body.Input) > 0 {
			input = body.Input[len(body.Input)-1].Content
		}
		mu.Lock()
		requests = append(requests, input)
		mu.Unlock()
		var source struct {
			Digest string `json:"source_digest"`
		}
		if json.Unmarshal([]byte(input), &source) != nil || source.Digest == "" {
			http.Error(rw, "missing compact source", http.StatusBadRequest)
			return
		}
		summary := CompactSummary{
			SourceDigest: source.Digest, Goals: []string{"retain notes"},
			Constraints: []string{}, Decisions: []string{}, Progress: []string{"notes reviewed"},
			CriticalFacts: []string{}, OpenTasks: []string{}, NextSteps: []string{}, Uncertainties: []string{},
		}
		fixtureAnswer(rw, "compact-window", string(rawJSON(summary)), nil)
	})
	const window = 32768
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.APIProfiles[0].ContextOverride = window
	s.APIProfiles[0].CompactPreset = "window"
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestAction(t, w, "new", map[string]any{"title": "manual-compact-window"})
	w.mu.Lock()
	a, archiveErr := w.contextArchiveLocked()
	_, settings, err := w.modelSettingsLocked(WorkspaceMatrix)
	w.mu.Unlock()
	if archiveErr != nil || err != nil {
		t.Fatalf("archive=%v settings=%v", archiveErr, err)
	}
	budget := compactionSettings(settings).ContextBudget()
	limit := budget.InputLimit()
	if budget.Window != window || limit <= 0 {
		t.Fatalf("unexpected summary budget: %+v", budget)
	}

	var prefix []Message
	result := strings.Repeat("oversized result ", window/4)
	if withPrefix {
		prefix = []Message{
			{Role: RoleUser, Content: "Review the notes."},
			{Role: RoleAssistant, Content: strings.Repeat("Reviewed the migration notes. ", 320)},
		}
		// The plain messages fit, but escaping the transcript in the actual
		// summary request pushes the final receipt over the input limit.
		result = strings.Repeat(`"`, limit*9/10)
	}
	history := append(prefix,
		Message{Role: RoleUser, Content: "Compare both tool results."},
		Message{Role: RoleAssistant, ToolCalls: []ToolCall{
			{ID: "window-a", Type: "function", Function: FunctionCall{Name: "toolbox", Arguments: "{}"}},
			{ID: "window-b", Type: "function", Function: FunctionCall{Name: "toolbox", Arguments: "{}"}},
		}},
		Message{Role: RoleTool, ToolCallID: "window-b", Content: "second finished first"},
		Message{Role: RoleTool, ToolCallID: "window-a", Content: result},
	)
	for _, msg := range history {
		if err := a.Append("message", msg); err != nil {
			t.Fatal(err)
		}
	}
	before, err := a.read()
	if err != nil {
		t.Fatal(err)
	}
	if before.Checkpoint != nil || len(before.Messages) != len(history) {
		t.Fatal("unexpected initial archive")
	}
	// Measure locally. The cheaper incomplete parallel batch must never go
	// to the model, even though all but its last receipt would fit.
	measure := func(messages []Message) (int, string) {
		t.Helper()
		var cost int
		var source string
		_, _ = Compact(context.Background(), nil, messages, func(_ context.Context, input []Message) (Message, string, error) {
			cost = EstimateMessages(input)
			source = input[len(input)-1].Content
			return Message{}, "", context.Canceled
		})
		if cost == 0 || source == "" {
			t.Fatal("missing structured summary projection")
		}
		return cost, source
	}
	all := before.Messages
	full, _ := measure(all)
	partial, _ := measure(all[:len(all)-1])
	if full <= limit || partial > limit || CompactWorkCut(all[:len(all)-1], 1, true) != len(prefix) {
		t.Fatalf("invalid tool boundary fixture: full=%d partial=%d limit=%d", full, partial, limit)
	}
	var want string
	if withPrefix {
		if EstimateMessages(all) > limit {
			t.Fatal("expected only the encoded summary to exceed the limit")
		}
		_, want = measure(all[:len(prefix)])
	}
	_, startErr := w.contextCall(context.Background(), rawJSON(map[string]any{"action": "compact"}))
	if withPrefix && startErr != nil {
		t.Fatal(startErr)
	}
	deadline := time.Now().Add(10 * time.Second)
	for {
		w.mu.Lock()
		busy := w.manualCompactID != ""
		w.mu.Unlock()
		if !busy {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("manual compaction did not finish")
		}
		time.Sleep(15 * time.Millisecond)
	}
	after, err := a.read()
	if err != nil {
		t.Fatal(err)
	}
	if string(rawJSON(after.Messages)) != string(rawJSON(all)) || compactionPending(after.Compaction) {
		t.Fatal("manual compaction changed originals or left a pending operation")
	}
	mu.Lock()
	defer mu.Unlock()
	if !withPrefix {
		// Both immediate refusal and asynchronous termination are valid.
		if len(requests) != 0 || after.Checkpoint != nil {
			t.Fatalf("oversized first batch: calls=%d checkpoint=%t", len(requests), after.Checkpoint != nil)
		}
		return
	}
	if len(requests) != 1 || requests[0] != want {
		t.Fatalf("expected exactly the complete prefix in one summary request, calls=%d", len(requests))
	}
	cp := after.Checkpoint
	if cp == nil || cp.First != 0 || cp.Covered != len(prefix) || cp.LastUser != prefix[0].Content {
		t.Fatal("checkpoint did not leave the entire tool turn uncovered")
	}
	if cp.Compression == nil || cp.Compression.BeforeTokens != compactSourceTokens(nil, all[:len(prefix)]) {
		t.Fatal("compression accounting included the uncompressed tail")
	}
}

func TestManualPACCompactionIncludesPriorCheckpointInBeforeTokens(t *testing.T) {
	var mu sync.Mutex
	calls := 0
	m, dir := memoryTestManager(t, func(rw http.ResponseWriter, req *http.Request) {
		mu.Lock()
		calls++
		n := calls
		mu.Unlock()
		if n == 1 {
			fixtureAnswer(rw, "turn", "NEW_BATCH_BODY "+strings.Repeat("checked staging step ", 180), nil)
			return
		}
		fixtureAnswer(rw, "pac", "精简PAC摘要：已完成本轮检查，保留既有历史。", nil)
	})
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.MemoryEnabled = true
	s.CompactPercent = 0
	zero := 0
	for i := range s.APIProfiles {
		s.APIProfiles[i].CompactAtTokens = &zero
	}
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	w := modeWorkspace(t, m.config, dir, HostOS)
	w.service = NewSettingsService(m.config)
	t.Cleanup(w.service.Close)
	contextTestAction(t, w, "new", map[string]any{"auto_memory": true})
	contextTestAction(t, w, "provider", map[string]any{"provider": legacyContextProvider(true)})

	w.mu.Lock()
	a, err := w.contextArchiveLocked()
	w.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	// Seed a prior PAC checkpoint whose inherited RecentUsers is larger than the new turn batch.
	var priorUsers []string
	for i := 0; i < 12; i++ {
		priorUsers = append(priorUsers, fmt.Sprintf("既有用户要求%d：%s", i, strings.Repeat("保留细节规则与边界约束。", 25)))
	}
	if err := a.Append("message", Message{Role: RoleUser, Content: priorUsers[0]}); err != nil {
		t.Fatal(err)
	}
	if err := a.Append("message", Message{Role: RoleAssistant, Content: "prior reply"}); err != nil {
		t.Fatal(err)
	}
	oldCP := &Checkpoint{
		Covered:     2,
		Packet:      "pac_prior_seed_001",
		LastUser:    priorUsers[len(priorUsers)-1],
		RecentUsers: priorUsers[:len(priorUsers)-1],
		PacketText:  "既有进度摘要",
	}
	if err := a.Append("checkpoint", oldCP); err != nil {
		t.Fatal(err)
	}

	contextTestTurn(t, w, "继续完成下一轮精简压缩。")
	w.mu.Lock()
	agent := w.state.Roles[WorkspaceMatrix]
	w.mu.Unlock()
	_, before := workspaceCompactArchive(t, w, agent)
	batch := before.Messages[before.Checkpoint.Covered:]
	wantBefore := compactSourceTokens(before.Checkpoint, batch)
	if EstimateMessages(batch) >= EstimateMessages([]Message{before.Checkpoint.Message()}) {
		t.Fatalf("fixture requires prior checkpoint >= new batch: batch=%d prior=%d", EstimateMessages(batch), EstimateMessages([]Message{before.Checkpoint.Message()}))
	}

	if _, err := w.contextCall(context.Background(), rawJSON(map[string]any{"action": "compact"})); err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(10 * time.Second)
	for {
		w.mu.Lock()
		busy := w.manualCompactID != ""
		w.mu.Unlock()
		if !busy {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("manual PAC compaction timed out")
		}
		time.Sleep(15 * time.Millisecond)
	}
	_, after := workspaceCompactArchive(t, w, agent)
	if after.Compaction == nil || after.Compaction.State != "completed" {
		t.Fatalf("manual PAC compaction spuriously failed instead of completing: %+v", after.Compaction)
	}
	if after.Checkpoint == nil || after.Checkpoint.Covered != len(before.Messages) {
		t.Fatalf("new PAC checkpoint not committed: %+v", after.Checkpoint)
	}
	if after.Checkpoint.Compression == nil || after.Checkpoint.Compression.BeforeTokens != wantBefore {
		t.Fatalf("BeforeTokens=%v, want %d (including prior checkpoint)", after.Checkpoint.Compression, wantBefore)
	}
}
