// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: ReleaseStage; CurrentReleaseStage; stageToolAllowed; toolboxCapabilityEnabled
// Impact: python -B scripts/code-atlas.py show Core/feature_stage.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"encoding/json"
	tool "github.com/aieyra/aieyra-os/tool/contract"
	"strings"
)

// ReleaseStage is a reversible product boundary, separate from saved user preferences.
// Missing or invalid stage configuration keeps optional features closed.
type ReleaseStage struct {
	PortableToolbox   bool `json:"portable_toolbox"`
	TeamCollaboration bool `json:"team_collaboration"`
	Toolbox           bool `json:"toolbox"`
	LinkSituation     bool `json:"link_situation"`
	CLI               bool `json:"cli"`
	OSFirstRing       bool `json:"os_first_ring"`
	ChatOnly          bool `json:"chat_only"`
	ShellOnly         bool `json:"shell_only"`
}

func CurrentReleaseStage() ReleaseStage {
	var config struct {
		Stage map[string]json.RawMessage `json:"release_stage"`
	}
	if ReadRuntimeConfig("运行参数.json", &config) != nil {
		return ReleaseStage{}
	}
	read := func(key string) bool { var value bool; _ = json.Unmarshal(config.Stage[key], &value); return value }
	return ReleaseStage{
		TeamCollaboration: read("team_collaboration"), Toolbox: read("toolbox"),
		LinkSituation: read("link_situation"), CLI: read("cli"),
		OSFirstRing: read("os_first_ring"), ChatOnly: read("chat_only"),
		ShellOnly: read("shell_only"), PortableToolbox: read("portable_toolbox"),
	}
}

// FirstRingOnly indicates the OS is in the first-ring research build (either
// pure chat or shell-only tool adaptation) where extra programs/builtins stay closed.
func (s ReleaseStage) FirstRingOnly() bool { return s.ChatOnly || s.ShellOnly }

// Base grants shared by the desktop and its specialists.
// The host still gates interactive questions, packages and provider capabilities.
func firstRingWorkTools() []string {
	return []string{
		"terminal", "exec_command", "write_stdin", "read_shell_output",
		"read_file", "grep_search", "glob_files", "edit_file",
		"update_plan", "apply_patch", "view_image", "web_search",
	}
}

func IsFirstRingCoreTool(name string) bool {
	switch name {
	case "work_computer", "read_file", "grep_search", "glob_files", "edit_file",
		"terminal", "use_terminal", "exec_command", "write_stdin", "read_shell_output",
		"update_plan", "apply_patch", "view_image", "web_search", "ask_user":
		return true
	}
	return false
}

func stageToolAllowed(name string) bool {
	if name == "dynamic_prompt" || name == "edit_dynamic_prompt" {
		return false
	}
	stage := CurrentReleaseStage()
	if stage.ShellOnly {
		return IsFirstRingCoreTool(name)
	}
	// Agent management is a foundational capability. Its Toolbox directory
	// entry must not turn the existing executor into an optional staged tool.
	if name == "agents" || name == "project" {
		return true
	}
	if name == "team" {
		return stage.TeamCollaboration
	}
	if strings.HasPrefix(name, "custom:") || tool.ValidPackageID(name) {
		return stage.Toolbox && toolboxCapabilityEnabled("tool_factory")
	}
	if name == "toolbox" {
		return stage.Toolbox
	}
	for _, optional := range toolboxCapabilities {
		if name == optional {
			// Preserve the previous direct image entry only in the old basic stage.
			if name == "image_gen" && !stage.Toolbox {
				return true
			}
			return stage.Toolbox && toolboxCapabilityEnabled(name)
		}
	}
	return true
}

// An explicit list opens only reviewed capabilities. An omitted list retains
// the legacy full-stage contract for existing installations and isolated tests.
func toolboxCapabilityEnabled(name string) bool {
	if name == "agents" || name == "project" {
		return true
	}
	var config struct {
		Tools *[]string `json:"toolbox_capabilities"`
	}
	if ReadRuntimeConfig("运行参数.json", &config) != nil {
		return false
	}
	if config.Tools == nil {
		return true
	}
	for _, enabled := range *config.Tools {
		if enabled == name {
			return true
		}
	}
	return false
}
