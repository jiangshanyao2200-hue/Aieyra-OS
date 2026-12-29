// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/codec/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: EmptyGoogleTextPart; nativeEvents; StringValue; nativeIndex; Numeric; nativeTokenCount; NativeMessage; ParseAnthropic; AnthropicUsage; ReadSSE; ReadAnthropic; googleEnvelope; GoogleUsage; ParseGoogle; ReadGoogle
// Impact: python -B scripts/code-atlas.py show API/codec/native.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package codec

import (
	"bufio"
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"strconv"
	"strings"
)

func unmarshalPreserveNumbers(data []byte, dst any) error {
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.UseNumber()
	if err := dec.Decode(dst); err != nil {
		return err
	}
	var trailing any
	if err := dec.Decode(&trailing); err != io.EOF {
		if err == nil {
			return fmt.Errorf("unexpected trailing JSON token")
		}
		return err
	}
	return nil
}

// compatResponseID generates a unique synthetic response ID for relays that omit
// response.id or message.id so multi-round tool receipts never collide.
func compatResponseID(prefix string) (string, error) {
	var raw [12]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return "", err
	}
	return prefix + hex.EncodeToString(raw[:]), nil
}

func EmptyGoogleTextPart(p map[string]any) bool {
	for key, value := range p {
		switch key {
		case "text":
			if text, ok := value.(string); !ok || text != "" {
				return false
			}
		case "thought":
		case "thoughtSignature":
			if value != "" {
				return false
			}
		default:
			return false
		}
	}
	return true
}

func nativeEvents(parts []map[string]any, google bool, send func(Event) error) error {
	if send == nil {
		return nil
	}
	for _, p := range parts {
		var e Event
		if google {
			if EmptyGoogleTextPart(p) {
				continue
			}
			if t, ok := p["text"].(string); ok {
				e = Event{Kind: EventDelta, Text: t}
				if p["thought"] == true {
					e.Kind = EventReasoning
				}
			} else if p["functionCall"] != nil {
				e.Kind = EventToolPreparing
			} else {
				continue
			}
		} else {
			switch p["type"] {
			case "text":
				e = Event{Kind: EventDelta, Text: StringValue(p["text"])}
			case "thinking":
				e = Event{Kind: EventReasoning, Text: StringValue(p["thinking"])}
			case "tool_use":
				e.Kind = EventToolPreparing
			default:
				continue
			}
		}
		if err := send(e); err != nil {
			return err
		}
	}
	return nil
}
func StringValue(v any) string { s, _ := v.(string); return s }
func parseNativeFloat(v any) (float64, bool) {
	switch n := v.(type) {
	case float64:
		return n, true
	case json.Number:
		f, err := n.Float64()
		return f, err == nil
	default:
		return 0, false
	}
}
func nativeIndex(v any) (int, bool) {
	if num, ok := v.(json.Number); ok {
		if i, err := num.Int64(); err == nil {
			return int(i), i >= 0 && i < 256
		}
	}
	n, ok := parseNativeFloat(v)
	return int(n), ok && n >= 0 && n < 256 && float64(int(n)) == n
}
func Numeric(v any) int {
	if num, ok := v.(json.Number); ok {
		if i, err := num.Int64(); err == nil {
			return int(i)
		}
	}
	n, _ := parseNativeFloat(v)
	return int(n)
}

// Native maps come from encoding/json (with UseNumber for exact >53-bit tool IDs).
// A present key is only a reported token count when its value is a finite,
// nonnegative integer representable as int.
func nativeTokenCount(v any) (int, bool) {
	if num, ok := v.(json.Number); ok {
		if i, err := num.Int64(); err == nil {
			if i < 0 || i > int64(math.MaxInt) {
				return 0, false
			}
			return int(i), true
		}
	}
	n, ok := parseNativeFloat(v)
	if !ok || math.IsNaN(n) || math.IsInf(n, 0) || n < 0 || math.Trunc(n) != n || n >= math.Ldexp(1, strconv.IntSize-1) {
		return 0, false
	}
	return int(n), true
}

func NativeMessage(id, finish string, parts []map[string]any, google bool) (Message, error) {
	m := Message{Role: RoleAssistant, ResponseID: id, FinishReason: finish}
	truncated := finish == "max_tokens" || finish == "MAX_TOKENS"
	if google {
		replay := make([]map[string]any, 0, len(parts))
		for _, p := range parts {
			if !EmptyGoogleTextPart(p) {
				replay = append(replay, p)
			}
		}
		parts = replay
	}
	if id == "" {
		if err := ChatIdentity(&m); err != nil {
			return m, err
		}
		id = m.ResponseID
	}
	if finish == "" {
		return m, fmt.Errorf("模型响应未完整结束，工具未执行")
	}
	for i, p := range parts {
		if google {
			if text, ok := p["text"].(string); ok {
				if p["thought"] == true {
					m.ReasoningContent += text
				} else {
					m.Content += text
				}
			}
			if fn, ok := p["functionCall"].(map[string]any); ok {
				callID := StringValue(fn["id"])
				if callID == "" {
					callID = fmt.Sprintf("google_%s_%d", id, i)
				}
				if fn["args"] == nil {
					fn["args"] = map[string]any{}
				}
				if _, ok := fn["args"].(map[string]any); !ok {
					if truncated {
						m.IncompleteTools = append(m.IncompleteTools, ToolCall{ID: callID, Type: "function", Function: FunctionCall{Name: StringValue(fn["name"]), Arguments: string(rawJSON(fn["args"]))}})
						continue
					}
					return m, fmt.Errorf("Google 工具参数必须是对象")
				}
				args, err := json.Marshal(fn["args"])
				if err != nil {
					return m, err
				}
				call := ToolCall{ID: callID, Type: "function", Function: FunctionCall{Name: StringValue(fn["name"]), Arguments: string(args)}}
				if truncated {
					m.IncompleteTools = append(m.IncompleteTools, call)
					continue
				}
				m.ToolCalls = append(m.ToolCalls, call)
			}
		} else {
			switch p["type"] {
			case "text":
				m.Content += StringValue(p["text"])
			case "thinking":
				m.ReasoningContent += StringValue(p["thinking"])
			case "tool_use":
				if truncated {
					args := StringValue(p["partial_json"])
					if args == "" {
						args = string(rawJSON(p["input"]))
					}
					m.IncompleteTools = append(m.IncompleteTools, ToolCall{ID: StringValue(p["id"]), Type: "function", Function: FunctionCall{Name: StringValue(p["name"]), Arguments: args}})
					continue
				}
				if _, ok := p["input"].(map[string]any); !ok {
					return m, fmt.Errorf("Messages 工具参数必须是对象")
				}
				args, err := json.Marshal(p["input"])
				if err != nil {
					return m, err
				}
				m.ToolCalls = append(m.ToolCalls, ToolCall{ID: StringValue(p["id"]), Type: "function", Function: FunctionCall{Name: StringValue(p["name"]), Arguments: string(args)}})
			}
		}
	}
	if finish == "tool_use" || google && finish == "STOP" && len(m.ToolCalls) > 0 {
		m.FinishReason = "tool_calls"
	} else if finish == "end_turn" || finish == "stop_sequence" || finish == "STOP" || finish == "stop" {
		m.FinishReason = "stop"
	} else if finish == "max_tokens" || finish == "MAX_TOKENS" {
		m.FinishReason = "length"
	} else if google && (finish == "MALFORMED_FUNCTION_CALL" || finish == "UNEXPECTED_TOOL_CALL") {
		return m, fmt.Errorf("模型生成的工具调用格式不对（%s），工具未执行：%w", finish, io.ErrUnexpectedEOF)
	} else if google && (finish == "SAFETY" || finish == "RECITATION" || finish == "BLOCKLIST" || finish == "PROHIBITED_CONTENT" || finish == "SPII") {
		m.ToolCalls = nil
		m.FinishReason = "content_filter"
	} else {
		return m, fmt.Errorf("模型响应终止原因：%s，工具未执行", finish)
	}
	if err := ChatIdentity(&m); err != nil {
		return m, err
	}
	if !truncated && len(m.ToolCalls) > 0 {
		callIdx := 0
		for _, p := range parts {
			if p == nil {
				continue
			}
			if !google && p["type"] == "tool_use" && callIdx < len(m.ToolCalls) {
				if m.ToolCalls[callIdx].ID != "" {
					p["id"] = m.ToolCalls[callIdx].ID
				}
				callIdx++
			} else if google {
				if fn, ok := p["functionCall"].(map[string]any); ok && callIdx < len(m.ToolCalls) {
					if StringValue(fn["id"]) != "" && m.ToolCalls[callIdx].ID != "" && StringValue(fn["id"]) != m.ToolCalls[callIdx].ID {
						fn["id"] = m.ToolCalls[callIdx].ID
					}
					callIdx++
				}
			}
		}
	}
	m.NativeContent = rawJSON(parts)
	return m, nil
}
func anthropicAPIError(raw json.RawMessage) error {
	trimmed := strings.TrimSpace(string(raw))
	if trimmed == "" || trimmed == "null" {
		return nil
	}
	var problem struct {
		Type    string `json:"type"`
		Code    any    `json:"code"`
		Message string `json:"message"`
	}
	if json.Unmarshal(raw, &problem) != nil || (problem.Message == "" && problem.Type == "" && problem.Code == nil) {
		_ = json.Unmarshal(raw, &problem.Message)
	}
	if problem.Message == "" {
		problem.Message = "Messages API 返回错误"
	}
	var code string
	if problem.Code != nil {
		code = strings.TrimSpace(fmt.Sprint(problem.Code))
	}
	if code == "" {
		code = strings.TrimSpace(problem.Type)
	}
	return streamProviderError(code, problem.Type, problem.Message)
}

func ParseAnthropic(data []byte, send func(Event) error) (Message, *Usage, error) {
	if err := inspectRawProviderPayload(data); err != nil {
		return Message{}, nil, err
	}
	var env struct {
		ID      string           `json:"id"`
		Content []map[string]any `json:"content"`
		Stop    string           `json:"stop_reason"`
		Usage   map[string]any   `json:"usage"`
		Error   json.RawMessage  `json:"error"`
	}
	if err := unmarshalPreserveNumbers(data, &env); err != nil {
		return Message{}, nil, err
	}
	if err := anthropicAPIError(env.Error); err != nil {
		return Message{}, nil, err
	}
	m, err := NativeMessage(env.ID, env.Stop, env.Content, false)
	if err == nil {
		err = nativeEvents(env.Content, false, send)
	}
	return m, AnthropicUsage(env.Usage), err
}
func AnthropicUsage(u map[string]any) *Usage {
	if u == nil {
		return nil
	}
	hit, hitKnown := nativeTokenCount(u["cache_read_input_tokens"])
	input, _ := nativeTokenCount(u["input_tokens"])
	cacheCreate, _ := nativeTokenCount(u["cache_creation_input_tokens"])
	output, _ := nativeTokenCount(u["output_tokens"])
	miss := input + cacheCreate
	result := &Usage{PromptTokens: hit + miss, CompletionTokens: output, TotalTokens: hit + miss + output, PromptCacheHitTokens: hit, PromptCacheMissTokens: miss}
	result.CacheHitKnown = hitKnown
	result.CacheMissKnown = hitKnown
	if detail, ok := u["output_tokens_details"].(map[string]any); ok {
		value, known := nativeTokenCount(detail["thinking_tokens"])
		if !known {
			value, known = nativeTokenCount(detail["reasoning_tokens"])
		}
		if known {
			result.CompletionTokensDetails = &struct {
				ReasoningTokens int `json:"reasoning_tokens"`
			}{value}
		}
	}
	return result
}
func ReadSSE(reader io.Reader, dispatch func([]byte) error) error {
	br := bufio.NewReaderSize(reader, 64<<10)
	var data []string
	var rawNonSSE strings.Builder
	sawData := false
	dataBytes := 0
	flush := func() error {
		if len(data) == 0 {
			return nil
		}
		payload := strings.Join(data, "\n")
		data = nil
		dataBytes = 0
		return dispatch([]byte(payload))
	}
	for {
		line, tooLong, err := readBoundedLine(br, maxSSELineBytes)
		if tooLong {
			return fmt.Errorf("SSE 事件超过 16 MiB")
		}
		if err != nil && err != io.EOF {
			return err
		}
		line = strings.TrimRight(line, "\r\n")
		if line == "" {
			if err == io.EOF {
				break
			}
			if flushErr := flush(); flushErr != nil {
				return flushErr
			}
		} else if strings.HasPrefix(line, "data:") {
			sawData = true
			chunk := strings.TrimSpace(strings.TrimPrefix(line, "data:"))
			dataBytes += len(chunk)
			if dataBytes > maxSSEEventBytes {
				return fmt.Errorf("SSE 事件超过 16 MiB")
			}
			data = append(data, chunk)
		} else if !sawData && !strings.HasPrefix(strings.TrimSpace(line), ":") && !strings.HasPrefix(line, "event:") && rawNonSSE.Len() < 8192 {
			rawNonSSE.WriteString(line)
			rawNonSSE.WriteByte('\n')
		}
		if err == io.EOF {
			break
		}
	}
	if err := flush(); err != nil {
		return err
	}
	if !sawData {
		if err := inspectNonSSEPayload(rawNonSSE.String()); err != nil {
			return err
		}
		if strings.TrimSpace(rawNonSSE.String()) == "" {
			return fmt.Errorf("事件流返回空响应，工具未执行：%w", io.ErrUnexpectedEOF)
		}
	}
	return nil
}
func ReadAnthropic(reader io.Reader, send func(Event) error) (Message, *Usage, error) {
	var id, finish string
	parts := []map[string]any{}
	args := map[int]*strings.Builder{}
	blockFields := map[int]map[string]*strings.Builder{}
	totalTextBytes := 0
	totalArgBytes := 0
	accountText := func(n int) error {
		if n <= 0 {
			return nil
		}
		totalTextBytes += n
		if totalTextBytes > maxResponseDecodedTextBytes {
			return fmt.Errorf("Messages 流式文本累计超过 32 MiB")
		}
		return nil
	}
	appendBlockField := func(i int, field, text string) error {
		bm := blockFields[i]
		if bm == nil {
			bm = map[string]*strings.Builder{}
			blockFields[i] = bm
		}
		b := bm[field]
		if b == nil {
			b = &strings.Builder{}
			if init := StringValue(parts[i][field]); init != "" {
				b.WriteString(init)
			}
			bm[field] = b
		}
		if err := accountText(len(text)); err != nil {
			return err
		}
		b.WriteString(text)
		return nil
	}
	closed := map[int]bool{}
	var usage map[string]any
	emit := func(ev Event) error {
		if send == nil {
			return nil
		}
		return send(ev)
	}
	started, ended, delta := false, false, false
	err := ReadSSE(reader, func(data []byte) error {
		var e map[string]any
		if unmarshalPreserveNumbers(data, &e) != nil {
			return fmt.Errorf("Messages 流分片无效")
		}
		kind := StringValue(e["type"])
		if kind == "ping" {
			return nil
		}
		if ended {
			return fmt.Errorf("Messages 结束后仍有数据")
		}
		switch kind {
		case "message_start":
			if started {
				return fmt.Errorf("重复 message_start")
			}
			started = true
			m, ok := e["message"].(map[string]any)
			if !ok {
				return fmt.Errorf("缺少 message")
			}
			id = StringValue(m["id"])
			if u, ok := m["usage"].(map[string]any); ok {
				usage = make(map[string]any, len(u))
				for k, v := range u {
					usage[k] = v
				}
			}
		case "content_block_start":
			i, validIndex := nativeIndex(e["index"])
			if !validIndex {
				return fmt.Errorf("Messages 缺少有效块索引")
			}
			p, ok := e["content_block"].(map[string]any)
			if !started || delta || i != len(parts) || !ok || len(parts) >= 256 {
				return fmt.Errorf("Messages 块顺序无效")
			}
			if err := accountText(len(StringValue(p["text"])) + len(StringValue(p["thinking"])) + len(StringValue(p["signature"]))); err != nil {
				return err
			}
			parts = append(parts, p)
			return nativeEvents([]map[string]any{p}, false, send)
		case "content_block_delta":
			i, validIndex := nativeIndex(e["index"])
			if !validIndex {
				return fmt.Errorf("Messages 缺少有效块索引")
			}
			d, ok := e["delta"].(map[string]any)
			if i < 0 || i >= len(parts) || closed[i] || !ok || delta {
				return fmt.Errorf("Messages 增量顺序无效")
			}
			p := parts[i]
			var event Event
			switch d["type"] {
			case "text_delta":
				if p["type"] != "text" {
					return fmt.Errorf("Messages 块类型不匹配")
				}
				t := StringValue(d["text"])
				if err := appendBlockField(i, "text", t); err != nil {
					return err
				}
				event = Event{Kind: EventDelta, Text: t}
			case "thinking_delta":
				if p["type"] != "thinking" {
					return fmt.Errorf("Messages 块类型不匹配")
				}
				t := StringValue(d["thinking"])
				if err := appendBlockField(i, "thinking", t); err != nil {
					return err
				}
				event = Event{Kind: EventReasoning, Text: t}
			case "signature_delta":
				if p["type"] != "thinking" {
					return fmt.Errorf("Messages 块类型不匹配")
				}
				if err := appendBlockField(i, "signature", StringValue(d["signature"])); err != nil {
					return err
				}
				return nil
			case "input_json_delta":
				if p["type"] != "tool_use" {
					return fmt.Errorf("Messages 块类型不匹配")
				}
				b := args[i]
				if b == nil {
					b = &strings.Builder{}
					args[i] = b
				}
				partial := StringValue(d["partial_json"])
				b.WriteString(partial)
				totalArgBytes += len(partial)
				if b.Len() > 2<<20 || totalArgBytes > 16<<20 {
					return fmt.Errorf("工具参数过长")
				}
				event.Kind = EventToolPreparing
			case "citations_delta":
				return nil
			default:
				return fmt.Errorf("不支持的 Messages 增量")
			}
			return emit(event)
		case "content_block_stop":
			i, validIndex := nativeIndex(e["index"])
			if !validIndex {
				return fmt.Errorf("Messages 缺少有效块索引")
			}
			if i < 0 || i >= len(parts) || closed[i] {
				return fmt.Errorf("Messages 块结束无效")
			}
			closed[i] = true
			if bm := blockFields[i]; bm != nil {
				for field, b := range bm {
					parts[i][field] = b.String()
				}
				delete(blockFields, i)
			}
			if b := args[i]; b != nil && b.Len() > 0 {
				rawArgs := b.String()
				// Ignore whitespace-only partial_json deltas so a valid zero-arg
				// tool_use input from content_block_start is never clobbered to nil.
				if strings.TrimSpace(rawArgs) != "" {
					// Preserve exact >53-bit integer IDs in streamed tool_use arguments instead of rounding through float64.
					decoded, ok := decodeJSONPreserveNumbers(rawArgs)
					input, isObj := decoded.(map[string]any)
					if !ok || !isObj {
						// The terminal reason arrives after block_stop. Retain the raw
						// argument until we know whether this was an output limit.
						parts[i]["partial_json"] = rawArgs
						parts[i]["input"] = nil
					} else {
						parts[i]["input"] = input
					}
				}
				delete(args, i)
			}
			if parts[i]["type"] == "thinking" {
				return emit(Event{Kind: EventReasoningDone})
			}
		case "message_delta":
			if !started || len(closed) != len(parts) {
				return fmt.Errorf("Messages 尚有未结束的块")
			}
			d, _ := e["delta"].(map[string]any)
			nextFinish := StringValue(d["stop_reason"])
			if delta && nextFinish != "" && finish != "" && nextFinish != finish {
				return fmt.Errorf("Messages 终止状态冲突")
			}
			delta = true
			if nextFinish != "" {
				finish = nextFinish
			}
			if u, ok := e["usage"].(map[string]any); ok {
				if usage == nil {
					usage = make(map[string]any, len(u))
				}
				for k, v := range u {
					if v == nil {
						if _, exists := usage[k]; exists {
							continue
						}
					}
					if k == "input_tokens" || k == "cache_creation_input_tokens" || k == "cache_read_input_tokens" {
						if prev, prevOK := nativeTokenCount(usage[k]); prevOK && prev > 0 {
							if cur, curOK := nativeTokenCount(v); !curOK || cur == 0 {
								continue
							}
						}
					}
					usage[k] = v
				}
			}
		case "message_stop":
			if !delta || finish == "" {
				return fmt.Errorf("Messages 缺少终止状态")
			}
			ended = true
		case "error":
			if errPayload, ok := e["error"]; ok {
				if err := anthropicAPIError(rawJSON(errPayload)); err != nil {
					return err
				}
			}
			return fmt.Errorf("Messages 流返回错误，工具未执行")
		default:
			return fmt.Errorf("不支持的 Messages 流事件：%s", kind)
		}
		return nil
	})
	if err != nil {
		return Message{}, nil, err
	}
	if !ended {
		return Message{}, nil, fmt.Errorf("Messages 流提前中断，工具未执行：%w", io.ErrUnexpectedEOF)
	}
	if id == "" {
		var genErr error
		id, genErr = compatResponseID("msg_compat_")
		if genErr != nil {
			return Message{}, nil, genErr
		}
	}
	m, err := NativeMessage(id, finish, parts, false)
	return m, AnthropicUsage(usage), err
}

type googleEnvelope struct {
	ResponseID string `json:"responseId"`
	Candidates []struct {
		Content struct {
			Parts []map[string]any `json:"parts"`
		} `json:"content"`
		Finish string `json:"finishReason"`
		Index  int    `json:"index"`
	} `json:"candidates"`
	Usage map[string]any  `json:"usageMetadata"`
	Error json.RawMessage `json:"error"`
}

func GoogleUsage(u map[string]any) *Usage {
	if u == nil {
		return nil
	}
	input, _ := nativeTokenCount(u["promptTokenCount"])
	thoughts, thoughtsKnown := nativeTokenCount(u["thoughtsTokenCount"])
	candidates, _ := nativeTokenCount(u["candidatesTokenCount"])
	output := candidates + thoughts
	hit, hitKnown := nativeTokenCount(u["cachedContentTokenCount"])
	result := &Usage{PromptTokens: input, CompletionTokens: output, TotalTokens: input + output, PromptCacheHitTokens: hit, PromptCacheMissTokens: max(0, input-hit)}
	// Google 没命中缓存时常常不给 cachedContentTokenCount：缺字段是未知，不记成 0 命中。
	if hitKnown {
		result.CacheHitKnown = true
		result.CacheMissKnown = true
		result.PromptTokensDetails = &struct {
			CachedTokens int `json:"cached_tokens"`
		}{hit}
	}
	if thoughtsKnown {
		result.CompletionTokensDetails = &struct {
			ReasoningTokens int `json:"reasoning_tokens"`
		}{thoughts}
	}
	return result
}

func googleAPIError(raw json.RawMessage) error {
	trimmed := strings.TrimSpace(string(raw))
	if trimmed == "" || trimmed == "null" {
		return nil
	}
	var problem struct {
		Code    any    `json:"code"`
		Status  string `json:"status"`
		Message string `json:"message"`
	}
	if json.Unmarshal(raw, &problem) != nil || problem.Message == "" {
		_ = json.Unmarshal(raw, &problem.Message)
	}
	if problem.Message == "" {
		problem.Message = "Google API 返回错误"
	}
	var code string
	if problem.Code != nil {
		code = strings.TrimSpace(fmt.Sprint(problem.Code))
	}
	return streamProviderError(code, problem.Status, problem.Message)
}

// isPlainGoogleTextPart reports whether a Google part contains ONLY text (and
// optional thought boolean) without thoughtSignature, functionCall, inlineData,
// or other opaque fields so adjacent streaming deltas can safely coalesce.
func isPlainGoogleTextPart(p map[string]any) (text string, thought bool, ok bool) {
	if len(p) == 0 || len(p) > 2 {
		return "", false, false
	}
	t, hasText := p["text"].(string)
	if !hasText {
		return "", false, false
	}
	if len(p) == 1 {
		return t, false, true
	}
	th, hasThought := p["thought"].(bool)
	if !hasThought {
		return "", false, false
	}
	return t, th, true
}

func appendGooglePart(parts []map[string]any, p map[string]any) []map[string]any {
	if p == nil || EmptyGoogleTextPart(p) {
		return parts
	}
	if text, thought, ok := isPlainGoogleTextPart(p); ok && len(parts) > 0 {
		if prevText, prevThought, prevOK := isPlainGoogleTextPart(parts[len(parts)-1]); prevOK && prevThought == thought {
			merged := map[string]any{"text": prevText + text}
			if thought {
				merged["thought"] = true
			}
			parts[len(parts)-1] = merged
			return parts
		}
	}
	return append(parts, p)
}

func ParseGoogle(data []byte, send func(Event) error) (Message, *Usage, error) {
	if err := inspectRawProviderPayload(data); err != nil {
		return Message{}, nil, err
	}
	var env googleEnvelope
	if err := unmarshalPreserveNumbers(data, &env); err != nil {
		return Message{}, nil, err
	}
	if err := googleAPIError(env.Error); err != nil {
		return Message{}, nil, err
	}
	if len(env.Candidates) != 1 {
		return Message{}, nil, fmt.Errorf("Google API 未返回完整候选结果")
	}
	m, err := NativeMessage(env.ResponseID, env.Candidates[0].Finish, env.Candidates[0].Content.Parts, true)
	if err == nil {
		err = nativeEvents(env.Candidates[0].Content.Parts, true, send)
	}
	return m, GoogleUsage(env.Usage), err
}
func ReadGoogle(reader io.Reader, send func(Event) error) (Message, *Usage, error) {
	var id, finish string
	parts := []map[string]any{}
	var activeText strings.Builder
	activeTextThought := false
	hasActiveText := false
	totalTextBytes := 0
	totalPayloadBytes := 0
	accountGoogleText := func(n int) error {
		if n <= 0 {
			return nil
		}
		totalTextBytes += n
		if totalTextBytes > maxResponseDecodedTextBytes {
			return fmt.Errorf("Google 流式文本累计超过 32 MiB")
		}
		return nil
	}
	flushActiveText := func() {
		if !hasActiveText {
			return
		}
		merged := map[string]any{"text": activeText.String()}
		if activeTextThought {
			merged["thought"] = true
		}
		parts = append(parts, merged)
		activeText.Reset()
		hasActiveText = false
	}
	var usage map[string]any
	inReasoning := false
	finishReasoning := func() error {
		if !inReasoning || send == nil {
			inReasoning = false
			return nil
		}
		inReasoning = false
		return send(Event{Kind: EventReasoningDone})
	}
	err := ReadSSE(reader, func(data []byte) error {
		totalPayloadBytes += len(data)
		if totalPayloadBytes > 64<<20 {
			return fmt.Errorf("Google 流式载荷累计超过 64 MiB")
		}
		var env googleEnvelope
		if unmarshalPreserveNumbers(data, &env) != nil {
			return fmt.Errorf("Google 流分片无效")
		}
		if err := googleAPIError(env.Error); err != nil {
			return err
		}
		if len(env.Candidates) > 1 {
			return fmt.Errorf("Google 流分片无效")
		}
		if env.ResponseID != "" {
			if id != "" && id != env.ResponseID {
				// Compatible Gemini relays occasionally emit a different responseId on
				// a trailing usage-only frame (or an empty text-part trailer).
				hasContent := false
				if len(env.Candidates) > 0 {
					for _, p := range env.Candidates[0].Content.Parts {
						if !EmptyGoogleTextPart(p) {
							hasContent = true
							break
						}
					}
				}
				if hasContent {
					return fmt.Errorf("Google 流身份变化")
				}
				if send != nil {
					if err := send(Event{Kind: EventWarn, Err: fmt.Errorf("Google 兼容网关尾帧响应 ID 变更：%s -> %s", id, env.ResponseID)}); err != nil {
						return err
					}
				}
			} else {
				id = env.ResponseID
			}
		}
		if len(env.Candidates) > 0 {
			c := env.Candidates[0]
			hasNonEmpty := false
			for _, p := range c.Content.Parts {
				if !EmptyGoogleTextPart(p) {
					hasNonEmpty = true
					break
				}
			}
			// Gemini and compatible relays may mark finishReason="STOP" on the first
			// functionCall chunk and then deliver trailing text or parallel tool calls
			// under the same responseId (or send a trailing empty text part). Only
			// reject late non-empty parts after a non-STOP terminal (e.g. MAX_TOKENS/SAFETY).
			if finish != "" && hasNonEmpty && finish != "STOP" && finish != "stop" {
				return fmt.Errorf("Google 结束后仍有数据")
			}
			for _, p := range c.Content.Parts {
				if p == nil || EmptyGoogleTextPart(p) {
					continue
				}
				if text, thought, ok := isPlainGoogleTextPart(p); ok {
					if err := accountGoogleText(len(text)); err != nil {
						return err
					}
					if hasActiveText && activeTextThought == thought {
						activeText.WriteString(text)
					} else {
						flushActiveText()
						hasActiveText = true
						activeTextThought = thought
						activeText.WriteString(text)
					}
				} else {
					if s, ok := p["text"].(string); ok {
						if err := accountGoogleText(len(s)); err != nil {
							return err
						}
					}
					if sig, ok := p["thoughtSignature"].(string); ok {
						if err := accountGoogleText(len(sig)); err != nil {
							return err
						}
					}
					flushActiveText()
					parts = appendGooglePart(parts, p)
				}
				count := len(parts)
				if hasActiveText {
					count++
				}
				if count > 4096 {
					return fmt.Errorf("Google 响应块过多")
				}
				if _, ok := p["text"].(string); ok && p["thought"] == true {
					inReasoning = true
				} else if _, ok := p["text"].(string); ok || p["functionCall"] != nil {
					if err := finishReasoning(); err != nil {
						return err
					}
				}
				if err := nativeEvents([]map[string]any{p}, true, send); err != nil {
					return err
				}
			}
			if c.Finish != "" {
				if finish == "" || strings.EqualFold(finish, "STOP") {
					finish = c.Finish
				}
			}
		}
		if env.Usage != nil {
			usage = env.Usage
		}
		return nil
	})
	if err != nil {
		return Message{}, nil, err
	}
	if err := finishReasoning(); err != nil {
		return Message{}, nil, err
	}
	flushActiveText()
	m, err := NativeMessage(id, finish, parts, true)
	return m, GoogleUsage(usage), err
}
