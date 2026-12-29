// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Contracts/storage/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestOriginMappingPreservesUnicodeSuffixAndExternalPaths; TestPreviousPathsExcludeShadowedMappingsAndRetainAllMovedIdentities
// Impact: python -B scripts/code-atlas.py show Contracts/storage/origins_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package storage

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func TestOriginMappingPreservesUnicodeSuffixAndExternalPaths(t *testing.T) {
	config := profileFixture(t)
	p, err := Inspect(config)
	if err != nil {
		t.Fatal(err)
	}
	d := OriginDocument{Schema: 1, ProfileID: p.ID, Mappings: []Origin{{From: `C:\fixtures\Kelvin\旧资料`, To: "Assets", Directory: true, Windows: true}}}
	b, _ := json.Marshal(d)
	if err = os.WriteFile(filepath.Join(p.Root, OriginsFile), b, 0600); err != nil {
		t.Fatal(err)
	}
	p, err = Bind(config)
	if err != nil {
		t.Fatal(err)
	}
	if got := p.Relocate(`c:\fixtures\kelvin\旧资料\İmage\Case.PNG`); got != filepath.Join(p.Root, "Assets", "İmage", "Case.PNG") {
		t.Fatal(got)
	}
	if got := p.PreviousPaths(filepath.Join(p.Root, "Assets", "İmage", "Case.PNG")); !reflect.DeepEqual(got, []string{`C:\fixtures\Kelvin\旧资料\İmage\Case.PNG`}) {
		t.Fatal("former identity lost original case or Unicode", got)
	}
	if got := p.PreviousPaths(filepath.Join(p.Root, "Assets-sibling", "Case.PNG")); len(got) != 0 {
		t.Fatal("sibling inherited unrelated identity", got)
	}
	for _, old := range []string{`C:\fixtures\elsewhere\file.PNG`, `C:\fixtures\Kelvin\旧资料-sibling\file.PNG`} {
		if p.Relocate(old) != old {
			t.Fatal("external path changed")
		}
	}
	d.Mappings[0].To = "../outside"
	if ValidateOrigins(d, p.ID) == nil {
		t.Fatal("mapping escaped root")
	}
}

func TestPreviousPathsExcludeShadowedMappingsAndRetainAllMovedIdentities(t *testing.T) {
	config := profileFixture(t)
	p, err := Inspect(config)
	if err != nil {
		t.Fatal(err)
	}
	d := OriginDocument{Schema: 1, ProfileID: p.ID, Mappings: []Origin{
		{From: "/old", To: "Legacy", Directory: true},
		{From: "/old/separate", To: "Assets", Directory: true},
		{From: "/second", To: ".", Directory: true},
		{From: "/third", To: ".", Directory: true},
	}}
	data, _ := json.Marshal(d)
	if err = os.WriteFile(filepath.Join(p.Root, OriginsFile), data, 0600); err != nil {
		t.Fatal(err)
	}
	p, err = Bind(config)
	if err != nil {
		t.Fatal(err)
	}
	got := p.PreviousPaths(filepath.Join(p.Root, "Legacy", "separate", "file"))
	want := []string{"/second/Legacy/separate/file", "/third/Legacy/separate/file"}
	if !reflect.DeepEqual(got, want) {
		t.Fatal("shadowed former path was admitted", got)
	}
	if got = p.PreviousPaths(filepath.Join(p.Root, "Legacy", "project")); !reflect.DeepEqual(got, []string{"/old/project", "/second/Legacy/project", "/third/Legacy/project"}) {
		t.Fatal(got)
	}
}

func TestOriginRelocateBlocksPosixBackslashTraversalAndPreservesUNC(t *testing.T) {
	config := profileFixture(t)
	p, err := Inspect(config)
	if err != nil {
		t.Fatal(err)
	}
	d := OriginDocument{Schema: 1, ProfileID: p.ID, Mappings: []Origin{
		{From: "/old/data", To: "Assets", Directory: true, Windows: false},
		{From: `\\server\share\old`, To: "Legacy", Directory: true, Windows: true},
	}}
	data, _ := json.Marshal(d)
	if err = os.WriteFile(filepath.Join(p.Root, OriginsFile), data, 0600); err != nil {
		t.Fatal(err)
	}
	p, err = Bind(config)
	if err != nil {
		t.Fatal(err)
	}
	attack := `/old/data/..\..\..\Windows\win.ini`
	if got := p.Relocate(attack); got != attack {
		t.Fatalf("POSIX backslash traversal escaped root: got %q", got)
	}
	if got := p.Relocate("/old/data/sub/ok.png"); got != filepath.Join(p.Root, "Assets", "sub", "ok.png") {
		t.Fatalf("valid POSIX relocation broken: got %q", got)
	}
	if got := p.Relocate(`\\SERVER\Share\Old\Sub\Doc.txt`); got != filepath.Join(p.Root, "Legacy", "Sub", "Doc.txt") {
		t.Fatalf("UNC relocation broken: got %q", got)
	}
	if prev := p.PreviousPaths(filepath.Join(p.Root, "Legacy", "Sub", "Doc.txt")); !reflect.DeepEqual(prev, []string{`\\server\share\old\Sub\Doc.txt`}) {
		t.Fatalf("UNC PreviousPaths corrupted prefix: got %v", prev)
	}
	bad := OriginDocument{Schema: 1, ProfileID: p.ID, Mappings: []Origin{{From: "1:/not-a-drive", To: "Assets", Directory: true, Windows: true}}}
	if ValidateOrigins(bad, p.ID) == nil {
		t.Fatal("accepted non-letter Windows drive prefix")
	}
}

func TestOriginRelocateBlocksWindowsADSNULStrictDecodeCanonicalSortAndUNCPreviousPaths(t *testing.T) {
	config := profileFixture(t)
	p, err := Inspect(config)
	if err != nil {
		t.Fatal(err)
	}
	// 1. Unknown JSON field and invalid UTF-8 must be rejected by readOrigins.
	for name, payload := range map[string][]byte{
		"unknown_field": []byte(`{"schema":1,"profile_id":"` + p.ID + `","mappings":[],"extra":true}`),
		"invalid_utf8":  []byte("{\"schema\":1,\"profile_id\":\"" + p.ID + "\",\"mappings\":[{\"from\":\"/old/\xff\",\"to\":\"Assets\",\"directory\":true,\"windows\":false}]}"),
		"trailing_json": []byte(`{"schema":1,"profile_id":"` + p.ID + `","mappings":[]} {}`),
	} {
		if err := os.WriteFile(filepath.Join(p.Root, OriginsFile), payload, 0600); err != nil {
			t.Fatal(err)
		}
		if _, err := Bind(config); err == nil {
			t.Fatalf("Bind accepted invalid origins file case %s", name)
		}
	}

	// 2. Canonical-length sort prevents uncleaned longer parent from shadowing child,
	//    and Windows Relocate rejects ADS (':'), NUL, and CR/LF suffixes.
	d := OriginDocument{Schema: 1, ProfileID: p.ID, Mappings: []Origin{
		{From: `C:\a\.\.\.\b`, To: "Parent", Directory: true, Windows: true},
		{From: `C:\a\b\c`, To: "Child", Directory: true, Windows: true},
		{From: `C:\Old\Data`, To: "Data", Directory: true, Windows: true},
	}}
	b, _ := json.Marshal(d)
	if err := os.WriteFile(filepath.Join(p.Root, OriginsFile), b, 0600); err != nil {
		t.Fatal(err)
	}
	p, err = Bind(config)
	if err != nil {
		t.Fatal(err)
	}
	if got := p.Relocate(`C:\a\b\c\x.txt`); got != filepath.Join(p.Root, "Child", "x.txt") {
		t.Fatalf("uncleaned parent shadowed child: got %q", got)
	}
	for _, attack := range []string{
		`C:\Old\Data\notes.txt:hidden`,
		`C:\Old\Data\D:\escape`,
		"C:\\Old\\Data\\a\x00b",
		"C:\\Old\\Data\\a\nb",
	} {
		if got := p.Relocate(attack); got != attack {
			t.Fatalf("Windows Relocate allowed unsafe suffix %q -> %q", attack, got)
		}
	}
	if got := p.Relocate(`C:\Old\Data\sub\ok.txt`); got != filepath.Join(p.Root, "Data", "sub", "ok.txt") {
		t.Fatalf("valid Windows relocation broken: got %q", got)
	}

	// 3. UNC profile root preserves leading // in PreviousPaths so descendant resolves.
	uncProfile := Profile{
		Unified: true,
		Root:    `\\srv\share\Aieyra`,
		origins: &originSet{mappings: []Origin{{From: `C:\Old`, To: "Data", Directory: true, Windows: true}}},
	}
	prev := uncProfile.previousPaths(`\\srv\share\Aieyra\Data\projA`, true)
	if !reflect.DeepEqual(prev, []string{`C:\Old\projA`}) {
		t.Fatalf("UNC profile root broke PreviousPaths: got %v", prev)
	}
}
