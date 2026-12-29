// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Agent/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: Definition; catalog; Catalog; Find; AllowsProgram
// Impact: python -B scripts/code-atlas.py show Agent/program/catalog.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Package program declares the default identities carried by OS programs.
// It contains no model choices or private state; Core owns each installed binding.
package program

import (
	_ "embed"
	"encoding/json"
	"os"
	"slices"
	"strings"
)

type Definition struct {
	ID                  string   `json:"id"`
	Module              string   `json:"module,omitempty"`
	Edition             string   `json:"edition,omitempty"`
	Name                string   `json:"name"`
	Duty                string   `json:"duty,omitempty"`
	Description         string   `json:"description"`
	PreviousName        string   `json:"previous_name,omitempty"`
	PreviousDescription string   `json:"previous_description,omitempty"`
	Tools               []string `json:"tools"`
	Pages               []string `json:"pages,omitempty"`
	Prompt              string   `json:"prompt"`
	Standalone          bool     `json:"standalone,omitempty"`
}

//go:embed catalog.json
var catalog []byte

var definitions = func() []Definition {
	var rows []Definition
	if err := json.Unmarshal(catalog, &rows); err != nil {
		panic(err)
	}
	return rows
}()

func Catalog() []Definition {
	modules, caps, edition := activeEditionEnv()
	rows := make([]Definition, 0, len(definitions))
	for _, row := range definitions {
		if row.supportsActiveEdition(modules, caps, edition) {
			row.Tools = slices.Clone(row.Tools)
			row.Pages = slices.Clone(row.Pages)
			rows = append(rows, row)
		}
	}
	return rows
}

func Find(id string) (Definition, bool) {
	modules, caps, edition := activeEditionEnv()
	for _, row := range definitions {
		if row.ID == id && row.supportsActiveEdition(modules, caps, edition) {
			row.Tools = slices.Clone(row.Tools)
			row.Pages = slices.Clone(row.Pages)
			return row, true
		}
	}
	return Definition{}, false
}

// Owner maps a program page to the specialist that now receives new work.
// Stored contact IDs and the original authors of archived sessions stay intact.
func Owner(page string) string {
	modules, caps, edition := activeEditionEnv()
	for _, row := range definitions {
		if row.supportsActiveEdition(modules, caps, edition) && slices.Contains(row.Pages, page) {
			return row.ID
		}
	}
	return page
}

var builtinModules = map[string]string{
	"contacts": "contacts",
	"iris":     "workspace",
}

func envFields(key string) []string {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return nil
	}
	return strings.FieldsFunc(raw, func(r rune) bool {
		return r == ',' || r == ' ' || r == '\t'
	})
}

func activeEditionEnv() ([]string, []string, string) {
	return envFields("AIEYRA_EDITION_MODULES"), envFields("AIEYRA_EDITION_CAPABILITIES"), strings.TrimSpace(os.Getenv("AIEYRA_PRODUCT_EDITION"))
}

func supportsModule(module, rowEdition string, modules []string, edition string) bool {
	if len(modules) > 0 {
		return module == "" || slices.Contains(modules, module)
	}
	return rowEdition == "" || rowEdition == edition
}

func moduleForProgram(program string) (string, bool) {
	for _, row := range definitions {
		if row.ID == program {
			return row.Module, row.Module != ""
		}
	}
	module, ok := builtinModules[program]
	return module, ok
}

// AllowsProgram reports whether a built-in program is enabled in the current
// edition environment; unknown custom program IDs remain unrestricted.
func AllowsProgram(program string) bool {
	modules, caps, edition := activeEditionEnv()
	if len(caps) > 0 && slices.Contains(caps, "program-agent."+program) {
		return true
	}
	for _, row := range definitions {
		if row.ID == program {
			return row.supportsActiveEdition(modules, caps, edition)
		}
	}
	module, known := builtinModules[program]
	if !known {
		return true
	}
	return supportsModule(module, "", modules, edition)
}

func (d Definition) supportsActiveEdition(modules, caps []string, edition string) bool {
	if len(caps) > 0 && slices.Contains(caps, "program-agent."+d.ID) {
		return true
	}
	return supportsModule(d.Module, d.Edition, modules, edition)
}
