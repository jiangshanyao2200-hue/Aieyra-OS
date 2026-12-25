package CORE

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestProjectSurveyInvalidatesOnVerificationAndKeepsUnrelatedEvidence(t *testing.T) {
	dir, cache := t.TempDir(), t.TempDir()
	save := func(path, body string) {
		t.Helper()
		path = filepath.Join(dir, path)
		if os.MkdirAll(filepath.Dir(path), 0700) != nil || os.WriteFile(path, []byte(body), 0600) != nil {
			t.Fatal("fixture")
		}
	}
	save("package.json", `{"main":"ui/main.mjs"}`)
	save("ui/main.mjs", `import "./panel"`)
	save("ui/panel.ts", `import "./format"`)
	save("ui/format.ts", `export const count = 1`)
	save("ui/format.test.ts", `import "./format"`)
	save("ui/external.ts", `export const independent = true`)
	g := navigationGrant{Project: "proj-guard", Root: dir, Token: strings.Repeat("2", 32)}
	s, e := navigationIndex(cache, g)
	if e != nil {
		t.Fatal(e)
	}
	ctx := context.Background()
	scan := func() {
		for i := 0; i < 20; i++ {
			if e = s.advance(ctx, 32); e != nil {
				t.Fatal(e)
			}
			if len(s.Pending) == 0 {
				return
			}
		}
		t.Fatal("incomplete")
	}
	scan()
	for _, file := range []string{"ui/main.mjs", "ui/format.ts", "ui/external.ts"} {
		if _, e = s.act(ctx, navigationRequest{Action: "note", Path: file, SHA: s.Files[file].SHA, Conclusion: "first revision"}, "workspace"); e != nil {
			t.Fatal(e)
		}
	}
	original := s.Files["ui/format.ts"].SHA
	// A caller's stale hash cannot invalidate another agent's current map.
	prior := s.Revision
	rejected, err := s.act(ctx, navigationRequest{Action: "impact", Path: "ui/format.ts", SHA: "old"}, "executor")
	if err != nil || rejected.(map[string]any)["stale"] != true || s.Revision != prior || len(s.Invalid) > 0 {
		t.Fatal("wrong hash poisoned navigation")
	}
	run, err := s.act(ctx, navigationRequest{Action: "impact", Path: "ui/format.ts", SHA: original}, "workspace")
	if err != nil {
		t.Fatal(err)
	}
	hint := run.(map[string]any)
	chain := hint["entry_paths"].([][]string)
	if len(chain) != 1 || strings.Join(chain[0], "/") != "package.json/ui/main.mjs/ui/panel.ts/ui/format.ts" {
		t.Fatal(chain)
	}
	tests := hint["test_candidates"].([]surveyLocation)
	if len(tests) != 1 || tests[0].Path != "ui/format.test.ts" || tests[0].SHA == "" {
		t.Fatal(tests)
	}
	rev := s.Revision
	save("ui/format.ts", `export const count = 2`)
	v, e := s.act(ctx, navigationRequest{Action: "verify", Path: "ui/format.ts", SHA: original}, "executor")
	if e != nil || v.(map[string]any)["stale"] != true {
		t.Fatal("must reject stale input", e)
	}
	if s.Revision == rev {
		t.Error("stale observation not recorded")
	}
	if err := navigationSave(cache, s); err != nil {
		t.Fatal(err)
	}
	s, e = navigationIndex(cache, g)
	if e != nil {
		t.Fatal(e)
	}
	r := s.review("")
	if _, kept := r["files"].(map[string]surveyFile)["ui/format.ts"]; kept {
		t.Error("changed source advertised as current")
	}
	notes := r["evidence"].([]surveyEvidence)
	if len(notes) != 1 || notes[0].Path != "ui/external.ts" {
		t.Errorf("expected only unaffected evidence, got %v", notes)
	}
	if len(s.Evidence) != 3 {
		t.Error("lost historical notes")
	}
	scan()
	if now := s.review(""); len(now["evidence"].([]surveyEvidence)) != 1 {
		t.Error("a dependency update revived an obsolete conclusion")
	}
	if s.Files["ui/format.ts"].SHA == original {
		t.Error("rescan must publish new revision")
	}
	// Same text after fresh review is a new observation, not a duplicate of
	// the one whose dependency changed.
	n := navigationRequest{Action: "note", Path: "ui/main.mjs", SHA: s.Files["ui/main.mjs"].SHA, Conclusion: "first revision"}
	for range 2 {
		if _, e = s.act(ctx, n, "workspace"); e != nil {
			t.Fatal(e)
		}
	}
	if len(s.Evidence) != 4 || len(s.review("")["evidence"].([]surveyEvidence)) != 2 {
		t.Fatal("note identity")
	}
}
func TestProjectImpactBoundsAndAmbiguity(t *testing.T) {
	f := map[string]surveyFile{
		"package.json": {SHA: "p", Entry: "entry.mjs"}, "entry.mjs": {SHA: "e", Imports: []string{"util", "node.mjs"}},
		"util.ts": {SHA: "t"}, "util.js": {SHA: "j"}, "node.mjs": {SHA: "n", Imports: []string{"entry.mjs"}},
	}
	s := surveyIndex{Files: f}
	if hits := s.impact("util.ts")["entry_paths"].([][]string); len(hits) != 0 {
		t.Fatal("ambiguous source", hits)
	}
	if a := s.impact("entry.mjs")["unresolved"].([]string); len(a) != 1 || a[0] != "util" {
		t.Fatal("not identified", a)
	}
	if a := s.impact("node.mjs")["entry_paths"].([][]string); len(a) != 1 || len(a[0]) != 3 {
		t.Fatal(a)
	}
	for i := range 160 {
		f[strings.Repeat("u", i+1)+".ts"] = surveyFile{SHA: "x", Imports: []string{"entry.mjs"}}
	}
	v := s.impact("entry.mjs")
	if !v["limited"].(bool) || len(v["direct_users"].([]surveyLocation)) != 8 || v["affected_seen"].(int) > 127 {
		t.Fatal("impact not bounded")
	}
}
