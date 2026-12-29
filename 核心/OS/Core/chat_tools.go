// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: ChatToolDefinition; InvalidToolResponseError; StreamChatTools
// Impact: python -B scripts/code-atlas.py show Core/chat_tools.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"fmt"

	"github.com/aieyra/aieyra-os/api/codec"
	"github.com/aieyra/aieyra-os/api/request"
	"github.com/aieyra/aieyra-os/api/transport"
)

type ChatToolDefinition = codec.ChatToolDefinition
type InvalidToolResponseError = codec.InvalidToolResponseError

// A caller may require one specific function only after it has narrowed
// the allowed tools to that function. Ordinary agent turns keep auto choice.
type singleFunctionKey struct{}

func requiresSingleFunction(ctx context.Context, tools []ToolDefinition) bool {
	name, _ := ctx.Value(singleFunctionKey{}).(string)
	return name != "" && len(tools) == 1 && tools[0].Type == "function" && tools[0].Name == name
}

func (c *Client) StreamChatTools(ctx context.Context, s *Settings, messages []Message, tools []ToolDefinition) <-chan Event {
	if err := c.validateRequestSettings(s); err != nil {
		return rejectedModelStream(err)
	}
	if s.Protocol() == ProtocolResponses {
		return c.StreamResponses(ctx, s, messages, tools)
	}
	req := withChatPromptCacheKey(ctx, s, BuildRequest(s, messages, s.StreamEnabled()))
	if req.TextOnly() {
		tools = nil
	}
	// Use the bound connection, never a model-name substring. Other gateways
	// can expose the same model names with different Chat dialects.
	deepSeek := !s.GenericAdapter() && c.protocol == ProtocolChat && c.baseURL == DefaultBaseURL
	validate, readStream := codec.ChatIdentity, codec.ReadChatTools
	if deepSeek {
		req.UseDeepSeekChat()
		validate, readStream = codec.DeepSeekChatIdentity, codec.ReadDeepSeekChatTools
	}
	if len(tools) > 0 {
		req.Tools = request.PrepareChatTools(tools)
		req.ToolChoice = "auto"
		if requiresSingleFunction(ctx, tools) {
			// DeepSeek rejects required/named choices in thinking mode (HTTP
			// 400). Keep the single allowed schema and the caller's result gate.
			if !deepSeek || !s.ThinkingEnabled() {
				req.ToolChoice = "required"
			}
			if !deepSeek {
				req.SetParallelToolCalls(false)
			}
		} else if s.GenericAdapter() && request.IsGPTFamilyModel(s.Model) && s.ResponseFormat != "json_object" {
			req.SetParallelToolCalls(true)
		}
	}
	out := make(chan Event, 64)
	go func() {
		defer close(out)
		send := func(e Event) error {
			if req.TextOnly() {
				if e.Kind == EventUsage {
					e.Usage = nil
				}
				if e.Kind == EventToolPreparing || e.Kind == EventResponse && e.Message != nil && len(e.Message.ToolCalls) > 0 {
					return fmt.Errorf("当前纯文本型号返回了未授权的工具调用")
				}
			}
			select {
			case out <- e:
				return nil
			case <-ctx.Done():
				return ctx.Err()
			}
		}
		run := func(ctx context.Context, send func(Event) error) error {
			if !req.Stream {
				m, u, err := c.doComplete(ctx, req)
				if err != nil {
					return markGeminiTransient(s, err)
				}
				if err = validate(&m); err != nil {
					// Billing and observed finish metadata remain valid even when
					// the tool payload fails validation. Emit no usable response.
					for _, ev := range []Event{{Kind: EventUsage, Usage: u}, {Kind: EventFinish, Finish: m.FinishReason}} {
						if sendErr := send(ev); sendErr != nil {
							return sendErr
						}
					}
					return err
				}
				for _, ev := range []Event{{Kind: EventReasoning, Text: m.ReasoningContent}, {Kind: EventDelta, Text: m.Content}, {Kind: EventUsage, Usage: u}, {Kind: EventResponse, Message: &m}, {Kind: EventFinish, Finish: m.FinishReason}, {Kind: EventDone}} {
					if err = send(ev); err != nil {
						return err
					}
				}
				return nil
			}
			request, err := c.newRequest(ctx, req)
			if err != nil {
				return err
			}
			request.Header.Set("Accept", "text/event-stream")
			client := *c.http
			client.Timeout = 0
			resp, err := client.Do(request)
			if err != nil {
				return fmt.Errorf("模型连接失败: %w", err)
			}
			defer resp.Body.Close()
			if resp.StatusCode != 200 {
				return markGeminiTransient(s, parseAPIError(resp))
			}
			if err := readStream(resp.Body, send); err != nil {
				return err
			}
			transport.FinishEventStream(resp)
			return nil
		}
		if err := c.retryStream(ctx, send, run); err != nil {
			_ = send(Event{Kind: EventError, Err: err})
		}
	}()
	return out
}

// 只在完整结束、调用身份及参数校验通过后发布可执行响应；分片只触发显示状态。
