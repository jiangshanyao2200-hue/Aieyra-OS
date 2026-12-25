// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/codec/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: Message; ToolCall; FunctionCall; Usage; ToolDefinition; Event; EventKind; ReadCompletionBody; DecodeCompletion; rawJSON
// Impact: python -B scripts/code-atlas.py show API/codec/types.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Package codec converts provider bytes to shared messages and events.
// Partial tools remain non-executable until a complete validated response.
package codec

import (
	"encoding/json"
	"errors"
	"github.com/aieyra/aieyra-os/api/transport"
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"io"
	"strings"
)

type Message = protocol.Message
type ToolCall = protocol.ToolCall
type FunctionCall = protocol.FunctionCall
type Usage = protocol.Usage
type ToolDefinition = protocol.ToolDefinition
type Event = protocol.Event
type EventKind = protocol.EventKind

const (
	RoleSystem          = protocol.RoleSystem
	RoleUser            = protocol.RoleUser
	RoleAssistant       = protocol.RoleAssistant
	RoleTool            = protocol.RoleTool
	EventDelta          = protocol.EventDelta
	EventReasoning      = protocol.EventReasoning
	EventUsage          = protocol.EventUsage
	EventFinish         = protocol.EventFinish
	EventDone           = protocol.EventDone
	EventError          = protocol.EventError
	EventWarn           = protocol.EventWarn
	EventResponse       = protocol.EventResponse
	EventToolPreparing  = protocol.EventToolPreparing
	EventReasoningDone  = protocol.EventReasoningDone
	EventBodyPreparing  = protocol.EventBodyPreparing
	EventRetry          = protocol.EventRetry
	EventTextCorrection = protocol.EventTextCorrection
	EventReasoningStart = protocol.EventReasoningStart
)

// ReadCompletionBody consumes the complete HTTP entity, including trailing
// whitespace in a chunked response, so a successful turn can reuse its socket.
func ReadCompletionBody(body io.Reader) ([]byte, error) {
	const limit = 32 << 20
	data, err := io.ReadAll(io.LimitReader(body, limit+1))
	if err != nil {
		return nil, err
	}
	if len(data) > limit {
		return nil, errors.New("模型响应超过 32 MiB")
	}
	return data, nil
}

func inspectRawProviderPayload(data []byte) error {
	trimmed := strings.TrimSpace(string(data))
	if trimmed == "" {
		return &transport.APIError{StatusCode: 502, Code: "empty_response", Message: "供应商返回了空响应包（0 字节）"}
	}
	if summary, ok := transport.SummarizeHTMLError(trimmed, "", 502); ok {
		return &transport.APIError{StatusCode: 502, Code: "gateway_html_error", Type: "gateway_html", Message: summary, Raw: summary}
	}
	return nil
}

func DecodeCompletion(body io.Reader, target any) error {
	data, err := ReadCompletionBody(body)
	if err != nil {
		return err
	}
	if err := inspectRawProviderPayload(data); err != nil {
		return err
	}
	return json.Unmarshal(data, target)
}

func rawJSON(v any) json.RawMessage { b, _ := json.Marshal(v); return b }
