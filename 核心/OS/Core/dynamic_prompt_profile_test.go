package CORE

import (
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

func promptResult(t *testing.T, w *Workspace, action string, args map[string]any) map[string]any {
	t.Helper()
	args["action"] = action
	res, err := w.dynamicPromptCall(args)
	if err != nil {
		t.Fatalf("%s: %v", action, err)
	}
	return res
}

func TestDynamicPromptRevocationWhenHistoryIsFull(t *testing.T) {
	w := dynamicPromptFixture(t)
	entry := dynamicPromptEntry{ID: "pref", Scope: "global", Text: strings.Repeat("a", 32768), Source: "eyra"}
	state := dynamicPromptFileState{Version: 64, Entries: []dynamicPromptEntry{entry}}
	for i := range 64 {
		state.History = append(state.History, dynamicPromptSnapshot{Version: int64(i), Entries: []dynamicPromptEntry{entry}})
	}
	if err := w.saveDynamicPrompts(&state); err != nil {
		t.Fatal(err)
	}
	view := promptResult(t, w, "remove", map[string]any{"id": "pref", "expected_version": 64})
	reloaded := promptResult(t, w, "inspect", map[string]any{})
	if len(state.History) != 8 {
		t.Fatal("expected eight retained revisions after importing legacy history")
	}
	_, err := w.dynamicPromptCall(map[string]any{"action": "upsert", "actor": "eyra", "id": "pref", "text": "next", "expected_version": 65})
	if err == nil || !strings.Contains(err.Error(), "reason") {
		t.Fatalf("missing change reason was accepted: %v", err)
	}
	if view["version"] != int64(65) || len(reloaded["entries"].([]dynamicPromptEntry)) != 0 || string(rawJSON(view["history_versions"])) != string(rawJSON(reloaded["history_versions"])) {
		t.Fatal("revocation or history readback mismatch")
	}
}

func TestDynamicPromptGlobalSurvivesHostReopen(t *testing.T) {
	if config := os.Getenv("AIEYRA_DYNAMIC_PROMPT_TEST_REOPEN"); config != "" {
		w := modeWorkspace(t, config, filepath.Dir(config), HostOS)
		msg, ok := w.dynamicPromptContext()
		if !ok || !strings.Contains(msg.Content, "durable preference") {
			t.Fatal("fresh process lost global preference")
		}
		return
	}
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model request") })
	w := modeWorkspace(t, m.config, dir, HostOS)
	result, err := w.dynamicPromptCall(map[string]any{"action": "upsert", "id": "preference", "text": "durable preference", "expected_version": 0})
	if err != nil || result["ok"] != true {
		t.Fatalf("upsert: %v %v", result, err)
	}
	w.Close()
	reopened := modeWorkspace(t, m.config, dir, HostOS)
	msg, ok := reopened.dynamicPromptContext()
	if !ok || !strings.Contains(msg.Content, "durable preference") {
		t.Fatal("new OS host lost global preference")
	}
	reopened.Close()
	cmd := exec.Command(os.Args[0], "-test.run=^TestDynamicPromptGlobalSurvivesHostReopen$")
	cmd.Env = append(os.Environ(), "AIEYRA_DYNAMIC_PROMPT_TEST_REOPEN="+m.config)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("fresh process: %v %s", err, out)
	}
}

func TestDynamicPromptDeclaredProfileMigratesLegacyOnce(t *testing.T) {
	root := t.TempDir()
	settings := filepath.Join(root, "Config", "config.json")
	if err := os.MkdirAll(filepath.Dir(settings), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(settings, []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	marker := storage.Marker{Schema: storage.ProfileSchema, ID: workspaceID(), State: "ready", Config: "Config/config.json"}
	if err := os.WriteFile(filepath.Join(root, storage.ProfileMarker), rawJSON(marker), 0600); err != nil {
		t.Fatal(err)
	}
	if err := ValidatePrivateProfile(settings); err != nil {
		t.Fatal(err)
	}
	s := Defaults()
	s.SetPath(settings)
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}
	prior := workspaceID()
	previousDir := managerDirectory(settings, prior, HostOS)
	if err := os.MkdirAll(previousDir, 0700); err != nil {
		t.Fatal(err)
	}
	state := dynamicPromptFileState{Version: 4, Entries: []dynamicPromptEntry{
		{ID: "global", Scope: "global", Text: "legacy-global", Source: "eyra"},
		{ID: "private", Scope: "conversation", SessionID: prior, Text: "legacy-private", Source: "eyra"},
	}, History: []dynamicPromptSnapshot{{Version: 3}}}
	old := filepath.Join(previousDir, dynamicPromptFile)
	bytes := rawJSON(state)
	if err := os.WriteFile(old, bytes, 0600); err != nil {
		t.Fatal(err)
	}
	w := modeWorkspace(t, settings, root, HostOS)
	row := promptResult(t, w, "inspect", map[string]any{})
	if row["version"] != int64(4) || len(row["entries"].([]dynamicPromptEntry)) != 1 || !strings.Contains(string(rawJSON(row)), "legacy-global") || strings.Contains(string(rawJSON(row)), "legacy-private") {
		t.Fatal(row)
	}
	removed := promptResult(t, w, "remove", map[string]any{"id": "global", "expected_version": 4})
	if removed["version"] != int64(5) {
		t.Fatal(removed)
	}
	w.Close()
	reopened := modeWorkspace(t, settings, root, HostOS)
	row = promptResult(t, reopened, "inspect", map[string]any{})
	if row["version"] != int64(5) || len(row["entries"].([]dynamicPromptEntry)) != 0 {
		t.Fatal(row)
	}
	saved, err := os.ReadFile(old)
	if err != nil || string(saved) != string(bytes) {
		t.Fatal("migration changed legacy archive", err)
	}
}

func TestDynamicPromptConversationOwnershipAndRevocation(t *testing.T) {
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model request") })
	w := modeWorkspace(t, m.config, dir, HostOS)
	promptResult(t, w, "upsert", map[string]any{"id": "shared", "text": "global-one", "expected_version": 0})
	created := promptResult(t, w, "upsert", map[string]any{"id": "mine", "scope": "conversation", "text": "private-A", "expected_version": 1})
	if created["version"] != int64(2) {
		t.Fatal(created)
	}
	first := contextTestView(t, w)["session_id"].(string)
	result := promptResult(t, w, "upsert", map[string]any{"id": "mine", "text": "private-A-edited", "expected_version": 2})
	entries := result["entries"].([]dynamicPromptEntry)
	if entries[0].ID != "mine" || entries[0].SessionID != first || entries[0].Scope != "conversation" {
		t.Fatal(entries)
	}
	contextTestAction(t, w, "new", nil)
	msg, ok := w.dynamicPromptContext()
	if !ok || !strings.Contains(msg.Content, "global-one") || strings.Contains(msg.Content, "private-A") {
		t.Fatal(msg.Content)
	}
	result = promptResult(t, w, "inspect", map[string]any{})
	if strings.Contains(string(rawJSON(result)), "private-A") {
		t.Fatal("foreign data in inspect")
	}
	result = promptResult(t, w, "remove", map[string]any{"id": "mine", "expected_version": 3})
	if result["code"] != "not_found" {
		t.Fatal(result)
	}
	result = promptResult(t, w, "upsert", map[string]any{"id": "mine", "scope": "global", "text": "wrong", "expected_version": 3})
	if result["code"] != "id_conflict" {
		t.Fatal(result)
	}
	result = promptResult(t, w, "restore", map[string]any{"restore_version": 2, "expected_version": 3})
	if result["version"] != int64(4) || strings.Contains(string(rawJSON(result)), "private-A") {
		t.Fatal(result)
	}
	result = promptResult(t, w, "remove", map[string]any{"id": "shared", "expected_version": 4})
	if result["version"] != int64(5) {
		t.Fatal(result)
	}
	contextTestAction(t, w, "switch", map[string]any{"id": first})
	msg, ok = w.dynamicPromptContext()
	if !ok || !strings.Contains(msg.Content, "private-A-edited") || strings.Contains(msg.Content, "global-one") {
		t.Fatal(msg.Content)
	}
	w.Close()
	reopened := modeWorkspace(t, m.config, dir, HostOS)
	msg, ok = reopened.dynamicPromptContext()
	if !ok || !strings.Contains(msg.Content, "private-A-edited") || strings.Contains(msg.Content, "global-one") {
		t.Fatal(msg.Content)
	}
}

func TestDynamicPromptConcurrentCASAndProfileIsolation(t *testing.T) {
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model request") })
	a := modeWorkspace(t, m.config, dir, HostOS)
	b := modeWorkspace(t, m.config, dir, HostOS)
	start := make(chan struct{})
	type outcome struct {
		value map[string]any
		err   error
	}
	results := make(chan outcome, 2)
	for _, w := range []*Workspace{a, b} {
		go func() {
			<-start
			got, err := w.dynamicPromptCall(map[string]any{"action": "upsert", "id": "shared", "text": "same-profile-only", "expected_version": 0})
			results <- outcome{got, err}
		}()
	}
	close(start)
	var successes, conflicts int
	for range 2 {
		r := <-results
		if r.err != nil {
			t.Fatal(r.err)
		}
		if r.value["ok"] == true {
			successes++
		}
		if r.value["code"] == "version_conflict" && r.value["version"] == int64(1) {
			conflicts++
		}
	}
	if successes != 1 || conflicts != 1 {
		t.Fatalf("successes %d conflicts %d", successes, conflicts)
	}
	conf, err := os.ReadFile(m.config)
	if err != nil {
		t.Fatal(err)
	}
	otherConfig := filepath.Join(filepath.Dir(m.config), "another-settings.json")
	if err = os.WriteFile(otherConfig, conf, 0600); err != nil {
		t.Fatal(err)
	}
	other := modeWorkspace(t, otherConfig, dir, HostOS)
	if row := promptResult(t, other, "list", map[string]any{}); row["version"] != int64(0) || len(row["entries"].([]dynamicPromptEntry)) != 0 {
		t.Fatal(row)
	}
}

func TestDynamicPromptSurvivesLegacyToUnifiedMigration(t *testing.T) {
	base := t.TempDir()
	oldRoot := filepath.Join(base, "old")
	oldCfg := filepath.Join(oldRoot, "Config", "config.json")
	oldData := filepath.Join(oldRoot, "Data")
	if err := os.MkdirAll(filepath.Dir(oldCfg), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(oldData, 0700); err != nil {
		t.Fatal(err)
	}
	s := Defaults()
	s.SetPath(oldCfg)
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}
	wOld := modeWorkspace(t, oldCfg, oldRoot, HostOS)
	res := promptResult(t, wOld, "upsert", map[string]any{"id": "migrated-pref", "text": "keep across unified migration", "expected_version": 0})
	if res["version"] != int64(1) {
		t.Fatalf("legacy upsert failed: %+v", res)
	}
	oldFile := wOld.dynamicPromptPath()
	oldBytes, err := os.ReadFile(oldFile)
	if err != nil {
		t.Fatal(err)
	}
	wOld.Close()

	// Construct unified destination matching userdata.Migrate layout (Data/center -> Packages/legacy-resources).
	dest := filepath.Join(base, "UserData")
	newCfg := filepath.Join(dest, "Config", "config.json")
	if err := os.MkdirAll(filepath.Dir(newCfg), 0700); err != nil {
		t.Fatal(err)
	}
	cfgBytes, err := os.ReadFile(oldCfg)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(newCfg, cfgBytes, 0600); err != nil {
		t.Fatal(err)
	}
	profileID := workspaceID()
	marker := storage.Marker{Schema: storage.ProfileSchema, ID: profileID, State: "ready", Config: "Config/config.json"}
	if err := os.WriteFile(filepath.Join(dest, storage.ProfileMarker), rawJSON(marker), 0600); err != nil {
		t.Fatal(err)
	}
	origins := storage.OriginDocument{
		Schema: 1, ProfileID: profileID, IdentityConfig: oldCfg,
		Mappings: []storage.Origin{
			{From: oldCfg, To: "Config/config.json", Directory: false, Windows: os.PathSeparator == '\\'},
			{From: filepath.Join(oldData, "center"), To: "Packages/legacy-resources", Directory: true, Windows: os.PathSeparator == '\\'},
			{From: oldData, To: "Legacy/Data", Directory: true, Windows: os.PathSeparator == '\\'},
		},
	}
	if err := os.WriteFile(filepath.Join(dest, storage.OriginsFile), rawJSON(origins), 0600); err != nil {
		t.Fatal(err)
	}
	relFromCenter, err := filepath.Rel(filepath.Join(oldData, "center"), oldFile)
	if err != nil {
		t.Fatal(err)
	}
	migratedCopy := filepath.Join(dest, "Packages", "legacy-resources", relFromCenter)
	if err := os.MkdirAll(filepath.Dir(migratedCopy), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(migratedCopy, oldBytes, 0600); err != nil {
		t.Fatal(err)
	}

	wNew := modeWorkspace(t, newCfg, dest, HostOS)
	defer wNew.Close()
	msg, ok := wNew.dynamicPromptContext()
	if !ok || !strings.Contains(msg.Content, "keep across unified migration") {
		t.Fatalf("migrated dynamic prompt lost after legacy->unified migration: ok=%v content=%q", ok, msg.Content)
	}
	gotCopy, err := os.ReadFile(migratedCopy)
	if err != nil || string(gotCopy) != string(oldBytes) {
		t.Fatalf("migrated legacy-resources original modified: %v", err)
	}
}
