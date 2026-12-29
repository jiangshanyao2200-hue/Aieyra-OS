package request

import (
	"math"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestBuildNativeSkipsEmptySystemAndEmptyToolResultCacheControl(t *testing.T) {
	s := Profile{Protocol: ProtocolMessages, Model: "claude-test", OutputLimit: 1024}
	msgs := []Message{
		{Role: RoleSystem, Content: "   "},
		{Role: RoleSystem, Content: ""},
		{Role: RoleUser, Content: "run check"},
		{Role: RoleAssistant, ToolCalls: []ToolCall{{ID: "call_1", Type: "function", Function: protocol.FunctionCall{Name: "sh", Arguments: "{}"}}}},
		{Role: RoleTool, ToolCallID: "call_1", Content: ""},
		{Role: RoleUser, Content: "next"},
	}
	body := BuildNativeWithImages(s, msgs, false, nil, nil)
	if _, hasSys := body["system"]; hasSys {
		t.Fatalf("empty system messages should not emit spurious system block: %+v", body["system"])
	}
	turns := body["messages"].([]any)
	for _, turn := range turns {
		tm := turn.(map[string]any)
		blocks, _ := tm["content"].([]any)
		for _, b := range blocks {
			bm := b.(map[string]any)
			if bm["type"] == "tool_result" && bm["content"] == "" {
				if _, hasCache := bm["cache_control"]; hasCache {
					t.Fatalf("empty tool_result must not carry cache_control: %+v", bm)
				}
			}
		}
	}
}

func TestSanitizeCrossProtocolToolIDsUsesFIFOQueueForDuplicateForeignIDs(t *testing.T) {
	s := Profile{Protocol: ProtocolChat, Provider: "openai"}
	msgs := []Message{
		{
			Role:     RoleAssistant,
			Provider: "foreign",
			ToolCalls: []ToolCall{
				{ID: "dup", Type: "function", Function: protocol.FunctionCall{Name: "a", Arguments: "{}"}},
				{ID: "dup", Type: "function", Function: protocol.FunctionCall{Name: "b", Arguments: "{}"}},
			},
		},
		{Role: RoleTool, ToolCallID: "dup", Content: "res1"},
		{Role: RoleTool, ToolCallID: "dup", Content: "res2"},
	}
	out := sanitizeCrossProtocolToolIDs(msgs, s)
	id0, id1 := out[0].ToolCalls[0].ID, out[0].ToolCalls[1].ID
	if id0 == id1 {
		t.Fatalf("duplicate foreign tool IDs were not disambiguated: %q", id0)
	}
	if out[1].ToolCallID != id0 || out[2].ToolCallID != id1 {
		t.Fatalf("FIFO pairing broken: calls=(%q,%q) results=(%q,%q)", id0, id1, out[1].ToolCallID, out[2].ToolCallID)
	}
}

func TestCloneValueDetachesStringMapAndMergeRequestOptionsPropagatesMarshalError(t *testing.T) {
	orig := map[string]string{"a": "1"}
	cloned := cloneValue(orig).(map[string]string)
	cloned["a"] = "2"
	if orig["a"] != "1" {
		t.Fatal("cloneValue aliased map[string]string")
	}
	if _, err := mergeRequestOptions(map[string]any{"model": "m"}, map[string]any{"bad": math.NaN()}); err == nil {
		t.Fatal("expected mergeRequestOptions to propagate json.Marshal error on NaN")
	}
}
