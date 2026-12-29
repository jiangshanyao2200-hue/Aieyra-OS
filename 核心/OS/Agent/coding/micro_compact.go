package coding

import (
	"encoding/json"
	"fmt"
	"strings"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

// MicroCompactOptions controls L2 zero-cost micro-compaction (Claude Code style).
// Unlike per-turn rewriting (which destroys cloud prefix caches), MicroCompact is
// invoked ONLY as an explicit batch checkpoint when context crosses the L2 watermark
// (e.g., 65% of working budget), folding bulky old read-only tool outputs older
// than KeepRecentMessages into compact receipts with zero LLM calls.
//
// When Cutoff > 0, MicroCompact folds strictly indices [0, min(Cutoff, len(messages)))
// so callers can pin a step-aligned watermark across consecutive turns and preserve
// cloud KV prompt-cache prefix hits.
type MicroCompactOptions struct {
	KeepRecentMessages int
	MinFoldBytes       int
	Cutoff             int
}

type MicroCompactStats struct {
	FoldedCount int
	SavedBytes  int
}

var microCompactableTools = map[string]bool{
	"read_file":         true,
	"grep_search":       true,
	"glob_files":        true,
	"read_shell_output": true,
	"web_search":        true,
	"terminal":          true,
	"exec_command":      true,
}

// NextMicroCompactCutoff returns a step-aligned batch cutoff so repeated turns
// above the L2 watermark keep an identical folded prefix until at least `step`
// new messages accumulate (preventing per-turn KV prompt-cache invalidation).
func NextMicroCompactCutoff(prevCutoff, msgCount, keepRecent, step int) int {
	if keepRecent <= 0 {
		keepRecent = 12
	}
	if step <= 0 {
		step = 8
	}
	desired := msgCount - keepRecent
	if desired <= 0 {
		return 0
	}
	if prevCutoff > desired {
		return 0
	}
	if prevCutoff <= 0 {
		return desired
	}
	if desired-prevCutoff >= step {
		return desired
	}
	return prevCutoff
}

func isToolErrorReceipt(content string) bool {
	trimmed := strings.TrimSpace(content)
	if strings.HasPrefix(trimmed, "{") {
		var obj map[string]any
		if err := json.Unmarshal([]byte(trimmed), &obj); err == nil {
			if okVal, exists := obj["ok"]; exists {
				if b, isBool := okVal.(bool); isBool && !b {
					return true
				}
			}
			if cmdOK, exists := obj["command_ok"]; exists {
				if b, isBool := cmdOK.(bool); isBool && !b {
					return true
				}
			}
			if errVal, exists := obj["error"]; exists && errVal != nil {
				switch v := errVal.(type) {
				case bool:
					if v {
						return true
					}
				case string:
					if strings.TrimSpace(v) != "" {
						return true
					}
				default:
					return true
				}
			}
			return false
		}
		// Truncated/malformed JSON receipt: inspect only the envelope prefix
		// before payload fields so source code containing `"error":` never blocks folding.
		head := trimmed
		for _, field := range []string{`"content"`, `"output"`, `"stdout"`, `"matches"`} {
			if idx := findJSONKeyColon(head, field); idx >= 0 {
				head = head[:idx]
			}
		}
		if len(head) > 512 {
			head = head[:512]
		}
		compact := stripUnquotedJSONWhitespace(head)
		if strings.Contains(compact, `"ok":false`) || strings.Contains(compact, `"command_ok":false`) {
			return true
		}
		if idx := strings.Index(compact, `"error":`); idx >= 0 {
			rest := compact[idx+len(`"error":`):]
			if rest != "" && !strings.HasPrefix(rest, "null") && !strings.HasPrefix(rest, "false") && !strings.HasPrefix(rest, `""`) {
				return true
			}
		}
		return false
	}
	return false
}

func findJSONKeyColon(s, quotedKey string) int {
	for offset := 0; offset < len(s); {
		rel := strings.Index(s[offset:], quotedKey)
		if rel < 0 {
			return -1
		}
		pos := offset + rel
		j := pos + len(quotedKey)
		for j < len(s) && (s[j] == ' ' || s[j] == '\t' || s[j] == '\r' || s[j] == '\n') {
			j++
		}
		if j < len(s) && s[j] == ':' {
			return pos
		}
		offset = pos + len(quotedKey)
	}
	return -1
}

func stripUnquotedJSONWhitespace(s string) string {
	var b strings.Builder
	b.Grow(len(s))
	inString, escaped := false, false
	for i := 0; i < len(s); i++ {
		c := s[i]
		if escaped {
			b.WriteByte(c)
			escaped = false
			continue
		}
		if inString {
			if c == '\\' {
				escaped = true
			} else if c == '"' {
				inString = false
			}
			b.WriteByte(c)
			continue
		}
		if c == '"' {
			inString = true
			b.WriteByte(c)
			continue
		}
		if c == ' ' || c == '\t' || c == '\r' || c == '\n' {
			continue
		}
		b.WriteByte(c)
	}
	return b.String()
}

// MicroCompact returns a cloned message slice where bulky old read-only tool outputs
// prior to the recent tail are replaced with concise reference stubs. It preserves
// every user message, assistant reasoning/tool_calls, errors, and recent turns intact.
func MicroCompact(messages []protocol.Message, opts MicroCompactOptions) ([]protocol.Message, MicroCompactStats) {
	if opts.KeepRecentMessages <= 0 {
		opts.KeepRecentMessages = 12
	}
	if opts.MinFoldBytes <= 0 {
		opts.MinFoldBytes = 2048
	}
	cutoff := 0
	if opts.Cutoff > 0 {
		cutoff = min(opts.Cutoff, len(messages))
	} else {
		if len(messages) <= opts.KeepRecentMessages {
			return messages, MicroCompactStats{}
		}
		cutoff = len(messages) - opts.KeepRecentMessages
	}
	if cutoff <= 0 {
		return messages, MicroCompactStats{}
	}
	out := make([]protocol.Message, len(messages))
	copy(out, messages)
	var stats MicroCompactStats
	for i := 0; i < cutoff; i++ {
		m := out[i]
		if m.Role != "tool" || len(m.Content) < opts.MinFoldBytes || len(m.Images) > 0 {
			continue
		}
		if !microCompactableTools[m.Name] {
			continue
		}
		// Never fold error receipts so root-cause debugging evidence stays intact.
		if isToolErrorReceipt(m.Content) {
			continue
		}
		stub := fmt.Sprintf(`{"ok":true,"micro_compacted":true,"tool":%q,"original_bytes":%d,"note":"Earlier bulky read-only output folded to save context; re-read if still needed."}`, m.Name, len(m.Content))
		stats.SavedBytes += len(m.Content) - len(stub)
		stats.FoldedCount++
		m.Content = stub
		out[i] = m
	}
	return out, stats
}
