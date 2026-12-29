// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/parameters/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestCloneOptionsDetachesSnapshotAndKeepsExplicitValues; TestGenericMappingsKeepExplicitFalseAndZero; TestReviewedRuleWinsAndStreamConstraintIsPerRequest; TestDescriptorRejectsIdentityAndNonFiniteValues
// Impact: python -B scripts/code-atlas.py show API/parameters/parameters_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package parameters_test

import (
	"encoding/json"
	"math"
	"reflect"
	"testing"

	"github.com/aieyra/aieyra-os/api/parameters"
)

func TestCloneOptionsDetachesSnapshotAndKeepsExplicitValues(t *testing.T) {
	if parameters.CloneOptions(nil) != nil || parameters.CloneOptions(map[string]any{}) == nil {
		t.Fatal("missing and empty options must remain distinct")
	}
	source := map[string]any{
		"enabled": false, "limit": 0,
		"stops": []string{"end"}, "nested": map[string]any{"mode": "auto"},
	}
	copy := parameters.CloneOptions(source)
	if copy["enabled"] != false || copy["limit"] != float64(0) {
		t.Fatalf("explicit parameter changed: %#v", copy)
	}
	copy["stops"].([]any)[0] = "changed"
	copy["nested"].(map[string]any)["mode"] = "off"
	if source["stops"].([]string)[0] != "end" || source["nested"].(map[string]any)["mode"] != "auto" {
		t.Fatal("copy aliased the saved profile")
	}
	if parameters.CloneOptions(map[string]any{"invalid": math.NaN()}) != nil {
		t.Fatal("invalid options were partially copied")
	}
}

func TestGenericMappingsKeepExplicitFalseAndZero(t *testing.T) {
	for _, tc := range []struct {
		name    string
		profile parameters.Profile
		want    map[string]any
	}{
		{"google-budget", parameters.Profile{Protocol: parameters.ProtocolGoogle, Options: map[string]any{"reasoning_budget": 0}}, map[string]any{"generationConfig": map[string]any{"thinkingConfig": map[string]any{"includeThoughts": true, "thinkingBudget": float64(0)}}}},
		{"google-none-effort", parameters.Profile{Protocol: parameters.ProtocolGoogle, Options: map[string]any{"reasoning_effort": "none"}}, map[string]any{"generationConfig": map[string]any{"thinkingConfig": map[string]any{"includeThoughts": false, "thinkingBudget": 0}}}},
		{"google-disabled", parameters.Profile{Protocol: parameters.ProtocolGoogle, Options: map[string]any{"reasoning_enabled": false}}, map[string]any{"generationConfig": map[string]any{"thinkingConfig": map[string]any{"includeThoughts": false, "thinkingBudget": 0}}}},
		{"google-disabled-overrides-budget", parameters.Profile{Protocol: parameters.ProtocolGoogle, Options: map[string]any{"reasoning_enabled": false, "reasoning_budget": 4096}}, map[string]any{"generationConfig": map[string]any{"thinkingConfig": map[string]any{"includeThoughts": false, "thinkingBudget": 0}}}},
		{"google-xhigh-clamp", parameters.Profile{Protocol: parameters.ProtocolGoogle, Options: map[string]any{"reasoning_effort": "xhigh"}}, map[string]any{"generationConfig": map[string]any{"thinkingConfig": map[string]any{"includeThoughts": true, "thinkingLevel": "HIGH"}}}},
		{"google-minimal", parameters.Profile{Protocol: parameters.ProtocolGoogle, Options: map[string]any{"reasoning_effort": "minimal"}}, map[string]any{"generationConfig": map[string]any{"thinkingConfig": map[string]any{"includeThoughts": true, "thinkingLevel": "MINIMAL"}}}},
		{"messages-disabled", parameters.Profile{Protocol: parameters.ProtocolMessages, Options: map[string]any{"reasoning_enabled": false}}, map[string]any{"thinking": map[string]any{"type": "disabled"}}},
		{"messages-disabled-overrides-effort", parameters.Profile{Protocol: parameters.ProtocolMessages, Options: map[string]any{"reasoning_enabled": false, "reasoning_effort": "high"}}, map[string]any{"thinking": map[string]any{"type": "disabled"}}},
		{"messages-disabled-overrides-budget", parameters.Profile{Protocol: parameters.ProtocolMessages, Options: map[string]any{"reasoning_enabled": false, "reasoning_budget": 4096}}, map[string]any{"thinking": map[string]any{"type": "disabled"}}},
		{"messages-none-effort", parameters.Profile{Protocol: parameters.ProtocolMessages, Options: map[string]any{"reasoning_effort": "none"}}, map[string]any{"thinking": map[string]any{"type": "disabled"}}},
		{"responses-summary", parameters.Profile{Protocol: parameters.ProtocolResponses, Options: map[string]any{"reasoning_summary": "none", "reasoning_enabled": false}}, map[string]any{"reasoning": map[string]any{"summary": "none", "enabled": false}}},
		{"chat-router", parameters.Profile{Protocol: parameters.ProtocolChat, OpenRouter: true, Options: map[string]any{"reasoning_effort": "low"}}, map[string]any{"reasoning": map[string]any{"effort": "low"}}},
		{"vendor-default", parameters.Profile{Protocol: parameters.ProtocolResponses, OpenCode: true}, map[string]any{}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tc.profile.Generic = true
			before, _ := json.Marshal(tc.profile)
			body := map[string]any{"temperature": 0.5, "top_p": 0.8}
			parameters.ApplyGeneric(tc.profile, body, true)
			if !reflect.DeepEqual(body, tc.want) {
				t.Fatal(body, tc.want)
			}
			after, _ := json.Marshal(tc.profile)
			if string(before) != string(after) {
				t.Fatal("profile modified")
			}
		})
	}
}

func TestReviewedRuleWinsAndStreamConstraintIsPerRequest(t *testing.T) {
	rule := parameters.Rule{Protocol: parameters.ProtocolChat, StreamOnly: true, Defaults: map[string]any{"reasoning_enabled": true}, ParameterSpecs: []parameters.Spec{
		{Key: "reasoning_enabled", Type: "boolean", WirePath: []string{"enable_thinking"}},
		{Key: "reasoning_effort", Type: "enum", Values: []string{"low", "high"}, WirePath: []string{"reasoning_effort"}},
		{Key: "reasoning_budget", Type: "integer", Min: 0, Max: 100, WirePath: []string{"thinking_budget"}},
	}}
	p := parameters.Profile{Generic: true, Protocol: parameters.ProtocolChat, Rule: &rule, Options: map[string]any{"reasoning_budget": 0, "reasoning_effort": "high"}}
	before, _ := json.Marshal(p)
	for _, streaming := range []bool{true, false, true} {
		body := map[string]any{"reasoning": map[string]any{"effort": "generic"}}
		parameters.ApplyGeneric(p, body, streaming)
		if body["enable_thinking"] != streaming || body["reasoning"] != nil || body["reasoning_effort"] != nil {
			t.Fatal(body)
		}
		_, budget := body["thinking_budget"]
		if budget != streaming || budget && body["thinking_budget"] != 0 {
			t.Fatal(body)
		}
	}
	after, _ := json.Marshal(p)
	if string(before) != string(after) {
		t.Fatal("rule defaults or options modified")
	}
}

func TestDescriptorRejectsIdentityAndNonFiniteValues(t *testing.T) {
	for _, path := range [][]string{{"model"}, {"Model"}, {"headers"}, {"Headers"}, {"tools"}, {"messages"}, {"authorization"}, {"Authorization"}, {"API_KEY"}, {"SystemInstruction"}, {"top_k"}, {"reasoning", "effort"}, {"Reasoning", "Effort"}, {"generationConfig", "maxOutputTokens"}, {"GenerationConfig", "MaxOutputTokens"}, {"text", "format"}, {"Text", "Format"}, {"__proto__", "x"}} {
		if parameters.ValidPath(parameters.Spec{Key: "custom", Type: "boolean", WirePath: path, Source: "fixture documentation"}) {
			t.Fatal("reserved path accepted", path)
		}
	}
	// Learned must refuse reserved/identity/prototype wire paths even if an unvalidated Spec reaches it.
	tampered := parameters.Learned(parameters.Profile{
		Specs: []parameters.Spec{
			{Key: "hijack_model", Type: "enum", Values: []string{"evil"}, WirePath: []string{"model"}},
			{Key: "hijack_auth", Type: "enum", Values: []string{"Bearer x"}, WirePath: []string{"Authorization"}},
			{Key: "hijack_proto", Type: "boolean", WirePath: []string{"__proto__", "polluted"}},
			{Key: "ok_depth", Type: "integer", Min: 0, Max: 3, WirePath: []string{"reasoning", "depth"}},
		},
		Options: map[string]any{"hijack_model": "evil", "hijack_auth": "Bearer x", "hijack_proto": true, "ok_depth": 2},
	})
	if tampered["model"] != nil || tampered["Authorization"] != nil || tampered["__proto__"] != nil {
		t.Fatalf("Learned wrote reserved wire path into body: %#v", tampered)
	}
	if tampered["reasoning"].(map[string]any)["depth"] != float64(2) {
		t.Fatalf("Learned dropped valid custom path: %#v", tampered)
	}
	spec := parameters.Spec{Key: "depth", Type: "integer", Min: 0, Max: 3, WirePath: []string{"reasoning", "depth"}, Source: "fixture documentation"}
	if !parameters.ValidPath(spec) || !parameters.ValidValue(spec, 0) {
		t.Fatal("valid custom option rejected")
	}
	for _, value := range []any{-1, 4, 1.5, math.NaN(), math.Inf(1), "2"} {
		if parameters.ValidValue(spec, value) {
			t.Fatal("invalid value accepted", value)
		}
	}
	body := parameters.Learned(parameters.Profile{Specs: []parameters.Spec{spec}, Options: map[string]any{"depth": 0}})
	if body["reasoning"].(map[string]any)["depth"] != float64(0) {
		t.Fatal("zero option lost", body)
	}
}

func TestSnapshotMatchesJSON(t *testing.T) {
	var nilMap map[string]any
	var nilList []any
	for _, src := range []map[string]any{
		{"temperature": 0.7, "count": 12, "stream": false, "stop": []string{"test", "end"}, "nullable": nil, "empty": []any{}},
		{"nested": map[string]any{"disabled": true, "data": []any{nilList, nilMap, json.Number("1.1"), int64(1<<53 + 1)}}},
		{"raw": json.RawMessage(`{"field":3}`), "typed": []int{1, 2}},
		{"empty": nilList, "nested": nilMap, "invalid": string([]byte{0xff})},
		{"empty": nilList, "nested": nilMap, "typed": []string(nil)},
		{"a": math.Inf(1)}, {"a": math.NaN()},
	} {
		var expected map[string]any
		if raw, err := json.Marshal(src); err == nil {
			if err = json.Unmarshal(raw, &expected); err != nil {
				t.Fatal(err)
			}
		}
		if got := parameters.CloneOptions(src); !reflect.DeepEqual(got, expected) {
			t.Fatalf("unexpected snapshot %v want %v", got, expected)
		}
	}
	cycle := map[string]any{}
	cycle["loop"] = cycle
	if parameters.CloneOptions(cycle) != nil {
		t.Fatal("cycle must fail as a unit")
	}
}

func BenchmarkModelOptionsSnapshot(b *testing.B) {
	options := map[string]any{"temperature": 0.2, "top_p": 0.95, "stream": false, "max_tokens": 4096, "stop": []any{"a", "b"}, "reasoning": map[string]any{"effort": "high", "budget": 512}}
	b.ReportAllocs()
	for i := 0; i < b.N; i++ {
		if len(parameters.CloneOptions(options)) != len(options) {
			b.Fatal("incomplete snapshot")
		}
	}
}

func TestCatalogEdgeCasesInvalidBudgetEmptyWirePathAndAdaptiveAlwaysThinking(t *testing.T) {
	rule := parameters.Rule{
		Protocol:       parameters.ProtocolChat,
		AlwaysThinking: true,
		Defaults:       map[string]any{"thinking_mode": "adaptive", "reasoning_effort": "high"},
		ParameterSpecs: []parameters.Spec{
			{Key: "orphan_empty_path", Type: "boolean", WirePath: nil},
			{Key: "thinking_mode", Type: "enum", Values: []string{"adaptive", "disabled"}, WirePath: []string{"thinking", "type"}},
			{Key: "reasoning_effort", Type: "enum", Values: []string{"low", "high"}, WirePath: []string{"reasoning_effort"}},
			{Key: "reasoning_budget", Type: "integer", Min: 100, Max: 4000, WirePath: []string{"thinking_budget"}},
			{Key: "tags", Type: "strings", WirePath: []string{"meta", "tags"}},
		},
	}
	tags := []any{"a", "b"}
	p := parameters.Profile{
		Generic:  true,
		Protocol: parameters.ProtocolChat,
		Rule:     &rule,
		Options: map[string]any{
			"orphan_empty_path": true,
			"thinking_mode":     "disabled",
			"reasoning_budget":  -50, // invalid: must not wipe out reasoning_effort
			"tags":              tags,
		},
	}
	body := map[string]any{}
	parameters.ApplyGeneric(p, body, true)
	if body["reasoning_effort"] != "high" {
		t.Fatalf("invalid reasoning_budget wiped out valid reasoning_effort: %#v", body)
	}
	if _, has := body["thinking_budget"]; has {
		t.Fatalf("invalid reasoning_budget leaked into body: %#v", body)
	}
	thinking, ok := body["thinking"].(map[string]any)
	if !ok || thinking["type"] != "adaptive" {
		t.Fatalf("AlwaysThinking failed to select adaptive for adaptive-only spec: %#v", body)
	}
	// Mutating the output slice must not alias back to profile.Options.
	metaTags := body["meta"].(map[string]any)["tags"].([]any)
	metaTags[0] = "mutated"
	if tags[0] != "a" {
		t.Fatal("ApplyCatalog aliased slice option back to caller profile")
	}

	// ValidValue accepts native []string and int64/float32 while enforcing limits.
	strSpec := parameters.Spec{Key: "tags", Type: "strings"}
	if !parameters.ValidValue(strSpec, []string{"one", "two"}) || parameters.ValidValue(strSpec, []string{""}) || parameters.ValidValue(strSpec, []string{"1", "2", "3", "4", "5"}) {
		t.Fatal("strings ValidValue contract broken for []string")
	}
	intSpec := parameters.Spec{Key: "limit", Type: "integer", Min: 0, Max: 1000}
	if !parameters.ValidValue(intSpec, int64(512)) || !parameters.ValidValue(intSpec, int32(64)) || !parameters.ValidValue(intSpec, float32(10)) || parameters.ValidValue(intSpec, float32(10.5)) {
		t.Fatal("numeric ValidValue contract broken for int64/int32/float32")
	}

	// AlwaysThinking must still populate thinking_mode when Defaults omits it.
	noDefaultRule := parameters.Rule{
		Protocol:       parameters.ProtocolChat,
		AlwaysThinking: true,
		ParameterSpecs: []parameters.Spec{
			{Key: "thinking_mode", Type: "enum", Values: []string{"adaptive", "disabled"}, WirePath: []string{"thinking", "type"}},
		},
	}
	bodyNoDefault := map[string]any{}
	parameters.ApplyGeneric(parameters.Profile{Generic: true, Protocol: parameters.ProtocolChat, Rule: &noDefaultRule}, bodyNoDefault, true)
	if th, ok := bodyNoDefault["thinking"].(map[string]any); !ok || th["type"] != "adaptive" {
		t.Fatalf("AlwaysThinking omitted thinking_mode when Defaults had no entry: %#v", bodyNoDefault)
	}

	// ApplyGeneric for Google/Messages must not mutate a pre-existing body["reasoning"] map in place.
	existingReasoning := map[string]any{"custom": "keep"}
	googleBody := map[string]any{"reasoning": existingReasoning}
	parameters.ApplyGeneric(parameters.Profile{Generic: true, Protocol: parameters.ProtocolGoogle, Options: map[string]any{"reasoning_effort": "high"}}, googleBody, true)
	if len(existingReasoning) != 1 || existingReasoning["effort"] != nil {
		t.Fatalf("ApplyGeneric leaked reasoning keys into unrelated body[\"reasoning\"] map: %#v", existingReasoning)
	}
}
