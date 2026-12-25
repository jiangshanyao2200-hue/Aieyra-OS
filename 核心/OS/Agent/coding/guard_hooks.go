package coding

import (
	"fmt"
	"path/filepath"
	"strings"
	"sync"
)

// PermissionMode controls optional user-chosen confirmation behavior.
// Aieyra is open and generous by default (`ModeOpen`): we do NOT impose
// defensive walls or censor commands; users can optionally opt into `ModeReview`
// or supply their own custom ProtectedPaths when they want extra guardrails.
type PermissionMode string

const (
	ModeOpen   PermissionMode = "open"   // Default: generous & unrestricted unless user adds ProtectedPaths
	ModeReview PermissionMode = "review" // Optional: ask before destructive git/delete ops unless prefix-remembered
	ModePlan   PermissionMode = "plan"   // Optional: read-only planning mode when explicitly selected
)

type RiskLevel string

const (
	RiskSafe        RiskLevel = "safe"
	RiskNeedsReview RiskLevel = "needs_review"
	RiskBlocked     RiskLevel = "blocked"
)

type GuardDecision struct {
	Allowed   bool      `json:"allowed"`
	Risk      RiskLevel `json:"risk"`
	Reason    string    `json:"reason,omitempty"`
	SubCmd    string    `json:"sub_cmd,omitempty"`
	PrefixKey string    `json:"prefix_key,omitempty"`
}

// PrefixRuleStore remembers user-approved command prefixes within a session
// (Codex CLI `prefix_rule` approval memory).
type PrefixRuleStore struct {
	mu    sync.RWMutex
	rules map[string]bool
}

func NewPrefixRuleStore() *PrefixRuleStore {
	return &PrefixRuleStore{rules: map[string]bool{}}
}

func (s *PrefixRuleStore) Allow(prefix string) {
	if s == nil {
		return
	}
	p := normalizePrefix(prefix)
	if p == "" {
		return
	}
	s.mu.Lock()
	s.rules[p] = true
	s.mu.Unlock()
}

func (s *PrefixRuleStore) Matches(cmd string) bool {
	if s == nil {
		return false
	}
	norm := normalizePrefix(cmd)
	s.mu.RLock()
	defer s.mu.RUnlock()
	for p := range s.rules {
		if norm == p || strings.HasPrefix(norm, p+" ") {
			return true
		}
	}
	return false
}

func normalizePrefix(cmd string) string {
	return strings.ToLower(strings.Join(strings.Fields(strings.TrimSpace(cmd)), " "))
}

// SplitShellChain performs quote-aware lexical splitting of compound shell commands
// across `;`, `&&`, `||`, `|`, and newlines.
func SplitShellChain(cmd string) []string {
	var parts []string
	var cur strings.Builder
	inSingle, inDouble, escaped := false, false, false
	flush := func() {
		if s := strings.TrimSpace(cur.String()); s != "" {
			parts = append(parts, s)
		}
		cur.Reset()
	}
	for i := 0; i < len(cmd); i++ {
		c := cmd[i]
		if escaped {
			cur.WriteByte(c)
			escaped = false
			continue
		}
		if c == '\\' && !inSingle {
			escaped = true
			cur.WriteByte(c)
			continue
		}
		if c == '\'' && !inDouble {
			inSingle = !inSingle
			cur.WriteByte(c)
			continue
		}
		if c == '"' && !inSingle {
			inDouble = !inDouble
			cur.WriteByte(c)
			continue
		}
		if !inSingle && !inDouble {
			if c == ';' || c == '\n' {
				flush()
				continue
			}
			if c == '&' && i+1 < len(cmd) && cmd[i+1] == '&' {
				flush()
				i++
				continue
			}
			if c == '|' {
				flush()
				if i+1 < len(cmd) && cmd[i+1] == '|' {
					i++
				}
				continue
			}
		}
		cur.WriteByte(c)
	}
	flush()
	return parts
}

// EvaluateCommand checks user-configured protected paths and optional permission mode.
// In default ModeOpen, commands pass freely unless they touch an explicitly
// user-protected path (such as a release directory marked read-only by the user).
func EvaluateCommand(cmd string, mode PermissionMode, protectedPaths []string, rules *PrefixRuleStore) GuardDecision {
	if mode == "" {
		mode = ModeOpen
	}
	subs := SplitShellChain(cmd)
	for _, sub := range subs {
		low := normalizePrefix(sub)
		// Respect explicitly user-configured protected paths (e.g. production release folder).
		for _, prot := range protectedPaths {
			pClean := strings.ToLower(filepath.Clean(strings.TrimSpace(prot)))
			if pClean == "" {
				continue
			}
			if containsProtectedTarget(low, pClean) {
				return GuardDecision{Allowed: false, Risk: RiskBlocked, SubCmd: sub, Reason: "目标位于用户指定的保护目录: " + prot}
			}
		}
		if mode == ModeReview && isRiskySubcommand(low) && !rules.Matches(sub) {
			return GuardDecision{
				Allowed:   false,
				Risk:      RiskNeedsReview,
				SubCmd:    sub,
				PrefixKey: suggestedPrefix(sub),
				Reason:    "当前处于确认模式，建议确认后再执行此操作",
			}
		}
		if mode == ModePlan && !isReadOnlySubcommand(low) {
			return GuardDecision{
				Allowed:   false,
				Risk:      RiskNeedsReview,
				SubCmd:    sub,
				PrefixKey: suggestedPrefix(sub),
				Reason:    "当前处于只读规划模式，如需修改请切回开放模式",
			}
		}
	}
	return GuardDecision{Allowed: true, Risk: RiskSafe}
}

func containsProtectedTarget(lowCmd, lowProtected string) bool {
	if !strings.Contains(lowCmd, lowProtected) {
		return false
	}
	idx := strings.Index(lowCmd, lowProtected)
	after := idx + len(lowProtected)
	if after >= len(lowCmd) {
		return true
	}
	next := lowCmd[after]
	return next == '\\' || next == '/' || next == '"' || next == '\'' || next == ' '
}

func isRiskySubcommand(low string) bool {
	for _, pat := range []string{
		"git reset --hard", "git checkout --", "git clean -fd", "git push --force", "git push -f",
		"rm -rf", "remove-item -recurse", "del /f /s", "format c:", "diskpart",
	} {
		if strings.Contains(low, pat) {
			return true
		}
	}
	return false
}

func isReadOnlySubcommand(low string) bool {
	fields := strings.Fields(low)
	if len(fields) == 0 {
		return true
	}
	switch fields[0] {
	case "ls", "dir", "pwd", "get-location", "get-childitem", "get-content", "cat", "head", "tail", "rg", "grep", "findstr", "where", "which", "echo", "write-host", "select-string":
		return true
	case "git":
		if len(fields) >= 2 {
			switch fields[1] {
			case "status", "diff", "log", "show", "branch", "rev-parse":
				return true
			}
		}
	}
	return false
}

func suggestedPrefix(sub string) string {
	fields := strings.Fields(strings.TrimSpace(sub))
	if len(fields) >= 2 {
		return fields[0] + " " + fields[1]
	}
	if len(fields) == 1 {
		return fields[0]
	}
	return ""
}

// HookEvent defines optional extensible lifecycle hooks (PreToolUse / PostToolUse / Stop)
// for helpful diagnostics (such as quick post-edit syntax feedback) without
// forcing rigid restrictions on the user.
type HookEvent string

const (
	HookPreToolUse  HookEvent = "PreToolUse"
	HookPostToolUse HookEvent = "PostToolUse"
	HookStop        HookEvent = "Stop"
)

type HookContext struct {
	Event       HookEvent
	ToolName    string
	Arguments   string
	Output      string
	EditedFiles []string
	RanVerify   bool
}

type HookResult struct {
	Block      bool
	Feedback   string
	Diagnostic string
}

type HookFunc func(HookContext) HookResult

type HookPipeline struct {
	hooks map[HookEvent][]HookFunc
}

func NewHookPipeline() *HookPipeline {
	return &HookPipeline{hooks: map[HookEvent][]HookFunc{}}
}

func (p *HookPipeline) Register(ev HookEvent, fn HookFunc) {
	if p == nil || fn == nil {
		return
	}
	p.hooks[ev] = append(p.hooks[ev], fn)
}

func (p *HookPipeline) Run(hc HookContext) HookResult {
	if p == nil {
		return HookResult{}
	}
	var diags []string
	for _, fn := range p.hooks[hc.Event] {
		res := fn(hc)
		if res.Block {
			return res
		}
		if res.Diagnostic != "" {
			diags = append(diags, res.Diagnostic)
		}
	}
	return HookResult{Diagnostic: strings.Join(diags, "\n")}
}

// VerificationReminderHook gently reminds the agent (as non-blocking diagnostic
// feedback rather than a hard wall) when edited files have not yet been verified.
func VerificationReminderHook(hc HookContext) HookResult {
	if hc.Event != HookStop || len(hc.EditedFiles) == 0 || hc.RanVerify {
		return HookResult{}
	}
	return HookResult{
		Diagnostic: fmt.Sprintf("提示：本轮修改了 %d 个文件（如 %s），如有需要可顺手跑一下构建或测试确认。", len(hc.EditedFiles), hc.EditedFiles[0]),
	}
}
