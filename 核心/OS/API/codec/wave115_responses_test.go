package codec

import (
	"encoding/json"
	"fmt"
	"testing"
)

func TestWave115ResponsesEnvelopeCapsOutputItemsToolCallsAndControlIDs(t *testing.T) {
	// >512 output items rejected
	tooManyItems := make([]json.RawMessage, 513)
	for i := range tooManyItems {
		tooManyItems[i] = json.RawMessage(`{"type":"message","status":"completed","content":[{"type":"output_text","text":"a"}]}`)
	}
	env := ResponseEnvelope{ID: "resp_1", Status: "completed", Output: tooManyItems}
	if _, err := env.Message(); err == nil {
		t.Fatal("expected error for >512 output items")
	}

	// >32 function_call items rejected
	tooManyCalls := make([]json.RawMessage, 33)
	for i := range tooManyCalls {
		tooManyCalls[i] = json.RawMessage(fmt.Sprintf(`{"type":"function_call","status":"completed","call_id":"call_%d","name":"echo","arguments":"{}"}`, i))
	}
	envCalls := ResponseEnvelope{ID: "resp_2", Status: "completed", Output: tooManyCalls}
	if _, err := envCalls.Message(); err == nil {
		t.Fatal("expected error for >32 function_call items")
	}

	// Control char in call_id rejected
	envCtrl := ResponseEnvelope{
		ID:     "resp_3",
		Status: "completed",
		Output: []json.RawMessage{json.RawMessage(`{"type":"function_call","status":"completed","call_id":"call\u001b1","name":"echo","arguments":"{}"}`)},
	}
	if _, err := envCtrl.Message(); err == nil {
		t.Fatal("expected error for control character in call_id")
	}

	// Positive counterexample: 32 tool calls + multi-part text succeed
	okItems := make([]json.RawMessage, 0, 33)
	okItems = append(okItems, json.RawMessage(`{"type":"message","status":"completed","content":[{"type":"output_text","text":"hi "},{"type":"output_text","text":"there"}]}`))
	for i := 0; i < 32; i++ {
		okItems = append(okItems, json.RawMessage(fmt.Sprintf(`{"type":"function_call","status":"completed","call_id":"c%d","name":"echo","arguments":"{}"}`, i)))
	}
	msg, err := (ResponseEnvelope{ID: "resp_ok", Status: "completed", Output: okItems}).Message()
	if err != nil || msg.Content != "hi there" || len(msg.ToolCalls) != 32 {
		t.Fatalf("expected valid 32-call response, got content=%q calls=%d err=%v", msg.Content, len(msg.ToolCalls), err)
	}
}
