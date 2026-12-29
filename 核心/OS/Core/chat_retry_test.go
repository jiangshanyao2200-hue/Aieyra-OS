// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestChatRetryUsesOneOriginalInputAndOneExecution
// Impact: python -B scripts/code-atlas.py show Core/chat_retry_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"sync/atomic"
	"testing"
)

func TestChatRetryUsesOneOriginalInputAndOneExecution(t *testing.T) {
	var requests atomic.Int32
	bodies := make(chan []Message, 2)
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Input []Message `json:"input"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		select {
		case bodies <- body.Input:
		default:
		}
		if requests.Add(1) == 1 {
			w.Header().Set("Retry-After", "90")
			http.Error(w, "fixture unavailable", http.StatusServiceUnavailable)
			return
		}
		fixtureAnswer(w, "retry", "done", nil)
	})
	ctx := context.Background()
	const original = "Exact original input."
	r, err := m.Create(ctx, testMatrixOwner, AgentSpec{RequestID: "original", ModelID: "local-model", Task: original, Workdir: dir, MaxRequests: 4})
	if err != nil {
		t.Fatal(err)
	}
	r, err = m.Wait(ctx, testMatrixOwner, r.ID, 10000)
	if err != nil || r.State != "failed" || r.Failure == nil || !r.Failure.Retryable {
		t.Fatalf("initial failure: %#v %v", r, err)
	}
	request := chatRetryRequest{Generation: r.Generation}
	for range 2 {
		if _, err := m.retryChat(testMatrixOwner, r.ID, request, nil); err != nil {
			t.Fatal(err)
		}
	}
	final, err := m.Wait(ctx, testMatrixOwner, r.ID, 10000)
	if err != nil || final.State != "completed" || final.Generation != r.Generation ||
		final.ChatRetryAttempt != 1 || len(final.Turns) != 1 || final.Turns["original"] != original || requests.Load() != 2 {
		t.Fatalf("retry result: %#v requests=%d %v", final, requests.Load(), err)
	}
	for range 2 {
		body := <-bodies
		if !slices.ContainsFunc(body, func(m Message) bool { return m.Role == RoleUser && m.Content == original }) {
			t.Fatalf("missing original input: %#v", body)
		}
		count := 0
		for _, m := range body {
			if m.Role == RoleUser && m.Content == original {
				count++
			}
		}
		if count != 1 {
			t.Fatalf("original input count = %d", count)
		}
	}
}

func TestWorkspaceRetryChatBlockedDuringManualCompactionAndContextClean(t *testing.T) {
	var requests atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		if requests.Add(1) == 1 {
			w.Header().Set("Retry-After", "90")
			http.Error(w, "fixture unavailable", http.StatusServiceUnavailable)
			return
		}
		fixtureAnswer(w, "retry-ok", "done", nil)
	})
	ctx := context.Background()
	r, err := m.Create(ctx, testMatrixOwner, AgentSpec{RequestID: "orig", ModelID: "local-model", Task: "hello", Workdir: dir, MaxRequests: 4})
	if err != nil {
		t.Fatal(err)
	}
	r, err = m.Wait(ctx, testMatrixOwner, r.ID, 10000)
	if err != nil || r.State != "failed" || r.Failure == nil || !r.Failure.Retryable {
		t.Fatalf("expected retryable failure: %#v %v", r, err)
	}
	w := &Workspace{
		manager: m,
		config:  m.config,
		dir:     dir,
		live:    map[string]WorkspaceLive{},
		state:   workspaceState{ID: testMatrixOwner, Roles: map[string]string{WorkspaceMatrix: r.ID}},
	}
	payload := rawJSON(chatRetryRequest{ID: r.ID, SessionID: testMatrixOwner, Generation: r.Generation})

	// 1) Blocked while manual compaction is active
	w.manualCompactID = "compact-inflight"
	if _, err := w.retryChat(payload); err == nil {
		t.Fatal("retryChat must reject while manual compaction is active")
	}
	w.manualCompactID = ""

	// 2) Blocked while context clean is running
	w.contextClean = &contextCleaning{State: "running"}
	if _, err := w.retryChat(payload); err == nil {
		t.Fatal("retryChat must reject while context clean is running")
	}
	w.contextClean = nil
	if requests.Load() != 1 {
		t.Fatalf("blocked retries must not invoke provider, got requests=%d", requests.Load())
	}

	// 3) Succeeds once compaction/clean guards clear
	if _, err := w.retryChat(payload); err != nil {
		t.Fatalf("retryChat after guards clear failed: %v", err)
	}
	final, err := m.Wait(ctx, testMatrixOwner, r.ID, 10000)
	if err != nil || final.State != "completed" || requests.Load() != 2 {
		t.Fatalf("retry did not complete cleanly: %#v requests=%d %v", final, requests.Load(), err)
	}
}

func TestConversationReportsRejectsNonDirectoryReportPath(t *testing.T) {
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		fixtureAnswer(w, "ok", "hi", nil)
	})
	id := workspaceID()
	m.mu.Lock()
	m.jobs[id] = &agentJob{record: AgentRecord{ID: id, Parent: m.owner, Spec: AgentSpec{Kind: "conversation"}}}
	m.mu.Unlock()
	w, err := m.conversationReportScope(id)
	if err != nil {
		t.Fatal(err)
	}
	rdir := w.reportDirectory()
	if err := os.MkdirAll(filepath.Dir(rdir), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(rdir, []byte("not-a-dir"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := m.conversationReports(id); err == nil {
		t.Fatal("conversationReports accepted non-directory report path")
	}
}

func TestChatRetryEnforcesSingleWorkspaceObserverMutexAndResetsRunStarted(t *testing.T) {
	var requests atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		if requests.Add(1) == 1 {
			w.Header().Set("Retry-After", "90")
			http.Error(w, "fixture unavailable", http.StatusServiceUnavailable)
			return
		}
		fixtureAnswer(w, "retry-ok", "done", nil)
	})
	ctx := context.Background()
	r, err := m.Create(ctx, testMatrixOwner, AgentSpec{RequestID: "program/workspace/pair/project-a", ProfileID: programContactID("workspace"), ModelID: "local-model", Task: "observe a", Workdir: dir, MaxRequests: 4})
	if err != nil {
		t.Fatal(err)
	}
	r, err = m.Wait(ctx, testMatrixOwner, r.ID, 10000)
	if err != nil || r.State != "failed" || r.Failure == nil || !r.Failure.Retryable {
		t.Fatalf("expected retryable failure: %#v %v", r, err)
	}
	// Inject a live sibling workspace observer and stale runStarted timestamp.
	otherID := workspaceID()
	m.mu.Lock()
	m.jobs[otherID] = &agentJob{record: AgentRecord{ID: otherID, Parent: testMatrixOwner, State: "running", Spec: AgentSpec{RequestID: "program/workspace/pair/project-b", ProfileID: programContactID("workspace")}}}
	m.jobs[r.ID].runStarted.Store(123456)
	m.jobs[r.ID].runCheckpointStart = 123456
	m.mu.Unlock()

	if _, err := m.retryChat(testMatrixOwner, r.ID, chatRetryRequest{Generation: r.Generation}, nil); err == nil {
		t.Fatal("retryChat bypassed single workspace observer mutex")
	}
	// Clear sibling observer; retry must succeed and clear stale runStarted before launch.
	m.mu.Lock()
	delete(m.jobs, otherID)
	m.mu.Unlock()
	if _, err := m.retryChat(testMatrixOwner, r.ID, chatRetryRequest{Generation: r.Generation}, nil); err != nil {
		t.Fatalf("retryChat failed after sibling cleared: %v", err)
	}
	final, err := m.Wait(ctx, testMatrixOwner, r.ID, 10000)
	if err != nil || final.State != "completed" || requests.Load() != 2 {
		t.Fatalf("retry did not complete: %#v requests=%d %v", final, requests.Load(), err)
	}
	m.mu.Lock()
	cpStart := m.jobs[r.ID].runCheckpointStart
	m.mu.Unlock()
	if cpStart == 123456 {
		t.Fatal("retryChat retained stale runCheckpointStart from prior failed attempt")
	}
}
