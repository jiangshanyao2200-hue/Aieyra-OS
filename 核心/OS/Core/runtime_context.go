// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: runtimeContextNames; runtimeContextUpdate; validate; runtimeContextRemoved; runtimeContextDelta; decodeRuntimeContext
// Impact: python -B scripts/code-atlas.py show Core/runtime_context.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"encoding/json"
	"fmt"
	"sort"
)

// These are request-time observations, never user messages or the role's
// editable personality. A committed observation is immutable history. Later
// observations append a delta, including explicit removal of obsolete data.
var runtimeContextNames = map[string]bool{
	"aieyra_shell_runtime": true, "mother_identity_handoff": true,
	"core_link_catalog": true, "aieyra_toolbox_catalogue": true,
	"station_reference": true, "capability_reference": true,
	"matrix_home_navigation": true, "user_display_profile": true,
	"pac_memory": true, "background_history": true, "memory_surface": true,
	"startup_history_boundary": true, "persistent_task_state": true,
	"mother_identity_result": true, "plan_task_boundary": true,
	"aieyra_toolbox_open": true, "aieyra_runtime_result": true,
	"output_continuation": true, "current_memory_profile": true,
	"pac_merge_boundary": true, "aieyra_clock": true,
	"aieyra_background_sessions": true, "task_budget_notice": true,
	"context_compaction_result": true, "aieyra_situation": true,
	"attachment_observation": true, "aieyra_dynamic_prompt": true,
	"coding_craft_guidance": true, "program_scope": true,
	"desktop_tool_directory": true, "os_toolbox": true,
}

type runtimeContextUpdate struct {
	Version  int       `json:"version"`
	Messages []Message `json:"messages"`
}

func (u runtimeContextUpdate) validate() error {
	if u.Version != 1 || len(u.Messages) == 0 || len(u.Messages) > len(runtimeContextNames) {
		return fmt.Errorf("invalid runtime context update")
	}
	seen := map[string]bool{}
	for _, m := range u.Messages {
		if !runtimeContextNames[m.Name] || seen[m.Name] || (m.Role != RoleSystem && m.Role != RoleUser) || len(m.Content) > 1<<20 || len(m.ToolCalls)+len(m.Images)+len(m.IncompleteTools)+len(m.ResponseItems) > 0 || m.ToolCallID != "" || len(m.NativeContent) > 0 || len(m.ExtraContent) > 0 {
			return fmt.Errorf("invalid runtime context section: %s", m.Name)
		}
		seen[m.Name] = true
	}
	return nil
}

const runtimeContextRemoved = `{"available":false,"state":"removed"}`

// Only retained history participates: after compaction the complete current
// state is supplied again. Equal polls and reopened sessions add no noise.
func runtimeContextDelta(history, observations []Message) runtimeContextUpdate {
	return runtimeDelta(history, observations, false)
}

// A previous live snapshot is never a baseline, even on an append-only route.
// Identical readings must be sent again because they don't enter the archive.
func runtimeDelta(history, observations []Message, home bool) runtimeContextUpdate {
	previous, current := map[string]Message{}, map[string]Message{}
	for _, m := range history {
		if runtimeContextNames[m.Name] && !(home && eyraEphemeral(m.Name)) {
			previous[m.Name] = m
		}
	}
	for _, m := range observations {
		if runtimeContextNames[m.Name] && m.Content != "" {
			current[m.Name] = m
		}
	}
	for name, old := range previous {
		if _, exists := current[name]; !exists && old.Content != runtimeContextRemoved {
			current[name] = Message{Role: old.Role, Name: name, Content: runtimeContextRemoved}
		}
	}
	keys := make([]string, 0, len(current))
	for name := range current {
		if name != "aieyra_dynamic_prompt" && name != "aieyra_situation" {
			keys = append(keys, name)
		}
	}
	sort.Strings(keys)
	// Preserve archived order; only the new delta ends with the current advice.
	for _, name := range []string{"aieyra_dynamic_prompt", "aieyra_situation"} {
		if _, ok := current[name]; ok {
			keys = append(keys, name)
		}
	}
	u := runtimeContextUpdate{Version: 1}
	for _, name := range keys {
		m, old := current[name], previous[name]
		if m.Role != old.Role || m.Content != old.Content {
			m.ContextObservation = true
			u.Messages = append(u.Messages, m)
		}
	}
	return u
}

// A narrow handoff can drop the message that originally carried a still
// current catalogue. Carry only missing sections on this wire projection.
// Don't append the same observation to the durable history a second time.
func restorePortableScope(short, observations, delta []Message) []Message {
	var extra []Message
	for _, live := range observations {
		switch live.Name {
		case "os_toolbox", "desktop_tool_directory", "program_scope":
		default:
			continue
		}
		if live.Content == "" {
			continue
		}
		present := false
		for _, messages := range [][]Message{short, delta} {
			for _, m := range messages {
				if m.ContextObservation && m.Name == live.Name {
					present = m.Content == live.Content
				}
			}
		}
		if !present {
			live.ContextObservation = true
			extra = append(extra, live)
		}
	}
	return extra
}

func decodeRuntimeContext(raw json.RawMessage) (runtimeContextUpdate, error) {
	var u runtimeContextUpdate
	if err := json.Unmarshal(raw, &u); err != nil {
		return u, err
	}
	for i := range u.Messages {
		u.Messages[i].ContextObservation = true
	}
	return u, u.validate()
}
