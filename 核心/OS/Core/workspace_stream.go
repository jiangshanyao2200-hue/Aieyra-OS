// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: workspaceStreamTextLimit; startWorkspaceReasoning; finishWorkspaceReasoning; stream; taskStream; streamLocked; requestStart; taskRequestStart; compactionStart; finishBoundary; appendWorkspacePart; correctWorkspacePart; workspacePartsText; workspaceThoughtTail
// Impact: python -B scripts/code-atlas.py show Core/workspace_stream.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"fmt"
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"sort"
	"strings"
	"time"
	"unicode/utf8"
)

const workspaceStreamTextLimit = 128 << 10

func startWorkspaceReasoning(v *WorkspaceLive, now int64) {
	if v.ReasoningStartedAt == 0 {
		v.ReasoningStartedAt = now
	}
}

func finishWorkspaceReasoning(v *WorkspaceLive, now int64) {
	if v.ReasoningStartedAt == 0 {
		return
	}
	entry := protocol.WorkspaceReasoning{ID: fmt.Sprintf("%s:%d", v.BodyID, v.ReasoningStartedAt), StartedAt: v.ReasoningStartedAt, FinishedAt: max(v.ReasoningStartedAt, now)}
	// Copy on write: a snapshot already being encoded must stay immutable.
	rows := append([]protocol.WorkspaceReasoning{}, v.ReasoningHistory...)
	v.ReasoningHistory = append(rows, entry)
	if len(v.ReasoningHistory) > 200 {
		v.ReasoningHistory = v.ReasoningHistory[len(v.ReasoningHistory)-200:]
	}
	v.ReasoningStartedAt = 0
}

func (w *Workspace) stream(role string, event Event) {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.streamLocked(role, event)
}

func (w *Workspace) taskStream(id string, generation int, event Event, agents ...string) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.live[id].Generation == generation && (len(agents) == 0 || w.live[id].AgentID == agents[0]) {
		w.streamLocked(id, event)
	}
}

func (w *Workspace) streamLocked(role string, event Event) {
	v := w.live[role]
	if event.Kind == EventTextCorrection {
		// Corrections update retained contributions without advancing activity or
		// output order. An old body part can still belong to the current body;
		// reasoning/body invalidated by a newer output must never reappear.
		if event.OutputIndex == nil || event.ContentIndex == nil || v.Phase == "settled" || v.Phase == "error" {
			return
		}
		var changed bool
		switch event.CorrectionKind {
		case EventDelta:
			v.StreamBodyParts, changed = correctWorkspacePart(v.StreamBodyParts, event, workspaceStreamTextLimit+utf8.UTFMax, false)
			if changed {
				text := workspacePartsPrefix(v.StreamBodyParts, workspaceStreamTextLimit)
				if text != v.Text {
					v.BodyUpdatedAt = time.Now().UnixMilli()
				}
				v.Text = text
			}
		case EventReasoning:
			v.StreamThoughtParts, changed = correctWorkspacePart(v.StreamThoughtParts, event, 2*workspaceStreamTextLimit, true)
			if changed && !v.HideThought {
				v.Thought = workspacePartsThoughtTail(v.StreamThoughtParts)
				v.ThoughtKind = event.ReasoningKind
			}
		}
		if changed {
			v.Revision++
			w.live[role] = v
		}
		return
	}
	newOutput := false
	if event.OutputIndex != nil {
		if v.StreamOutputSeen && *event.OutputIndex < v.StreamOutputIndex {
			// A tool call at a later output_index does not invalidate an earlier body item
			// (even if that earlier item only emitted output_item.added before the tool call,
			// or a later body item already moved v.Phase to "body"). Only a newer reasoning
			// item raises streamBodyFloor[role] and retires older body indices.
			if event.Kind == EventDelta && event.Text != "" && event.ContentIndex != nil && v.Phase != "settled" && v.Phase != "error" && *event.OutputIndex >= w.streamBodyFloor[role] {
				now := time.Now().UnixMilli()
				finishWorkspaceReasoning(&v, now)
				if v.BodyAt == 0 {
					v.BodyAt = time.Now().UnixMicro()
				}
				if v.NewBody {
					v.Text = ""
					v.StreamBodyParts = nil
					v.NewBody = false
				}
				if v.Phase == "waiting" || v.Phase == "thinking" || v.Phase == "" {
					v.Phase = "body"
				}
				var changed bool
				v.StreamBodyParts, changed = appendWorkspaceBodyPart(v.StreamBodyParts, event)
				if changed {
					text := workspacePartsPrefix(v.StreamBodyParts, workspaceStreamTextLimit)
					if text != v.Text {
						v.BodyUpdatedAt = now
					}
					v.Text = text
				}
				v.Revision++
				w.live[role] = v
			}
			return
		}
		newOutput = v.StreamOutputSeen && *event.OutputIndex > v.StreamOutputIndex
	}
	v.Revision++
	now := time.Now().UnixMilli()
	// 更后的真实思考使旧正文失效；旧输出仍进入完整历史，但不倒退实时状态。
	if newOutput && (event.Kind == EventReasoningStart || event.Kind == EventReasoning && event.Text != "") && v.Phase != "settled" && v.Phase != "error" {
		finishWorkspaceReasoning(&v, now)
		v.Text, v.Thought, v.ThoughtKind = "", "", ""
		v.StreamBodyParts, v.StreamThoughtParts = nil, nil
		v.BodyAt, v.BodyUpdatedAt = 0, 0
		v.NewBody = true
		if w.streamBodyFloor == nil {
			w.streamBodyFloor = map[string]int{}
		}
		w.streamBodyFloor[role] = *event.OutputIndex
	}
	switch event.Kind {
	case EventRetry:
		finishWorkspaceReasoning(&v, now)
		delete(w.streamBodyFloor, role)
		v = WorkspaceLive{AgentID: v.AgentID, TurnID: v.TurnID, Generation: v.Generation, Phase: "retry", BodyID: v.BodyID, Revision: v.Revision, HideThought: v.HideThought, ReasoningHistory: v.ReasoningHistory}
	case EventReasoningStart:
		if (v.Phase == "body" || v.Phase == "tool") && !newOutput || v.Phase == "settled" || v.Phase == "error" {
			return
		}
		v.ReasoningSeen = true
		startWorkspaceReasoning(&v, now)
		if v.Phase != "thinking" {
			v.Thought, v.ThoughtKind = "", ""
			v.StreamThoughtParts = nil
		}
		v.ThoughtAt = time.Now().UnixMilli()
		v.Phase = "thinking"
	case EventReasoning:
		if event.Text == "" || v.Phase == "settled" || v.Phase == "error" {
			return
		}
		v.ReasoningSeen = true
		if (v.Phase == "body" || v.Phase == "tool") && !newOutput {
			break
		}
		startWorkspaceReasoning(&v, now)
		if v.Phase != "thinking" {
			v.Thought = ""
			v.StreamThoughtParts = nil
		}
		v.ThoughtAt = time.Now().UnixMilli()
		v.ThoughtKind = event.ReasoningKind
		if v.ThoughtKind == "" {
			v.ThoughtKind = "text"
		}
		v.Phase = "thinking"
		if !v.HideThought {
			// Keep a bounded reading window, including chunks that arrived before
			// the UI's first snapshot. Animation never blocks the stream or tools.
			if event.ContentIndex != nil && event.OutputIndex != nil {
				v.StreamThoughtParts = appendWorkspaceThoughtPart(v.StreamThoughtParts, event)
				v.Thought = workspacePartsThoughtTail(v.StreamThoughtParts)
			} else {
				v.Thought = workspaceThoughtTail(v.Thought + event.Text)
			}
		}
	case EventDelta:
		finishWorkspaceReasoning(&v, now)
		if event.Text == "" {
			break
		}
		if v.BodyAt == 0 && event.Text != "" {
			v.BodyAt = time.Now().UnixMicro()
		}
		if v.NewBody {
			v.Text = ""
			v.StreamBodyParts = nil
			v.NewBody = false
		}
		v.Phase = "body"
		var text string
		if event.ContentIndex != nil && event.OutputIndex != nil {
			var changed bool
			v.StreamBodyParts, changed = appendWorkspaceBodyPart(v.StreamBodyParts, event)
			if changed {
				text = workspacePartsPrefix(v.StreamBodyParts, workspaceStreamTextLimit)
			} else {
				text = v.Text
			}
		} else if len(v.Text) >= workspaceStreamTextLimit {
			text = v.Text
		} else {
			text = utf8Prefix(v.Text+event.Text, workspaceStreamTextLimit)
		}
		if text != v.Text {
			v.BodyUpdatedAt = now
		}
		v.Text = text
	case EventBodyPreparing:
		finishWorkspaceReasoning(&v, now)
		v.Phase = "body"
	case EventToolPreparing:
		finishWorkspaceReasoning(&v, now)
		v.Phase = "tool"
	case EventReasoningDone:
		finishWorkspaceReasoning(&v, now)
		if v.Phase == "thinking" {
			v.Phase = "waiting"
		}
	case EventDone:
		finishWorkspaceReasoning(&v, now)
		delete(w.streamBodyFloor, role)
		v.Phase = "settled"
		v.StreamBodyParts, v.StreamThoughtParts = nil, nil
	case EventError:
		finishWorkspaceReasoning(&v, now)
		delete(w.streamBodyFloor, role)
		v.Phase = "error"
		v.StreamBodyParts, v.StreamThoughtParts = nil, nil
	default:
		return
	}
	if event.OutputIndex != nil {
		v.StreamOutputIndex, v.StreamOutputSeen = *event.OutputIndex, true
	}
	w.live[role] = v
}

func (w *Workspace) requestStart(role string, showReasoning bool) {
	w.taskRequestStart(role, 0, showReasoning)
}

// taskRequestStart pins the input for this model request. Store that identity
// with its receipts before another user input can become the displayed turn.
func (w *Workspace) toolTurnWriter(role, agent string, generation int, appendEvent func(string, any) error) func(string, any) error {
	if w == nil {
		return appendEvent
	}
	w.mu.Lock()
	live := w.live[role]
	w.mu.Unlock()
	if live.TurnID == "" || live.AgentID != agent || live.Generation != generation {
		return appendEvent
	}
	return func(kind string, value any) error {
		switch row := value.(type) {
		case ToolIntent:
			value = struct {
				ToolIntent
				TurnID string `json:"turn_id"`
			}{row, live.TurnID}
		case ToolTurn:
			row.TurnID = live.TurnID
			value = row
		}
		return appendEvent(kind, value)
	}
}

func (w *Workspace) taskRequestStart(role string, generation int, showReasoning bool, agents ...string) {
	w.mu.Lock()
	defer w.mu.Unlock()
	agentID := w.state.Roles[role]
	if len(agents) > 0 {
		if agentID != "" && agentID != agents[0] {
			return
		}
		agentID = agents[0]
	}
	turnID := ""
	for _, message := range w.state.Messages {
		if message.From == "user" && message.To == role && message.Generation == generation && (message.AgentID == "" || message.AgentID == agentID) && message.State != "queued" && message.State != "context" && message.State != "withdrawn" {
			turnID = message.ID
		}
	}
	v := w.live[role]
	if v.Generation != generation || v.AgentID != agentID || v.TurnID != turnID {
		v = WorkspaceLive{Revision: v.Revision}
	}
	finishWorkspaceReasoning(&v, time.Now().UnixMilli())
	delete(w.streamBodyFloor, role)
	w.live[role] = WorkspaceLive{AgentID: agentID, TurnID: turnID, Generation: generation, Phase: "waiting", BodyID: workspaceID(), Text: v.Text, NewBody: true, Revision: v.Revision + 1, HideThought: !showReasoning, ReasoningHistory: v.ReasoningHistory}
	if showReasoning && time.Now().UnixMilli()-v.ThoughtAt < 4000 {
		next := w.live[role]
		next.Thought, next.ThoughtAt, next.ThoughtKind = v.Thought, v.ThoughtAt, v.ThoughtKind
		w.live[role] = next
	}
}

// Maintenance responses never own a chat body. Preserve the last real progress
// while exposing only a truthful phase; accounting and checkpoint storage stay
// in the request/runtime path.
func (w *Workspace) compactionStart(role string) {
	w.mu.Lock()
	defer w.mu.Unlock()
	v := w.live[role]
	finishWorkspaceReasoning(&v, time.Now().UnixMilli())
	v.Phase, v.Thought = "compacting", ""
	v.Revision++
	w.live[role] = v
}

// Retired team records never block Matrix delivery.
func (w *Workspace) finishBoundary(role string) string { return "" }

const workspaceMaxStreamParts = 64

func workspacePartIndex(parts []protocol.WorkspaceStreamPart, outIdx, contentIdx int) (int, bool) {
	i := sort.Search(len(parts), func(k int) bool {
		return parts[k].OutputIndex > outIdx || (parts[k].OutputIndex == outIdx && parts[k].ContentIndex >= contentIdx)
	})
	if i < len(parts) && parts[i].OutputIndex == outIdx && parts[i].ContentIndex == contentIdx {
		return i, true
	}
	return i, false
}

func appendWorkspaceBodyPart(parts []protocol.WorkspaceStreamPart, event Event) ([]protocol.WorkspaceStreamPart, bool) {
	// Once a single body part holds at least workspaceStreamTextLimit+utf8.UTFMax bytes,
	// no bytes appended beyond that cap can ever enter the live 128 KiB UTF-8 prefix,
	// even if earlier parts are shortened by EventTextCorrection.
	const bodyPartCap = workspaceStreamTextLimit + utf8.UTFMax
	idx, found := workspacePartIndex(parts, *event.OutputIndex, *event.ContentIndex)
	if found {
		if len(parts[idx].Text) >= bodyPartCap {
			return parts, false
		}
		next := parts[idx].Text + event.Text
		if len(next) > bodyPartCap {
			next = utf8Prefix(next, bodyPartCap)
		}
		if next == parts[idx].Text {
			return parts, false
		}
		rows := append([]protocol.WorkspaceStreamPart(nil), parts...)
		rows[idx].Text = next
		return rows, true
	}
	if len(parts) >= workspaceMaxStreamParts && idx >= len(parts) {
		return parts, false
	}
	text := event.Text
	if len(text) > bodyPartCap {
		text = utf8Prefix(text, bodyPartCap)
	}
	rows := make([]protocol.WorkspaceStreamPart, 0, min(len(parts)+1, workspaceMaxStreamParts))
	rows = append(rows, parts[:idx]...)
	rows = append(rows, protocol.WorkspaceStreamPart{OutputIndex: *event.OutputIndex, ContentIndex: *event.ContentIndex, Text: text})
	rows = append(rows, parts[idx:]...)
	if len(rows) > workspaceMaxStreamParts {
		rows = rows[:workspaceMaxStreamParts]
	}
	return rows, true
}

func appendWorkspaceThoughtPart(parts []protocol.WorkspaceStreamPart, event Event) []protocol.WorkspaceStreamPart {
	// Bound per-part reasoning accumulation amortized at 2x the tail window so
	// multi-megabyte reasoning streams stay bounded while keeping exact tails.
	const thoughtPartCap = 2 * workspaceStreamTextLimit
	idx, found := workspacePartIndex(parts, *event.OutputIndex, *event.ContentIndex)
	if found {
		rows := append([]protocol.WorkspaceStreamPart(nil), parts...)
		next := rows[idx].Text + event.Text
		if len(next) > thoughtPartCap {
			next = workspaceThoughtTail(next)
		}
		rows[idx].Text = next
		return rows
	}
	text := event.Text
	if len(text) > thoughtPartCap {
		text = workspaceThoughtTail(text)
	}
	rows := make([]protocol.WorkspaceStreamPart, 0, len(parts)+1)
	rows = append(rows, parts[:idx]...)
	rows = append(rows, protocol.WorkspaceStreamPart{OutputIndex: *event.OutputIndex, ContentIndex: *event.ContentIndex, Text: text})
	rows = append(rows, parts[idx:]...)
	if len(rows) > workspaceMaxStreamParts {
		rows = rows[len(rows)-workspaceMaxStreamParts:]
	}
	return rows
}

func workspacePartsPrefix(parts []protocol.WorkspaceStreamPart, limit int) string {
	switch len(parts) {
	case 0:
		return ""
	case 1:
		return utf8Prefix(parts[0].Text, limit)
	}
	need := 0
	for _, part := range parts {
		need += len(part.Text)
		if need > limit {
			need = limit + 1
			break
		}
	}
	var text strings.Builder
	text.Grow(need)
	for _, part := range parts {
		remaining := need - text.Len()
		if remaining <= 0 {
			break
		}
		if len(part.Text) <= remaining {
			text.WriteString(part.Text)
		} else {
			text.WriteString(part.Text[:remaining])
			break
		}
	}
	return utf8Prefix(text.String(), limit)
}

func workspacePartsThoughtTail(parts []protocol.WorkspaceStreamPart) string {
	switch len(parts) {
	case 0:
		return ""
	case 1:
		return workspaceThoughtTail(parts[0].Text)
	}
	start := len(parts) - 1
	total := 0
	for ; start >= 0; start-- {
		total += len(parts[start].Text)
		if total >= workspaceStreamTextLimit {
			break
		}
	}
	if start < 0 {
		start = 0
	}
	var text strings.Builder
	text.Grow(total)
	for _, part := range parts[start:] {
		text.WriteString(part.Text)
	}
	return workspaceThoughtTail(text.String())
}

func hasWorkspacePartOutput(parts []protocol.WorkspaceStreamPart, outputIndex int) bool {
	for _, part := range parts {
		if part.OutputIndex == outputIndex {
			return true
		}
	}
	return false
}

func correctWorkspacePart(parts []protocol.WorkspaceStreamPart, event Event, limit int, keepTail bool) ([]protocol.WorkspaceStreamPart, bool) {
	idx, found := workspacePartIndex(parts, *event.OutputIndex, *event.ContentIndex)
	if !found {
		return parts, false
	}
	text := event.Text
	if limit > 0 && len(text) > limit {
		if keepTail {
			text = workspaceThoughtTail(text)
		} else {
			text = utf8Prefix(text, limit)
		}
	}
	if parts[idx].Text == text {
		return parts, false
	}
	rows := append([]protocol.WorkspaceStreamPart(nil), parts...)
	rows[idx].Text = text
	return rows, true
}

func workspacePartsText(parts []protocol.WorkspaceStreamPart) string {
	var text strings.Builder
	for _, part := range parts {
		text.WriteString(part.Text)
	}
	return text.String()
}

func workspaceThoughtTail(text string) string {
	start := max(0, len(text)-workspaceStreamTextLimit)
	for start < len(text) && !utf8.RuneStart(text[start]) {
		start++
	}
	return text[start:]
}
