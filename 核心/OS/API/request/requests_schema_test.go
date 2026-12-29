package request

import (
	"bytes"
	"encoding/json"
	"fmt"
	"reflect"
	"strings"
	"testing"
)

func TestSchemaKeywordsAreNotParameterNames(t *testing.T) {
	for _, sanitize := range []func(any) any{SanitizeOpenAIToolSchema, sanitizeGoogleSchema} {
		attrs := map[string]any{}
		for _, k := range []string{"strict", "additionalProperties", "examples", "type", "required", "const", "pattern", "default", "enum", "$id"} {
			attrs[k] = map[string]any{"type": "string", "required": nil, "pattern": "(?=abc)"}
		}
		input := map[string]any{"properties": attrs, "required": []string{"strict"}}
		out := sanitize(input).(map[string]any)
		props := out["properties"].(map[string]any)
		for k := range attrs {
			child, ok := props[k].(map[string]any)
			if !ok || len(child) != 1 || child["type"] != "string" {
				t.Errorf("parameter %q lost or unsanitized: %v", k, child)
			}
		}
		attrs["strict"].(map[string]any)["type"] = "number"
		input["required"].([]string)[0] = "changed"
		if !reflect.DeepEqual(out["required"], []string{"strict"}) {
			t.Error("required aliases caller")
		}
		if strict, ok := props["strict"].(map[string]any); ok && strict["type"] != "string" {
			t.Error("nested schema aliases caller")
		}
	}
}

func TestSchemaWireIsolationAndIntegers(t *testing.T) {
	const big = "9007199254740993"
	raw := []byte("{\"properties\":{\"a\":{\"type\":\"integer\",\"maximum\":" + big + "}}}")
	for _, sanitize := range []func(any) any{SanitizeOpenAIToolSchema, sanitizeGoogleSchema} {
		for _, input := range []any{raw, json.RawMessage(raw)} {
			encoded, err := json.Marshal(sanitize(input))
			if err != nil || !bytes.Contains(encoded, []byte(big)) {
				t.Errorf("inexact number: %s, %v", encoded, err)
			}
		}
		for _, input := range []any{nil, []byte{}, json.RawMessage("{} {}"), json.RawMessage("null"), 42} {
			if !reflect.DeepEqual(sanitize(input), map[string]any{"type": "object", "properties": map[string]any{}}) {
				t.Errorf("invalid fallback %v", input)
			}
		}
		typed := map[string]any{"required": []string(nil), "properties": map[string]any{"x": map[string]any{"type": "string", "enum": []string{}}}}
		v, _ := json.Marshal(sanitize(typed))
		if bytes.Contains(v, []byte("null")) {
			t.Errorf("typed empty list serialized as null: %s", v)
		}
	}
}

func TestGoogleNullableUnionDeterministic(t *testing.T) {
	for _, types := range []any{[]string{"null", "integer"}, []any{"integer", "null"}} {
		input := map[string]any{"properties": map[string]any{"n": map[string]any{"type": types, "nullable": false, "const": 42}}}
		for i := 0; i < 20; i++ {
			prop := sanitizeGoogleSchema(input).(map[string]any)["properties"].(map[string]any)["n"].(map[string]any)
			if !reflect.DeepEqual(prop, map[string]any{"type": "integer", "nullable": true, "enum": []any{42}}) {
				t.Fatalf("nullable conversion %v", prop)
			}
		}
	}
}

func TestStableToolOrderAndResponsesUser(t *testing.T) {
	tools := []ToolDefinition{{Name: "z"}, {Name: "a", Description: "first"}, {Name: "a", Description: "second"}}
	chat := PrepareChatTools(tools)
	for _, generic := range []bool{true, false} {
		s := Profile{Generic: generic, UserID: "  sample  "}
		resp := BuildResponses(s, nil, false, tools, nil)
		if resp.User != BuildChat(s, nil, false, nil).UserID || resp.User != map[bool]string{false: "sample", true: ""}[generic] || resp.Temperature != nil || resp.TopP != nil {
			t.Fatal("legacy sampling or user changed")
		}
		for i, tool := range resp.Tools {
			if !reflect.DeepEqual(tool, chat[i].Function) {
				t.Fatalf("different schema at %d", i)
			}
		}
	}
	if tools[0].Name != "z" || chat[0].Function.Description != "first" || chat[1].Function.Description != "second" {
		t.Fatal("tool order or caller changed")
	}
}

func BenchmarkBuildResponsesToolset(b *testing.B) {
	s := Profile{Generic: true, Model: "gpt-5", Extra: map[string]any{"stop": []string{"a", "b"}, "reasoning": map[string]any{"effort": "medium"}}}
	tools := make([]ToolDefinition, 24)
	for i := range tools {
		tools[i] = ToolDefinition{Name: fmt.Sprintf("tool_%02d", len(tools)-i), Description: strings.Repeat("example ", 4), Parameters: map[string]any{"type": "object", "properties": map[string]any{"text": map[string]any{"type": "string"}}, "required": []any{"text"}}}
	}
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		if len(BuildResponses(s, nil, true, tools, nil).Tools) != len(tools) {
			b.Fatal("missing tools")
		}
	}
}

func TestSchemaPreservesLiteralListsAndOmittedRequired(t *testing.T) {
	for _, sanitize := range []func(any) any{SanitizeOpenAIToolSchema, sanitizeGoogleSchema} {
		for _, required := range []any{nil, []any(nil), []string(nil), []any{}, []string{}} {
			got := sanitize(map[string]any{"required": required, "default": map[string]any{"strict": false, "examples": []any(nil), "const": []any{}}}).(map[string]any)
			wire, err := json.Marshal(got["default"])
			if err != nil || string(wire) != `{"const":[],"examples":null,"strict":false}` {
				t.Fatalf("literal changed: %s", wire)
			}
			_, present := got["required"]
			if present != (required != nil && !reflect.ValueOf(required).IsNil()) {
				t.Fatalf("required %v, got %v", required, got)
			}
		}
	}
}

func TestBuildNativeAnthropicSanitizesInputSchemaAndDetachesCaller(t *testing.T) {
	callerSchema := map[string]any{
		"properties": map[string]any{"x": map[string]any{"type": "string", "required": nil}},
		"required":   []string(nil),
	}
	tools := []ToolDefinition{
		{Name: "zero_arg", Description: "no params", Parameters: nil},
		{Name: "with_nil_req", Description: "clean me", Parameters: callerSchema},
	}
	body := BuildNative(Profile{Protocol: ProtocolMessages, Model: "claude-fixture", OutputLimit: 64}, []Message{{Role: RoleUser, Content: "hi"}}, false, tools)
	callerSchema["properties"].(map[string]any)["x"].(map[string]any)["type"] = "mutated"
	raw, err := json.Marshal(body)
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(raw, []byte(`"input_schema":null`)) || bytes.Contains(raw, []byte(`"required":null`)) {
		t.Fatalf("Anthropic tool input_schema emitted null: %s", raw)
	}
	if bytes.Contains(raw, []byte(`"mutated"`)) {
		t.Fatalf("Anthropic tool input_schema aliased caller map: %s", raw)
	}
}
