package parameters

import (
	"math"
	"testing"
)

func TestWave97ParametersBlocksBillingAndControlFieldsAndCleansThinking(t *testing.T) {
	// 1) Billing multipliers & protocol control fields blocked by safeWirePath & Learned
	for _, badPath := range [][]string{
		{"n"},
		{"max_completion_tokens"},
		{"parallel_tool_calls"},
		{"user"},
		{"prompt_cache_key"},
		{"tool_config"},
		{"toolConfig"},
		{"functions"},
		{"function_call"},
		{"generationConfig", "candidateCount"},
		{"generationConfig", "responseSchema"},
		{"generationConfig", "responseJsonSchema"},
	} {
		if safeWirePath(badPath) {
			t.Fatalf("expected reserved wire path %v to be blocked", badPath)
		}
	}

	// 2) Learned rejects invalid Spec bounds (NaN/out-of-range) and reserved keys
	out := Learned(Profile{
		Specs: []Spec{
			{Key: "n", Type: "integer", Min: 1, Max: 10, WirePath: []string{"custom_n"}},
			{Key: "bad_range", Type: "number", Min: math.NaN(), Max: 10, WirePath: []string{"custom_val"}},
			{Key: "ok_flag", Type: "boolean", WirePath: []string{"custom_flag"}},
		},
		Options: map[string]any{"n": 5, "bad_range": 2.0, "ok_flag": true},
	})
	if _, leaked := out["custom_n"]; leaked {
		t.Fatalf("reserved key 'n' must be rejected by Learned: %+v", out)
	}
	if _, leaked := out["custom_val"]; leaked {
		t.Fatalf("NaN-bounded spec must be rejected by Learned: %+v", out)
	}
	if out["custom_flag"] != true {
		t.Fatalf("valid custom_flag missing: %+v", out)
	}

	// 3) ApplyGeneric Google: reasoning_budget removes thinkingLevel so Gemini never gets both
	gBody := map[string]any{}
	ApplyGeneric(Profile{
		Generic:  true,
		Protocol: ProtocolGoogle,
		Options:  map[string]any{"reasoning_effort": "high", "reasoning_budget": 2048},
	}, gBody, true)
	tc := gBody["generationConfig"].(map[string]any)["thinkingConfig"].(map[string]any)
	if _, both := tc["thinkingLevel"]; both {
		t.Fatalf("Google thinkingConfig must not contain both thinkingLevel and thinkingBudget: %+v", tc)
	}
	if tc["thinkingBudget"] != 2048 && tc["thinkingBudget"] != float64(2048) {
		t.Fatalf("expected thinkingBudget=2048, got %+v", tc)
	}

	// 4) ApplyGeneric Messages: disabling thinking deletes pre-existing output_config
	mBody := map[string]any{"output_config": map[string]any{"effort": "high"}}
	ApplyGeneric(Profile{
		Generic:  true,
		Protocol: ProtocolMessages,
		Options:  map[string]any{"reasoning_enabled": false},
	}, mBody, true)
	if _, leaked := mBody["output_config"]; leaked {
		t.Fatalf("disabling Messages thinking must clear stale output_config: %+v", mBody)
	}

	// 5) ApplyCatalog clears stale generationConfig.thinkingConfig
	cBody := map[string]any{"generationConfig": map[string]any{"thinkingConfig": map[string]any{"thinkingBudget": 9999}}}
	ApplyCatalog(Profile{
		Protocol: ProtocolGoogle,
		Rule:     &Rule{StreamOnly: true},
	}, cBody, false)
	if _, leaked := cBody["generationConfig"].(map[string]any)["thinkingConfig"]; leaked {
		t.Fatalf("ApplyCatalog must clear stale generationConfig.thinkingConfig: %+v", cBody)
	}
}
