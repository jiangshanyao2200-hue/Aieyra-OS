package contract

import "testing"

func TestStage119AgentDefinitionAndViewRejectControlChars(t *testing.T) {
	badDef := []byte(`{"schema":1,"id":"demo","version":"1.0.0","name":"Demo\nAgent","tool_choices":[],"default_tools":[],"prompts":{"self":"self.txt"}}`)
	if _, err := ParseDefinition(badDef); err == nil {
		t.Fatal("ParseDefinition accepted newline control char in name")
	}

	files := map[string][]byte{
		"agent.json":   []byte(`{"schema":1,"id":"demo","version":"1.0.0","name":"Demo","tool_choices":[],"default_tools":[],"prompts":{"self":"self.txt"},"context_provider":{"id":"ctx","version":"1.0.0","state_schema":1},"runtime":{"model":{"tool_calls":false,"image_input":false,"min_context_tokens":0},"budget":{"max_tokens":1000,"timeout_seconds":30},"policy":{"work_mode":"direct-or-delegate","lifetime":"task"},"prompt_order":["self"],"tool_packages":[],"programs":[],"data_schema":1}}`),
		"self.txt":     []byte("Be helpful."),
		"manual.md":    []byte("Manual text"),
		"desktop.json": []byte(`{"schema":"aieyra.agent-view/1","view":"task","title":"Bad\u001bTitle"}`),
		"cli.json":     []byte(`{"schema":"aieyra.agent-view/1","view":"json","title":"CLI"}`),
	}
	if _, err := DecodePackage(files, "agent.json", "manual.md", "desktop.json", "cli.json"); err == nil {
		t.Fatal("DecodePackage accepted ESC control char in desktop view title")
	}
	files["desktop.json"] = []byte(`{"schema":"aieyra.agent-view/1","view":"task","title":"Clean Title"}`)
	if _, err := DecodePackage(files, "agent.json", "manual.md", "desktop.json", "cli.json"); err != nil {
		t.Fatalf("DecodePackage rejected clean agent package: %v", err)
	}
}
