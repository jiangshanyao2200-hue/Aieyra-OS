// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Agent/context/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: rawJSON; Budget; InputLimit; WorkingLimit; Threshold; CompactionReady; CompactionRetryAfter; AccommodateRequiredInput; EstimateMessages; TokenMeter; Estimate; ObserveRequest; Observe
// Impact: python -B scripts/code-atlas.py show Agent/context/budget.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Package context provides model-independent context budgets and observation.
// It never reads configuration, provider credentials, archives or user files.
package context

import (
	"encoding/json"
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"math"
	"reflect"
)

func rawJSON(v any) json.RawMessage { b, _ := json.Marshal(v); return b }

type Budget struct {
	Window, Output, Percent, KeepTurns int
	Working                            int
	MaxInput                           int
}

func (b Budget) InputLimit() int {
	limit := b.Window - b.Output - 2048
	if b.MaxInput > 0 {
		limit = min(limit, b.MaxInput-2048)
	}
	return max(0, limit)
}
func (b Budget) WorkingLimit() int {
	if b.Working > 0 {
		return min(b.Working, b.InputLimit())
	}
	return b.InputLimit()
}
func (b Budget) Threshold() int {
	if b.Percent <= 0 {
		return 0
	}
	if b.Working > 0 {
		return b.WorkingLimit() * b.Percent / 100
	}
	return min(b.InputLimit(), b.Window*b.Percent/100)
}

// A checkpoint is useful only after enough new history has accumulated.
// Keep a bounded cooldown, but allow useful compression near the hard limit.
func (b Budget) CompactionReady(source, required, retryAfter, estimate int) bool {
	return source-required > 2048 && (source > retryAfter || estimate >= b.InputLimit()-2048)
}

func (b Budget) CompactionRetryAfter(source int) int {
	return source + max(4096, min(8192, b.WorkingLimit()/4))
}

// 工作预算是自动压缩目标；不可再压缩的指令/检查点仍应有完成下一步的空间。
// 只调整当前任务的预算，不修改用户配置，始终保留模型输出与协议余量。
func (b Budget) AccommodateRequiredInput(required int) Budget {
	trigger := b.WorkingLimit()
	if b.Percent > 0 && b.Percent < 100 {
		trigger = b.Threshold()
	}
	if b.Working > 0 && required >= trigger && required <= b.InputLimit() {
		reserve := required + 4096
		if b.Percent > 0 && b.Percent < 100 {
			reserve = (reserve*100 + b.Percent - 1) / b.Percent
		}
		b.Working = min(b.InputLimit(), reserve)
	}
	return b
}

func scrubOpaqueWireValue(v any) any {
	switch x := v.(type) {
	case map[string]any:
		out := make(map[string]any, len(x))
		typ, _ := x["type"].(string)
		redactedBlock := typ == "redacted_thinking" || typ == "reasoning.encrypted"
		for k, val := range x {
			switch k {
			case "encrypted_content", "signature", "thoughtSignature", "thought_signature", "inlineData":
				continue
			case "data":
				if redactedBlock {
					continue
				}
			}
			out[k] = scrubOpaqueWireValue(val)
		}
		return out
	case []any:
		out := make([]any, len(x))
		for i, item := range x {
			out[i] = scrubOpaqueWireValue(item)
		}
		return out
	default:
		return v
	}
}

func scrubOpaqueWireJSON(raw json.RawMessage) json.RawMessage {
	if len(raw) == 0 {
		return raw
	}
	var v any
	if json.Unmarshal(raw, &v) != nil {
		return raw
	}
	return rawJSON(scrubOpaqueWireValue(v))
}

// 本地预算采取保守估算；实际 usage 只允许提高校准系数，避免低估陌生文本。
func EstimateMessages(messages []protocol.Message) int {
	n := 3
	for _, m := range messages {
		n += len(m.Images) * 1200 // 图像 token 单独估算，不把 base64 当作文字。
		m.ReasoningDetails = nil
		m.ExtraContent = nil
		if len(m.ResponseItems) > 0 || len(m.NativeContent) > 0 {
			// 加密推理与续接签名是服务端凭证，不是 base64 字符对应的输入 token。
			if len(m.ResponseItems) > 0 {
				items := make([]json.RawMessage, 0, len(m.ResponseItems))
				for _, raw := range m.ResponseItems {
					items = append(items, scrubOpaqueWireJSON(raw))
				}
				m.ResponseItems = items
			}
			if len(m.NativeContent) > 0 {
				m.NativeContent = scrubOpaqueWireJSON(m.NativeContent)
			}
			m.Content = ""
			m.ReasoningContent = ""
			m.ToolCalls = nil
		} else if len(m.ToolCalls) > 0 {
			calls := make([]protocol.ToolCall, len(m.ToolCalls))
			copy(calls, m.ToolCalls)
			for i := range calls {
				calls[i].ExtraContent = nil
			}
			m.ToolCalls = calls
		}
		if len(m.IncompleteTools) > 0 {
			incomplete := make([]protocol.ToolCall, len(m.IncompleteTools))
			copy(incomplete, m.IncompleteTools)
			for i := range incomplete {
				incomplete[i].ExtraContent = nil
			}
			m.IncompleteTools = incomplete
		}
		data, _ := json.Marshal(m)
		ascii, other := 0, 0
		for _, r := range string(data) {
			if r < 128 {
				ascii++
			} else {
				other++
			}
		}
		n += 8 + (ascii+2)/3 + other
	}
	return n
}

type TokenMeter struct {
	Scale        float64
	Offset       float64
	Prefix       []protocol.Message
	PromptTokens int
}

func (m TokenMeter) Estimate(messages []protocol.Message) int {
	scale := m.Scale
	if math.IsNaN(scale) || math.IsInf(scale, 0) || scale < 1 {
		scale = 1
	}
	offset := m.Offset
	if math.IsNaN(offset) || math.IsInf(offset, 0) || offset < 0 {
		offset = 0
	}
	// 缓存前缀已获得服务端精确计数时，按已校准比例估算新增内容，避免长中文会话被提前压缩或大回执漏估。
	if m.PromptTokens > 0 && len(messages) >= len(m.Prefix) && reflect.DeepEqual(messages[:len(m.Prefix)], m.Prefix) {
		delta := EstimateMessages(messages[len(m.Prefix):])
		return int(math.Ceil(float64(m.PromptTokens)*1.03+float64(delta)*scale)) - 3
	}
	return int(math.Ceil(float64(EstimateMessages(messages))*scale + offset))
}

func (m *TokenMeter) ObserveRequest(messages []protocol.Message, actual int) {
	if actual <= 0 {
		return
	}
	m.Observe(EstimateMessages(messages), actual)
	m.Prefix = protocol.CloneMessages(messages)
	m.PromptTokens = actual
}
func (m *TokenMeter) Observe(estimated, actual int) {
	if estimated > 0 && actual > 0 {
		if math.IsNaN(m.Scale) || math.IsInf(m.Scale, 0) || m.Scale < 0 {
			m.Scale = 0
		}
		if math.IsNaN(m.Offset) || math.IsInf(m.Offset, 0) || m.Offset < 0 {
			m.Offset = 0
		}
		// 中转可能添加固定前缀；不能把它的开销乘到每个新增工具结果上。
		ratio := float64(actual) / float64(estimated) * 1.1
		m.Scale = max(m.Scale, min(2, ratio))
		m.Offset = max(m.Offset, float64(actual)*1.03-float64(estimated)*max(1, m.Scale))
	}
}
