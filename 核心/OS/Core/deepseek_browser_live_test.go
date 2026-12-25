//go:build live

package CORE

import (
	"context"
	"encoding/json"
	"reflect"
	"testing"
	"time"
)

// Exercise production schemas using synthetic arguments. A real provider never
// receives page data, the local desktop address, a user prompt or a filesystem path.
func TestLiveDeepSeekNavi(t *testing.T) {
	s := syntheticDeepSeek(t)
	client := New(s)
	ctx, cancel := context.WithTimeout(context.Background(), 70*time.Second)
	defer cancel()
	for _, step := range []struct {
		definition ToolDefinition
		args       string
	}{
		{specialistDispatchDefinition(true), `{"action":"program_send","program":"browser","request_id":"fixture-9","reason":"synthetic check","message":"Inspect the synthetic tab."}`},
		{naviToolDefinition(), `{"action":"snapshot","tab_id":"fixture-9"}`},
		{naviToolDefinition(), `{"action":"fill","revision":"rev-9","tab_id":"fixture-9","element_id":"3","value":"demo"}`},
	} {
		name := step.definition.Name
		text := "Controlled interoperability check. Call " + name + " exactly once with these exact arguments, no additional fields. No prose. " + step.args
		reply, usage, err := completeAgent(ctx, client, s, []Message{{Role: RoleUser, Content: text}}, []ToolDefinition{step.definition})
		if err != nil || usage == nil || len(reply.ToolCalls) != 1 {
			t.Fatalf("%s failed (%T), %d calls", name, err, len(reply.ToolCalls))
		}
		c := reply.ToolCalls[0]
		var got, want any
		if c.ID == "" || c.Function.Name != name || json.Unmarshal([]byte(c.Function.Arguments), &got) != nil || json.Unmarshal([]byte(step.args), &want) != nil || !reflect.DeepEqual(got, want) {
			t.Fatal("unexpected function arguments", name)
		}
		if name == "browser" {
			if _, _, err := browserArguments(c.Function.Arguments); err != nil {
				t.Fatal(err)
			}
		}
		t.Log("official synthetic response validated", name)
	}
}
