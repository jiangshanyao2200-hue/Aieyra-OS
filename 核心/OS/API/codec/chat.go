// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/codec/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: ChatToolDefinition; InvalidToolResponseError; Error; MarshalJSON; ChatIdentity; ReadChatTools; streamProviderError; utf8Prefix
// Impact: python -B scripts/code-atlas.py show API/codec/chat.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package codec

import (
	"bufio"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/aieyra/aieyra-os/api/transport"
	"io"
	"sort"
	"strings"
	"unicode/utf8"
)

type ChatToolDefinition struct {
	Type     string         `json:"type"`
	Function ToolDefinition `json:"function"`
}

// A parsed provider reply can still contain an unusable tool invocation. Keep
// this distinct from transport failure; no rejected call may be dispatched.
type InvalidToolResponseError struct {
	Message string `json:"message"`
}

func (e *InvalidToolResponseError) Error() string { return e.Message }

// Chat 的 function 内层不携带 Responses 的 type 字段。
// 默认 strict=false 时不写出该字段，避免 Google OpenAI 兼容层及严格中转站因未知 strict 字段报 400。
func (t ChatToolDefinition) MarshalJSON() ([]byte, error) {
	params := t.Function.Parameters
	if params == nil {
		params = map[string]any{"type": "object", "properties": map[string]any{}}
	}
	fn := map[string]any{"name": t.Function.Name, "description": t.Function.Description, "parameters": params}
	if t.Function.Strict {
		fn["strict"] = true
	}
	return json.Marshal(map[string]any{"type": "function", "function": fn})
}

func isNormalChatFinish(reason string) bool {
	switch strings.ToLower(strings.TrimSpace(reason)) {
	case "", "stop", "end_turn", "tool_calls", "function_call", "tool_use":
		return true
	default:
		return false
	}
}

func ChatIdentity(m *Message) error {
	m.Role = RoleAssistant
	if m.ResponseID == "" {
		var id [16]byte
		if _, err := rand.Read(id[:]); err != nil {
			return err
		}
		m.ResponseID = "chat_" + hex.EncodeToString(id[:])
	}
	if len(m.ToolCalls) > 32 {
		return &InvalidToolResponseError{Message: "模型返回的工具调用过多，未执行"}
	}
	if m.FinishReason == "length" {
		m.IncompleteTools, m.ToolCalls = append(m.IncompleteTools, m.ToolCalls...), nil
		return nil
	}
	seen := map[string]bool{}
	for i := range m.ToolCalls {
		c := &m.ToolCalls[i]
		if c.Function.Name == "" {
			return &InvalidToolResponseError{Message: "模型返回的工具调用没有名字，未执行"}
		}
		// Gemini 经网关时 id 可能为空或重复，无参数的调用 arguments 是空串：补上，不算坏响应。
		if c.ID == "" || seen[c.ID] {
			var id [12]byte
			if _, err := rand.Read(id[:]); err != nil {
				return err
			}
			c.ID = "call_" + hex.EncodeToString(id[:])
		}
		if strings.TrimSpace(c.Function.Arguments) == "" {
			c.Function.Arguments = "{}"
		}
		if !json.Valid([]byte(c.Function.Arguments)) {
			return &InvalidToolResponseError{Message: "模型返回的工具参数不是完整 JSON，工具未执行"}
		}
		seen[c.ID] = true
		c.Index = nil
		c.Type = "function"
	}
	if len(m.ToolCalls) > 0 && m.FinishReason != "tool_calls" {
		// 网关常把 Gemini/Claude 的工具调用标成 stop 或 end_turn。参数都完整就算数；被过滤、截断的不算。
		switch strings.ToLower(m.FinishReason) {
		case "stop", "end_turn", "function_call", "tool_use":
			m.FinishReason = "tool_calls"
		default:
			return &InvalidToolResponseError{Message: "模型返回的工具调用缺少完整终止状态，未执行"}
		}
	}
	return nil
}

func ReadChatTools(reader io.Reader, send func(Event) error) error {
	return readChatTools(reader, send, false)
}

func readChatTools(reader io.Reader, send func(Event) error, deepSeek bool) error {
	m := Message{Role: RoleAssistant}
	calls := map[int]*ToolCall{}
	callNameBuilders := map[int]*strings.Builder{}
	callArgBuilders := map[int]*strings.Builder{}
	// 网关写的 index → 实际位置。Gemini 的并行调用可能都写 0、或不写 index。
	slots := map[int]int{}
	var content, reasoning strings.Builder
	details := map[int]map[string]any{}
	detailBuilders := map[int]map[string]*strings.Builder{}
	totalDetailBytes := 0
	br := bufio.NewReaderSize(reader, 64<<10)
	var data []string
	dataBytes := 0
	var rawNonSSE strings.Builder
	sawData := false
	done := false
	ended := false
	var handle func(string) error
	// Some gateways separate events with a single newline. SSE then joins the
	// data lines into one event; when that is not JSON but every line is, each
	// line is its own chunk. Anything else is still rejected before execution.
	dispatch := func() error {
		if len(data) == 0 {
			return nil
		}
		lines := data
		payload := strings.Join(lines, "\n")
		data = nil
		dataBytes = 0
		if len(lines) > 1 && !json.Valid([]byte(payload)) {
			for _, line := range lines {
				if line != "[DONE]" && !json.Valid([]byte(line)) {
					return fmt.Errorf("工具流包含无效分片（不是完整 JSON），未执行")
				}
			}
			for _, line := range lines {
				if err := handle(line); err != nil {
					return err
				}
			}
			return nil
		}
		return handle(payload)
	}
	handle = func(payload string) error {
		if payload == "[DONE]" {
			done = true
			return nil
		}
		var chunk struct {
			ID      string `json:"id"`
			Choices []struct {
				Index int `json:"index"`
				Delta struct {
					Content         string           `json:"content"`
					Reasoning       string           `json:"reasoning_content"`
					RouterReasoning string           `json:"reasoning"`
					Details         []map[string]any `json:"reasoning_details"`
					ExtraContent    json.RawMessage  `json:"extra_content"`
					Tools           []ToolCall       `json:"tool_calls"`
				} `json:"delta"`
				Finish string `json:"finish_reason"`
			} `json:"choices"`
			Usage *Usage          `json:"usage"`
			Error json.RawMessage `json:"error"`
		}
		if err := json.Unmarshal([]byte(payload), &chunk); err != nil {
			var typed *json.UnmarshalTypeError
			switch {
			case errors.As(err, &typed) && strings.HasPrefix(typed.Field, "usage"):
				// Usage is accounting only; an unexpected shape never decides execution.
				chunk.Usage = nil
			case errors.As(err, &typed) && typed.Field != "":
				return fmt.Errorf("工具流包含无效分片（%s 字段类型不符），未执行", typed.Field)
			default:
				return fmt.Errorf("工具流包含无效分片（不是完整 JSON），未执行")
			}
		}
		if e := strings.TrimSpace(string(chunk.Error)); e != "" && e != "null" {
			// A provider error inside the stream: show its own message, not a parse failure.
			var problem struct {
				Code    any    `json:"code"`
				Status  string `json:"status"`
				Message string `json:"message"`
			}
			if json.Unmarshal(chunk.Error, &problem) != nil || problem.Message == "" {
				_ = json.Unmarshal(chunk.Error, &problem.Message)
			}
			if problem.Message == "" {
				problem.Message = "未给出说明"
			}
			var code string
			if problem.Code != nil {
				code = strings.TrimSpace(fmt.Sprint(problem.Code))
			}
			return streamProviderError(code, problem.Status, problem.Message)
		}
		if chunk.ID != "" {
			// 不把两次响应拼在一起执行；但这不是模型的错，算断流，重发一次。
			// 兼容网关尾部的空 delta 收尾帧或 usage 统计帧可能携带不同 ID，无实质增量时不误杀。
			if m.ResponseID != "" && m.ResponseID != chunk.ID {
				hasDelta := false
				for _, ch := range chunk.Choices {
					if ch.Index == 0 && (ch.Delta.Content != "" || ch.Delta.Reasoning != "" || ch.Delta.RouterReasoning != "" || len(ch.Delta.Details) > 0 || len(ch.Delta.Tools) > 0 || (len(ch.Delta.ExtraContent) > 0 && strings.TrimSpace(string(ch.Delta.ExtraContent)) != "null")) {
						hasDelta = true
						break
					}
				}
				if hasDelta {
					return fmt.Errorf("工具流响应身份变化，未执行：%w", io.ErrUnexpectedEOF)
				}
			} else {
				m.ResponseID = chunk.ID
			}
		}
		for _, ch := range chunk.Choices {
			if ch.Index != 0 {
				continue
			}
			if ch.Delta.Reasoning == "" {
				ch.Delta.Reasoning = ch.Delta.RouterReasoning
			}
			for _, detail := range ch.Delta.Details {
				index := Numeric(detail["index"])
				if index < 0 || index > 1024 {
					return fmt.Errorf("推理块索引无效")
				}
				old := details[index]
				if old == nil {
					old = map[string]any{}
					details[index] = old
				}
				for k, v := range detail {
					if _, exists := old[k]; !exists && len(old) >= 64 {
						return fmt.Errorf("推理块字段过多")
					}
					if k == "text" || k == "data" || k == "summary" {
						bm := detailBuilders[index]
						if bm == nil {
							bm = map[string]*strings.Builder{}
							detailBuilders[index] = bm
						}
						b := bm[k]
						if b == nil {
							b = &strings.Builder{}
							if prev := StringValue(old[k]); prev != "" {
								b.WriteString(prev)
							}
							bm[k] = b
						}
						part := StringValue(v)
						b.WriteString(part)
						totalDetailBytes += len(part)
						if b.Len() > 4<<20 || totalDetailBytes > 16<<20 {
							return fmt.Errorf("推理块过长")
						}
					} else {
						isEmpty := v == nil
						if !isEmpty {
							if s, ok := v.(string); ok && s == "" {
								isEmpty = true
							}
						}
						if previous, ok := old[k]; ok {
							prevEmpty := previous == nil
							if !prevEmpty {
								if s, ok := previous.(string); ok && s == "" {
									prevEmpty = true
								}
							}
							if isEmpty {
								continue
							}
							if !prevEmpty && fmt.Sprint(previous) != fmt.Sprint(v) {
								return fmt.Errorf("推理块身份发生变化")
							}
						}
						if !isEmpty || old[k] == nil {
							old[k] = v
						}
					}
				}
			}
			if raw := strings.TrimSpace(string(ch.Delta.ExtraContent)); raw != "" && raw != "null" {
				if len(raw) > 256<<10 {
					return fmt.Errorf("扩展内容过大")
				}
				m.ExtraContent = append(json.RawMessage(nil), ch.Delta.ExtraContent...)
			}
			// 网关转出的 Gemini 并行工具调用会在中途就给 finish_reason，后面还有工具分片
			// （2026-11-04 实测）。同一响应身份下继续收；真正的结束以 [DONE] 为准。
			if ch.Delta.Reasoning != "" {
				if reasoning.Len()+content.Len()+len(ch.Delta.Reasoning) > maxResponseDecodedTextBytes {
					return fmt.Errorf("Chat 流式文本累计超过 32 MiB")
				}
				reasoning.WriteString(ch.Delta.Reasoning)
				if err := send(Event{Kind: EventReasoning, Text: ch.Delta.Reasoning}); err != nil {
					return err
				}
			}
			if ch.Delta.Content != "" {
				if reasoning.Len()+content.Len()+len(ch.Delta.Content) > maxResponseDecodedTextBytes {
					return fmt.Errorf("Chat 流式文本累计超过 32 MiB")
				}
				content.WriteString(ch.Delta.Content)
				if err := send(Event{Kind: EventDelta, Text: ch.Delta.Content}); err != nil {
					return err
				}
			}
			for _, delta := range ch.Delta.Tools {
				key := -1
				if delta.Index != nil {
					if *delta.Index < 0 || *delta.Index >= 32 {
						return fmt.Errorf("工具流索引无效")
					}
					key = *delta.Index
				}
				if deepSeek && key < 0 {
					// Only a single call can be continued unambiguously without an index.
					if len(calls) > 1 {
						return &InvalidToolResponseError{Message: "DeepSeek 并行工具分片缺少序号，未执行"}
					}
					key = 0
				}
				i, known := slots[key]
				var call *ToolCall
				if known {
					call = calls[i]
				}
				if deepSeek && (delta.Type != "" && delta.Type != "function" ||
					call != nil && call.ID != "" && delta.ID != "" && call.ID != delta.ID) {
					return &InvalidToolResponseError{Message: "DeepSeek 工具分片类型或调用标识不一致，未执行"}
				}
				// 同一个位置来了新身份，或上一个调用已经完整（含无参或重复 ID 并行调用）又来了新名字，就是下一个并行调用。
				splitParallel := false
				if !deepSeek && call != nil && delta.Function.Name != "" {
					if nb := callNameBuilders[i]; nb != nil && nb.Len() > 0 {
						ab := callArgBuilders[i]
						if ab != nil && ab.Len() > 0 && json.Valid([]byte(ab.String())) {
							splitParallel = true
						} else if ab == nil || strings.TrimSpace(ab.String()) == "" {
							hasExtra := len(delta.ExtraContent) > 0 && strings.TrimSpace(string(delta.ExtraContent)) != "null"
							if delta.ID != "" || delta.Type != "" || delta.Function.Arguments != "" || hasExtra {
								splitParallel = true
							}
						}
					}
				}
				if call == nil || delta.ID != "" && call.ID != "" && call.ID != delta.ID || splitParallel {
					i = len(calls)
					if i >= 32 {
						return fmt.Errorf("工具调用过多")
					}
					call = &ToolCall{Type: "function"}
					calls[i], slots[key] = call, i
				}
				if delta.ID != "" {
					call.ID = delta.ID
				}
				if raw := strings.TrimSpace(string(delta.ExtraContent)); raw != "" && raw != "null" {
					if len(raw) > 256<<10 {
						return fmt.Errorf("工具扩展内容过大")
					}
					call.ExtraContent = append(json.RawMessage(nil), delta.ExtraContent...)
				}
				if delta.Function.Name != "" {
					nb := callNameBuilders[i]
					if nb == nil {
						nb = &strings.Builder{}
						callNameBuilders[i] = nb
					}
					nb.WriteString(delta.Function.Name)
					if nb.Len() > 256 {
						return fmt.Errorf("工具名称过长")
					}
				}
				if delta.Function.Arguments != "" {
					ab := callArgBuilders[i]
					if ab == nil {
						ab = &strings.Builder{}
						callArgBuilders[i] = ab
					}
					ab.WriteString(delta.Function.Arguments)
					if ab.Len() > 2<<20 {
						return fmt.Errorf("工具参数过长")
					}
				}
				if err := send(Event{Kind: EventToolPreparing}); err != nil {
					return err
				}
			}
			if ch.Finish != "" && ch.Finish != m.FinishReason {
				if isNormalChatFinish(m.FinishReason) || !isNormalChatFinish(ch.Finish) {
					m.FinishReason = ch.Finish
					ended = true
					if err := send(Event{Kind: EventFinish, Finish: ch.Finish}); err != nil {
						return err
					}
				}
			}
		}
		if chunk.Usage != nil {
			return send(Event{Kind: EventUsage, Usage: chunk.Usage})
		}
		return nil
	}
	for {
		line, tooLong, readErr := readBoundedLine(br, maxSSELineBytes)
		if tooLong {
			return fmt.Errorf("SSE 事件超过 16 MiB")
		}
		if readErr != nil && readErr != io.EOF {
			return readErr
		}
		line = strings.TrimRight(line, "\r\n")
		if line == "" {
			if readErr == io.EOF {
				break
			}
			if err := dispatch(); err != nil {
				return err
			}
			if done {
				break
			}
		} else if strings.HasPrefix(line, "data:") {
			sawData = true
			s := strings.TrimSpace(strings.TrimPrefix(line, "data:"))
			// A complete JSON line is already an independent gateway chunk.
			// Release it before waiting for another line, while an unfinished
			// multi-line SSE payload still waits for its normal event boundary.
			if len(data) == 0 && (s == "[DONE]" || json.Valid([]byte(s))) {
				if err := handle(s); err != nil {
					return err
				}
				if done {
					break
				}
				if readErr == io.EOF {
					break
				}
				continue
			}
			if s == "[DONE]" && len(data) > 0 {
				if err := dispatch(); err != nil {
					return err
				}
			}
			dataBytes += len(s)
			if dataBytes > maxSSEEventBytes {
				return fmt.Errorf("SSE 事件超过 16 MiB")
			}
			data = append(data, s)
		} else if !sawData && !strings.HasPrefix(strings.TrimSpace(line), ":") && rawNonSSE.Len() < 8192 {
			rawNonSSE.WriteString(line)
			rawNonSSE.WriteByte('\n')
		}
		if readErr == io.EOF {
			break
		}
	}
	if err := dispatch(); err != nil {
		return err
	}
	if !sawData {
		if err := inspectNonSSEPayload(rawNonSSE.String()); err != nil {
			return err
		}
		if strings.TrimSpace(rawNonSSE.String()) == "" {
			return fmt.Errorf("供应商返回了空事件流，工具未执行：%w", io.ErrUnexpectedEOF)
		}
	}
	if !done || !ended && len(calls) > 0 {
		return fmt.Errorf("响应流提前中断，工具未执行：%w", io.ErrUnexpectedEOF)
	}
	// Gemini 生成的函数调用格式不对时什么都不给：换一次通常就好，走断流同样的重试。
	if finish := strings.ToLower(m.FinishReason); len(calls) == 0 && (strings.Contains(finish, "malformed") || strings.Contains(finish, "unexpected_tool")) {
		return fmt.Errorf("模型生成的工具调用格式不对（%s），工具未执行：%w", m.FinishReason, io.ErrUnexpectedEOF)
	}
	for position := 0; position < len(calls); position++ {
		i := position
		if deepSeek {
			// Return parallel calls in provider order, even when a differing
			// fragment order first introduced their names or arguments.
			var ok bool
			if i, ok = slots[position]; !ok {
				return &InvalidToolResponseError{Message: "DeepSeek 工具调用序号不连续，未执行"}
			}
		}
		if nb := callNameBuilders[i]; nb != nil {
			calls[i].Function.Name = nb.String()
		}
		if ab := callArgBuilders[i]; ab != nil {
			calls[i].Function.Arguments = ab.String()
		}
		m.ToolCalls = append(m.ToolCalls, *calls[i])
	}
	m.Content = content.String()
	m.ReasoningContent = reasoning.String()
	if len(details) > 0 {
		for index, bm := range detailBuilders {
			for k, b := range bm {
				details[index][k] = b.String()
			}
		}
		keys := make([]int, 0, len(details))
		for index := range details {
			keys = append(keys, index)
		}
		sort.Ints(keys)
		items := make([]map[string]any, 0, len(keys))
		for _, index := range keys {
			items = append(items, details[index])
		}
		m.ReasoningDetails = rawJSON(items)
	}
	validate := ChatIdentity
	if deepSeek {
		validate = DeepSeekChatIdentity
	}
	if err := validate(&m); err != nil {
		return err
	}
	if err := send(Event{Kind: EventResponse, Message: &m}); err != nil {
		return err
	}
	return send(Event{Kind: EventDone})
}

// 响应流里报的错：过载、限流、内部错误这类换一次就可能过，归成 503 走同一套重试；
// 额度/余额/计费不足等永久性错误不归成可重试 503。
func streamProviderError(code, status, message string) error {
	if summary, ok := transport.SummarizeHTMLError(message, "", 502); ok {
		return &transport.APIError{StatusCode: 502, Code: "gateway_html_error", Type: "gateway_html", Message: summary, Raw: summary}
	}
	if strings.TrimSpace(message) == "" {
		message = "未提供错误详情"
	}
	detail := strings.TrimSpace(code + " " + status + " " + message)
	text := "供应商在响应流中报错，工具未执行：" + utf8Prefix(detail, 300)
	if strings.EqualFold(code, "empty_response") {
		return &transport.APIError{StatusCode: 502, Code: "empty_response", Message: text}
	}
	if strings.EqualFold(code, "upstream_stream_read_error") || strings.EqualFold(strings.TrimSpace(status), "upstream_stream_read_error") {
		return &transport.APIError{StatusCode: 502, Code: "upstream_stream_read_error", Message: text}
	}
	lower := strings.ToLower(detail)
	for _, perm := range []string{"insufficient_quota", "quota_exhausted", "insufficient balance", "credit balance", "billing", "limit_reached", "quota exceeded", "额度不足", "余额不足", "accounts_cooling_down"} {
		if strings.Contains(lower, perm) {
			return errors.New(text)
		}
	}
	for _, marker := range []string{"503", "500", "502", "504", "520", "521", "522", "523", "524", "529", "429", "overload", "unavailable", "high demand", "internal", "deadline", "timeout", "timed out", "resource_exhausted", "rate limit", "try again"} {
		if strings.Contains(lower, marker) {
			return &transport.APIError{StatusCode: 503, Code: "stream_error", Message: text}
		}
	}
	return errors.New(text)
}

func parseNonSSEJSONError(raw []byte) error {
	var env struct {
		Error json.RawMessage `json:"error"`
	}
	if json.Unmarshal(raw, &env) == nil {
		if e := strings.TrimSpace(string(env.Error)); e != "" && e != "null" {
			var problem struct {
				Code    any    `json:"code"`
				Type    string `json:"type"`
				Status  string `json:"status"`
				Message string `json:"message"`
			}
			if json.Unmarshal(env.Error, &problem) == nil && (problem.Message != "" || problem.Code != nil || problem.Type != "" || problem.Status != "") {
				var code string
				if problem.Code != nil {
					code = strings.TrimSpace(fmt.Sprint(problem.Code))
				}
				status := problem.Status
				if status == "" {
					status = problem.Type
				}
				return streamProviderError(code, status, problem.Message)
			}
			var msg string
			if json.Unmarshal(env.Error, &msg) == nil && strings.TrimSpace(msg) != "" {
				return streamProviderError("", "", msg)
			}
		}
	}
	var flat struct {
		Code    any    `json:"code"`
		Type    string `json:"type"`
		Status  string `json:"status"`
		Message string `json:"message"`
	}
	if json.Unmarshal(raw, &flat) == nil && flat.Message != "" && (flat.Code != nil || flat.Type != "" || flat.Status != "") {
		var code string
		if flat.Code != nil {
			code = strings.TrimSpace(fmt.Sprint(flat.Code))
		}
		status := flat.Status
		if status == "" {
			status = flat.Type
		}
		return streamProviderError(code, status, flat.Message)
	}
	return nil
}

// inspectNonSSEPayload detects HTML gateway error pages and non-SSE JSON error
// envelopes returned with HTTP 200 on streaming endpoints.
func inspectNonSSEPayload(raw string) error {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return nil
	}
	if summary, ok := transport.SummarizeHTMLError(trimmed, "", 502); ok {
		return &transport.APIError{StatusCode: 502, Code: "gateway_html_error", Type: "gateway_html", Message: summary, Raw: summary}
	}
	if strings.HasPrefix(trimmed, "{") {
		return parseNonSSEJSONError([]byte(trimmed))
	}
	if strings.HasPrefix(trimmed, "[") {
		var arr []json.RawMessage
		if json.Unmarshal([]byte(trimmed), &arr) == nil && len(arr) > 0 {
			return parseNonSSEJSONError(arr[0])
		}
	}
	return nil
}

func utf8Prefix(s string, n int) string {
	if n <= 0 {
		return ""
	}
	if n >= len(s) {
		return s
	}
	for n > 0 && !utf8.RuneStart(s[n]) {
		n--
	}
	return s[:n]
}
