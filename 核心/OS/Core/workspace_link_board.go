// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: internalLinkSeat; internalLinkBrief; internalLinkBoard
// Impact: python -B scripts/code-atlas.py show Core/workspace_link_board.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"fmt"
	"sort"
	"strings"

	programagent "github.com/aieyra/aieyra-os/agent/program"
)

type internalLinkSeat struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	Generation *int   `json:"generation,omitempty"`
	State      string `json:"state"`
	Current    bool   `json:"current"`
	Role       string `json:"role,omitempty"`
	Ring       string `json:"ring,omitempty"`
	Program    string `json:"program,omitempty"`
	Completed  string `json:"completed_at,omitempty"`
}

type internalLinkBrief struct {
	From       string `json:"from"`
	To         string `json:"to"`
	Text       string `json:"brief"`
	Sender     string `json:"sender"`
	Recipient  string `json:"recipient,omitempty"`
	Generation int    `json:"generation,omitempty"`
	At         string `json:"at"`
	Seq        int64  `json:"seq"`
	Assignment bool   `json:"assignment,omitempty"`
	Delivery   bool   `json:"delivery,omitempty"`
}

// Program agents have permanent desks even before the first turn. Resolve the
// edition catalog once and read only the dedicated session's lifecycle. A
// contact's other chats, last message, tools and model settings stay private.
type internalProgramDesk struct {
	Program   string `json:"program"`
	Name      string `json:"name"`
	Duty      string `json:"duty"`
	State     string `json:"state"`
	Bound     bool   `json:"bound"`
	Session   bool   `json:"session"`
	Completed string `json:"completed_at,omitempty"`
	Active    int    `json:"active_count,omitempty"`
}

func deskProgram(r *AgentRecord) string {
	if r.DeletionPending || r.Spec.Kind != "conversation" || r.Spec.GroupID != "" || r.Link != nil || !strings.HasPrefix(r.Spec.RequestID, "program/") {
		return ""
	}
	if program := pairedProgram(*r); program != "" {
		return program
	}
	program := strings.TrimPrefix(r.Spec.RequestID, "program/")
	if conversationPromptID(*r) != programContactID(program) {
		return ""
	}
	return program
}

func linkProgramDesks(m *AgentManager, publicName func(string) string) []internalProgramDesk {
	var desks []internalProgramDesk
	type binding struct{ stamp, id, state string }
	bindings := make(map[string]binding)
	active := map[string]int{}
	done := map[string]string{}
	priority := func(s string) int {
		switch s {
		case "waiting_user":
			return 5
		case "failed", "error", "interrupted", "interrupted_unknown":
			return 4
		case "running", "queued", "cancelling":
			return 3
		case "completed":
			return 2
		}
		return 1
	}
	if m != nil {
		m.mu.Lock()
		for _, job := range m.jobs {
			r := &job.record
			program := deskProgram(r)
			if program == "" {
				continue
			}
			if activeAgent(r.State) {
				active[program]++
			}
			if r.State == "completed" && r.CompletedAt > done[program] {
				done[program] = r.CompletedAt
			}
			for _, past := range r.History {
				if past.State == "completed" && past.CompletedAt > done[program] {
					done[program] = past.CompletedAt
				}
			}
			stamp := max(r.Created, r.SubmittedAt, r.CompletedAt)
			if prior, ok := bindings[program]; !ok || priority(r.State) > priority(prior.state) || priority(r.State) == priority(prior.state) && (stamp > prior.stamp || stamp == prior.stamp && r.ID < prior.id) {
				bindings[program] = binding{stamp, r.ID, r.State}
			}
		}
		m.mu.Unlock()
	}
	var cfg *Settings
	if m != nil {
		cfg, _ = Load(m.config)
	}
	for _, def := range programagent.Catalog() {
		if def.Standalone || CurrentReleaseStage().FirstRingOnly() && !chatProgram(def.ID) {
			continue
		}
		row := internalProgramDesk{Program: def.ID, Name: def.Name, Duty: def.Duty, State: "sync"}
		if row.Duty == "" {
			row.Duty = def.Name
		}
		if m != nil {
			c, err := m.readContact(programContactID(def.ID))
			if err == nil && !c.Deleted && c.Program == def.ID {
				row.Bound = true
				if c.Name != "" {
					row.Name = publicName(c.Name)
				}
				b, bound := bindings[def.ID]
				row.Session = bound
				row.Active, row.Completed = active[def.ID], done[def.ID]
				row.State = "idle"
				if bound && b.state != "" {
					row.State = b.state
				}
				if enabled := m.enabledProgramContacts.Load(); enabled != nil && !(*enabled)[def.ID] {
					row.State = "disabled"
				} else if !activeAgent(row.State) && (row.State == "idle" || row.State == "completed" || row.State == "cancelled") {
					if cfg == nil {
						row.State = "sync"
					} else if _, err := selectedProgramModel(cfg, c); err != nil {
						row.State = "unconfigured"
					}
				}
			}
		}
		desks = append(desks, row)
	}
	return desks
}

// The selected room supplies public briefs and optional collaborating seats.
func (w *Workspace) internalLinkBoard() (any, error) {
	if w.host == nil || w.Mode() != HostOS || !w.coreLinkRegistered.Load() || w.split != nil {
		return nil, fmt.Errorf("内部工位仅在 Eyra 主工作区可用")
	}
	w.mu.Lock()
	scope, motherID, identity := w.coreLinkScopeLocked(), w.state.Roles[WorkspaceMatrix], w.identity
	w.mu.Unlock()

	primary, conversations, packages, workflows := w.liveAgentManagers()
	if conversations == nil {
		conversations, _ = w.host.conversationManager()
	}
	secrets, secretErr := primary.redactionSecrets()
	publicName := func(name string) string {
		if secretErr == nil {
			if value := publicSeatText(name, secrets); value != "" {
				return utf8Prefix(value, 120)
			}
		}
		return "成员"
	}
	profile := primary.builtinProfile(conversationContact{Builtin: "eyra"})
	mother := internalLinkSeat{ID: motherID, Name: publicName(profile.Name), Role: WorkspaceMatrix, Ring: profile.Ring, State: "idle", Current: true}
	if active := identity.projection(); active["phase"] == "active" {
		if name, ok := active["name"].(string); ok && name != "" {
			mother.Name = publicName(name)
		}
	}
	rows := map[string]internalLinkSeat{}
	// Resolve exact program sessions, never names. Only current accepted
	// assignments in the selected room may describe an executing specialist.
	programIDs := map[string]string{}
	assignments := map[string]string{}
	seenManagers := map[*AgentManager]bool{}
	for _, manager := range []*AgentManager{primary, conversations, packages, workflows} {
		if manager == nil || seenManagers[manager] {
			continue
		}
		seenManagers[manager] = true
		manager.mu.Lock()
		for id, job := range manager.jobs {
			r := job.record
			if r.DeletionPending || r.Spec.Kind == "workspace_link" {
				continue
			}
			if manager == primary && r.Spec.WorkspaceRole == WorkspaceMatrix {
				if id == motherID {
					mother.Generation, mother.State = &r.Generation, r.State
					if r.State == "completed" {
						mother.Completed = r.CompletedAt
					}
					for _, past := range r.History {
						if past.State == "completed" && past.CompletedAt > mother.Completed {
							mother.Completed = past.CompletedAt
						}
					}
				}
				continue
			}
			if manager == conversations {
				if program := deskProgram(&r); program != "" {
					programIDs[id] = program
					for req, origin := range r.TurnOrigins {
						if origin.Scope == scope && origin.Kind == "message" && origin.From == scope && r.TurnGenerations[req] == r.Generation {
							assignments[req] = id
						}
					}
				}
			}
			if !activeAgent(r.State) {
				continue
			}
			current := r.Link != nil && r.Link.Scope == scope
			for request, origin := range r.TurnOrigins {
				if r.TurnGenerations[request] == r.Generation && origin.Scope == scope {
					current = true
					break
				}
			}
			rows[id] = internalLinkSeat{ID: id, Name: r.Spec.Title, Role: r.Spec.WorkspaceRole, Generation: &r.Generation, State: r.State, Current: current}
		}
		manager.mu.Unlock()
	}

	briefs := []internalLinkBrief{}
	briefsAvailable := secretErr == nil
	if conversations != nil {
		room, err := conversations.conversationLinkDisplay(AgentRecord{ID: scope, Spec: AgentSpec{Kind: "workspace_link"}}, false)
		briefsAvailable = err == nil && secretErr == nil
		names := map[string]string{scope: mother.Name}
		members, _ := room["members"].([]map[string]any)
		authors, _ := room["authors"].([]map[string]any)
		for _, row := range members {
			id, _ := row["id"].(string)
			name, _ := row["name"].(string)
			names[id] = publicName(name)
			if id == "" || id == scope {
				continue
			}
			seat, active := rows[id]
			if active {
				seat.Name = names[id]
			} else {
				state, _ := row["state"].(string)
				seat = internalLinkSeat{ID: id, Name: names[id], State: state, Current: true}
				if generation, ok := row["generation"].(int); ok {
					seat.Generation = &generation
				}
			}
			seat.Role, _ = row["role"].(string)
			seat.Ring, _ = row["ring"].(string)
			rows[id] = seat
		}
		for _, row := range authors {
			id, _ := row["id"].(string)
			name, _ := row["name"].(string)
			names[id] = publicName(name)
		}
		// Correlate the public brief with an actual seat, even for duplicate display
		// names. The host maps these IDs to opaque local keys before rendering.
		seatID := func(id string) string {
			if id == scope {
				return motherID
			}
			return id
		}
		messages, _ := room["messages"].([]groupMessage)
		for i := len(messages) - 1; briefsAvailable && i >= 0 && len(briefs) < 24; i-- {
			msg := messages[i]
			if brief := publicSeatBrief(msg, secrets); brief != "" {
				briefs = append(briefs, internalLinkBrief{
					From: names[msg.From], To: names[msg.To], Text: brief,
					Sender: seatID(msg.From), Recipient: seatID(msg.To), Generation: msg.SenderGeneration,
					At: msg.At, Seq: msg.Seq, Delivery: msg.Kind == "result", Assignment: msg.To != "" && msg.Kind == "message" && msg.From == scope && assignments[msg.Request] == msg.To,
				})
			}
		}
	}

	seats := make([]internalLinkSeat, 0, len(rows))
	active := 0
	for _, seat := range rows {
		seat.Program = programIDs[seat.ID]
		seat.Name = publicName(seat.Name)
		seats = append(seats, seat)
		if activeAgent(seat.State) {
			active++
		}
	}
	sort.Slice(seats, func(i, j int) bool {
		a, b := seats[i], seats[j]
		if activeAgent(a.State) != activeAgent(b.State) {
			return activeAgent(a.State)
		}
		if a.Current != b.Current {
			return a.Current
		}
		if a.Name != b.Name {
			return a.Name < b.Name
		}
		return a.ID < b.ID
	})
	return map[string]any{"mother": mother, "programs": linkProgramDesks(conversations, publicName), "seats": seats[:min(128, len(seats))], "total": len(seats), "active": active, "briefs": briefs, "briefs_available": briefsAvailable}, nil
}
