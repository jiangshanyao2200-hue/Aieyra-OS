//go:build !aieyra_no_official_programs

package extensionhost

import (
	"context"
	"github.com/aieyra/aieyra-os/CORE/modules"
	"testing"
)

func TestResearchBrowserProvisioned(t *testing.T) {
	root := t.TempDir()
	item, err := New(root, Desktop()).Call(context.Background(), modules.Request{Action: "resolve", ID: "aieyra.browser"})
	if err != nil || item.Item == nil || !item.Item.Enabled || item.Item.Manifest.Kind != "program" || item.Item.Origin != "official" {
		t.Fatal("browser registration failed", err)
	}
}
