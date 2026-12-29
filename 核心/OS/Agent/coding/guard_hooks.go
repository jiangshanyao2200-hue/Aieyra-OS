package coding

import (
	"encoding/base64"
	"fmt"
	"path/filepath"
	"strings"
	"sync"
	"unicode/utf16"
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

func isDisallowedPrefixRule(norm string) bool {
	fields := strings.Fields(norm)
	if len(fields) == 0 {
		return true
	}
	base := commandBaseName(fields[0])
	switch base {
	case "sh", "bash", "zsh", "dash", "ash", "ksh", "mksh", "fish", "tcsh", "csh",
		"pwsh", "powershell", "cmd", "wsl",
		"env", "sudo", "su", "doas", "xargs", "nohup", "timeout", "exec", "eval",
		"python", "python3", "node", "perl", "ruby":
		return true
	}
	return false
}

func (s *PrefixRuleStore) Allow(prefix string) {
	if s == nil {
		return
	}
	p := normalizePrefix(prefix)
	if p == "" || isDisallowedPrefixRule(p) {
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
		if isDisallowedPrefixRule(p) {
			continue
		}
		if norm == p || strings.HasPrefix(norm, p+" ") {
			return true
		}
	}
	return false
}

func normalizePrefix(cmd string) string {
	return strings.ToLower(strings.Join(strings.Fields(strings.TrimSpace(cmd)), " "))
}

const (
	maxSplitShellDepth = 8
	maxSplitShellParts = 256
)

func isShellGroupBoundary(b byte) bool {
	return b == ' ' || b == '\t' || b == '\n' || b == '\r' || b == ';' || b == '&' || b == '|' || b == '(' || b == ')'
}

func unescapeBacktickInner(s string) string {
	if !strings.ContainsRune(s, '\\') {
		return s
	}
	var b strings.Builder
	b.Grow(len(s))
	for i := 0; i < len(s); i++ {
		if s[i] == '\\' && i+1 < len(s) {
			next := s[i+1]
			if next == '`' || next == '\\' || next == '$' {
				b.WriteByte(next)
				i++
				continue
			}
		}
		b.WriteByte(s[i])
	}
	return b.String()
}

// SplitShellChain performs quote-aware lexical splitting of compound shell commands
// across `;`, `&&`, `||`, `|`, standalone `&`, newlines, subshell/group delimiters,
// and extracts nested command substitutions (`$(...)` and backticks) with bounded
// recursion depth so guards inspect every executed command without DoS amplification.
func SplitShellChain(cmd string) []string {
	budget := maxSplitShellParts
	parts, _ := splitShellChainBounded(cmd, 0, &budget)
	return parts
}

func splitShellChainBounded(cmd string, depth int, budget *int) ([]string, bool) {
	if depth > maxSplitShellDepth || *budget <= 0 {
		return nil, true
	}
	var parts []string
	var nested []string
	var cur strings.Builder
	exceeded := false
	inSingle, inDouble, escaped := false, false, false
	flush := func() {
		if s := strings.TrimSpace(cur.String()); s != "" {
			if *budget <= 0 {
				exceeded = true
			} else {
				*budget--
				parts = append(parts, s)
			}
		}
		cur.Reset()
	}
	for i := 0; i < len(cmd); i++ {
		if exceeded {
			break
		}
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
		// Extract nested $(...) command substitution outside single quotes.
		if !inSingle && c == '$' && i+1 < len(cmd) && cmd[i+1] == '(' {
			end := findMatchingSubstParen(cmd, i+2)
			if end > i+2 {
				inner := cmd[i+2 : end]
				subParts, subExceeded := splitShellChainBounded(inner, depth+1, budget)
				nested = append(nested, subParts...)
				if subExceeded {
					exceeded = true
				}
				if depth == 0 {
					cur.WriteString(cmd[i : end+1])
				} else {
					cur.WriteString("$()")
				}
				i = end
				continue
			}
		}
		// Extract nested <(...) and >(...) process substitutions outside quotes.
		if !inSingle && !inDouble && (c == '<' || c == '>') && i+1 < len(cmd) && cmd[i+1] == '(' {
			end := findMatchingSubstParen(cmd, i+2)
			if end > i+2 {
				inner := cmd[i+2 : end]
				subParts, subExceeded := splitShellChainBounded(inner, depth+1, budget)
				nested = append(nested, subParts...)
				if subExceeded {
					exceeded = true
				}
				if depth == 0 {
					cur.WriteString(cmd[i : end+1])
				} else {
					cur.WriteByte(c)
					cur.WriteString("()")
				}
				i = end
				continue
			}
		}
		// Extract nested `...` backtick substitution outside single quotes.
		if !inSingle && c == '`' {
			end := findMatchingBacktick(cmd, i+1)
			if end > i+1 {
				inner := unescapeBacktickInner(cmd[i+1 : end])
				subParts, subExceeded := splitShellChainBounded(inner, depth+1, budget)
				nested = append(nested, subParts...)
				if subExceeded {
					exceeded = true
				}
				if depth == 0 {
					cur.WriteString(cmd[i : end+1])
				} else {
					cur.WriteString("``")
				}
				i = end
				continue
			}
		}
		if !inSingle && !inDouble {
			if c == ';' || c == '\n' || c == '\r' || c == '(' || c == ')' {
				flush()
				continue
			}
			// Split standalone POSIX brace-group delimiters `{ ...; }` without breaking
			// brace expansions like `ls *.{go,md}`.
			if c == '{' && strings.TrimSpace(cur.String()) == "" && (i+1 >= len(cmd) || isShellGroupBoundary(cmd[i+1])) {
				flush()
				continue
			}
			if c == '}' && (i == 0 || isShellGroupBoundary(cmd[i-1])) && (i+1 >= len(cmd) || isShellGroupBoundary(cmd[i+1])) {
				flush()
				continue
			}
			if c == '&' {
				if i+1 < len(cmd) && cmd[i+1] == '&' {
					flush()
					i++
					continue
				}
				// Preserve fd redirections like 2>&1, >&2, <&0, &>.
				if (i > 0 && (cmd[i-1] == '>' || cmd[i-1] == '<')) || (i+1 < len(cmd) && cmd[i+1] == '>') {
					cur.WriteByte(c)
					continue
				}
				flush()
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
	if len(nested) > 0 {
		parts = append(parts, nested...)
	}
	return parts, exceeded
}

func isSubstWordDelim(c byte) bool {
	return c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == ';' || c == '&' || c == '|' || c == '(' || c == ')'
}

func findMatchingSubstParen(s string, start int) int {
	depth := 1
	inSingle, inDouble, escaped := false, false, false
	type caseFrame struct {
		depth     int
		awaitIn   bool
		inPattern bool
	}
	var cases []caseFrame
	wordStart := -1
	flushWord := func(end int) {
		if wordStart < 0 || wordStart >= end {
			wordStart = -1
			return
		}
		w := s[wordStart:end]
		wordStart = -1
		if w == "case" {
			cases = append(cases, caseFrame{depth: depth, awaitIn: true})
		} else if len(cases) > 0 {
			top := &cases[len(cases)-1]
			if top.depth == depth && top.awaitIn && w == "in" {
				top.awaitIn = false
				top.inPattern = true
			} else if top.depth == depth && !top.awaitIn && w == "esac" {
				cases = cases[:len(cases)-1]
			}
		}
	}
	for i := start; i < len(s); i++ {
		c := s[i]
		if escaped {
			escaped = false
			continue
		}
		if c == '\\' && !inSingle {
			escaped = true
			continue
		}
		if c == '\'' && !inDouble {
			if !inSingle {
				flushWord(i)
			}
			inSingle = !inSingle
			continue
		}
		if c == '"' && !inSingle {
			if !inDouble {
				flushWord(i)
			}
			inDouble = !inDouble
			continue
		}
		if !inSingle && !inDouble {
			if isSubstWordDelim(c) {
				flushWord(i)
			} else if wordStart < 0 {
				wordStart = i
			}
			if c == ';' && i+1 < len(s) && (s[i+1] == ';' || s[i+1] == '&') && len(cases) > 0 {
				top := &cases[len(cases)-1]
				if top.depth == depth && !top.awaitIn {
					top.inPattern = true
				}
				i++
				if i+1 < len(s) && s[i] == ';' && s[i+1] == '&' {
					i++
				}
				continue
			}
			if c == '(' {
				if len(cases) > 0 {
					top := &cases[len(cases)-1]
					if top.depth == depth && top.inPattern {
						// Optional leading '(' before a POSIX case pattern: don't deepen subshell nesting.
						continue
					}
				}
				depth++
			} else if c == ')' {
				if len(cases) > 0 {
					top := &cases[len(cases)-1]
					if top.depth == depth && top.inPattern {
						top.inPattern = false
						continue
					}
				}
				depth--
				if depth == 0 {
					return i
				}
			}
		}
	}
	return -1
}

func findMatchingBacktick(s string, start int) int {
	escaped := false
	for i := start; i < len(s); i++ {
		c := s[i]
		if escaped {
			escaped = false
			continue
		}
		if c == '\\' {
			escaped = true
			continue
		}
		if c == '`' {
			return i
		}
	}
	return -1
}

// EvaluateCommand checks user-configured protected paths and optional permission mode.
// In default ModeOpen, commands pass freely unless they touch an explicitly
// user-protected path (such as a release directory marked read-only by the user).
func EvaluateCommand(cmd string, mode PermissionMode, protectedPaths []string, rules *PrefixRuleStore) GuardDecision {
	if mode == "" {
		mode = ModeOpen
	}
	budget := maxSplitShellParts
	subs, exceeded := splitShellChainBounded(cmd, 0, &budget)
	hasProtected := false
	for _, prot := range protectedPaths {
		if normalizeProtectedPath(strings.TrimSpace(prot)) != "" {
			hasProtected = true
			break
		}
	}
	if exceeded {
		if hasProtected {
			return GuardDecision{Allowed: false, Risk: RiskBlocked, Reason: "命令嵌套过深，无法安全校验用户保护目录"}
		}
		if mode == ModeReview || mode == ModePlan {
			return GuardDecision{Allowed: false, Risk: RiskNeedsReview, Reason: "命令嵌套过深，请确认或简化后再执行"}
		}
	}
	for _, sub := range subs {
		low := normalizePrefix(sub)
		// Respect explicitly user-configured protected paths (e.g. production release folder).
		decodedEncoded := extractPowerShellEncodedScript(sub)
		for _, prot := range protectedPaths {
			trimmed := strings.TrimSpace(prot)
			if trimmed == "" {
				continue
			}
			pClean := normalizeProtectedPath(trimmed)
			if pClean == "" {
				continue
			}
			if containsProtectedTarget(low, pClean) || (decodedEncoded != "" && containsProtectedTarget(normalizePrefix(decodedEncoded), pClean)) {
				return GuardDecision{Allowed: false, Risk: RiskBlocked, SubCmd: sub, Reason: "目标位于用户指定的保护目录: " + prot}
			}
		}
		if mode == ModeReview && isRiskySubcommand(sub) && !rules.Matches(sub) {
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

func normalizeProtectedPath(p string) string {
	slash := strings.ReplaceAll(strings.TrimSpace(p), "\\", "/")
	clean := strings.ToLower(filepath.ToSlash(filepath.Clean(slash)))
	if len(clean) > 1 && strings.HasSuffix(clean, "/") && !(len(clean) == 3 && clean[1] == ':') {
		clean = strings.TrimRight(clean, "/")
	}
	return clean
}

func isLeadingPathBoundary(b byte) bool {
	switch b {
	case ' ', '\t', '"', '\'', '=', '(', ';', '&', '|', '>', '<', ',', '/', '\\':
		return true
	}
	return false
}

func isTrailingPathBoundary(b byte) bool {
	switch b {
	case '/', '\\', '"', '\'', ' ', '\t', ';', ')', '>', '<', '|', '&', ',':
		return true
	}
	return false
}

func shellNormalizedTokens(cmd string) []string {
	var tokens []string
	var cur strings.Builder
	inSingle, inDouble := false, false
	flush := func() {
		if cur.Len() == 0 {
			return
		}
		tok := cur.String()
		cur.Reset()
		tokens = append(tokens, tok)
		if idx := strings.IndexByte(tok, '='); idx >= 0 && idx+1 < len(tok) {
			tokens = append(tokens, tok[idx+1:])
		}
	}
	for i := 0; i < len(cmd); i++ {
		c := cmd[i]
		if c == '\'' && !inDouble {
			inSingle = !inSingle
			continue
		}
		if c == '"' && !inSingle {
			inDouble = !inDouble
			continue
		}
		if !inSingle && !inDouble {
			if c == '\\' && i+1 < len(cmd) && (cmd[i+1] == ' ' || cmd[i+1] == '\t') {
				s := cur.String()
				isWinDrive := len(s) >= 2 && s[1] == ':' && ((s[0] >= 'a' && s[0] <= 'z') || (s[0] >= 'A' && s[0] <= 'Z'))
				if !isWinDrive {
					cur.WriteByte(cmd[i+1])
					i++
					continue
				}
			}
			switch c {
			case ' ', '\t', '\r', '\n', '(', ')', ';', '&', '|', '>', '<', ',':
				flush()
				continue
			}
		}
		cur.WriteByte(c)
	}
	flush()
	return tokens
}

func unescapePosixBackslash(s string) string {
	var b strings.Builder
	b.Grow(len(s))
	for i := 0; i < len(s); i++ {
		if s[i] == '\\' && i+1 < len(s) {
			i++
		}
		b.WriteByte(s[i])
	}
	return b.String()
}

func containsProtectedTarget(lowCmd, lowProtected string) bool {
	normCmd := strings.ReplaceAll(lowCmd, "\\", "/")
	normProt := strings.ReplaceAll(lowProtected, "\\", "/")
	if normProt == "" {
		return false
	}
	endsWithSlash := strings.HasSuffix(normProt, "/")
	for offset := 0; offset < len(normCmd); {
		rel := strings.Index(normCmd[offset:], normProt)
		if rel < 0 {
			break
		}
		pos := offset + rel
		after := pos + len(normProt)
		leadOK := pos == 0 || isLeadingPathBoundary(normCmd[pos-1])
		trailOK := endsWithSlash || after >= len(normCmd) || isTrailingPathBoundary(normCmd[after])
		if leadOK && trailOK {
			return true
		}
		offset = pos + 1
	}
	protPrefix := normProt
	if !endsWithSlash {
		protPrefix = normProt + "/"
	}
	matchesNorm := func(candidate string) bool {
		if candidate == "" {
			return false
		}
		cleaned := normalizeProtectedPath(candidate)
		if cleaned == "" || cleaned == "." {
			return false
		}
		if cleaned == normProt || strings.HasPrefix(cleaned, protPrefix) {
			return true
		}
		if !strings.HasPrefix(normProt, "/") {
			trimmed := strings.TrimSuffix(normProt, "/")
			if strings.HasSuffix(cleaned, "/"+trimmed) || strings.Contains(cleaned, "/"+trimmed+"/") {
				return true
			}
		}
		return false
	}
	hasWinDrive := func(tok string) bool {
		return len(tok) >= 2 && tok[1] == ':' && ((tok[0] >= 'a' && tok[0] <= 'z') || (tok[0] >= 'A' && tok[0] <= 'Z'))
	}
	for _, tok := range shellNormalizedTokens(lowCmd) {
		if matchesNorm(tok) {
			return true
		}
		if strings.ContainsRune(tok, '\\') && !hasWinDrive(tok) {
			if matchesNorm(unescapePosixBackslash(tok)) {
				return true
			}
		}
	}
	return false
}

func unwrapCommandFields(fields []string) []string {
	for len(fields) > 0 {
		head := commandBaseName(fields[0])
		if head == "!" || head == "{" || head == "(" {
			fields = fields[1:]
			continue
		}
		if head == "nohup" {
			fields = fields[1:]
			if len(fields) > 0 && fields[0] == "--" {
				fields = fields[1:]
			}
			continue
		}
		if head == "time" {
			i := 1
			for i < len(fields) && strings.HasPrefix(fields[i], "-") {
				f := fields[i]
				i++
				if f == "--" {
					break
				}
			}
			fields = fields[i:]
			continue
		}
		if head == "nice" {
			i := 1
			for i < len(fields) && strings.HasPrefix(fields[i], "-") {
				f := fields[i]
				i++
				if f == "--" {
					break
				}
				if f == "-n" || f == "--adjustment" {
					if i < len(fields) {
						i++
					}
				}
			}
			fields = fields[i:]
			continue
		}
		if head == "exec" {
			i := 1
			for i < len(fields) && strings.HasPrefix(fields[i], "-") {
				f := fields[i]
				i++
				if f == "--" {
					break
				}
				if f == "-a" {
					if i < len(fields) {
						i++
					}
				}
			}
			fields = fields[i:]
			continue
		}
		if head == "sudo" {
			i := 1
			for i < len(fields) && strings.HasPrefix(fields[i], "-") {
				f := fields[i]
				i++
				if f == "--" {
					break
				}
				if f == "-u" || f == "-g" || f == "-h" || f == "-p" || f == "-c" || f == "-t" {
					if i < len(fields) {
						i++
					}
				}
			}
			fields = fields[i:]
			continue
		}
		if head == "command" {
			i := 1
			for i < len(fields) && strings.HasPrefix(fields[i], "-") {
				f := fields[i]
				i++
				if f == "--" {
					break
				}
			}
			fields = fields[i:]
			continue
		}
		if head == "env" {
			i := 1
			for i < len(fields) {
				f := fields[i]
				if f == "--" {
					i++
					break
				}
				if strings.HasPrefix(f, "-") {
					i++
					if f == "-u" || f == "-c" {
						if i < len(fields) {
							i++
						}
					}
					continue
				}
				if idx := strings.IndexByte(f, '='); idx > 0 {
					i++
					continue
				}
				break
			}
			fields = fields[i:]
			continue
		}
		if head == "cmd" {
			i := 1
			unwrapped := false
			var attached string
			for i < len(fields) {
				f := strings.ToLower(fields[i])
				if f == "/c" || f == "/k" {
					i++
					unwrapped = true
					break
				}
				if len(f) > 2 && (strings.HasPrefix(f, "/c") || strings.HasPrefix(f, "/k")) {
					attached = fields[i][2:]
					i++
					unwrapped = true
					break
				}
				if strings.HasPrefix(f, "/") {
					i++
					continue
				}
				break
			}
			if unwrapped {
				if attached != "" {
					fields = append([]string{attached}, fields[i:]...)
					continue
				}
				if i < len(fields) {
					fields = fields[i:]
					continue
				}
			}
		}
		if idx := strings.IndexByte(head, '='); idx > 0 && !strings.ContainsAny(head[:idx], `/\`) {
			fields = fields[1:]
			continue
		}
		break
	}
	return fields
}

func gitSubcommandAndArgs(fields []string) (string, []string) {
	i := 1
	for i < len(fields) {
		tok := fields[i]
		if !strings.HasPrefix(tok, "-") {
			return tok, fields[i+1:]
		}
		switch tok {
		case "-c", "-C", "--git-dir", "--work-tree", "--namespace", "--super-prefix", "--config-env":
			i += 2
		default:
			i++
		}
	}
	return "", nil
}

func splitShellWords(cmd string) ([]string, bool) {
	var words []string
	var cur strings.Builder
	hasWord := false
	inSingle, inDouble, escaped := false, false, false
	flush := func() {
		if hasWord {
			words = append(words, cur.String())
			cur.Reset()
			hasWord = false
		}
	}
	for i := 0; i < len(cmd); i++ {
		c := cmd[i]
		if escaped {
			cur.WriteByte(c)
			hasWord = true
			escaped = false
			continue
		}
		if inSingle {
			if c == '\'' {
				inSingle = false
			} else {
				cur.WriteByte(c)
			}
			hasWord = true
			continue
		}
		if inDouble {
			if c == '"' {
				inDouble = false
				hasWord = true
				continue
			}
			if c == '\\' && i+1 < len(cmd) {
				next := cmd[i+1]
				if next == '"' || next == '\\' || next == '$' || next == '`' {
					cur.WriteByte(next)
					i++
					hasWord = true
					continue
				}
			}
			cur.WriteByte(c)
			hasWord = true
			continue
		}
		switch c {
		case ' ', '\t', '\r', '\n':
			flush()
		case '\'':
			inSingle = true
			hasWord = true
		case '"':
			inDouble = true
			hasWord = true
		case '\\':
			// Treat backslash as POSIX command/flag escape (e.g. \rm, \--hard) while preserving
			// Windows drive paths like c:\tmp that already contain ':'.
			if !strings.ContainsRune(cur.String(), ':') {
				escaped = true
				hasWord = true
			} else {
				cur.WriteByte(c)
				hasWord = true
			}
		default:
			cur.WriteByte(c)
			hasWord = true
		}
	}
	if escaped {
		cur.WriteByte('\\')
		hasWord = true
	}
	flush()
	return words, !inSingle && !inDouble && !escaped
}

func commandBaseName(word string) string {
	norm := strings.ReplaceAll(word, "\\", "/")
	if idx := strings.LastIndexByte(norm, '/'); idx >= 0 {
		norm = norm[idx+1:]
	}
	low := strings.ToLower(norm)
	for _, ext := range []string{".exe", ".cmd", ".bat", ".com"} {
		if strings.HasSuffix(low, ext) {
			return norm[:len(norm)-len(ext)]
		}
	}
	return norm
}

func isPosixShellShortCmdFlag(tok string) bool {
	if len(tok) < 2 || tok[0] != '-' || tok[1] == '-' {
		return false
	}
	hasC := false
	for _, r := range tok[1:] {
		if !(r >= 'a' && r <= 'z') {
			return false
		}
		if r == 'c' {
			hasC = true
		}
	}
	return hasC
}

func joinQuotedWords(words []string) string {
	out := make([]string, len(words))
	for i, w := range words {
		if w == "" {
			out[i] = `""`
			continue
		}
		if strings.ContainsAny(w, " \t\r\n'\"\\;|&$()`<>") {
			var b strings.Builder
			b.Grow(len(w) + 4)
			b.WriteByte('"')
			for j := 0; j < len(w); j++ {
				ch := w[j]
				if ch == '"' || ch == '\\' || ch == '$' || ch == '`' {
					b.WriteByte('\\')
				}
				b.WriteByte(ch)
			}
			b.WriteByte('"')
			out[i] = b.String()
		} else {
			out[i] = w
		}
	}
	return strings.Join(out, " ")
}

func extractPowerShellEncodedScript(raw string) string {
	origFields, _ := splitShellWords(raw)
	if len(origFields) == 0 {
		origFields = strings.Fields(raw)
	}
	origFields = unwrapCommandFields(origFields)
	if len(origFields) < 3 {
		return ""
	}
	base := commandBaseName(strings.ToLower(origFields[0]))
	if base != "pwsh" && base != "powershell" {
		return ""
	}
	for i, tok := range origFields[1:] {
		if isCodingPowerShellEncodedFlag(tok) && i+2 < len(origFields) {
			if decoded, ok := decodeCodingPowerShellEncoded(origFields[i+2]); ok {
				return decoded
			}
			return ""
		}
	}
	return ""
}

func isRiskySubcommand(raw string) bool {
	return isRiskySubcommandDepth(raw, 0)
}

func isRiskySubcommandDepth(raw string, depth int) bool {
	if depth > 6 {
		return true
	}
	low := normalizePrefix(raw)
	for _, pat := range []string{
		"git reset --hard", "git checkout --", "git clean -fd", "git push --force", "git push -f",
		"rm -rf", "remove-item -recurse", "del /f /s", "format c:", "diskpart",
	} {
		if strings.Contains(low, pat) {
			return true
		}
	}
	origRawFields, _ := splitShellWords(raw)
	if len(origRawFields) == 0 {
		origRawFields = strings.Fields(raw)
	}
	origFields := unwrapCommandFields(origRawFields)
	rawFields, _ := splitShellWords(low)
	if len(rawFields) == 0 {
		rawFields = strings.Fields(low)
	}
	fields := unwrapCommandFields(rawFields)
	if len(fields) == 0 {
		return false
	}
	checkNestedScript := func(script string) bool {
		if strings.TrimSpace(script) == "" {
			return false
		}
		budget := maxSplitShellParts
		subs, exceeded := splitShellChainBounded(script, 0, &budget)
		if exceeded {
			return true
		}
		for _, s := range subs {
			if isRiskySubcommandDepth(s, depth+1) {
				return true
			}
		}
		return false
	}
	// If cmd /c "..." unwrapped into a single multi-token script string, inspect it recursively.
	if len(fields) >= 1 && strings.ContainsAny(fields[0], " \t\r\n;|&") {
		if checkNestedScript(strings.Join(origFields, " ")) {
			return true
		}
	}
	switch commandBaseName(fields[0]) {
	case "sh", "bash", "zsh", "dash", "ash", "ksh", "mksh", "fish", "tcsh", "csh":
		for i, tok := range fields[1:] {
			if tok == "--" {
				break
			}
			if isPosixShellShortCmdFlag(tok) {
				j := i + 2
				for j < len(fields) {
					if fields[j] == "--" {
						j++
						break
					}
					if fields[j] == "-o" || fields[j] == "+o" {
						j += 2
						continue
					}
					if len(fields[j]) > 1 && (fields[j][0] == '-' || fields[j][0] == '+') {
						j++
						continue
					}
					break
				}
				if j < len(fields) {
					if j < len(origFields) {
						return checkNestedScript(origFields[j])
					}
					return checkNestedScript(fields[j])
				}
				return false
			}
		}
		return false
	case "pwsh", "powershell":
		for i, tok := range fields[1:] {
			if isCodingPowerShellEncodedFlag(tok) && i+2 < len(fields) {
				encArg := fields[i+2]
				if i+2 < len(origFields) {
					encArg = origFields[i+2]
				}
				decoded, ok := decodeCodingPowerShellEncoded(encArg)
				if !ok {
					return true
				}
				return checkNestedScript(decoded)
			}
			if isCodingPowerShellCommandFlag(tok) && i+2 < len(fields) {
				if i+2 < len(origFields) {
					return checkNestedScript(strings.Join(origFields[i+2:], " "))
				}
				return checkNestedScript(strings.Join(fields[i+2:], " "))
			}
		}
		return false
	case "wsl":
		for i, tok := range fields[1:] {
			if (tok == "--exec" || tok == "-e" || tok == "--") && i+2 < len(fields) {
				return checkNestedScript(joinQuotedWords(fields[i+2:]))
			}
		}
		return false
	case "rm":
		var rec, force bool
		for _, tok := range fields[1:] {
			if tok == "--" {
				break
			}
			if tok == "--recursive" {
				rec = true
			} else if tok == "--force" {
				force = true
			} else if strings.HasPrefix(tok, "-") && !strings.HasPrefix(tok, "--") {
				if strings.ContainsRune(tok, 'r') {
					rec = true
				}
				if strings.ContainsRune(tok, 'f') {
					force = true
				}
			}
		}
		return rec && force
	case "remove-item", "ri":
		for _, tok := range fields[1:] {
			if tok == "-recurse" || tok == "-r" {
				return true
			}
		}
	case "rd", "rmdir":
		for _, tok := range fields[1:] {
			if tok == "/s" {
				return true
			}
		}
	case "del", "erase":
		var hasS, hasF bool
		for _, tok := range fields[1:] {
			if tok == "/s" {
				hasS = true
			} else if tok == "/f" {
				hasF = true
			}
		}
		return hasS && hasF
	case "git":
		sub, args := gitSubcommandAndArgs(fields)
		switch sub {
		case "push":
			for _, tok := range args {
				if tok == "-f" || tok == "--force" || strings.HasPrefix(tok, "--force-with-lease") || tok == "--force-if-includes" {
					return true
				}
				if len(tok) > 1 && tok[0] == '+' {
					return true
				}
			}
		case "clean":
			var hasF, hasD bool
			for _, tok := range args {
				if tok == "--force" {
					hasF = true
				} else if strings.HasPrefix(tok, "-") && !strings.HasPrefix(tok, "--") {
					if strings.ContainsRune(tok, 'f') {
						hasF = true
					}
					if strings.ContainsRune(tok, 'd') {
						hasD = true
					}
				}
			}
			return hasF && hasD
		case "reset":
			for _, tok := range args {
				if tok == "--hard" {
					return true
				}
			}
		case "checkout":
			for _, tok := range args {
				if tok == "--" {
					return true
				}
			}
		}
	}
	return false
}

func isShellSepAfterFD(b byte) bool {
	switch b {
	case ' ', '\t', '\r', '\n', ';', '|', '&', ')':
		return true
	}
	return false
}

func hasFileRedirectionOrSubst(cmd string) bool {
	inSingle, inDouble, escaped := false, false, false
	for i := 0; i < len(cmd); i++ {
		c := cmd[i]
		if escaped {
			escaped = false
			continue
		}
		if c == '\\' && !inSingle {
			escaped = true
			continue
		}
		if c == '\'' && !inDouble {
			inSingle = !inSingle
			continue
		}
		if c == '"' && !inSingle {
			inDouble = !inDouble
			continue
		}
		if !inSingle && ((c == '$' && i+1 < len(cmd) && cmd[i+1] == '(') || c == '`') {
			return true
		}
		if !inSingle && !inDouble && c == '<' && i+1 < len(cmd) && cmd[i+1] == '(' {
			return true
		}
		if !inSingle && !inDouble && c == '>' {
			// Permit harmless fd duplication like 2>&1 or 1>&2; block file redirections and >&1file.
			if i+2 < len(cmd) && cmd[i+1] == '&' && (cmd[i+2] == '1' || cmd[i+2] == '2') && (i+3 >= len(cmd) || isShellSepAfterFD(cmd[i+3])) {
				i += 2
				continue
			}
			return true
		}
	}
	return false
}

func isReadOnlyGitBranch(args []string) bool {
	expectValue := false
	for _, tok := range args {
		if expectValue {
			expectValue = false
			continue
		}
		if tok == "--" {
			return false
		}
		switch tok {
		case "-a", "--all", "-r", "--remotes", "-l", "--list", "-v", "-vv", "--verbose",
			"--show-current", "-q", "--quiet", "--no-color", "--no-column", "--no-abbrev",
			"--merged", "--no-merged", "--contains", "--no-contains":
			continue
		case "--points-at", "--format", "--sort", "--color", "--column", "--abbrev":
			expectValue = true
			continue
		}
		if strings.HasPrefix(tok, "--format=") || strings.HasPrefix(tok, "--sort=") ||
			strings.HasPrefix(tok, "--color=") || strings.HasPrefix(tok, "--column=") ||
			strings.HasPrefix(tok, "--abbrev=") || strings.HasPrefix(tok, "--contains=") ||
			strings.HasPrefix(tok, "--no-contains=") || strings.HasPrefix(tok, "--merged=") ||
			strings.HasPrefix(tok, "--no-merged=") || strings.HasPrefix(tok, "--points-at=") {
			continue
		}
		// Any mutating flag (-d, -D, -m, -M, -c, -C, --delete, --move, etc.) or
		// positional branch creation name is not read-only.
		return false
	}
	return true
}

func isReadOnlySubcommand(low string) bool {
	if hasFileRedirectionOrSubst(low) {
		return false
	}
	fields, ok := splitShellWords(low)
	if !ok {
		return false
	}
	if len(fields) == 0 {
		return true
	}
	switch fields[0] {
	case "rg":
		for _, tok := range fields[1:] {
			if tok == "--" {
				break
			}
			if tok == "--pre" || strings.HasPrefix(tok, "--pre=") {
				return false
			}
		}
		return true
	case "ls", "dir", "pwd", "get-location", "get-childitem", "get-content", "cat", "head", "tail", "grep", "findstr", "where", "which", "echo", "write-host", "select-string":
		return true
	case "git":
		if len(fields) >= 2 {
			switch fields[1] {
			case "status", "rev-parse":
				return true
			case "diff", "log", "show":
				for _, tok := range fields[2:] {
					if tok == "--output" || strings.HasPrefix(tok, "--output=") {
						return false
					}
				}
				return true
			case "branch":
				return isReadOnlyGitBranch(fields[2:])
			}
		}
	}
	return false
}

func isCodingPowerShellCommandFlag(tok string) bool {
	if len(tok) < 2 || (tok[0] != '-' && tok[0] != '/') {
		return false
	}
	rest := strings.ToLower(tok[1:])
	return rest != "" && strings.HasPrefix("command", rest)
}

func isCodingPowerShellEncodedFlag(tok string) bool {
	if len(tok) < 2 || (tok[0] != '-' && tok[0] != '/') {
		return false
	}
	rest := strings.ToLower(tok[1:])
	return rest == "e" || rest == "ec" || (len(rest) >= 2 && strings.HasPrefix("encodedcommand", rest))
}

func decodeCodingPowerShellEncoded(raw string) (string, bool) {
	cleaned := strings.TrimSpace(raw)
	if cleaned == "" || len(cleaned) > 128*1024 {
		return "", false
	}
	data, err := base64.StdEncoding.DecodeString(cleaned)
	if err != nil {
		data, err = base64.RawStdEncoding.DecodeString(cleaned)
		if err != nil {
			return "", false
		}
	}
	if len(data) < 2 || len(data)%2 != 0 {
		return "", false
	}
	u16 := make([]uint16, len(data)/2)
	for i := 0; i < len(u16); i++ {
		u16[i] = uint16(data[2*i]) | uint16(data[2*i+1])<<8
	}
	if len(u16) > 0 && u16[0] == 0xFEFF {
		u16 = u16[1:]
	}
	return string(utf16.Decode(u16)), true
}

func suggestedPrefix(sub string) string {
	fields := strings.Fields(strings.TrimSpace(sub))
	if len(fields) == 0 {
		return ""
	}
	cand := fields[0]
	if len(fields) >= 2 {
		cand = fields[0] + " " + fields[1]
	}
	if isDisallowedPrefixRule(normalizePrefix(cand)) {
		return ""
	}
	return cand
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
