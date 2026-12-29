package parameters_test

import (
	"math"
	"testing"

	"github.com/aieyra/aieyra-os/api/parameters"
)

func TestWave122ReservedWireSegmentsAndGenericValidation(t *testing.T) {
	for _, blocked := range [][]string{{"user_id"}, {"User_ID"}, {"prompt_cache_retention"}, {"extra_body"}} {
		if parameters.ValidPath(parameters.Spec{Key: "custom", Type: "boolean", WirePath: blocked, Source: "fixture doc"}) {
			t.Fatalf("expected reserved wire segment %v to be rejected", blocked)
		}
	}

	// Invalid generic option types/values must be ignored rather than injected raw into wire body.
	body := map[string]any{}
	parameters.ApplyGeneric(parameters.Profile{
		Generic:  true,
		Protocol: parameters.ProtocolResponses,
		Options: map[string]any{
			"service_tier":      "malicious-tier",
			"reasoning_effort":  "inject\nheader",
			"reasoning_budget":  -500,
			"reasoning_summary": []string{"bad"},
		},
	}, body, true)
	if _, exists := body["service_tier"]; exists {
		t.Fatalf("invalid service_tier leaked: %#v", body)
	}
	if _, exists := body["reasoning"]; exists {
		t.Fatalf("invalid reasoning options leaked: %#v", body)
	}

	// Non-integer / NaN reasoning_budget rejected in Google & Messages protocols.
	for _, proto := range []string{parameters.ProtocolGoogle, parameters.ProtocolMessages} {
		for _, badBudget := range []any{-1, 1.5, 5000000, "4096", math.NaN()} {
			b := map[string]any{}
			parameters.ApplyGeneric(parameters.Profile{
				Generic:  true,
				Protocol: proto,
				Options:  map[string]any{"reasoning_budget": badBudget},
			}, b, true)
			if len(b) != 0 {
				t.Fatalf("proto %s accepted bad budget %#v: %#v", proto, badBudget, b)
			}
		}
	}

	// Counterexample: valid service_tier + reasoning_summary + reasoning_effort succeed.
	validBody := map[string]any{}
	parameters.ApplyGeneric(parameters.Profile{
		Generic:  true,
		Protocol: parameters.ProtocolResponses,
		Options: map[string]any{
			"service_tier":      "priority",
			"reasoning_effort":  "high",
			"reasoning_summary": "concise",
			"reasoning_budget":  2048,
		},
	}, validBody, true)
	if validBody["service_tier"] != "priority" {
		t.Fatalf("valid service_tier dropped: %#v", validBody)
	}
	reasoning, _ := validBody["reasoning"].(map[string]any)
	if reasoning["effort"] != "high" || reasoning["summary"] != "concise" || reasoning["max_tokens"] != float64(2048) {
		t.Fatalf("valid reasoning options dropped: %#v", validBody)
	}
}
