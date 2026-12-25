// AI-CHAIN: topbar.usage -> core.rpc | Rebuild foreign tool history as inert, sourced facts at a completed boundary. | topbar, handover | topbar.usage.switch, handover.pending, handover.stop
package CORE

import (
	"encoding/json"
	"slices"
	"strings"
)

// A projection keeps the same number and order of archive entries. Compaction
// can still commit an exact original prefix. No tool ID, raw arguments, signed
// continuation, provider URL, opaque reasoning or stale response ID crosses it.
func switchHistory(history []Message, target string) ([]Message, bool) {
	boundary := -1
	for i := len(history) - 1; i >= 0; i-- {
		row := history[i]
		if row.Role == RoleAssistant && row.Provider != "" && row.Provider != target {
			boundary = i
			break
		}
	}
	if boundary < 0 || target == "" {
		return history, false
	}
	for boundary+1 < len(history) && history[boundary+1].Role == RoleTool {
		boundary++
	}
	out := slices.Clone(history)
	origin := ""
	for i, row := range history[:boundary+1] {
		if row.Role == RoleAssistant {
			origin = portableHash(row.Provider)[:10]
			clean := Message{Role: RoleAssistant, Content: row.Content, Images: row.Images}
			if len(row.ToolCalls) > 0 || len(row.IncompleteTools) > 0 {
				var names []string
				for _, call := range row.ToolCalls {
					names = append(names, call.Function.Name+switchRefs(call.Function.Arguments))
				}
				clean.Content += strings.TrimSpace(" 〔交接 " + origin + "〕工具记录 " + strings.Join(names, "，") + "。仅以已保存回执为准，未闭合或未知请求先查询，不自动重做。")
			}
			if clean.Content == "" && len(clean.Images) == 0 {
				clean.Content = "〔已结束上一服务的响应〕"
			}
			out[i] = clean
		} else if row.Role == RoleTool {
			// Do not elevate an external tool result to a system instruction.
			text := switchRefs(row.Content)
			if text == "" {
				text = "原始结果留在本地，未提取到可交接的字段"
			}
			out[i] = Message{Role: RoleAssistant, Name: handoverReceiptName, Content: "〔历史工具回执 " + origin + " / " + row.Name + "，仅供核对〕" + text}
		} else if row.ContextObservation {
			out[i] = Message{Role: RoleUser, ContextObservation: true, Content: "〔上一阶段运行环境已更新，能力以当前声明为准〕"}
		}
	}
	return out, true
}

// Only compact, typed business facts can survive a narrow context fallback.
func switchRefs(text string) string {
	if len(text) > 2<<20 {
		return ""
	}
	var input any
	if json.Unmarshal([]byte(text), &input) != nil {
		return ""
	}
	var facts []map[string]any
	var walk func(any, int)
	walk = func(obj any, n int) {
		if n > 6 || len(facts) >= 18 {
			return
		}
		switch v := obj.(type) {
		case map[string]any:
			item := map[string]any{}
			for _, key := range []string{"request_id", "project_id", "artifact_id", "placement_id", "version_id", "coord", "coord_ref", "readFromCoord", "source_version_id", "actor_id", "session_id", "task_id", "delivery_id", "from", "to", "model_id", "model", "id", "state", "status", "ok", "submitted", "completed", "sha256", "kind", "exit_code", "read_only", "code", "target_artifact_id", "toolsMode"} {
				switch val := v[key].(type) {
				case string:
					if handoverText(val) != "" {
						item[key] = val
					}
				case float64, bool:
					item[key] = val
				}
			}
			if len(item) > 0 {
				facts = append(facts, item)
			}
			for _, key := range []string{"arguments", "data", "value", "output", "canvas", "job", "selected", "reference", "rows", "result", "error", "orders"} {
				if child, ok := v[key]; ok {
					walk(child, n+1)
				}
			}
		case []any:
			for _, child := range v {
				walk(child, n+1)
				if len(facts) >= 18 {
					return
				}
			}
		}
	}
	walk(input, 0)
	if len(facts) == 0 {
		return ""
	}
	return string(rawJSON(facts))
}

type modelBoundary struct {
	Generation int    `json:"generation"`
	Label      string `json:"label"`
}

func (r AgentRecord) switchLabel(g int) string {
	for i := len(r.ModelChanges) - 1; i >= 0; i-- {
		if r.ModelChanges[i].Generation == g {
			return r.ModelChanges[i].Label
		}
		if r.ModelChanges[i].Generation < g {
			break
		}
	}
	return ""
}

// Only a validated model response can change the visible speaker's provider.
// A failed request, background summary or model menu preview cannot do so.
func (m *AgentManager) noteModel(job *agentJob, g int, s *Settings) {
	issuer := portableHash(s.ProviderIdentity())
	label := clipRunes(m.redact(s.ModelName()), 80)
	m.mu.Lock()
	defer m.mu.Unlock()
	r := &job.record
	if r.Generation != g || r.LastIssuer == issuer {
		return
	}
	if r.LastIssuer != "" {
		r.ModelChanges = append(slices.Clone(r.ModelChanges), modelBoundary{g, label})
	}
	r.LastIssuer = issuer
}
