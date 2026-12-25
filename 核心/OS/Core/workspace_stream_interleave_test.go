package CORE

import (
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/api/codec"
)

func TestWorkspaceInterleavedResponseDisplay(t *testing.T) {
	t.Run("same-length-correction-delta-to-done", func(t *testing.T) {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.taskRequestStart(WorkspaceMatrix, 1, true)
		var complete *Message
		stream := responseFrame(map[string]any{"type": "response.output_text.delta", "output_index": 0, "content_index": 0, "item_id": "item_text", "delta": "AB"})
		stream += responseFrame(map[string]any{"type": "response.output_text.done", "output_index": 0, "content_index": 0, "item_id": "item_text", "text": "AC"})
		stream += terminalFrame("completed", responseTextItem("AC"))
		if err := codec.ReadResponseStream(strings.NewReader(stream), func(e Event) error {
			if e.Kind == EventResponse {
				complete = e.Message
			}
			w.taskStream(WorkspaceMatrix, 1, e)
			return nil
		}); err != nil {
			t.Fatal(err)
		}
		if complete == nil || complete.Content != "AC" {
			t.Fatalf("saved message mismatch: %+v", complete)
		}
		if v := w.live[WorkspaceMatrix]; v.Text != "AC" || v.Phase != "settled" {
			t.Fatalf("live text diverged from saved same-length correction: %+v", v)
		}
	})

	t.Run("body-and-tool-interleave-late-body-suffix", func(t *testing.T) {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.taskRequestStart(WorkspaceMatrix, 2, true)
		var complete *Message
		msgItem := map[string]any{"id": "item_text", "type": "message", "status": "completed", "content": []any{map[string]any{"type": "output_text", "text": "ABCD"}}}
		toolItem := map[string]any{"id": "fc1", "type": "function_call", "status": "completed", "call_id": "call_1", "name": "read_file", "arguments": `{"path":"a.txt"}`}
		stream := responseFrame(map[string]any{"type": "response.output_text.delta", "output_index": 0, "content_index": 0, "item_id": "item_text", "delta": "AB"})
		stream += responseFrame(map[string]any{"type": "response.function_call_arguments.delta", "output_index": 1, "item_id": "fc1", "delta": `{"path":"a.txt"}`})
		stream += responseFrame(map[string]any{"type": "response.output_text.done", "output_index": 0, "content_index": 0, "item_id": "item_text", "text": "ABCD"})
		stream += terminalFrame("completed", rawJSON(msgItem), rawJSON(toolItem))
		if err := codec.ReadResponseStream(strings.NewReader(stream), func(e Event) error {
			if e.Kind == EventResponse {
				complete = e.Message
			}
			w.taskStream(WorkspaceMatrix, 2, e)
			return nil
		}); err != nil {
			t.Fatal(err)
		}
		if complete == nil || complete.Content != "ABCD" {
			t.Fatalf("saved message mismatch: %+v", complete)
		}
		if v := w.live[WorkspaceMatrix]; v.Text != "ABCD" {
			t.Fatalf("FIRST DIVERGENCE: output_index=0 suffix dropped after output_index=1 EventToolPreparing; live=%q saved=%q", v.Text, complete.Content)
		}
	})

	t.Run("disconnect-retry-clears-abandoned-draft", func(t *testing.T) {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.taskRequestStart(WorkspaceMatrix, 3, true)
		idx, part := 0, 0
		w.taskStream(WorkspaceMatrix, 3, Event{Kind: EventDelta, OutputIndex: &idx, ContentIndex: &part, Text: "abandoned draft"})
		revBefore := w.live[WorkspaceMatrix].Revision
		w.taskStream(WorkspaceMatrix, 3, Event{Kind: EventRetry})
		if v := w.live[WorkspaceMatrix]; v.Phase != "retry" || v.Text != "" || v.Revision <= revBefore {
			t.Fatalf("EventRetry did not cleanly reset live state: %+v", v)
		}
		w.taskStream(WorkspaceMatrix, 3, Event{Kind: EventDelta, OutputIndex: &idx, ContentIndex: &part, Text: "clean retry answer"})
		if v := w.live[WorkspaceMatrix]; v.Text != "clean retry answer" {
			t.Fatalf("retried body contaminated by abandoned draft: %+v", v)
		}
	})

	t.Run("adjacent-generation-isolation", func(t *testing.T) {
		w := &Workspace{live: map[string]WorkspaceLive{}}
		w.taskRequestStart(WorkspaceMatrix, 10, true)
		w.taskStream(WorkspaceMatrix, 10, Event{Kind: EventDelta, Text: "gen10"})
		w.taskRequestStart(WorkspaceMatrix, 11, true)
		w.taskStream(WorkspaceMatrix, 11, Event{Kind: EventDelta, Text: "gen11"})
		// Late event from generation 10 must be ignored
		w.taskStream(WorkspaceMatrix, 10, Event{Kind: EventDelta, Text: "STALE_GEN10"})
		if v := w.live[WorkspaceMatrix]; v.Generation != 11 || v.Text != "gen11" {
			t.Fatalf("generation 10 bled into generation 11: %+v", v)
		}
	})
}
