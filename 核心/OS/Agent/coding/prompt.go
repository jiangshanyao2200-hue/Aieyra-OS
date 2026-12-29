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
	"io"
	"os"
	"strings"
	"unicode/utf8"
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

func isUnsafeWorkspacePath(p string) bool {
	if p == "" {
		return true
	}
	for i := 0; i < len(p); i++ {
		if p[i] < 0x20 || p[i] == 0x7f {
			return true
		}
	}
	// Reject UNC (including mixed-slash \/ and /\) and NT root-device (\??\ / /??/) paths.
	if len(p) >= 2 && (p[0] == '\\' || p[0] == '/') && (p[1] == '\\' || p[1] == '/') {
		return true
	}
	if len(p) >= 3 && (p[0] == '\\' || p[0] == '/') && p[1] == '?' && p[2] == '?' && (len(p) == 3 || p[3] == '\\' || p[3] == '/') {
		return true
	}
	return false
}

// LoadWorkspaceAgentsMD reads AGENTS.md (or CLAUDE.md fallback) from workdir if present.
// Uses os.OpenRoot to block symlink/junction escapes outside workdir, caps the read
// size before allocation, and truncates on valid UTF-8 rune boundaries.
func LoadWorkspaceAgentsMD(workdir string, maxBytes int) string {
	w := strings.TrimSpace(workdir)
	if isUnsafeWorkspacePath(w) {
		return ""
	}
	if maxBytes <= 0 {
		maxBytes = 12 * 1024
	}
	root, err := os.OpenRoot(w)
	if err != nil {
		return ""
	}
	defer root.Close()
	for _, name := range []string{"AGENTS.md", "CLAUDE.md"} {
		linfo, lerr := root.Lstat(name)
		if lerr != nil || linfo.Mode()&os.ModeSymlink != 0 || !linfo.Mode().IsRegular() {
			continue
		}
		f, err := root.Open(name)
		if err != nil {
			continue
		}
		info, statErr := f.Stat()
		if statErr != nil || !info.Mode().IsRegular() || !os.SameFile(linfo, info) {
			_ = f.Close()
			continue
		}
		data, readErr := io.ReadAll(io.LimitReader(f, int64(maxBytes)+1))
		_ = f.Close()
		if readErr != nil || len(data) == 0 {
			continue
		}
		truncated := len(data) > maxBytes
		text := strings.TrimSpace(string(data))
		if text == "" && !truncated {
			continue
		}
		if truncated || len(text) > maxBytes {
			text = truncateUTF8Bytes(text, maxBytes) + "\n... [truncated]"
		}
		return text
	}
	return ""
}

func truncateUTF8Bytes(s string, maxBytes int) string {
	if len(s) <= maxBytes {
		return s
	}
	n := maxBytes
	for n > 0 && !utf8.RuneStart(s[n]) {
		n--
	}
	for n > 0 && !utf8.ValidString(s[:n]) {
		n--
	}
	return s[:n]
}

// WrapUntrusted envelopes raw external data (web pages, external logs) as
// reference data so indirect text never silently impersonates the user.
func WrapUntrusted(source, content string) string {
	return WrapExternalContext(source, content)
}
