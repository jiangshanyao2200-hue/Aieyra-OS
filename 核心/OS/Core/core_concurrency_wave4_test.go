package CORE

import (
	"context"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestCoreConcurrencyWave4OrchestrationAbortStartReleasesTimerAndFD(t *testing.T) {
	dir := t.TempDir()
	logPath := filepath.Join(dir, "cell_failed.jsonl")
	f, err := os.OpenFile(logPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		t.Fatal(err)
	}
	cellCtx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
	c := &executionCell{
		id:     "cell_failed",
		state:  "running",
		log:    f,
		cancel: cancel,
		done:   make(chan struct{}),
		images: map[string]ImageAttachment{},
		owned:  map[int]bool{},
	}

	c.abortStart(errors.New("simulated start write failure"))

	if !errors.Is(cellCtx.Err(), context.Canceled) {
		t.Fatalf("abortStart did not cancel 5-minute timeout context: err=%v", cellCtx.Err())
	}
	select {
	case <-c.done:
	default:
		t.Fatalf("abortStart did not close c.done")
	}
	c.mu.Lock()
	logOpen := c.log != nil
	c.mu.Unlock()
	if logOpen {
		t.Fatalf("abortStart left c.log non-nil")
	}
	// On Windows, an unclosed file descriptor prevents removing the file.
	if err := os.Remove(logPath); err != nil {
		t.Fatalf("abortStart leaked open log FD preventing removal: %v", err)
	}

	// Counterexample: normal finish keeps c.log open for subsequent wait cursor appends.
	goodPath := filepath.Join(dir, "cell_ok.jsonl")
	gf, err := os.OpenFile(goodPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = gf.Close() })
	good := &executionCell{
		id:     "cell_ok",
		state:  "running",
		log:    gf,
		done:   make(chan struct{}),
		images: map[string]ImageAttachment{},
		owned:  map[int]bool{},
	}
	good.finish("completed", nil)
	good.mu.Lock()
	stillOpen := good.log != nil
	good.mu.Unlock()
	if !stillOpen {
		t.Fatalf("normal finish unexpectedly closed c.log needed for cursor persistence")
	}
}

func TestCoreConcurrencyWave4CompactionSaveFailureRollsBackMemory(t *testing.T) {
	m, dir := matrixTestManager(t, func(rw http.ResponseWriter, req *http.Request) {
		fixtureAnswer(rw, "init-1", "ok", nil)
	})
	r, err := m.Create(context.Background(), m.owner, AgentSpec{
		Title:     "compaction rollback",
		Task:      "test compaction rollback",
		Prompt:    "test",
		ModelID:   "local-model",
		Workdir:   dir,
		RequestID: "req-create-compaction-rollback",
	})
	if err != nil {
		t.Fatal(err)
	}
	_, _ = m.Wait(context.Background(), m.owner, r.ID, 5000)

	m.mu.Lock()
	j := m.jobs[r.ID]
	j.record.Generation = 2
	j.record.Context = &AgentContext{Tokens: 9000}
	j.record.Compactions = map[string]*conversationCompaction{
		"req-adopt": {
			ID:         "req-adopt",
			Operator:   "user",
			Reason:     "test rollback",
			Generation: 2,
			State:      "scheduled",
		},
	}
	m.mu.Unlock()

	archive, err := NewSessionArchive(m.config)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { archive.Close() })
	if err := archive.Start(r.ID); err != nil {
		t.Fatal(err)
	}

	// Obstruct m.saveLocked(j) by replacing the record file path with a non-empty directory.
	recordPath := filepath.Join(m.dir, r.ID+".json")
	if err := os.Remove(recordPath); err != nil && !os.IsNotExist(err) {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(recordPath, "blocker"), 0700); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(recordPath) })

	// 1. adoptConversationCompaction must roll back in-memory state when saveLocked fails.
	cc := &contextCompaction{}
	if err := m.adoptConversationCompaction(j, archive, cc); err == nil {
		t.Fatalf("expected adoptConversationCompaction to fail when record path is blocked")
	}
	m.mu.Lock()
	adoptedState := j.record.Compactions["req-adopt"].State
	adoptedOutcome := j.record.Compactions["req-adopt"].Outcome
	m.mu.Unlock()
	if adoptedState != "scheduled" || adoptedOutcome != nil {
		t.Fatalf("adoptConversationCompaction leaked mutated state after save failure: state=%q outcome=%+v", adoptedState, adoptedOutcome)
	}
	if cc.snapshot() != nil {
		t.Fatalf("adoptConversationCompaction updated runtime compaction state despite save failure")
	}

	// 2. settleConversationCompaction must roll back Compactions and Context.Tokens on save failure.
	outcome := &CompactionState{
		RequestID: "mother-test-settle",
		State:     "completed",
		Compression: &ContextCompression{
			BeforeTokens: 8000,
			AfterTokens:  2000,
		},
	}
	m.mu.Lock()
	j.record.CompactionRun = "req-adopt"
	j.record.Compactions["req-adopt"].State = "running"
	j.record.Compactions["req-adopt"].Outcome = &CompactionState{RequestID: "mother-test-settle", State: "scheduled"}
	m.mu.Unlock()
	cc.set(outcome)

	if err := m.settleConversationCompaction(j, cc, nil, true); err == nil {
		t.Fatalf("expected settleConversationCompaction to fail when record path is blocked")
	}
	m.mu.Lock()
	settledState := j.record.Compactions["req-adopt"].State
	tokensAfterFail := j.record.Context.Tokens
	m.mu.Unlock()
	if settledState != "running" {
		t.Fatalf("settleConversationCompaction leaked mutated state=%q after save failure", settledState)
	}
	if tokensAfterFail != 9000 {
		t.Fatalf("settleConversationCompaction leaked mutated Context.Tokens=%d (want 9000) after save failure", tokensAfterFail)
	}
}

func TestCoreConcurrencyWave4MatrixControlActionTimeout(t *testing.T) {
	for _, action := range []string{"workspace.updates", "workspace.computer", "workspace.program_images", "workspace.program_videos"} {
		if got := matrixControlActionTimeout(action); got != 25*time.Minute {
			t.Fatalf("action %q timeout = %v, want 25m", action, got)
		}
	}
	for _, action := range []string{"workspace.send", "describe", "matrix.status", "agents.list", "workspace.program_browser"} {
		if got := matrixControlActionTimeout(action); got != 55*time.Second {
			t.Fatalf("short action %q timeout = %v, want 55s", action, got)
		}
	}
}

func TestCoreConcurrencyWave4CompanionGreetingRevisionAndMissingReportDir(t *testing.T) {
	t.Run("startup greeting completion increments Revision on online and offline outcomes", func(t *testing.T) {
		for _, tc := range []struct {
			name      string
			failHTTP  bool
			wantState string
		}{
			{"online", false, "online"},
			{"offline", true, "offline"},
		} {
			t.Run(tc.name, func(t *testing.T) {
				m, dir := matrixTestManager(t, func(rw http.ResponseWriter, req *http.Request) {
					if tc.failHTTP {
						rw.WriteHeader(http.StatusInternalServerError)
						_, _ = rw.Write([]byte(`{"error":{"message":"upstream down"}}`))
						return
					}
					fixtureAnswer(rw, "greet-1", "你好，系统已就绪。", nil)
				})
				w := modeWorkspace(t, m.config, dir, HostOS)
				w.startupDeferred = false

				res, err := w.greet(rawJSON(map[string]any{"retry": true, "name": "Tester"}))
				if err != nil {
					t.Fatal(err)
				}
				initial := res.(WorkspaceGreeting)
				if initial.State != "connecting" {
					t.Fatalf("expected initial connecting state, got %+v", initial)
				}
				w.greetingWG.Wait()
				w.mu.Lock()
				final := w.greeting
				w.mu.Unlock()
				if final.State != tc.wantState {
					t.Fatalf("expected final state %q, got %+v", tc.wantState, final)
				}
				if final.Revision <= initial.Revision {
					t.Fatalf("greeting terminal transition %q failed to increment Revision: initial=%d final=%d", tc.wantState, initial.Revision, final.Revision)
				}
			})
		}
	})

	t.Run("documentState returns not-found without creating reports dir and preserves lock contention when dir exists", func(t *testing.T) {
		m, dir := matrixTestManager(t, nil)
		w := modeWorkspace(t, m.config, dir, HostOS)
		docID := strings.Repeat("a", 32)
		reportDir := w.reportDirectory()
		_ = os.RemoveAll(reportDir)

		// Missing report directory must report missing document, NOT misleading lock contention,
		// and must not create stray directories/locks.
		_, err := w.documentState(rawJSON(map[string]any{"action": "read", "id": docID}))
		if err == nil || !strings.Contains(err.Error(), "这份文档不在当前会话中") {
			t.Fatalf("expected missing-document error on absent report dir, got %v", err)
		}
		if _, statErr := os.Stat(reportDir); !os.IsNotExist(statErr) {
			t.Fatalf("documentState unexpectedly created absent report dir: statErr=%v", statErr)
		}

		// Counterexample: when reportDir exists and another window holds the lock, single-writer contention still blocks.
		if err := os.MkdirAll(reportDir, 0700); err != nil {
			t.Fatal(err)
		}
		unlock, err := lockSession(filepath.Join(reportDir, docID+".lock"))
		if err != nil {
			t.Fatal(err)
		}
		defer unlock()
		_, err = w.documentState(rawJSON(map[string]any{"action": "read", "id": docID}))
		if err == nil || !strings.Contains(err.Error(), "另一窗口正在更新报告") {
			t.Fatalf("expected lock contention error when lock is held, got %v", err)
		}
	})
}

func TestCoreConcurrencyWave4GroupWatchTrackedByClose(t *testing.T) {
	m, dir := matrixTestManager(t, func(rw http.ResponseWriter, req *http.Request) {
		fixtureAnswer(rw, "init-watch", "ok", nil)
	})
	r, err := m.Create(context.Background(), m.owner, AgentSpec{
		Title:     "group watch close test",
		Task:      "test group watch close",
		Prompt:    "test",
		ModelID:   "local-model",
		Workdir:   dir,
		RequestID: "req-create-group-watch-close",
	})
	if err != nil {
		t.Fatal(err)
	}
	_, _ = m.Wait(context.Background(), m.owner, r.ID, 5000)
	// Mark the job as already completed at generation 1 so Wait returns immediately,
	// then hold conversationGroupsMu to pause groupWatch right before settling.
	m.mu.Lock()
	m.jobs[r.ID].record.Generation = 1
	m.jobs[r.ID].record.State = "completed"
	m.mu.Unlock()

	conversationGroupsMu.Lock()
	m.startGroupWatch("grp-close-test", "member-1", r.ID, 1)

	// Give groupWatch a moment to pass Wait() and reach conversationGroupsMu.Lock().
	time.Sleep(40 * time.Millisecond)

	closeDone := make(chan struct{})
	go func() {
		m.Close()
		close(closeDone)
	}()

	// AgentManager.Close MUST wait for the in-flight groupWatch goroutine instead of releasing locks early.
	select {
	case <-closeDone:
		conversationGroupsMu.Unlock()
		t.Fatalf("AgentManager.Close returned while tracked groupWatch goroutine was still active")
	case <-time.After(80 * time.Millisecond):
	}

	conversationGroupsMu.Unlock()

	select {
	case <-closeDone:
	case <-time.After(3 * time.Second):
		t.Fatalf("AgentManager.Close did not finish after groupWatch unblocked")
	}

	// Counterexample: calling startGroupWatch after Close must be a clean no-op (no WaitGroup panic).
	m.startGroupWatch("grp-close-test", "member-1", r.ID, 2)
}

func TestCoreConcurrencyWave4GroupRetryStateMachine(t *testing.T) {
	t.Run("groupSettle clears Await on already-committed and interrupted retry without duplicating message", func(t *testing.T) {
		for _, tc := range []struct {
			name      string
			committed bool
			state     string
		}{
			{"committed_retry_clears_await", true, "completed"},
			{"interrupted_retry_clears_await", false, "interrupted"},
		} {
			t.Run(tc.name, func(t *testing.T) {
				groupID := strings.Repeat("1", 32)
				if !tc.committed {
					groupID = strings.Repeat("2", 32)
				}
				m, dir := matrixTestManager(t, func(rw http.ResponseWriter, req *http.Request) {
					fixtureAnswer(rw, "init-settle", "ok", nil)
				})
				r, err := m.Create(context.Background(), m.owner, AgentSpec{
					Title:     "group settle retry",
					Task:      "initial task",
					Prompt:    "test",
					ModelID:   "local-model",
					Workdir:   dir,
					RequestID: "req-create-" + tc.name,
				})
				if err != nil {
					t.Fatal(err)
				}
				_, _ = m.Wait(context.Background(), m.owner, r.ID, 5000)
				m.mu.Lock()
				j := m.jobs[r.ID]
				j.record.Generation = 2
				j.record.ChatRetryAttempt = 1
				j.record.State = tc.state
				j.record.Result = "retry answer"
				m.mu.Unlock()

				g := &conversationGroup{
					ID:          groupID,
					Name:        "Test Group",
					Coordinator: "member-a",
					Members: []groupMember{{
						Contact: "member-a",
						Session: r.ID,
						Await:   2,
					}},
				}
				conversationGroupsMu.Lock()
				defer conversationGroupsMu.Unlock()
				if err := m.writeGroup(g); err != nil {
					t.Fatal(err)
				}
				reqID := "result:" + r.ID + ":2:retry:1"
				if tc.committed {
					if _, err := m.appendGroupMessage(g, groupMessage{
						From:    "member-a",
						Name:    "Member A",
						Kind:    "chat",
						Text:    "retry answer",
						Request: reqID,
					}); err != nil {
						t.Fatal(err)
					}
				}
				beforeMsgs, err := m.groupMessages(g, 0)
				if err != nil {
					t.Fatal(err)
				}
				if err := m.groupSettle(g, "member-a"); err != nil {
					t.Fatalf("groupSettle failed: %v", err)
				}
				reloaded, err := m.readGroup(g.ID)
				if err != nil {
					t.Fatal(err)
				}
				if gotAwait := reloaded.member("member-a").Await; gotAwait != 0 {
					t.Fatalf("groupSettle left member.Await=%d wedged after %s", gotAwait, tc.name)
				}
				afterMsgs, err := m.groupMessages(reloaded, 0)
				if err != nil {
					t.Fatal(err)
				}
				if len(afterMsgs) != len(beforeMsgs) {
					t.Fatalf("groupSettle unexpectedly posted duplicate/spurious message: before=%d after=%d", len(beforeMsgs), len(afterMsgs))
				}
			})
		}
	})

	t.Run("retryGroupMember rejects conflicting text in ordinary groups while allowing identical idempotent replay", func(t *testing.T) {
		m, dir := matrixTestManager(t, func(rw http.ResponseWriter, req *http.Request) {
			fixtureAnswer(rw, "init-conflict", "ok", nil)
		})
		r, err := m.Create(context.Background(), m.owner, AgentSpec{
			Title:     "ordinary group retry conflict",
			Task:      "initial task",
			Prompt:    "test",
			ModelID:   "local-model",
			Workdir:   dir,
			RequestID: "req-create-ordinary-conflict",
		})
		if err != nil {
			t.Fatal(err)
		}
		_, _ = m.Wait(context.Background(), m.owner, r.ID, 5000)
		g := &conversationGroup{
			ID:          "grp-ordinary-conflict",
			Name:        "Ordinary Group",
			Coordinator: "member-a",
			Members: []groupMember{{
				Contact:   "member-a",
				Session:   r.ID,
				Delivered: 1,
			}},
		}
		conversationGroupsMu.Lock()
		defer conversationGroupsMu.Unlock()
		if err := m.writeGroup(g); err != nil {
			t.Fatal(err)
		}
		msg, err := m.appendGroupMessage(g, groupMessage{
			From:     "user",
			Name:     "你",
			Kind:     "chat",
			Text:     "original retry prompt",
			Mentions: []string{"member-a"},
			Request:  "group-retry:" + r.ID + ":1",
		})
		if err != nil {
			t.Fatal(err)
		}
		g.Members[0].Delivered = msg.Seq

		// Conflicting text in an ordinary (non-coding) group must return request_id conflict.
		_, err = m.retryGroupMember(g, &g.Members[0], groupPatch{
			Member:     "member-a",
			Generation: 1,
			Text:       "mutated different prompt",
		}, "group-retry")
		if err == nil || !strings.Contains(err.Error(), "request_id conflict") {
			t.Fatalf("expected request_id conflict on ordinary group text mismatch, got %v", err)
		}

		// Counterexample: identical member and text still replays idempotently.
		res, err := m.retryGroupMember(g, &g.Members[0], groupPatch{
			Member:     "member-a",
			Generation: 1,
			Text:       "original retry prompt",
		}, "group-retry")
		if err != nil {
			t.Fatalf("identical ordinary group retry replay failed: %v", err)
		}
		if resMap, ok := res.(map[string]any); !ok || resMap["seq"] != msg.Seq {
			t.Fatalf("unexpected idempotent replay result: %+v", res)
		}
	})

	t.Run("retryGroupExecution persists member.Await when retryChat accepts", func(t *testing.T) {
		var calls int
		releaseRetry := make(chan struct{})
		closeRelease := func() {
			select {
			case <-releaseRetry:
			default:
				close(releaseRetry)
			}
		}
		m, dir := matrixTestManager(t, func(rw http.ResponseWriter, req *http.Request) {
			calls++
			if calls == 1 {
				// Return non-retried 400 so initial Create turn finishes cleanly without assistant output.
				rw.WriteHeader(http.StatusBadRequest)
				_, _ = rw.Write([]byte(`{"error":{"type":"invalid_request_error","code":"bad_request","message":"initial fail"}}`))
				return
			}
			select {
			case <-releaseRetry:
			case <-req.Context().Done():
				return
			}
			fixtureAnswer(rw, "retry-ok", "retried reply", nil)
		})
		// Register cleanup AFTER matrixTestManager so LIFO unblocks HTTP handler BEFORE server.Close()/m.Close().
		t.Cleanup(closeRelease)
		r, err := m.Create(context.Background(), m.owner, AgentSpec{
			Title:     "retry exec await",
			Task:      "initial task",
			Prompt:    "test",
			ModelID:   "local-model",
			Workdir:   dir,
			RequestID: "req-create-retry-exec",
		})
		if err != nil {
			t.Fatal(err)
		}
		_, _ = m.Wait(context.Background(), m.owner, r.ID, 5000)

		m.mu.Lock()
		j := m.jobs[r.ID]
		j.record.State = "failed"
		j.record.Failure = &AgentFailure{Code: "timeout", Title: "timeout", Origin: "transport", Retryable: true}
		j.record.Delivery = nil
		j.record.PendingMessages = nil
		gen := j.record.Generation
		m.mu.Unlock()

		g := &conversationGroup{
			ID:          strings.Repeat("3", 32),
			Name:        "Retry Exec Group",
			Coordinator: "member-a",
			Members: []groupMember{{
				Contact: "member-a",
				Session: r.ID,
				Await:   0,
			}},
		}
		conversationGroupsMu.Lock()
		if err := m.writeGroup(g); err != nil {
			conversationGroupsMu.Unlock()
			t.Fatal(err)
		}
		val, err := m.retryGroupExecution(g, &g.Members[0], groupPatch{
			Member:     "member-a",
			Generation: gen,
			Attempt:    0,
		})
		reloaded, readErr := m.readGroup(g.ID)
		conversationGroupsMu.Unlock()
		closeRelease()
		if err != nil {
			t.Fatalf("retryGroupExecution failed: %v", err)
		}
		if readErr != nil {
			t.Fatal(readErr)
		}
		if valMap, ok := val.(map[string]any); !ok || valMap["accepted"] != true {
			t.Fatalf("expected accepted=true, got %+v", val)
		}
		if reloaded.member("member-a").Await != gen {
			t.Fatalf("retryGroupExecution did not persist member.Await=%d, got %d", gen, reloaded.member("member-a").Await)
		}
	})
}
