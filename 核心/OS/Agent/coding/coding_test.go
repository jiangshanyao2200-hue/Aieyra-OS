package coding

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestOpenGuidingPromptAndUserCustomBoundaries(t *testing.T) {
	dir := t.TempDir()
	_ = os.WriteFile(filepath.Join(dir, "AGENTS.md"), []byte("Keep functions clean and readable."), 0644)

	gptPrompt := BuildSystemPromptWithOptions(PromptOptions{
		Model:          "gpt-6.2-sol",
		Workdir:        dir,
		UserBoundaries: "用户自定义边界：回答保持简洁直接。",
	})
	if !strings.Contains(gptPrompt, `family="gpt"`) || !strings.Contains(gptPrompt, "Keep functions clean") || !strings.Contains(gptPrompt, "用户自定义边界") {
		t.Fatalf("missing gpt hints, AGENTS.md, or user boundaries: %s", gptPrompt)
	}
	if !strings.Contains(BuildSystemPrompt("claude-haiku-5-5", ""), `family="claude"`) {
		t.Fatalf("missing claude hints")
	}
	if !strings.Contains(BuildSystemPrompt("k-gemini-flash", ""), `family="gemini"`) {
		t.Fatalf("missing gemini hints")
	}
	if strings.Contains(gptPrompt, "edit_dynamic_prompt") || strings.Contains(gptPrompt, "<work_guidance>") {
		t.Fatal("retired working notes leaked")
	}
	wrapped := WrapUntrusted("web_fetch", "raw page snippet")
	if !strings.Contains(wrapped, `<untrusted_context source="web_fetch">`) {
		t.Fatalf("unexpected untrusted envelope: %s", wrapped)
	}
}

func TestMicroCompactFoldsOldReadOnlyPreservesErrorsAndRecent(t *testing.T) {
	big := strings.Repeat("line of code\n", 400)
	msgs := []protocol.Message{
		{Role: "user", Content: "start"},
		{Role: "tool", Name: "read_file", Content: `{"ok":true,"content":"` + big + `"}`},
		{Role: "tool", Name: "terminal", Content: `{"ok":true,"command_ok":false,"error":"compile fail ` + big + `"}`},
		{Role: "tool", Name: "read_file", Content: `{"ok":true,"content":"` + big + `"}`},
		{Role: "user", Content: "latest"},
	}
	out, stats := MicroCompact(msgs, MicroCompactOptions{KeepRecentMessages: 2, MinFoldBytes: 512})
	if stats.FoldedCount != 1 || stats.SavedBytes <= 0 {
		t.Fatalf("expected exactly 1 folded bulky read-only message, got %+v", stats)
	}
	if !strings.Contains(out[1].Content, `"micro_compacted":true`) {
		t.Fatalf("old read_file was not folded")
	}
	if strings.Contains(out[2].Content, `"micro_compacted":true`) {
		t.Fatalf("error tool output must never be folded")
	}
	if strings.Contains(out[3].Content, `"micro_compacted":true`) {
		t.Fatalf("recent tail message must never be folded")
	}
}

func TestOpenModeAndOptionalReviewWithPrefixMemory(t *testing.T) {
	parts := SplitShellChain(`echo "a && b" && git reset --hard HEAD; ls | findstr go`)
	if len(parts) != 4 {
		t.Fatalf("expected 4 subcommands, got %d: %#v", len(parts), parts)
	}
	// Default open mode is generous and does not artificially block work
	openDec := EvaluateCommand(`git status && go test ./...`, ModeOpen, nil, nil)
	if !openDec.Allowed {
		t.Fatalf("open mode should allow normal commands: %+v", openDec)
	}
	// Explicit user-protected path is respected even in open mode
	protBlock := EvaluateCommand(`del "D:\Projects\Aieyra OS\file.txt"`, ModeOpen, []string{`D:\Projects\Aieyra OS`}, nil)
	if protBlock.Allowed || protBlock.Risk != RiskBlocked {
		t.Fatalf("expected user-protected path block, got %+v", protBlock)
	}
	// Optional review mode asks once, then remembers prefix
	reviewDec := EvaluateCommand(`echo ok && git reset --hard HEAD`, ModeReview, nil, nil)
	if reviewDec.Allowed || reviewDec.Risk != RiskNeedsReview {
		t.Fatalf("expected needs_review in ModeReview, got %+v", reviewDec)
	}
	rules := NewPrefixRuleStore()
	rules.Allow("git reset")
	afterAllow := EvaluateCommand(`git reset --hard HEAD`, ModeReview, nil, rules)
	if !afterAllow.Allowed {
		t.Fatalf("expected prefix_rule memory to allow command")
	}
	// Non-blocking helpful reminder hook
	pipe := NewHookPipeline()
	pipe.Register(HookStop, VerificationReminderHook)
	rem := pipe.Run(HookContext{Event: HookStop, EditedFiles: []string{"main.go"}, RanVerify: false})
	if rem.Block || rem.Diagnostic == "" {
		t.Fatalf("expected non-blocking diagnostic reminder, got %+v", rem)
	}
}

func TestExploreSubagentIsolatedReadOnlyLoop(t *testing.T) {
	dir := t.TempDir()
	_ = os.WriteFile(filepath.Join(dir, "calc.js"), []byte("function add(a, b) { return a + b; }\n"), 0644)

	round := 0
	res := RunExplore(context.Background(), ExploreRequest{
		Question:  "Find the add function",
		Workdir:   dir,
		MaxRounds: 4,
	}, func(_ context.Context, msgs []protocol.Message, tools []protocol.ToolDefinition) (protocol.Message, error) {
		round++
		if len(tools) != 3 {
			t.Fatalf("expected strictly 3 read-only tools, got %d", len(tools))
		}
		if round == 1 {
			return protocol.Message{
				Role: "assistant",
				ToolCalls: []protocol.ToolCall{
					{ID: "c1", Function: protocol.FunctionCall{Name: "grep_search", Arguments: `{"query":"function add"}`}},
					{ID: "c2", Function: protocol.FunctionCall{Name: "edit_file", Arguments: `{"path":"calc.js","old_string":"a","new_string":"b"}`}},
				},
			}, nil
		}
		// Verify edit_file was rejected as read-only and grep_search returned calc.js
		lastTools := msgs[len(msgs)-2:]
		if !strings.Contains(lastTools[0].Content, "calc.js") {
			t.Fatalf("expected grep_search to find calc.js, got %s", lastTools[0].Content)
		}
		if !strings.Contains(lastTools[1].Content, "read-only") {
			t.Fatalf("expected edit_file rejection in read-only explorer, got %s", lastTools[1].Content)
		}
		return protocol.Message{Role: "assistant", Content: "Found `add` in calc.js:1."}, nil
	})
	if !res.OK || res.Rounds != 2 || !strings.Contains(res.Summary, "calc.js:1") {
		t.Fatalf("unexpected explore result: %+v", res)
	}
}
