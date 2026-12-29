// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: dynamicPromptEntry; dynamicPromptSnapshot; dynamicPromptStore; dynamicPromptContext
// Impact: python -B scripts/code-atlas.py show Core/dynamic_prompt.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
)

const dynamicPromptFile = "dynamic-prompts.json"

var dynamicPromptID = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$`)

type dynamicPromptEntry struct {
	ID        string `json:"id"`
	Scope     string `json:"scope"`
	SessionID string `json:"session_id,omitempty"`
	Text      string `json:"text"`
	Source    string `json:"source"`
	Origin    string `json:"origin,omitempty"` // user_instruction or Eyra's own working note; omitted in older profiles.
	CreatedAt string `json:"created_at"`
	UpdatedAt string `json:"updated_at"`
	ExpiresAt string `json:"expires_at,omitempty"`
	Revision  int64  `json:"revision"`
}

type dynamicPromptSnapshot struct {
	Actor   string               `json:"actor,omitempty"`
	Reason  string               `json:"reason,omitempty"`
	Action  string               `json:"action,omitempty"`
	At      string               `json:"at,omitempty"`
	Version int64                `json:"version"`
	Entries []dynamicPromptEntry `json:"entries"`
}

type dynamicPromptFileState struct {
	Version int64                   `json:"version"`
	Entries []dynamicPromptEntry    `json:"entries"`
	History []dynamicPromptSnapshot `json:"history,omitempty"`
}

func (w *Workspace) legacyDynamicPromptPath() string {
	if w.manager != nil && w.manager.dir != "" {
		return filepath.Join(w.manager.dir, dynamicPromptFile)
	}
	return filepath.Join(w.dir, dynamicPromptFile)
}

func validateDynamicPromptEntry(e dynamicPromptEntry) error {
	if !dynamicPromptID.MatchString(e.ID) {
		return fmt.Errorf("dynamic prompt id is invalid")
	}
	if e.Scope != "global" && e.Scope != "conversation" {
		return fmt.Errorf("dynamic prompt scope must be global or conversation")
	}
	if e.Source != "eyra" {
		return fmt.Errorf("dynamic prompt source must be eyra")
	}
	if e.Origin != "" && e.Origin != "user_instruction" && e.Origin != "working_note" {
		return fmt.Errorf("invalid dynamic prompt origin")
	}
	if e.Scope == "conversation" && !sessionIDPattern.MatchString(e.SessionID) {
		return fmt.Errorf("conversation dynamic prompt requires a session id")
	}
	if e.Scope == "global" && e.SessionID != "" {
		return fmt.Errorf("global dynamic prompt must not have a conversation owner")
	}
	if strings.TrimSpace(e.Text) == "" || len(e.Text) > 32768 {
		return fmt.Errorf("dynamic prompt text must be 1..32768 bytes")
	}
	return nil
}

func cloneDynamicEntries(in []dynamicPromptEntry) []dynamicPromptEntry {
	out := make([]dynamicPromptEntry, len(in))
	copy(out, in)
	return out
}

func normalizeDynamicState(state *dynamicPromptFileState) error {
	if state.Version < 0 || len(state.History) > 64 {
		return fmt.Errorf("dynamic prompt state is invalid")
	}
	seen := map[string]bool{}
	counts := map[string]int{}
	for _, entry := range state.Entries {
		if err := validateDynamicPromptEntry(entry); err != nil {
			return err
		}
		key := entry.SessionID + "/" + entry.ID
		counts[entry.SessionID]++
		if counts[entry.SessionID] > 256 {
			return fmt.Errorf("dynamic prompt scope is full")
		}
		if seen[key] {
			return fmt.Errorf("duplicate dynamic prompt id: %s", entry.ID)
		}
		seen[key] = true
	}
	for _, snapshot := range state.History {
		if snapshot.Version < 0 {
			return fmt.Errorf("dynamic prompt history is invalid")
		}
		seen = map[string]bool{}
		counts = map[string]int{}
		for _, entry := range snapshot.Entries {
			if err := validateDynamicPromptEntry(entry); err != nil {
				return err
			}
			key := entry.SessionID + "/" + entry.ID
			counts[entry.SessionID]++
			if counts[entry.SessionID] > 256 {
				return fmt.Errorf("dynamic prompt history scope is full")
			}
			if seen[key] {
				return fmt.Errorf("duplicate dynamic prompt history id: %s", entry.ID)
			}
			seen[key] = true
		}
	}
	return nil
}

func readDynamicPrompts(path string) (dynamicPromptFileState, error) {
	state := dynamicPromptFileState{Entries: []dynamicPromptEntry{}, History: []dynamicPromptSnapshot{}}
	f, err := privatefile.OpenSnapshot(path)
	if err != nil {
		return state, err
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, (2<<20)+1))
	if err != nil {
		return state, err
	}
	if len(b) > 2<<20 {
		return state, fmt.Errorf("dynamic prompt state is too large")
	}
	if err = json.Unmarshal(b, &state); err != nil {
		return state, fmt.Errorf("dynamic prompt state is damaged: %w", err)
	}
	if err = normalizeDynamicState(&state); err != nil {
		return state, err
	}
	return state, nil
}

func (w *Workspace) saveDynamicPrompts(state *dynamicPromptFileState) error {
	if len(state.History) > 8 {
		state.History = state.History[len(state.History)-8:]
	}
	if err := normalizeDynamicState(state); err != nil {
		return err
	}
	data, err := json.Marshal(state)
	if err != nil {
		return err
	}
	// Drop oldest undo snapshots before rejecting a change. In particular, a
	// removal must still be publishable when its new undo snapshot fills the file.
	for len(data) > 2<<20 && len(state.History) > 0 {
		state.History = state.History[1:]
		data, err = json.Marshal(state)
		if err != nil {
			return err
		}
	}
	if len(data) > 2<<20 {
		return fmt.Errorf("dynamic prompt state is too large")
	}
	dir := filepath.Dir(w.dynamicPromptPath())
	if err = os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	return privatefile.WriteSnapshot(w.dynamicPromptPath(), data)
}

func dynamicPromptView(state dynamicPromptFileState) map[string]any {
	entries := cloneDynamicEntries(state.Entries)
	sort.Slice(entries, func(i, j int) bool { return entries[i].ID < entries[j].ID })
	history := make([]int64, 0, len(state.History))
	for _, snapshot := range state.History {
		history = append(history, snapshot.Version)
	}
	return map[string]any{"ok": true, "version": state.Version, "entries": entries, "history_versions": history}
}

func dynamicPromptVersion(args map[string]any, key string) (int64, error) {
	var version int64
	switch v := args[key].(type) {
	case int:
		version = int64(v)
	case int64:
		version = v
	case float64:
		if v < 0 || v > 1<<53-1 || v != float64(int64(v)) {
			return 0, fmt.Errorf("%s must be a non-negative integer", key)
		}
		version = int64(v)
	default:
		return 0, fmt.Errorf("%s must be a non-negative integer", key)
	}
	if version < 0 {
		return 0, fmt.Errorf("%s must be a non-negative integer", key)
	}
	return version, nil
}

func (w *Workspace) dynamicPromptCall(args map[string]any) (map[string]any, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	unlock, err := w.lockDynamicPrompts()
	if err != nil {
		return nil, err
	}
	defer unlock()
	state, err := w.loadDynamicPrompts()
	if err != nil {
		return nil, err
	}
	action := memString(args["action"])
	scopeID := w.coreLinkScopeLocked()
	if action == "list" || action == "inspect" {
		visible := dynamicVisibleState(state, scopeID)
		if id := memString(args["id"]); action == "inspect" && id != "" {
			for _, entry := range visible.Entries {
				if entry.ID == id {
					return map[string]any{"ok": true, "found": true, "entry": entry, "version": state.Version}, nil
				}
			}
			return map[string]any{"ok": false, "found": false, "code": "not_found", "id": id, "version": state.Version}, nil
		}
		return dynamicPromptView(visible), nil
	}
	if expectedScope := memString(args["expected_session_id"]); expectedScope != "" && expectedScope != scopeID {
		return map[string]any{"ok": false, "code": "scope_changed", "version": state.Version}, nil
	}
	expected, err := dynamicPromptVersion(args, "expected_version")
	if err != nil {
		return nil, err
	}
	if expected != state.Version {
		return map[string]any{"ok": false, "code": "version_conflict", "version": state.Version}, nil
	}
	reason := []rune(strings.TrimSpace(memString(args["reason"])))
	if len(reason) > 512 {
		return nil, fmt.Errorf("dynamic prompt reason exceeds 512 characters")
	}
	if memString(args["actor"]) == "eyra" && len(reason) == 0 {
		return nil, fmt.Errorf("dynamic prompt changes require a reason")
	}
	now := time.Now().UTC().Format(time.RFC3339Nano)
	// Promote the initial ephemeral conversation to a durable ID before binding a private preference.
	if action == "upsert" && w.sharedDynamicPrompts() && w.contextBook == nil {
		private := memString(args["scope"]) == "conversation"
		for _, entry := range state.Entries {
			if entry.ID == memString(args["id"]) && entry.Scope == "conversation" && entry.SessionID == scopeID && memString(args["scope"]) == "" {
				private = true
			}
		}
		if private {
			if err := w.beginContextBookLocked(); err != nil {
				return nil, err
			}
			durable := w.coreLinkScopeLocked()
			// These legacy entries were owned by the current ephemeral workspace.
			// Its first catalog slot is the same dialogue, now durably identified.
			rebind := func(entries []dynamicPromptEntry) {
				for i := range entries {
					if entries[i].Scope == "conversation" && entries[i].SessionID == scopeID {
						entries[i].SessionID = durable
					}
				}
			}
			rebind(state.Entries)
			for _, snapshot := range state.History {
				rebind(snapshot.Entries)
			}
			scopeID = durable
		}
	}
	before := dynamicPromptSnapshot{Actor: memString(args["actor"]), Reason: string(reason), Action: action, At: now, Version: state.Version, Entries: cloneDynamicEntries(state.Entries)}
	visible := dynamicVisibleState(state, scopeID)
	state.Entries = visible.Entries
	switch action {
	case "upsert":
		id := memString(args["id"])
		if id == "" {
			id = "prompt-" + workspaceID()[:16]
		}
		scope := memString(args["scope"])
		text := memString(args["text"])
		if strings.TrimSpace(text) == "" {
			return nil, fmt.Errorf("dynamic prompt text is required")
		}
		index := -1
		for i := range state.Entries {
			if state.Entries[i].ID == id {
				index = i
				break
			}
		}
		if scope == "" {
			scope = "global"
			if index >= 0 {
				scope = state.Entries[index].Scope
			}
		}
		if index >= 0 && state.Entries[index].Scope != scope {
			return map[string]any{"ok": false, "code": "id_conflict", "version": state.Version}, nil
		}
		if scope == "global" {
			for _, e := range before.Entries {
				if e.ID == id && e.Scope == "conversation" && e.SessionID != scopeID {
					return map[string]any{"ok": false, "code": "id_conflict", "version": state.Version}, nil
				}
			}
		}
		expiresAt := strings.TrimSpace(memString(args["expires_at"]))
		if expiresAt != "" {
			if len(expiresAt) > 64 {
				return nil, fmt.Errorf("dynamic prompt expires_at must be an RFC3339 timestamp")
			}
			if _, err := time.Parse(time.RFC3339Nano, expiresAt); err != nil {
				return nil, fmt.Errorf("dynamic prompt expires_at must be an RFC3339 timestamp")
			}
		}
		entry := dynamicPromptEntry{ID: id, Scope: scope, SessionID: scopeID, Text: text, Source: "eyra", Origin: memString(args["origin"]), CreatedAt: now, UpdatedAt: now, ExpiresAt: expiresAt, Revision: 1}
		if scope == "global" {
			entry.SessionID = ""
		}
		if index >= 0 {
			if entry.Origin == "" {
				entry.Origin = state.Entries[index].Origin
			}
			entry.CreatedAt, entry.Revision = state.Entries[index].CreatedAt, state.Entries[index].Revision+1
			state.Entries[index] = entry
		} else {
			state.Entries = append(state.Entries, entry)
		}
	case "remove":
		id := memString(args["id"])
		if !dynamicPromptID.MatchString(id) {
			return nil, fmt.Errorf("dynamic prompt id is invalid")
		}
		found := false
		kept := state.Entries[:0]
		for _, entry := range state.Entries {
			if entry.ID == id {
				found = true
				continue
			}
			kept = append(kept, entry)
		}
		if !found {
			return map[string]any{"ok": false, "code": "not_found", "version": state.Version}, nil
		}
		state.Entries = kept
	case "restore":
		target, err := dynamicPromptVersion(args, "restore_version")
		if err != nil {
			return nil, err
		}
		var restored *dynamicPromptSnapshot
		for i := range visible.History {
			if visible.History[i].Version == target {
				candidate := visible.History[i]
				restored = &candidate
				break
			}
		}
		if restored == nil {
			return map[string]any{"ok": false, "code": "restore_not_found", "version": state.Version}, nil
		}
		for _, restoredEntry := range restored.Entries {
			if restoredEntry.Scope != "global" {
				continue
			}
			for _, existing := range before.Entries {
				if existing.ID == restoredEntry.ID && existing.Scope == "conversation" && existing.SessionID != scopeID {
					return map[string]any{"ok": false, "code": "id_conflict", "version": state.Version}, nil
				}
			}
		}
		state.Entries = cloneDynamicEntries(restored.Entries)
	default:
		return nil, fmt.Errorf("dynamic prompt action must be list, upsert, remove or restore")
	}
	for _, e := range before.Entries {
		if e.Scope == "conversation" && e.SessionID != scopeID {
			state.Entries = append(state.Entries, e)
		}
	}
	state.History = append(state.History, before)
	if len(state.History) > 64 {
		state.History = state.History[len(state.History)-64:]
	}
	state.Version++
	if err = w.saveDynamicPrompts(&state); err != nil {
		return nil, err
	}
	result := dynamicPromptView(dynamicVisibleState(state, scopeID))
	result["changed"] = true
	return result, nil
}

func (w *Workspace) dynamicPromptContext() (Message, bool) {
	w.mu.Lock()
	defer w.mu.Unlock()
	state, err := w.loadDynamicPromptContextState()
	if err != nil {
		return Message{Role: RoleSystem, Name: "aieyra_dynamic_prompt", Content: string(rawJSON(map[string]any{
			"schema":    "aieyra.dynamic-prompt/1",
			"source":    "eyra",
			"available": false,
			"state":     "degraded",
			"reason":    "dynamic prompt state unavailable",
		}))}, true
	}
	if len(state.Entries) == 0 {
		return Message{}, false
	}
	now := time.Now().UTC()
	scopeID := w.coreLinkScopeLocked()
	entries := make([]dynamicPromptEntry, 0, len(state.Entries))
	for _, entry := range state.Entries {
		if entry.Scope == "conversation" && entry.SessionID != scopeID {
			continue
		}
		if entry.ExpiresAt != "" {
			expires, e := time.Parse(time.RFC3339Nano, entry.ExpiresAt)
			if e == nil && !expires.After(now) {
				continue
			}
		}
		entries = append(entries, entry)
	}
	if len(entries) == 0 {
		return Message{}, false
	}
	sort.Slice(entries, func(i, j int) bool { return entries[i].ID < entries[j].ID })
	payload := map[string]any{"schema": "aieyra.dynamic-prompt/1", "version": state.Version, "source": "eyra", "entries": entries}
	return Message{Role: RoleSystem, Name: "aieyra_dynamic_prompt", Content: string(rawJSON(payload))}, true
}
