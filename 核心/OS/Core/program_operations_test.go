package CORE

import (
	"context"
	"net/http"
	"slices"
	"strings"
	"testing"
)

func TestOperationsManualSession(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	if programUsesTools(ReleaseStage{ChatOnly: true}, "operations") || !programUsesTools(CurrentReleaseStage(), "operations") {
		t.Fatal("program stage ignored")
	}
	if _, err := programToolList([]string{"browser"}, "operations"); err == nil {
		t.Fatal("unexpected access to another program")
	}
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model request") })
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	call := func(action string) map[string]any {
		t.Helper()
		v, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": action, "program": "operations"}))
		if err != nil {
			t.Fatal(err)
		}
		return v.(map[string]any)
	}
	if call("program")["session"] != nil {
		t.Fatal("opened without user action")
	}
	first := call("program_open")["session"].(map[string]any)["id"]
	if first == "" || first != call("program_open")["session"].(map[string]any)["id"] {
		t.Fatal("did not resume the dedicated operations chat")
	}
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	c, err := cm.readContact(programContactID("operations"))
	if err != nil || c.Name != "Orin" || c.Defaults == nil || !slices.Contains(c.Defaults.Tools, "operations_canvas") || !slices.Contains(c.Defaults.Tools, "work_computer") || !slices.Contains(c.Defaults.Tools, "apply_patch") {
		t.Fatal("invalid operator profile", err)
	}
	prompt, err := loadConversationPrompt(m.config, c.ID, "")
	if err != nil || !strings.Contains(prompt, "脱敏简报") {
		t.Fatal("missing operations prompt", err)
	}
	c.Name = "运营助手"
	c.ProgramRoleVersion = 2
	c.ProgramToolsVersion = 1
	c.Defaults.Tools = nil
	if err = cm.writeContact(c); err != nil {
		t.Fatal(err)
	}
	if err = cm.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	c, err = cm.readContact(c.ID)
	if err != nil || c.Name != "Orin" || !slices.Contains(c.Defaults.Tools, "operations_canvas") {
		t.Fatal("stock upgrade missing", err)
	}
	c.Name = "小店"
	c.Defaults.Tools = []string{}
	if err = cm.writeContact(c); err != nil {
		t.Fatal(err)
	}
	if err = cm.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	c, err = cm.readContact(c.ID)
	if err != nil || c.Name != "小店" || len(c.Defaults.Tools) != 0 {
		t.Fatal("custom selection changed", err)
	}
}
