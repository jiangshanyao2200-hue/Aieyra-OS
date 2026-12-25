//go:build live

package CORE

import (
	"context"
	"encoding/json"
	"reflect"
	"strings"
	"testing"
	"time"
)

// Synthetic declarations and fixtures only. Nothing from the installation,
// local library, actual sessions, project names or paths enters these requests.
func TestLiveDeepSeekVera(t *testing.T) {
	s := syntheticDeepSeek(t)
	cli := New(s)
	ctx, cancel := context.WithTimeout(context.Background(), 100*time.Second)
	defer cancel()
	for _, step := range []struct {
		d    ToolDefinition
		args string
	}{
		{specialistDispatchDefinition(true, true), `{"action":"program_send","program":"workstation","request_id":"ticket-7","reason":"test","message":"Check lab."}`},
		{matrixWorkDefinition(), `{"action":"catalog","project":"lab"}`},
		{matrixWorkDefinition(), `{"action":"run","project":"lab","tool":"outline","version":"1.0.0","text":"pear"}`},
	} {
		name := step.d.Name
		d := step.d
		d.Description = "Synthetic function interoperability test. Use the exact requested arguments."
		defs := []ToolDefinition{d}
		history := []Message{{Role: RoleUser, Content: "Call " + name + " exactly once with the following arguments. No extra fields. Then if the receipt contains an error, reply with its exact error code and nothing else. " + step.args}}
		reply, usage, err := completeAgent(ctx, cli, s, history, defs)
		if err != nil || usage == nil || len(reply.ToolCalls) != 1 {
			t.Fatalf("failed %s (%T)", name, err)
		}
		call := reply.ToolCalls[0]
		var got, want any
		if call.Function.Name != name || call.ID == "" || json.Unmarshal([]byte(call.Function.Arguments), &got) != nil || json.Unmarshal([]byte(step.args), &want) != nil || !reflect.DeepEqual(got, want) {
			t.Fatal("unexpected arguments, no local execution", name)
		}
		if strings.Contains(step.args, "\"run\"") {
			history = append(history, reply, Message{Role: RoleTool, ToolCallID: call.ID, Name: name, Content: `{"ok":false,"error":"LAB_37_DENIED"}`})
			final, usage, err := completeAgent(ctx, cli, s, history, defs)
			if err != nil || usage == nil || len(final.ToolCalls) > 0 || strings.TrimSpace(final.Content) != "LAB_37_DENIED" {
				t.Fatalf("failed error receipt (%T)", err)
			}
		}
	}
}
