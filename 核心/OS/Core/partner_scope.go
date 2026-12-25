// AI-CHAIN: eyra.send -> core.rpc | Keep cooperating members in separate, explicitly bound sessions. | partners | partners.scope
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
)

// A scope selects an existing Home task or Workspace project, never a file
// path, "the last window", a contact's private transcript or another session.
type homeDispatchKey struct{}

type partnerScope struct {
	Project string `json:"project_id,omitempty"`
	Home    string `json:"home_session,omitempty"`
}

func (s partnerScope) empty() bool { return s.Project == "" && s.Home == "" }
func (h *WorkspaceHost) partnerKey(ctx context.Context, program string, s partnerScope) (string, error) {
	key := "program/" + program
	if s.empty() {
		return key, nil
	}
	homeOwner, _ := ctx.Value(homeDispatchKey{}).(*Workspace)
	if conversationCaller(ctx) != "user" && !(homeOwner != nil && program == "workstation" && s.Home != "") || (s.Project != "" && s.Home != "") {
		return "", fmt.Errorf("搭档会话归属不明确")
	}
	if s.Home != "" {
		h.mu.Lock()
		ok := h.workspaces[s.Home] != nil && !h.closed && (homeOwner == nil || h.workspaces[s.Home] == homeOwner)
		h.mu.Unlock()
		if !ok || program != "workstation" || len(s.Home) > 64 || strings.ContainsAny(s.Home, "/\\") {
			return "", fmt.Errorf("请回到原来的 Eyra 会话")
		}
		return key + "/pair/" + s.Home, nil
	}
	if !canvasProjectID.MatchString(s.Project) || (program != "workspace" && program != "executor") {
		return "", fmt.Errorf("请核对项目与成员")
	}
	var index struct {
		Version  int
		Projects []struct{ ID string }
	}
	data, err := os.ReadFile(filepath.Join(PrivatePaths(h.config).Programs, "workspace", "projects.json"))
	if err != nil || json.Unmarshal(data, &index) != nil || index.Version != 1 || !slices.ContainsFunc(index.Projects, func(p struct{ ID string }) bool { return p.ID == s.Project }) {
		return "", fmt.Errorf("项目已不可用，已保留原对话")
	}
	return key + "/pair/" + s.Project, nil
}

func pairedProgram(r AgentRecord) string {
	p := strings.Split(r.Spec.RequestID, "/")
	if len(p) != 4 || p[0] != "program" || p[2] != "pair" || p[3] == "" || r.Spec.ProfileID != programContactID(p[1]) {
		return ""
	}
	return p[1]
}

// Auxiliary contacts remain available for configuration, internal work and
// transcript recovery. A private user input always belongs to the lead.
func partnerLead(program string) string {
	switch program {
	case "executor":
		return "Mira"
	case "workstation":
		return "Eyra"
	case "center_lab":
		return "Nova"
	}
	return ""
}

func privatePartnerLead(r AgentRecord) string {
	if r.Spec.Kind != "conversation" || r.Link != nil || r.Spec.GroupID != "" {
		return ""
	}
	for _, id := range []string{"executor", "workstation", "center_lab"} {
		if r.Spec.ProfileID == programContactID(id) {
			return partnerLead(id)
		}
	}
	return ""
}

// Nova ("program/center") and Vex ("program/center_lab") share the Center joint
// partner surface without a project_id or home_session suffix.
func isCenterPartnerRecord(r AgentRecord) bool {
	switch r.Spec.RequestID {
	case "program/center":
		return r.Spec.ProfileID == programContactID("center")
	case "program/center_lab":
		return r.Spec.ProfileID == programContactID("center_lab")
	default:
		return false
	}
}

func isPartnerSurfaceRecord(r AgentRecord) bool {
	return pairedProgram(r) != "" || isCenterPartnerRecord(r)
}

func delegatedPartnerTurnLocked(parent, child AgentRecord) bool {
	if parent.ID == "" || child.ID == "" || parent.ID == child.ID {
		return false
	}
	center := parent.Spec.RequestID == "program/center" && child.Spec.RequestID == "program/center_lab"
	coding := pairedProgram(parent) == "workspace" && pairedProgram(child) == "executor"
	if !center && !coding {
		return false
	}
	for req, origin := range child.TurnOrigins {
		if child.TurnGenerations[req] == child.Generation && origin.Scope == parent.ID && origin.From == parent.ID && origin.Generation == parent.Generation && origin.Hops >= 1 {
			return true
		}
	}
	return false
}
func (h *WorkspaceHost) checkPartnerAction(ctx context.Context, r AgentRecord, s partnerScope) error {
	program := pairedProgram(r)
	if program == "" && s.empty() {
		return nil
	}
	if program == "" || s.empty() {
		return fmt.Errorf("需要指定原对话与成员")
	}
	key, err := h.partnerKey(ctx, program, s)
	if err != nil {
		return err
	}
	if r.Spec.RequestID != key {
		return fmt.Errorf("不能在另一个项目操作这位成员")
	}
	return nil
}
