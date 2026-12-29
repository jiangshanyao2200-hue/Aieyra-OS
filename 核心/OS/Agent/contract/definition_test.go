// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Agent/contract/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: fixtureDefinition; TestDefinitionRejectsInvalidDefaultsAndResourceReferences; TestTeamRejectsUnknownMembersAndDuplicateRoleOrSetting
// Impact: python -B scripts/code-atlas.py show Agent/contract/definition_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package contract

import (
	"encoding/json"
	"strings"
	"testing"
)

func fixtureDefinition() Definition {
	return Definition{Schema: 1, ID: "example.author", Version: "1.0.0", Name: "Author", ToolChoices: []string{"project", "apply_patch"}, DefaultTools: []string{"project"}, Prompts: map[string]string{"role": "子代/模板/工作.txt"}}
}

func TestDefinitionRejectsInvalidDefaultsAndResourceReferences(t *testing.T) {
	for name, change := range map[string]func(*Definition){
		"unsupported schema": func(d *Definition) { d.Schema = 2 },
		"missing identity":   func(d *Definition) { d.ID = "" },
		"invalid version":    func(d *Definition) { d.Version = "latest" },
		"unknown default":    func(d *Definition) { d.DefaultTools = []string{"memory"} },
		"duplicate tool":     func(d *Definition) { d.ToolChoices = []string{"project", "project"} },
		"traversal":          func(d *Definition) { d.Prompts["role"] = "../private.txt" },
		"drive":              func(d *Definition) { d.Prompts["role"] = "C:/private/fixture.txt" },
		"backslash":          func(d *Definition) { d.Prompts["role"] = "a\\b.txt" },
		"missing fragment":   func(d *Definition) { d.Prompts["role"] = "a.txt#" },
		"empty stem dotfile": func(d *Definition) { d.Prompts["role"] = ".txt" },
		"nested dotfile":     func(d *Definition) { d.Prompts["role"] = "sub/.hidden.txt" },
		"control char":       func(d *Definition) { d.Prompts["role"] = "a\tb.txt" },
	} {
		t.Run(name, func(t *testing.T) {
			d := fixtureDefinition()
			change(&d)
			data, _ := json.Marshal(d)
			if _, err := ParseDefinition(data); err == nil {
				t.Fatal("accepted invalid definition")
			}
		})
	}
	d := fixtureDefinition()
	data, _ := json.Marshal(d)
	if _, err := ParseDefinition(data); err != nil {
		t.Fatal(err)
	}
	if _, err := ParseDefinition(append(data, []byte(` {}`)...)); err == nil {
		t.Fatal("accepted trailing JSON")
	}
	var extra map[string]any
	_ = json.Unmarshal(data, &extra)
	extra["api_key"] = "fixture"
	data, _ = json.Marshal(extra)
	if _, err := ParseDefinition(data); err == nil {
		t.Fatal("accepted undeclared field")
	}
	if validPackageFile(".json", ".json") || validPackageFile("dir/.json", ".json") {
		t.Fatal("validPackageFile accepted empty-stem dotfile")
	}
	if validPrompt(string([]byte{'a', 0xff, '.', 't', 'x', 't'})) {
		t.Fatal("validPrompt accepted invalid UTF-8")
	}
	if _, err := ParseDefinition([]byte("{\"schema\":1,\"id\":\"a\",\"name\":\"a\xff\"}")); err == nil {
		t.Fatal("ParseDefinition accepted raw invalid UTF-8 JSON")
	}
	if !validPackageFile("team.json", ".json") || !validPrompt("子代/模板/工作.txt#角色") {
		t.Fatal("valid prompt or package file was rejected")
	}
}

func TestTeamRejectsUnknownMembersAndDuplicateRoleOrSetting(t *testing.T) {
	a, b := fixtureDefinition(), fixtureDefinition()
	b.ID = "example.helper"
	ds := map[string]Definition{a.ID: a, b.ID: b}
	base := Team{Schema: 1, Controller: a.ID, ControllerRole: "leader", Members: []TeamMember{{Role: "reviewer", Agent: b.ID, ToolsSetting: "reviewer_tools"}}}
	for _, change := range []func(*Team){
		func(v *Team) { v.Members[0].Agent = "missing" },
		func(v *Team) { v.Members[0].Role = "leader" },
		func(v *Team) { v.Members = append(v.Members, v.Members[0]) },
		func(v *Team) {
			v.Members = append(v.Members, TeamMember{Role: "writer", Agent: b.ID, ToolsSetting: "reviewer_tools"})
		},
	} {
		v := base.Clone()
		change(&v)
		data, _ := json.Marshal(v)
		if _, err := ParseTeam(data, ds); err == nil {
			t.Fatal("accepted invalid team", v)
		}
	}
	data, _ := json.Marshal(base)
	if _, err := ParseTeam(data, ds); err != nil {
		t.Fatal(err)
	}
}

func TestStrictAgentContractRejectsNullDuplicatesAndCaseFoldedFields(t *testing.T) {
	d := fixtureDefinition()
	raw, _ := json.Marshal(d)
	for name, payload := range map[string]string{
		"null":              `null`,
		"array":             `[]`,
		"dup-default-tools": strings.Replace(string(raw), `"default_tools":["project"]`, `"default_tools":[],"default_tools":["project"]`, 1),
		"case-default-tool": strings.Replace(string(raw), `"default_tools"`, `"Default_Tools"`, 1),
		"dup-prompt-key":    strings.Replace(string(raw), `"role":"子代/模板/工作.txt"`, `"role":"a.txt","role":"b.txt"`, 1),
	} {
		if _, err := ParseDefinition([]byte(payload)); err == nil {
			t.Fatalf("ParseDefinition accepted invalid %s payload", name)
		}
	}
	if _, err := ParseTeam([]byte(`null`), map[string]Definition{d.ID: d}); err == nil {
		t.Fatal("ParseTeam accepted null JSON")
	}
}
