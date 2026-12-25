// Package editions resolves the single product from its module registry.
package editions

import (
	"embed"
	"encoding/json"
	"fmt"
	"slices"
	"strings"
)

//go:embed modules.json research.json
var files embed.FS

type DockEntry struct {
	ID         string   `json:"id"`
	Title      string   `json:"title"`
	Tab        string   `json:"tab"`
	Host       string   `json:"host"`
	Detachable *bool    `json:"detachable,omitempty"`
	Page       string   `json:"page,omitempty"`
	Summary    []string `json:"summary,omitempty"`
}

type Module struct {
	ID             string     `json:"id"`
	Title          string     `json:"title"`
	Ring           int        `json:"ring"`
	Roots          []string   `json:"roots"`
	Files          []string   `json:"files,omitempty"`
	RuntimeBundles []string   `json:"runtimeBundles,omitempty"`
	Dock           *DockEntry `json:"dock,omitempty"`
	Requires       []string   `json:"requires"`
	Capabilities   []string   `json:"capabilities"`
}

type Registry struct {
	Schema    int      `json:"schema"`
	DockOrder []string `json:"dockOrder"`
	Modules   []Module `json:"modules"`
}

type ProfileLayout struct {
	Installation string `json:"installation"`
	CoreData     string `json:"coreData"`
	Diagnostics  string `json:"diagnostics,omitempty"`
	Locator      string `json:"locator,omitempty"`
}

type Recipe struct {
	Schema    int            `json:"schema"`
	ID        string         `json:"id"`
	Title     string         `json:"title"`
	Product   string         `json:"product"`
	BrandHTML string         `json:"brandHtml"`
	Exe       string         `json:"exe"`
	AppID     string         `json:"appId"`
	Profile   ProfileLayout  `json:"profile"`
	Output    string         `json:"output"`
	Modules   []string       `json:"modules"`
	Config    map[string]any `json:"config,omitempty"`
}

type Resolved struct {
	Recipe       Recipe
	Modules      []string
	Capabilities []string
	moduleSet    map[string]bool
	capSet       map[string]bool
}

func LoadRegistry() (Registry, error) {
	raw, err := files.ReadFile("modules.json")
	if err != nil {
		return Registry{}, err
	}
	var reg Registry
	if err := json.Unmarshal(raw, &reg); err != nil {
		return Registry{}, fmt.Errorf("parse modules registry: %w", err)
	}
	return reg, nil
}

func NormalizeID(id string) string {
	clean := strings.ToLower(strings.TrimSpace(id))
	if clean == "" {
		return "research"
	}
	return clean
}

func LoadRecipe(id string) (Recipe, error) {
	clean := NormalizeID(id)
	if clean != "research" {
		return Recipe{}, fmt.Errorf("未知版本配方：%s", id)
	}
	raw, err := files.ReadFile(clean + ".json")
	if err != nil {
		return Recipe{}, fmt.Errorf("未知版本配方：%s", id)
	}
	var recipe Recipe
	if err := json.Unmarshal(raw, &recipe); err != nil {
		return Recipe{}, fmt.Errorf("解析版本配方 %s 失败: %w", clean, err)
	}
	if recipe.ID != clean || recipe.Output != "." {
		return Recipe{}, fmt.Errorf("当前产品的配方或安装路径不符")
	}
	return recipe, nil
}

func Resolve(id string) (Resolved, error) {
	reg, err := LoadRegistry()
	if err != nil {
		return Resolved{}, err
	}
	recipe, err := LoadRecipe(id)
	if err != nil {
		return Resolved{}, err
	}
	byID := make(map[string]Module, len(reg.Modules))
	for _, m := range reg.Modules {
		if _, dup := byID[m.ID]; dup {
			return Resolved{}, fmt.Errorf("重复的模块登记：%s", m.ID)
		}
		byID[m.ID] = m
	}
	if err := validateDependencyGraph(reg.Modules, byID); err != nil {
		return Resolved{}, err
	}
	included := make(map[string]bool, len(recipe.Modules))
	orderedModules := make([]string, 0, len(recipe.Modules))
	for _, modID := range recipe.Modules {
		if _, ok := byID[modID]; !ok {
			return Resolved{}, fmt.Errorf("版本 %s 引用了未登记模块 %s", recipe.ID, modID)
		}
		if !included[modID] {
			included[modID] = true
			orderedModules = append(orderedModules, modID)
		}
	}
	capSet := make(map[string]bool)
	capabilities := make([]string, 0)
	for _, modID := range orderedModules {
		mod := byID[modID]
		for _, req := range mod.Requires {
			if !included[req] {
				return Resolved{}, fmt.Errorf("版本 %s 的模块 %s 缺少依赖 %s", recipe.ID, modID, req)
			}
		}
		for _, capName := range mod.Capabilities {
			if !capSet[capName] {
				capSet[capName] = true
				capabilities = append(capabilities, capName)
			}
		}
	}
	return Resolved{
		Recipe:       recipe,
		Modules:      orderedModules,
		Capabilities: capabilities,
		moduleSet:    included,
		capSet:       capSet,
	}, nil
}

func (r Resolved) HasModule(id string) bool {
	return r.moduleSet[id]
}

func (r Resolved) HasCapability(capability string) bool {
	return r.capSet[capability]
}

func (r Resolved) ModuleCSV() string {
	return strings.Join(slices.Clone(r.Modules), ",")
}

func (r Resolved) CapabilityCSV() string {
	return strings.Join(slices.Clone(r.Capabilities), ",")
}

func validateDependencyGraph(mods []Module, byID map[string]Module) error {
	const (
		unvisited = 0
		visiting  = 1
		visited   = 2
	)
	state := make(map[string]int, len(mods))
	var visit func(id string, stack []string) error
	visit = func(id string, stack []string) error {
		switch state[id] {
		case visiting:
			start := slices.Index(stack, id)
			cycle := append(slices.Clone(stack[start:]), id)
			return fmt.Errorf("模块依赖存在环路：%s", strings.Join(cycle, " -> "))
		case visited:
			return nil
		}
		mod, ok := byID[id]
		if !ok {
			return fmt.Errorf("引用了未登记模块：%s", id)
		}
		state[id] = visiting
		nextStack := append(stack, id)
		for _, req := range mod.Requires {
			if _, exists := byID[req]; !exists {
				return fmt.Errorf("模块 %s 依赖未登记模块 %s", id, req)
			}
			if err := visit(req, nextStack); err != nil {
				return err
			}
		}
		state[id] = visited
		return nil
	}
	for _, m := range mods {
		if err := visit(m.ID, nil); err != nil {
			return err
		}
	}
	return nil
}
