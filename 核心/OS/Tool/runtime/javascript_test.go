package runtime

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/tool/contract"
)

func TestJavaScriptRejectsDuplicateKeysTrailingJSONAndInvalidUTF8(t *testing.T) {
	tool := contract.CustomTool{
		Name:        "echo",
		Description: "Echo value",
		Code:        "return args.value;",
		Schema: map[string]any{
			"type":                 "object",
			"additionalProperties": false,
			"properties": map[string]any{
				"value": map[string]any{"type": "string"},
			},
			"required": []any{"value"},
		},
	}
	for _, bad := range []json.RawMessage{
		json.RawMessage(`{"value":"safe","value":"evil"}`),
		json.RawMessage(`{"value":"ok"} {}`),
		json.RawMessage(append([]byte(`{"value":"`), 0xff, '"', '}')),
		json.RawMessage(`{"value":"` + strings.Repeat("a", maxJavaScriptInputBytes+16) + `"}`),
	} {
		if _, err := JavaScript(tool, bad); err == nil {
			t.Fatalf("JavaScript accepted malformed input (%d bytes)", len(bad))
		}
	}
	script, err := JavaScript(tool, json.RawMessage(`{"value":"ok"}`))
	if err != nil || !strings.Contains(script, `const args={"value":"ok"};`) {
		t.Fatalf("valid JavaScript invocation failed: script=%q err=%v", script, err)
	}
}
