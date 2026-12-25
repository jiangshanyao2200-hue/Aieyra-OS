package request

import (
	"encoding/json"
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"strings"
	"testing"
)

func TestMixedOriginToolPairsSurviveReturn(t *testing.T) {
	const signed = "opaque:issuer/signed.1"
	current := "official|scope:A"
	var history []Message
	for _, origin := range []string{"other", "third", current} {
		history = append(history, Message{Role: RoleAssistant, Provider: origin, Content: "text-" + origin,
			ToolCalls:     []ToolCall{{ID: signed, Type: "function", Function: protocol.FunctionCall{Name: "fixture", Arguments: "{}"}, ExtraContent: rawJSON(map[string]string{"secret": origin})}},
			ResponseItems: []json.RawMessage{rawJSON(map[string]string{"type": "function_call", "call_id": signed, "name": "fixture", "arguments": "{}", "signature": "issued-" + origin})}},
			Message{Role: RoleTool, ToolCallID: signed, Content: "receipt-" + origin, Name: "fixture"})
	}
	before, _ := json.Marshal(history)
	r := BuildResponses(Profile{Provider: current, Protocol: ProtocolResponses}, history, true, nil, nil)
	b, err := json.Marshal(r)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(b), "issued-other") || strings.Contains(string(b), "issued-third") || !strings.Contains(string(b), "issued-"+current) {
		t.Fatal("incorrect opaque item admission")
	}
	var seen = map[string]bool{}
	var pending string
	for _, raw := range r.Input {
		var item struct {
			Type string
			ID   string `json:"call_id"`
		}
		if json.Unmarshal(raw, &item) != nil {
			t.Fatal("invalid item")
		}
		switch item.Type {
		case "function_call":
			if seen[item.ID] || item.ID == "" || pending != "" {
				t.Fatalf("duplicate call %q", item.ID)
			}
			seen[item.ID] = true
			pending = item.ID
		case "function_call_output":
			if item.ID != pending || pending == "" {
				t.Errorf("bad pair %q %q", item.ID, pending)
			}
			pending = ""
		}
	}
	if len(seen) != 3 || !seen[signed] || pending != "" {
		t.Fatal("signed pair changed")
	}
	after, _ := json.Marshal(history)
	if string(before) != string(after) {
		t.Fatal("archive modified")
	}
}
func TestForeignHostedStepsDoNotBecomeEmptyTurns(t *testing.T) {
	history := []Message{
		{Role: RoleUser, Content: "request"},
		{Role: RoleAssistant, Provider: "other", ResponseItems: []json.RawMessage{rawJSON(map[string]string{"type": "tool_search_call"})}},
		{Role: RoleAssistant, Provider: "other", NativeContent: json.RawMessage(`[{"type":"thinking"}]`)},
		{Role: RoleAssistant, Provider: "other", Content: "answer"},
	}
	chat := BuildChat(Profile{Provider: "next", Protocol: ProtocolChat}, history, true, nil)
	if len(chat.Messages) != 2 || chat.Messages[1].Content != "answer" {
		t.Fatal("non-portable empty assistant turns in chat")
	}
	if got := sanitizeCrossProtocolToolIDs(history, Profile{Provider: "other"}); len(got) != 4 || len(history[1].ResponseItems) != 1 {
		t.Fatal("original hosted continuation changed")
	}
}

func TestUnscopedArchiveProjectsOnlyPortableData(t *testing.T) {
	h := []Message{{Role: RoleAssistant, Content: "public answer", ReasoningContent: "private-reason", ResponseItems: []json.RawMessage{json.RawMessage(`{"type":"reasoning","signature":"private-sig"}`)}, NativeContent: json.RawMessage(`[{"text":"private-content"}]`)}}
	for _, wire := range []string{ProtocolResponses, ProtocolChat, ProtocolMessages, ProtocolGoogle} {
		p := Profile{Provider: "direct|scope:next", Protocol: wire}
		var body any
		switch wire {
		case ProtocolResponses:
			body = BuildResponses(p, h, true, nil, nil)
		case ProtocolChat:
			body = BuildChat(p, h, true, nil)
		default:
			body = BuildNative(p, h, true, nil)
		}
		b, err := json.Marshal(body)
		if err != nil || strings.Contains(string(b), "private-") || !strings.Contains(string(b), "public answer") {
			t.Fatalf("lost isolation for %s", wire)
		}
	}
}
