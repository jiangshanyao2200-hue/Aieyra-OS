package protocol

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestReportDeliveryMetadataRoundTrip(t *testing.T) {
	var old WorkspaceDocument
	if err := json.Unmarshal([]byte(`{"id":"original","revision":4}`), &old); err != nil {
		t.Fatal(err)
	}
	data, err := json.Marshal(old)
	if err != nil || strings.Contains(string(data), "delivery_") || old.Revision != 4 {
		t.Fatal("legacy shape changed", string(data), err)
	}
	next := old
	next.DeliveryScope = strings.Repeat("3", 32)
	next.DeliveryKey = "daily-30"
	next.DeliveryVersion = 2
	data, err = json.Marshal(next)
	if err != nil {
		t.Fatal(err)
	}
	var response WorkspaceDocument
	if err := json.Unmarshal(data, &response); err != nil || response != next || !strings.Contains(string(data), `"delivery_version":2`) || !strings.Contains(string(data), `"delivery_key":"daily-30"`) {
		t.Fatal(string(data), err)
	}
}
