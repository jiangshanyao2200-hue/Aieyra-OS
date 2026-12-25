package CORE

import (
	"bytes"
	"encoding/json"
	"slices"
	"testing"
)

func TestDeepSeekAppendOnlyHomePrefix(t *testing.T) {
	for _, wire := range []string{ProtocolChat, ProtocolResponses} {
		t.Run(wire, func(t *testing.T) {
			settings := &Settings{BaseURL: "https://api.deepseek.com", Model: "deepseek-flash", APIProtocol: wire, ThinkingType: "enabled"}
			if !deepSeekAppendOnly(settings) {
				t.Fatal("the official endpoint did not enable the cache tape")
			}
			tools := []ToolDefinition{{Type: "function", Name: "read_file", Parameters: map[string]any{"type": "object"}}}
			history := []Message{{Role: RoleUser, Content: "first request"}}
			observations := []Message{
				{Role: RoleSystem, Name: "coding_craft_guidance", Content: "initial work prompt"},
				{Role: RoleUser, Name: "pac_memory", Content: "initial memory"},
			}
			var previous []json.RawMessage
			job := &agentJob{}
			submit := func(wantDelta int) {
				t.Helper()
				update := eyraContextUpdate(true, true, history, observations)
				if len(update.Messages) != wantDelta {
					t.Fatalf("context delta length is %d, expected %d", len(update.Messages), wantDelta)
				}
				if wantDelta > 0 {
					// Restore through the typed archive decoder so provenance is exercised.
					restored, err := decodeRuntimeContext(rawJSON(update))
					if err != nil {
						t.Fatal(err)
					}
					history = append(history, restored.Messages...)
				}
				dialogue := eyraDialogueHistory(history, true, settings.ProviderIdentity(), true)
				if dialogue.archiveCut(len(dialogue.messages)) != len(history) {
					t.Fatal("model projection lost archive coordinates")
				}
				messages := append([]Message{{Role: RoleSystem, Content: "fixed contract"}}, dialogue.messages...)
				fingerprint := trackCachePrefix(job, settings, messages, tools)
				if previous != nil && fingerprint.ChangedSection != "" {
					t.Fatalf("previous request changed in %s", fingerprint.ChangedSection)
				}
				var body []byte
				var err error
				if wire == ProtocolChat {
					body, err = json.Marshal(BuildRequest(settings, messages, true))
				} else {
					body, err = json.Marshal(BuildResponsesRequest(settings, messages, true, tools))
				}
				var req struct {
					Input    []json.RawMessage
					Messages []json.RawMessage
				}
				if err != nil {
					t.Fatal(err)
				}
				if err := json.Unmarshal(body, &req); err != nil {
					t.Fatal(err)
				}
				current := req.Messages
				if wire == ProtocolResponses {
					current = req.Input
				}
				equal := func(a, b json.RawMessage) bool { return bytes.Equal(a, b) }
				if len(current) < len(previous) || !slices.EqualFunc(previous, current[:len(previous)], equal) {
					t.Fatal("previous serialized messages did not remain a byte-for-byte prefix")
				}
				previous = current
			}
			submit(2)
			history = append(history,
				Message{Role: RoleAssistant, ReasoningContent: "original provider reasoning", Provider: settings.ProviderIdentity(), ToolCalls: []ToolCall{{ID: "call_1", Function: FunctionCall{Name: "read_file", Arguments: "{}"}}}},
				Message{Role: RoleTool, Name: "read_file", ToolCallID: "call_1", Content: "file result"},
			)
			submit(0)
			history = append(history, Message{Role: RoleAssistant, Content: "answer"}, Message{Role: RoleUser, Content: "second request"})
			observations[0].Content = "revised work prompt"
			submit(1)
			observations = observations[:1]
			submit(1)
		})
	}
}
