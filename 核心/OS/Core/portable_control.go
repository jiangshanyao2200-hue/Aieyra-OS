// AI-CHAIN: os.matrix-library -> contacts.session | Distinguish stored preferences, dependencies, live declarations and host admission. | workspace | workspace.library
package CORE

import (
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
)

// Epoch is a transient change token for desktop projections. It must
// not replace the persisted revision checked on a switch operation.
type portableGrant struct {
	Tool, Box, Member uint64
}

// Model output is admitted against the definitions of this exact request.
// A tool listed only inside the short catalogue must go through open/call.
// This check runs on outer calls. Unwrapping verifies the single-use ticket.
func (p *portableRun) declared(call ToolCall) error {
	if p == nil {
		return nil
	}
	id := portableID(call.Function.Name)
	s := &p.host.toolControl
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.enabledLocked(id) {
		return fmt.Errorf("工具库已关闭 %s，未执行", id)
	}
	if !s.direct[p.slot][id] || s.active[p.slot][id] == "" {
		return fmt.Errorf("%s 未在本轮直接声明，未执行。请按当前工具目录重新选择", id)
	}
	return nil
}

func personalExtras(c conversationContact) []string {
	switch c.ToolsMode {
	case "all":
		return []string{"link", "toolbox", "computer"}
	case "", "custom":
		return slices.Clone(c.ExtraTools)
	default:
		return nil
	}
}

func (s *toolControl) currentEpoch() uint64 {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.epoch
}

func (s *toolControl) enabledLocked(id string) bool {
	if (id == "link_query" || id == "verify") && (s.state.Disabled["link"] || s.state.Disabled["toolbox"]) {
		return false
	}
	return !s.state.Disabled[id] && !(portableService(id) && s.state.Disabled["toolbox"])
}

func (s *toolControl) changedLocked(name string) {
	s.epoch++
	s.generation[name] = s.epoch
	if name == "link" || name == "toolbox" || slices.Contains(linoDirect, name) || name == "exec_command" || name == "write_stdin" || name == "read_shell_output" {
		// Cancelling this lease stops the guest without cancelling the conversation.
		for _, cancel := range s.linoCancel {
			cancel()
		}
	}
	if name == "toolbox" || name == "computer" {
		for _, cancel := range s.windowCancel {
			cancel()
		}
	}
	for run, names := range s.active {
		for id := range names {
			revokeLink := (name == "toolbox" || name == "link") && s.contacts[run] == programContactID("link")
			if id == name || name == "toolbox" && !s.direct[run][id] || revokeLink {
				delete(names, id)
				delete(s.ready[run], id)
				delete(s.direct[run], id)
			}
		}
	}
}

// Updates originate from the common contact service, including changes
// made through Vera. No filesystem monitoring or renderer polling of the
// whole directory is necessary. Only an explicit permission edit revokes
// an opened manual. Renaming a contact doesn't change its grants.
func (m *AgentManager) toolDirectoryChanged(member string, permissions bool) {
	if m.linkHome == nil {
		return
	}
	s := &m.linkHome.toolControl
	s.mu.Lock()
	defer s.mu.Unlock()
	s.epoch++
	if !permissions {
		return
	}
	for slot, id := range s.contacts {
		if id == member {
			if cancel := s.linoCancel[slot]; cancel != nil {
				cancel()
			}
			if cancel := s.windowCancel[slot]; cancel != nil {
				cancel()
			}
			s.changes[slot] = s.epoch
			delete(s.direct, slot)
			delete(s.active, slot)
			delete(s.ready, slot)
		}
	}
}

func (p *portableRun) stampLocked(s *toolControl, name string) portableGrant {
	return portableGrant{Tool: s.generation[name], Box: s.generation["toolbox"], Member: s.changes[p.slot]}
}

// Closing and then re-enabling the switch cannot revive an old open().
func (p *portableRun) isOpen(name string) bool {
	if p == nil || p.host == nil {
		return false
	}
	s := &p.host.toolControl
	s.mu.Lock()
	defer s.mu.Unlock()
	if !p.open[name] {
		return false
	}
	return p.currentManualLocked(s, name)
}

func (p *portableRun) currentManualLocked(s *toolControl, name string) bool {
	ticket, ok := p.issued[name]
	return ok && ticket == p.stampLocked(s, name) && s.enabledLocked(name) && s.enabledLocked("toolbox")
}

func (p *portableRun) closeManualLocked(name string) {
	delete(p.open, name)
	delete(p.issued, name)
	delete(p.awaiting, name)
}

func (p *portableRun) closeManual(name string) {
	if p == nil {
		return
	}
	if p.host != nil {
		s := &p.host.toolControl
		s.mu.Lock()
		defer s.mu.Unlock()
	}
	p.closeManualLocked(name)
}

func (p *portableRun) resetManuals() {
	clear(p.open)
	clear(p.issued)
	clear(p.awaiting)
}

// Toolbox operations are serialized. Never renew on dispatch, on a replay, or
// before tool_progress is durable. Native window input stays single-use.
func (p *portableRun) consumeManual(name, callID string) {
	if p == nil {
		return
	}
	if p.host != nil {
		s := &p.host.toolControl
		s.mu.Lock()
		defer s.mu.Unlock()
	}
	delete(p.open, name)
	if name == "computer" || callID == "" {
		return
	}
	if p.awaiting == nil {
		p.awaiting = make(map[string]string)
	}
	p.awaiting[name] = callID
}

// Retain only the manual, never arguments or permission to replay an action.
// Each subsequent operation still goes through declared, validate and dispatch.
func (p *portableRun) resumeManualLocked(s *toolControl, name, callID, status string) {
	if callID == "" || p.awaiting[name] != callID {
		return
	}
	delete(p.awaiting, name)
	if (status != "已回执" && status != "未成功") || !s.direct[p.slot]["toolbox"] || !p.currentManualLocked(s, name) {
		p.closeManualLocked(name)
		return
	}
	p.open[name] = true
}

func (p *portableRun) issue(name string) bool {
	s := &p.host.toolControl
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.enabledLocked(name) || !s.enabledLocked("toolbox") {
		return false
	}
	if p.issued == nil {
		p.issued = map[string]portableGrant{}
	}
	if p.open == nil {
		p.open = map[string]bool{}
	}
	delete(p.awaiting, name)
	p.issued[name] = p.stampLocked(s, name)
	p.open[name] = true
	if s.contacts != nil {
		s.contacts[p.slot] = p.contact
	}
	return true
}

func (s *toolControl) publishedLocked(p *portableRun, active map[string]string) {
	if s.contacts != nil {
		s.contacts[p.slot] = p.contact
	}
	for id := range active {
		if !s.enabledLocked(id) {
			delete(active, id)
		}
	}
	if maps.Equal(s.active[p.slot], active) {
		return
	}
	for id := range s.ready[p.slot] {
		if active[id] == "" {
			delete(s.ready[p.slot], id)
		}
	}
	s.active[p.slot] = active
	s.epoch++
}

func (s *toolControl) directoryRow(item portableEntry, assigned []string) map[string]any {
	var active, allowed, blocked []string
	if portableService(item.ID) && s.state.Disabled["toolbox"] {
		blocked = append(blocked, "toolbox")
	}
	if s.enabledLocked(item.ID) {
		for slot, names := range s.active {
			if who := names[item.ID]; who != "" {
				active = append(active, who)
				if s.ready[slot][item.ID] {
					allowed = append(allowed, who)
				}
			}
		}
	}
	slices.Sort(assigned)
	slices.Sort(active)
	slices.Sort(allowed)
	return map[string]any{
		"id": item.ID, "group": item.Group, "purpose": item.Purpose,
		"enabledByDefault": true, "enabled": !s.state.Disabled[item.ID],
		"assigned": slices.Compact(assigned), "active": slices.Compact(active),
		"allowed": slices.Compact(allowed), "ready": len(allowed) > 0, "blockedBy": blocked,
		"last": s.last[item.ID], "version": "1",
	}
}

// A valid receipt records the result of a request. It can be a denial,
// an interrupted operation or a non-zero command exit, not just success.
func portableOutcome(output string) string {
	var r struct {
		OK            *bool
		CommandOK     *bool `json:"command_ok"`
		State, Status string
		Error         json.RawMessage
	}
	if json.Unmarshal([]byte(output), &r) != nil || len(strings.TrimSpace(output)) == 0 || strings.TrimSpace(output) == "null" {
		return "待核对"
	}
	if r.State == "cancelled" || r.State == "canceled" || r.Status == "cancelled" {
		return "已取消"
	}
	if len(r.Error) > 0 && string(r.Error) != "null" && string(r.Error) != "\"\"" {
		var failure struct{ Code string }
		if json.Unmarshal(r.Error, &failure) == nil && (failure.Code == "tool_not_assigned" || failure.Code == "permission_denied" || failure.Code == "toolbox_denied") {
			return "被拒绝"
		}
		return "未成功"
	}
	if r.OK != nil && !*r.OK || r.CommandOK != nil && !*r.CommandOK || r.State == "failed" || r.Status == "failed" {
		return "未成功"
	}
	if r.State == "running" || r.State == "pending" || r.State == "unknown" {
		return "待核对"
	}
	return "已回执"
}

func (s *toolControl) readReceipts(f string) {
	data, err := os.ReadFile(f)
	if errors.Is(err, os.ErrNotExist) {
		return
	}
	var last map[string]portableStamp
	if err != nil || json.Unmarshal(data, &last) != nil || last == nil {
		// Leave the damaged file in place for recovery. The underlying original
		// receipts live in the conversation ledger and are never rewritten here.
		s.preserve = true
		s.warning = "原工具索引无法读取，已保留原文件。下方仅显示本次启动后的回执"
		return
	}
	s.last = last
}

func (s *toolControl) persistReceipts() {
	s.epoch++
	if s.preserve {
		return
	}
	if os.MkdirAll(filepath.Dir(s.file), 0700) != nil || privatefile.WriteSnapshot(filepath.Join(filepath.Dir(s.file), "tool-receipts.json"), rawJSON(s.last)) != nil {
		s.warning = "最新工具索引未保存，原任务回执仍保留在会话中"
		return
	}
	s.warning = ""
}
