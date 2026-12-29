package history

import (
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestCompactCutIgnoresEmptyToolCallIDAndPreservesCompleteToolBatches(t *testing.T) {
	messages := []protocol.Message{
		{Role: protocol.RoleUser, Content: "我们修改了接口配置并且保留了旧端口 9001"},
		{Role: protocol.RoleAssistant, ToolCalls: []protocol.ToolCall{{ID: ""}}},
		{Role: protocol.RoleUser, Content: "下一步"},
	}
	if cut := CompactCut(messages, 1, ""); cut != 2 {
		t.Fatalf("empty tool call ID deadlocked CompactCut: got %d want 2", cut)
	}

	pending := []protocol.Message{
		{Role: protocol.RoleUser, Content: "第一步"},
		{Role: protocol.RoleAssistant, ToolCalls: []protocol.ToolCall{{ID: "call-1"}}},
		{Role: protocol.RoleUser, Content: "未收尾工具时的插入消息"},
	}
	if cut := CompactCut(pending, 1, ""); cut != 0 {
		t.Fatalf("CompactCut split pending tool call: got %d want 0", cut)
	}

	// Regression: a tool result or assistant message starting with recallPrefix must
	// never pull the cut boundary backward across a tool call/result pair.
	const recallPrefix = "[回忆引用]"
	toolRecall := []protocol.Message{
		{Role: protocol.RoleUser, Content: "read file"},
		{Role: protocol.RoleAssistant, ToolCalls: []protocol.ToolCall{{ID: "c1"}}},
		{Role: protocol.RoleTool, ToolCallID: "c1", Content: recallPrefix + " file content"},
		{Role: protocol.RoleUser, Content: "next step"},
	}
	if cut := CompactCut(toolRecall, 1, recallPrefix); cut != 3 {
		t.Fatalf("CompactCut split tool pair on recallPrefix tool output: got %d want 3", cut)
	}
	// Counterexample: a genuine non-observation user recall message right before a user turn stays attached.
	userRecall := []protocol.Message{
		{Role: protocol.RoleUser, Content: "earlier turn"},
		{Role: protocol.RoleAssistant, Content: "done"},
		{Role: protocol.RoleUser, Content: recallPrefix + " prior fact"},
		{Role: protocol.RoleUser, Content: "latest turn"},
	}
	if cut := CompactCut(userRecall, 1, recallPrefix); cut != 2 {
		t.Fatalf("CompactCut detached genuine user recall message: got %d want 2", cut)
	}
}

func TestRecallMixedASCIICJKAndBudgetBounds(t *testing.T) {
	messages := []protocol.Message{
		{Role: protocol.RoleUser, Content: "我们修改了接口配置并且保留了旧端口 9001"},
		{Role: protocol.RoleAssistant, Content: "收到，记录中枢记忆同步策略"},
	}
	if got := Recall(messages, 2, "API接口配置", 1000, ""); !strings.Contains(got, "9001") {
		t.Fatalf("mixed ASCII+CJK query failed to recall: %q", got)
	}
	if got := Recall(messages, 2, "Aieyra中枢记忆", 1000, ""); !strings.Contains(got, "同步策略") {
		t.Fatalf("mixed brand+CJK query failed to recall: %q", got)
	}
	if got := Recall(messages, 2, "API接口配置", 0, ""); got != "" {
		t.Fatalf("zero token budget must return empty recall, got %q", got)
	}
	if got := Recall(messages, 0, "API接口配置", 1000, ""); got != "" {
		t.Fatalf("zero covered count must return empty recall, got %q", got)
	}
}
