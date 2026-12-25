// AI-CHAIN: link.canvas -> core.rpc | Stock prompt and native portable grants | link | link.entry
package CORE

import (
	"context"
	"slices"
	"strings"
	"testing"
)

func TestLinoPortableOffice(t *testing.T) {
	stage := ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true}
	useTestStage(t, stage)
	m, dir := matrixTestManager(t, nil)
	h, _ := openCoreLinkHome(t, m.config, dir)
	m.linkHome = h
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	id := programContactID("link")
	c, err := m.readContact(id)
	if err != nil {
		t.Fatal(err)
	}
	prompt, err := loadConversationPrompt(m.config, id, "")
	if err != nil || !strings.Contains(prompt, "Lino") || !strings.Contains(prompt, "pulse") {
		t.Fatal(prompt, err)
	}
	if currentProgramPrompt(id, "自定义文字") != "自定义文字" {
		t.Fatal("overrode custom prompt")
	}
	for _, name := range []string{"Link", "Lino"} {
		old := "你是 " + name + "，负责协作工位、工单与服务器地址簿。以纯聊天模式回应；不具备工具，不声称已经查看、修改或执行操作。"
		if !strings.Contains(currentProgramPrompt(id, old), "link_query") || currentProgramPrompt(id, old+"保留自订") != old+"保留自订" {
			t.Fatal("prompt migration", name)
		}
	}
	if !linoOfficeEnabled(stage) || linoOfficeEnabled(ReleaseStage{ShellOnly: true, PortableToolbox: true, ChatOnly: true}) {
		t.Fatal("stage")
	}
	row := map[string]any{}
	projectPortableContact(row, c, nil)
	if !slices.Equal(row["tool_grants"].([]string), append([]string{"toolbox", "link"}, linoDirect...)) {
		t.Fatal(row)
	}
	record := AgentRecord{ID: "lino", Spec: AgentSpec{ProfileID: id, Kind: "conversation", RequestID: "program/link"}}
	ctx := m.portableContext(context.Background(), record)
	p := portable(ctx)
	if p == nil {
		t.Fatal("no portable context")
	}
	defer p.finish()
	defs, hint := p.definitions(ctx, nil)
	if len(defs) != 1 || defs[0].Name != "toolbox" || len(p.granted) != 2 || !strings.Contains(p.granted["link"].Description, "retire") || strings.Contains(hint, "inbox") {
		t.Fatal(defs, hint, p.granted)
	}
	p.record.Spec.RequestID = "personal"
	if len(p.extras(ctx)) != 0 {
		t.Fatal("personal session inherited authority")
	}
	copy := c
	copy.CreatedBy = "user"
	projectPortableContact(row, copy, []string{"read_file"})
	if len(row["tool_grants"].([]string)) != 0 {
		t.Fatal("same name visitor", row)
	}
	c.ToolsMode = "custom"
	c.Defaults.Tools = []string{"link", "link_query"}
	projectPortableContact(row, c, nil)
	if !slices.Equal(row["tool_grants"].([]string), []string{"toolbox", "link", "link_query"}) {
		t.Fatal("custom grant", row)
	}
	c.Defaults.Tools = nil
	projectPortableContact(row, c, nil)
	if len(row["tool_grants"].([]string)) != 0 {
		t.Fatal("empty custom grant", row)
	}
	c.ToolsMode = "none"
	projectPortableContact(row, c, nil)
	if len(row["tool_grants"].([]string)) != 0 {
		t.Fatal(row)
	}
}
