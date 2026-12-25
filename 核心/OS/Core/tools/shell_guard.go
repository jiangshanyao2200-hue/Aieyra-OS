// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: shellVariable; rawDisk; CatastrophicCommand; CatastrophicCommandWithEnv; inspectCatastrophic; expandShellPath; guardPath; dangerousDeleteTarget; shellStatements
// Impact: python -B scripts/code-atlas.py show Core/tools/shell_guard.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package tools

// 这是明确灾难目标的误操作保护，不是通用脚本沙箱。未识别的正常命令直接放行。
import (
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/aieyra/aieyra-os/CORE/platform"
)

var shellVariable = regexp.MustCompile(`\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$(?:env:)?([A-Za-z_][A-Za-z0-9_]*)|%([A-Za-z_][A-Za-z0-9_]*)%`)
var rawDisk = regexp.MustCompile(`(?i)^(?:/dev/(?:sd[a-z]|hd[a-z]|vd[a-z]|nvme[0-9]+n[0-9]+|r?disk[0-9]+)(?:p?[0-9]+)?|//[.?]/physicaldrive[0-9]+)$`)

func CatastrophicCommand(command, cwd, workspace string) string {
	return inspectCatastrophic(command, cwd, workspace, map[string]string{}, 0)
}

// CatastrophicCommandWithEnv checks the prepared execution environment.
func CatastrophicCommandWithEnv(command, cwd, workspace string, vars map[string]string) string {
	// 内联赋值只能影响本次判定，不改写准备交给 Shell 的环境。
	local := make(map[string]string, len(vars))
	for key, value := range vars {
		local[strings.ToLower(key)] = value
	}
	return inspectCatastrophic(command, cwd, workspace, local, 0)
}

func cloneVars(vars map[string]string) map[string]string {
	out := make(map[string]string, len(vars))
	for k, v := range vars {
		out[k] = v
	}
	return out
}

func isPosixShellCmdFlag(w string) bool {
	if len(w) < 2 || w[0] != '-' || w[1] == '-' {
		return false
	}
	hasC := false
	for _, r := range w[1:] {
		if !(r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z') {
			return false
		}
		if r == 'c' {
			hasC = true
		}
	}
	return hasC
}

func hasDryRunFlag(name string, args []string) bool {
	for _, arg := range args {
		if arg == "--" {
			return false
		}
		switch name {
		case "sh", "bash", "zsh":
			if isPosixShellCmdFlag(arg) {
				return false
			}
		case "pwsh", "powershell":
			if strings.EqualFold(arg, "-command") || strings.EqualFold(arg, "-c") {
				return false
			}
		case "cmd":
			if strings.EqualFold(arg, "/c") {
				return false
			}
		case "wsl":
			if arg == "--exec" || arg == "-e" {
				return false
			}
		}
		switch strings.ToLower(arg) {
		case "-whatif", "--help", "/?", "-?":
			return true
		}
	}
	return false
}

func extractCommandSubstitutions(command string) []string {
	var out []string
	var quote rune
	for i := 0; i < len(command); i++ {
		ch := command[i]
		if quote == '\'' {
			if ch == '\'' {
				quote = 0
			}
			continue
		}
		if ch == '\\' && i+1 < len(command) {
			next := command[i+1]
			if next == '$' || next == '`' || next == '"' || next == '\\' {
				i++
				continue
			}
		}
		if ch == '"' {
			if quote == '"' {
				quote = 0
			} else {
				quote = '"'
			}
			continue
		}
		if quote == 0 && ch == '\'' {
			quote = '\''
			continue
		}
		if ch == '$' && i+1 < len(command) && command[i+1] == '(' {
			start := i + 2
			depth := 1
			var innerQuote rune
			j := start
			for ; j < len(command) && depth > 0; j++ {
				c := command[j]
				if innerQuote == '\'' {
					if c == '\'' {
						innerQuote = 0
					}
					continue
				}
				if c == '\\' && j+1 < len(command) {
					next := command[j+1]
					if next == '$' || next == '`' || next == '"' || next == '\\' || next == ')' || next == '(' {
						j++
						continue
					}
				}
				if c == '"' {
					if innerQuote == '"' {
						innerQuote = 0
					} else {
						innerQuote = '"'
					}
					continue
				}
				if innerQuote == 0 && c == '\'' {
					innerQuote = '\''
					continue
				}
				if innerQuote == 0 {
					if c == '(' {
						depth++
					} else if c == ')' {
						depth--
						if depth == 0 {
							break
						}
					}
				}
			}
			if depth == 0 && j > start {
				out = append(out, command[start:j])
				i = j
			}
			continue
		}
		if ch == '`' {
			start := i + 1
			j := start
			for ; j < len(command); j++ {
				if command[j] == '\\' && j+1 < len(command) && (command[j+1] == '`' || command[j+1] == '\\' || command[j+1] == '$') {
					j++
					continue
				}
				if command[j] == '`' {
					break
				}
			}
			if j < len(command) && j > start {
				out = append(out, command[start:j])
				i = j
			}
		}
	}
	return out
}

func inspectCatastrophic(command, cwd, workspace string, vars map[string]string, depth int) string {
	if depth > 6 {
		return ""
	}
	compact := strings.Join(strings.Fields(command), "")
	if strings.Contains(compact, ":(){:|:&};:") {
		return "拒绝明确的无限进程自复制命令"
	}
	for _, stmt := range shellStatements(command) {
		words := stmt.words
		if len(words) == 0 {
			continue
		}
		stmtVars := cloneVars(vars)
		seqPropagates := stmt.sep == ";" || stmt.sep == "\n" || stmt.sep == "&&"
		for len(words) > 0 {
			k, v, ok := strings.Cut(words[0], "=")
			if !ok || strings.HasPrefix(k, "-") || strings.ContainsAny(k, "/\\ ") {
				break
			}
			val := expandShellPath(v, stmtVars)
			key := strings.ToLower(strings.TrimPrefix(k, "$"))
			stmtVars[key] = val
			if seqPropagates {
				vars[key] = val
			}
			words = words[1:]
		}
		for _, sub := range extractCommandSubstitutions(stmt.raw) {
			if reason := inspectCatastrophic(sub, cwd, workspace, cloneVars(stmtVars), depth+1); reason != "" {
				return reason
			}
		}
		if len(words) == 0 {
			continue
		}
		name := platform.ShellWordName(words[0])
		for len(words) > 1 {
			if name == "env" || name == "sudo" || name == "command" || name == "exec" || name == "nohup" || name == "call" || name == "busybox" {
				words = words[1:]
			} else if k, v, ok := strings.Cut(words[0], "="); ok && !strings.ContainsAny(k, "/\\ ") {
				stmtVars[strings.ToLower(strings.TrimPrefix(k, "$"))] = expandShellPath(v, stmtVars)
				words = words[1:]
			} else {
				break
			}
			name = platform.ShellWordName(words[0])
		}
		if hasDryRunFlag(name, words[1:]) {
			continue
		}
		if (name == "cd" || name == "set-location" || name == "sl" || name == "pushd") && len(words) > 1 {
			// Pipeline (`|`), fallback (`||`) and background (`&`) run in subshells or on failure;
			// only sequential `;`, newline, or `&&` safely change subsequent cwd.
			if seqPropagates {
				target := expandShellPath(words[len(words)-1], stmtVars)
				if !strings.ContainsAny(target, "$%") {
					if !filepath.IsAbs(target) {
						target = filepath.Join(cwd, target)
					}
					cwd = filepath.Clean(target)
				}
			}
			continue
		}
		if name == "wsl" {
			for i, word := range words[1:] {
				if word == "--exec" || word == "-e" || word == "--" {
					if reason := inspectCatastrophic(strings.Join(words[i+2:], " "), cwd, workspace, cloneVars(stmtVars), depth+1); reason != "" {
						return reason
					}
					break
				}
			}
		}
		if name == "bash" || name == "sh" || name == "zsh" {
			for i, w := range words[1:] {
				if w == "--" {
					break
				}
				if isPosixShellCmdFlag(w) && i+2 < len(words) {
					// For POSIX shells, only the immediate argument after -c/-ec/-euc is the script body;
					// subsequent tokens are positional $0/$1/... and must not alter dry-run detection.
					if reason := inspectCatastrophic(words[i+2], cwd, workspace, cloneVars(stmtVars), depth+1); reason != "" {
						return reason
					}
					break
				}
			}
		}
		if name == "pwsh" || name == "powershell" || name == "cmd" {
			for i, w := range words[1:] {
				if (strings.EqualFold(w, "-c") || strings.EqualFold(w, "-command") || strings.EqualFold(w, "/c")) && i+2 < len(words) {
					if reason := inspectCatastrophic(strings.Join(words[i+2:], " "), cwd, workspace, cloneVars(stmtVars), depth+1); reason != "" {
						return reason
					}
					break
				}
			}
		}
		if name == "format-volume" || name == "clear-disk" || name == "initialize-disk" || name == "mkfs" || strings.HasPrefix(name, "mkfs.") {
			return "拒绝格式化或重建磁盘/文件系统的命令"
		}
		if name == "format" && len(words) > 1 && regexp.MustCompile(`(?i)^[a-z]:/?$`).MatchString(strings.ReplaceAll(words[1], "\\", "/")) {
			return "拒绝格式化磁盘分区的命令"
		}
		if name == "diskpart" && strings.Contains(strings.ToLower(command), "clean") {
			return "拒绝清空磁盘分区表的命令"
		}
		if name == "dd" || name == "shred" || name == "wipefs" {
			for _, w := range words[1:] {
				w = expandShellPath(strings.TrimPrefix(w, "of="), stmtVars)
				if rawDisk.MatchString(strings.ReplaceAll(w, "\\", "/")) {
					return "拒绝覆盖原始磁盘或分区设备"
				}
			}
		}
		if name != "rm" && name != "rmdir" && name != "rd" && name != "del" && name != "erase" && name != "remove-item" && name != "ri" {
			continue
		}
		afterEndOfOpts := false
		for _, arg := range words[1:] {
			lower := strings.ToLower(arg)
			if !afterEndOfOpts {
				if arg == "--" {
					afterEndOfOpts = true
					continue
				}
				if (name == "remove-item" || name == "ri") && (strings.HasPrefix(lower, "-path:") || strings.HasPrefix(lower, "-literalpath:")) {
					_, arg, _ = strings.Cut(arg, ":")
				} else if (name == "remove-item" || name == "ri") && (strings.HasPrefix(lower, "-path=") || strings.HasPrefix(lower, "-literalpath=")) {
					_, arg, _ = strings.Cut(arg, "=")
				} else if strings.HasPrefix(arg, "-") || lower == "/s" || lower == "/q" || lower == "/f" || lower == "/a" {
					continue
				}
			}
			for _, target := range strings.Split(arg, ",") {
				target = expandShellPath(target, stmtVars)
				if strings.ContainsAny(target, "$%") {
					continue
				}
				if dangerousDeleteTarget(target, cwd, workspace, stmtVars) {
					return "拒绝递归/批量删除受保护的大范围目标：" + target
				}
			}
		}
	}
	return ""
}

func expandShellPath(s string, vars map[string]string) string {
	s = strings.Trim(s, "\"'")
	if s == "~" || strings.HasPrefix(s, "~/") || strings.HasPrefix(s, "~\\") {
		if h, e := os.UserHomeDir(); e == nil {
			s = h + s[1:]
		}
	}
	return shellVariable.ReplaceAllStringFunc(s, func(match string) string {
		parts := shellVariable.FindStringSubmatch(match)
		key := ""
		for _, p := range parts[1:] {
			if p != "" {
				key = p
				break
			}
		}
		if v, ok := vars[strings.ToLower(key)]; ok {
			return v
		}
		if v, ok := os.LookupEnv(key); ok {
			return v
		}
		if strings.EqualFold(key, "HOME") || strings.EqualFold(key, "USERPROFILE") {
			h, _ := os.UserHomeDir()
			return h
		}
		return match
	})
}

func guardPath(p, cwd string) string {
	p = strings.ReplaceAll(p, "\\", "/")
	if p == "" {
		return ""
	}
	if !strings.HasPrefix(p, "/") && !(len(p) >= 2 && p[1] == ':') {
		p = strings.ReplaceAll(cwd, "\\", "/") + "/" + p
	}
	return strings.ToLower(strings.TrimSuffix(path.Clean(p), "/"))
}

func dangerousDeleteTarget(target, cwd, workspace string, vars map[string]string) bool {
	if target == "" {
		return false
	}
	// 只把覆盖整个目录的通配符当作父目录；*.tmp、*/build 这类定向清理不能误拦。
	wild := strings.IndexAny(target, "*?[")
	if wild >= 0 {
		pattern := strings.ReplaceAll(target[wild:], "\\", "/")
		for _, part := range strings.Split(strings.Trim(pattern, "/"), "/") {
			if part != "*" && part != "**" && part != "*.*" {
				return false
			}
		}
		target = target[:wild]
		if target != "" && !strings.HasSuffix(target, "/") && !strings.HasSuffix(target, "\\") {
			return false
		}
	}
	if target == "" {
		target = "."
	}
	requested := guardPath(target, cwd)
	native := target
	if !filepath.IsAbs(native) {
		native = filepath.Join(cwd, native)
	}
	if resolved, err := filepath.EvalSymlinks(native); err == nil {
		target = resolved
	}
	p := guardPath(target, cwd)
	if p == "" || p == "." || p == "/" || len(p) == 2 && p[1] == ':' {
		return true
	}
	if regexp.MustCompile(`^/mnt/[a-z]$`).MatchString(p) {
		return true
	}
	h, _ := os.UserHomeDir()
	// Windows 用户目录、Shell 的 HOME 及单次任务目录可能互不相同。
	// 同时保护原路径和解析后的目标，保持定向清理子目录可用。
	protected := []string{
		workspace, h, os.Getenv("HOME"), os.Getenv("USERPROFILE"), vars["home"], vars["userprofile"],
		"/etc", "/usr", "/bin", "/sbin", "/boot", "/var", "/home", "/users",
		"C:/Windows", "C:/Users", "C:/Program Files", "C:/Program Files (x86)", os.Getenv("SystemRoot"),
	}
	for _, base := range protected {
		if base == "" {
			continue
		}
		b := guardPath(base, cwd)
		if p == b || strings.HasPrefix(b, p+"/") || requested == b || strings.HasPrefix(b, requested+"/") {
			return true
		}
	}
	return false
}

type shellStatement struct {
	words []string
	raw   string
	sep   string
}

// 只分割真正位于引号和命令替换外的命令边界，echo "rm -rf /" 不能被当成删除执行。
func shellStatements(command string) []shellStatement {
	var out []shellStatement
	var words []string
	var word strings.Builder
	var quote rune
	parenDepth := 0
	inBacktick := false
	stmtStart := 0
	flushWord := func() {
		if word.Len() > 0 {
			words = append(words, word.String())
			word.Reset()
		}
	}
	flushStatement := func(end int, sep string) {
		flushWord()
		if len(words) > 0 {
			out = append(out, shellStatement{words: words, raw: command[stmtStart:end], sep: sep})
			words = nil
		}
	}
	for i := 0; i < len(command); i++ {
		ch := command[i]
		if quote != 0 {
			if quote == '"' && ch == '\\' && i+1 < len(command) && (command[i+1] == '"' || command[i+1] == '\\' || command[i+1] == '$' || command[i+1] == '`') {
				word.WriteByte(command[i+1])
				i++
				continue
			}
			if rune(ch) == quote {
				quote = 0
			} else {
				word.WriteByte(ch)
			}
			continue
		}
		if inBacktick {
			word.WriteByte(ch)
			if ch == '\\' && i+1 < len(command) && (command[i+1] == '`' || command[i+1] == '\\') {
				i++
				word.WriteByte(command[i])
			} else if ch == '`' {
				inBacktick = false
			}
			continue
		}
		if parenDepth > 0 {
			word.WriteByte(ch)
			if ch == '(' {
				parenDepth++
			} else if ch == ')' {
				parenDepth--
			}
			continue
		}
		if ch == '$' && i+1 < len(command) && command[i+1] == '(' {
			parenDepth = 1
			word.WriteString("$(")
			i++
			continue
		}
		if ch == '`' {
			inBacktick = true
			word.WriteByte(ch)
			continue
		}
		switch ch {
		case '\'', '"':
			quote = rune(ch)
		case ';', '\n':
			flushStatement(i, string(ch))
			stmtStart = i + 1
		case '|', '&':
			sep := string(ch)
			next := i + 1
			if next < len(command) && command[next] == ch {
				sep = command[i : i+2]
				i++
			}
			flushStatement(next-1, sep)
			stmtStart = i + 1
		case ' ', '\t', '\r':
			flushWord()
		default:
			word.WriteByte(ch)
		}
	}
	flushStatement(len(command), "")
	return out
}
