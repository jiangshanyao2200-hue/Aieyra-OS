// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Tool/contract/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fixture; TestExistingToolVersionIdentityAndPresentationArePreserved; TestInvalidSchemasCannotPanicOrAcceptArguments; TestViewCompatibilityRejectsExecutableOrUnsafeFields
// Impact: python -B scripts/code-atlas.py show Tool/contract/custom_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package contract

import (
	"encoding/json"
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"math"
	"strings"
	"testing"
)

func fixture(t *testing.T) CustomTool {
	t.Helper()
	var v CustomTool
	if err := json.Unmarshal([]byte(`{"presentation":{"kind":"cards","title":"Fixture"},"id":"","name":"fixture","description":"Fixture","code":"return args.value","schema":{"additionalProperties":false,"properties":{"value":{"type":"string"}},"required":["value"],"type":"object"},"capabilities":[]}`), &v); err != nil {
		t.Fatal(err)
	}
	return v
}
func TestExistingToolVersionIdentityAndPresentationArePreserved(t *testing.T) {
	v := fixture(t)
	if err := ValidateCustom(v, true); err != nil {
		t.Fatal(err)
	}
	id, err := CustomDigest(v)
	if err != nil || id != "custom:fixture.2abdc80b4d30e4b3" {
		t.Fatal(id, err)
	}
	v.ID = id
	again, err := CustomDigest(v)
	if again != id || err != nil || !ValidCustomID(id) {
		t.Fatal(again, err)
	}
	v.Presentation.Title = "Other"
	next, _ := CustomDigest(v)
	if next == id {
		t.Fatal("presentation change retained old version")
	}
	v.Presentation = nil
	if ValidateCustom(v, true) == nil {
		t.Fatal("new tool accepted without a view")
	}
	if err := ValidateCustom(v, false); err != nil {
		t.Fatal("legacy view omission lost compatibility", err)
	}
	v.Schema["fixture"] = math.NaN()
	if _, err := CustomDigest(v); err == nil {
		t.Fatal("non-JSON definition hashed")
	}
}
func TestInvalidSchemasCannotPanicOrAcceptArguments(t *testing.T) {
	for _, raw := range []string{`null`, `{}`, `{"type":"unknown"}`, `{"type":"object","additionalProperties":false}`, `{"type":"array"}`, `{"type":"object","additionalProperties":false,"properties":{},"required":[42]}`, `{"type":"integer","enum":["x"]}`, `{"type":"boolean","enum":true}`, `{"type":"string","enum":[]}`, `{"type":"array","items":{"type":"string"},"enum":[[]]}`} {
		t.Run(raw, func(t *testing.T) {
			var schema map[string]any
			if err := json.Unmarshal([]byte(raw), &schema); err != nil {
				t.Fatal(err)
			}
			if ValidateArguments(schema, map[string]any{}) == nil {
				t.Fatal("invalid schema accepted")
			}
		})
	}
	v := fixture(t)
	for _, args := range []any{nil, map[string]any{}, map[string]any{"value": 42.0}, map[string]any{"value": "x", "extra": true}} {
		if ValidateArguments(v.Schema, args) == nil {
			t.Fatal("invalid arguments accepted", args)
		}
	}
	if err := ValidateArguments(v.Schema, map[string]any{"value": "original"}); err != nil {
		t.Fatal(err)
	}
	if ValidateArguments(map[string]any{"type": "integer"}, float64(9007199254740992)) == nil {
		t.Fatal("unsafe integer accepted")
	}
	// Reject non-string/oversized description, duplicate required entries, empty/__proto__ property keys, and unmarshalable enum inputs.
	for _, raw := range []string{
		`{"type":"string","description":123}`,
		`{"type":"object","additionalProperties":false,"properties":{"a":{"type":"string"}},"required":["a","a"]}`,
		`{"type":"object","additionalProperties":false,"properties":{"":{"type":"string"}}}`,
		`{"type":"object","additionalProperties":false,"properties":{"__proto__":{"type":"string"}}}`,
	} {
		var schema map[string]any
		if err := json.Unmarshal([]byte(raw), &schema); err != nil {
			t.Fatal(err)
		}
		if ValidateSchema(schema) == nil {
			t.Fatalf("malformed schema accepted: %s", raw)
		}
	}
	if ValidateSchema(map[string]any{"type": "string", "description": strings.Repeat("x", 2001)}) == nil {
		t.Fatal("oversized schema description accepted")
	}
	if ValidateArguments(map[string]any{"type": "number", "enum": []any{0.0}}, math.NaN()) == nil {
		t.Fatal("NaN accepted against numeric enum")
	}
	if err := ValidateArguments(map[string]any{"type": "number", "enum": []any{0.0}}, math.Copysign(0, -1)); err != nil {
		t.Fatalf("negative zero rejected against 0.0 enum: %v", err)
	}
}
func TestViewCompatibilityRejectsExecutableOrUnsafeFields(t *testing.T) {
	for _, view := range []*protocol.ToolPresentation{{Kind: "javascript"}, {Kind: "table", Columns: []protocol.ToolPresentationColumn{{Key: "__proto__", Label: "bad"}}}, {Kind: "cards", Title: strings.Repeat("a", 181)}} {
		if ValidatePresentation(view) == nil {
			t.Fatal(view)
		}
	}
	if err := ValidatePresentation(&protocol.ToolPresentation{Kind: "table", Columns: []protocol.ToolPresentationColumn{{Key: "path", Label: "File"}}}); err != nil {
		t.Fatal(err)
	}
}

func TestValidateCustomRejectsUnsupportedOrDuplicateCapabilities(t *testing.T) {
	v := fixture(t)
	v.Capabilities = []string{"terminal", "apply_patch"}
	if err := ValidateCustom(v, true); err != nil {
		t.Fatalf("valid base capabilities rejected: %v", err)
	}
	for _, bad := range [][]string{
		{"shell_root"},
		{""},
		{"terminal", "terminal"},
		{"view_image", "software_api"},
	} {
		v.Capabilities = bad
		if err := ValidateCustom(v, false); err == nil {
			t.Fatalf("invalid capabilities unexpectedly accepted: %v", bad)
		}
	}
}

func TestStrictToolPackageRejectsNullDuplicateAndCaseFoldedFields(t *testing.T) {
	baseFiles := map[string][]byte{
		"tool.json": []byte(`{"schema":"aieyra.tool/1","executor":"javascript/1","name":"demo","description":"Demo tool","entry":"index.js","input":{"type":"object","additionalProperties":false,"properties":{"value":{"type":"string"}},"required":["value"]},"capabilities":[]}`),
		"index.js":  []byte(`return args.value;`),
		"manual.md": []byte(`Run demo tool.`),
		"view.json": []byte(`{"schema":"aieyra.tool-view/1","result":"output","view":{"kind":"cards","title":"Demo"}}`),
		"cli.json":  []byte(`{"schema":"aieyra.tool-text/1","result":"output","format":"json"}`),
	}
	if _, err := DecodePackage(baseFiles, "tool.json", "manual.md", "view.json", "cli.json"); err != nil {
		t.Fatalf("valid tool package rejected: %v", err)
	}
	badCases := map[string]struct{ file, content string }{
		"null-def":           {"tool.json", `null`},
		"dup-capabilities":   {"tool.json", strings.Replace(string(baseFiles["tool.json"]), `"capabilities":[]`, `"capabilities":[],"capabilities":["terminal"]`, 1)},
		"case-capabilities":  {"tool.json", strings.Replace(string(baseFiles["tool.json"]), `"capabilities":[]`, `"Capabilities":["terminal"]`, 1)},
		"case-view-kind":     {"view.json", strings.Replace(string(baseFiles["view.json"]), `"kind":"cards"`, `"Kind":"cards"`, 1)},
		"dup-input-property": {"tool.json", strings.Replace(string(baseFiles["tool.json"]), `"value":{"type":"string"}`, `"value":{"type":"string"},"value":{"type":"number"}`, 1)},
	}
	for name, tc := range badCases {
		t.Run(name, func(t *testing.T) {
			files := map[string][]byte{}
			for k, v := range baseFiles {
				files[k] = v
			}
			files[tc.file] = []byte(tc.content)
			if _, err := DecodePackage(files, "tool.json", "manual.md", "view.json", "cli.json"); err == nil {
				t.Fatalf("DecodePackage accepted invalid %s", name)
			}
		})
	}
	if ValidateArguments(map[string]any{"type": "string"}, string([]byte{'a', 0xff})) == nil {
		t.Fatal("ValidateArguments accepted invalid UTF-8 string")
	}
	if ValidateSchema(map[string]any{"type": "object", "additionalProperties": false, "properties": map[string]any{"bad\nkey": map[string]any{"type": "string"}}}) == nil {
		t.Fatal("ValidateSchema accepted control char in property name")
	}
}
