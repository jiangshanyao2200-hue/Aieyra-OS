package memory

import (
	"encoding/json"
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"strings"
	"testing"
)

func TestTranscriptRowsKeywordRedactionPreservesValidJSON(t *testing.T) {
	// Even if a caller passes a redactor replacing JSON keywords or keys
	// ("true", "null", "role", "content", "none"), TranscriptRows must only
	// redact JSON string values and never corrupt JSON syntax or keys.
	badRedact := func(s string) string {
		for _, tok := range []string{"true", "null", "role", "content", "none", "sk-secret-value"} {
			s = strings.ReplaceAll(s, tok, "[redacted]")
		}
		return s
	}
	msgs := []Message{
		{
			Role:    RoleUser,
			Content: "here is sk-secret-value and none and true",
			ToolCalls: []protocol.ToolCall{{
				ID:   "call_1",
				Type: "function",
				Function: protocol.FunctionCall{
					Name:      "exec",
					Arguments: `{"cmd":"echo sk-secret-value","flag":true}`,
				},
			}},
		},
	}
	rows := TranscriptRows("sess/1", 0, msgs, badRedact)
	if len(rows) != 1 {
		t.Fatalf("expected 1 row, got %d", len(rows))
	}
	if !json.Valid([]byte(rows[0].Payload)) {
		t.Fatalf("redaction produced invalid JSON payload: %s", rows[0].Payload)
	}
	var decoded map[string]any
	if err := json.Unmarshal([]byte(rows[0].Payload), &decoded); err != nil {
		t.Fatalf("failed to unmarshal redacted payload: %v", err)
	}
	if _, ok := decoded["role"]; !ok {
		t.Fatalf("JSON object key 'role' was corrupted: %s", rows[0].Payload)
	}
	if _, ok := decoded["content"]; !ok {
		t.Fatalf("JSON object key 'content' was corrupted: %s", rows[0].Payload)
	}
	if strings.Contains(rows[0].Payload, "sk-secret-value") {
		t.Fatalf("secret leaked into redacted payload: %s", rows[0].Payload)
	}
}

func TestTranscriptHistoryAndOriginalEnforceProjectIsolation(t *testing.T) {
	s := pacTestStore(t)
	pacTestTranscript(t, s, "project:alpha", "alpha/1", []Message{
		{Role: RoleUser, Content: "alpha secret prompt"},
		{Role: RoleAssistant, Content: "alpha secret answer"},
	})
	pacTestTranscript(t, s, "project:beta", "beta/1", []Message{
		{Role: RoleUser, Content: "beta confidential prompt"},
		{Role: RoleAssistant, Content: "beta confidential answer"},
	})

	// Project alpha must only see alpha rows in transcript_history
	res := memoryCall(t, s, memoryRow{"action": "transcript_history", "exclude_prefix": "cur/", "limit": 20}, "project:alpha", "test")
	rows := res["rows"].([]memoryRow)
	if len(rows) != 2 {
		t.Fatalf("expected 2 alpha rows, got %d: %v", len(rows), rows)
	}
	for _, r := range rows {
		if memString(r["session"]) != "alpha/1" {
			t.Fatalf("cross-project transcript leaked into alpha history: %v", r)
		}
	}

	// Project alpha must NOT be able to fetch beta's original entry by ID
	_, err := s.Call(t.Context(), memoryRow{"action": "transcript_history_original", "entry_id": "memory:beta/1:0"}, "project:alpha", "test")
	if err == nil {
		t.Fatal("expected transcript_history_original to reject cross-project entry_id")
	}

	// Project beta CAN fetch its own original entry
	own := memoryCall(t, s, memoryRow{"action": "transcript_history_original", "entry_id": "memory:beta/1:0"}, "project:beta", "test")
	row := own["row"].(memoryRow)
	if memString(row["content"]) != "beta confidential prompt" {
		t.Fatalf("unexpected own original content: %v", row)
	}
}
