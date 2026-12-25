// AI-CHAIN: settings.main -> desktop.ipc | One settings contact owns development and settings operations.
package CORE

import (
	"slices"
	"testing"

	programagent "github.com/aieyra/aieyra-os/agent/program"
)

func TestSeraSingleDeveloperUpgrade(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, _ := matrixTestManager(t, nil)
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	count := 0
	for _, d := range programagent.Catalog() {
		if d.Module == "settings" {
			count++
			if d.ID != "settings" || d.Name != "Sera" || slices.Contains(d.Tools, "agents") {
				t.Fatal("unexpected settings delegate", d)
			}
		}
	}
	if count != 1 {
		t.Fatal("wrong number of settings agents", count)
	}
	c, err := m.readContact(programContactID("settings"))
	if err != nil || c.Defaults == nil {
		t.Fatal(err)
	}
	dev := programRoleOptions("executor")
	if len(dev) == 0 || !slices.Equal(dev, programRoleOptions("settings")) || !slices.Equal(dev, c.Defaults.Tools) {
		t.Fatal("coding grants differ", dev, c.Defaults.Tools)
	}
	root := c.Defaults.Workdir
	c.Name = "我的设置"
	for _, tc := range []struct {
		mode           string
		original, want []string
	}{
		{"", nil, dev},
		{"", []string{"view_image", "web_search", "agents", "toolbox", "settings", "software_api", "human"}, dev},
		{"", []string{"read_file"}, []string{"read_file"}},
		{"none", nil, nil},
		{"custom", nil, nil},
	} {
		c.ToolsMode = tc.mode
		c.ProgramToolsVersion = 1
		c.Defaults.Tools = slices.Clone(tc.original)
		if err := m.writeContact(c); err != nil {
			t.Fatal(err)
		}
		if err := m.ensureProgramContacts(); err != nil {
			t.Fatal(err)
		}
		got, e := m.readContact(c.ID)
		if e != nil || got.Name != c.Name || got.Defaults.Workdir != root || got.ToolsMode != tc.mode || got.ProgramToolsVersion != 4 || !slices.Equal(got.Defaults.Tools, tc.want) {
			t.Fatalf("changed user choice on migration %q, got %v want %v: %v", tc.mode, got.Defaults.Tools, tc.want, e)
		}
	}
	c.ProgramToolsVersion = 4
	c.ToolsMode = ""
	c.Defaults.Tools = nil
	if err := m.writeContact(c); err != nil {
		t.Fatal(err)
	}
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	got, err := m.readContact(c.ID)
	if err != nil || len(got.Defaults.Tools) != 0 {
		t.Fatal("re-enabled previously removed development tools", err)
	}
}
