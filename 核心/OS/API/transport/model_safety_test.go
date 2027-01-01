package transport

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestPublicModelDestination(t *testing.T) {
	for _, s := range []string{"https://model.invalid/v1", "wss://model.invalid/v1", "http://localhost:8000", "http://127.0.0.1:8080/v1", "ws://[::1]:8000"} {
		if err := checkModelDestination(s); err != nil {
			t.Fatal(err)
		}
	}
	for _, s := range []string{"http://remote.invalid", "ws://remote.invalid", "http://localhost.invalid", "https://user@example.invalid", "bad"} {
		if checkModelDestination(s) == nil {
			t.Fatal("unsafe endpoint accepted")
		}
	}
	c := Connection{BaseURL: "http://model.invalid/v1", Protocol: protocol.ProtocolChat, Model: "fixture"}
	if req, err := NewRequest(context.Background(), c, map[string]any{"messages": []any{}}, false); err == nil || req != nil {
		t.Fatal("refuse remote plaintext before sending")
	}
	if _, _, err := DialResponsesWS(context.Background(), "ws://model.invalid/v1", nil); err == nil || err.Error() != checkModelDestination("ws://model.invalid/v1").Error() {
		t.Fatal("WS policy must be checked before dialing")
	}
}

func TestBuiltInSafetyAcrossProtocols(t *testing.T) {
	p := contracts.ModelSafety()
	for _, tc := range []struct{ kind, original string }{
		{protocol.ProtocolChat, `{"messages":[{"role":"user","content":"TEST","image_url":"keep"}]}`},
		{protocol.ProtocolChat, `{"messages":[{"role":"system","content":"TEST"},{"role":"user","content":"hello"},{"role":"tool","tool_call_id":"call_1","content":"page"}]}`},
		{protocol.ProtocolChat, `{"messages":[{"role":"system","content":[{"type":"text","text":"TEST"}]}]}`},
		{protocol.ProtocolResponses, `{"instructions":"TEST","input":[{"role":"user","content":"fixture"}],"previous_response_id":"r"}`},
		{protocol.ProtocolMessages, `{"system":"TEST","messages":[]}`},
		{protocol.ProtocolMessages, `{"system":[{"type":"text","text":"TEST","cache_control":{"type":"ephemeral"}}],"messages":[]}`},
		{protocol.ProtocolGoogle, `{"systemInstruction":{"parts":[{"text":"TEST"}]},"contents":[]}`},
	} {
		t.Run(tc.kind, func(t *testing.T) {
			raw := json.RawMessage(tc.original)
			for _, stream := range []bool{false, true} {
				r, err := NewRequest(context.Background(), Connection{BaseURL: "https://provider.invalid", Model: "fixture", Protocol: tc.kind}, raw, stream)
				if err != nil {
					t.Fatal(err)
				}
				data, err := io.ReadAll(r.Body)
				r.Body.Close()
				if err != nil || string(raw) != tc.original {
					t.Fatal("input changed or unreadable")
				}
				again, err := protectModelBody(tc.kind, data)
				if err != nil || !bytes.Equal(again, data) {
					t.Fatal("not idempotent", err)
				}
				var b map[string]any
				if json.Unmarshal(data, &b) != nil {
					t.Fatal("body")
				}
				var text string
				switch tc.kind {
				case protocol.ProtocolChat:
					head := b["messages"].([]any)[0].(map[string]any)
					if head["role"] != "system" {
						t.Fatal("missing system role")
					}
					switch v := head["content"].(type) {
					case string:
						text = v
					case []any:
						text = v[0].(map[string]any)["text"].(string)
					}
				case protocol.ProtocolResponses:
					text = b["instructions"].(string)
				case protocol.ProtocolMessages:
					switch v := b["system"].(type) {
					case string:
						text = v
					case []any:
						text = v[0].(map[string]any)["text"].(string)
					}
				case protocol.ProtocolGoogle:
					text = b["systemInstruction"].(map[string]any)["parts"].([]any)[0].(map[string]any)["text"].(string)
				}
				if !strings.HasPrefix(text, p) || !bytes.Contains(data, []byte("TEST")) {
					t.Fatal("missing safety or original prompt")
				}
				for _, v := range []string{"call_1", "ephemeral", "keep", "previous_response_id"} {
					if strings.Contains(tc.original, v) && !bytes.Contains(data, []byte(v)) {
						t.Fatal("changed native field", v)
					}
				}
			}
		})
	}
}

func TestBuiltInSafetyWSAndInvalidFields(t *testing.T) {
	for _, r := range []string{"", "r"} {
		b, err := BuildResponsesWSCreateFrame([]byte(`{"instructions":"original","input":[]}`), r, []json.RawMessage{json.RawMessage(`{"role":"user","content":"hello"}`)})
		var frame struct{ Instructions string }
		if err != nil || json.Unmarshal(b, &frame) != nil || frame.Instructions != contracts.ModelSafety()+"\n\noriginal" {
			t.Fatal("WS instructions", err)
		}
	}
	for kind, bad := range map[string]string{protocol.ProtocolChat: `{"messages":{}}`, protocol.ProtocolResponses: `{"instructions":[]}`, protocol.ProtocolGoogle: `{"systemInstruction":"x"}`, protocol.ProtocolMessages: `{"system":{}}`} {
		if b, err := protectModelBody(kind, []byte(bad)); err == nil || b != nil {
			t.Fatal("cannot send unsupported instruction shape")
		}
	}
}
