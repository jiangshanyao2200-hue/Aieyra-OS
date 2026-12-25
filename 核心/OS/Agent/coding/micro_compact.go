package coding

import (
	"fmt"
	"strings"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

// MicroCompactOptions controls L2 zero-cost micro-compaction (Claude Code style).
// Unlike per-turn rewriting (which destroys cloud prefix caches), MicroCompact is
// invoked ONLY as an explicit batch checkpoint when context crosses the L2 watermark
// (e.g., 65% of working budget), folding bulky old read-only tool outputs older
// than KeepRecentMessages into compact receipts with zero LLM calls.
type MicroCompactOptions struct {
	KeepRecentMessages int
	MinFoldBytes       int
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
	if len(messages) <= opts.KeepRecentMessages {
		return messages, MicroCompactStats{}
	}
	cutoff := len(messages) - opts.KeepRecentMessages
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
		if strings.Contains(m.Content, `"ok":false`) || strings.Contains(m.Content, `"command_ok":false`) || strings.Contains(m.Content, `"error":`) {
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
