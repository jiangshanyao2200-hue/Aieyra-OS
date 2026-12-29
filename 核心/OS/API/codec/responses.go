// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/codec/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: NewResponseDecoder; responsePart; responseItem; ResponseEnvelope; UsageValue; Message; responseSSE; ReasoningEvents; responseTextBuffer; responseSlot; ResponseDecoder; slot; drain; emitText; bodyActivity; reasoningActivity; textKind; toolArgumentsAgree; settleText; Item; Feed; ReadResponseStream
// Impact: python -B scripts/code-atlas.py show API/codec/responses.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package codec

import (
	"bufio"
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"sort"
	"strings"

	"github.com/aieyra/aieyra-os/api/transport"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

// NewResponseDecoder keeps one ordered, validated response assembly per request.
func NewResponseDecoder(send func(Event) error) *ResponseDecoder {
	if send == nil {
		send = func(Event) error { return nil }
	}
	return &ResponseDecoder{
		dialect: DefaultRelayDialect(),
		slots:   map[int]*responseSlot{},
		seen:    map[int64][32]byte{},
		send:    send,
	}
}

type responsePart struct {
	Type string `json:"type"`
	Text string `json:"text"`
}
type responseItem struct {
	Type      string         `json:"type"`
	ID        string         `json:"id"`
	Status    string         `json:"status"`
	Role      string         `json:"role"`
	Content   []responsePart `json:"content"`
	Summary   []responsePart `json:"summary"`
	CallID    string         `json:"call_id"`
	Name      string         `json:"name"`
	Arguments string         `json:"arguments"`
	Input     string         `json:"input"`
}

// A function uses JSON encoded as a string. Tool search uses an actual
// object. Keep unknown inputs opaque for compatible providers.
func (item *responseItem) UnmarshalJSON(data []byte) error {
	type plain responseItem
	var wire struct {
		plain
		Arguments json.RawMessage `json:"arguments"`
		Input     json.RawMessage `json:"input"`
	}
	if err := json.Unmarshal(data, &wire); err != nil {
		return err
	}
	*item = responseItem(wire.plain)
	switch item.Type {
	case "function_call":
		if len(wire.Arguments) > 0 {
			return json.Unmarshal(wire.Arguments, &item.Arguments)
		}
	case "custom_tool_call":
		if len(wire.Input) > 0 {
			return json.Unmarshal(wire.Input, &item.Input)
		}
	case "tool_search_call":
		item.Arguments = string(wire.Arguments)
	}
	return nil
}

type ResponseFeatures struct {
	NativePatch, ToolSearch bool
	// Only declared function tools with an object schema are constrained.
	// Custom text tools and gateways accepting other JSON shapes are separate.
	ObjectArguments map[string]bool
}

type ResponseError struct {
	Code    string `json:"code"`
	Type    string `json:"type"`
	Message string `json:"message"`
}

func (e *ResponseError) UnmarshalJSON(data []byte) error {
	var raw struct {
		Code    json.RawMessage `json:"code"`
		Type    string          `json:"type"`
		Message string          `json:"message"`
	}
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}
	e.Type = raw.Type
	e.Message = raw.Message
	trimmed := strings.TrimSpace(string(raw.Code))
	switch {
	case trimmed == "" || trimmed == "null":
		e.Code = ""
	case strings.HasPrefix(trimmed, `"`):
		var s string
		if err := json.Unmarshal(raw.Code, &s); err != nil {
			return err
		}
		e.Code = s
	case trimmed[0] == '-' || (trimmed[0] >= '0' && trimmed[0] <= '9'):
		var num json.Number
		if err := json.Unmarshal(raw.Code, &num); err == nil {
			e.Code = num.String()
		}
	default:
		e.Code = ""
	}
	return nil
}

type ResponseEnvelope struct {
	ID     string            `json:"id"`
	Status string            `json:"status"`
	Output []json.RawMessage `json:"output"`
	Usage  *struct {
		ServerTools  *protocol.ServerToolUse `json:"server_tool_use"`
		Input        int                     `json:"input_tokens"`
		Output       int                     `json:"output_tokens"`
		Total        int                     `json:"total_tokens"`
		InputDetails *struct {
			Cached *int `json:"cached_tokens"`
		} `json:"input_tokens_details"`
		OutputDetails *struct {
			Safety    *int `json:"safety_tokens"`
			Reasoning *int `json:"reasoning_tokens"`
		} `json:"output_tokens_details"`
	} `json:"usage"`
	Error      *ResponseError `json:"error"`
	Incomplete *struct {
		Reason string `json:"reason"`
	} `json:"incomplete_details"`
}

func (r ResponseEnvelope) UsageValue() *Usage {
	if r.Usage == nil {
		return nil
	}
	u := &Usage{
		PromptTokens:     max(0, r.Usage.Input),
		CompletionTokens: max(0, r.Usage.Output),
		TotalTokens:      max(0, r.Usage.Total),
	}
	if u.TotalTokens == 0 {
		u.TotalTokens = u.PromptTokens + u.CompletionTokens
	}
	// input_tokens_details 为 {} 时缓存仍是未知，不记成 0 命中。
	if d := r.Usage.InputDetails; d != nil && d.Cached != nil && *d.Cached >= 0 && *d.Cached <= u.PromptTokens {
		u.PromptCacheHitTokens, u.CacheHitKnown = *d.Cached, true
		u.PromptCacheMissTokens, u.CacheMissKnown = u.PromptTokens-*d.Cached, true
		u.PromptTokensDetails = &struct {
			CachedTokens int `json:"cached_tokens"`
		}{*d.Cached}
	}
	if tools := r.Usage.ServerTools; tools != nil && tools.Search >= 0 && tools.Fetch >= 0 && tools.ImageSearch >= 0 && tools.WebSearchRequests >= 0 && tools.WebFetchRequests >= 0 {
		copy := *tools
		u.ServerTools = &copy
	}
	// Safety is already included in output_tokens, even on a filtered response.
	if d := r.Usage.OutputDetails; d != nil && d.Safety != nil && *d.Safety >= 0 && *d.Safety <= u.CompletionTokens {
		v := *d.Safety
		u.Safety = &v
	}
	if d := r.Usage.OutputDetails; d != nil && d.Reasoning != nil && *d.Reasoning >= 0 {
		u.CompletionTokensDetails = &struct {
			ReasoningTokens int `json:"reasoning_tokens"`
		}{*d.Reasoning}
	}
	return u
}
func (r ResponseEnvelope) Message() (Message, error) {
	return r.MessageWithFeatures(ResponseFeatures{})
}
func hasResponseControlByte(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] < 0x20 || s[i] == 0x7f {
			return true
		}
	}
	return false
}

func (r ResponseEnvelope) MessageWithFeatures(features ResponseFeatures) (Message, error) {
	m := Message{Role: RoleAssistant, ResponseID: r.ID, FinishReason: "stop"}
	if r.Status == "failed" {
		// A failed terminal is never an executable result, even if its output
		// contains malformed items. The HTTP caller supplies the real status.
		if r.Error != nil {
			return m, &transport.APIError{Code: r.Error.Code, Type: r.Error.Type, Message: r.Error.Message}
		}
		return m, fmt.Errorf("Responses 未正常完成：failed")
	}
	if len(r.Output) > 512 {
		return m, fmt.Errorf("Responses 输出项数量超过上限")
	}
	ids := map[string]bool{}
	itemIDs := map[string]bool{}
	var contentBuf, reasoningBuf strings.Builder
	totalTextBytes := 0
	appendBounded := func(buf *strings.Builder, text string) error {
		if len(text) == 0 {
			return nil
		}
		if totalTextBytes+len(text) > maxResponseDecodedTextBytes {
			return fmt.Errorf("Responses 文本总长度超过 32 MiB 上限")
		}
		totalTextBytes += len(text)
		buf.WriteString(text)
		return nil
	}
	for _, raw := range r.Output {
		var item responseItem
		if err := json.Unmarshal(raw, &item); err != nil {
			return m, fmt.Errorf("Responses 输出项不完整：%w", err)
		}
		if item.ID != "" {
			if itemIDs[item.ID] {
				return m, fmt.Errorf("Responses 输出项 ID 重复")
			}
			itemIDs[item.ID] = true
		}
		if r.Status == "completed" && item.Status != "" && item.Status != "completed" {
			return m, fmt.Errorf("Responses 输出项尚未完成")
		}
		switch item.Type {
		case "message", "reasoning":
			for _, part := range item.Content {
				switch part.Type {
				case "output_text":
					if err := appendBounded(&contentBuf, part.Text); err != nil {
						return m, err
					}
				case "reasoning_text":
					if err := appendBounded(&reasoningBuf, part.Text); err != nil {
						return m, err
					}
				case "refusal":
					return m, fmt.Errorf("模型拒绝生成该内容")
				}
			}
			if item.Type == "reasoning" {
				for _, part := range item.Summary {
					if part.Type == "summary_text" {
						if err := appendBounded(&reasoningBuf, part.Text); err != nil {
							return m, err
						}
					}
				}
			}
		case "function_call":
			if len(item.CallID) > 256 || len(item.Name) > 128 || hasResponseControlByte(item.CallID) || hasResponseControlByte(item.Name) {
				return m, fmt.Errorf("Responses 工具调用参数或身份无效")
			}
			if r.Status == "incomplete" {
				if len(m.IncompleteTools) >= 32 {
					return m, fmt.Errorf("Responses 未完成工具调用数量超过上限")
				}
				m.IncompleteTools = append(m.IncompleteTools, ToolCall{ID: item.CallID, Type: "function", Function: FunctionCall{Name: item.Name, Arguments: item.Arguments}})
			}
			if r.Status == "completed" {
				if features.ObjectArguments != nil && (strings.TrimSpace(item.CallID) == "" ||
					strings.TrimSpace(item.Name) == "" || strings.TrimSpace(item.Name) != item.Name ||
					features.ObjectArguments[item.Name] && !strings.HasPrefix(strings.TrimSpace(item.Arguments), "{")) {
					return m, &InvalidToolResponseError{Message: "Responses 工具调用标识、名称或参数类型不符合声明，未执行"}
				}
				if item.CallID == "" || item.Name == "" || ids[item.CallID] || len(item.Arguments) > 256<<10 || !json.Valid([]byte(item.Arguments)) {
					return m, fmt.Errorf("Responses 工具调用参数或身份无效")
				}
				if len(m.ToolCalls) >= 32 {
					return m, fmt.Errorf("Responses 工具调用数量超过上限 32")
				}
				ids[item.CallID] = true
				m.ToolCalls = append(m.ToolCalls, ToolCall{ID: item.CallID, Type: "function", Function: FunctionCall{Name: item.Name, Arguments: item.Arguments}})
			}
		case "tool_search_output":
			return m, fmt.Errorf("模型不能自己提供工具定义")
		case "tool_search_call":
			if _, ok := ReadToolSearchCall(raw); !features.ToolSearch || len(item.CallID) > 256 || hasResponseControlByte(item.CallID) || ids[item.CallID] || !ok {
				return m, fmt.Errorf("无效或未声明的客户端工具查询")
			}
			ids[item.CallID] = true
			m.FinishReason = "tool_search"
		case "custom_tool_call":
			if !features.NativePatch || item.Name != "apply_patch" || item.CallID == "" || len(item.CallID) > 256 || hasResponseControlByte(item.CallID) || ids[item.CallID] || len(item.Input) > 256<<10 || strings.ContainsRune(item.Input, 0) {
				return m, fmt.Errorf("未声明的自定义工具或补丁身份无效")
			}
			ids[item.CallID] = true
			if r.Status == "completed" {
				if len(m.ToolCalls) >= 32 {
					return m, fmt.Errorf("Responses 工具调用数量超过上限 32")
				}
				if !strings.HasPrefix(item.Input, "*** Begin Patch") || !strings.HasSuffix(strings.TrimSpace(item.Input), "*** End Patch") {
					return m, fmt.Errorf("原生补丁格式无效")
				}
				args := string(rawJSON(map[string]string{"patch": item.Input}))
				m.ToolCalls = append(m.ToolCalls, ToolCall{ID: item.CallID, Type: "function", Function: FunctionCall{Name: "apply_patch", Arguments: args}})
			}
		}
	}
	m.Content = contentBuf.String()
	m.ReasoningContent = reasoningBuf.String()
	if r.Status == "completed" {
		if r.ID == "" {
			id, err := compatResponseID("resp_compat_")
			if err != nil {
				return m, err
			}
			r.ID = id
		}
		if m.FinishReason == "tool_search" && len(m.ToolCalls) > 0 {
			return m, fmt.Errorf("工具发现与本地执行必须分轮提交")
		}
		m.ResponseID = r.ID
		m.ResponseItems = append([]json.RawMessage(nil), r.Output...)
		if len(m.ToolCalls) > 0 {
			m.FinishReason = "tool_calls"
		}
	} else if r.Status == "incomplete" {
		m.FinishReason = "length"
		if r.Incomplete != nil && r.Incomplete.Reason != "" && r.Incomplete.Reason != "max_output_tokens" {
			return m, fmt.Errorf("Responses 输出中断：%s", r.Incomplete.Reason)
		}
	} else {
		detail := r.Status
		if r.Error != nil {
			detail = r.Error.Message
		}
		return m, fmt.Errorf("Responses 未正常完成：%s", detail)
	}
	return m, nil
}

type responseSSE struct {
	Type         string            `json:"type"`
	Code         any               `json:"code"`
	Message      string            `json:"message"`
	Error        json.RawMessage   `json:"error"`
	Sequence     *int64            `json:"sequence_number"`
	OutputIndex  int               `json:"output_index"`
	ContentIndex int               `json:"content_index"`
	SummaryIndex int               `json:"summary_index"`
	ItemID       string            `json:"item_id"`
	Delta        string            `json:"delta"`
	Text         string            `json:"text"`
	Arguments    string            `json:"arguments"`
	Input        string            `json:"input"`
	Item         json.RawMessage   `json:"item"`
	Part         *responsePart     `json:"part"`
	Response     *ResponseEnvelope `json:"response"`
}

// 非流式响应也按供应商原通道标注；摘要不能被显示成完整公开思考。
func (r ResponseEnvelope) ReasoningEvents() []Event {
	var events []Event
	for _, raw := range r.Output {
		var item struct {
			Content []struct {
				Type string `json:"type"`
				Text string `json:"text"`
			} `json:"content"`
			Summary []struct {
				Type string `json:"type"`
				Text string `json:"text"`
			} `json:"summary"`
		}
		if json.Unmarshal(raw, &item) != nil {
			continue
		}
		for _, part := range item.Content {
			if part.Type == "reasoning_text" && part.Text != "" {
				events = append(events, Event{Kind: EventReasoning, Text: part.Text, ReasoningKind: "text"})
			}
		}
		for _, part := range item.Summary {
			if part.Type == "summary_text" && part.Text != "" {
				events = append(events, Event{Kind: EventReasoning, Text: part.Text, ReasoningKind: "summary"})
			}
		}
	}
	if len(events) == 0 {
		events = append(events, Event{Kind: EventReasoning})
	}
	return events
}

type responseTextBuffer struct {
	text          strings.Builder
	kind          EventKind
	reasoningKind string
	outputIndex   *int
	contentIndex  int
	correction    bool
	sent          int
	done          bool
	endSent       bool
}
type responseSlot struct {
	id               string
	kind             string
	callID, name     string
	parts            map[int]*responseTextBuffer
	arguments        strings.Builder
	argsDone         bool
	done             bool
	reasoningStarted bool
	reasoningEnded   bool
}

func (s *responseSlot) argsString() string { return s.arguments.String() }
func (s *responseSlot) setArgs(v string) {
	s.arguments.Reset()
	s.arguments.WriteString(v)
}

const (
	maxResponseDecodedTextBytes = 32 << 20
	maxResponseSeenSequences    = 100000
)

type ResponseDecoder struct {
	features       ResponseFeatures
	dialect        DialectCompat
	slots          map[int]*responseSlot
	seen           map[int64][32]byte
	lastSeq        int64
	haveSeq        bool
	nonMonotonicOK bool
	id             string
	send           func(Event) error
	bodyStarted    bool
	bodyIndex      int
	totalTextBytes int
}

func (a *ResponseDecoder) accountTextDelta(delta int) error {
	next := a.totalTextBytes + delta
	if next < 0 {
		next = 0
	}
	if next > maxResponseDecodedTextBytes {
		return fmt.Errorf("Responses 流式文本累计超过 32 MiB")
	}
	a.totalTextBytes = next
	return nil
}

func (a *ResponseDecoder) slot(index int, id string) (*responseSlot, error) {
	if index < 0 || index > 1024 {
		return nil, &ProtocolDialectError{Protocol: ProtocolResponses, Code: "invalid_output_index", Message: "Responses 输出索引异常"}
	}
	s := a.slots[index]
	if s == nil {
		s = &responseSlot{parts: map[int]*responseTextBuffer{}, id: id}
		a.slots[index] = s
	}
	if s.id != "" && id != "" && s.id != id {
		// Compatible Responses relays (Sub2 / New-API / CPA / Qwen4 adapters) routinely
		// synthesize a placeholder item.id on output_item.added or delta frames (including
		// function_call items) and emit a different upstream item.id on output_item.done or
		// response.completed. Tool execution safety is anchored on call_id, name, semantic
		// JSON argument equivalence, and terminal completion — never on opaque proxy item.id.
		if !a.dialect.AllowRewrittenItemID {
			return nil, &ProtocolDialectError{Protocol: ProtocolResponses, Code: "item_id_changed", Message: "Responses 输出项身份发生变化"}
		}
		if a.send != nil {
			if err := a.send(Event{Kind: EventWarn, Err: fmt.Errorf("Responses 兼容网关输出项 ID 变更：%s -> %s", s.id, id)}); err != nil {
				return nil, err
			}
		}
		s.id = id
	}
	if id != "" {
		s.id = id
	}
	return s, nil
}

// 思考是到达时的活动，不是正文前面的播放队列。独立传递思考及其结束，
// 正文只等待更早的正文；未知输出项仍保留顺序屏障，不能猜测其内容。
func (a *ResponseDecoder) drain() error {
	indices := make([]int, 0, len(a.slots))
	for i := range a.slots {
		indices = append(indices, i)
	}
	sort.Ints(indices)
	for _, i := range indices {
		s := a.slots[i]
		parts := make([]int, 0, len(s.parts))
		for j := range s.parts {
			parts = append(parts, j)
		}
		sort.Ints(parts)
		for _, j := range parts {
			p := s.parts[j]
			if p.kind == EventReasoning {
				if err := a.emitText(p); err != nil {
					return err
				}
			}
		}
	}
	for pos, i := range indices {
		if i != pos {
			// A missing leading or intermediate output_index could be an unannounced text slot;
			// pause public body emission until the gap fills or response.completed settles all items.
			return nil
		}
		s := a.slots[i]
		if s == nil {
			return nil
		}
		if s.kind == "function_call" || s.kind == "custom_tool_call" || s.kind == "tool_search_call" {
			continue
		}
		if s.kind == "reasoning" {
			hasPublic := false
			for _, p := range s.parts {
				if p != nil && p.kind != EventReasoning {
					hasPublic = true
					break
				}
			}
			if !hasPublic {
				continue
			}
		}
		parts := make([]int, 0, len(s.parts))
		for j := range s.parts {
			parts = append(parts, j)
		}
		sort.Ints(parts)
		for next, j := range parts {
			if !s.done && j != next {
				return nil
			}
			p := s.parts[j]
			if p == nil {
				return nil
			}
			if p.kind == EventReasoning {
				continue
			}
			if err := a.emitText(p); err != nil {
				return err
			}
			if !p.done {
				return nil
			}
		}
		if !s.done {
			return nil
		}
	}
	return nil
}

func (a *ResponseDecoder) emitText(p *responseTextBuffer) error {
	if p.correction {
		if err := a.send(Event{Kind: EventTextCorrection, CorrectionKind: p.kind, Text: p.text.String(), ReasoningKind: p.reasoningKind, OutputIndex: p.outputIndex, ContentIndex: &p.contentIndex}); err != nil {
			return err
		}
		p.sent = p.text.Len()
		p.correction = false
	}
	if p.sent < p.text.Len() {
		if err := a.send(Event{Kind: p.kind, Text: p.text.String()[p.sent:], ReasoningKind: p.reasoningKind, OutputIndex: p.outputIndex, ContentIndex: &p.contentIndex}); err != nil {
			return err
		}
		p.sent = p.text.Len()
	}
	if p.done && p.kind == EventReasoning && !p.endSent {
		if err := a.send(Event{Kind: EventReasoningDone, OutputIndex: p.outputIndex}); err != nil {
			return err
		}
		p.endSent = true
	}
	return nil
}

func (a *ResponseDecoder) bodyActivity(index int, text string) error {
	if text == "" || a.bodyStarted && index <= a.bodyIndex {
		return nil
	}
	a.bodyStarted = true
	a.bodyIndex = index
	return a.send(Event{Kind: EventBodyPreparing, Text: text, OutputIndex: &index})
}

func (a *ResponseDecoder) reasoningActivity(s *responseSlot, index int) error {
	if s.reasoningStarted || s.done {
		return nil
	}
	s.reasoningStarted = true
	return a.send(Event{Kind: EventReasoningStart, OutputIndex: &index})
}

func (s *responseSlot) textKind(kind EventKind) error {
	want := "message"
	if kind == EventReasoning {
		want = "reasoning"
	}
	if s.kind != "" && s.kind != want && !((s.kind == "message" || s.kind == "reasoning") && (want == "message" || want == "reasoning")) {
		return fmt.Errorf("Responses 输出项内容类型不一致")
	}
	if s.kind == "" || want == "message" {
		s.kind = want
	}
	return nil
}

// Full public text is authoritative, even after a previous done event. Tool
// arguments deliberately use a separate strict validation path below.
// Some gateways (Gemini via OpenAI-compatible Responses) re-serialize the final
// arguments: same JSON value, different whitespace or key order. Only a real
// semantic difference may stop tool execution.
func decodeJSONPreserveNumbers(raw string) (any, bool) {
	dec := json.NewDecoder(strings.NewReader(raw))
	dec.UseNumber()
	var v any
	if err := dec.Decode(&v); err != nil {
		return nil, false
	}
	var extra any
	if err := dec.Decode(&extra); err != io.EOF {
		return nil, false
	}
	return v, true
}

func toolArgumentsAgree(streamed, full string, done bool) bool {
	if !done && strings.HasPrefix(full, streamed) || done && full == streamed {
		return true
	}
	if streamed == "" {
		return !done
	}
	a, okA := decodeJSONPreserveNumbers(streamed)
	b, okB := decodeJSONPreserveNumbers(full)
	if !okA || !okB {
		return false
	}
	x, errX := json.Marshal(a)
	y, errY := json.Marshal(b)
	return errX == nil && errY == nil && bytes.Equal(x, y)
}

func (a *ResponseDecoder) settleText(p *responseTextBuffer, full string) error {
	old := p.text.String()
	if p.done && full != old || !strings.HasPrefix(full, old) {
		first := 0
		for first < len(old) && first < len(full) && old[first] == full[first] {
			first++
		}
		kind := "output_text"
		if p.kind == EventReasoning {
			kind = "reasoning_" + p.reasoningKind
		}
		// No text, arguments, credentials or provider payload in this diagnostic.
		if err := a.send(Event{Kind: EventWarn, Err: fmt.Errorf("Responses 文本纠正：type=%s old_bytes=%d full_bytes=%d first_diff_byte=%d", kind, len(old), len(full), first)}); err != nil {
			return err
		}
	}
	if err := a.accountTextDelta(len(full) - p.text.Len()); err != nil {
		return err
	}
	if p.sent > 0 && (p.correction || len(full) < p.sent || len(old) < p.sent || full[:p.sent] != old[:p.sent]) {
		p.correction = true
	}
	p.text.Reset()
	p.text.WriteString(full)
	p.done = true
	return nil
}
func (a *ResponseDecoder) Item(index int, raw json.RawMessage, done bool) error {
	var item responseItem
	if err := json.Unmarshal(raw, &item); err != nil {
		return err
	}
	s, err := a.slot(index, item.ID)
	if err != nil {
		return err
	}
	if s.kind != "" && s.kind != item.Type && !((s.kind == "message" || s.kind == "reasoning") && (item.Type == "message" || item.Type == "reasoning")) {
		return fmt.Errorf("Responses 输出项类型发生变化")
	}
	s.kind = item.Type
	if item.Type == "reasoning" && !done {
		if err := a.reasoningActivity(s, index); err != nil {
			return err
		}
	}
	if done {
		existing := make([]int, 0, len(s.parts))
		for partIndex := range s.parts {
			existing = append(existing, partIndex)
		}
		sort.Ints(existing)
		for _, partIndex := range existing {
			if partIndex < 2048 && partIndex >= len(item.Content) || partIndex >= 2048 && partIndex-2048 >= len(item.Summary) {
				if err := a.settleText(s.parts[partIndex], ""); err != nil {
					return err
				}
			}
		}
	}
	type indexedPart struct {
		index int
		part  responsePart
	}
	orderedParts := make([]indexedPart, 0, len(item.Content)+len(item.Summary))
	for i, part := range item.Content {
		orderedParts = append(orderedParts, indexedPart{index: i, part: part})
	}
	for i, part := range item.Summary {
		orderedParts = append(orderedParts, indexedPart{index: 2048 + i, part: part})
	}
	for _, entry := range orderedParts {
		i, part := entry.index, entry.part
		if part.Type != "output_text" && part.Type != "reasoning_text" && part.Type != "summary_text" {
			continue
		}
		kind := EventDelta
		if part.Type == "reasoning_text" || part.Type == "summary_text" {
			kind = EventReasoning
		}
		if err := s.textKind(kind); err != nil {
			return err
		}
		p := s.parts[i]
		if p == nil {
			p = &responseTextBuffer{kind: kind, outputIndex: &index, contentIndex: i}
			s.parts[i] = p
		}
		if part.Type == "summary_text" {
			p.reasoningKind = "summary"
		} else if kind == EventReasoning {
			p.reasoningKind = "text"
		}
		if p.kind != kind {
			if err := a.settleText(p, ""); err != nil {
				return err
			}
			if err := a.emitText(p); err != nil {
				return err
			}
			p = &responseTextBuffer{kind: kind, outputIndex: p.outputIndex, contentIndex: p.contentIndex, reasoningKind: p.reasoningKind}
			s.parts[p.contentIndex] = p
		}
		if done {
			if err := a.settleText(p, part.Text); err != nil {
				return err
			}
		} else if p.text.Len() == 0 {
			if err := a.accountTextDelta(len(part.Text)); err != nil {
				return err
			}
			p.text.WriteString(part.Text)
		}
		if kind == EventDelta {
			if err := a.bodyActivity(index, part.Text); err != nil {
				return err
			}
		}
	}
	if item.Type == "custom_tool_call" {
		if item.Name != "apply_patch" || s.callID != "" && s.callID != item.CallID || len(item.Input) > 256<<10 {
			return fmt.Errorf("原生补丁身份或大小无效")
		}
		s.name, s.callID = item.Name, item.CallID
		if done {
			cur := s.argsString()
			if !strings.HasPrefix(item.Input, cur) || s.argsDone && cur != item.Input {
				return fmt.Errorf("原生补丁与已接收分片不一致")
			}
			s.setArgs(item.Input)
			s.argsDone = true
		} else if s.arguments.Len() == 0 {
			s.setArgs(item.Input)
		}
		if err := a.send(Event{Kind: EventToolPreparing, OutputIndex: &index}); err != nil {
			return err
		}
	}
	if item.Type == "function_call" {
		if s.callID != "" && item.CallID != s.callID || s.name != "" && item.Name != s.name || len(item.Arguments) > 256<<10 {
			return fmt.Errorf("工具调用身份或参数大小无效")
		}
		s.callID, s.name = item.CallID, item.Name
		if done {
			if !toolArgumentsAgree(s.argsString(), item.Arguments, s.argsDone) {
				return fmt.Errorf("工具完整参数与分片不一致，已停止执行工具")
			}
			s.setArgs(item.Arguments)
			s.argsDone = true
		} else if s.arguments.Len() == 0 {
			s.setArgs(item.Arguments)
		}
		if err := a.send(Event{Kind: EventToolPreparing, OutputIndex: &index}); err != nil {
			return err
		}
	}
	if done {
		s.done = true
	}
	if err := a.drain(); err != nil {
		return err
	}
	if done && s.reasoningStarted && !s.reasoningEnded {
		s.reasoningEnded = true
		// Public parts already emit their own end; an opaque item has no
		// text buffer, but its real completion must still end activity.
		for _, p := range s.parts {
			if p.kind == EventReasoning && p.endSent {
				return nil
			}
		}
		return a.send(Event{Kind: EventReasoningDone, OutputIndex: &index})
	}
	return nil
}
func (a *ResponseDecoder) Feed(payload, eventType string) (bool, error) {
	var e responseSSE
	if err := json.Unmarshal([]byte(payload), &e); err != nil {
		return false, fmt.Errorf("Responses SSE 无效，已停止：%w", err)
	}
	if e.Type == "" {
		e.Type = eventType
	}
	if eventType != "" && eventType != e.Type {
		return false, fmt.Errorf("SSE 事件名不一致")
	}
	if e.Sequence != nil {
		seq := *e.Sequence
		hash := sha256.Sum256([]byte(payload))
		isDelta := e.Type == "response.output_text.delta" ||
			e.Type == "response.reasoning_text.delta" ||
			e.Type == "response.reasoning_summary_text.delta" ||
			e.Type == "response.function_call_arguments.delta" ||
			e.Type == "response.custom_tool_call_input.delta"
		if seq == 0 && a.dialect.AllowZeroOrRepeatedSeq {
			// Many OpenAI-compatible Responses gateways (e.g. Qwen/vLLM/New-API) emit
			// sequence_number=0 as a placeholder on every frame, while standard Responses
			// streams begin monotonically at sequence_number=0 (response.created) then 1, 2, ...
			// Only enter placeholder-zero non-monotonic mode once seq=0 repeats or arrives
			// after a prior sequence number.
			_, seenZero := a.seen[0]
			if seenZero || a.haveSeq {
				a.nonMonotonicOK = true
			}
			if !isDelta {
				if old, ok := a.seen[0]; ok && old == hash {
					return false, nil
				}
				a.seen[0] = hash
			} else if !a.nonMonotonicOK {
				a.seen[0] = hash
			}
			a.haveSeq = true
		} else {
			if old, ok := a.seen[seq]; ok {
				if old == hash {
					// A zero-valued first event does not make numbered replays new deltas.
					return false, nil
				} else if !a.dialect.AllowZeroOrRepeatedSeq || (!a.nonMonotonicOK && !isDelta && e.Type != "response.output_item.done" && e.Type != "response.completed") {
					return false, fmt.Errorf("重复序号内容冲突")
				}
			}
			if a.haveSeq && seq < a.lastSeq && !(a.nonMonotonicOK && a.dialect.AllowZeroOrRepeatedSeq) {
				return false, fmt.Errorf("SSE 序号逆序")
			}
			if seq > a.lastSeq {
				a.lastSeq = seq
			}
			a.haveSeq = true
			if _, exists := a.seen[seq]; !exists {
				if len(a.seen) >= maxResponseSeenSequences {
					return false, fmt.Errorf("SSE 事件序号数量超出上限")
				}
			}
			a.seen[seq] = hash
		}
	}
	if e.Response != nil && e.Response.ID != "" {
		if a.id != "" && a.id != e.Response.ID {
			// Compatible Responses relays (Sub2 / New-API / CPA / Qwen4 / Gemini gateways) commonly emit
			// a synthetic response.id on response.created / response.in_progress and then a real
			// upstream response.id on response.completed (or regenerate per-frame IDs).
			if !a.dialect.AllowRewrittenRespID {
				return false, &ProtocolDialectError{Protocol: ProtocolResponses, Code: "response_id_changed", Message: "Responses 响应身份不一致"}
			}
			if a.send != nil {
				if err := a.send(Event{Kind: EventWarn, Err: fmt.Errorf("Responses 网关响应 ID 变更：%s -> %s", a.id, e.Response.ID)}); err != nil {
					return false, err
				}
			}
		}
		a.id = e.Response.ID
	}
	switch e.Type {
	case "response.output_item.added", "response.output_item.done":
		return false, a.Item(e.OutputIndex, e.Item, e.Type == "response.output_item.done")
	case "response.output_text.delta", "response.reasoning_text.delta", "response.output_text.done", "response.reasoning_text.done", "response.content_part.added", "response.content_part.done", "response.reasoning_summary_text.delta", "response.reasoning_summary_text.done", "response.reasoning_summary_part.added", "response.reasoning_summary_part.done":
		if e.Part != nil && e.Part.Type == "refusal" {
			// Refusal content is never public output text; terminal MessageWithFeatures rejects it cleanly.
			return false, nil
		}
		summary := strings.Contains(e.Type, "reasoning_summary") || e.Part != nil && e.Part.Type == "summary_text"
		if summary {
			if e.SummaryIndex < 0 || e.SummaryIndex > 1024 {
				return false, fmt.Errorf("思考摘要索引异常")
			}
		}
		if e.ContentIndex < 0 || e.ContentIndex > 1024 {
			return false, fmt.Errorf("内容索引异常")
		}
		s, err := a.slot(e.OutputIndex, e.ItemID)
		if err != nil {
			return false, err
		}
		kind := EventDelta
		if summary || strings.Contains(e.Type, "reasoning_text") || e.Part != nil && e.Part.Type == "reasoning_text" {
			kind = EventReasoning
		}
		if err := s.textKind(kind); err != nil {
			return false, err
		}
		if kind == EventReasoning && !strings.HasSuffix(e.Type, ".done") {
			if e.Delta != "" || e.Part != nil && e.Part.Text != "" {
				// The following text event already carries actual activity.
				s.reasoningStarted = true
			} else if err := a.reasoningActivity(s, e.OutputIndex); err != nil {
				return false, err
			}
		}
		index := e.ContentIndex
		if summary {
			// Summary parts live in the 2048+ namespace so content_part.* and output_item.done coalesce into one buffer.
			if strings.Contains(e.Type, "reasoning_summary") {
				index = 2048 + e.SummaryIndex
			} else {
				index = 2048 + e.ContentIndex
			}
		}
		p := s.parts[index]
		if p == nil {
			p = &responseTextBuffer{kind: kind, outputIndex: &e.OutputIndex, contentIndex: index}
			s.parts[index] = p
		}
		if summary {
			p.reasoningKind = "summary"
		} else if kind == EventReasoning {
			p.reasoningKind = "text"
		}
		if p.kind != kind {
			if err := a.settleText(p, ""); err != nil {
				return false, err
			}
			if err := a.emitText(p); err != nil {
				return false, err
			}
			p = &responseTextBuffer{kind: kind, outputIndex: p.outputIndex, contentIndex: p.contentIndex, reasoningKind: p.reasoningKind}
			s.parts[p.contentIndex] = p
		}
		if strings.HasSuffix(e.Type, ".delta") {
			if p.done {
				// The complete public text already won. Ignore a late display delta;
				// late function arguments remain a fatal validation error below.
				return false, a.send(Event{Kind: EventWarn, Err: fmt.Errorf("Responses 完成后忽略文本增量：type=%s delta_bytes=%d", e.Type, len(e.Delta))})
			}
			if err := a.accountTextDelta(len(e.Delta)); err != nil {
				return false, err
			}
			p.text.WriteString(e.Delta)
		} else if strings.HasSuffix(e.Type, ".done") {
			text := e.Text
			if e.Part != nil {
				text = e.Part.Text
			}
			if err = a.settleText(p, text); err != nil {
				return false, err
			}
		} else if e.Part != nil && p.text.Len() == 0 {
			if err := a.accountTextDelta(len(e.Part.Text)); err != nil {
				return false, err
			}
			p.text.WriteString(e.Part.Text)
		}
		if kind == EventDelta {
			if err := a.bodyActivity(e.OutputIndex, p.text.String()); err != nil {
				return false, err
			}
		}
		return false, a.drain()
	case "response.custom_tool_call_input.delta", "response.custom_tool_call_input.done":
		s, err := a.slot(e.OutputIndex, e.ItemID)
		if err != nil {
			return false, err
		}
		if s.kind != "" && s.kind != "custom_tool_call" || s.done || s.argsDone {
			return false, fmt.Errorf("原生补丁分片次序无效")
		}
		s.kind = "custom_tool_call"
		if strings.HasSuffix(e.Type, ".delta") {
			s.arguments.WriteString(e.Delta)
		} else {
			if e.Input != "" {
				if !strings.HasPrefix(e.Input, s.argsString()) {
					return false, fmt.Errorf("原生补丁分片冲突")
				}
				s.setArgs(e.Input)
			}
			s.argsDone = true
		}
		if s.arguments.Len() > 256<<10 {
			return false, fmt.Errorf("原生补丁超过 256 KiB")
		}
		return false, a.send(Event{Kind: EventToolPreparing, OutputIndex: &e.OutputIndex})
	case "response.function_call_arguments.delta", "response.function_call_arguments.done":
		s, err := a.slot(e.OutputIndex, e.ItemID)
		if err != nil {
			return false, err
		}
		if s.kind != "" && s.kind != "function_call" {
			return false, fmt.Errorf("Responses 工具内容类型不一致")
		}
		s.kind = "function_call"
		if strings.HasSuffix(e.Type, ".delta") {
			if s.argsDone {
				return false, fmt.Errorf("完成后的工具参数又收到增量")
			}
			s.arguments.WriteString(e.Delta)
			if s.arguments.Len() > 256<<10 {
				return false, fmt.Errorf("工具参数超过 256 KiB")
			}
		} else {
			// An empty done frame can end the deltas without repeating their
			// payload. The final output item must still match the kept bytes.
			if len(e.Arguments) > 256<<10 {
				return false, fmt.Errorf("工具参数超过 256 KiB")
			}
			if e.Arguments != "" {
				if !toolArgumentsAgree(s.argsString(), e.Arguments, s.argsDone) {
					return false, fmt.Errorf("工具参数不一致，已停止执行工具")
				}
				s.setArgs(e.Arguments)
			}
			s.argsDone = true
		}
		return false, a.send(Event{Kind: EventToolPreparing, OutputIndex: &e.OutputIndex})
	case "response.completed", "response.incomplete", "response.failed":
		if e.Response == nil {
			return false, fmt.Errorf("缺少最终 Responses 对象")
		}
		env := *e.Response
		expected := strings.TrimPrefix(e.Type, "response.")
		if env.Status != expected {
			return false, fmt.Errorf("Responses 终止状态不一致")
		}
		reject := func(err error) (bool, error) {
			// Output/tool validation and usage accounting are independent.
			// Keep the failure, but do not replace an actual receipt with an estimate.
			if env.Usage != nil {
				if usageErr := a.send(Event{Kind: EventUsage, Usage: env.UsageValue()}); usageErr != nil {
					return true, usageErr
				}
			}
			return true, err
		}
		if env.Status == "failed" {
			_, err := env.Message()
			return reject(err)
		}
		for i, raw := range env.Output {
			if err := a.Item(i, raw, true); err != nil {
				return reject(err)
			}
		}
		if len(a.slots) > len(env.Output) {
			return reject(fmt.Errorf("最终响应缺少已接收的输出项"))
		}
		for index := range a.slots {
			if index >= len(env.Output) {
				return reject(fmt.Errorf("最终响应缺少已接收的输出项"))
			}
		}
		m, err := env.MessageWithFeatures(a.features)
		if err != nil {
			return reject(err)
		}
		if err = a.drain(); err != nil {
			return reject(err)
		}
		for _, ev := range []Event{{Kind: EventUsage, Usage: env.UsageValue()}, {Kind: EventResponse, Message: &m}, {Kind: EventFinish, Finish: m.FinishReason}, {Kind: EventDone}} {
			if err = a.send(ev); err != nil {
				return true, err
			}
		}
		return true, nil
	case "error":
		var code, errType string
		if e.Code != nil {
			code = strings.TrimSpace(fmt.Sprint(e.Code))
		}
		msg := strings.TrimSpace(e.Message)
		if rawErr := strings.TrimSpace(string(e.Error)); rawErr != "" && rawErr != "null" {
			var nested struct {
				Code    any    `json:"code"`
				Type    string `json:"type"`
				Message string `json:"message"`
			}
			if json.Unmarshal(e.Error, &nested) == nil {
				if code == "" && nested.Code != nil {
					code = strings.TrimSpace(fmt.Sprint(nested.Code))
				}
				if errType == "" {
					errType = strings.TrimSpace(nested.Type)
				}
				if msg == "" {
					msg = strings.TrimSpace(nested.Message)
				}
			} else if msg == "" {
				_ = json.Unmarshal(e.Error, &msg)
			}
		}
		if msg == "" && code == "" && errType == "" {
			return true, fmt.Errorf("Responses 返回 error 事件（未提供错误详情）")
		}
		return true, streamProviderError(code, errType, msg)
	}
	return false, nil
}

const maxSSEEventBytes = 16 << 20
const maxSSELineBytes = maxSSEEventBytes + (64 << 10)

// readBoundedLine reads one newline-terminated line without allowing an
// unbounded single line to exhaust memory before per-event byte limits apply.
func readBoundedLine(r *bufio.Reader, limit int) (line string, tooLong bool, err error) {
	line, tooLong, _, err = readBoundedLineWithState(r, limit)
	if tooLong {
		return "", true, nil
	}
	return line, false, err
}

func readBoundedLineWithState(r *bufio.Reader, limit int) (line string, tooLong, endedLine bool, err error) {
	var buf []byte
	for {
		frag, sliceErr := r.ReadSlice('\n')
		if len(buf)+len(frag) > limit {
			// Callers immediately abort and close the stream on tooLong; stop at once
			// instead of draining an unbounded adversarial stream until HTTP timeout.
			// endedLine tells skipping callers whether '\n' was already consumed.
			return "", true, sliceErr != bufio.ErrBufferFull, sliceErr
		}
		if len(buf) == 0 && sliceErr != bufio.ErrBufferFull {
			return string(frag), false, true, sliceErr
		}
		buf = append(buf, frag...)
		if sliceErr != bufio.ErrBufferFull {
			return string(buf), false, true, sliceErr
		}
	}
}

// AI-NODE: core.codec | 响应解码 | func ReadResponseStream | eyra.chat
func ReadResponseStream(reader io.Reader, send func(Event) error) error {
	return ReadResponseStreamWithFeatures(reader, send, ResponseFeatures{})
}
func ReadResponseStreamWithFeatures(reader io.Reader, send func(Event) error, features ResponseFeatures) error {
	a := NewResponseDecoder(send)
	a.features = features
	r := bufio.NewReader(reader)
	var lines []string
	var rawNonSSE strings.Builder
	sawData := false
	eventType := ""
	bytesRead := 0
	dispatch := func() (bool, error) {
		if len(lines) == 0 {
			eventType = ""
			return false, nil
		}
		payload := strings.Join(lines, "\n")
		lines = nil
		bytesRead = 0
		t := eventType
		eventType = ""
		return a.Feed(payload, t)
	}
	for {
		line, tooLong, err := readBoundedLine(r, maxSSELineBytes)
		if tooLong {
			return fmt.Errorf("SSE 事件超过 16 MiB")
		}
		if err != nil && err != io.EOF {
			return fmt.Errorf("读取 Responses 中断：%w", err)
		}
		line = strings.TrimRight(line, "\r\n")
		if line == "" {
			done, dispatchErr := dispatch()
			if dispatchErr != nil {
				return dispatchErr
			}
			if done {
				return nil
			}
		} else if strings.HasPrefix(line, "event:") {
			eventType = strings.TrimSpace(strings.TrimPrefix(line, "event:"))
		} else if strings.HasPrefix(line, "data:") {
			sawData = true
			v := strings.TrimPrefix(line, "data:")
			v = strings.TrimPrefix(v, " ")
			bytesRead += len(v)
			if bytesRead > maxSSEEventBytes {
				return fmt.Errorf("SSE 事件超过 16 MiB")
			}
			lines = append(lines, v)
		} else if !sawData && !strings.HasPrefix(strings.TrimSpace(line), ":") && rawNonSSE.Len() < 8192 {
			rawNonSSE.WriteString(line)
			rawNonSSE.WriteByte('\n')
		}
		if err == io.EOF {
			done, dispatchErr := dispatch()
			if dispatchErr != nil {
				return dispatchErr
			}
			if done {
				return nil
			}
			if !sawData {
				if err := inspectNonSSEPayload(rawNonSSE.String()); err != nil {
					return err
				}
				if strings.TrimSpace(rawNonSSE.String()) == "" {
					return fmt.Errorf("Responses 返回了空事件流，未执行工具：%w", io.ErrUnexpectedEOF)
				}
			}
			return fmt.Errorf("Responses 连接在终止事件之前关闭，未执行工具：%w", io.ErrUnexpectedEOF)
		}
	}
}
