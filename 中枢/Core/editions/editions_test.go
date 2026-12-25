package editions

import (
	"testing"
)

func TestResolveInstalledProduct(t *testing.T) {
	research, err := Resolve("")
	if err != nil {
		t.Fatalf("resolve default research edition: %v", err)
	}
	if research.Recipe.ID != "research" || research.Recipe.Exe != "Aieyra OS.exe" {
		t.Fatalf("unexpected research recipe: %+v", research.Recipe)
	}
	if !research.HasCapability("hub.rpc") || !research.HasCapability("diagnostics") || research.HasCapability("official-updates") {
		t.Fatalf("unexpected research capabilities: %v", research.Capabilities)
	}

	for _, id := range []string{"user", "modules", "../research"} {
		if _, err := Resolve(id); err == nil {
			t.Fatalf("unexpected product recipe %q", id)
		}
	}
}

func TestRegistryClosureAndUnknownEdition(t *testing.T) {
	reg, err := LoadRegistry()
	if err != nil {
		t.Fatalf("load registry: %v", err)
	}
	byID := make(map[string]Module, len(reg.Modules))
	for _, m := range reg.Modules {
		if m.ID == "" {
			t.Fatal("empty module id in registry")
		}
		if _, dup := byID[m.ID]; dup {
			t.Fatalf("duplicate module id: %s", m.ID)
		}
		byID[m.ID] = m
	}
	for _, m := range reg.Modules {
		for _, req := range m.Requires {
			if _, ok := byID[req]; !ok {
				t.Fatalf("module %s requires unknown module %s", m.ID, req)
			}
		}
	}
	if _, err := Resolve("unknown-edition"); err == nil {
		t.Fatal("expected unknown edition to fail")
	}
}

func TestValidateDependencyGraphRejectsCycle(t *testing.T) {
	mods := []Module{
		{ID: "core"},
		{ID: "a", Requires: []string{"core", "b"}},
		{ID: "b", Requires: []string{"core", "a"}},
	}
	byID := map[string]Module{"core": mods[0], "a": mods[1], "b": mods[2]}
	if err := validateDependencyGraph(mods, byID); err == nil {
		t.Fatal("expected dependency cycle error")
	}
}
