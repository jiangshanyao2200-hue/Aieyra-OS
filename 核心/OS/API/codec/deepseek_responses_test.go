// AI-CHAIN: core.provider -> core.codec | Request-scoped object parameters and interrupted output. | models | models.binding
package codec

import (
	"encoding/json"
	"errors"
	"testing"
)

func TestDeepSeekResponsesObjectArguments(t *testing.T) {
	features := ResponseFeatures{NativePatch: true, ObjectArguments: map[string]bool{"lookup": true}}
	fn := func(id, name, arguments string) json.RawMessage {
		return rawJSON(map[string]any{"type": "function_call", "call_id": id, "name": name, "arguments": arguments})
	}
	valid := fn("a", "lookup", "  {} ")
	for _, bad := range []json.RawMessage{
		fn("b", "lookup", "null"), fn("b", "lookup", "[]"), fn("b", "lookup", "0"),
		fn("b", "lookup", `"text"`), fn(" ", "lookup", "{}"), fn("b", " ", "{}"),
	} {
		env := ResponseEnvelope{Status: "completed", Output: []json.RawMessage{valid, bad}}
		var invalid *InvalidToolResponseError
		if _, err := env.MessageWithFeatures(features); !errors.As(err, &invalid) {
			t.Fatalf("invalid call admitted: %v", err)
		}
	}
	custom := rawJSON(map[string]any{"type": "custom_tool_call", "name": "apply_patch", "call_id": "p", "input": "*** Begin Patch\n*** End Patch"})
	env := ResponseEnvelope{Status: "completed", Output: []json.RawMessage{valid, fn("b", "array", "[]"), custom}}
	got, err := env.MessageWithFeatures(features)
	if err != nil || len(got.ToolCalls) != 3 || got.ToolCalls[1].Function.Arguments != "[]" {
		t.Fatalf("non-object function or text patch changed: %v", err)
	}
	env = ResponseEnvelope{Status: "incomplete", Output: []json.RawMessage{fn("b", "lookup", "{")}}
	got, err = env.MessageWithFeatures(features)
	if err != nil || len(got.ToolCalls) != 0 || len(got.IncompleteTools) != 1 {
		t.Fatalf("expected an incomplete, non-executable function: %v", err)
	}
}
