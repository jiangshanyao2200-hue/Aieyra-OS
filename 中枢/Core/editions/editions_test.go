package editions

import (
	"os"
	"path/filepath"
	"testing"
)

func TestResearchProfileLocator(t *testing.T) {
	product, err := Resolve("research")
	if err != nil {
		t.Fatal(err)
	}
	layout := product.Recipe.Profile
	local := t.TempDir()
	root, err := filepath.Abs(filepath.Join("..", "..", ".."))
	if err != nil {
		t.Fatal(err)
	}
	want := filepath.Join(local, layout.Installation, layout.CoreData)
	if got, err := layout.Locate(root, local); err != nil || got != want {
		t.Fatalf("shipped profile rejected: %q, %v", got, err)
	}
	install := t.TempDir()
	core := filepath.Join(install, "中枢", "Core")
	if err := os.MkdirAll(core, 0700); err != nil {
		t.Fatal(err)
	}
	check := func(extra string, valid bool) {
		t.Helper()
		raw := `{"schema":1,"installation":"AieyraOS-PublicSource","profile":"CoreData"` + extra + "}"
		if err := os.WriteFile(filepath.Join(core, layout.Locator), []byte(raw), 0600); err != nil {
			t.Fatal(err)
		}
		got, err := layout.Locate(install, local)
		if (err == nil) != valid || (valid && got != want) {
			t.Fatalf("profile locator %q: got %q, err=%v", extra, got, err)
		}
	}
	check("", true)
	check(`,"diagnostics":"AIDEBUG"`, true)
	for _, extra := range []string{
		`,"diagnostics":"other"`, `,"diagnostics":"../AIDEBUG"`, `,"diagnostics":null`, `,"diagnostics":""`,
		`,"diagnostics":true`, `,"Diagnostics":"AIDEBUG"`, `,"diagnostics":"AIDEBUG","diagnostics":"AIDEBUG"`,
		`,"diagnostics":"AIDEBUG","unknown":0`,
	} {
		check(extra, false)
	}
}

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

func TestProfileLayoutLocateValidatesSegmentsAndBoundedRegularFile(t *testing.T) {
	installDir := t.TempDir()
	localDir := t.TempDir()
	coreDir := filepath.Join(installDir, "中枢", "Core")
	if err := os.MkdirAll(coreDir, 0700); err != nil {
		t.Fatal(err)
	}
	layoutPath := filepath.Join(coreDir, "profile-layout.json")
	if err := os.WriteFile(layoutPath, []byte(`{"schema":1,"installation":"AieyraOS-PublicSource","profile":"CoreData"}`), 0600); err != nil {
		t.Fatal(err)
	}
	valid := ProfileLayout{Installation: "AieyraOS-PublicSource", CoreData: "CoreData", Locator: "profile-layout.json"}
	got, err := valid.Locate(installDir, localDir)
	want := filepath.Join(localDir, "AieyraOS-PublicSource", "CoreData")
	if err != nil || got != want {
		t.Fatalf("Locate valid layout: got=%q want=%q err=%v", got, want, err)
	}
	// Traversal / empty locator or profile segments must fail.
	for _, bad := range []ProfileLayout{
		{Installation: "AieyraOS-PublicSource", CoreData: "CoreData", Locator: ""},
		{Installation: "AieyraOS-PublicSource", CoreData: "CoreData", Locator: "../escape.json"},
		{Installation: "../escape", CoreData: "CoreData", Locator: "profile-layout.json"},
		{Installation: "AieyraOS-PublicSource", CoreData: "..", Locator: "profile-layout.json"},
	} {
		if _, err := bad.Locate(installDir, localDir); err == nil {
			t.Fatalf("Locate accepted unsafe layout segments: %+v", bad)
		}
	}
	// Directory or oversized (>64 KiB) locator file must fail.
	if err := os.Remove(layoutPath); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(layoutPath, 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := valid.Locate(installDir, localDir); err == nil {
		t.Fatal("Locate accepted directory as locator file")
	}
	if err := os.Remove(layoutPath); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(layoutPath, make([]byte, (64<<10)+1), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := valid.Locate(installDir, localDir); err == nil {
		t.Fatal("Locate accepted oversized locator file")
	}
	// Reject UNC paths, reserved segment names, case-folded/duplicate/unknown JSON keys, and trailing JSON.
	for _, bad := range []ProfileLayout{
		{Installation: "CON .dir", CoreData: "CoreData", Locator: "profile-layout.json"},
		{Installation: "AieyraOS-PublicSource", CoreData: "CoreData.", Locator: "profile-layout.json"},
		{Installation: "AieyraOS-PublicSource", CoreData: "CoreData\n", Locator: "profile-layout.json"},
	} {
		if _, err := bad.Locate(installDir, localDir); err == nil {
			t.Fatalf("Locate accepted reserved/control segment: %+v", bad)
		}
	}
	for _, badJSON := range []string{
		`null`,
		`{"Schema":1,"installation":"AieyraOS-PublicSource","profile":"CoreData"}`,
		`{"schema":1,"installation":"Other","installation":"AieyraOS-PublicSource","profile":"CoreData"}`,
		`{"schema":1,"installation":"AieyraOS-PublicSource","profile":"CoreData","extra":true}`,
		`{"schema":1,"installation":"AieyraOS-PublicSource","profile":"CoreData"} {}`,
	} {
		if err := os.WriteFile(layoutPath, []byte(badJSON), 0600); err != nil {
			t.Fatal(err)
		}
		if _, err := valid.Locate(installDir, localDir); err == nil {
			t.Fatalf("Locate accepted non-strict locator JSON: %s", badJSON)
		}
	}
	if err := os.WriteFile(layoutPath, []byte(`{"schema":1,"installation":"AieyraOS-PublicSource","profile":"CoreData"}`), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := valid.Locate(`\\127.0.0.1\share\os`, localDir); err == nil {
		t.Fatal("Locate accepted UNC installDir")
	}
	if _, err := valid.Locate(installDir, `\\127.0.0.1\share\local`); err == nil {
		t.Fatal("Locate accepted UNC local dir")
	}
}
