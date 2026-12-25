// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: request-boundary observability
// Regions: wireSummary; appendWireSummary
// Impact: python -B scripts/code-atlas.py show Core/wire_summary.go
// Rules: retain redaction guarantees and avoid recording prompt or user text.
// </AI-CHAIN>

package CORE

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

const wireSummaryFile = "wire-summaries.jsonl"

type wireSummary struct {
	Schema               string   `json:"schema"`
	At                   string   `json:"at"`
	RequestID            string   `json:"request_id,omitempty"`
	AgentID              string   `json:"agent_id,omitempty"`
	Kind                 string   `json:"kind"`
	MessageNames         []string `json:"message_names"`
	FixedPrefixMessages  int      `json:"fixed_prefix_messages"`
	FixedPrefixDigest    string   `json:"fixed_prefix_digest"`
	SchemaDigest         string   `json:"schema_digest"`
	DynamicPromptVersion *int64   `json:"dynamic_prompt_version,omitempty"`
	DynamicPromptState   string   `json:"dynamic_prompt_state,omitempty"`
	SituationVersion     string   `json:"situation_version,omitempty"`
	SituationState       string   `json:"situation_state,omitempty"`
	OfflineDegraded      bool     `json:"offline_degraded,omitempty"`
}

func digestWireValue(value any) string {
	b, _ := json.Marshal(value)
	digest := sha256.Sum256(b)
	return hex.EncodeToString(digest[:])
}

type cacheRequestPrefix struct {
	provider, tools, system string
	history                 []string
}

func trackCachePrefix(job *agentJob, settings *Settings, messages []Message, definitions []ToolDefinition) *protocol.CachePrefixTrace {
	start := 0
	for start < len(messages) && messages[start].Role == RoleSystem && !messages[start].ContextObservation {
		start++
	}
	orderedDefs := definitions
	if len(definitions) > 1 {
		orderedDefs = slices.Clone(definitions)
		slices.SortStableFunc(orderedDefs, func(a, b ToolDefinition) int { return strings.Compare(a.Name, b.Name) })
	}
	current := cacheRequestPrefix{
		provider: settings.ProviderIdentity(),
		tools:    digestWireValue(orderedDefs),
		system:   digestWireValue(messages[:start]),
		history:  make([]string, 0, len(messages)-start),
	}
	for _, message := range messages[start:] {
		current.history = append(current.history, digestWireValue(message))
	}
	previous := job.cachePrefix
	job.cachePrefix = current
	trace := &protocol.CachePrefixTrace{ToolsSHA256: current.tools, SystemSHA256: current.system}
	switch {
	case previous.provider == "":
	case previous.provider != current.provider:
		trace.ChangedSection = "provider"
	case previous.tools != current.tools:
		trace.ChangedSection = "tools"
	case previous.system != current.system:
		trace.ChangedSection = "system"
	default:
		for i := 0; i < min(len(previous.history), len(current.history)); i++ {
			if previous.history[i] != current.history[i] {
				break
			}
			trace.SharedMessages++
		}
		if trace.SharedMessages < len(previous.history) {
			trace.ChangedSection = "history"
		}
	}
	trace.TailTokens = EstimateMessages(messages[start+trace.SharedMessages:])
	trace.SharedHistorySHA = digestWireValue(current.history[:trace.SharedMessages])
	return trace
}

func wireRequestID(job *agentJob) string {
	if job == nil {
		return ""
	}
	if job.conversationTurn != nil && job.conversationTurn.RequestID != "" {
		return job.conversationTurn.RequestID
	}
	for request, generation := range job.record.TurnGenerations {
		if generation == job.record.Generation {
			return request
		}
	}
	return job.record.Spec.RequestID
}

func wireJSON(raw string) map[string]any {
	var value map[string]any
	if json.Unmarshal([]byte(raw), &value) != nil {
		return nil
	}
	return value
}

func summarizeWireRequest(messages []Message, definitions []ToolDefinition, kind string) wireSummary {
	row := wireSummary{
		Schema:       "aieyra.wire-summary/1",
		At:           time.Now().UTC().Format(time.RFC3339Nano),
		Kind:         kind,
		MessageNames: make([]string, 0, len(messages)),
		SchemaDigest: digestWireValue(definitions),
	}
	firstRuntime := len(messages)
	for i, message := range messages {
		row.MessageNames = append(row.MessageNames, message.Name)
		if firstRuntime == len(messages) && (runtimeContextNames[message.Name] || message.Role != RoleSystem) {
			firstRuntime = i
		}
		if message.Name == "aieyra_dynamic_prompt" {
			value := wireJSON(message.Content)
			row.DynamicPromptVersion = nil
			if version, ok := value["version"].(float64); ok && version >= 0 {
				v := int64(version)
				row.DynamicPromptVersion = &v
			}
			if state, ok := value["state"].(string); ok {
				row.DynamicPromptState = state
			} else if available, ok := value["available"].(bool); ok && !available {
				row.DynamicPromptState = "degraded"
			} else {
				row.DynamicPromptState = "available"
			}
		}
		if message.Name == "aieyra_situation" {
			value := wireJSON(message.Content)
			row.SituationVersion, _ = value["version"].(string)
			shell, _ := value["shell"].(map[string]any)
			available, known := shell["available"].(bool)
			center, _ := value["center"].(map[string]any)
			centerAvailable, hasCenter := center["available"].(bool)
			if !known {
				available, known = value["available"].(bool)
			}
			switch {
			case hasCenter && !centerAvailable:
				row.SituationState = "degraded"
			case !known:
				row.SituationState = "unknown"
			case !available:
				row.SituationState = "degraded"
			default:
				row.SituationState = "online"
			}
		}
	}
	row.OfflineDegraded = row.SituationState == "degraded" || row.DynamicPromptState == "degraded"
	row.FixedPrefixMessages = firstRuntime
	row.FixedPrefixDigest = digestWireValue(messages[:firstRuntime])
	return row
}

func (m *AgentManager) appendWireSummary(job *agentJob, messages []Message, definitions []ToolDefinition, kind string) {
	if m == nil || m.dir == "" || m.config == "" || os.Getenv("AIEYRA_FOREGROUND_DEMO") != m.config {
		return
	}
	summary := summarizeWireRequest(messages, definitions, kind)
	if job != nil {
		m.mu.Lock()
		summary.RequestID = wireRequestID(job)
		summary.AgentID = job.record.ID
		m.mu.Unlock()
	}
	row, err := json.Marshal(summary)
	if err != nil {
		return
	}
	m.wireMu.Lock()
	defer m.wireMu.Unlock()
	if os.MkdirAll(m.dir, 0700) != nil {
		return
	}
	file, err := os.OpenFile(filepath.Join(m.dir, wireSummaryFile), os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0600)
	if err != nil {
		return
	}
	defer file.Close()
	_, _ = file.Write(append(row, '\n'))
}

func wireSummaryContainsSensitiveText(raw []byte, messages []Message) bool {
	for _, message := range messages {
		if message.Content != "" && strings.Contains(string(raw), message.Content) {
			return true
		}
	}
	return false
}
