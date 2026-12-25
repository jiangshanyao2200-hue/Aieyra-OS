package editions

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/aieyra/aieyra-os/CORE/sessionservice"
	"github.com/aieyra/aieyra-os/CORE/userdata"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

// Locate verifies the installed profile against the compiled product recipe.
// Both launchers must refuse an implicit change of owner.
func (expected ProfileLayout) Locate(installDir, local string) (string, error) {
	layoutFile := filepath.Join(installDir, "中枢", "Core", expected.Locator)
	raw, err := os.ReadFile(layoutFile)
	if err != nil {
		return "", err
	}
	var layout struct {
		Schema       int
		Installation string
		Profile      string
	}
	if err := json.Unmarshal(raw, &layout); err != nil {
		return "", err
	}
	// A changed locator must not initialize an empty profile over an existing installation.
	if layout.Schema != 1 || layout.Installation != expected.Installation || layout.Profile != expected.CoreData {
		return "", fmt.Errorf("资料定位发生变化；请先执行有归属校验的迁移")
	}
	return filepath.Join(local, layout.Installation, layout.Profile), nil
}

// Both launchers can arrive at a new installation together. Wait only for the
// short initialization lock. Ownership and migration failures must propagate.
func OpenProfile(root string) (storage.Profile, error) {
	for attempt := 0; ; attempt++ {
		profile, err := userdata.Init(root)
		if err == nil || !sessionservice.InUse(err) || attempt >= 40 {
			return profile, err
		}
		time.Sleep(50 * time.Millisecond)
	}
}
