// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/platform/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: profileProcess; ActiveProfileProcesses; splitProfileCommand; matchingProfileProcesses
// Impact: python -B scripts/code-atlas.py show Core/platform/profile_processes.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package platform

import (
	"path/filepath"
	"runtime"
	"strings"
	"unicode"
)

type profileProcess struct {
	PID                 int
	Executable, Command string
	Args                []string
}

// ActiveProfileProcesses catches older hosts which predate profile ownership
// records. Only process IDs are returned; command lines never enter receipts.
func ActiveProfileProcesses(app, config, data string) ([]int, error) {
	rows, err := profileProcesses()
	if err != nil {
		return nil, err
	}
	return matchingProfileProcesses(rows, app, config, data), nil
}

// splitProfileCommand extracts option boundaries using Windows
// CommandLineToArgvW backslash-quote rules, preserving spaces inside quoted
// paths without tripping on apostrophes or escaped quotes, and flushing
// trailing words instead of dropping the whole command on unmatched quotes.
func splitProfileCommand(command string) []string {
	var args []string
	var word strings.Builder
	inQuote := false
	inWord := false
	backslashes := 0
	flushBackslashes := func() {
		for backslashes > 0 {
			word.WriteByte('\\')
			backslashes--
		}
	}
	for _, r := range command {
		if r == '\\' {
			backslashes++
			inWord = true
			continue
		}
		if r == '"' {
			for i := 0; i < backslashes/2; i++ {
				word.WriteByte('\\')
			}
			escaped := backslashes%2 == 1
			backslashes = 0
			inWord = true
			if escaped {
				word.WriteByte('"')
			} else {
				inQuote = !inQuote
			}
			continue
		}
		flushBackslashes()
		if !inQuote && unicode.IsSpace(r) {
			if inWord {
				args = append(args, word.String())
				word.Reset()
				inWord = false
			}
			continue
		}
		word.WriteRune(r)
		inWord = true
	}
	flushBackslashes()
	if inWord {
		args = append(args, word.String())
	}
	return args
}

func stripExtendedPathPrefix(s string) string {
	if strings.HasPrefix(s, `\\?\UNC\`) || strings.HasPrefix(s, `//?/UNC/`) {
		return `\\` + s[8:]
	}
	if strings.HasPrefix(s, `\\?\`) || strings.HasPrefix(s, `//?/`) {
		return s[4:]
	}
	return s
}

func matchingProfileProcesses(rows []profileProcess, app, config, data string) []int {
	cleanRaw := func(s string) string {
		s = strings.ReplaceAll(s, "\\", "/")
		if runtime.GOOS == "windows" {
			s = strings.ToLower(s)
		}
		return s
	}
	cleanPath := func(s string) string {
		s = stripExtendedPathPrefix(strings.TrimSpace(s))
		if s == "" {
			return ""
		}
		s = filepath.Clean(s)
		s = cleanRaw(s)
		if len(s) > 1 {
			s = strings.TrimRight(s, "/")
		}
		return s
	}
	tokenValue := func(arg string) string {
		if strings.HasPrefix(arg, "-") {
			if _, val, ok := strings.Cut(arg, "="); ok {
				return val
			}
		}
		return arg
	}
	app, config, data = cleanPath(app), cleanPath(config), cleanPath(data)
	defaultConfig := app != "" && config != "" && (config == cleanPath(filepath.Join(app, "Config", "config.json")) || config == cleanPath(filepath.Join(app, "config.json")))
	var out []int
	for _, p := range rows {
		exe := cleanPath(p.Executable)
		args := p.Args
		if len(args) == 0 {
			args = splitProfileCommand(p.Command)
		}
		matched := false
		for _, arg := range args {
			val := cleanPath(tokenValue(arg))
			if val == "" {
				continue
			}
			if config != "" && val == config {
				matched = true
				break
			}
			if data != "" && (val == data || strings.HasPrefix(val, data+"/")) {
				matched = true
				break
			}
		}
		if matched {
			out = append(out, p.PID)
			continue
		}
		alternate := false
		for i, arg := range args {
			value := ""
			if (arg == "-config" || arg == "--config") && i+1 < len(args) {
				value = args[i+1]
			}
			if strings.HasPrefix(arg, "--config=") {
				value = strings.TrimPrefix(arg, "--config=")
			}
			if strings.HasPrefix(arg, "-config=") {
				value = strings.TrimPrefix(arg, "-config=")
			}
			if value != "" && filepath.IsAbs(value) && cleanPath(value) != config {
				alternate = true
			}
		}
		arg0 := ""
		if len(args) > 0 {
			arg0 = cleanPath(args[0])
		}
		if defaultConfig && (strings.HasPrefix(exe, app+"/") || (exe == "" && strings.HasPrefix(arg0, app+"/"))) && !alternate {
			out = append(out, p.PID)
		}
	}
	return out
}
