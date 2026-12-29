package text

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestPreviewRejectsDuplicateCaseFoldedAndNonObjectReceipts(t *testing.T) {
	validID := "mod:example.demo@" + strings.Repeat("a", 64)
	valid := json.RawMessage(`{"package":"` + validID + `","state":"completed"}`)
	if out, ok := Preview(valid); !ok || !strings.Contains(out, validID) {
		t.Fatalf("valid receipt rejected: ok=%v out=%q", ok, out)
	}
	for _, bad := range []json.RawMessage{
		json.RawMessage(`null`),
		json.RawMessage(`[]`),
		json.RawMessage(`{"Package":"` + validID + `"}`),
		json.RawMessage(`{"package":"invalid","package":"` + validID + `"}`),
		json.RawMessage(`{"package":"` + validID + `"} {}`),
	} {
		if _, ok := Preview(bad); ok {
			t.Fatalf("Preview accepted invalid receipt: %s", string(bad))
		}
	}
}
