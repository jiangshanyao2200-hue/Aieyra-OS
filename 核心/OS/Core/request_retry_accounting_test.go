// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: retryAccountingFixture; writeRetryAccountingStream; readRetryAccountingLedger; assertRetryAccountingUsage; TestRetryBackoffCancelAccountsOriginalAttemptOnce; TestRetryAccountingBudgetAndSaveFailureDoNotReplay; TestRetryAccountsEachActualAttemptAndKeepsUnknownCache; TestDeliveredStreamUsageSurvivesCancellationAndWorkerLoss; TestCancelledNextAttemptCannotBorrowPreviousUsage; TestModelWorkerDelayedRetryFramesDoNotReassignUsage
// Impact: python -B scripts/code-atlas.py show Core/request_retry_accounting_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func retryAccountingFixture(t *testing.T, worker bool, handler http.HandlerFunc) (*AgentManager, *Workspace, *Settings, *agentJob) {
	t.Helper()
	m, dir := matrixTestManager(t, handler)
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.APIProfiles[0].Protocol = ProtocolChat
	s.APIProfiles[0].Parameters = rawJSON(map[string]any{"stream": true, "max_tokens": 0})
	s.applyPoolProfile()
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	projection := &Workspace{live: map[string]WorkspaceLive{}}
	if worker {
		projection = modeWorkspace(t, m.config, dir, HostOS)
		m = projection.manager
	} else {
		m.streamProjection = projection
	}
	s, err = m.settings("local-model")
	if err != nil {
		t.Fatal(err)
	}
	job := &agentJob{record: AgentRecord{ID: workspaceID(), Parent: m.owner, Depth: 1, State: "running", Generation: 1, Spec: AgentSpec{ModelID: "local-model", Task: "retry accounting fixture", Workdir: dir, MaxTokens: 100000}}}
	return m, projection, s, job
}

func writeRetryAccountingStream(w http.ResponseWriter, known bool) {
	w.Header().Set("Content-Type", "text/event-stream")
	chunk := map[string]any{"id": "retry-accounting", "choices": []any{map[string]any{"index": 0, "delta": map[string]any{"tool_calls": []any{map[string]any{"index": 0, "id": "unsubmitted", "type": "function", "function": map[string]any{"name": "update_plan", "arguments": "{"}}}}}}}
	if known {
		chunk["usage"] = map[string]any{"prompt_tokens": 1200, "completion_tokens": 90, "prompt_tokens_details": map[string]any{"cached_tokens": 900}}
	}
	fmt.Fprintf(w, "data: %s\n\n", rawJSON(chunk))
	// Deliberately omit [DONE]: no complete response or tool invocation exists.
}

func readRetryAccountingLedger(t *testing.T, m *AgentManager, job *agentJob) []AgentUsage {
	t.Helper()
	b, err := os.ReadFile(filepath.Join(m.dir, "usage.jsonl"))
	if err != nil {
		t.Fatal(err)
	}
	rows := []AgentUsage{}
	for _, line := range strings.Split(strings.TrimSpace(string(b)), "\n") {
		var row struct {
			Task  string     `json:"task"`
			Usage AgentUsage `json:"usage"`
		}
		if err = json.Unmarshal([]byte(line), &row); err != nil {
			t.Fatal(err)
		}
		if row.Task == job.record.ID {
			rows = append(rows, row.Usage)
		}
	}
	return rows
}

func TestBackgroundUsageRotatesSharedLedger(t *testing.T) {
	manager := &AgentManager{dir: t.TempDir()}
	current := filepath.Join(manager.dir, "usage.jsonl")
	file, err := os.Create(current)
	if err != nil {
		t.Fatal(err)
	}
	if err = file.Truncate((8 << 20) + 1); err != nil {
		file.Close()
		t.Fatal(err)
	}
	if err = file.Close(); err != nil {
		t.Fatal(err)
	}
	manager.appendBackgroundUsage("test-session", "background", nil, AgentUsage{Request: 1})
	old, err := os.Stat(filepath.Join(manager.dir, "usage.old.jsonl"))
	if err != nil || old.Size() != (8<<20)+1 {
		t.Fatal("background usage did not rotate the old ledger", err)
	}
	manager.appendUsageLedger(&agentJob{record: AgentRecord{ID: "foreground"}}, AgentUsage{Request: 2})
	raw, err := os.ReadFile(current)
	if err != nil {
		t.Fatal(err)
	}
	lines := strings.Split(strings.TrimSpace(string(raw)), "\n")
	if len(lines) != 2 {
		t.Fatal("unexpected current ledger row count", len(lines))
	}
	for index, task := range []string{"", "foreground"} {
		var row struct {
			Task  string
			Usage AgentUsage
		}
		if err := json.Unmarshal([]byte(lines[index]), &row); err != nil || row.Task != task || row.Usage.Request != index+1 {
			t.Fatalf("ledger row %d: %+v, %v", index, row, err)
		}
	}
}

func assertRetryAccountingUsage(t *testing.T, u AgentUsage, s *Settings, known bool) {
	t.Helper()
	if u.Request != 1 || u.Model != s.Model || u.Host != usageHost(s.BaseURL) {
		t.Fatalf("attempt usage lost its original model or route: %+v", u)
	}
	if known {
		if !u.Reported || u.Estimated || u.Input != 1200 || u.Output != 90 || u.Cached == nil || *u.Cached != 900 {
			t.Fatalf("reported usage replaced or lost: %+v", u)
		}
	} else if u.Reported || !u.Estimated || u.Cached != nil {
		t.Fatalf("unreported usage was made known: %+v", u)
	}
}

func TestRetryBackoffCancelAccountsOriginalAttemptOnce(t *testing.T) {
	for _, worker := range []bool{false, true} {
		for _, known := range []bool{true, false} {
			t.Run(fmt.Sprintf("worker=%t/known=%t", worker, known), func(t *testing.T) {
				var calls atomic.Int32
				m, projection, s, job := retryAccountingFixture(t, worker, func(w http.ResponseWriter, r *http.Request) {
					calls.Add(1)
					writeRetryAccountingStream(w, known)
				})
				ctx, cancel := context.WithTimeout(WithProviderSession(context.Background(), m.owner), 10*time.Second)
				defer cancel()
				type result struct {
					answer Message
					err    error
				}
				done := make(chan result, 1)
				go func() {
					answer, _, err := m.agentRequest(ctx, job, s, []Message{{Role: RoleUser, Content: "cancel retry wait"}}, []ToolDefinition{PlanToolDefinition()}, "model")
					done <- result{answer, err}
				}()
				for {
					projection.mu.Lock()
					phase := projection.live[job.record.ID].Phase
					projection.mu.Unlock()
					if phase == "retry" {
						cancel()
						break
					}
					select {
					case r := <-done:
						t.Fatalf("request ended before retry wait: %v", r.err)
					case <-ctx.Done():
						t.Fatal("retry wait not observed")
					case <-time.After(time.Millisecond):
					}
				}
				r := <-done
				if !errors.Is(r.err, context.Canceled) || calls.Load() != 1 || job.record.Requests != 1 || len(job.record.Usage) != 1 || len(r.answer.ToolCalls) != 0 {
					t.Fatalf("cancelled retry changed requests or tool execution: requests=%d wire=%d usage=%+v answer=%+v err=%v", job.record.Requests, calls.Load(), job.record.Usage, r.answer, r.err)
				}
				assertRetryAccountingUsage(t, job.record.Usage[0], s, known)
				ledger := readRetryAccountingLedger(t, m, job)
				if len(ledger) != 1 {
					t.Fatal("attempt ledger is not exact-once", ledger)
				}
				assertRetryAccountingUsage(t, ledger[0], s, known)
				b, err := os.ReadFile(filepath.Join(m.dir, job.record.ID+".json"))
				if err != nil {
					t.Fatal(err)
				}
				var saved AgentRecord
				if err = json.Unmarshal(b, &saved); err != nil || saved.Requests != 1 || len(saved.Usage) != 1 {
					t.Fatal("attempt record was not retained", saved, err)
				}
				assertRetryAccountingUsage(t, saved.Usage[0], s, known)
			})
		}
	}
}

func TestRetryAccountingBudgetAndSaveFailureDoNotReplay(t *testing.T) {
	for _, worker := range []bool{false, true} {
		for _, saveFailure := range []bool{false, true} {
			t.Run(fmt.Sprintf("worker=%t/save_failure=%t", worker, saveFailure), func(t *testing.T) {
				var calls atomic.Int32
				var blockedRecord string
				fixtureErrors := make(chan error, 1)
				m, _, s, job := retryAccountingFixture(t, worker, func(w http.ResponseWriter, r *http.Request) {
					if calls.Add(1) == 1 && saveFailure {
						err := os.Remove(blockedRecord)
						if err == nil {
							err = os.Mkdir(blockedRecord, 0700)
						}
						fixtureErrors <- err
					}
					writeRetryAccountingStream(w, true)
				})
				blockedRecord = filepath.Join(m.dir, job.record.ID+".json")
				if !saveFailure {
					job.record.Spec.MaxTokens = 1
				}
				ctx, cancel := context.WithTimeout(WithProviderSession(context.Background(), m.owner), 10*time.Second)
				defer cancel()
				answer, _, err := m.agentRequest(ctx, job, s, []Message{{Role: RoleUser, Content: "retain billed failed attempt"}}, []ToolDefinition{PlanToolDefinition()}, "model")
				if err == nil || calls.Load() != 1 || job.record.Requests != 1 || len(job.record.Usage) != 1 || len(answer.ToolCalls) != 0 {
					t.Fatalf("failure or budget changed attempt accounting: wire=%d requests=%d usage=%+v err=%v", calls.Load(), job.record.Requests, job.record.Usage, err)
				}
				assertRetryAccountingUsage(t, job.record.Usage[0], s, true)
				ledger := readRetryAccountingLedger(t, m, job)
				if len(ledger) != 1 {
					t.Fatal("failed attempt duplicated its ledger", ledger)
				}
				assertRetryAccountingUsage(t, ledger[0], s, true)
				if saveFailure {
					if err = <-fixtureErrors; err != nil {
						t.Fatal("failed to create save-failure fixture", err)
					}
					if err = os.Remove(blockedRecord); err != nil {
						t.Fatal(err)
					}
					m.mu.Lock()
					err = m.saveLocked(job)
					m.mu.Unlock()
					if err != nil || len(readRetryAccountingLedger(t, m, job)) != 1 {
						t.Fatal("saving retained usage repeated accounting", err)
					}
				}
				b, err := os.ReadFile(blockedRecord)
				if err != nil {
					t.Fatal(err)
				}
				var saved AgentRecord
				if err = json.Unmarshal(b, &saved); err != nil || saved.Requests != 1 || len(saved.Usage) != 1 {
					t.Fatal("retained record changed requests or usage", saved, err)
				}
				assertRetryAccountingUsage(t, saved.Usage[0], s, true)
			})
		}
	}
}

func TestRetryAccountsEachActualAttemptAndKeepsUnknownCache(t *testing.T) {
	for _, worker := range []bool{false, true} {
		for _, known := range []bool{true, false} {
			t.Run(fmt.Sprintf("worker=%t/second_known=%t", worker, known), func(t *testing.T) {
				var calls atomic.Int32
				m, _, s, job := retryAccountingFixture(t, worker, func(w http.ResponseWriter, r *http.Request) {
					if calls.Add(1) == 1 {
						writeRetryAccountingStream(w, true)
						return
					}
					w.Header().Set("Content-Type", "text/event-stream")
					chunk := map[string]any{"id": "second-attempt", "choices": []any{map[string]any{"index": 0, "delta": map[string]any{"content": "recovered"}, "finish_reason": "stop"}}}
					if known {
						chunk["usage"] = map[string]any{"prompt_tokens": 200, "completion_tokens": 10, "prompt_tokens_details": map[string]any{"cached_tokens": 0}}
					}
					fmt.Fprintf(w, "data: %s\n\ndata: [DONE]\n\n", rawJSON(chunk))
				})
				ctx, cancel := context.WithTimeout(WithProviderSession(context.Background(), m.owner), 10*time.Second)
				defer cancel()
				answer, _, err := m.agentRequest(ctx, job, s, []Message{{Role: RoleUser, Content: "retry and complete"}}, []ToolDefinition{PlanToolDefinition()}, "model")
				if err != nil || answer.Content != "recovered" || len(answer.ToolCalls) != 0 || calls.Load() != 2 || job.record.Requests != 2 || len(job.record.Usage) != 2 {
					t.Fatalf("successful retry changed attempts: wire=%d requests=%d usage=%+v answer=%+v err=%v", calls.Load(), job.record.Requests, job.record.Usage, answer, err)
				}
				assertRetryAccountingUsage(t, job.record.Usage[0], s, true)
				ledger := readRetryAccountingLedger(t, m, job)
				if len(ledger) != 2 {
					t.Fatal("retry ledger was not exact-once", ledger)
				}
				assertRetryAccountingUsage(t, ledger[0], s, true)
				for _, second := range []AgentUsage{job.record.Usage[1], ledger[1]} {
					if second.Request != 2 || second.Reported != known || second.Estimated == known {
						t.Fatal("second attempt borrowed the first usage", second)
					}
					if known && (second.Input != 200 || second.Output != 10 || second.Cached == nil || *second.Cached != 0) || !known && second.Cached != nil {
						t.Fatal("second attempt cache is not its own", second)
					}
				}
			})
		}
	}
}

func TestDeliveredStreamUsageSurvivesCancellationAndWorkerLoss(t *testing.T) {
	for _, mode := range []string{"in_process", "worker_cancel", "worker_exit"} {
		t.Run(mode, func(t *testing.T) {
			var calls atomic.Int32
			m, _, s, _ := retryAccountingFixture(t, false, func(w http.ResponseWriter, r *http.Request) {
				calls.Add(1)
				writeRetryAccountingStream(w, true)
				w.(http.Flusher).Flush()
				<-r.Context().Done()
			})
			ctx, cancel := context.WithTimeout(WithProviderSession(context.Background(), m.owner), 10*time.Second)
			defer cancel()
			ctx = WithResponseRetry(ctx, func(RetryInfo) error { t.Error("cancelled request retried"); return errors.New("unexpected retry") })
			seen := 0
			pid := 0
			observe := func(event Event) {
				if event.Kind == EventUsage && event.Usage != nil {
					seen++
					if mode == "worker_exit" {
						process, err := os.FindProcess(pid)
						if err == nil {
							err = process.Kill()
						}
						if err != nil {
							t.Error("could not terminate observed worker", err)
						}
					}
					cancel()
				}
			}
			var answer Message
			var usage *Usage
			var err error
			if mode == "in_process" {
				answer, usage, err = completeAgentObserved(ctx, New(s), s, []Message{{Role: RoleUser, Content: "cancel after billed usage"}}, nil, observe)
			} else {
				answer, usage, err = completeAgentProcess(ctx, s, []Message{{Role: RoleUser, Content: "cancel after billed usage"}}, nil, observe, func(value int) error { pid = value; return nil })
			}
			if err == nil || mode != "worker_exit" && !errors.Is(err, context.Canceled) || seen != 1 || calls.Load() != 1 || len(answer.ToolCalls) != 0 || usage == nil {
				t.Fatalf("delivered usage disappeared on cancellation: seen=%d wire=%d usage=%+v err=%v", seen, calls.Load(), usage, err)
			}
			cached, known := usage.CachedTokens()
			if usage.PromptTokens != 1200 || usage.CompletionTokens != 90 || !known || cached != 900 {
				t.Fatalf("delivered supplier usage changed: %+v", usage)
			}
		})
	}
}

func TestCancelledNextAttemptCannotBorrowPreviousUsage(t *testing.T) {
	for _, worker := range []bool{false, true} {
		t.Run(fmt.Sprintf("worker=%t", worker), func(t *testing.T) {
			var calls atomic.Int32
			m, projection, s, job := retryAccountingFixture(t, worker, func(w http.ResponseWriter, r *http.Request) {
				if calls.Add(1) == 1 {
					writeRetryAccountingStream(w, true)
					return
				}
				w.Header().Set("Content-Type", "text/event-stream")
				fmt.Fprint(w, "data: "+string(rawJSON(map[string]any{"id": "next-wait", "choices": []any{map[string]any{"index": 0, "delta": map[string]any{"content": "second attempt waiting"}}}}))+"\n\n")
				w.(http.Flusher).Flush()
				<-r.Context().Done()
			})
			ctx, cancel := context.WithTimeout(WithProviderSession(context.Background(), m.owner), 10*time.Second)
			defer cancel()
			done := make(chan error, 1)
			go func() {
				_, _, err := m.agentRequest(ctx, job, s, []Message{{Role: RoleUser, Content: "cancel unreported next attempt"}}, nil, "model")
				done <- err
			}()
			for {
				projection.mu.Lock()
				body := projection.live[job.record.ID].Text
				projection.mu.Unlock()
				if body == "second attempt waiting" {
					if worker {
						m.mu.Lock()
						pid := job.record.WorkerPID
						m.mu.Unlock()
						process, err := os.FindProcess(pid)
						if err == nil {
							err = process.Kill()
						}
						if err != nil {
							t.Error("could not terminate second-attempt worker", err)
						}
					}
					cancel()
					break
				}
				select {
				case err := <-done:
					t.Fatalf("second attempt ended before cancellation: %v", err)
				case <-ctx.Done():
					t.Fatal("second attempt not observed")
				case <-time.After(time.Millisecond):
				}
			}
			if err := <-done; err == nil || !worker && !errors.Is(err, context.Canceled) || calls.Load() != 2 || job.record.Requests != 2 || len(job.record.Usage) != 2 {
				t.Fatalf("second-attempt cancellation changed accounting: wire=%d requests=%d usage=%+v err=%v", calls.Load(), job.record.Requests, job.record.Usage, err)
			}
			assertRetryAccountingUsage(t, job.record.Usage[0], s, true)
			ledger := readRetryAccountingLedger(t, m, job)
			if len(ledger) != 2 {
				t.Fatal("second cancellation duplicated a bill", ledger)
			}
			for _, row := range []AgentUsage{job.record.Usage[1], ledger[1]} {
				if row.Request != 2 || row.Reported || !row.Estimated || row.Cached != nil {
					t.Fatal("unreported second attempt borrowed old usage", row)
				}
			}
		})
	}
}

func TestModelWorkerDelayedRetryFramesDoNotReassignUsage(t *testing.T) {
	makeUsage := func(input, cached int) *Usage {
		var u Usage
		if err := json.Unmarshal(rawJSON(map[string]any{"prompt_tokens": input, "completion_tokens": 10, "prompt_tokens_details": map[string]any{"cached_tokens": cached}}), &u); err != nil {
			t.Fatal(err)
		}
		return &u
	}
	u1, u2, u3 := makeUsage(1200, 900), makeUsage(2400, 1800), makeUsage(300, 0)
	for _, thirdReported := range []bool{false, true} {
		t.Run(fmt.Sprintf("third_reported=%t", thirdReported), func(t *testing.T) {
			// Each source stays FIFO. Both retry handshakes are allowed to reach
			// the parent before the consumer delivers the first ordered reset.
			frames := []modelWorkerFrame{
				{Kind: "attempt", Retry: &RetryInfo{Attempt: 2, Usage: u1}},
				{Kind: "retry", Retry: &RetryInfo{Attempt: 2}},
				{Kind: "attempt", Retry: &RetryInfo{Attempt: 3, Usage: u2}},
				{Kind: "retry", Retry: &RetryInfo{Attempt: 3}},
				{Kind: "event", Event: &Event{Kind: EventUsage, Usage: u1}},
				{Kind: "event", Event: &Event{Kind: EventRetry, Retry: &RetryInfo{Attempt: 2}}},
				{Kind: "event", Event: &Event{Kind: EventUsage, Usage: u2}},
			}
			if thirdReported {
				frames = append(frames, modelWorkerFrame{Kind: "event", Event: &Event{Kind: EventRetry, Retry: &RetryInfo{Attempt: 3}}}, modelWorkerFrame{Kind: "event", Event: &Event{Kind: EventUsage, Usage: u3}})
			}
			state := modelWorkerUsageState{}
			for _, f := range frames {
				state.observe(f)
			}
			if !thirdReported {
				if state.pending != nil {
					t.Fatalf("unreported third attempt borrowed old usage at EOF: input=%d output=%d", state.pending.PromptTokens, state.pending.CompletionTokens)
				}
				return
			}
			if state.pending == nil || state.pending.PromptTokens != 300 {
				t.Fatalf("third attempt lost its own usage: %+v", state.pending)
			}
			cached, known := state.pending.CachedTokens()
			if !known || cached != 0 {
				t.Fatal("third attempt cache borrowed an older value", state.pending)
			}
		})
	}
}

func TestZeroOutputRetryDoesNotBillPhantomTokensOrExhaustBudget(t *testing.T) {
	var calls atomic.Int32
	m, _, s, job := retryAccountingFixture(t, false, func(w http.ResponseWriter, r *http.Request) {
		if calls.Add(1) == 1 {
			w.WriteHeader(http.StatusServiceUnavailable)
			_, _ = w.Write([]byte(`{"error":{"message":"upstream busy"}}`))
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		chunk := map[string]any{
			"id":      "attempt-2",
			"choices": []any{map[string]any{"index": 0, "delta": map[string]any{"content": "recovered-after-503"}, "finish_reason": "stop"}},
			"usage":   map[string]any{"prompt_tokens": 1000, "completion_tokens": 50},
		}
		fmt.Fprintf(w, "data: %s\n\ndata: [DONE]\n\n", rawJSON(chunk))
	})
	// Large message (~4000 estimated tokens) with budget cap 2500: a phantom input estimate on attempt 1's
	// zero-output 503 would immediately exhaust the budget before attempt 2 can even run.
	job.record.Spec.MaxTokens = 2500
	largePrompt := strings.Repeat("context-block ", 1200)
	ctx, cancel := context.WithTimeout(WithProviderSession(context.Background(), m.owner), 15*time.Second)
	defer cancel()
	answer, _, err := m.agentRequest(ctx, job, s, []Message{{Role: RoleUser, Content: largePrompt}}, []ToolDefinition{PlanToolDefinition()}, "model")
	if err != nil {
		t.Fatalf("expected retry to recover after zero-output 503 without phantom budget exhaustion, got err=%v (calls=%d accounted=%d usage=%+v)", err, calls.Load(), job.record.AccountedTokens, job.record.Usage)
	}
	if answer.Content != "recovered-after-503" || calls.Load() != 2 {
		t.Fatalf("unexpected recovery result: content=%q calls=%d", answer.Content, calls.Load())
	}
	if len(job.record.Usage) != 2 {
		t.Fatalf("expected 2 usage entries, got %+v", job.record.Usage)
	}
	if job.record.Usage[0].Input != 0 || job.record.Usage[0].Output != 0 || job.record.Usage[0].Reported || job.record.Usage[0].Estimated || job.record.Usage[0].UsageStatus != "unknown" || job.record.Usage[0].Outcome != "retried" {
		t.Fatalf("zero-output 503 attempt billed phantom tokens or misclassified usage: %+v", job.record.Usage[0])
	}
	if job.record.AccountedTokens != 1050 {
		t.Fatalf("expected AccountedTokens=1050 from attempt 2 only, got %d", job.record.AccountedTokens)
	}
	ledger := readRetryAccountingLedger(t, m, job)
	if len(ledger) != 2 || ledger[0].Input != 0 || ledger[0].Output != 0 {
		t.Fatalf("usage.jsonl recorded phantom tokens on zero-output retry: %+v", ledger)
	}
}

func TestPartialStreamRetryEstimatesOutputTokensInsteadOfRawBytes(t *testing.T) {
	var calls atomic.Int32
	partialBody := strings.Repeat("abcdef", 150) // 900 ASCII bytes
	m, _, s, job := retryAccountingFixture(t, false, func(w http.ResponseWriter, r *http.Request) {
		if calls.Add(1) == 1 {
			w.Header().Set("Content-Type", "text/event-stream")
			chunk := map[string]any{"id": "partial-1", "choices": []any{map[string]any{"index": 0, "delta": map[string]any{"content": partialBody}}}}
			fmt.Fprintf(w, "data: %s\n\n", rawJSON(chunk))
			return // EOF without [DONE] -> partial stream retry with unknown usage
		}
		w.Header().Set("Content-Type", "text/event-stream")
		chunk := map[string]any{
			"id":      "attempt-2",
			"choices": []any{map[string]any{"index": 0, "delta": map[string]any{"content": "ok"}, "finish_reason": "stop"}},
			"usage":   map[string]any{"prompt_tokens": 100, "completion_tokens": 5},
		}
		fmt.Fprintf(w, "data: %s\n\ndata: [DONE]\n\n", rawJSON(chunk))
	})
	ctx, cancel := context.WithTimeout(WithProviderSession(context.Background(), m.owner), 15*time.Second)
	defer cancel()
	answer, _, err := m.agentRequest(ctx, job, s, []Message{{Role: RoleUser, Content: "partial retry"}}, []ToolDefinition{PlanToolDefinition()}, "model")
	if err != nil || answer.Content != "ok" || len(job.record.Usage) != 2 {
		t.Fatalf("unexpected partial retry outcome: answer=%+v usage=%+v err=%v", answer, job.record.Usage, err)
	}
	u0 := job.record.Usage[0]
	if !u0.Estimated || u0.Input <= 0 {
		t.Fatalf("partial stream attempt must still account conservative input estimate: %+v", u0)
	}
	if u0.Output <= 0 || u0.Output >= len(partialBody) {
		t.Fatalf("partial stream output should be token-estimated (< %d raw bytes), got %d", len(partialBody), u0.Output)
	}
}

func TestAgentRequestLedgerSeparatesOutcomesTTFTAndUnknownUsage(t *testing.T) {
	readRawUsage := func(t *testing.T, m *AgentManager, job *agentJob) []map[string]any {
		t.Helper()
		b, err := os.ReadFile(filepath.Join(m.dir, "usage.jsonl"))
		if err != nil {
			t.Fatal(err)
		}
		var out []map[string]any
		for _, line := range strings.Split(strings.TrimSpace(string(b)), "\n") {
			if strings.TrimSpace(line) == "" {
				continue
			}
			var row map[string]any
			if err := json.Unmarshal([]byte(line), &row); err != nil {
				t.Fatal(err)
			}
			if row["task"] == job.record.ID {
				out = append(out, row["usage"].(map[string]any))
			}
		}
		return out
	}

	// 1) Zero-output 503 retry followed by reported success with TTFT milestones.
	var retryCalls atomic.Int32
	m1, _, s1, job1 := retryAccountingFixture(t, false, func(w http.ResponseWriter, r *http.Request) {
		if retryCalls.Add(1) == 1 {
			w.WriteHeader(http.StatusServiceUnavailable)
			_, _ = w.Write([]byte(`{"error":{"message":"busy"}}`))
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		chunk := map[string]any{
			"id":      "ok-2",
			"choices": []any{map[string]any{"index": 0, "delta": map[string]any{"content": "hello"}, "finish_reason": "stop"}},
			"usage":   map[string]any{"prompt_tokens": 120, "completion_tokens": 12},
		}
		fmt.Fprintf(w, "data: %s\n\ndata: [DONE]\n\n", rawJSON(chunk))
	})
	ctx1, cancel1 := context.WithTimeout(WithProviderSession(context.Background(), m1.owner), 15*time.Second)
	defer cancel1()
	if _, _, err := m1.agentRequest(ctx1, job1, s1, []Message{{Role: RoleUser, Content: "ping"}}, nil, "model"); err != nil {
		t.Fatalf("retry recovery failed: %v", err)
	}
	raw1 := readRawUsage(t, m1, job1)
	if len(raw1) != 2 {
		t.Fatalf("expected 2 ledger rows, got %+v", raw1)
	}
	if raw1[0]["outcome"] != "retried" || raw1[0]["error_category"] != "http_503" || raw1[0]["http_status"] != float64(503) || raw1[0]["attempt"] != float64(1) || raw1[0]["usage_status"] != "unknown" || raw1[0]["usage_estimated"] == true {
		t.Fatalf("zero-output 503 retry row misclassified: %+v", raw1[0])
	}
	if t0, _ := raw1[0]["timing"].(map[string]any); t0 != nil && t0["first_event_ms"] != nil {
		t.Fatalf("zero-output 503 retry must not mark first_event_ms: %+v", t0)
	}
	if raw1[1]["outcome"] != "succeeded" || raw1[1]["attempt"] != float64(2) || raw1[1]["usage_status"] != "reported" {
		t.Fatalf("attempt 2 success row misclassified: %+v", raw1[1])
	}
	if t1, _ := raw1[1]["timing"].(map[string]any); t1 == nil || t1["first_byte_ms"] == nil || t1["first_event_ms"] == nil || t1["text_ms"] == nil {
		t.Fatalf("succeeded stream missing TTFT milestones: %+v", t1)
	}

	// 2) Non-retryable 401 failure with zero output -> outcome=failed, error_category=auth_error, usage_status=unknown.
	m2, _, s2, job2 := retryAccountingFixture(t, false, func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(`{"error":{"message":"bad key"}}`))
	})
	ctx2, cancel2 := context.WithTimeout(WithProviderSession(context.Background(), m2.owner), 10*time.Second)
	defer cancel2()
	if _, _, err := m2.agentRequest(ctx2, job2, s2, []Message{{Role: RoleUser, Content: "auth fail"}}, nil, "model"); err == nil {
		t.Fatal("expected 401 error")
	}
	raw2 := readRawUsage(t, m2, job2)
	if len(raw2) != 1 || raw2[0]["outcome"] != "failed" || raw2[0]["error_category"] != "auth_error" || raw2[0]["http_status"] != float64(401) || raw2[0]["usage_status"] != "unknown" || raw2[0]["usage_estimated"] == true {
		t.Fatalf("401 failure row misclassified: %+v", raw2)
	}

	// 3) Pre-output cancellation -> outcome=cancelled, error_category=canceled, usage_status=unknown, no first_event_ms.
	started3 := make(chan struct{}, 1)
	release3 := make(chan struct{})
	defer close(release3)
	m3, _, s3, job3 := retryAccountingFixture(t, false, func(w http.ResponseWriter, r *http.Request) {
		select {
		case started3 <- struct{}{}:
		default:
		}
		select {
		case <-r.Context().Done():
		case <-release3:
		}
	})
	ctx3, cancel3 := context.WithCancel(WithProviderSession(context.Background(), m3.owner))
	go func() {
		<-started3
		cancel3()
	}()
	if _, _, err := m3.agentRequest(ctx3, job3, s3, []Message{{Role: RoleUser, Content: "cancel early"}}, nil, "model"); !errors.Is(err, context.Canceled) {
		t.Fatalf("expected context.Canceled, got %v", err)
	}
	raw3 := readRawUsage(t, m3, job3)
	if len(raw3) != 1 || raw3[0]["outcome"] != "cancelled" || raw3[0]["error_category"] != "canceled" || raw3[0]["usage_status"] != "unknown" || raw3[0]["usage_estimated"] == true {
		t.Fatalf("early cancel row misclassified: %+v", raw3)
	}
	if t3, _ := raw3[0]["timing"].(map[string]any); t3 != nil && t3["first_event_ms"] != nil {
		t.Fatalf("early cancel must not mark first_event_ms: %+v", t3)
	}

	// 4) Mid-stream EOF interruption (no retry) -> outcome=stream_error, partial_output=true, usage_status=estimated.
	m4, _, s4, job4 := retryAccountingFixture(t, false, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		chunk := map[string]any{"id": "drop-1", "choices": []any{map[string]any{"index": 0, "delta": map[string]any{"content": "partial reply before drop"}}}}
		fmt.Fprintf(w, "data: %s\n\n", rawJSON(chunk))
	})
	ctx4, cancel4 := context.WithTimeout(withoutRequestRetry(WithProviderSession(context.Background(), m4.owner)), 10*time.Second)
	defer cancel4()
	if _, _, err := m4.agentRequest(ctx4, job4, s4, []Message{{Role: RoleUser, Content: "drop mid-stream"}}, nil, "continuity"); err == nil {
		t.Fatal("expected stream EOF error")
	}
	raw4 := readRawUsage(t, m4, job4)
	if len(raw4) != 1 || raw4[0]["outcome"] != "stream_error" || raw4[0]["partial_output"] != true || raw4[0]["usage_status"] != "estimated" {
		t.Fatalf("mid-stream EOF row misclassified: %+v", raw4)
	}
	if t4, _ := raw4[0]["timing"].(map[string]any); t4 == nil || t4["first_event_ms"] == nil || t4["text_ms"] == nil {
		t.Fatalf("mid-stream EOF should keep observed TTFT milestones: %+v", t4)
	}
}

func readAllUsageLedgerRows(t *testing.T, dir string) []map[string]any {
	t.Helper()
	b, err := os.ReadFile(filepath.Join(dir, "usage.jsonl"))
	if err != nil {
		t.Fatalf("read usage.jsonl: %v", err)
	}
	var out []map[string]any
	for _, line := range strings.Split(strings.TrimSpace(string(b)), "\n") {
		if strings.TrimSpace(line) == "" {
			continue
		}
		var row map[string]any
		if err := json.Unmarshal([]byte(line), &row); err != nil {
			t.Fatal(err)
		}
		if u, ok := row["usage"].(map[string]any); ok {
			out = append(out, u)
		}
	}
	return out
}

func TestBackgroundModelCallsRecordTTFTAndNoPhantomUsage(t *testing.T) {
	t.Run("workspace_companion_greeting", func(t *testing.T) {
		var calls atomic.Int32
		w, _ := testWorkspace(t, func(rw http.ResponseWriter, r *http.Request) {
			if calls.Add(1) == 1 {
				http.Error(rw, `{"error":{"message":"invalid key"}}`, http.StatusUnauthorized)
				return
			}
			rw.Header().Set("Content-Type", "text/event-stream")
			chunk := map[string]any{
				"id":      "greet-ok",
				"choices": []any{map[string]any{"index": 0, "delta": map[string]any{"content": "你好，一切就绪。"}, "finish_reason": "stop"}},
				"usage":   map[string]any{"prompt_tokens": 42, "completion_tokens": 9},
			}
			fmt.Fprintf(rw, "data: %s\n\ndata: [DONE]\n\n", rawJSON(chunk))
		})
		s, err := Load(w.config)
		if err != nil {
			t.Fatal(err)
		}
		s.APIProfiles[0].Protocol = ProtocolChat
		s.APIProfiles[0].Parameters = rawJSON(map[string]any{"stream": true, "max_tokens": 0})
		s.applyPoolProfile()
		if err := s.Save(); err != nil {
			t.Fatal(err)
		}
		if _, err := w.greet(json.RawMessage(`{}`)); err != nil {
			t.Fatal(err)
		}
		w.greetingWG.Wait()
		rows := readAllUsageLedgerRows(t, w.manager.dir)
		if len(rows) != 1 {
			t.Fatalf("expected 1 greeting row after 401, got %+v", rows)
		}
		r0 := rows[0]
		if r0["kind"] != "greeting" || r0["outcome"] != "failed" || r0["error_category"] != "auth_error" || r0["http_status"] != float64(401) || r0["usage_status"] != "unknown" || r0["usage_estimated"] == true || r0["input_tokens"] != float64(0) || r0["output_tokens"] != float64(0) {
			t.Fatalf("401 companion greeting injected phantom usage or missed outcome: %+v", r0)
		}
		if tm, _ := r0["timing"].(map[string]any); tm == nil || tm["first_byte_ms"] == nil || tm["first_event_ms"] != nil {
			t.Fatalf("401 companion greeting timing invalid: %+v", tm)
		}
		if _, err := w.greet(json.RawMessage(`{"retry":true}`)); err != nil {
			t.Fatal(err)
		}
		w.greetingWG.Wait()
		rows = readAllUsageLedgerRows(t, w.manager.dir)
		if len(rows) != 2 {
			t.Fatalf("expected 2 greeting rows after retry success, got %+v", rows)
		}
		r1 := rows[1]
		if r1["outcome"] != "succeeded" || r1["usage_status"] != "reported" || r1["input_tokens"] != float64(42) || r1["output_tokens"] != float64(9) {
			t.Fatalf("succeeded companion greeting usage invalid: %+v", r1)
		}
		if tm, _ := r1["timing"].(map[string]any); tm == nil || tm["first_byte_ms"] == nil || tm["first_event_ms"] == nil || tm["text_ms"] == nil {
			t.Fatalf("succeeded companion greeting missing TTFT milestones: %+v", tm)
		}
	})

	t.Run("conversation_greeting_cancel_no_phantom_tokens", func(t *testing.T) {
		started := make(chan struct{}, 1)
		release := make(chan struct{})
		defer close(release)
		m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
			select {
			case started <- struct{}{}:
			default:
			}
			select {
			case <-r.Context().Done():
			case <-release:
			}
		})
		sessionExperienceModels(t, m)
		h := NewWorkspaceHost(m.config, "", "")
		defer h.Close()
		id := sessionExperienceCall(t, h, map[string]any{"action": "session_create", "contact_id": builtinContactID("eyra"), "request_id": "conv-greet-cancel"})["id"].(string)
		cm, err := h.conversationManager()
		if err != nil {
			t.Fatal(err)
		}
		done := make(chan error, 1)
		go func() {
			_, e := cm.greetConversation(context.Background(), id)
			done <- e
		}()
		select {
		case <-started:
		case <-time.After(5 * time.Second):
			t.Fatal("conversation greeting did not reach server")
		}
		if err := cm.Cancel(cm.owner, id); err != nil {
			t.Fatal(err)
		}
		select {
		case err := <-done:
			if err != nil {
				t.Fatal(err)
			}
		case <-time.After(5 * time.Second):
			t.Fatal("conversation greeting cancel timed out")
		}
		rows := readAllUsageLedgerRows(t, cm.dir)
		if len(rows) != 1 {
			t.Fatalf("expected 1 conversation greeting row, got %+v", rows)
		}
		r0 := rows[0]
		if r0["kind"] != "greeting" || r0["outcome"] != "cancelled" || r0["error_category"] != "canceled" || r0["usage_status"] != "unknown" || r0["usage_estimated"] == true || r0["input_tokens"] != float64(0) || r0["output_tokens"] != float64(0) {
			t.Fatalf("cancelled conversation greeting billed phantom tokens or misclassified outcome: %+v", r0)
		}
		if tm, _ := r0["timing"].(map[string]any); tm != nil && tm["first_event_ms"] != nil {
			t.Fatalf("cancelled conversation greeting must not mark first_event_ms: %+v", tm)
		}
		rec, err := cm.Status(cm.owner, id)
		if err != nil {
			t.Fatal(err)
		}
		if rec.AccountedTokens != 0 {
			t.Fatalf("cancelled zero-output conversation greeting inflated AccountedTokens=%d", rec.AccountedTokens)
		}
	})

	t.Run("workspace_context_clean_and_manual_compact_401", func(t *testing.T) {
		w, dir := testWorkspace(t, func(rw http.ResponseWriter, r *http.Request) {
			http.Error(rw, `{"error":{"message":"unauthorized"}}`, http.StatusUnauthorized)
		})
		s, err := Load(w.config)
		if err != nil {
			t.Fatal(err)
		}
		s.APIProfiles[0].Protocol = ProtocolChat
		s.APIProfiles[0].Parameters = rawJSON(map[string]any{"stream": true, "max_tokens": 0})
		s.applyPoolProfile()
		if err := s.Save(); err != nil {
			t.Fatal(err)
		}
		h, w2 := workspaceCompactHost(t, w.config, dir, HostOS, "")
		defer h.Close()
		w2.mu.Lock()
		if err := w2.beginContextBookLocked(); err != nil {
			w2.mu.Unlock()
			t.Fatal(err)
		}
		a, err := w2.contextArchiveLocked()
		w2.mu.Unlock()
		if err != nil {
			t.Fatal(err)
		}
		if err := a.Start("fixture"); err != nil {
			t.Fatal(err)
		}
		defer a.Close()
		for _, msg := range []Message{
			{Role: RoleUser, Content: "first turn question"},
			{Role: RoleAssistant, Content: "first turn answer"},
			{Role: RoleUser, Content: "second turn question"},
		} {
			if err := a.Append("message", msg); err != nil {
				t.Fatal(err)
			}
		}

		// 1) context_clean 401 -> no phantom estimated tokens
		w2.mu.Lock()
		if _, err := w2.startContextCleaningLocked("", "clean draft"); err != nil {
			w2.mu.Unlock()
			t.Fatal(err)
		}
		w2.mu.Unlock()
		w2.greetingWG.Wait()

		// 2) manual compact 401 -> must record failed/unknown usage row (not drop silently)
		w2.mu.Lock()
		res, err := w2.startManualCompactLocked()
		w2.mu.Unlock()
		if err != nil {
			t.Fatalf("startManualCompactLocked: %v", err)
		}
		if m, _ := res.(map[string]any); m["started"] != true {
			t.Fatalf("expected manual compact started, got %#v", res)
		}
		w2.greetingWG.Wait()

		rows := readAllUsageLedgerRows(t, w2.manager.dir)
		if len(rows) != 2 {
			t.Fatalf("expected 2 rows (context_clean + compact), got %d: %+v", len(rows), rows)
		}
		for i, wantKind := range []string{"context_clean", "compact"} {
			r := rows[i]
			if r["kind"] != wantKind || r["outcome"] != "failed" || r["error_category"] != "auth_error" || r["http_status"] != float64(401) || r["usage_status"] != "unknown" || r["usage_estimated"] == true || r["input_tokens"] != float64(0) || r["output_tokens"] != float64(0) {
				t.Fatalf("%s 401 row misclassified: %+v", wantKind, r)
			}
			if tm, _ := r["timing"].(map[string]any); tm == nil || tm["first_byte_ms"] == nil || tm["first_event_ms"] != nil {
				t.Fatalf("%s 401 timing invalid: %+v", wantKind, tm)
			}
		}
	})

	t.Run("workspace_startup_compact_401", func(t *testing.T) {
		w, _ := testWorkspace(t, func(rw http.ResponseWriter, r *http.Request) {
			http.Error(rw, `{"error":{"message":"unauthorized"}}`, http.StatusUnauthorized)
		})
		_, id := seedStartupMessages(t, w, []Message{{Role: RoleUser, Content: "Keep receipts."}})
		a, _, err := RestoreSession(filepath.Join(w.manager.dir, "config.json"), id)
		if err != nil {
			t.Fatal(err)
		}
		settings, err := Load(w.config)
		if err != nil {
			t.Fatal(err)
		}
		snapshot := compactionSettings(settings)
		limit := min(96000, max(1024, (snapshot.ContextBudget().InputLimit()-8192)/2))
		msg := Message{Role: RoleUser, Content: "history "}
		for EstimateMessages([]Message{msg}) < limit*3/4 {
			msg.Content += strings.Repeat("history ", 64)
		}
		for n := 0; n < 4; n++ {
			if err := a.Append("message", msg); err != nil {
				t.Fatal(err)
			}
		}
		a.Close()
		if _, err := w.prepareStartup(context.Background(), settings, w.greetingEpoch); err == nil {
			t.Fatal("expected prepareStartup 401 error")
		}
		rows := readAllUsageLedgerRows(t, w.manager.dir)
		if len(rows) != 1 {
			t.Fatalf("expected 1 startup_compact row, got %+v", rows)
		}
		r0 := rows[0]
		if r0["kind"] != "startup_compact" || r0["outcome"] != "failed" || r0["error_category"] != "auth_error" || r0["http_status"] != float64(401) || r0["usage_status"] != "unknown" || r0["usage_estimated"] == true || r0["input_tokens"] != float64(0) || r0["output_tokens"] != float64(0) {
			t.Fatalf("startup_compact 401 row misclassified: %+v", r0)
		}
		if tm, _ := r0["timing"].(map[string]any); tm == nil || tm["first_byte_ms"] == nil || tm["first_event_ms"] != nil {
			t.Fatalf("startup_compact 401 timing invalid: %+v", tm)
		}
	})

	t.Run("canvas_iris_chat_401_and_success_ttft", func(t *testing.T) {
		var calls atomic.Int32
		m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
			if calls.Add(1) == 1 {
				http.Error(w, `{"error":{"message":"invalid key"}}`, http.StatusUnauthorized)
				return
			}
			w.Header().Set("Content-Type", "text/event-stream")
			chunk := map[string]any{
				"id":      "iris-ok",
				"choices": []any{map[string]any{"index": 0, "delta": map[string]any{"content": "画布方案已确认。"}, "finish_reason": "stop"}},
				"usage":   map[string]any{"prompt_tokens": 88, "completion_tokens": 14},
			}
			fmt.Fprintf(w, "data: %s\n\ndata: [DONE]\n\n", rawJSON(chunk))
		})
		s, err := Load(m.config)
		if err != nil {
			t.Fatal(err)
		}
		s.APIProfiles[0].Protocol = ProtocolChat
		s.APIProfiles[0].Parameters = rawJSON(map[string]any{"stream": true, "max_tokens": 0})
		s.applyPoolProfile()
		if err := s.Save(); err != nil {
			t.Fatal(err)
		}
		h := NewWorkspaceHost(m.config, "", "")
		defer h.Close()
		owner, err := canvasOwner("proj-iris-telemetry")
		if err != nil {
			t.Fatal(err)
		}
		q1 := irisTurn{canvasImageOwner: owner, Action: "iris_turn", Request: "iris-01234567-1234-1234-1234-123456789aa1", Profile: "local-model", Message: "分析构图", Board: rawJSON(map[string]any{"read_only": true})}
		if _, err := h.irisChat(context.Background(), rawJSON(q1)); err == nil {
			t.Fatal("expected irisChat 401 failure")
		}
		q2 := irisTurn{canvasImageOwner: owner, Action: "iris_turn", Request: "iris-01234567-1234-1234-1234-123456789aa2", Profile: "local-model", Message: "分析构图", Board: rawJSON(map[string]any{"read_only": true})}
		if _, err := h.irisChat(context.Background(), rawJSON(q2)); err != nil {
			t.Fatalf("expected irisChat success, got %v", err)
		}
		cm, err := h.conversationManager()
		if err != nil {
			t.Fatal(err)
		}
		rows := readAllUsageLedgerRows(t, cm.dir)
		if len(rows) != 2 {
			t.Fatalf("expected 2 iris_chat rows, got %+v", rows)
		}
		r0, r1 := rows[0], rows[1]
		if r0["kind"] != "iris_chat" || r0["outcome"] != "failed" || r0["error_category"] != "auth_error" || r0["http_status"] != float64(401) || r0["usage_status"] != "unknown" || r0["usage_estimated"] == true || r0["input_tokens"] != float64(0) || r0["output_tokens"] != float64(0) {
			t.Fatalf("iris_chat 401 row misclassified: %+v", r0)
		}
		if tm, _ := r0["timing"].(map[string]any); tm == nil || tm["first_byte_ms"] == nil || tm["first_event_ms"] != nil {
			t.Fatalf("iris_chat 401 timing invalid: %+v", tm)
		}
		if r1["kind"] != "iris_chat" || r1["outcome"] != "succeeded" || r1["usage_status"] != "reported" || r1["input_tokens"] != float64(88) || r1["output_tokens"] != float64(14) {
			t.Fatalf("iris_chat succeeded row misclassified: %+v", r1)
		}
		if tm, _ := r1["timing"].(map[string]any); tm == nil || tm["first_byte_ms"] == nil || tm["first_event_ms"] == nil || tm["text_ms"] == nil {
			t.Fatalf("iris_chat succeeded row missing TTFT milestones: %+v", tm)
		}
	})
}

func TestRetryPartialResetPreventsStalePartialAccounting(t *testing.T) {
	var calls atomic.Int32
	m, _, s, job := retryAccountingFixture(t, false, func(w http.ResponseWriter, r *http.Request) {
		n := calls.Add(1)
		if n == 1 {
			w.Header().Set("Content-Type", "text/event-stream")
			chunk := map[string]any{
				"id": "partial-1",
				"choices": []any{map[string]any{
					"index": 0,
					"delta": map[string]any{"content": "partial text before drop"},
				}},
			}
			fmt.Fprintf(w, "data: %s\n\n", rawJSON(chunk))
			return // EOF without [DONE] -> triggers retry with partial output
		}
		// Final attempt fails immediately with non-retryable 401 and zero output.
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(`{"error":{"message":"invalid api key"}}`))
	})
	ctx, cancel := context.WithTimeout(WithProviderSession(context.Background(), m.owner), 10*time.Second)
	defer cancel()
	_, _, err := m.agentRequest(ctx, job, s, []Message{{Role: RoleUser, Content: "reset sawPartial on retry"}}, nil, "model")
	if err == nil {
		t.Fatal("expected 401 failure on attempt 2")
	}
	if calls.Load() != 2 || len(job.record.Usage) != 2 {
		t.Fatalf("expected 2 attempts and 2 usage rows, got calls=%d usage=%+v", calls.Load(), job.record.Usage)
	}
	u1, u2 := job.record.Usage[0], job.record.Usage[1]
	if u1.Outcome != "retried" || !u1.PartialOutput {
		t.Fatalf("attempt 1 should record retried partial output: %+v", u1)
	}
	if u2.Outcome != "failed" || u2.PartialOutput || u2.UsageStatus != "unknown" || u2.ErrorCategory != "auth_error" || u2.Input != 0 || u2.Output != 0 {
		t.Fatalf("attempt 2 inherited stale sawPartial from attempt 1: %+v", u2)
	}
}
