package CORE

import (
	"context"
	"os"
	"slices"
	"strings"
	"testing"
)

func TestProgramRoleSurvivesEditing(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	m, dir := matrixTestManager(t, nil)
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	id := programContactID("executor")
	c, err := cm.readContact(id)
	if err != nil || c.Name != "Aria" {
		t.Fatal(c.Name, err)
	}
	canvas, err := cm.readContact(programContactID("workspace"))
	if err != nil || canvas.Name != "Mira" || canvas.ID == id {
		t.Fatal(canvas.Name, err)
	}
	detail := func() map[string]any {
		v, e := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "contact", "id": id}))
		if e != nil {
			t.Fatal(e)
		}
		return v.(map[string]any)
	}
	before := detail()
	if !strings.Contains(before["prompt"].(string), "Aria") || !slices.Contains(before["role_tools"].([]string), "apply_patch") {
		t.Fatal("missing role defaults")
	}
	const custom = "仅在本项目做测试，保留已有工作。"
	patch := map[string]any{"action": "contact_update", "id": id, "name": "我的执行者", "description": "回归测试", "prompt_text": custom, "prompt_hash": before["prompt_hash"], "tools": []string{"read_file"}}
	if _, e := h.conversationCall(context.Background(), rawJSON(patch)); e != nil {
		t.Fatal(e)
	}
	if err := cm.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	if _, e := h.conversationCall(context.Background(), rawJSON(patch)); e == nil {
		t.Fatal("stale prompt edit succeeded")
	}
	after := detail()
	if after["name"] != "我的执行者" || after["prompt"] != custom || !slices.Equal(after["tools"].([]string), []string{"read_file"}) {
		t.Fatal("custom role was reset")
	}
	if _, e := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "program_open", "program": "executor"})); e != nil {
		t.Fatal(e)
	}
	if _, e := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "contact_update", "id": programContactID("browser"), "tools": []string{"terminal"}})); e == nil {
		t.Fatal("Navi acquired terminal")
	}
}

func TestProgramRoleStockPromptOverlay(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	m, _ := matrixTestManager(t, nil)
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	id := programContactID("executor")
	path, err := childPromptFile(m.config, id)
	if err != nil {
		t.Fatal(err)
	}
	old := `你是 Aieyra OS 的执行者。接收用户在本会话提出的编程请求，也接收 Eyra 派来的编程任务。
优先用项目现有代码与实际运行结果核对问题。沿项目入口实施改动，运行与改动相符的验证，报告结果、产物和待确认的事项。
画布引用来自本会话的执行记录。用引用里的对象名或路径定位产物，以实际文件、工具返回和执行回执为准。`
	if err := os.WriteFile(path, []byte(old), 0600); err != nil {
		t.Fatal(err)
	}
	if text, e := loadConversationPrompt(m.config, id, ""); e != nil || !strings.Contains(text, "Aria") {
		t.Fatal("stock role did not upgrade", e)
	}
	if b, e := os.ReadFile(path); e != nil || string(b) != old {
		t.Fatal("history overwritten")
	}
	if currentProgramPrompt(id, old+"我改过") != old+"我改过" {
		t.Fatal("edited prompt overridden")
	}
}

func TestLinkProgramDesks(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	m, _ := matrixTestManager(t, nil)
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	for _, p := range []struct{ program, old, next string }{{"link", "Link", "Lino"}, {"workspace", "画布助手", "Mira"}} {
		id := programContactID(p.program)
		c, err := m.readContact(id)
		if err != nil {
			t.Fatal(err)
		}
		c.Name, c.ProgramRoleVersion = p.old, 1
		if err = m.writeContact(c); err != nil {
			t.Fatal(err)
		}
		if err = m.ensureProgramContacts(); err != nil {
			t.Fatal(err)
		}
		c, err = m.readContact(id)
		if err != nil || c.Name != p.next {
			t.Fatal(p.program, c.Name, err)
		}
		if p.program == "workspace" {
			c.Name = "自选名称"
			if err = m.writeContact(c); err != nil {
				t.Fatal(err)
			}
		}
	}
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	want := map[string]string{"iris": "Iris", "workstation": "Vera", "workspace": "自选名称", "operations": "Orin", "center_lab": "Vex", "link": "Lino", "center": "Nova", "browser": "Navi", "executor": "Aria", "settings": "Sera"}
	for _, desk := range linkProgramDesks(m, func(s string) string { return s }) {
		if !desk.Bound || desk.Session || want[desk.Program] != desk.Name || desk.Duty == "" {
			t.Fatalf("unexpected default desk %+v", desk)
		}
		delete(want, desk.Program)
	}
	if len(want) != 0 {
		t.Fatal("missing desks", want)
	}
}
