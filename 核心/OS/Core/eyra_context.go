package CORE

import (
	"encoding/json"
	"regexp"
	"slices"
	"strings"

	"github.com/aieyra/aieyra-os/api/catalog"
	"github.com/aieyra/aieyra-os/api/request"
)

// Only the model view drops observations. Checkpoints, transcript positions
// and tool receipt recovery always address the full archive.
type eyraHistoryView struct {
	messages  []Message
	positions []int
	length    int
}

func (v eyraHistoryView) archiveCut(n int) int {
	if n == 0 {
		return 0
	}
	if len(v.positions) == 0 {
		return n
	}
	if n == len(v.positions) {
		return v.length
	}
	return v.positions[n]
}

func eyraExecutionNames(reply *Message) {
	for i, call := range reply.ToolCalls {
		internal := eyraInternalName(call.Function.Name)
		if internal != call.Function.Name && (len(call.ExtraContent) > 0 || len(reply.ExtraContent) > 0 || len(reply.ReasoningDetails) > 0) {
			if reply.SignedToolNames == nil {
				reply.SignedToolNames = map[string]string{}
			}
			reply.SignedToolNames[call.ID] = call.Function.Name
		}
		reply.ToolCalls[i].Function.Name = internal
	}
}

// Keep request-only data out of the durable tape, including during recovery
// from archives written before these sections became transient.
func eyraEphemeral(name string) bool {
	switch name {
	case "aieyra_situation", "aieyra_background_sessions", "memory_surface", "current_memory_profile", "pac_merge_boundary":
		return true
	}
	return false
}

func (u runtimeContextUpdate) forArchive(home bool) runtimeContextUpdate {
	if home && slices.ContainsFunc(u.Messages, func(m Message) bool { return eyraEphemeral(m.Name) }) {
		u.Messages = slices.DeleteFunc(slices.Clone(u.Messages), func(m Message) bool { return eyraEphemeral(m.Name) })
	}
	return u
}

func eyraHistory(history []Message, home bool, provider string) eyraHistoryView {
	return eyraDialogueHistory(history, home, provider, false)
}

// Reduce successful reads after the next real user message. Keep the action,
// signatures and receipt identity so a later answer can still cite the call.
func eyraSnapshotRead(args map[string]json.RawMessage) bool {
	switch activityText(args, "action") {
	case "list":
		return true
	case "call":
		var inner map[string]json.RawMessage
		if json.Unmarshal(args["arguments"], &inner) != nil {
			return false
		}
		switch activityText(args, "name") + "." + activityText(inner, "action") {
		case "programs.catalog", "programs.modules", "members.contacts", "members.groups",
			"journal.status", "journal.surface", "journal.calendar", "journal.roots",
			"journal.lookup", "journal.diaries", "journal.packet", "journal.read":
			return true
		}
	}
	return false
}

func eyraDialogueHistory(history []Message, home bool, provider string, retainObservations bool) eyraHistoryView {
	if !home {
		return eyraHistoryView{messages: history, length: len(history)}
	}
	v := eyraHistoryView{length: len(history), messages: make([]Message, 0, len(history))}
	names := map[string]string{}
	actions := map[string]string{}
	lastInput := -1
	for i := len(history) - 1; i >= 0; i-- {
		if m := history[i]; m.Role == RoleUser && m.Name == "" && !m.ContextObservation {
			lastInput = i
			break
		}
	}
	var invocation string
	for i, msg := range history {
		if msg.ContextObservation && (!retainObservations || eyraEphemeral(msg.Name)) {
			continue
		}
		v.positions = append(v.positions, i)
		if len(msg.ToolCalls) > 0 {
			invocation = msg.ResponseID
			msg.ToolCalls = slices.Clone(msg.ToolCalls)
			for _, call := range msg.ToolCalls {
				names[call.ID] = eyraPublicName(call)
				switch names[call.ID] {
				case "use_toolbox", "use_center":
					args := activityArgs(call)
					actions[call.ID] = activityText(args, "action")
					if i < lastInput && names[call.ID] == "use_toolbox" && eyraSnapshotRead(args) {
						actions[call.ID] = "prior_snapshot"
					}
				}
				if msg.Provider == provider && (len(call.ExtraContent) > 0 || len(msg.ExtraContent) > 0 || len(msg.ReasoningDetails) > 0) {
					names[call.ID] = call.Function.Name
					if signed := msg.SignedToolNames[call.ID]; signed != "" {
						names[call.ID] = signed
					}
				}
			}
			// Native calls can carry signatures bound to the original name. Pair
			// their results under that exact name when replaying to the issuer.
			if msg.Provider == provider {
				eyraNativeNames(msg, names)
			}
			for j := range msg.ToolCalls {
				msg.ToolCalls[j].Function.Name = names[msg.ToolCalls[j].ID]
			}
		}
		if msg.Role == RoleTool {
			var receiptKey string
			if public := names[msg.ToolCallID]; public != "" {
				msg.Name = public
				if invocation != "" {
					receiptKey = invocation + ":" + msg.ToolCallID
				}
			}
			msg.Content = eyraResultText(eyraPublicName(ToolCall{Function: FunctionCall{Name: msg.Name}}), actions[msg.ToolCallID], msg.Content, receiptKey)
			delete(names, msg.ToolCallID)
			delete(actions, msg.ToolCallID)
		}
		v.messages = append(v.messages, msg)
	}
	return v
}

func eyraNativeNames(m Message, names map[string]string) {
	for _, item := range m.ResponseItems {
		var fn struct {
			Type, Name string
			CallID     string `json:"call_id"`
		}
		if json.Unmarshal(item, &fn) == nil && fn.Type == "function_call" && fn.Name != "" {
			names[fn.CallID] = fn.Name
		}
	}
	var parts []struct {
		Type, Name   string
		FunctionCall *struct{ Name string } `json:"functionCall"`
	}
	if len(m.NativeContent) == 0 || json.Unmarshal(m.NativeContent, &parts) != nil {
		return
	}
	i := 0
	for _, p := range parts {
		name := p.Name
		if p.FunctionCall != nil {
			name = p.FunctionCall.Name
		} else if p.Type != "tool_use" {
			continue
		}
		if i >= len(m.ToolCalls) {
			break
		}
		if name != "" {
			names[m.ToolCalls[i].ID] = name
		}
		i++
	}
}

func eyraResultText(name, action, content, receiptKey string) string {
	situation := name == "use_center" && action == "situation"
	if receiptKey == "" && name != "use_toolbox" && name != "edit_dynamic_prompt" && !situation {
		return content
	}
	var fields map[string]json.RawMessage
	if json.Unmarshal([]byte(content), &fields) != nil || fields == nil {
		if receiptKey == "" || !json.Valid([]byte(content)) {
			return content
		}
		fields = map[string]json.RawMessage{"output": json.RawMessage(content)}
	}
	switch name {
	case "use_toolbox":
		delete(fields, "open")
		delete(fields, "manuals")
		if action == "prior_snapshot" && string(fields["ok"]) == "true" {
			delete(fields, "data")
			delete(fields, "presentation")
			fields["output"] = rawJSON("Read completed. Query again for current state.")
		} else if action == "list" && string(fields["ok"]) == "true" {
			fields["output"] = rawJSON("Catalogue read. Current capabilities are in the toolbox section.")
		}
	case "edit_dynamic_prompt":
		delete(fields, "entries")
	case "use_center":
		if situation && fields["schema"] != nil {
			fields = map[string]json.RawMessage{"ok": rawJSON(true), "schema": fields["schema"], "source": rawJSON("current situation section")}
		}
	}
	if receiptKey != "" {
		fields["receipt_key"] = rawJSON(receiptKey)
	}
	return string(rawJSON(fields))
}

// Host-authored instructions use the public tool vocabulary. Editable user
// text, actual dialogue, grants and protocol data are never search/replaced.
var eyraToolWord = regexp.MustCompile(`\b(agents|core_link|dynamic_prompt|web_search|toolbox|community|memory|terminal|report)\b`)

func eyraInstruction(text string) string {
	text = strings.ReplaceAll(text, "agents(action=\"program_send\"", "delegate_task(action=\"program_send\"")
	return eyraToolWord.ReplaceAllStringFunc(text, func(word string) string { return eyraToolNames[word] })
}

// eyraContextUpdate keeps the model's conversation prefix cache-friendly while
// retaining live runtime observations at the tail in deterministic order.
// Static observations (shell runtime, user profile, PAC memory) are frozen into
// the leading prefix via `eyraFrozenPrefixText` (promoted into `instructions` on
// Responses API & cached system block on Claude Messages) so they hit prompt
// cache on stable turns instead of shifting behind growing dialogue.
// Toolbox catalogue, dynamic prompt, and situation stay in tail observations to
// preserve the existing Home Eyra live-snapshot contract.
func eyraContextUpdate(home, appendOnly bool, history, observations []Message) runtimeContextUpdate {
	if !home || appendOnly {
		return runtimeDelta(history, observations, home)
	}
	_, tailObs := eyraSplitFrozenObservations(observations)
	u := runtimeContextDelta(nil, tailObs)
	rank := func(name string) int {
		switch name {
		case "aieyra_dynamic_prompt":
			return 0
		case "aieyra_toolbox_catalogue":
			return 1
		case "aieyra_toolbox_open":
			return 2
		case "aieyra_background_sessions":
			return 3
		case "aieyra_clock":
			return 4
		case "aieyra_situation":
			return 5
		}
		return 1
	}
	slices.SortStableFunc(u.Messages, func(a, b Message) int { return rank(a.Name) - rank(b.Name) })
	return u
}

func deepSeekAppendOnly(settings *Settings) bool {
	return settings.modelRoute().AppendOnly
}

// prefixAppendOnly enables the append-only conversation tape and append-only
// toolbox manuals for providers with prefix-based prompt caching: verified
// append-only routes (DeepSeek, OpenAI, Google official), any GPT/o-series/Codex
// route on Responses or Chat Completions (official or relay), and any Gemini
// route on native Google or OpenAI-compatible Chat Completions (official or relay).
// Dedicated text-only chat routes remain excluded.
func prefixAppendOnly(settings *Settings) bool {
	if settings == nil || catalog.MuseKind(settings.BaseURL, settings.Model) == "chat" {
		return false
	}
	if settings.modelRoute().AppendOnly {
		return true
	}
	proto := settings.Protocol()
	if proto == ProtocolGoogle {
		return true
	}
	if request.IsGPTFamilyModel(settings.Model) && (proto == ProtocolResponses || proto == ProtocolChat) {
		return true
	}
	if request.IsGeminiFamilyModel(settings.Model) && proto == ProtocolChat {
		return true
	}
	return false
}

// eyraSplitFrozenObservations separates heavy, session-stable environment/memory
// sections (shell runtime, user profile, PAC memory, static reference catalogs)
// from dynamic tail snapshots so the heavy stable sections stay frozen inside
// `instructions` / cached system blocks instead of shifting behind growing dialogue.
// Dynamic prompt, toolbox catalogue, and situation stay in tail observations to
// preserve the Home Eyra live-snapshot contract.
func eyraSplitFrozenObservations(observations []Message) (frozen, tail []Message) {
	for _, obs := range observations {
		switch obs.Name {
		case "aieyra_shell_runtime", "user_display_profile", "pac_memory",
			"station_reference", "capability_reference", "matrix_home_navigation", "core_link_catalog":
			frozen = append(frozen, obs)
		default:
			tail = append(tail, obs)
		}
	}
	rank := func(name string) int {
		switch name {
		case "aieyra_shell_runtime":
			return 0
		case "user_display_profile":
			return 1
		case "pac_memory":
			return 2
		case "station_reference":
			return 3
		case "capability_reference":
			return 4
		case "matrix_home_navigation":
			return 5
		case "core_link_catalog":
			return 6
		default:
			return 7
		}
	}
	slices.SortStableFunc(frozen, func(a, b Message) int { return rank(a.Name) - rank(b.Name) })
	return frozen, tail
}
