package codec

import (
	"encoding/json"
	"testing"
)

func TestResponsesSearchCallBoundary(t *testing.T) {
	for _, data := range []string{
		`{"type":"tool_search_call","call_id":"id","execution":"client","status":"in_progress","arguments":{"query":"glob_files"}}`,
		`{"type":"tool_search_call","call_id":" id ","execution":"client","arguments":{"query":"glob_files"}}`,
		`{"type":"tool_search_call","call_id":"id","execution":"client","arguments":"{}"}`,
		`{"type":"tool_search_call","call_id":"id","execution":"server","arguments":{"query":"glob_files"}}`,
		`{"type":"tool_search_call","call_id":"id","execution":"client","arguments":{"query":"\n"}}`,
	} {
		if _, err := (ResponseEnvelope{Status: "completed", Output: []json.RawMessage{json.RawMessage(data)}}).MessageWithFeatures(ResponseFeatures{ToolSearch: true}); err == nil {
			t.Fatal(data)
		}
	}
}
