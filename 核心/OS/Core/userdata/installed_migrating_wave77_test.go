package userdata

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

func TestWave77InstalledProfileRejectsMigratingAndUnknownStates(t *testing.T) {
	for _, state := range []string{"migrating", "initializing", "corrupt"} {
		t.Run(state, func(t *testing.T) {
			base := t.TempDir()
			dataRoot := filepath.Join(base, "data")
			prof, err := Init(dataRoot)
			if err != nil {
				t.Fatal(err)
			}
			// Overwrite profile marker with non-ready state while keeping valid Config/config.json
			marker := storage.Marker{
				Schema: storage.ProfileSchema,
				ID:     prof.ID,
				State:  state,
				Config: "Config/config.json",
			}
			if err := writeMarker(dataRoot, marker); err != nil {
				t.Fatal(err)
			}
			stage := filepath.Join(base, "install")
			if err := os.MkdirAll(stage, 0700); err != nil {
				t.Fatal(err)
			}
			binding, err := json.Marshal(installationProfile{Schema: 1, Root: dataRoot, ID: prof.ID})
			if err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(stage, installedProfileFile), binding, 0600); err != nil {
				t.Fatal(err)
			}
			_, found, err := installedProfile(stage)
			if !found || err == nil {
				t.Fatalf("installedProfile admitted %q state profile! found=%v err=%v", state, found, err)
			}
		})
	}
}
