package CORE

import (
	"os"
	"path/filepath"
	"testing"
)

func TestEyraPromptSectionsOneGeneration(t *testing.T) {
	d := t.TempDir()
	write := func(name, body string) {
		if err := os.WriteFile(filepath.Join(d, name), []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
	}
	write("协约.txt", "ARCHIVE")
	write("Work.txt", "RETIRED")
	name := "Eyra.sections.json"
	generation := func(person, work, boundary string) {
		write(name, string(rawJSON(map[string]any{"schema": 1, "sections": map[string]any{"boundary": map[string]string{"text": boundary}, "self": map[string]string{"text": person}, "work": map[string]string{"text": work}}})))
	}
	generation("A", "B", "C")
	s := Settings{SystemPrompt: "OLD"}
	read := func() string {
		st, e := LoadPrompts(d)
		if e != nil {
			t.Fatal(e)
		}
		s.UsePrompt(st)
		return s.EffectiveSystemPrompt()
	}
	if got := read(); got != "A\n\nB\n\nC" {
		t.Fatal(got)
	}
	generation("", "", "")
	if s.EffectiveSystemPrompt() != "A\n\nB\n\nC" || read() != "" {
		t.Fatal("snapshot or explicit blank lost")
	}
	write(name, `{"schema":1,"sections":{}}`)
	if _, e := LoadPrompts(d); e == nil {
		t.Fatal("invalid state silently fell back")
	}
}
