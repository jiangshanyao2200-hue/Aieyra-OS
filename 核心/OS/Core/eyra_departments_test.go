// AI-CHAIN: core.rpc -> link.canvas | Home specialists return through the same generation-bound channel. | eyra | eyra.chat
package CORE

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
)

func TestMatrixHomeDispatch(t *testing.T) {
	for _, target := range []string{"settings", "operations", "link", "center"} {
		t.Run(target, func(t *testing.T) {
			useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
			var sent, worked, received atomic.Int32
			m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
				var req struct {
					Tools []ToolDefinition
					Input []struct {
						Type, Output string
						CallID       string `json:"call_id"`
					}
				}
				if e := json.NewDecoder(r.Body).Decode(&req); e != nil {
					t.Error(e)
					return
				}
				var schema string
				for _, tool := range req.Tools {
					if tool.Name == "delegate_task" {
						schema = string(rawJSON(tool.Parameters))
					}
				}
				if schema == "" {
					worked.Add(1)
					fixtureAnswer(w, "answer", "office-result-"+target, nil)
					return
				}
				if !strings.Contains(schema, `"`+target+`"`) {
					t.Errorf("no dispatch binding %.420s", schema)
					fixtureAnswer(w, "none", "missing", nil)
					return
				}
				var gen int
				for _, item := range req.Input {
					if item.Type != "function_call_output" {
						continue
					}
					switch item.CallID {
					case "send":
						var receipt struct{ Data struct{ Generation int } }
						if json.Unmarshal([]byte(item.Output), &receipt) != nil || receipt.Data.Generation < 1 {
							t.Errorf("dispatch failed %.400s", item.Output)
							fixtureAnswer(w, "broken", "failed", nil)
							return
						}
						gen = receipt.Data.Generation
					case "result":
						if !strings.Contains(item.Output, "office-result-"+target) {
							t.Errorf("missing result %.400s", item.Output)
						}
						received.Add(1)
						fixtureAnswer(w, "final", "received", nil)
						return
					}
				}
				args := map[string]any{"program": target}
				id := "send"
				if gen > 0 {
					id = "result"
					args["action"], args["generation"], args["timeout_ms"] = "program_result", gen, 5000
				} else {
					sent.Add(1)
					args["action"], args["reason"], args["message"], args["request_id"] = "program_send", "fixture", "Report the fixture marker only", "test-office"
				}
				fixtureAnswer(w, id, "", []any{map[string]any{"type": "function_call", "name": "delegate_task", "id": "fc_" + id, "call_id": id, "arguments": string(rawJSON(args))}})
			})
			sessionExperienceModels(t, m)
			h, home := openCoreLinkHome(t, m.config, dir)
			defer h.Close()
			contextTestTurn(t, home, "delegate to "+target)
			if sent.Load() != 1 || worked.Load() != 1 || received.Load() != 1 {
				t.Fatal("unexpected dispatch", sent.Load(), worked.Load(), received.Load())
			}
		})
	}
}
