// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Agent/context/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestChangedToolArgumentsInvalidateObservedTokenCount; TestMeterPrefixOwnsNestedMessageData
// Impact: python -B scripts/code-atlas.py show Agent/context/budget_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package context

import (
	"encoding/json"
	"math"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestChangedToolArgumentsInvalidateObservedTokenCount(t *testing.T) {
	messages := []protocol.Message{{Role: protocol.RoleAssistant, ToolCalls: []protocol.ToolCall{{ID: "call", Function: protocol.FunctionCall{Name: "write", Arguments: "old"}}}}}
	meter := TokenMeter{}
	meter.ObserveRequest(messages, 100)
	messages[0].ToolCalls[0].Function.Arguments = strings.Repeat("new content ", 1000)
	if estimate := meter.Estimate(messages); estimate < 2000 {
		t.Fatal("changed request reused an old provider count", estimate)
	}
}

func TestMeterPrefixOwnsNestedMessageData(t *testing.T) {
	cases := map[string]func(*protocol.Message){
		"tool arguments":    func(m *protocol.Message) { m.ToolCalls[0].Function.Arguments = "changed" },
		"tool signature":    func(m *protocol.Message) { m.ToolCalls[0].ExtraContent[1] = 'y' },
		"tool index":        func(m *protocol.Message) { *m.ToolCalls[0].Index = 9 },
		"incomplete call":   func(m *protocol.Message) { m.IncompleteTools[0].Function.Name = "changed" },
		"image":             func(m *protocol.Message) { m.Images[0].Asset = "changed" },
		"response item":     func(m *protocol.Message) { m.ResponseItems[0][1] = 'y' },
		"native content":    func(m *protocol.Message) { m.NativeContent[1] = 'y' },
		"reasoning details": func(m *protocol.Message) { m.ReasoningDetails[1] = 'y' },
	}
	for name, mutate := range cases {
		t.Run(name, func(t *testing.T) {
			index := 2
			messages := []protocol.Message{{Role: protocol.RoleAssistant, FinishReason: "stop", Content: strings.Repeat("context ", 500),
				ToolCalls:       []protocol.ToolCall{{Index: &index, ID: "call", Function: protocol.FunctionCall{Name: "read", Arguments: "original"}, ExtraContent: json.RawMessage(`"x"`)}},
				IncompleteTools: []protocol.ToolCall{{Function: protocol.FunctionCall{Name: "partial"}}},
				Images:          []protocol.ImageAttachment{{Asset: "original"}}, ResponseItems: []json.RawMessage{json.RawMessage(`"x"`)},
				NativeContent: json.RawMessage(`"x"`), ReasoningDetails: json.RawMessage(`"x"`)}}
			meter := TokenMeter{}
			meter.ObserveRequest(messages, 100)
			before, _ := json.Marshal(meter.Prefix)
			mutate(&messages[0])
			after, _ := json.Marshal(meter.Prefix)
			if string(before) != string(after) {
				t.Fatal("observed prefix changed with caller-owned message data")
			}
			if meter.Prefix[0].FinishReason != "stop" {
				t.Fatal("non-wire message metadata lost while snapshotting")
			}
		})
	}
}

func TestEstimateMessagesIgnoresOpaqueSignaturesAndInlineData(t *testing.T) {
	blob := strings.Repeat("A", 60000)
	msgs := []protocol.Message{
		{
			Role:             protocol.RoleAssistant,
			Content:          "ok",
			NativeContent:    json.RawMessage(`[{"type":"thinking","thinking":"short","signature":"` + blob + `"},{"type":"redacted_thinking","data":"` + blob + `"},{"thoughtSignature":"` + blob + `","inlineData":{"mimeType":"image/png","data":"` + blob + `"}}]`),
			ReasoningDetails: json.RawMessage(`[{"type":"reasoning.encrypted","data":"` + blob + `"}]`),
			ExtraContent:     json.RawMessage(`{"google":{"thought_signature":"` + blob + `"}}`),
		},
		{
			Role:    protocol.RoleAssistant,
			Content: "call",
			ToolCalls: []protocol.ToolCall{{
				ID:           "c1",
				Function:     protocol.FunctionCall{Name: "read", Arguments: "{}"},
				ExtraContent: json.RawMessage(`{"google":{"thought_signature":"` + blob + `"}}`),
			}},
		},
	}
	got := EstimateMessages(msgs)
	if got > 1000 {
		t.Fatalf("EstimateMessages counted opaque blobs as text tokens: got %d", got)
	}
	// Verify caller-owned ToolCalls ExtraContent was not mutated.
	if !strings.Contains(string(msgs[1].ToolCalls[0].ExtraContent), blob[:16]) {
		t.Fatal("EstimateMessages mutated caller ToolCalls.ExtraContent")
	}
}

func TestTokenMeterAndThresholdResistNaNInfAndNonPositivePercent(t *testing.T) {
	msgs := []protocol.Message{{Role: protocol.RoleUser, Content: "hello world"}}
	meter := TokenMeter{Scale: math.NaN(), Offset: math.Inf(1)}
	if est := meter.Estimate(msgs); est <= 0 {
		t.Fatalf("NaN/Inf poisoned TokenMeter.Estimate: %d", est)
	}
	meter.Observe(100, 150)
	if math.IsNaN(meter.Scale) || math.IsInf(meter.Scale, 0) || math.IsNaN(meter.Offset) || math.IsInf(meter.Offset, 0) {
		t.Fatalf("Observe did not heal NaN/Inf meter: %+v", meter)
	}
	b := Budget{Window: 128000, Output: 4096, Percent: -10}
	if got := b.Threshold(); got != 0 {
		t.Fatalf("negative Percent produced non-zero Threshold: %d", got)
	}
	// Calibrated Scale must apply to newly appended delta messages on prefix-match fast path.
	prefix := []protocol.Message{{Role: protocol.RoleUser, Content: "initial"}}
	deltaMsg := protocol.Message{Role: protocol.RoleTool, Content: strings.Repeat("code token ", 250)}
	deltaEst := EstimateMessages([]protocol.Message{deltaMsg})
	scaled := TokenMeter{Scale: 2.0, PromptTokens: 1000, Prefix: prefix}
	gotScaled := scaled.Estimate(append(append([]protocol.Message{}, prefix...), deltaMsg))
	wantMin := 1000 + deltaEst*2
	if gotScaled < wantMin {
		t.Fatalf("prefix fast path dropped calibrated Scale on delta: got=%d want>=%d (deltaEst=%d)", gotScaled, wantMin, deltaEst)
	}
}
