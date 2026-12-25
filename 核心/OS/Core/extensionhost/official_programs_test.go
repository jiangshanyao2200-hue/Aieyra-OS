// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/extensionhost/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: assertRetiredProgramUnavailable; TestRetiredProgramsAreNotProvisioned; TestNativeProgramDeclarationDoesNotGrantHostPrivileges
// Impact: python -B scripts/code-atlas.py show Core/extensionhost/official_programs_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package extensionhost

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/aieyra/aieyra-os/CORE/modules"
)

func assertRetiredProgramUnavailable(t *testing.T, id string) bool {
	t.Helper()
	packages, err := OfficialPackages()
	if err != nil {
		t.Fatal(err)
	}
	for _, pkg := range packages {
		if pkg.Manifest.ID == id {
			return false
		}
	}
	m := New(t.TempDir(), Desktop())
	active, err := m.Call(context.Background(), modules.Request{Action: "resolve", ID: id})
	if err == nil || active.Item != nil {
		t.Fatal("retired native program remains available in a fresh profile", id)
	}
	return true
}

func TestRetiredProgramsAreNotProvisioned(t *testing.T) {
	for _, id := range []string{"aieyra.center", "aieyra.coding", "aieyra.servers", "aieyra.workspace"} {
		if !assertRetiredProgramUnavailable(t, id) {
			t.Fatal("retired native program returned to the catalog", id)
		}
	}
}

func TestNativeProgramDeclarationDoesNotGrantHostPrivileges(t *testing.T) {
	source := beforeFloatingPackage(t, "r29/aieyra.browser", "177de9c7007fdfc8dd82439fcebe89c1b418fcb56f111c998df3d2b9fa57e56f")
	// An otherwise valid local package copies the native declaration and payload.
	// Local identity, paths and a claim to the official publisher grant no adapter.
	source.Manifest.ID = "example.browser"
	source.Manifest.Publisher = "example"
	raw, err := json.Marshal(source.Manifest)
	if err != nil {
		t.Fatal(err)
	}
	source.Files["manifest.json"] = raw
	copy, err := modules.FromFiles(source.Files)
	if err != nil {
		t.Fatal(err)
	}
	m := New(t.TempDir(), Desktop())
	if err = m.ValidatePackage(copy); err == nil {
		t.Fatal("local native declaration acquired host privileges")
	}
	inspection, err := m.Inspect(context.Background(), officialCatalogSource(t, copy))
	if err != nil || inspection.Compatibility.Compatible {
		t.Fatal("forged native package must be incompatible", inspection, err)
	}
}
