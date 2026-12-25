package CORE

import (
	"encoding/json"
	"github.com/aieyra/aieyra-os/api/codec"
	"strings"
	"testing"
	"time"
)

func TestDeepSeekReceiptAccounting(t *testing.T) {
	for _, status := range []string{"completed", "incomplete", "failed"} {
		const usage = `{"input_tokens":500,"input_tokens_details":{"cached_tokens":500},"output_tokens":20,"output_tokens_details":{"safety_tokens":3,"reasoning_tokens":8},"server_tool_use":{"tool_search":2,"tool_fetch":3,"tool_image_search":1}}`
		data := "data: " + `{"type":"response.created","response":{"id":"r","status":"in_progress","usage":null}}` + "\n\ndata: " + `{"type":"response.` + status + `","response":{"id":"r","status":"` + status + `","output":[],"usage":` + usage + `}}` + "\n\n"
		var rows []AgentUsage
		err := codec.ReadResponseStream(strings.NewReader(data), func(e Event) error {
			if e.Kind == EventUsage && e.Usage != nil {
				wire, _ := json.Marshal(e.Usage)
				var copied Usage
				if err := json.Unmarshal(wire, &copied); err != nil {
					return err
				}
				if !copied.CacheMissKnown || copied.PromptCacheMissTokens != 0 {
					t.Error("lost explicit zero miss")
				}
				rows = append(rows, agentUsage(1, "model", time.Second, &copied))
			}
			return nil
		})
		if (err != nil) != (status == "failed") || len(rows) != 1 {
			t.Fatalf("%s: %v, %d receipts", status, err, len(rows))
		}
		acc := mergeWorkspaceUsage(workspaceUsage(rows), workspaceUsage([]AgentUsage{{Kind: "deepseek_search", ServiceRequests: 1}, {Kind: "deepseek_fetch", ServiceRequests: 1}}))
		for k, want := range map[string]int{"samples": 1, "reported": 1, "total_tokens": 520, "cached_tokens": 500, "cache_input_tokens": 500, "safety_tokens": 3, "reasoning_tokens": 8, "tool_search": 2, "tool_fetch": 3, "tool_image_search": 1, "direct_fetch_requests": 1, "direct_search_requests": 1} {
			if acc[k] != want {
				t.Fatalf("%s: %s=%v want %d", status, k, acc[k], want)
			}
		}
	}
}

func TestDeepSeekExtendedSearchAdmission(t *testing.T) {
	s := Defaults()
	s.APIKey = "synthetic"
	for _, model := range []string{ModelFlash, ModelV4Pro} {
		s.Model = model
		d := webSearchDefinitionFor(s)
		encoded, _ := json.Marshal(d.Parameters)
		if !strings.Contains(string(encoded), "fetch") || strings.Contains(string(encoded), "pro_search") || strings.Contains(string(encoded), "read_url") != (model == ModelFlash) {
			t.Fatal("wrong web operations", model)
		}
	}
	s.BaseURL = "https://example.test/v1"
	if extendedWeb(s) || deepSeekAppendOnly(s) {
		t.Fatal("relay inherited official profile")
	}
}
