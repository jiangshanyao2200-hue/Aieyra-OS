package parameters

import "testing"

func TestLearnedEnforcesNestedDenylistAndStructuralChecks(t *testing.T) {
	specs := []Spec{
		{Key: "bad_max", Type: "integer", Min: 1, Max: 1000, WirePath: []string{"generationConfig", "maxOutputTokens"}, Source: "doc"},
		{Key: "bad_fmt", Type: "enum", Values: []string{"json"}, WirePath: []string{"text", "format"}, Source: "doc"},
		{Key: "bad_root", Type: "enum", Values: []string{"high"}, WirePath: []string{"reasoning"}, Source: "doc"},
		{Key: "bad_nest", Type: "boolean", WirePath: []string{"custom", "nested"}, Source: "doc"},
		{Key: "ok_top", Type: "boolean", WirePath: []string{"enable_custom_flag"}, Source: "doc"},
	}
	opts := map[string]any{
		"bad_max":  500,
		"bad_fmt":  "json",
		"bad_root": "high",
		"bad_nest": true,
		"ok_top":   true,
	}
	out := Learned(Profile{Specs: specs, Options: opts})
	if _, leaked := out["generationConfig"]; leaked {
		t.Fatalf("reserved nested generationConfig.maxOutputTokens passed Learned: %+v", out)
	}
	if _, leaked := out["text"]; leaked {
		t.Fatalf("reserved text.format passed Learned: %+v", out)
	}
	if _, leaked := out["reasoning"]; leaked {
		t.Fatalf("scalar overwrite of reasoning container passed Learned: %+v", out)
	}
	if _, leaked := out["custom"]; leaked {
		t.Fatalf("non-container nested path passed Learned: %+v", out)
	}
	if out["enable_custom_flag"] != true {
		t.Fatalf("valid top-level parameter dropped: %+v", out)
	}
}

func TestApplyGenericSetsGoogleResponseMimeTypeBeforeCatalogReturn(t *testing.T) {
	rule := &Rule{
		Protocol: ProtocolGoogle,
		Defaults: map[string]any{"reasoning_enabled": false},
	}
	body := map[string]any{}
	ApplyGeneric(Profile{
		Generic:        true,
		Protocol:       ProtocolGoogle,
		ResponseFormat: "json_object",
		Rule:           rule,
	}, body, true)
	gen, ok := body["generationConfig"].(map[string]any)
	if !ok || gen["responseMimeType"] != "application/json" {
		t.Fatalf("expected generationConfig.responseMimeType=application/json even with catalog rule, got %+v", body)
	}
}
