// AI-CHAIN: workspace.canvas -> core.rpc | Scoped local evidence used by both project partners. | partners | partners.navigation
package CORE

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestProjectProbeCallerSwitch(t *testing.T) {
	root := t.TempDir()
	put := func(name, body string) {
		if err := os.WriteFile(filepath.Join(root, name), []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
	}
	put("package.json", `{"main":"registry.ts"}`)
	put("registry.ts", "import './old_template.ts'")
	put("old_template.ts", "export const old = 1")
	put("new_template.ts", "export const newT = 1")
	put("separate.ts", "export const independent = 2")
	s := surveyIndex{Root: root, Project: "proj-a", Token: strings.Repeat("a", 32)}
	ctx := context.Background()
	scan := func() {
		for {
			if err := s.advance(ctx, 96); err != nil {
				t.Fatal(err)
			}
			if len(s.Pending) == 0 {
				return
			}
		}
	}
	scan()
	for _, name := range []string{"old_template.ts", "separate.ts"} {
		if _, e := s.act(ctx, navigationRequest{Action: "note", Path: name, SHA: s.Files[name].SHA, Conclusion: "used here"}, "workspace"); e != nil {
			t.Fatal(e)
		}
	}
	put("registry.ts", "import './new_template.ts'")
	scan()
	notes := s.review("")["evidence"].([]surveyEvidence)
	if len(notes) != 1 || notes[0].Path != "separate.ts" {
		t.Fatalf("entry switched but got %d active notes (want only separate.ts)", len(notes))
	}
	if len(s.Evidence) != 2 {
		t.Fatal("history lost")
	}
}
