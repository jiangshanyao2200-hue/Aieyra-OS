package CORE

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStage117GroupToolIdempotencyAndSecretRedaction(t *testing.T) {
	dir := t.TempDir()
	cfg := filepath.Join(dir, "Config", "config.json")
	if err := os.MkdirAll(filepath.Dir(cfg), 0700); err != nil {
		t.Fatal(err)
	}
	const secret = "sk-stage117-super-secret-token-9876543210"
	cfgJSON := `{"api_key":"` + secret + `"}`
	if err := os.WriteFile(cfg, []byte(cfgJSON), 0600); err != nil {
		t.Fatal(err)
	}
	m, err := newAgentManager(cfg, "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", nil, filepath.Join(dir, "agents"))
	if err != nil {
		t.Fatal(err)
	}
	defer m.Close()

	const groupID = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
	const memberSess = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
	g := &conversationGroup{
		ID:      groupID,
		Name:    "Stage117 Group",
		Created: "2026-12-27T00:00:00Z",
		Host:    groupMember{Contact: groupHost, Session: memberSess},
	}
	if err := m.writeGroup(g); err != nil {
		t.Fatal(err)
	}

	baseCtx := context.WithValue(context.Background(), groupToolKey{}, groupToolContext{
		manager: m,
		group:   groupID,
		session: memberSess,
	})

	// 1. Two distinct tool invocations that reuse bare call.ID ("call_0") must BOTH succeed
	// without hitting request_id conflict, and secret in post text must be redacted.
	ctx1 := context.WithValue(baseCtx, toolInvocationKey{}, "turn1:call_0")
	res1 := executeGroupTool(ctx1, ToolCall{
		ID: "call_0",
		Function: FunctionCall{
			Name:      "group",
			Arguments: `{"action":"post","text":"leaked key is ` + secret + `"}`,
		},
	})
	if !res1.OK {
		t.Fatalf("first group post failed: %+v", res1.Error)
	}

	ctx2 := context.WithValue(baseCtx, toolInvocationKey{}, "turn2:call_0")
	res2 := executeGroupTool(ctx2, ToolCall{
		ID: "call_0",
		Function: FunctionCall{
			Name:      "group",
			Arguments: `{"action":"post","text":"second distinct turn note"}`,
		},
	})
	if !res2.OK {
		t.Fatalf("second group post with reused call.ID but distinct toolInvocationKey failed: %+v", res2.Error)
	}

	// 2. Replaying the EXACT same toolInvocationKey with different text still detects conflict.
	resConflict := executeGroupTool(ctx2, ToolCall{
		ID: "call_0",
		Function: FunctionCall{
			Name:      "group",
			Arguments: `{"action":"post","text":"mutated replay body"}`,
		},
	})
	if resConflict.OK || resConflict.Error == nil || !strings.Contains(resConflict.Error.Message, "request_id conflict") {
		t.Fatalf("expected request_id conflict on mutated replay, got ok=%v err=%+v", resConflict.OK, resConflict.Error)
	}

	// Verify persisted note from res1 was redacted on write.
	reloaded, err := m.readGroup(groupID)
	if err != nil {
		t.Fatal(err)
	}
	rawLog, err := os.ReadFile(m.groupLogPath(groupID))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(rawLog), secret) {
		t.Fatalf("persisted group log leaked secret: %s", string(rawLog))
	}

	// 3. Even if a legacy unredacted message already exists in the log, groupView,
	// groupList, and executeGroupTool(read) must all redact it before returning.
	if _, err := m.appendGroupMessage(reloaded, groupMessage{
		From:  "user",
		Name:  "你",
		Kind:  "chat",
		Text:  "legacy token " + secret,
		Brief: "brief " + secret,
	}); err != nil {
		t.Fatal(err)
	}

	view, err := m.groupView(reloaded, 0, 0)
	if err != nil {
		t.Fatal(err)
	}
	viewJSON, _ := json.Marshal(view)
	if strings.Contains(string(viewJSON), secret) {
		t.Fatalf("groupView leaked secret: %s", string(viewJSON))
	}

	rows, err := m.groupList(false)
	if err != nil {
		t.Fatal(err)
	}
	listJSON, _ := json.Marshal(rows)
	if strings.Contains(string(listJSON), secret) {
		t.Fatalf("groupList leaked secret: %s", string(listJSON))
	}

	readRes := executeGroupTool(baseCtx, ToolCall{
		ID: "call_read",
		Function: FunctionCall{
			Name:      "group",
			Arguments: `{"action":"read","limit":10}`,
		},
	})
	if !readRes.OK {
		t.Fatalf("group read failed: %+v", readRes.Error)
	}
	if strings.Contains(string(readRes.Data), secret) {
		t.Fatalf("executeGroupTool(read) leaked secret: %s", string(readRes.Data))
	}
}
