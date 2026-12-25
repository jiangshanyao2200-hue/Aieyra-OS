package CORE

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"testing"

	thememedia "github.com/aieyra/aieyra-os/theme/official"
)

func TestProgramPortraitAssignmentsDoNotCollideOrRepaint(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected network") })
	first, err := thememedia.RandomAvatar()
	if err != nil {
		t.Fatal(err)
	}
	second, err := thememedia.RandomAvatarAvoiding(first.ID)
	if err != nil || first.ID == second.ID {
		t.Fatal("expected distinct bundled avatars", err)
	}
	user, assistant := first.ID, second.ID
	preferences := rawJSON(map[string]any{"mediaRotation": map[string]any{"avatar": map[string]string{"id": user}, "eyraAvatar": map[string]string{"id": assistant}}})
	path := filepath.Join(filepath.Dir(m.config), "companion-profile.json")
	if err := os.WriteFile(path, preferences, 0600); err != nil {
		t.Fatal(err)
	}
	host, _ := openCoreLinkHome(t, m.config, dir)
	c, e := host.conversationManager()
	if e != nil {
		t.Fatal(e)
	}
	ids := []string{"executor", "workstation", "workspace", "iris", "browser", "center", "center_lab", "settings", "link", "operations"}
	seen := map[string]bool{user: true, assistant: true}
	original := map[string]string{}
	for _, program := range ids {
		row, err := c.readContact(programContactID(program))
		var meta struct{ ID, Mode string }
		if err != nil || row.Program != program || json.Unmarshal(row.AvatarRotation, &meta) != nil || meta.Mode != "random" || meta.ID == "" || seen[meta.ID] {
			t.Fatalf("%s unavailable or repeated %+v %v", program, meta, err)
		}
		seen[meta.ID] = true
		original[program] = string(row.AvatarRotation)
	}
	if err := c.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	for _, id := range ids {
		r, err := c.readContact(programContactID(id))
		if err != nil || string(r.AvatarRotation) != original[id] || r.AvatarRevision != 1 {
			t.Fatal("modified on reopen", id, err)
		}
	}
	chosen := c.occupiedAvatarIDs("")
	if len(chosen) != len(seen) {
		t.Fatalf("occupied avatars = %d, want %d", len(chosen), len(seen))
	}
	occupied := make(map[string]bool, len(chosen))
	for _, id := range chosen {
		if !seen[id] || occupied[id] {
			t.Fatalf("unexpected or repeated avatar %q", id)
		}
		occupied[id] = true
	}
	portrait, err := thememedia.RandomAvatarAvoiding(chosen...)
	if err != nil || seen[portrait.ID] {
		t.Fatal("failed to use unclaimed selection", err)
	}
	if _, err := thememedia.RandomAvatarAvoiding(append(chosen, portrait.ID)...); err != nil {
		t.Fatal("small pool prevented a new role", err)
	}
	if b, err := os.ReadFile(path); err != nil || string(b) != string(preferences) {
		t.Fatal("profile changed", err)
	}
}
