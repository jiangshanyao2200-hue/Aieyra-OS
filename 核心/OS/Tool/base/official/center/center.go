// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Tool/AGENTS.md | ring 0
// Chains: center, program
// Regions: ActionableError; Spec; NovaTools; VexTools; AllTools; IsCenterTool; IsNovaTool; IsVexTool; IsReadOnly; AllowedForProgram; SpecsForProgram; ValidateArguments
// Rules: Flat first-class Center Agent tool contracts shared by Core, Desktop host and tests. Deterministic key/list ordering for Prompt Caching.
// </AI-CHAIN>

package center

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"path"
	"slices"
	"strings"
	"unicode/utf8"
)

const maxCenterArgsBytes = 128 << 10

func hasControlByte(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] < 0x20 || s[i] == 0x7f {
			return true
		}
	}
	return false
}

func validateCenterJSONObject(raw []byte) error {
	if len(raw) > maxCenterArgsBytes || !utf8.Valid(raw) {
		return fmt.Errorf("参数体超限或不是有效 UTF-8")
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	tok, err := dec.Token()
	if err != nil {
		return err
	}
	if tok != json.Delim('{') {
		return fmt.Errorf("入参必须是 JSON 对象")
	}
	var walk func(delim json.Delim, depth int) error
	walk = func(delim json.Delim, depth int) error {
		if depth > 32 {
			return fmt.Errorf("参数嵌套层级过深")
		}
		if delim == '{' {
			seen := map[string]bool{}
			for dec.More() {
				kTok, err := dec.Token()
				if err != nil {
					return err
				}
				key, ok := kTok.(string)
				if !ok {
					return fmt.Errorf("JSON 键必须为字符串")
				}
				if seen[key] {
					return fmt.Errorf("参数包含重复键：%s", key)
				}
				seen[key] = true
				vTok, err := dec.Token()
				if err != nil {
					return err
				}
				if d, ok := vTok.(json.Delim); ok {
					if err := walk(d, depth+1); err != nil {
						return err
					}
				}
			}
			end, err := dec.Token()
			if err != nil || end != json.Delim('}') {
				return fmt.Errorf("JSON 对象未正常闭合")
			}
			return nil
		}
		for dec.More() {
			vTok, err := dec.Token()
			if err != nil {
				return err
			}
			if d, ok := vTok.(json.Delim); ok {
				if err := walk(d, depth+1); err != nil {
					return err
				}
			}
		}
		end, err := dec.Token()
		if err != nil || end != json.Delim(']') {
			return fmt.Errorf("JSON 数组未正常闭合")
		}
		return nil
	}
	if err := walk('{', 0); err != nil {
		return err
	}
	if _, err := dec.Token(); err != io.EOF {
		return fmt.Errorf("参数包含额外尾随数据")
	}
	return nil
}

func validateSchemaArgs(tool string, args map[string]any) *ActionableError {
	spec, ok := allSpecs[tool]
	if !ok {
		return nil
	}
	props, _ := spec.Parameters["properties"].(map[string]any)
	for k, v := range args {
		rawProp, allowed := props[k]
		if !allowed {
			return &ActionableError{
				ToolOK:     false,
				Code:       "UNKNOWN_PARAMETER",
				Message:    fmt.Sprintf("%s 不支持未声明参数 %q", tool, k),
				NextAction: "请仅传入工具 Schema 声明的参数字段",
			}
		}
		prop, _ := rawProp.(map[string]any)
		typ, _ := prop["type"].(string)
		switch typ {
		case "string":
			s, ok := v.(string)
			if !ok {
				return &ActionableError{ToolOK: false, Code: "INVALID_TYPE", Message: fmt.Sprintf("%s 参数 %s 必须为字符串", tool, k), NextAction: "请传入合法字符串参数"}
			}
			if strings.ContainsRune(s, '\x00') {
				code := "INVALID_PARAMETER"
				if k == "path" || k == "current_run" || k == "baseline_run" {
					code = "PATH_TRAVERSAL_BLOCKED"
				}
				return &ActionableError{ToolOK: false, Code: code, Message: fmt.Sprintf("%s 参数 %s 包含非法 NUL 字节", tool, k), NextAction: "请移除控制字符后重试"}
			}
			maxLen := 2048
			switch k {
			case "content":
				maxLen = 65536
			case "detail", "goal":
				maxLen = 8192
			case "brief":
				maxLen = 240
			case "patch_summary":
				maxLen = 512
			case "sandbox_id", "request_id", "to_seat", "base_revision", "scene", "fault":
				maxLen = 128
			}
			if len(s) > maxLen {
				return &ActionableError{ToolOK: false, Code: "PARAMETER_TOO_LONG", Message: fmt.Sprintf("%s 参数 %s 超过 %d 字节上限", tool, k, maxLen), NextAction: "请精简参数长度后重试"}
			}
			if enumVals, ok := prop["enum"].([]string); ok && len(enumVals) > 0 {
				if err := enumCheck(k, strings.TrimSpace(s), enumVals, tool); err != nil {
					return err
				}
			}
		case "integer":
			f, ok := v.(float64)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || math.Trunc(f) != f {
				return &ActionableError{ToolOK: false, Code: "INVALID_TYPE", Message: fmt.Sprintf("%s 参数 %s 必须为整数", tool, k), NextAction: "请传入范围内的整数值"}
			}
			minVal, hasMin := prop["minimum"].(int)
			maxVal, hasMax := prop["maximum"].(int)
			if (hasMin && f < float64(minVal)) || (hasMax && f > float64(maxVal)) {
				return &ActionableError{ToolOK: false, Code: "OUT_OF_RANGE", Message: fmt.Sprintf("%s 参数 %s 超出允许范围 [%d, %d]", tool, k, minVal, maxVal), NextAction: "请将数值调整到允许区间内后重试"}
			}
		case "boolean":
			if _, ok := v.(bool); !ok {
				return &ActionableError{ToolOK: false, Code: "INVALID_TYPE", Message: fmt.Sprintf("%s 参数 %s 必须为布尔值", tool, k), NextAction: "请传入 true 或 false"}
			}
		case "array":
			list, ok := v.([]any)
			if !ok {
				return &ActionableError{ToolOK: false, Code: "INVALID_TYPE", Message: fmt.Sprintf("%s 参数 %s 必须为字符串数组", tool, k), NextAction: "请传入合法数组"}
			}
			maxItems, _ := prop["maxItems"].(int)
			if maxItems <= 0 {
				maxItems = 32
			}
			if len(list) > maxItems {
				return &ActionableError{ToolOK: false, Code: "TOO_MANY_ITEMS", Message: fmt.Sprintf("%s 参数 %s 超过上限 %d 项", tool, k, maxItems), NextAction: "请精简数组项数后重试"}
			}
			for _, elem := range list {
				s, ok := elem.(string)
				if !ok || len(s) > 512 || hasControlByte(s) {
					code := "INVALID_PARAMETER"
					if k == "targets" {
						code = "PATH_TRAVERSAL_BLOCKED"
					}
					return &ActionableError{ToolOK: false, Code: code, Message: fmt.Sprintf("%s 参数 %s 包含非法数组元素", tool, k), NextAction: "请确保每项为不含控制字符的有界字符串"}
				}
			}
		case "object":
			if _, ok := v.(map[string]any); !ok {
				return &ActionableError{ToolOK: false, Code: "INVALID_TYPE", Message: fmt.Sprintf("%s 参数 %s 必须为对象", tool, k), NextAction: "请传入合法 JSON 对象"}
			}
		}
	}
	return nil
}

// ActionableError is a self-correcting tool error payload following Anthropic
// tool contract guidelines so the model can recover in a single turn.
type ActionableError struct {
	ToolOK      bool     `json:"tool_ok"`
	Code        string   `json:"code"`
	Message     string   `json:"error"`
	NextAction  string   `json:"next_action,omitempty"`
	ValidValues []string `json:"valid_values,omitempty"`
}

func (e *ActionableError) Error() string {
	if e == nil {
		return ""
	}
	if e.NextAction != "" {
		return e.Message + "；建议：" + e.NextAction
	}
	return e.Message
}

// Spec describes a flat first-class Center tool along with MCP-compatible hints.
type Spec struct {
	Name        string
	Title       string
	Description string
	Parameters  map[string]any
	ReadOnly    bool
	Destructive bool
	Idempotent  bool
	OpenWorld   bool
}

// Sorted alphabetically for deterministic Prompt Caching across all providers.
var NovaTools = []string{
	"center_board_view",
	"center_delegate",
	"center_doctor",
	"center_knowledge",
	"center_link_report",
	"center_map_query",
	"center_observe_live",
	"center_plan_verify",
}

// Sorted alphabetically; Vex additionally receives "human" for approval gating.
var VexTools = []string{
	"center_diff_evidence",
	"center_run_verify",
	"knowledge_propose",
	"sandbox_interact",
	"sandbox_lifecycle",
	"wire_gateway_audit",
}

var AllTools = func() []string {
	all := make([]string, 0, len(NovaTools)+len(VexTools))
	all = append(all, NovaTools...)
	all = append(all, VexTools...)
	slices.Sort(all)
	return all
}()

func IsNovaTool(name string) bool   { return slices.Contains(NovaTools, name) }
func IsVexTool(name string) bool    { return slices.Contains(VexTools, name) }
func IsCenterTool(name string) bool { return IsNovaTool(name) || IsVexTool(name) }

// IsReadOnly reports tools that have zero side effects and can run in parallel.
func IsReadOnly(name string) bool {
	switch name {
	case "center_doctor", "center_observe_live", "center_map_query", "center_knowledge", "center_plan_verify", "center_diff_evidence":
		return true
	}
	return false
}

// AllowedForProgram enforces strict capability isolation:
// Nova ("center") receives only read-only/board/delegation tools;
// Vex ("center_lab") receives only isolated-sandbox verification tools;
// no other program, contact or Eyra session may invoke any Center tool.
func AllowedForProgram(program, tool string) bool {
	switch program {
	case "center":
		return IsNovaTool(tool)
	case "center_lab":
		return IsVexTool(tool)
	default:
		return false
	}
}

func strProp(desc string) map[string]any {
	return map[string]any{"type": "string", "description": desc}
}

func enumProp(desc string, values ...string) map[string]any {
	return map[string]any{"type": "string", "enum": values, "description": desc}
}

func intProp(desc string, minVal, maxVal int) map[string]any {
	return map[string]any{"type": "integer", "minimum": minVal, "maximum": maxVal, "description": desc}
}

func boolProp(desc string) map[string]any {
	return map[string]any{"type": "boolean", "description": desc}
}

func strArrayProp(desc string, maxItems int) map[string]any {
	return map[string]any{
		"type":        "array",
		"items":       map[string]any{"type": "string"},
		"maxItems":    maxItems,
		"description": desc,
	}
}

func objSchema(props map[string]any, required ...string) map[string]any {
	out := map[string]any{
		"type":                 "object",
		"properties":           props,
		"additionalProperties": false,
	}
	if len(required) > 0 {
		out["required"] = required
	}
	return out
}

func mapQueryActions() []string {
	return []string{"find", "module", "trace", "impact", "city", "context", "subsystems", "source_preview", "heal_plan"}
}

var allSpecs = map[string]Spec{
	"center_board_view": {
		Name:        "center_board_view",
		Title:       "中枢二维地图定位",
		Description: "Navigate the 2D map. Use node_ids from center_map_query except for reset. pulse only marks a location. Check delivered before reporting delivery. Recent manual navigation takes priority.",
		Parameters: objSchema(map[string]any{
			"action":     enumProp("Board view action to perform.", "focus", "trace", "highlight_alerts", "open_node", "pulse", "reset"),
			"auto_focus": boolProp("Whether to smoothly glide the camera unless user dragged within 3s (default true)."),
			"node_ids":   strArrayProp("Up to 6 registered AI-NODE IDs to focus or highlight.", 6),
			"severity":   enumProp("Visual severity tint for pulse arcs.", "info", "degraded", "advisory", "warning", "critical"),
		}, "action"),
		ReadOnly:    false,
		Destructive: false,
		Idempotent:  true,
		OpenWorld:   false,
	},
	"center_delegate": {
		Name:        "center_delegate",
		Title:       "委派沙箱验真官 Vex",
		Description: "Delegate heavy isolated-sandbox reproduction, dirty-config cloning, protocol wire auditing, or isolated replays to Vex (center_lab). One-way DAG (depth=1), idempotent via request_id, independently cancellable, and returns a compact <=3KB defect evidence bundle.",
		Parameters: objSchema(map[string]any{
			"action":                 enumProp("Delegation lifecycle action.", "send", "result", "cancel"),
			"budget_sec":             intProp("Maximum execution budget in seconds (30-600, default 180).", 30, 600),
			"clone_sanitized_config": boolProp("Clone sanitized live config skeleton (zero secrets) into sandbox for dirty-config reproduction."),
			"generation":             intProp("Target Vex generation returned by send (required for result/cancel).", 1, 1000000),
			"goal":                   strProp("Concrete verification goal, reproduction steps and expected evidence (required for send)."),
			"reason":                 strProp("Short reason for delegation or cancellation."),
			"request_id":             strProp("Stable idempotent request identifier (required for send/cancel)."),
			"target_nodes":           strArrayProp("Up to 8 AI-NODE IDs in scope for this verification.", 8),
			"timeout_ms":             intProp("Optional wait timeout in ms for action=result (0-60000).", 0, 60000),
		}, "action"),
		ReadOnly:    false,
		Destructive: false,
		Idempotent:  false,
		OpenWorld:   false,
	},
	"center_doctor": {
		Name:        "center_doctor",
		Title:       "中枢全维运行态体检",
		Description: "Read-only runtime health diagnosis scanning active unread system errors (Logs/reports/os), recent failure dumps, host os-dock.log, multi-window/IPC error ring buffer, config referential integrity, runtime file hygiene, build_gap, and mature 0-Check blind spots. Always start with view='summary' (<=3.5KB).",
		Parameters: objSchema(map[string]any{
			"recent_days": intProp("Lookback window in days for failure dumps and host logs (1-90, default 7).", 1, 90),
			"view":        enumProp("Detail slice to return; default 'summary' keeps output compact.", "summary", "alerts", "config", "blindspots", "hygiene"),
		}),
		ReadOnly:    true,
		Destructive: false,
		Idempotent:  true,
		OpenWorld:   false,
	},
	"center_knowledge": {
		Name:        "center_knowledge",
		Title:       "活态知识库与基建素材查询",
		Description: "Read-only lookup across Aieyra OS living consensus docs (M01-M09, UI aesthetic laws) and the reusable UI component registry (素材库/registry.json) to prevent rule violations or duplicate UI.",
		Parameters: objSchema(map[string]any{
			"action":   enumProp("Knowledge source to query.", "consensus", "library", "module_doc"),
			"category": strProp("Optional UI library category filter (tokens/controls/containers/identity/feedback/motion)."),
			"query":    strProp("Keyword, module ID (e.g. M08), or UI component ID."),
		}, "action"),
		ReadOnly:    true,
		Destructive: false,
		Idempotent:  true,
		OpenWorld:   false,
	},
	"center_link_report": {
		Name:        "center_link_report",
		Title:       "Link 工位态势与报障协同",
		Description: "Inspect Link Office active seats, claimed SCOPE paths, and build_queue state (action='sync'), or draft a structured defect relay with node/file evidence for user confirmation (action='draft_issue'). Sending an actual relay requires confirmed=true.",
		Parameters: objSchema(map[string]any{
			"action":         enumProp("Link coordination action.", "sync", "draft_issue", "relay"),
			"brief":          strProp("Public one-line summary (<=120 chars) for draft_issue/relay."),
			"confirmed":      boolProp("Must be true (after user confirmation) to actually dispatch action='relay'."),
			"detail":         strProp("Structured defect body with reproduction facts and evidence paths."),
			"evidence_nodes": strArrayProp("Up to 8 AI-NODE IDs linked to this defect.", 8),
			"request_id":     strProp("Stable idempotency key for action='relay'."),
			"to_seat":        strProp("Target Link seat name or actor ID (e.g. 'Aieyra OS开发')."),
		}, "action"),
		ReadOnly:    false,
		Destructive: false,
		Idempotent:  false,
		OpenWorld:   false,
	},
	"center_map_query": {
		Name:        "center_map_query",
		Title:       "工程拓扑、代码城与源码预览",
		Description: "Find features by short keyword or node ID. find returns ranked matches, total and truncated. Use module for details, impact for upstream, trace for downstream and city for files. Indexed source_preview reads up to 80 lines by relative path.",
		Parameters: objSchema(map[string]any{
			"action":  enumProp("Use heal_plan on demand to read issue proposals in result.handoff.proposals. It does not execute or submit them.", mapQueryActions()...),
			"limit":   intProp("Item limit for heal_plan only. Defaults to 3.", 1, 50),
			"line":    intProp("1-based anchor line number for action='source_preview'.", 1, 200000),
			"node_id": strProp("Registered AI-NODE ID for module/trace/impact."),
			"path":    strProp("Project-relative source file path for action='source_preview'."),
			"query":   strProp("Search term for action='find' or 'city'."),
			"targets": strArrayProp("Up to 32 project-relative paths or node IDs for action='context'.", 32),
			"view":    enumProp("For heal_plan only. Start with summary for live signals. Omit view for full diagnostics when needed.", "summary"),
		}, "action"),
		ReadOnly:    true,
		Destructive: false,
		Idempotent:  true,
		OpenWorld:   false,
	},
	"center_observe_live": {
		Name:        "center_observe_live",
		Title:       "在线实例实时只读观测",
		Description: "Read-only live observation of the running Aieyra OS instance: build identity & build_gap, multi-window surfaces, multi-window + IPC sanitized console_errors, DOM geometry summary, or current-session turn_usage.",
		Parameters: objSchema(map[string]any{
			"aspect":  enumProp("Live runtime aspect to inspect.", "overview", "windows", "errors", "usage", "dom"),
			"limit":   intProp("Maximum records to return (1-50, default 20).", 1, 50),
			"surface": enumProp("Target surface when aspect='errors' or 'dom'.", "all", "home", "hub"),
		}, "aspect"),
		ReadOnly:    true,
		Destructive: false,
		Idempotent:  true,
		OpenWorld:   false,
	},
	"center_plan_verify": {
		Name:        "center_plan_verify",
		Title:       "精准最小增量验证规划",
		Description: "Zero-cost dry-run verification planner that maps changed files or target AI-NODE IDs to the minimal Go packages, Desktop checks, Node unit tests, and isolated replay scenes.",
		Parameters: objSchema(map[string]any{
			"targets": strArrayProp("Optional project-relative paths or node IDs; omit to inspect current workspace changes.", 32),
		}),
		ReadOnly:    true,
		Destructive: false,
		Idempotent:  true,
		OpenWorld:   false,
	},
	// Vex (center_lab) isolated-sandbox tools
	"center_diff_evidence": {
		Name:        "center_diff_evidence",
		Title:       "构建与回放证据对比核验",
		Description: "Compare isolated replay receipts, build/runtime digests, check state transitions, and capture hashes between baseline and current runs without ever counting expired evidence as passed.",
		Parameters: objSchema(map[string]any{
			"baseline_run": strProp("Optional baseline evidence run directory name."),
			"checks":       strArrayProp("Optional list of AI-CHECK IDs to focus comparison.", 32),
			"current_run":  strProp("Current evidence run directory name or 'latest'."),
		}, "current_run"),
		ReadOnly:    true,
		Destructive: false,
		Idempotent:  true,
		OpenWorld:   false,
	},
	"center_run_verify": {
		Name:        "center_run_verify",
		Title:       "静默执行最小验证与隔离回放",
		Description: "Silently execute targeted unit/desktop/go tests or isolated window replays inside a hidden process. Automatically checks Link active SCOPE/build_queue first and defers replays if target files are actively held by another seat.",
		Parameters: objSchema(map[string]any{
			"fault":   strProp("Optional registered fault-injection sample ID for negative verification."),
			"scene":   strProp("Registered replay scene ID when stage='replay' (e.g. center, models, eyra)."),
			"stage":   enumProp("Verification stage to run.", "unit", "desktop", "go", "replay", "sandbox_bridge"),
			"targets": strArrayProp("Optional project-relative paths or node IDs to scope unit/go tests.", 32),
		}, "stage"),
		ReadOnly:    false,
		Destructive: false,
		Idempotent:  true,
		OpenWorld:   false,
	},
	"knowledge_propose": {
		Name:        "knowledge_propose",
		Title:       "活态知识库修订草案",
		Description: "Create an optimistic-locked revision draft for a living consensus doc or UI registry entry under 中枢/AIDEBUG/知识库/. Never silently overwrites disk without base_revision verification and user confirmation.",
		Parameters: objSchema(map[string]any{
			"base_revision": strProp("SHA-256 revision read from center_knowledge/module_doc."),
			"confirmed":     boolProp("Must be true after human approval to write the validated revision."),
			"content":       strProp("Proposed Markdown or JSON replacement text (<=64KB)."),
			"doc_path":      strProp("Relative path inside 中枢/AIDEBUG/知识库/."),
			"patch_summary": strProp("Concise summary of what changed and why."),
		}, "doc_path", "patch_summary", "content"),
		ReadOnly:    false,
		Destructive: false,
		Idempotent:  false,
		OpenWorld:   false,
	},
	"sandbox_interact": {
		Name:        "sandbox_interact",
		Title:       "隔离沙箱实窗交互与截图取证",
		Description: "Drive UI actions, module dock/detach transitions, console_errors reads, or screenshots strictly inside an isolated sandbox instance identified by sandbox_id. Hard-rejected on the daily profile.",
		Parameters: objSchema(map[string]any{
			"action":     enumProp("Isolated sandbox UI action.", "ui_act", "module_action", "capture", "console_errors", "state"),
			"module":     enumProp("Target module for capture/module_action.", "home", "hub", "settings", "link", "browser"),
			"params":     map[string]any{"type": "object", "description": "Action-specific arguments forwarded to the isolated Desktop host."},
			"sandbox_id": strProp("Active isolated sandbox_id returned by sandbox_lifecycle(action='start')."),
		}, "sandbox_id", "action"),
		ReadOnly:    false,
		Destructive: false,
		Idempotent:  false,
		OpenWorld:   false,
	},
	"sandbox_lifecycle": {
		Name:        "sandbox_lifecycle",
		Title:       "隔离沙箱生命周期与脱敏脏配置克隆",
		Description: "Start, inspect, or stop an isolated temporary Aieyra OS sandbox instance. Set clone_sanitized_config=true to clone the live config skeleton (preserving broken refs and dirty params while replacing all secrets/URLs with loopback dummies and passing a zero-leak audit).",
		Parameters: objSchema(map[string]any{
			"action":                 enumProp("Sandbox lifecycle action.", "start", "status", "stop"),
			"clone_sanitized_config": boolProp("Clone sanitized live config skeleton into the isolated sandbox."),
			"protocol":               enumProp("Active wire protocol for the local Brain Gateway.", "responses", "google_generate", "chat_completions", "anthropic_messages"),
			"realistic_models":       boolProp("Register realistic GPT/Gemini/DeepSeek/Claude model presets on the local gateway."),
			"sandbox_id":             strProp("Sandbox ID for status/stop."),
		}, "action"),
		ReadOnly:    false,
		Destructive: false,
		Idempotent:  false,
		OpenWorld:   false,
	},
	"wire_gateway_audit": {
		Name:        "wire_gateway_audit",
		Title:       "外部大脑四协议抓包与缓存前缀审计",
		Description: "Inspect sanitized four-protocol wire traffic and prompt-caching prefix divergence (firstDivergenceIndex, headersClean, schemaClean, toolPairingValid) on an isolated sandbox's local Brain Gateway, or inject deterministic HTTP/SSE faults.",
		Parameters: objSchema(map[string]any{
			"action":     enumProp("Gateway audit action.", "audit", "turns", "inject_fault", "set_mode"),
			"delay_ms":   intProp("Optional fault delay in ms (0-10000).", 0, 10000),
			"limit":      intProp("Maximum recent turns to return (1-50, default 20).", 1, 50),
			"mode":       enumProp("Gateway operating mode when action='set_mode'.", "auto", "interactive"),
			"sandbox_id": strProp("Active isolated sandbox_id owning the local gateway."),
			"sse":        boolProp("Whether fault injection uses inline SSE error events."),
			"status":     intProp("HTTP status code for action='inject_fault' (400-599).", 400, 599),
		}, "sandbox_id", "action"),
		ReadOnly:    false,
		Destructive: false,
		Idempotent:  false,
		OpenWorld:   false,
	},
}

// SpecsForProgram returns deterministically sorted tool specs for the given program
// filtered by the granted tool list.
func SpecsForProgram(program string, granted []string) []Spec {
	var names []string
	switch program {
	case "center":
		names = NovaTools
	case "center_lab":
		names = VexTools
	default:
		return nil
	}
	out := make([]Spec, 0, len(names))
	for _, name := range names {
		if len(granted) > 0 && !slices.Contains(granted, name) {
			continue
		}
		if spec, ok := allSpecs[name]; ok {
			out = append(out, spec)
		}
	}
	return out
}

// SpecByName returns a tool Spec if registered.
func SpecByName(name string) (Spec, bool) {
	s, ok := allSpecs[name]
	return s, ok
}

func safeRelPath(raw string) (string, bool) {
	if hasControlByte(raw) {
		return "", false
	}
	cleaned := strings.TrimSpace(strings.ReplaceAll(raw, "\\", "/"))
	cleaned = strings.TrimPrefix(cleaned, "./")
	if cleaned == "" || strings.HasPrefix(cleaned, "/") || len(cleaned) >= 2 && cleaned[1] == ':' {
		return "", false
	}
	for _, seg := range strings.Split(cleaned, "/") {
		if seg == ".." || seg == "" {
			return "", false
		}
	}
	norm := path.Clean(cleaned)
	if norm == "." || strings.HasPrefix(norm, "..") {
		return "", false
	}
	return norm, true
}

func validateTargets(args map[string]any) *ActionableError {
	list, ok := args["targets"].([]any)
	if !ok {
		return nil
	}
	if len(list) > 32 {
		return &ActionableError{ToolOK: false, Code: "TOO_MANY_ITEMS", Message: "targets 数量超过上限 32", NextAction: "请将 targets 精简至 32 项以内"}
	}
	normList := make([]string, 0, len(list))
	for _, item := range list {
		raw, _ := item.(string)
		if hasControlByte(raw) || len(raw) > 512 {
			return &ActionableError{ToolOK: false, Code: "PATH_TRAVERSAL_BLOCKED", Message: "targets 包含非法控制字符或超长项", NextAction: "请使用工程相对路径或 AI-NODE ID"}
		}
		s := strings.TrimSpace(raw)
		if s == "" {
			continue
		}
		if s == "." || s == ".." || strings.HasPrefix(s, "/") || strings.HasPrefix(s, "\\") || (len(s) >= 2 && s[1] == ':') {
			return &ActionableError{ToolOK: false, Code: "PATH_TRAVERSAL_BLOCKED", Message: "targets 包含非法路径：" + s, NextAction: "请使用工程相对路径或 AI-NODE ID（禁止 .. 或盘符）"}
		}
		if strings.Contains(s, "/") || strings.Contains(s, "\\") {
			n, valid := safeRelPath(s)
			if !valid {
				return &ActionableError{ToolOK: false, Code: "PATH_TRAVERSAL_BLOCKED", Message: "targets 包含非法路径：" + s, NextAction: "请使用工程相对路径或 AI-NODE ID"}
			}
			normList = append(normList, n)
		} else {
			normList = append(normList, s)
		}
	}
	args["targets"] = normList
	return nil
}

func safeRunName(raw string) (string, bool) {
	if hasControlByte(raw) || len(raw) > 64 {
		return "", false
	}
	s := strings.TrimSpace(raw)
	if s == "" || s == "." || s == ".." || strings.ContainsAny(s, "/\\:") || strings.Contains(s, "..") {
		return "", false
	}
	return s, true
}

func enumCheck(field, value string, valid []string, tool string) *ActionableError {
	if !slices.Contains(valid, value) {
		return &ActionableError{
			ToolOK:      false,
			Code:        "INVALID_ENUM",
			Message:     fmt.Sprintf("%s 参数 %s=%q 无效", tool, field, value),
			NextAction:  fmt.Sprintf("请将 %s 改为以下枚举之一后重试", field),
			ValidValues: valid,
		}
	}
	return nil
}

// ValidateArguments parses and validates arguments for any Center tool,
// returning a self-correcting ActionableError on malformed input.
func ValidateArguments(tool string, raw []byte) (map[string]any, *ActionableError) {
	if !IsCenterTool(tool) {
		return nil, &ActionableError{
			ToolOK:     false,
			Code:       "UNKNOWN_CENTER_TOOL",
			Message:    "未知的中枢工具：" + tool,
			NextAction: "请仅使用当前会话已声明的中枢一等工具",
		}
	}
	args := map[string]any{}
	if len(bytes.TrimSpace(raw)) > 0 {
		if err := validateCenterJSONObject(raw); err != nil {
			return nil, &ActionableError{
				ToolOK:     false,
				Code:       "INVALID_JSON",
				Message:    tool + " 入参无效：" + err.Error(),
				NextAction: "请检查 JSON 语法、大小上限并移除重复键后传入扁平参数对象",
			}
		}
		if err := json.Unmarshal(raw, &args); err != nil || args == nil {
			return nil, &ActionableError{
				ToolOK:     false,
				Code:       "INVALID_JSON",
				Message:    tool + " 入参必须是合法 JSON 对象",
				NextAction: "请检查 JSON 语法并传入扁平参数对象",
			}
		}
	}
	if err := validateSchemaArgs(tool, args); err != nil {
		return nil, err
	}
	str := func(k string) string { v, _ := args[k].(string); return strings.TrimSpace(v) }
	switch tool {
	case "center_doctor":
		if v := str("view"); v != "" {
			if err := enumCheck("view", v, []string{"summary", "alerts", "config", "blindspots", "hygiene"}, tool); err != nil {
				return nil, err
			}
		} else {
			args["view"] = "summary"
		}
	case "center_observe_live":
		aspect := str("aspect")
		if err := enumCheck("aspect", aspect, []string{"overview", "windows", "errors", "usage", "dom"}, tool); err != nil {
			return nil, err
		}
		if s := str("surface"); s != "" {
			if err := enumCheck("surface", s, []string{"all", "home", "hub"}, tool); err != nil {
				return nil, err
			}
		}
	case "center_map_query":
		action := str("action")
		args["action"] = action
		if err := enumCheck("action", action, mapQueryActions(), tool); err != nil {
			return nil, err
		}
		if action == "heal_plan" {
			for key := range args {
				if key != "action" && key != "limit" && key != "view" {
					return nil, &ActionableError{ToolOK: false, Code: "UNKNOWN_PARAMETER", Message: "heal_plan 只接受 action、limit 和 view", NextAction: "请移除其他查询参数"}
				}
			}
			if _, ok := args["view"]; ok {
				args["view"] = str("view")
			}
			if _, ok := args["limit"]; !ok {
				args["limit"] = float64(3)
			}
		} else if args["limit"] != nil || args["view"] != nil {
			return nil, &ActionableError{ToolOK: false, Code: "UNKNOWN_PARAMETER", Message: "limit 和 view 仅适用于 heal_plan", NextAction: "请移除 limit 和 view"}
		}
		if (action == "find" || action == "city") && str("query") == "" {
			return nil, &ActionableError{ToolOK: false, Code: "MISSING_QUERY", Message: action + " 需要非空 query", NextAction: "请提供节点名、关键字或源码片段查询词"}
		}
		if (action == "module" || action == "trace" || action == "impact") && str("node_id") == "" {
			return nil, &ActionableError{ToolOK: false, Code: "MISSING_NODE_ID", Message: action + " 需要 node_id", NextAction: "请先调用 center_map_query(action='find', query=...) 获取已登记节点 ID"}
		}
		if action == "context" {
			if err := validateTargets(args); err != nil {
				return nil, err
			}
		}
		if action == "source_preview" {
			rawPath, _ := args["path"].(string)
			norm, ok := safeRelPath(rawPath)
			if !ok {
				return nil, &ActionableError{ToolOK: false, Code: "PATH_TRAVERSAL_BLOCKED", Message: "source_preview 仅允许工程相对路径，已拦截越界路径", NextAction: "请使用 center_map_query(action='find') 返回的相对路径（禁止 .. 或盘符）"}
			}
			args["path"] = norm
		}
	case "center_board_view":
		action := str("action")
		if err := enumCheck("action", action, []string{"focus", "trace", "highlight_alerts", "open_node", "pulse", "reset"}, tool); err != nil {
			return nil, err
		}
		args["action"] = action
		if action != "reset" {
			list, _ := args["node_ids"].([]any)
			ids := make([]string, 0, len(list))
			for _, raw := range list {
				id, _ := raw.(string)
				if id = strings.TrimSpace(id); id != "" && !slices.Contains(ids, id) {
					ids = append(ids, id)
				}
			}
			if len(ids) == 0 || len(ids) > 6 {
				return nil, &ActionableError{Code: "INVALID_NODE_IDS", Message: "请提供 1 到 6 个有效节点", NextAction: "先用 center_map_query 的 find 获取节点 ID"}
			}
			args["node_ids"] = ids
		}
	case "center_knowledge":
		action := str("action")
		if err := enumCheck("action", action, []string{"consensus", "library", "module_doc"}, tool); err != nil {
			return nil, err
		}
	case "center_plan_verify":
		if err := validateTargets(args); err != nil {
			return nil, err
		}
	case "center_link_report":
		action := str("action")
		if err := enumCheck("action", action, []string{"sync", "draft_issue", "relay"}, tool); err != nil {
			return nil, err
		}
		if action == "relay" {
			confirmed, _ := args["confirmed"].(bool)
			if !confirmed {
				return nil, &ActionableError{ToolOK: false, Code: "CONFIRMATION_REQUIRED", Message: "发送跨工位 relay 需要用户明确确认", NextAction: "请先用 action='draft_issue' 展示报障草案或用 human 确认后，再带 confirmed=true 重试"}
			}
			if str("to_seat") == "" || str("brief") == "" || str("request_id") == "" {
				return nil, &ActionableError{ToolOK: false, Code: "MISSING_RELAY_FIELDS", Message: "relay 需要 to_seat、brief 与稳定 request_id", NextAction: "请先通过 action='sync' 核对目标工位 ID 并补齐字段"}
			}
		}
	case "center_delegate":
		action := str("action")
		if err := enumCheck("action", action, []string{"send", "result", "cancel"}, tool); err != nil {
			return nil, err
		}
		if action == "send" && (str("goal") == "" || str("request_id") == "") {
			return nil, &ActionableError{ToolOK: false, Code: "MISSING_DELEGATE_FIELDS", Message: "center_delegate(send) 需要 goal 与稳定 request_id", NextAction: "请明确验真目标、相关节点与唯一 request_id"}
		}
		if (action == "result" || action == "cancel") && args["generation"] == nil {
			return nil, &ActionableError{ToolOK: false, Code: "MISSING_GENERATION", Message: "center_delegate(" + action + ") 需要 generation", NextAction: "请传入 send 返回的 Vex generation 编号"}
		}
	case "sandbox_lifecycle":
		action := str("action")
		if err := enumCheck("action", action, []string{"start", "status", "stop"}, tool); err != nil {
			return nil, err
		}
		if action != "start" && str("sandbox_id") == "" {
			return nil, &ActionableError{ToolOK: false, Code: "MISSING_SANDBOX_ID", Message: action + " 需要 sandbox_id", NextAction: "请传入 sandbox_lifecycle(action='start') 返回的 sandbox_id"}
		}
	case "sandbox_interact":
		if str("sandbox_id") == "" {
			return nil, &ActionableError{ToolOK: false, Code: "MISSING_SANDBOX_ID", Message: "sandbox_interact 必须绑定隔离 sandbox_id，禁止触碰日常资料", NextAction: "请先调用 sandbox_lifecycle(action='start') 获取 sandbox_id"}
		}
		if err := enumCheck("action", str("action"), []string{"ui_act", "module_action", "capture", "console_errors", "state"}, tool); err != nil {
			return nil, err
		}
	case "center_run_verify":
		stage := str("stage")
		if err := enumCheck("stage", stage, []string{"unit", "desktop", "go", "replay", "sandbox_bridge"}, tool); err != nil {
			return nil, err
		}
		if err := validateTargets(args); err != nil {
			return nil, err
		}
		if rawScene, hasScene := args["scene"].(string); hasScene && strings.TrimSpace(rawScene) != "" {
			scene, ok := safeRunName(rawScene)
			if !ok {
				return nil, &ActionableError{ToolOK: false, Code: "INVALID_SCENE", Message: "scene 包含非法路径或控制字符", NextAction: "请使用已登记的单层回放场景名（如 center / models / eyra）"}
			}
			args["scene"] = scene
		}
		if rawFault, hasFault := args["fault"].(string); hasFault && strings.TrimSpace(rawFault) != "" {
			fault, ok := safeRunName(rawFault)
			if !ok {
				return nil, &ActionableError{ToolOK: false, Code: "INVALID_FAULT", Message: "fault 包含非法路径或控制字符", NextAction: "请使用已登记的故障样本 ID"}
			}
			args["fault"] = fault
		}
		if stage == "replay" && str("scene") == "" {
			return nil, &ActionableError{ToolOK: false, Code: "MISSING_SCENE", Message: "stage='replay' 需要指定 scene（如 center / models / eyra）", NextAction: "请先调用 center_plan_verify 确认所需回放场景名"}
		}
	case "wire_gateway_audit":
		if str("sandbox_id") == "" {
			return nil, &ActionableError{ToolOK: false, Code: "MISSING_SANDBOX_ID", Message: "wire_gateway_audit 仅支持隔离沙箱的本地网关", NextAction: "请先通过 sandbox_lifecycle(action='start') 启动带网关的沙箱"}
		}
		if err := enumCheck("action", str("action"), []string{"audit", "turns", "inject_fault", "set_mode"}, tool); err != nil {
			return nil, err
		}
	case "center_diff_evidence":
		rawCur, _ := args["current_run"].(string)
		if strings.TrimSpace(rawCur) == "" {
			return nil, &ActionableError{ToolOK: false, Code: "MISSING_RUN", Message: "center_diff_evidence 需要 current_run（或 'latest'）", NextAction: "请传入最近回放目录名或 'latest'"}
		}
		cur, ok := safeRunName(rawCur)
		if !ok {
			return nil, &ActionableError{ToolOK: false, Code: "PATH_TRAVERSAL_BLOCKED", Message: "current_run 包含非法路径字符", NextAction: "请传入单层回放目录名或 'latest'"}
		}
		args["current_run"] = cur
		if rawBase, hasBase := args["baseline_run"].(string); hasBase && strings.TrimSpace(rawBase) != "" {
			base, ok := safeRunName(rawBase)
			if !ok {
				return nil, &ActionableError{ToolOK: false, Code: "PATH_TRAVERSAL_BLOCKED", Message: "baseline_run 包含非法路径字符", NextAction: "请传入单层回放目录名"}
			}
			args["baseline_run"] = base
		}
	case "knowledge_propose":
		norm, ok := safeRelPath(str("doc_path"))
		if !ok || !strings.HasPrefix(norm, "中枢/AIDEBUG/知识库/") {
			return nil, &ActionableError{ToolOK: false, Code: "INVALID_DOC_PATH", Message: "knowledge_propose 仅允许修订 中枢/AIDEBUG/知识库/ 下的活文档", NextAction: "请传入以 中枢/AIDEBUG/知识库/ 开头的相对路径"}
		}
		args["doc_path"] = norm
		if str("patch_summary") == "" || str("content") == "" {
			return nil, &ActionableError{ToolOK: false, Code: "MISSING_PROPOSAL_BODY", Message: "knowledge_propose 需要 patch_summary 与 content", NextAction: "请补充修订摘要与目标内容"}
		}
	}
	return args, nil
}
