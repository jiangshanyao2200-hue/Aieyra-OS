package coding

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"github.com/aieyra/aieyra-os/contracts/protocol"
	fstools "github.com/aieyra/aieyra-os/tool/base/official/fs"
)

// ExploreRequest defines a read-only isolated codebase exploration task
// (Claude Code Explore Subagent pattern). The explorer operates in its own
// ephemeral message history and can only invoke read-only FS tools
// (`read_file`, `grep_search`, `glob_files`), returning a concise structured
// summary so the parent agent's main context window stays clean and cached.
type ExploreRequest struct {
	Question  string
	Workdir   string
	Model     string
	MaxRounds int
}

// ExploreResult is the compact summary returned to the parent agent.
type ExploreResult struct {
	OK           bool     `json:"ok"`
	Summary      string   `json:"summary"`
	Rounds       int      `json:"rounds"`
	FilesTouched []string `json:"files_touched,omitempty"`
	Error        string   `json:"error,omitempty"`
}

// ExploreCompleteFunc is a provider-agnostic single-turn completion callback
// injected by Core so Agent/coding remains decoupled from HTTP transport.
type ExploreCompleteFunc func(ctx context.Context, messages []protocol.Message, tools []protocol.ToolDefinition) (protocol.Message, error)

// ExploreToolDefinitions returns strictly the read-only native FS tools.
func ExploreToolDefinitions() []protocol.ToolDefinition {
	all := fstools.Definitions()
	ro := make([]protocol.ToolDefinition, 0, 3)
	for _, d := range all {
		if fstools.IsReadOnly(d.Name) {
			ro = append(ro, d)
		}
	}
	return ro
}

const exploreSystemPrompt = `<explore_subagent>
You are a fast, focused read-only codebase researcher assisting the primary coding agent.
Your job is to inspect the workspace using read-only tools (glob_files, grep_search, read_file) and return a crisp, factual briefing with exact file paths, line numbers, and key symbols.
Batch independent searches and reads in parallel. Once you have enough facts to answer the question accurately, stop calling tools and write a concise structured answer.
</explore_subagent>`

// RunExplore executes an isolated read-only exploration loop (default max 8 rounds).
func RunExplore(ctx context.Context, req ExploreRequest, complete ExploreCompleteFunc) ExploreResult {
	if complete == nil {
		return ExploreResult{OK: false, Error: "explore completion function is nil"}
	}
	q := strings.TrimSpace(req.Question)
	if q == "" {
		return ExploreResult{OK: false, Error: "explore question is empty"}
	}
	maxRounds := req.MaxRounds
	if maxRounds <= 0 || maxRounds > 16 {
		maxRounds = 8
	}
	tools := ExploreToolDefinitions()
	messages := []protocol.Message{
		{Role: "system", Content: exploreSystemPrompt},
		{Role: "user", Content: q},
	}
	touchedSet := map[string]bool{}
	var touched []string
	recordPath := func(rawArgs string) {
		var obj struct {
			Path     string `json:"path"`
			FilePath string `json:"file_path"`
		}
		if json.Unmarshal([]byte(rawArgs), &obj) != nil {
			return
		}
		p := strings.TrimSpace(obj.Path)
		if p == "" {
			p = strings.TrimSpace(obj.FilePath)
		}
		if p != "" && !touchedSet[p] {
			touchedSet[p] = true
			touched = append(touched, p)
		}
	}

	for round := 1; round <= maxRounds; round++ {
		if ctx.Err() != nil {
			return ExploreResult{OK: false, Rounds: round - 1, FilesTouched: touched, Error: ctx.Err().Error()}
		}
		reply, err := complete(ctx, messages, tools)
		if err != nil {
			return ExploreResult{OK: false, Rounds: round, FilesTouched: touched, Error: err.Error()}
		}
		messages = append(messages, reply)
		if len(reply.ToolCalls) == 0 {
			return ExploreResult{
				OK:           true,
				Summary:      strings.TrimSpace(reply.Content),
				Rounds:       round,
				FilesTouched: touched,
			}
		}
		for _, call := range reply.ToolCalls {
			if !fstools.IsReadOnly(call.Function.Name) {
				messages = append(messages, protocol.Message{
					Role:       "tool",
					ToolCallID: call.ID,
					Name:       call.Function.Name,
					Content: marshalCompactJSON(map[string]any{
						"ok":    false,
						"error": fmt.Sprintf("explore subagent is read-only; %q is not available", call.Function.Name),
					}),
				})
				continue
			}
			recordPath(call.Function.Arguments)
			res := fstools.Execute(ctx, req.Workdir, call, nil)
			messages = append(messages, protocol.Message{
				Role:       "tool",
				ToolCallID: call.ID,
				Name:       call.Function.Name,
				Content:    marshalCompactJSON(res),
			})
		}
	}
	// If maxRounds hit, ask once more with tools disabled to synthesize findings.
	if ctx.Err() != nil {
		return ExploreResult{OK: false, Rounds: maxRounds, FilesTouched: touched, Error: ctx.Err().Error()}
	}
	messages = append(messages, protocol.Message{
		Role:    "user",
		Content: "Reached exploration step limit. Summarize what you found so far with exact file paths and line numbers.",
	})
	finalReply, err := complete(ctx, messages, nil)
	if err != nil {
		return ExploreResult{OK: false, Rounds: maxRounds, FilesTouched: touched, Error: err.Error()}
	}
	return ExploreResult{
		OK:           true,
		Summary:      strings.TrimSpace(finalReply.Content),
		Rounds:       maxRounds,
		FilesTouched: touched,
	}
}
