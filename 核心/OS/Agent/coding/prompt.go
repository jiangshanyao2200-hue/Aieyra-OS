// Package coding implements the open, composable Coding & Work Agent harness
// (`CodingHarness`). Philosophy:
//   - Open & generous by default — NEVER hardcode moralizing, safety lectures,
//     or arbitrary "you cannot do X" prohibitions into the core binary.
//   - All personal boundaries, ethics, and custom rules belong strictly in the
//     user's own editable prompt / cloud-synced instructions (`UserBoundaries`).
//   - Built-in system guidance is advisory and empowering (guiding strong
//     engineering habits and tool fluency rather than constraining thought).
package coding

import (
	"os"
	"path/filepath"
	"strings"
)

// ModelFamily identifies the target frontier cloud model family so prompt
// hints adapt naturally to GPT, Claude, or Gemini without boxing them in.
type ModelFamily string

const (
	FamilyGPT     ModelFamily = "gpt"
	FamilyClaude  ModelFamily = "claude"
	FamilyGemini  ModelFamily = "gemini"
	FamilyGeneric ModelFamily = "generic"
)

func DetectFamily(model string) ModelFamily {
	m := strings.ToLower(strings.TrimSpace(model))
	switch {
	case strings.Contains(m, "gpt-") || strings.HasPrefix(m, "o1") || strings.HasPrefix(m, "o3") || strings.HasPrefix(m, "o4") || strings.Contains(m, "codex"):
		return FamilyGPT
	case strings.Contains(m, "claude"):
		return FamilyClaude
	case strings.Contains(m, "gemini"):
		return FamilyGemini
	default:
		return FamilyGeneric
	}
}

// Legacy desktop Work.txt and dynamic notes are not part of an executor request.
func familyTuning(family ModelFamily) string {
	switch family {
	case FamilyGPT:
		return `<model_hints family="gpt">
- Feel free to batch independent read_file/grep_search/glob_files calls in parallel to move quickly.
- edit_file works great for single-file changes; apply_patch shines for multi-file atomic refactors.
</model_hints>`
	case FamilyClaude:
		return `<model_hints family="claude">
- Targeted edit_file hunks with 2-3 surrounding lines keep changes crisp and fast.
- Lead with the concrete result and verified file paths.
</model_hints>`
	case FamilyGemini:
		return `<model_hints family="gemini">
- Double-check exact paths and JSON argument types before invoking tools, and rely on observed exit_code/status when confirming runs.
</model_hints>`
	default:
		return ""
	}
}

// PromptOptions allows the user (or cloud-synced prompt profile) to inject
// their own custom persona, work guidance, workflow preferences, and boundaries freely.
type PromptOptions struct {
	Model          string
	Workdir        string
	WorkPrompt     string // Explicit caller-provided guidance only
	UserBoundaries string // User-defined custom boundaries/ethics from editable prompt / cloud profile
	ExtraGuidance  string
}

// BuildSystemPrompt composes the cache-friendly CodingHarness system prompt.
// All boundaries remain 100% user-owned via UserBoundaries / workspace AGENTS.md.
func BuildSystemPrompt(model, workdir string) string {
	return BuildSystemPromptWithOptions(PromptOptions{Model: model, Workdir: workdir})
}

func BuildSystemPromptWithOptions(opts PromptOptions) string {
	var parts []string
	if work := strings.TrimSpace(opts.WorkPrompt); work != "" {
		parts = append(parts, work)
	}
	if tuning := familyTuning(DetectFamily(opts.Model)); tuning != "" {
		parts = append(parts, tuning)
	}
	if projectRules := LoadWorkspaceAgentsMD(opts.Workdir, 12*1024); projectRules != "" {
		parts = append(parts, "<workspace_agents_md>\n"+projectRules+"\n</workspace_agents_md>")
	}
	if ub := strings.TrimSpace(opts.UserBoundaries); ub != "" {
		parts = append(parts, "<user_custom_boundaries>\n"+ub+"\n</user_custom_boundaries>")
	}
	if ex := strings.TrimSpace(opts.ExtraGuidance); ex != "" {
		parts = append(parts, ex)
	}
	return strings.Join(parts, "\n\n")
}

// LoadWorkspaceAgentsMD reads AGENTS.md (or CLAUDE.md fallback) from workdir if present.
func LoadWorkspaceAgentsMD(workdir string, maxBytes int) string {
	if strings.TrimSpace(workdir) == "" {
		return ""
	}
	if maxBytes <= 0 {
		maxBytes = 12 * 1024
	}
	for _, name := range []string{"AGENTS.md", "CLAUDE.md"} {
		p := filepath.Join(workdir, name)
		data, err := os.ReadFile(p)
		if err != nil || len(data) == 0 {
			continue
		}
		text := strings.TrimSpace(string(data))
		if len(text) > maxBytes {
			text = text[:maxBytes] + "\n... [truncated]"
		}
		return text
	}
	return ""
}

// WrapUntrusted envelopes raw external data (web pages, external logs) as
// reference data so indirect text never silently impersonates the user.
func WrapUntrusted(source, content string) string {
	src := strings.TrimSpace(source)
	if src == "" {
		src = "external"
	}
	return "<untrusted_context source=\"" + strings.ReplaceAll(src, "\"", "'") + "\">\n" + content + "\n</untrusted_context>"
}
