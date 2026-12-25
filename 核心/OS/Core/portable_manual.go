// AI-CHAIN: os.matrix-library -> core.rpc | Project only completed Toolbox manuals, never task receipts, into a shorter model view. | workspace | workspace.library
package CORE

import (
	"crypto/sha256"
	"encoding/json"
	"slices"
)

// Keep the transcript immutable. The caller may still need its full typed
// transactions to recover, validate a receipt, or measure an archive cut.
// Retain the first visible copy of each live manual version. Append-only
// providers also keep past versions stable. A cut expands the next copy.
func (p *portableRun) projectManuals(history []Message, appendOnly bool) []Message {
	if p == nil || len(history) < 2 {
		return history
	}
	type grant struct {
		index  int
		name   string
		hash   [32]byte
		fields map[string]json.RawMessage
	}
	var entries []grant
	var pending map[string]string
	latest := map[string][32]byte{}
	for i, m := range history {
		if m.Role == RoleAssistant {
			pending = nil
			for _, call := range m.ToolCalls {
				if call.ID == "" || portableID(call.Function.Name) != "toolbox" {
					continue
				}
				a, e := unpackPortable(call)
				if e != nil || a.Action != "open" || a.Name == "toolbox" || !portableRegistered(a.Name) {
					continue
				}
				if pending == nil {
					pending = map[string]string{}
				}
				pending[call.ID] = a.Name
			}
			continue
		}
		if m.Role != RoleTool {
			continue
		}
		name := pending[m.ToolCallID]
		if name == "" {
			continue
		}
		delete(pending, m.ToolCallID)
		var fields map[string]json.RawMessage
		if json.Unmarshal([]byte(m.Content), &fields) != nil || string(fields["ok"]) != "true" || string(fields["state"]) != "\"completed\"" {
			continue
		}
		var d struct{ Name, Type string }
		if json.Unmarshal(fields["data"], &d) != nil || d.Type != "function" || d.Name != name {
			continue
		}
		hash := sha256.Sum256(fields["data"])
		latest[name] = hash
		entries = append(entries, grant{i, name, hash, fields})
	}
	var view []Message
	seen := make(map[[32]byte]bool)
	for _, item := range entries {
		_, granted := p.granted[item.name]
		state := "closed"
		if granted && (appendOnly || latest[item.name] == item.hash && p.isOpen(item.name)) {
			if !seen[item.hash] {
				seen[item.hash] = true
				continue
			}
			state = "same_as_above"
		}
		if view == nil {
			view = slices.Clone(history)
		}
		item.fields["data"] = rawJSON(map[string]string{"name": item.name, "manual_state": state})
		view[item.index].Content = string(rawJSON(item.fields))
	}
	if view == nil {
		return history
	}
	return view
}
