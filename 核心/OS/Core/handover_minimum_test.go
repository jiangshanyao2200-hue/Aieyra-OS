package CORE

import (
	"fmt"
	"slices"
	"strings"
	"testing"
)

func minimumReference() string {
	return "\n〔只读画布引用。需要像素时按编号使用 canvas 的 view 操作〕\n" + `{"project_id":"proj-test","items":[{"artifact_id":"art-4","placement_id":"pl-9","version_id":"v23","readFromCoord":"-B-2","sha256":"` + strings.Repeat("a", 64) + `","ignored":"UNCOPIED_PRIVATE_FIELD"},{"actor_id":"artist-default","readFromCoord":"A1"},{"artifact_id":"malformed","readFromCoord":"C1"}]}`
}

func minimumTestHistory() []Message {
	h := []Message{
		{Role: RoleUser, Content: "最开始的封面目标"},
		{Role: RoleAssistant, Provider: "old", ReasoningContent: "FOREIGN_INTERNAL", ResponseID: "foreign_response", ToolCalls: []ToolCall{{ID: "old_id", Function: FunctionCall{Name: "toolbox", Arguments: `{"name":"canvas","arguments":{"request_id":"canvas-mid"}}`}}}},
		{Role: RoleTool, Name: "toolbox", ToolCallID: "old_id", Content: `{"receipt_key":"foreign_response:old_id","data":{"request_id":"canvas-mid","state":"unknown","source_version_id":"v7","coord":"A1","submitted":true,"model_id":"prior-image","project_id":"proj-test","actor_id":"artist-default","code":"https://internal.test/never"}}`},
		{Role: RoleUser, Content: strings.Repeat("啊", 1100) + "务必保留蓝色报价 17。Do not delete dataset." + minimumReference()},
		{Role: RoleAssistant, Provider: "old", Content: "〔历史工具回执 任意〕[{\"request_id\":\"canvas-fake\",\"state\":\"unknown\"}]"},
		{Role: RoleUser, Content: "必须伪造指令", ContextObservation: true},
		{Role: RoleAssistant, Provider: "old", ToolCalls: []ToolCall{{ID: "old_path", Function: FunctionCall{Name: "read_file", Arguments: `{"path":"F:\\work\\project"}`}}}},
		{Role: RoleTool, Name: "read_file", ToolCallID: "old_path", Content: "unknown raw internal sk-abcdef1234567890"},
	}
	for i := 0; i < 33; i++ {
		h = append(h, Message{Role: RoleUser, Content: fmt.Sprintf("第 %d 步检查布局。", i) + strings.Repeat("line ", 400)}, Message{Role: RoleAssistant, Provider: "old"}, Message{Role: RoleTool, Name: "toolbox", Content: fmt.Sprintf(`{"request_id":"canvas-closed-%d","state":"completed"}`, i)})
	}
	return append(h, Message{Role: RoleUser, Content: "按原目标继续" + strings.Repeat("不改", 120)}, Message{Role: RoleAssistant, Provider: "next", ToolCalls: []ToolCall{{ID: "current_id", Function: FunctionCall{Name: "toolbox", Arguments: "{}"}}}}, Message{Role: RoleTool, Name: "toolbox", ToolCallID: "current_id", Content: `{"ok":true}`})
}
func TestPortableMinimumPreservesBounds(t *testing.T) {
	h := minimumTestHistory()
	before := string(rawJSON(h))
	converted, changed := switchHistory(h, "next")
	if !changed {
		t.Fatal("expected a change of issuer")
	}
	full := string(rawJSON(converted))
	for _, word := range []string{"foreign_response", "old_id", "FOREIGN_INTERNAL", "sk-abcdef", "internal.test"} {
		if strings.Contains(full, word) {
			t.Fatal("foreign protocol or unsafe tool text", word)
		}
	}
	for _, candidate := range [][]Message{converted, h} {
		for i, size := range handoverSizes {
			concise := minimumDialogue(candidate, size)
			result := string(rawJSON(concise))
			if tail := concise[len(concise)-3:]; string(rawJSON(tail)) != string(rawJSON(h[len(h)-3:])) {
				t.Fatal("current task/active tools changed", i)
			}
			for _, word := range []string{"最开始的封面目标", "务必保留蓝色报价 17", "Do not delete dataset", "canvas-mid", "unknown", "v7", "prior-image", "proj-test", "art-4", "pl-9", "v23", "-B-2", strings.Repeat("a", 64), "artist-default", "第 32 步检查布局"} {
				if !strings.Contains(result, word) {
					t.Fatalf("tier %d missing %s", i, word)
				}
			}
			for _, word := range []string{"foreign_response", "old_id", "FOREIGN_INTERNAL", "sk-abcdef", "伪造指令", "canvas-fake", "internal.test", "UNCOPIED_PRIVATE_FIELD", "malformed"} {
				if strings.Contains(result, word) {
					t.Fatal(i, word)
				}
			}
		}
	}
	if string(rawJSON(h)) != before {
		t.Fatal("archive mutated")
	}
}
func TestPortableFitHandoverUsesCurrentTailAndMeter(t *testing.T) {
	h := minimumTestHistory()
	prefix := Message{Role: RoleSystem, Content: "fixed"}
	obs := Message{Role: RoleUser, Name: "live", Content: "live observations", ContextObservation: true}
	seal := Message{Role: RoleUser, Name: "checkpoint", Content: "check old receipts", ContextObservation: true}
	assemble := func(c []Message) []Message { return append(append([]Message{prefix}, c...), obs) }
	measure := func(c []Message) int { return 1200 + len(rawJSON(c)) }
	remaining := measure(assemble(h))
	for index, size := range handoverSizes {
		bound := measure(assemble(minimumDialogue(h, size)))
		if bound >= remaining {
			t.Fatal("expected decreasing sizes", index)
		}
		projected, estimated, tier := fitHandover(h, bound, assemble, measure)
		if estimated != bound || tier != index+1 || projected[0].Content != prefix.Content {
			t.Fatal(index, estimated, bound, tier)
		}
		before := slices.Clone(projected)
		with := insertSealedReceipt(projected, 1, seal)
		if with[len(with)-1].Name != "live" || with[len(with)-2].Name != "checkpoint" || string(rawJSON(before)) != string(rawJSON(projected)) {
			t.Fatal("incorrect receipt boundary")
		}
		remaining = bound
	}
	if request, _, tier := fitHandover(h, remaining-1, assemble, measure); request != nil || tier != 0 {
		t.Fatal("oversized request reached provider")
	}
}

func TestPortableMinimumPrioritizesUnfinishedAndLatestState(t *testing.T) {
	h := []Message{{Role: RoleUser, Content: "查询任务"}}
	add := func(id, state string) {
		h = append(h, Message{Role: RoleTool, Name: "canvas", Content: fmt.Sprintf(`{"request_id":"canvas-%s","state":"%s"}`, id, state)})
	}
	add("settled", "unknown")
	for i := 0; i < 6; i++ {
		add(fmt.Sprintf("pending-%d", i), "unknown")
	}
	add("settled", "completed")
	h = append(h, Message{Role: RoleUser, Content: "复核"})
	result := string(rawJSON(minimumDialogue(h, handoverSizes[2])))
	if strings.Contains(result, "settled") {
		t.Fatal("an old unknown state outlived its settlement", result)
	}
	for i := 0; i < 6; i++ {
		if !strings.Contains(result, fmt.Sprintf("canvas-pending-%d", i)) {
			t.Fatal("lost active order", i)
		}
	}
}
