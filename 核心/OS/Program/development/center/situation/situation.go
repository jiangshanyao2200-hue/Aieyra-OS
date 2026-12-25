// Package situation assembles Eyra's situation from observations authorized by
// the host. The package does not open profiles, inspect sessions or invoke tools.
package situation

// AI-NODE: development.situation | 研发观测汇总 | func Assemble | eyra.situation
// AI-CHAIN: core.rpc -> development.situation | 仅汇总宿主已有的授权观测

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"slices"
	"sort"
	"time"
)

type ShellModule struct {
	ID        string `json:"id"`
	Placement string `json:"placement"`
	Starting  bool   `json:"starting"`
	Visible   bool   `json:"visible"`
	Ready     bool   `json:"ready"`
	Error     string `json:"error,omitempty"`
}

type Shell struct {
	OK         bool          `json:"ok"`
	MainOpen   bool          `json:"main_open"`
	ActivePage string        `json:"active_page"`
	Version    string        `json:"version"`
	Modules    []ShellModule `json:"modules"`
}

type Sources struct {
	Conversations bool `json:"conversations"`
	Packages      bool `json:"packages"`
	Primary       bool `json:"primary"`
	Workflows     bool `json:"workflows"`
}

type CodingProject struct {
	Root, ActiveFile string
	Unsaved          bool
	Revision         int
}

type Observations struct {
	Shell        *Shell
	Agents       []map[string]any  // projection of authorized runtime rows, excluding the caller
	Programs     map[string]string // Current role and concise duty, without schemas or conversation content.
	Dispatch     []string
	Directory    bool
	Sources      Sources
	Center       Sample
	SystemErrors *SystemErrors
	Project      *CodingProject
}

// Only counts from the local bell belong in automatic model context.
type SystemErrors struct {
	Count      int            `json:"count"`
	Unread     int            `json:"unread"`
	ByCategory map[string]int `json:"by_category"`
}

func needsAttention(row map[string]any) bool {
	switch row["state"] {
	case "queued", "running", "cancelling", "waiting_user", "failed":
		return true
	}
	messages, _ := row["pending_messages"].(int)
	questions, _ := row["pending_questions"].(int)
	return messages > 0 || questions > 0
}

// The native shell and runtime rows own their facts. Sampled observations and
// predictions remain scoped to center even when a native source is unavailable.
func Assemble(o Observations, now time.Time) string {
	shell := map[string]any{"available": false, "state": "unknown", "source": "software_api.modules"}
	if o.Shell != nil {
		snapshot := *o.Shell
		snapshot.Modules = slices.Clone(snapshot.Modules)
		sort.SliceStable(snapshot.Modules, func(i, j int) bool { return snapshot.Modules[i].ID < snapshot.Modules[j].ID })
		shell = map[string]any{"available": true, "source": "software_api.modules", "snapshot": snapshot}
	}
	agents := slices.Clone(o.Agents)
	sort.SliceStable(agents, func(i, j int) bool {
		a, b := needsAttention(agents[i]), needsAttention(agents[j])
		if a != b {
			return a
		}
		left, _ := agents[i]["id"].(string)
		right, _ := agents[j]["id"].(string)
		return left < right
	})
	const limit = 32
	state := map[string]any{
		"schema": "aieyra.situation/1", "shell": shell, "center": o.Center.advisory(now),
		"agents": agents[:min(len(agents), limit)], "agent_total": len(agents), "agents_truncated": len(agents) > limit,
		"loaded_sources": o.Sources, "details": map[string]any{"tool": "agents", "action": "overview"},
	}
	if o.Programs != nil {
		state["programs"] = o.Programs
		state["dispatch"] = append([]string{}, o.Dispatch...)
		delete(state, "details")
		if o.Directory {
			state["details"] = map[string]string{"tool": "use_toolbox", "name": "programs", "action": "catalog"}
		}
	}
	if o.SystemErrors != nil {
		state["system_errors"] = o.SystemErrors
	}
	if p := o.Project; p != nil {
		state["coding_project"] = map[string]any{"root": p.Root, "active_file": p.ActiveFile, "unsaved": p.Unsaved, "revision": p.Revision}
	} else if o.Sources.Conversations {
		state["coding_project"] = map[string]any{"available": false}
	}
	content, err := json.Marshal(state)
	if err != nil {
		return ""
	}
	version := sha256.Sum256(content)
	state["version"] = hex.EncodeToString(version[:])
	content, _ = json.Marshal(state)
	return string(content)
}
