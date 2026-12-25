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
