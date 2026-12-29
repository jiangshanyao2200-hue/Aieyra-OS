// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Theme/contract/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: TestContentRendererAdmission
// Impact: python -B scripts/code-atlas.py show Theme/contract/definition_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package contract

import (
	"encoding/json"
	"testing"
)

func TestContentRendererAdmission(t *testing.T) {
	good := Definition{Schema: "aieyra.theme/1", Elements: "1.0.0", Renderers: map[string]Node{
		"aieyra.content.code/1":        {Tag: "section", Children: []Node{{Slot: "caption"}, {Slot: "content"}}},
		"aieyra.content.quote/1":       {Slot: "content"},
		"aieyra.content.table/1":       {Slot: "content"},
		"aieyra.content.thinking/1":    {Children: []Node{{Slot: "heading"}, {Slot: "content"}}},
		"aieyra.content.tool-result/1": {Children: []Node{{Slot: "summary"}, {Slot: "content"}, {Slot: "details"}}},
		"aieyra.content.image/1":       {Children: []Node{{Slot: "heading"}, {Slot: "content"}, {Slot: "controls"}}},
		"aieyra.content.media/1":       {Children: []Node{{Slot: "heading"}, {Slot: "content"}, {Slot: "controls"}}},
		"aieyra.content.attachment/1":  {Tag: "span", Children: []Node{{Slot: "name"}, {Slot: "metadata"}}},
	}}
	raw, _ := json.Marshal(good)
	if _, err := Decode(raw); err != nil {
		t.Fatal(err)
	}
	cases := map[string]map[string]Node{
		"future version":          {"aieyra.content.code/2": {Slot: "content"}},
		"missing content":         {"aieyra.content.code/1": {Slot: "caption"}},
		"duplicated content":      {"aieyra.content.quote/1": {Children: []Node{{Slot: "content"}, {Slot: "content"}}}},
		"script":                  {"aieyra.content.quote/1": {Tag: "script", Children: []Node{{Slot: "content"}}}},
		"external asset":          {"aieyra.content.table/1": {Slot: "content", Style: map[string]string{"background": "url(https://example.invalid/image)"}}},
		"lost media controls":     {"aieyra.content.media/1": {Children: []Node{{Slot: "heading"}, {Slot: "content"}}}},
		"lost image controls":     {"aieyra.content.image/1": {Children: []Node{{Slot: "heading"}, {Slot: "content"}}}},
		"invalid button contents": {"aieyra.content.attachment/1": {Tag: "section", Children: []Node{{Slot: "name"}, {Slot: "metadata"}}}},
	}
	for name, renderers := range cases {
		t.Run(name, func(t *testing.T) {
			good.Renderers = renderers
			raw, _ := json.Marshal(good)
			if _, err := Decode(raw); err == nil {
				t.Fatal("accepted unsafe or incompatible content renderer")
			}
		})
	}
}

func TestThemeContractExactKeysNullCoercionAndCSSBreakoutGuards(t *testing.T) {
	badRaw := map[string]string{
		"uppercase keys":       `{"SCHEMA":"aieyra.theme/1","ELEMENTS":"1.0.0","Tokens":{"--ui-a":"#fff"}}`,
		"null tokens":          `{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":null}`,
		"null styles":          `{"schema":"aieyra.theme/1","elements":"1.0.0","styles":null}`,
		"null style props":     `{"schema":"aieyra.theme/1","elements":"1.0.0","styles":[{"element":"body","properties":null}]}`,
		"empty slot container": `{"schema":"aieyra.theme/1","elements":"1.0.0","renderers":{"aieyra.content.quote/1":{"slot":"","tag":"div","children":[{"slot":"content"}]}}}`,
		"css open comment":     `{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"red /*"}}`,
		"css close comment":    `{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"*/ blue"}}`,
		"unclosed dquote":      `{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"red \""}}`,
		"unclosed squote":      `{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"'Inter"}}`,
		"css image() call":     `{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"image(\"x\")"}}`,
	}
	for name, raw := range badRaw {
		t.Run(name, func(t *testing.T) {
			if _, err := Decode([]byte(raw)); err == nil {
				t.Fatalf("Decode accepted invalid %s payload: %s", name, raw)
			}
		})
	}
	// Counterexample: balanced quoted font stack + preset null deletion sentinel remain valid.
	good := `{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-font":"\"Inter\", 'Noto Sans', sans-serif"},"presets":{"clean":{"name":"Clean","values":{"styles":null,"tokens":{"--ui-font":null}}}}}`
	if _, err := Decode([]byte(good)); err != nil {
		t.Fatalf("Decode rejected valid balanced-quote theme with preset deletion sentinel: %v", err)
	}
}
