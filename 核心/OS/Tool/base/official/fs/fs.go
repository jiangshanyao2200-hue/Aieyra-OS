// Package fstools provides zero-overhead, cross-platform Go-native coding tools
// (`read_file`, `grep_search`, `glob_files`, `edit_file`) designed for frontier
// cloud LLMs (GPT / Claude / Gemini). They eliminate Windows PowerShell quoting,
// encoding, and spawn-latency failures while enforcing 4-tier progressive match
// tolerance, omission-placeholder defense, CRLF/LF preservation, and actionable
// line-numbered errors.
package fstools

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

const (
	DefaultReadLines    = 250
	MaxReadLines        = 1500
	MaxLineRunes        = 2000
	MaxReadBytes        = 48 << 10
	MaxGrepMatches      = 120
	MaxGlobResults      = 200
	MaxEditableFileSize = 8 << 20 // 8 MiB
)

// ToolNames lists all native FS/Edit coding tools owned by this package.
var ToolNames = []string{"read_file", "grep_search", "glob_files", "edit_file"}

func IsTool(name string) bool {
	switch name {
	case "read_file", "grep_search", "glob_files", "edit_file":
		return true
	}
	return false
}

func IsReadOnly(name string) bool {
	switch name {
	case "read_file", "grep_search", "glob_files":
		return true
	}
	return false
}

// Definitions returns compact, high-signal schemas optimized for maximum
// tool-call accuracy and minimal prompt-token overhead across GPT, Claude,
// Gemini, and OpenAI-compatible Chat models.
func Definitions() []protocol.ToolDefinition {
	return []protocol.ToolDefinition{
		{
			Type:        "function",
			Name:        "read_file",
			Description: "Read a text file with 1-based line numbers (fast, parallel-safe). Supports line ranges; binary files return an error.",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"path":       map[string]any{"type": "string", "description": "File path (relative or absolute)."},
					"start_line": map[string]any{"type": "integer", "description": "1-based start line (default 1)."},
					"end_line":   map[string]any{"type": "integer", "description": "1-based end line (default start_line+249)."},
				},
				"required":             []string{"path"},
				"additionalProperties": false,
			},
		},
		{
			Type:        "function",
			Name:        "grep_search",
			Description: "Search text/regex across workspace files (skips .git/node_modules, parallel-safe). Use before read_file to find exact lines.",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"query":          map[string]any{"type": "string", "description": "Text or RE2 regex to search."},
					"path":           map[string]any{"type": "string", "description": "File or directory (default root)."},
					"include":        map[string]any{"type": "string", "description": "Filename glob, e.g. '*.go'."},
					"regex":          map[string]any{"type": "boolean", "description": "Regex mode (default false)."},
					"case_sensitive": map[string]any{"type": "boolean", "description": "Case-sensitive (default false)."},
					"context_lines":  map[string]any{"type": "integer", "description": "Optional surrounding context lines per match (0..3)."},
					"max_results":    map[string]any{"type": "integer", "description": "Max matches (default 60, cap 120)."},
				},
				"required":             []string{"query"},
				"additionalProperties": false,
			},
		},
		{
			Type:        "function",
			Name:        "glob_files",
			Description: "Find files by glob pattern (supports '**', sorted newest-first, skips .git/node_modules, parallel-safe).",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"pattern":     map[string]any{"type": "string", "description": "Glob pattern, e.g. '**/*.go' or '*'."},
					"path":        map[string]any{"type": "string", "description": "Base directory (default root)."},
					"max_results": map[string]any{"type": "integer", "description": "Max paths (default 100, cap 200)."},
				},
				"required":             []string{"pattern"},
				"additionalProperties": false,
			},
		},
		{
			Type:        "function",
			Name:        "edit_file",
			Description: "Edit an existing file with exact, indent, whitespace or fuzzy matching. Recognized syntax errors block publication. To create a file, explicitly pass create=true and an empty old_string.",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"path":        map[string]any{"type": "string", "description": "Target file path."},
					"old_string":  map[string]any{"type": "string", "description": "Snippet to replace (2-3 context lines); empty only with create=true."},
					"new_string":  map[string]any{"type": "string", "description": "Complete replacement text (no '...' placeholders)."},
					"replace_all": map[string]any{"type": "boolean", "description": "Replace all occurrences (default false)."},
					"create":      map[string]any{"type": "boolean", "description": "Create file if missing (default false)."},
				},
				"required":             []string{"path", "new_string"},
				"additionalProperties": false,
			},
		},
	}
}

type ErrorDetail struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Hint    string `json:"hint,omitempty"`
}

type ReadResult struct {
	OK         bool         `json:"ok"`
	Path       string       `json:"path"`
	TotalLines int          `json:"total_lines,omitempty"`
	StartLine  int          `json:"start_line,omitempty"`
	EndLine    int          `json:"end_line,omitempty"`
	Truncated  bool         `json:"truncated,omitempty"`
	Content    string       `json:"content,omitempty"`
	LineEnding string       `json:"line_ending,omitempty"`
	Error      *ErrorDetail `json:"error,omitempty"`
}

type GrepMatch struct {
	Path    string `json:"path"`
	Line    int    `json:"line"`
	Text    string `json:"text"`
	Context string `json:"context,omitempty"`
}

type GrepResult struct {
	OK        bool         `json:"ok"`
	Query     string       `json:"query"`
	BasePath  string       `json:"path,omitempty"`
	Matches   []GrepMatch  `json:"matches,omitempty"`
	Total     int          `json:"total"`
	Truncated bool         `json:"truncated,omitempty"`
	Error     *ErrorDetail `json:"error,omitempty"`
}

type GlobResult struct {
	OK        bool         `json:"ok"`
	Pattern   string       `json:"pattern"`
	BasePath  string       `json:"path,omitempty"`
	Files     []string     `json:"files,omitempty"`
	Total     int          `json:"total"`
	Truncated bool         `json:"truncated,omitempty"`
	Error     *ErrorDetail `json:"error,omitempty"`
}

type EditResult struct {
	OK           bool               `json:"ok"`
	Path         string             `json:"path"`
	Action       string             `json:"action,omitempty"` // created | edited
	MatchTier    string             `json:"match_tier,omitempty"`
	Replacements int                `json:"replacements,omitempty"`
	AddedLines   int                `json:"added_lines,omitempty"`
	RemovedLines int                `json:"removed_lines,omitempty"`
	StartLine    int                `json:"start_line,omitempty"`
	EndLine      int                `json:"end_line,omitempty"`
	SyntaxCheck  *SyntaxCheckResult `json:"syntax_check,omitempty"`
	NearestLines string             `json:"nearest_lines,omitempty"`
	Error        *ErrorDetail       `json:"error,omitempty"`
}

var pathLocks sync.Map

func lockPath(abs string) func() {
	key := strings.ToLower(filepath.Clean(abs))
	v, _ := pathLocks.LoadOrStore(key, &sync.Mutex{})
	mu := v.(*sync.Mutex)
	mu.Lock()
	return mu.Unlock
}

func resolvePath(root, raw string, relocate func(string) string) (string, error) {
	p := strings.TrimSpace(raw)
	if p == "" {
		return "", fmt.Errorf("path 不能为空")
	}
	if strings.ContainsRune(p, 0) {
		return "", fmt.Errorf("path 不能包含 NUL 字符")
	}
	if relocate != nil {
		p = relocate(p)
	}
	if !filepath.IsAbs(p) {
		p = filepath.Join(root, p)
	}
	return filepath.Abs(p)
}

func Execute(ctx context.Context, root string, call protocol.ToolCall, relocate func(string) string) any {
	if ctx.Err() != nil {
		return map[string]any{"ok": false, "error": ErrorDetail{Code: "cancelled", Message: "操作已取消"}}
	}
	switch call.Function.Name {
	case "read_file":
		return executeRead(root, call.Function.Arguments, relocate)
	case "grep_search":
		return executeGrep(ctx, root, call.Function.Arguments, relocate)
	case "glob_files":
		return executeGlob(ctx, root, call.Function.Arguments, relocate)
	case "edit_file":
		return executeEdit(ctx, root, call.Function.Arguments, relocate)
	default:
		return map[string]any{"ok": false, "error": ErrorDetail{Code: "unknown_tool", Message: "未知文件工具: " + call.Function.Name}}
	}
}

func executeRead(root, rawArgs string, relocate func(string) string) ReadResult {
	var args struct {
		Path      string `json:"path"`
		FilePath  string `json:"file_path"`
		StartLine int    `json:"start_line"`
		EndLine   int    `json:"end_line"`
		Offset    int    `json:"offset"`
		Limit     int    `json:"limit"`
	}
	if err := json.Unmarshal([]byte(rawArgs), &args); err != nil {
		return ReadResult{OK: false, Error: &ErrorDetail{Code: "invalid_arguments", Message: err.Error(), Hint: `示例: {"path":"main.go","start_line":1,"end_line":120}`}}
	}
	// Ergonomic alias support for Claude/Gemini/Codex muscle memory:
	// accept `file_path` -> `path`, and `offset`/`limit` -> `start_line`/`end_line`.
	if strings.TrimSpace(args.Path) == "" && strings.TrimSpace(args.FilePath) != "" {
		args.Path = args.FilePath
	}
	if args.StartLine <= 0 && args.Offset > 0 {
		args.StartLine = args.Offset
	}
	if args.EndLine <= 0 && args.Limit > 0 {
		s := args.StartLine
		if s < 1 {
			s = 1
		}
		args.EndLine = s + args.Limit - 1
	}
	abs, err := resolvePath(root, args.Path, relocate)
	if err != nil {
		return ReadResult{OK: false, Path: args.Path, Error: &ErrorDetail{Code: "invalid_path", Message: err.Error()}}
	}
	info, err := os.Stat(abs)
	if err != nil {
		return ReadResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "not_found", Message: err.Error(), Hint: "请先用 glob_files 确认准确路径"}}
	}
	if info.IsDir() {
		return ReadResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "is_directory", Message: "目标是目录而非文件", Hint: "请改用 glob_files 列出目录内容"}}
	}
	if info.Size() > MaxEditableFileSize {
		return ReadResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "file_too_large", Message: fmt.Sprintf("文件过大 (%d bytes > %d bytes)", info.Size(), MaxEditableFileSize), Hint: "请用 grep_search 定位后再读取特定片段"}}
	}
	data, err := os.ReadFile(abs)
	if err != nil {
		return ReadResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "read_failed", Message: err.Error()}}
	}
	if isLikelyBinary(data) {
		return ReadResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "binary_file", Message: "检测到二进制文件，无法作为文本读取", Hint: "图片请用 view_image，其它二进制请用终端工具检查"}}
	}
	lineEnding := "lf"
	if bytes.Contains(data, []byte("\r\n")) {
		lineEnding = "crlf"
	}
	text := strings.ReplaceAll(string(data), "\r\n", "\n")
	lines := strings.Split(text, "\n")
	if len(lines) > 0 && lines[len(lines)-1] == "" {
		lines = lines[:len(lines)-1]
	}
	total := len(lines)
	start := args.StartLine
	if start < 1 {
		start = 1
	}
	if total == 0 {
		return ReadResult{OK: true, Path: abs, TotalLines: 0, StartLine: 1, EndLine: 0, LineEnding: lineEnding, Content: ""}
	}
	if start > total {
		return ReadResult{OK: false, Path: abs, TotalLines: total, Error: &ErrorDetail{Code: "out_of_range", Message: fmt.Sprintf("start_line=%d 超出文件总行数 %d", start, total), Hint: fmt.Sprintf("有效范围: 1..%d", total)}}
	}
	end := args.EndLine
	if end < start {
		end = min(total, start+DefaultReadLines-1)
	}
	if end-start+1 > MaxReadLines {
		end = start + MaxReadLines - 1
	}
	if end > total {
		end = total
	}
	var b strings.Builder
	truncated := end < total
	actualEnd := start - 1
	for i := start; i <= end; i++ {
		line := lines[i-1]
		if utf8.RuneCountInString(line) > MaxLineRunes {
			runes := []rune(line)
			line = string(runes[:MaxLineRunes]) + fmt.Sprintf(" ... [truncated %d chars]", len(runes)-MaxLineRunes)
		}
		entry := fmt.Sprintf("%d: %s\n", i, line)
		if b.Len()+len(entry) > MaxReadBytes && i > start {
			truncated = true
			break
		}
		b.WriteString(entry)
		actualEnd = i
	}
	return ReadResult{
		OK:         true,
		Path:       abs,
		TotalLines: total,
		StartLine:  start,
		EndLine:    actualEnd,
		Truncated:  truncated,
		LineEnding: lineEnding,
		Content:    b.String(),
	}
}

func shouldSkipDir(name string) bool {
	switch name {
	case ".git", "node_modules", ".next", "dist", "build", "__pycache__", ".venv", "venv", ".idea", ".vscode", ".cache", "target":
		return true
	}
	return false
}

func isLikelyBinary(b []byte) bool {
	check := b
	if len(check) > 4096 {
		check = check[:4096]
	}
	if bytes.IndexByte(check, 0) >= 0 {
		return true
	}
	return !utf8.Valid(check) && len(check) > 64 && nonPrintableRatio(check) > 0.30
}

func nonPrintableRatio(b []byte) float64 {
	bad := 0
	for _, c := range b {
		if c < 9 || (c > 13 && c < 32) {
			bad++
		}
	}
	return float64(bad) / float64(max(1, len(b)))
}

func executeGrep(ctx context.Context, root, rawArgs string, relocate func(string) string) GrepResult {
	var args struct {
		Query         string `json:"query"`
		Pattern       string `json:"pattern"`
		Path          string `json:"path"`
		Include       string `json:"include"`
		Regex         bool   `json:"regex"`
		CaseSensitive bool   `json:"case_sensitive"`
		ContextLines  int    `json:"context_lines"`
		MaxResults    int    `json:"max_results"`
	}
	if err := json.Unmarshal([]byte(rawArgs), &args); err != nil {
		return GrepResult{OK: false, Error: &ErrorDetail{Code: "invalid_arguments", Message: err.Error()}}
	}
	// Accept Claude/ripgrep alias `pattern` -> `query` without failing the call.
	if args.Query == "" && args.Pattern != "" {
		args.Query = args.Pattern
	}
	if args.Query == "" {
		return GrepResult{OK: false, Error: &ErrorDetail{Code: "invalid_arguments", Message: "query 不能为空"}}
	}
	ctxLines := args.ContextLines
	if ctxLines < 0 {
		ctxLines = 0
	}
	if ctxLines > 3 {
		ctxLines = 3
	}
	base := root
	if strings.TrimSpace(args.Path) != "" {
		var err error
		base, err = resolvePath(root, args.Path, relocate)
		if err != nil {
			return GrepResult{OK: false, Query: args.Query, Error: &ErrorDetail{Code: "invalid_path", Message: err.Error()}}
		}
	}
	limit := args.MaxResults
	if limit <= 0 {
		limit = 60
	}
	if limit > MaxGrepMatches {
		limit = MaxGrepMatches
	}
	var re *regexp.Regexp
	if args.Regex {
		pat := args.Query
		if !args.CaseSensitive {
			pat = "(?i)" + pat
		}
		var err error
		re, err = regexp.Compile(pat)
		if err != nil {
			return GrepResult{OK: false, Query: args.Query, BasePath: base, Error: &ErrorDetail{Code: "invalid_regex", Message: err.Error(), Hint: "如需字面量匹配，请将 regex 设为 false"}}
		}
	}
	needle := args.Query
	if !args.CaseSensitive {
		needle = strings.ToLower(needle)
	}

	var matches []GrepMatch
	truncated := false
	scanFile := func(p string) {
		if truncated || ctx.Err() != nil {
			return
		}
		if args.Include != "" {
			ok, _ := filepath.Match(args.Include, filepath.Base(p))
			if !ok {
				return
			}
		}
		info, err := os.Stat(p)
		if err != nil || info.IsDir() || info.Size() > 2<<20 {
			return
		}
		data, err := os.ReadFile(p)
		if err != nil || isLikelyBinary(data) {
			return
		}
		rel, err := filepath.Rel(root, p)
		if err != nil || strings.HasPrefix(rel, "..") {
			rel = p
		}
		rel = filepath.ToSlash(rel)
		lines := strings.Split(strings.ReplaceAll(string(data), "\r\n", "\n"), "\n")
		for idx, line := range lines {
			matched := false
			if re != nil {
				matched = re.MatchString(line)
			} else if args.CaseSensitive {
				matched = strings.Contains(line, needle)
			} else {
				matched = strings.Contains(strings.ToLower(line), needle)
			}
			if !matched {
				continue
			}
			text := strings.TrimRight(line, "\r")
			if utf8.RuneCountInString(text) > 300 {
				text = string([]rune(text)[:300]) + "…"
			}
			var ctxSnippet string
			if ctxLines > 0 {
				lo := max(0, idx-ctxLines)
				hi := min(len(lines)-1, idx+ctxLines)
				var cb strings.Builder
				for k := lo; k <= hi; k++ {
					l := strings.TrimRight(lines[k], "\r")
					if utf8.RuneCountInString(l) > 200 {
						l = string([]rune(l)[:200]) + "…"
					}
					if k > lo {
						cb.WriteByte('\n')
					}
					fmt.Fprintf(&cb, "%d: %s", k+1, l)
				}
				ctxSnippet = cb.String()
			}
			matches = append(matches, GrepMatch{Path: rel, Line: idx + 1, Text: text, Context: ctxSnippet})
			if len(matches) >= limit {
				truncated = true
				return
			}
		}
	}

	info, err := os.Stat(base)
	if err != nil {
		return GrepResult{OK: false, Query: args.Query, BasePath: base, Error: &ErrorDetail{Code: "not_found", Message: err.Error()}}
	}
	if !info.IsDir() {
		scanFile(base)
	} else {
		_ = filepath.WalkDir(base, func(p string, d fs.DirEntry, err error) error {
			if err != nil {
				return nil
			}
			if ctx.Err() != nil || truncated {
				return filepath.SkipAll
			}
			if d.IsDir() {
				if p != base && shouldSkipDir(d.Name()) {
					return filepath.SkipDir
				}
				return nil
			}
			scanFile(p)
			return nil
		})
	}
	return GrepResult{OK: true, Query: args.Query, BasePath: base, Matches: matches, Total: len(matches), Truncated: truncated}
}

func executeGlob(ctx context.Context, root, rawArgs string, relocate func(string) string) GlobResult {
	var args struct {
		Pattern    string `json:"pattern"`
		Path       string `json:"path"`
		Dir        string `json:"dir"`
		MaxResults int    `json:"max_results"`
	}
	if err := json.Unmarshal([]byte(rawArgs), &args); err != nil {
		return GlobResult{OK: false, Error: &ErrorDetail{Code: "invalid_arguments", Message: err.Error()}}
	}
	if strings.TrimSpace(args.Path) == "" && strings.TrimSpace(args.Dir) != "" {
		args.Path = args.Dir
	}
	pat := filepath.ToSlash(strings.TrimSpace(args.Pattern))
	if pat == "" {
		pat = "**/*"
	}
	base := root
	if strings.TrimSpace(args.Path) != "" {
		var err error
		base, err = resolvePath(root, args.Path, relocate)
		if err != nil {
			return GlobResult{OK: false, Pattern: pat, Error: &ErrorDetail{Code: "invalid_path", Message: err.Error()}}
		}
	}
	limit := args.MaxResults
	if limit <= 0 {
		limit = 100
	}
	if limit > MaxGlobResults {
		limit = MaxGlobResults
	}
	type item struct {
		rel   string
		mtime int64
	}
	var found []item
	_ = filepath.WalkDir(base, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if ctx.Err() != nil {
			return filepath.SkipAll
		}
		if d.IsDir() {
			if p != base && shouldSkipDir(d.Name()) {
				return filepath.SkipDir
			}
			return nil
		}
		rel, err := filepath.Rel(base, p)
		if err != nil {
			return nil
		}
		relSlash := filepath.ToSlash(rel)
		if matchGlob(pat, relSlash) {
			var mt int64
			if info, e := d.Info(); e == nil {
				mt = info.ModTime().UnixNano()
			}
			found = append(found, item{rel: relSlash, mtime: mt})
		}
		return nil
	})
	sort.Slice(found, func(i, j int) bool {
		if found[i].mtime != found[j].mtime {
			return found[i].mtime > found[j].mtime
		}
		return found[i].rel < found[j].rel
	})
	truncated := len(found) > limit
	if truncated {
		found = found[:limit]
	}
	files := make([]string, len(found))
	for i, it := range found {
		files[i] = it.rel
	}
	return GlobResult{OK: true, Pattern: pat, BasePath: base, Files: files, Total: len(files), Truncated: truncated}
}

// matchGlob supports standard '*' / '?' plus recursive '**' path wildcards.
func matchGlob(pattern, target string) bool {
	if !strings.Contains(pattern, "**") {
		if ok, _ := filepath.Match(pattern, target); ok {
			return true
		}
		if !strings.Contains(pattern, "/") {
			ok, _ := filepath.Match(pattern, filepath.Base(target))
			return ok
		}
		return false
	}
	var b strings.Builder
	b.WriteString("^")
	for i := 0; i < len(pattern); i++ {
		if i+1 < len(pattern) && pattern[i] == '*' && pattern[i+1] == '*' {
			if i+2 < len(pattern) && pattern[i+2] == '/' {
				b.WriteString("(?:.*/)?")
				i += 2
			} else {
				b.WriteString(".*")
				i++
			}
			continue
		}
		switch pattern[i] {
		case '*':
			b.WriteString("[^/]*")
		case '?':
			b.WriteString("[^/]")
		default:
			b.WriteString(regexp.QuoteMeta(string(pattern[i])))
		}
	}
	b.WriteString("$")
	re, err := regexp.Compile(b.String())
	if err != nil {
		return false
	}
	return re.MatchString(target)
}
