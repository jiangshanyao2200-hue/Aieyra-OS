// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/parameters/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: Sampling; stripSamplingOptions; ApplyGeneric; upperASCII
// Impact: python -B scripts/code-atlas.py show API/parameters/generic.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package parameters

import (
	"math"
	"strings"
)

func validReasoningEffort(value any) (string, bool) {
	s, ok := value.(string)
	if !ok {
		return "", false
	}
	trimmed := strings.TrimSpace(s)
	switch upperASCII(trimmed) {
	case "NONE", "MINIMAL", "LOW", "MEDIUM", "HIGH", "XHIGH", "MAX", "ULTRA":
		return trimmed, true
	default:
		return "", false
	}
}

func validReasoningBudget(value any) (float64, bool) {
	var n float64
	switch v := value.(type) {
	case float64:
		n = v
	case int:
		n = float64(v)
	case int64:
		n = float64(v)
	default:
		return 0, false
	}
	if math.IsNaN(n) || math.IsInf(n, 0) || math.Trunc(n) != n || n < 0 || n > 1000000 {
		return 0, false
	}
	return n, true
}

func validServiceTier(value any) (string, bool) {
	s, ok := value.(string)
	if !ok {
		return "", false
	}
	trimmed := strings.TrimSpace(s)
	switch strings.ToLower(trimmed) {
	case "auto", "default", "flex", "priority", "scale":
		return trimmed, true
	default:
		return "", false
	}
}

func validReasoningSummary(value any) (string, bool) {
	s, ok := value.(string)
	if !ok {
		return "", false
	}
	trimmed := strings.TrimSpace(s)
	switch strings.ToLower(trimmed) {
	case "auto", "concise", "detailed", "none":
		return trimmed, true
	default:
		return "", false
	}
}

func Sampling(key string) bool {
	switch key {
	case "temperature", "top_p", "top_k", "min_p", "frequency_penalty", "presence_penalty", "repetition_penalty", "seed", "stop", "stop_sequences", "logprobs", "top_logprobs":
		return true
	}
	return false
}

// Legacy selections remain readable, but the supplier owns sampling defaults.
func stripSamplingOptions(body map[string]any) {
	for key := range body {
		if Sampling(key) {
			delete(body, key)
		}
	}
	if g, ok := body["generationConfig"].(map[string]any); ok {
		for _, key := range []string{"temperature", "topP", "topK", "seed", "stopSequences", "presencePenalty", "frequencyPenalty"} {
			delete(g, key)
		}
	}
}

// 只有显式选择的通用模型参数才会发送；此映射与 Desktop 的请求预览共享验收样例。
func ApplyGeneric(s Profile, body map[string]any, stream bool) {
	defer stripSamplingOptions(body)
	if !s.Generic {
		return
	}
	if s.Protocol == ProtocolGoogle && s.ResponseFormat == "json_object" {
		g, _ := body["generationConfig"].(map[string]any)
		if g == nil {
			g = map[string]any{}
			body["generationConfig"] = g
		}
		g["responseMimeType"] = "application/json"
	}
	if ApplyCatalog(s, body, stream) {
		return
	}
	// 序列化可能在异步流中发生；请求选项必须与设置热更新隔离。
	o := CloneOptions(s.Options)
	// Do not mutate a caller-supplied body["reasoning"] map in place when the
	// active protocol (e.g. Google/Messages/non-OpenRouter Chat) does not use it.
	reasoning := map[string]any{}
	if existing, ok := body["reasoning"].(map[string]any); ok {
		for k, v := range existing {
			reasoning[k] = v
		}
	}
	effortStr, hasEffort := validReasoningEffort(o["reasoning_effort"])
	budgetVal, hasBudget := validReasoningBudget(o["reasoning_budget"])
	enabledVal, hasEnabled := o["reasoning_enabled"].(bool)
	if hasEffort {
		reasoning["effort"] = effortStr
	}
	if hasEnabled {
		reasoning["enabled"] = enabledVal
	}
	if hasBudget {
		reasoning["max_tokens"] = budgetVal
	}
	if s.Protocol == ProtocolGoogle {
		g, _ := body["generationConfig"].(map[string]any)
		if g == nil {
			g = map[string]any{}
		}
		if s.ResponseFormat == "json_object" {
			g["responseMimeType"] = "application/json"
		}
		thinking := map[string]any{"includeThoughts": true}
		if hasEffort {
			switch upperASCII(effortStr) {
			case "NONE":
				thinking["includeThoughts"] = false
				thinking["thinkingBudget"] = 0
			case "XHIGH", "MAX", "ULTRA":
				thinking["thinkingLevel"] = "HIGH"
			case "":
			default:
				thinking["thinkingLevel"] = upperASCII(effortStr)
			}
		}
		if hasEnabled && !enabledVal {
			delete(thinking, "thinkingLevel")
			thinking["includeThoughts"] = false
			thinking["thinkingBudget"] = 0
		} else if hasBudget {
			delete(thinking, "thinkingLevel")
			thinking["includeThoughts"] = true
			thinking["thinkingBudget"] = budgetVal
		}
		if hasEffort || hasBudget || hasEnabled || s.Reasoning {
			g["thinkingConfig"] = thinking
		}
		if len(g) > 0 {
			body["generationConfig"] = g
		}
		return
	}
	if s.Protocol == ProtocolMessages {
		if (hasEnabled && !enabledVal) || (hasEffort && upperASCII(effortStr) == "NONE") {
			delete(body, "output_config")
			body["thinking"] = map[string]any{"type": "disabled"}
			return
		}
		if hasBudget {
			body["thinking"] = map[string]any{"type": "enabled", "budget_tokens": budgetVal}
		} else if hasEffort || (hasEnabled && enabledVal) {
			body["thinking"] = map[string]any{"type": "adaptive"}
		}
		if hasEffort && effortStr != "" {
			body["output_config"] = map[string]any{"effort": effortStr}
		}
		return
	}
	if tier, ok := validServiceTier(o["service_tier"]); ok {
		body["service_tier"] = tier
	}
	if s.Protocol == ProtocolResponses {
		// 旧 OpenCode Responses 配置保留 auto 请求兼容；公开摘要仍取决于上游实际返回。
		// 新模型池保留用户的“供应商默认”选择，不覆盖显式配置。
		if s.Legacy && s.OpenCode && o["reasoning_summary"] == nil {
			reasoning["summary"] = "auto"
		}
		if summary, ok := validReasoningSummary(o["reasoning_summary"]); ok {
			reasoning["summary"] = summary
		}
		if len(reasoning) > 0 {
			body["reasoning"] = reasoning
		}
		return
	}
	if s.NativeProvider == "deepseek" && !s.OpenRouter && hasEffort {
		mode := "enabled"
		if upperASCII(effortStr) == "NONE" {
			mode = "disabled"
		} else {
			body["reasoning_effort"] = effortStr
		}
		body["thinking"] = map[string]any{"type": mode}
		return
	}
	if s.OpenRouter && len(reasoning) > 0 {
		body["reasoning"] = reasoning
	} else if hasEffort {
		body["reasoning_effort"] = effortStr
	}
	if value, ok := o["reasoning_enabled"].(bool); ok && s.OpenCode {
		mode := "disabled"
		if value {
			mode = "enabled"
		}
		body["thinking"] = map[string]any{"type": mode}
	}
}
func upperASCII(value string) string {
	b := []byte(value)
	for i, c := range b {
		if c >= 'a' && c <= 'z' {
			b[i] = c - 32
		}
	}
	return string(b)
}
