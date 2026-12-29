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
	"encoding/base64"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"unicode/utf16"

	"github.com/aieyra/aieyra-os/CORE/platform"
)

func isPosixShellName(name string) bool {
	switch name {
	case "sh", "bash", "zsh", "dash", "ash", "ksh", "mksh", "fish", "tcsh", "csh":
		return true
	default:
		return false
	}
}

func isPowerShellCommandFlag(arg string) bool {
	if len(arg) < 2 || (arg[0] != '-' && arg[0] != '/') {
		return false
	}
	rest := strings.ToLower(arg[1:])
	return rest != "" && strings.HasPrefix("command", rest)
}

func isPowerShellEncodedFlag(arg string) bool {
	if len(arg) < 2 || (arg[0] != '-' && arg[0] != '/') {
		return false
	}
	rest := strings.ToLower(arg[1:])
	return rest == "e" || rest == "ec" || (len(rest) >= 2 && strings.HasPrefix("encodedcommand", rest))
}

func decodePowerShellEncodedCommand(raw string) (string, bool) {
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

func posixShellScriptIndex(words []string, flagIdx int) int {
	j := flagIdx + 1
	for j < len(words) {
		tok := words[j]
		if tok == "--" {
			j++
			break
		}
		if tok == "-o" || tok == "+o" {
			j += 2
			continue
		}
		if len(tok) > 1 && (tok[0] == '-' || tok[0] == '+') {
			j++
			continue
		}
		break
	}
	return j
}

var shellVariable = regexp.MustCompile(`\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$(?:env:)?([A-Za-z_][A-Za-z0-9_]*)|%([A-Za-z_][A-Za-z0-9_]*)%`)
var rawDisk = regexp.MustCompile(`(?i)^(?:/dev/(?:sd[a-z]|hd[a-z]|vd[a-z]|nvme[0-9]+n[0-9]+|r?disk[0-9]+)(?:p?[0-9]+)?|(?:(?://[.?]|/\?\?)/physicaldrive[0-9]+))$`)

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

func supportsPowerShellWhatIf(name string) bool {
	switch name {
	case "remove-item", "ri", "clear-disk", "initialize-disk", "format-volume",
		"clear-content", "set-content", "move-item", "copy-item", "rename-item",
		"stop-computer", "restart-computer":
		return true
	}
	return false
}

func supportsWindowsHelpSlash(name string) bool {
	switch name {
	case "cmd", "del", "erase", "rd", "rmdir", "format", "diskpart",
		"icacls", "takeown", "robocopy", "xcopy", "attrib", "reg",
		"bcdedit", "vssadmin", "cipher", "shutdown":
		return true
	}
	return false
}

func hasDryRunFlag(name string, args []string) bool {
	hasPositional := false
	for _, arg := range args {
		if arg == "--" {
			return false
		}
		switch {
		case isPosixShellName(name):
			if isPosixShellCmdFlag(arg) {
				return false
			}
		case name == "pwsh" || name == "powershell":
			if isPowerShellCommandFlag(arg) || isPowerShellEncodedFlag(arg) {
				return false
			}
		case name == "cmd":
			lowerArg := strings.ToLower(arg)
			if lowerArg == "/c" || lowerArg == "/k" || strings.HasPrefix(lowerArg, "/c") || strings.HasPrefix(lowerArg, "/k") {
				return false
			}
		case name == "wsl":
			if arg == "--exec" || arg == "-e" {
				return false
			}
		}
		lower := strings.ToLower(arg)
		switch lower {
		case "-whatif":
			if supportsPowerShellWhatIf(name) {
				return true
			}
		case "/?":
			// Never treat POSIX glob "/?" as a Windows help flag, and never
			// bypass destructive targets with a trailing "/?" help token.
			if supportsWindowsHelpSlash(name) && !hasPositional {
				trailingPositional := false
				for idx, rest := range args {
					if rest == "--" {
						if idx+1 < len(args) {
							trailingPositional = true
						}
						break
					}
					if rest != "" && rest != "/?" && !strings.HasPrefix(rest, "-") {
						trailingPositional = true
						break
					}
				}
				if !trailingPositional {
					return true
				}
			}
		case "--help", "-?":
			// Only allow --help/-? as a dry-run when the command is not a
			// raw disk/Windows shell utility and no positional/exec targets follow.
			if !hasPositional && name != "dd" && name != "diskpart" && name != "format" && name != "cmd" && !strings.HasPrefix(name, "mkfs") {
				trailingPositional := false
				for idx, rest := range args {
					if rest == "--" {
						if idx+1 < len(args) {
							trailingPositional = true
						}
						break
					}
					if rest != "" && !strings.HasPrefix(rest, "-") {
						trailingPositional = true
						break
					}
				}
				if !trailingPositional {
					return true
				}
			}
		default:
			if arg != "" && !strings.HasPrefix(arg, "-") {
				hasPositional = true
			}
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
				out = append(out, unescapeBacktickBody(command[start:j]))
				i = j
			}
		}
	}
	return out
}

func unescapeBacktickBody(s string) string {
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

func normalizedShellCommandName(word string) string {
	// Detect POSIX backslash-escaped command names such as `r\m` (which sh runs as `rm`)
	// while preserving Windows paths like `C:\Windows\System32\cmd.exe`.
	if strings.Contains(word, "\\") && !strings.HasPrefix(word, "\\") && !strings.HasPrefix(word, ".\\") && !strings.HasPrefix(word, "..\\") && !(len(word) >= 2 && word[1] == ':') {
		candidate := platform.ShellWordName(strings.ReplaceAll(word, "\\", ""))
		if candidate != "" && candidate != platform.ShellWordName(word) {
			return candidate
		}
	}
	return platform.ShellWordName(word)
}

func joinShellWordsQuoted(words []string) string {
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

func hasWindowsDrive(p string) bool {
	return len(p) >= 2 && ((p[0] >= 'a' && p[0] <= 'z') || (p[0] >= 'A' && p[0] <= 'Z')) && p[1] == ':'
}

func isWslDrivePath(p string) bool {
	return len(p) >= 6 && strings.EqualFold(p[:5], "/mnt/") &&
		((p[5] >= 'a' && p[5] <= 'z') || (p[5] >= 'A' && p[5] <= 'Z')) &&
		(len(p) == 6 || p[6] == '/')
}

func toWslCwd(cwd string) string {
	norm := stripWindowsPathPrefix(cwd)
	if hasWindowsDrive(norm) {
		rest := strings.TrimPrefix(norm[2:], "/")
		if rest == "" {
			return "/mnt/" + strings.ToLower(norm[:1])
		}
		return "/mnt/" + strings.ToLower(norm[:1]) + "/" + rest
	}
	return cwd
}

func resolveShellDir(target, stmtCwd string) string {
	t := stripWindowsPathPrefix(target)
	if t == "" {
		return stmtCwd
	}
	cwdNorm := stripWindowsPathPrefix(stmtCwd)
	var resolved string
	switch {
	case hasWindowsDrive(t):
		if len(t) == 2 || t[2] != '/' {
			if hasWindowsDrive(cwdNorm) && strings.EqualFold(t[:2], cwdNorm[:2]) {
				resolved = cwdNorm + "/" + t[2:]
			} else {
				resolved = t[:2] + "/" + strings.TrimPrefix(t[2:], "/")
			}
		} else {
			resolved = t
		}
	case strings.HasPrefix(t, "/"):
		if hasWindowsDrive(cwdNorm) && !isWslDrivePath(t) {
			resolved = cwdNorm[:2] + t
		} else {
			resolved = t
		}
	default:
		if cwdNorm != "" {
			resolved = cwdNorm + "/" + t
		} else {
			resolved = t
		}
	}
	cleaned := path.Clean(resolved)
	if len(cleaned) == 2 && hasWindowsDrive(cleaned) {
		cleaned += "/"
	}
	return cleaned
}

func extractCdTarget(name string, args []string) string {
	afterEndOfOpts := false
	for i := 0; i < len(args); i++ {
		arg := args[i]
		if arg == "" {
			continue
		}
		if !afterEndOfOpts {
			if arg == "--" {
				afterEndOfOpts = true
				continue
			}
			lower := strings.ToLower(arg)
			if name == "cd" && lower == "/d" {
				continue
			}
			if lower == "-path" || lower == "-literalpath" {
				if i+1 < len(args) {
					return args[i+1]
				}
				return ""
			}
			if strings.HasPrefix(lower, "-path:") || strings.HasPrefix(lower, "-literalpath:") {
				_, val, _ := strings.Cut(arg, ":")
				return val
			}
			if strings.HasPrefix(lower, "-path=") || strings.HasPrefix(lower, "-literalpath=") {
				_, val, _ := strings.Cut(arg, "=")
				return val
			}
			if strings.HasPrefix(arg, "-") {
				continue
			}
		}
		return arg
	}
	return ""
}

func inspectCatastrophic(command, cwd, workspace string, vars map[string]string, depth int) string {
	if depth > 6 {
		return "拒绝过深嵌套的壳层命令，请简化后再执行"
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
		stmtCwd := cwd
		name := normalizedShellCommandName(words[0])
		for len(words) > 1 {
			switch name {
			case "!", "{", "time":
				words = words[1:]
				if name == "time" && len(words) > 0 && strings.HasPrefix(words[0], "-") {
					words = words[1:]
				}
			case "nice":
				words = words[1:]
				for len(words) > 0 {
					w := words[0]
					if w == "--" {
						words = words[1:]
						break
					}
					if w == "-n" || w == "--adjustment" {
						if len(words) > 1 {
							words = words[2:]
						} else {
							words = words[1:]
						}
						continue
					}
					if strings.HasPrefix(w, "-") {
						words = words[1:]
						continue
					}
					break
				}
			case "env":
				words = words[1:]
				for len(words) > 0 {
					w := words[0]
					if w == "--" {
						words = words[1:]
						break
					}
					if w == "-S" || w == "--split-string" {
						if len(words) > 1 {
							if reason := inspectCatastrophic(words[1], stmtCwd, workspace, cloneVars(stmtVars), depth+1); reason != "" {
								return reason
							}
							words = words[2:]
							continue
						}
						words = words[1:]
						continue
					}
					if strings.HasPrefix(w, "--split-string=") {
						if reason := inspectCatastrophic(strings.TrimPrefix(w, "--split-string="), stmtCwd, workspace, cloneVars(stmtVars), depth+1); reason != "" {
							return reason
						}
						words = words[1:]
						continue
					}
					if strings.HasPrefix(w, "-S") && len(w) > 2 {
						if reason := inspectCatastrophic(w[2:], stmtCwd, workspace, cloneVars(stmtVars), depth+1); reason != "" {
							return reason
						}
						words = words[1:]
						continue
					}
					if w == "-C" || w == "--chdir" {
						if len(words) > 1 {
							dir := expandShellPath(words[1], stmtVars)
							if !strings.ContainsAny(dir, "$%") && dir != "" {
								stmtCwd = resolveShellDir(dir, stmtCwd)
							}
							words = words[2:]
						} else {
							words = words[1:]
						}
						continue
					}
					if strings.HasPrefix(w, "--chdir=") {
						dir := expandShellPath(strings.TrimPrefix(w, "--chdir="), stmtVars)
						if !strings.ContainsAny(dir, "$%") && dir != "" {
							stmtCwd = resolveShellDir(dir, stmtCwd)
						}
						words = words[1:]
						continue
					}
					if w == "-u" || w == "--unset" {
						if len(words) > 1 {
							words = words[2:]
						} else {
							words = words[1:]
						}
						continue
					}
					if strings.HasPrefix(w, "-") {
						words = words[1:]
						continue
					}
					if k, v, ok := strings.Cut(w, "="); ok && !strings.ContainsAny(k, "/\\ ") {
						stmtVars[strings.ToLower(strings.TrimPrefix(k, "$"))] = expandShellPath(v, stmtVars)
						words = words[1:]
						continue
					}
					break
				}
			case "sudo":
				words = words[1:]
				for len(words) > 0 {
					w := words[0]
					if w == "--" {
						words = words[1:]
						break
					}
					switch w {
					case "-u", "-g", "-h", "-p", "-C", "-T", "-r", "-t", "-U", "--user", "--group", "--host", "--prompt", "--close-from", "--command-timeout", "--role", "--type", "--other-user":
						if len(words) > 1 {
							words = words[2:]
						} else {
							words = words[1:]
						}
						continue
					}
					if strings.HasPrefix(w, "-") {
						words = words[1:]
						continue
					}
					if k, v, ok := strings.Cut(w, "="); ok && !strings.ContainsAny(k, "/\\ ") {
						stmtVars[strings.ToLower(strings.TrimPrefix(k, "$"))] = expandShellPath(v, stmtVars)
						words = words[1:]
						continue
					}
					break
				}
			case "command":
				words = words[1:]
				queryOnly := false
				for len(words) > 0 {
					w := words[0]
					if w == "--" {
						words = words[1:]
						break
					}
					if strings.HasPrefix(w, "-") && len(w) > 1 {
						if strings.ContainsAny(w[1:], "vV") {
							queryOnly = true
							break
						}
						words = words[1:]
						continue
					}
					break
				}
				if queryOnly {
					words = nil
				}
			case "exec":
				words = words[1:]
				for len(words) > 0 {
					w := words[0]
					if w == "--" {
						words = words[1:]
						break
					}
					if w == "-a" {
						if len(words) > 1 {
							words = words[2:]
						} else {
							words = words[1:]
						}
						continue
					}
					if strings.HasPrefix(w, "-") {
						words = words[1:]
						continue
					}
					break
				}
			case "nohup", "call", "busybox":
				words = words[1:]
				if len(words) > 0 && words[0] == "--" {
					words = words[1:]
				}
			default:
				if k, v, ok := strings.Cut(words[0], "="); ok && !strings.ContainsAny(k, "/\\ ") {
					stmtVars[strings.ToLower(strings.TrimPrefix(k, "$"))] = expandShellPath(v, stmtVars)
					words = words[1:]
				} else {
					goto wrapperDone
				}
			}
			if len(words) == 0 {
				break
			}
			name = normalizedShellCommandName(words[0])
		}
	wrapperDone:
		if len(words) == 0 {
			continue
		}
		if name == "wsl" {
			wslCwd := toWslCwd(stmtCwd)
			for i, word := range words[1:] {
				if word == "--exec" || word == "-e" || word == "--" {
					if reason := inspectCatastrophic(joinShellWordsQuoted(words[i+2:]), wslCwd, workspace, cloneVars(stmtVars), depth+1); reason != "" {
						return reason
					}
					break
				}
			}
		}
		if isPosixShellName(name) {
			for i, w := range words[1:] {
				if w == "--" {
					break
				}
				if isPosixShellCmdFlag(w) {
					scriptIdx := posixShellScriptIndex(words, i+1)
					if scriptIdx < len(words) {
						if reason := inspectCatastrophic(words[scriptIdx], stmtCwd, workspace, cloneVars(stmtVars), depth+1); reason != "" {
							return reason
						}
					}
					break
				}
			}
		}
		if name == "pwsh" || name == "powershell" || name == "cmd" {
			for i, w := range words[1:] {
				if (name == "pwsh" || name == "powershell") && isPowerShellEncodedFlag(w) && i+2 < len(words) {
					if decoded, ok := decodePowerShellEncodedCommand(words[i+2]); ok {
						if reason := inspectCatastrophic(decoded, stmtCwd, workspace, cloneVars(stmtVars), depth+1); reason != "" {
							return reason
						}
					}
					break
				}
				var rest []string
				matched := false
				if name == "cmd" && len(w) > 2 && (strings.EqualFold(w[:2], "/c") || strings.EqualFold(w[:2], "/k")) {
					// cmd.exe accepts commands attached immediately after /c or /k without whitespace (e.g. cmd /c"...").
					rest = append([]string{w[2:]}, words[i+2:]...)
					matched = true
				} else if name == "cmd" && (strings.EqualFold(w, "/c") || strings.EqualFold(w, "/k")) && i+2 < len(words) {
					rest = words[i+2:]
					matched = true
				} else if (name == "pwsh" || name == "powershell") && isPowerShellCommandFlag(w) && i+2 < len(words) {
					rest = words[i+2:]
					matched = true
				}
				if matched {
					var nested string
					switch {
					case len(rest) == 1:
						nested = rest[0]
					case strings.ContainsAny(rest[0], " \t\r\n;|&"):
						// Preserve multi-token quoted script in rest[0] even when trailing args
						// (e.g. PowerShell '#' comment) follow, while keeping quoted spaces in rest[1:].
						nested = rest[0] + " " + joinShellWordsQuoted(rest[1:])
					default:
						nested = joinShellWordsQuoted(rest)
					}
					if reason := inspectCatastrophic(nested, stmtCwd, workspace, cloneVars(stmtVars), depth+1); reason != "" {
						return reason
					}
					break
				}
			}
		}
		if hasDryRunFlag(name, words[1:]) {
			continue
		}
		if name == "cd" || name == "set-location" || name == "sl" || name == "pushd" {
			// Pipeline (`|`), fallback (`||`) and background (`&`) run in subshells or on failure;
			// only sequential `;`, newline, or `&&` safely change subsequent cwd.
			if seqPropagates {
				if len(words) == 1 && name == "cd" {
					home := stmtVars["home"]
					if home == "" {
						home, _ = os.UserHomeDir()
					}
					if home != "" {
						cwd = filepath.Clean(home)
					}
				} else if len(words) > 1 {
					rawTarget := extractCdTarget(name, words[1:])
					if rawTarget != "" {
						target := expandShellPath(rawTarget, stmtVars)
						if !strings.ContainsAny(target, "$%") && target != "" {
							cwd = resolveShellDir(target, stmtCwd)
						}
					}
				}
			}
			continue
		}
		if name == "format-volume" || name == "clear-disk" || name == "initialize-disk" || name == "mkfs" || strings.HasPrefix(name, "mkfs.") {
			return "拒绝格式化或重建磁盘/文件系统的命令"
		}
		if name == "format" && len(words) > 1 {
			drivePattern := regexp.MustCompile(`(?i)^[a-z]:/?$`)
			for _, arg := range words[1:] {
				if drivePattern.MatchString(strings.ReplaceAll(arg, "\\", "/")) {
					return "拒绝格式化磁盘分区的命令"
				}
			}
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
				if dangerousDeleteTarget(target, stmtCwd, workspace, stmtVars) {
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

func stripWindowsPathPrefix(p string) string {
	norm := strings.ReplaceAll(p, "\\", "/")
	if idx := strings.Index(norm, "::"); idx >= 0 {
		prov := strings.ToLower(norm[:idx])
		if prov == "filesystem" || strings.HasSuffix(prov, "/filesystem") {
			norm = norm[idx+2:]
		}
	}
	if (strings.HasPrefix(norm, "//?/") || strings.HasPrefix(norm, "//./") || strings.HasPrefix(norm, "/??/")) && len(norm) >= 6 &&
		((norm[4] >= 'a' && norm[4] <= 'z') || (norm[4] >= 'A' && norm[4] <= 'Z')) && norm[5] == ':' {
		norm = norm[4:]
	}
	return norm
}

func guardPath(p, cwd string) string {
	p = stripWindowsPathPrefix(p)
	if p == "" {
		return ""
	}
	// Normalize WSL /mnt/<drive>(/...) paths to <drive>:(/...) so protected
	// Windows roots (C:/Windows, C:/Program Files, drive roots) are matched
	// consistently across native and WSL invocations.
	if isWslDrivePath(p) {
		p = strings.ToLower(p[5:6]) + ":" + p[6:]
	}
	cwdNorm := stripWindowsPathPrefix(cwd)
	if strings.HasPrefix(p, "/") && hasWindowsDrive(cwdNorm) {
		p = cwdNorm[:2] + p
	} else if !strings.HasPrefix(p, "/") && !hasWindowsDrive(p) {
		p = cwdNorm + "/" + p
	}
	cleaned := path.Clean(p)
	if isWslDrivePath(cleaned) {
		cleaned = strings.ToLower(cleaned[5:6]) + ":" + cleaned[6:]
	}
	return strings.ToLower(strings.TrimSuffix(cleaned, "/"))
}

func dangerousDeleteTarget(target, cwd, workspace string, vars map[string]string) bool {
	if target == "" {
		return false
	}
	// Strip PowerShell FileSystem:: and Windows \\?\ / \\.\ drive prefixes before
	// wildcard inspection so the '?' in \\?\C:\Windows is never mistaken for a glob.
	target = stripWindowsPathPrefix(target)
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
	native := filepath.FromSlash(target)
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
	var parenQuote rune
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
			if parenQuote == '\'' {
				if ch == '\'' {
					parenQuote = 0
				}
				continue
			}
			if ch == '\\' && i+1 < len(command) {
				next := command[i+1]
				if next == '$' || next == '`' || next == '"' || next == '\\' || next == ')' || next == '(' {
					i++
					word.WriteByte(command[i])
					continue
				}
			}
			if ch == '"' {
				if parenQuote == '"' {
					parenQuote = 0
				} else {
					parenQuote = '"'
				}
				continue
			}
			if parenQuote == 0 && ch == '\'' {
				parenQuote = '\''
				continue
			}
			if parenQuote == 0 {
				if ch == '(' {
					parenDepth++
				} else if ch == ')' {
					parenDepth--
				}
			}
			continue
		}
		if quote != 0 {
			if quote == '"' && ch == '\\' && i+1 < len(command) && (command[i+1] == '"' || command[i+1] == '\\' || command[i+1] == '$' || command[i+1] == '`') {
				word.WriteByte(command[i+1])
				i++
				continue
			}
			if quote == '"' && ch == '$' && i+1 < len(command) && command[i+1] == '(' {
				parenDepth = 1
				parenQuote = 0
				word.WriteString("$(")
				i++
				continue
			}
			if quote == '"' && ch == '`' {
				inBacktick = true
				word.WriteByte(ch)
				continue
			}
			if rune(ch) == quote {
				quote = 0
			} else {
				word.WriteByte(ch)
			}
			continue
		}
		if ch == '$' && i+1 < len(command) && command[i+1] == '(' {
			parenDepth = 1
			parenQuote = 0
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
		case '(', ')', '{', '}':
			flushStatement(i, ";")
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
