// AI-CHAIN: core.provider -> core.sanitizer | DeepSeek Chat validates a whole tool batch before publishing it. | models | models.binding
package codec

import (
	"io"
	"strings"

	"github.com/aieyra/aieyra-os/api/transport"
)

// ReadDeepSeekChatTools uses the common SSE framing and accounting path,
// with DeepSeek's indexed calls instead of gateway identity repair.
func ReadDeepSeekChatTools(reader io.Reader, send func(Event) error) error {
	return readChatTools(reader, send, true)
}

// DeepSeekChatIdentity runs before ChatIdentity can invent a missing call ID
// or replace missing arguments with an empty object. These would otherwise
// turn a broken provider reply into an executable local action.
func DeepSeekChatIdentity(m *Message) error {
	switch m.FinishReason {
	case "length", "content_filter":
		// Keep the shared truncation and filtering paths, including usage
		// and any non-executable IncompleteTools for model recovery.
		return ChatIdentity(m)
	case "aborted", "insufficient_system_resource":
		// The endpoint answered with HTTP 200. Preserve the actual finish
		// code instead of inventing a retryable 5xx or committing partial text.
		return &transport.APIError{StatusCode: 200, Code: m.FinishReason, Message: "DeepSeek 在回复完成前中断，工具未执行"}
	case "stop":
		if len(m.ToolCalls) != 0 {
			return &InvalidToolResponseError{Message: "DeepSeek 工具调用缺少完成标志，未执行"}
		}
	case "tool_calls":
		if len(m.ToolCalls) == 0 {
			return &InvalidToolResponseError{Message: "DeepSeek 没有返回工具调用内容，未执行"}
		}
	default:
		return &InvalidToolResponseError{Message: "DeepSeek 未返回有效的完成状态，未执行"}
	}
	seen := make(map[string]bool)
	for _, call := range m.ToolCalls {
		if strings.TrimSpace(call.ID) == "" || seen[call.ID] {
			return &InvalidToolResponseError{Message: "DeepSeek 工具调用标识缺失或重复，未执行"}
		}
		seen[call.ID] = true
		if call.Type != "function" || strings.TrimSpace(call.Function.Name) == "" {
			return &InvalidToolResponseError{Message: "DeepSeek 工具类型或名称无效，未执行"}
		}
		// ChatIdentity validates the full JSON syntax after this shape check.
		if !strings.HasPrefix(strings.TrimSpace(call.Function.Arguments), "{") {
			return &InvalidToolResponseError{Message: "DeepSeek 工具参数须为完整的 JSON 对象，未执行"}
		}
	}
	return ChatIdentity(m)
}
