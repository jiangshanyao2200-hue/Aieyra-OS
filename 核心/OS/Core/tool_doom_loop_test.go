package CORE

import (
	"encoding/json"
	"reflect"
	"testing"

	agentcontract "github.com/aieyra/aieyra-os/agent/contract"
)

func TestToolDoomTrackerCircuitBreaksIdenticalFailuresAndResetsOnProgress(t *testing.T) {
	var tracker toolDoomTracker
	failCall := []ToolCall{{ID: "c1", Function: FunctionCall{Name: "read_file", Arguments: `{"path":"missing.go"}`}}}
	failMsgs := []Message{{Role: RoleTool, Name: "read_file", Content: `{"ok":false,"error":{"code":"not_found","message":"no such file"}}`}}

	for expected := 1; expected <= toolDoomCircuitLimit; expected++ {
		streak, tool := tracker.observe(failCall, failMsgs)
		if streak != expected || tool != "read_file" {
			t.Fatalf("turn %d: got streak=%d tool=%q, want %d/read_file", expected, streak, tool, expected)
		}
	}

	// Changing arguments resets streak to 1 (never trips on active troubleshooting).
	altCall := []ToolCall{{ID: "c2", Function: FunctionCall{Name: "read_file", Arguments: `{"path":"other.go"}`}}}
	if streak, _ := tracker.observe(altCall, failMsgs); streak != 1 {
		t.Fatalf("different arguments must reset streak to 1, got %d", streak)
	}

	// A successful tool call containing `"error":` inside source code resets streak to 0.
	okMsgs := []Message{{Role: RoleTool, Name: "read_file", Content: `{"ok":true,"content":"return map[string]any{\"error\": true}"}`}}
	if streak, tool := tracker.observe(altCall, okMsgs); streak != 0 || tool != "" {
		t.Fatalf("successful read_file containing error literal must reset tracker, got %d/%q", streak, tool)
	}

	// Intervening successful edit_file between repeated failing terminal runs prevents false trip.
	termCall := []ToolCall{{ID: "t1", Function: FunctionCall{Name: "terminal", Arguments: `{"command":"go test ./..."}`}}}
	termFail := []Message{{Role: RoleTool, Name: "terminal", Content: `{"ok":true,"command_ok":false,"error":"compile error"}`}}
	editCall := []ToolCall{{ID: "e1", Function: FunctionCall{Name: "edit_file", Arguments: `{"path":"a.go","old_string":"x","new_string":"y"}`}}}
	editOK := []Message{{Role: RoleTool, Name: "edit_file", Content: `{"ok":true,"action":"edited"}`}}
	for i := 0; i < 6; i++ {
		if streak, _ := tracker.observe(termCall, termFail); streak != 1 {
			t.Fatalf("round %d: expected streak=1 after edit progress, got %d", i, streak)
		}
		if streak, _ := tracker.observe(editCall, editOK); streak != 0 {
			t.Fatalf("round %d: expected edit success to reset streak, got %d", i, streak)
		}
	}

	// Mixed multi-call turn where at least one tool succeeded resets streak to 0.
	mixedCalls := []ToolCall{failCall[0], editCall[0]}
	mixedMsgs := []Message{failMsgs[0], editOK[0]}
	tracker.observe(failCall, failMsgs)
	if streak, _ := tracker.observe(mixedCalls, mixedMsgs); streak != 0 {
		t.Fatalf("mixed turn with one success must reset streak, got %d", streak)
	}
}

func TestCopyRecordDeepCloneIsolatesAllNestedReferencesAndMatchesJSON(t *testing.T) {
	promptOverride := "custom prompt"
	toolsOverride := []string{"read_file", "edit_file"}
	orig := AgentRecord{
		ID:     "agent-clone-1",
		Parent: "ws-1",
		State:  "running",
		Spec: AgentSpec{
			Kind:            "conversation",
			Tools:           []string{"read_file", "terminal"},
			ModelParameters: json.RawMessage(`{"reasoning_effort":"high"}`),
			Contract: &agentcontract.AgentContract{
				Acceptance:   []string{"all tests pass"},
				Deliverables: []string{"Core/matrix_agents.go"},
			},
			Attachments: []ComposerAttachment{{Name: "a.txt", Kind: "text"}},
		},
		Context:         &AgentContext{Tokens: 1200, Window: 200000},
		Failure:         &AgentFailure{Code: "upstream", Title: "503", Retryable: true},
		Usage:           []AgentUsage{{Model: "gpt-6", Input: 100, Output: 50}},
		Turns:           map[string]string{"req-1": "gen-1"},
		TurnGenerations: map[string]int{"req-1": 1},
		TurnHashes:      map[string]string{"req-1": "abc"},
		TurnAttachments: map[string][]ComposerAttachment{"req-1": {{Name: "b.txt"}}},
		PendingMessages: []workspaceMessage{{ID: "m1", Text: "hello", Artifacts: []WorkspaceArtifact{{Path: "out.txt"}}}},
		Compactions: map[string]*conversationCompaction{
			"cmp-1": {ID: "cmp-1", State: "completed", Outcome: &CompactionState{State: "completed"}},
		},
		Delivery: &AgentDelivery{Generation: 1, Artifacts: []agentcontract.AgentArtifact{{Path: "x.go", Bytes: 12}}},
		Reviews: []AgentReview{{
			RequestID: "rev-1",
			Checks:    []agentcontract.AgentCriterionCheck{{Criterion: 1, Verdict: "pass", Receipts: []agentcontract.AgentReceiptRef{{SessionID: 3}}}},
		}},
		History: []AgentOutcome{{
			Generation: 1,
			State:      "completed",
			Delivery:   &AgentDelivery{Generation: 1, Artifacts: []agentcontract.AgentArtifact{{Path: "h.go"}}},
		}},
		HumanRequests: []HumanRequest{{
			ID:       "hr-1",
			State:    "waiting_user",
			Decision: &HumanDecision{OptionID: "approve", Text: "ok"},
		}},
		Instance: &agentcontract.Instance{
			Schema:   1,
			Prompt:   &promptOverride,
			Tools:    &toolsOverride,
			Requests: map[string]string{"k": "v"},
			Current:  agentcontract.InstanceDefinition{Package: "eyra", AllowedTools: []string{"memory"}, Dependencies: map[string]string{"a": "1"}},
		},
	}

	cloned := copyRecord(orig)

	// Verify exact JSON equivalence with original before mutation.
	origJSON, _ := json.Marshal(orig)
	clonedJSON, _ := json.Marshal(cloned)
	if string(origJSON) != string(clonedJSON) {
		t.Fatalf("deep clone JSON diverged:\norig:   %s\ncloned: %s", origJSON, clonedJSON)
	}
	if !reflect.DeepEqual(orig, cloned) {
		t.Fatal("deep clone struct is not DeepEqual to original")
	}

	// Mutate every nested reference in the clone and verify zero aliasing back to orig.
	cloned.Spec.Tools[0] = "MUTATED"
	cloned.Spec.ModelParameters[0] = '['
	cloned.Spec.Contract.Acceptance[0] = "MUTATED"
	cloned.Spec.Attachments[0].Name = "MUTATED"
	cloned.Context.Tokens = 999999
	cloned.Failure.Code = "MUTATED"
	cloned.Usage[0].Input = 999
	cloned.Turns["req-1"] = "MUTATED"
	cloned.TurnGenerations["req-1"] = 99
	cloned.TurnHashes["req-1"] = "MUTATED"
	cloned.TurnAttachments["req-1"][0].Name = "MUTATED"
	cloned.PendingMessages[0].Artifacts[0].Path = "MUTATED"
	cloned.Compactions["cmp-1"].State = "failed"
	cloned.Compactions["cmp-1"].Outcome.State = "failed"
	cloned.Delivery.Artifacts[0].Path = "MUTATED"
	cloned.Reviews[0].Checks[0].Receipts[0].SessionID = 999
	cloned.History[0].Delivery.Artifacts[0].Path = "MUTATED"
	cloned.HumanRequests[0].Decision.OptionID = "reject"
	cloned.HumanRequests[0].Decision.Text = "MUTATED"
	*cloned.Instance.Prompt = "MUTATED"
	(*cloned.Instance.Tools)[0] = "MUTATED"
	cloned.Instance.Requests["k"] = "MUTATED"
	cloned.Instance.Current.AllowedTools[0] = "MUTATED"
	cloned.Instance.Current.Dependencies["a"] = "MUTATED"

	afterJSON, _ := json.Marshal(orig)
	if string(origJSON) != string(afterJSON) {
		t.Fatalf("mutating copyRecord output corrupted original AgentRecord!\nbefore: %s\nafter:  %s", origJSON, afterJSON)
	}
}

func BenchmarkCopyRecord(b *testing.B) {
	r := AgentRecord{
		ID:    "bench-1",
		State: "running",
		Usage: make([]AgentUsage, 40),
		Turns: map[string]string{"a": "1", "b": "2", "c": "3"},
		Spec:  AgentSpec{Tools: []string{"read_file", "edit_file", "terminal"}},
	}
	b.ReportAllocs()
	for i := 0; i < b.N; i++ {
		_ = copyRecord(r)
	}
}
