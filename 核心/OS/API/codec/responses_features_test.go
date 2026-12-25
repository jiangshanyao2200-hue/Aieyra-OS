package codec

import (
	"encoding/json"
	"fmt"
	"strings"
	"testing"
)

func TestResponsesRejectUntrustedNativeTools(t *testing.T) {
	const patch = "*** Begin Patch\n*** End Patch"
	custom := func(name, body string) json.RawMessage {
		return rawJSON(map[string]string{"type": "custom_tool_call", "name": name, "call_id": "c", "input": body})
	}
	good := custom("apply_patch", patch)
	query := json.RawMessage(`{"type":"tool_search_call","execution":"client","call_id":"q","arguments":{"query":"glob_files"}}`)
	all := ResponseFeatures{NativePatch: true, ToolSearch: true}
	for _, tc := range []struct {
		name     string
		features ResponseFeatures
		items    []json.RawMessage
	}{
		{"unauthorized", ResponseFeatures{}, []json.RawMessage{good}},
		{"unknown custom", all, []json.RawMessage{custom("other", patch)}},
		{"partial", all, []json.RawMessage{custom("apply_patch", "*** Begin Patch")}},
		{"too large", all, []json.RawMessage{custom("apply_patch", "*** Begin Patch"+strings.Repeat("a", 256<<10)+"*** End Patch")}},
		{"duplicate", all, []json.RawMessage{good, good}},
		{"discovery disabled", ResponseFeatures{}, []json.RawMessage{query}},
		{"mixed", all, []json.RawMessage{good, query}},
		{"forged", all, []json.RawMessage{json.RawMessage(`{"type":"tool_search_output","tools":[]}`)}},
	} {
		if _, err := (ResponseEnvelope{Status: "completed", Output: tc.items}).MessageWithFeatures(tc.features); err == nil {
			t.Errorf("accepted %s", tc.name)
		}
	}
}

func TestResponsesNativePatchFragments(t *testing.T) {
	const patch = "*** Begin Patch\n*** End Patch"
	const item = `{"type":"custom_tool_call","id":"i","call_id":"c","name":"apply_patch","input":%q}`
	const delta = `{"type":"response.custom_tool_call_input.delta","output_index":0,"item_id":"i","delta":"*** Begin Patch"}`
	for _, tc := range []struct {
		name, end string
		late, ok  bool
	}{
		{"valid", patch, false, true}, {"late", patch, true, false}, {"conflicting final", "*** Begin Patch\n+extra\n*** End Patch", false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			frames := []string{`{"type":"response.output_item.added","output_index":0,"item":` + fmt.Sprintf(item, "") + `}`, delta,
				fmt.Sprintf(`{"type":"response.custom_tool_call_input.done","output_index":0,"item_id":"i","input":%q}`, patch)}
			if tc.late {
				frames = append(frames, delta)
			}
			frames = append(frames, `{"type":"response.output_item.done","output_index":0,"item":`+fmt.Sprintf(item, patch)+`}`, `{"type":"response.completed","response":{"id":"r","status":"completed","output":[`+fmt.Sprintf(item, tc.end)+`]}}`)
			var calls int
			err := ReadResponseStreamWithFeatures(strings.NewReader("data: "+strings.Join(frames, "\n\ndata: ")+"\n\n"), func(e Event) error {
				if e.Kind == EventResponse {
					calls += len(e.Message.ToolCalls)
				}
				return nil
			}, ResponseFeatures{NativePatch: true})
			if (err == nil) != tc.ok || (tc.ok && calls != 1) || (!tc.ok && calls != 0) {
				t.Fatalf("err=%v calls=%d", err, calls)
			}
		})
	}
}
