package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/privacy"
)

func TestStage111CommunityDirectCallRequiresConfirmedForMutations(t *testing.T) {
	svc := NewSettingsService(filepath.Join(t.TempDir(), "config.json"))
	for _, action := range []string{"reply", "topic_publish", "moderate", "withdraw", "center_withdraw", "center_apply"} {
		_, err := svc.Community(context.Background(), json.RawMessage(`{"action":"`+action+`"}`))
		if err == nil || !strings.Contains(err.Error(), "confirmed=true") {
			t.Fatalf("direct Community(%s) without confirmed=true should be rejected by consent gate, got err=%v", action, err)
		}
		_, errFalse := svc.Community(context.Background(), json.RawMessage(`{"action":"`+action+`","confirmed":false}`))
		if errFalse == nil || !strings.Contains(errFalse.Error(), "confirmed=true") {
			t.Fatalf("direct Community(%s) with confirmed=false should be rejected by consent gate, got err=%v", action, errFalse)
		}
	}
	// Read-only action should pass consent gate and fail only at bridge-unconnected check.
	_, err := svc.Community(context.Background(), json.RawMessage(`{"action":"status"}`))
	if err == nil || strings.Contains(err.Error(), "confirmed=true") {
		t.Fatalf("read-only Community(status) should not trigger consent gate: err=%v", err)
	}
}

func TestStage111RelCaseAwareUnicodeCaseFoldingNoPanic(t *testing.T) {
	// Exercise Unicode-expanding (İ U+0130, Ⱥ U+023A) and shrinking (K U+212A) folder names.
	base := filepath.Join(t.TempDir(), "\u0130\u0130\u0130dir")
	target := filepath.Join(base, "sub", "file.txt")
	rel, err := relCaseAware(base, target)
	if err != nil {
		t.Fatalf("relCaseAware failed on U+0130 path: %v", err)
	}
	if rel != filepath.Join("sub", "file.txt") {
		t.Fatalf("relCaseAware corrupted relative path on U+0130: got %q", rel)
	}

	// Short target right under U+0130 dir where len(prefix) > len(ct) previously panicked on Windows!
	shortTarget := filepath.Join(base, "a")
	relShort, err := relCaseAware(base, shortTarget)
	if err != nil || relShort != "a" {
		t.Fatalf("relCaseAware failed on short child of U+0130 dir: rel=%q err=%v", relShort, err)
	}

	// Kelvin U+212A shrinking folder name
	kelvinBase := filepath.Join(t.TempDir(), "\u212a\u212adir")
	kelvinTarget := filepath.Join(kelvinBase, "x.txt")
	relK, err := relCaseAware(kelvinBase, kelvinTarget)
	if err != nil || relK != "x.txt" {
		t.Fatalf("relCaseAware corrupted path on U+212A dir: rel=%q err=%v", relK, err)
	}
}

func TestStage111HistoryAndSubconsciousCompleteSecretRedaction(t *testing.T) {
	secret := "sk-abc+def/ghi=123&x<y>"
	variants := privacy.SecretVariants([]string{secret})
	rs := &historyReadSession{redactVariants: variants}

	samples := []string{
		secret,
		url.QueryEscape(secret),
		strings.ToLower(url.QueryEscape(secret)),
		url.PathEscape(secret),
		strings.ReplaceAll(secret, "/", `\/`),
	}
	for _, sample := range samples {
		redacted := rs.redact("prefix " + sample + " suffix")
		if strings.Contains(redacted, sample) || !strings.Contains(redacted, "[redacted]") {
			t.Fatalf("historyReadSession.redact leaked encoded secret %q -> %q", sample, redacted)
		}
	}

	// Subconscious diary title must also be redacted
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "config.json")
	if err := os.WriteFile(cfgPath, []byte(`{"api_key":"`+secret+`"}`), 0600); err != nil {
		t.Fatal(err)
	}
	w := &Workspace{
		manager: &AgentManager{config: cfgPath},
		sub: subconscious{
			diary:      &subDiary{ID: 1, Title: "Diary token=" + url.QueryEscape(secret)},
			activities: []subActivity{{ID: 1, Title: "Act " + strings.ReplaceAll(secret, "/", `\/`)}},
		},
	}
	view := w.subconsciousView()
	diary, ok := view["diary"].(subDiary)
	if !ok {
		t.Fatalf("expected subDiary in view, got %T", view["diary"])
	}
	if strings.Contains(diary.Title, "sk-abc") || !strings.Contains(diary.Title, "[redacted]") {
		t.Fatalf("subconsciousView leaked secret in diary title: %q", diary.Title)
	}
	acts := view["activities"].([]subActivity)
	if strings.Contains(acts[0].Title, "sk-abc") || !strings.Contains(acts[0].Title, "[redacted]") {
		t.Fatalf("subconsciousView leaked slash-escaped secret in activity: %q", acts[0].Title)
	}
}

func TestStage111TerminalReadShortFileNoSlicePanic(t *testing.T) {
	dir := t.TempDir()
	logPath := filepath.Join(dir, "short.log")
	// Write only 5 bytes on disk while LoggedBytes claims 100 bytes (truncated log).
	if err := os.WriteFile(logPath, []byte("hello"), 0600); err != nil {
		t.Fatal(err)
	}
	job := &shellJob{
		result: ShellResult{
			SessionID:   1,
			State:       "completed",
			TTY:         true,
			OutputRef:   logPath,
			LoggedBytes: 100,
		},
	}
	r := job.terminalRead(50, "sk-super-secret-token-123456")
	if r.TerminalOutput != "" || r.NextOffset != 50 {
		t.Fatalf("unexpected short-read terminal result: out=%q next=%d", r.TerminalOutput, r.NextOffset)
	}
}

func TestStage111OrchestrationAdvanceCursorNoRaceErrorOrFDLeak(t *testing.T) {
	dir := t.TempDir()
	logPath := filepath.Join(dir, "cell.jsonl")
	f, err := os.OpenFile(logPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		t.Fatal(err)
	}
	c := &executionCell{
		id:      "cell_test",
		state:   "running",
		log:     f,
		done:    make(chan struct{}),
		outputs: []ExecOutput{{Type: "text", Text: "hello"}},
	}
	// Simulate finish() completing while cursor < len(outputs) -> finish leaves c.log open.
	c.finish("completed", nil)
	if c.log == nil {
		t.Fatal("expected finish() to leave log open until unread output is consumed")
	}
	// Now advanceCursor consumes all output -> MUST close c.log using live c.state (no FD leak!).
	if err := c.advanceCursor(1, 0); err != nil {
		t.Fatalf("advanceCursor failed: %v", err)
	}
	if c.log != nil {
		t.Fatal("advanceCursor leaked open log FD after draining finished cell")
	}
	// Second advanceCursor after log closed must succeed cleanly without persistence_failed!
	if err := c.advanceCursor(1, 0); err != nil {
		t.Fatalf("advanceCursor after finish closed log should not fail: %v", err)
	}
}

func TestStage111MatrixQuoteSmartQuotesAndNoMutation(t *testing.T) {
	orig := []string{"cmd", "a\u2019;whoami;\u2018b"}
	snap := append([]string(nil), orig...)
	quoted := matrixShell(orig...)
	for i := range orig {
		if orig[i] != snap[i] {
			t.Fatalf("matrixShell mutated caller slice element %d: %q != %q", i, orig[i], snap[i])
		}
	}
	if runtime.GOOS == "windows" {
		if !strings.Contains(quoted, "\u2019\u2019") || !strings.Contains(quoted, "\u2018\u2018") {
			t.Fatalf("matrixQuote did not double-escape Unicode smart quotes on Windows: %q", quoted)
		}
	}
}

func TestStage111ExecutePlanToolsDoesNotOverwritePlanDocOnPersistFailure(t *testing.T) {
	dir := t.TempDir()
	planPath := filepath.Join(dir, "plan.md")
	initialContent := "# original committed plan\n"
	if err := os.WriteFile(planPath, []byte(initialContent), 0600); err != nil {
		t.Fatal(err)
	}
	ctx := context.WithValue(context.Background(), agentManagerKey{}, agentManagerContext{
		shell: &ShellManager{root: dir},
	})
	engine := &PlanEngine{}
	call := ToolCall{
		ID: "call-1",
		Function: FunctionCall{
			Name:      "update_plan",
			Arguments: `{"action":"create","title":"Uncommitted","plan_doc":"plan.md","phases":[{"title":"P1","steps":[{"title":"S1"}]}]}`,
		},
	}
	resp := Message{Role: RoleAssistant, ToolCalls: []ToolCall{call}}
	_, err := executePlanTools(ctx, engine, resp, "inv-fail", func(ToolTurn) error {
		return errors.New("simulated disk failure")
	})
	if err == nil {
		t.Fatal("expected persist failure to fail executePlanTools")
	}
	got, readErr := os.ReadFile(planPath)
	if readErr != nil {
		t.Fatal(readErr)
	}
	if string(got) != initialContent {
		t.Fatalf("plan_doc was overwritten on disk before persist committed: got %q", string(got))
	}
}

func TestStage111ResearchExcerptHandlesRuneExpandingUnicode(t *testing.T) {
	// 120 U+0130 runes (each folds from 1 rune -> 2 runes) before the match term "needle".
	line := strings.Repeat("\u0130", 120) + " TARGET_NEEDLE_HERE " + strings.Repeat("z", 200)
	ex := researchExcerpt(line, []string{"target_needle_here"}, 180)
	if !strings.Contains(ex, "TARGET_NEEDLE_HERE") {
		t.Fatalf("researchExcerpt overshot match on U+0130 prefix: got %q", ex)
	}
}

func TestStage111WaitTeamBoundaryNilJobDoesNotPanic(t *testing.T) {
	m := &AgentManager{jobs: map[string]*agentJob{}}
	w := &Workspace{
		manager:  m,
		state:    workspaceState{ID: "ws-1"},
		notified: make(chan struct{}, 1),
	}
	// Missing job ID must return an error cleanly instead of panicking on nil job.done under m.mu!
	_, _ = w.waitTeamBoundary(context.Background(), "nonexistent-job-id")
	// Verify mutex was cleanly unlocked (would deadlock if panic left lock held or wasn't unlocked).
	m.mu.Lock()
	m.mu.Unlock()
}
