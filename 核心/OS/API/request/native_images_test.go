package request

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestMessagesImageToolBatchAndFallback(t *testing.T) {
	calls := []ToolCall{{ID: "a", Function: protocol.FunctionCall{Name: "first", Arguments: "{}"}}, {ID: "b", Function: protocol.FunctionCall{Name: "second", Arguments: "{}"}}}
	img := []protocol.ImageAttachment{{}}
	h := []Message{
		{Role: RoleAssistant, Provider: "current", ToolCalls: calls},
		{Role: RoleTool, ToolCallID: "a", Content: "one", Images: img},
		{Role: RoleTool, ToolCallID: "b", Content: "two"},
		{Role: RoleUser, Content: "next", Images: img},
	}
	for _, tt := range []struct{ vision, textOnly bool }{{true, false}, {true, true}, {false, false}} {
		n := 0
		body := BuildNativeWithImages(Profile{Protocol: ProtocolMessages, Provider: "current", SupportsImages: tt.vision, TextOnly: tt.textOnly}, h, true, nil, func(Message) []Image {
			n++
			return []Image{{DataURL: "data:image/png;base64,YWJj", Detail: "high"}}
		})
		blocks := body["messages"].([]any)[1].(map[string]any)["content"].([]any)
		first := blocks[0].(map[string]any)
		if first["tool_use_id"] != "a" || blocks[1].(map[string]any)["tool_use_id"] != "b" || blocks[2].(map[string]any)["text"] != "next" || first["content"].([]any)[0].(map[string]any)["text"] != "one" {
			t.Fatal("tool result order changed", blocks)
		}
		b, err := json.Marshal(body)
		want := 0
		if tt.vision && !tt.textOnly {
			want = 2
		}
		if err != nil || n != want || strings.Count(string(b), `"data":"YWJj"`) != want || strings.Count(string(b), `"media_type":"image/png"`) != want || strings.Contains(string(b), "detail") {
			t.Fatal("wrong image encoding or unexpected attachment read", n, string(b))
		}
	}
}

func TestResponsesRespectsSupportsImagesAndTextOnly(t *testing.T) {
	img := []protocol.ImageAttachment{{Name: "a.png"}}
	h := []Message{
		{Role: RoleTool, ToolCallID: "call_1", Content: "tool text", Images: img},
		{Role: RoleUser, Content: "user text", Images: img},
	}
	for _, tt := range []struct{ vision, textOnly bool }{{true, false}, {true, true}, {false, false}} {
		calls := 0
		req := BuildResponses(Profile{
			Protocol:             ProtocolResponses,
			Provider:             "openai",
			SupportsImages:       tt.vision,
			TextOnly:             tt.textOnly,
			UnsupportedImageText: " [image omitted]",
		}, h, true, nil, func(Message) []Image {
			calls++
			return []Image{{DataURL: "data:image/png;base64,YWJj", Detail: "high"}}
		})
		b, err := json.Marshal(req)
		if err != nil {
			t.Fatal(err)
		}
		if tt.vision && !tt.textOnly {
			if calls != 2 || strings.Count(string(b), `"input_image"`) != 2 {
				t.Fatalf("expected 2 resolved input_image parts, calls=%d wire=%s", calls, string(b))
			}
			continue
		}
		if calls != 0 || strings.Contains(string(b), `"input_image"`) {
			t.Fatalf("disabled vision/text-only must not resolve or emit input_image: calls=%d wire=%s", calls, string(b))
		}
		// Both function_call_output.output and message.content must remain plain strings containing UnsupportedImageText.
		var decoded struct {
			Input []map[string]any `json:"input"`
		}
		if err := json.Unmarshal(b, &decoded); err != nil || len(decoded.Input) != 2 {
			t.Fatalf("unexpected decoded responses input: err=%v input=%+v", err, decoded.Input)
		}
		outStr, okOut := decoded.Input[0]["output"].(string)
		msgStr, okMsg := decoded.Input[1]["content"].(string)
		if !okOut || !strings.Contains(outStr, "[image omitted]") || !okMsg || !strings.Contains(msgStr, "[image omitted]") {
			t.Fatalf("non-vision responses payload must stay plain strings with UnsupportedImageText: %+v", decoded.Input)
		}
	}
}
