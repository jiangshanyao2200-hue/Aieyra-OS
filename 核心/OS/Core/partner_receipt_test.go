package CORE

import "testing"

func TestPartnerCancelledReceiptPersistsWithoutAssistantOutput(t *testing.T) {
	m := &AgentManager{dir: t.TempDir()}
	r := AgentRecord{
		ID: "member", Generation: 1, State: "cancelled",
		Spec:  AgentSpec{RequestID: "program/executor/pair/proj-a", ProfileID: programContactID("executor")},
		Turns: map[string]string{"joint": "look"}, TurnGenerations: map[string]int{"joint": 1, "binding": 1},
	}
	check := func(before, want int) {
		t.Helper()
		out, _, err := m.conversationMessages(r, before)
		if err != nil || len(out) != want || out[0]["from"] != "user" || out[1]["state"] != "cancelled" || out[1]["text"] != "" || out[1]["id"] != "member:1:reply" {
			t.Fatalf("cancelled generation missing or duplicated: %#v, err=%v", out, err)
		}
	}
	check(0, 2)
	r.History = []AgentOutcome{{Generation: 1, State: "cancelled"}}
	r.State = "completed"
	r.Generation = 2
	r.Result = "second"
	r.Turns["again"] = "next"
	r.TurnGenerations["again"] = 2
	check(0, 4)
	check(2, 2)
	r.Spec.RequestID = "private"
	if rows, _, err := m.conversationMessages(r, 2); err != nil || len(rows) != 1 {
		t.Fatalf("unrelated view changed: %#v %v", rows, err)
	}
}
