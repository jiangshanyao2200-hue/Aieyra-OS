// AI-CHAIN: workspace.canvas -> core.rpc | Same scope and answer positions for every retrieval method. | partners | partners.navigation
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"github.com/aieyra/aieyra-os/CORE/projectcog"
	"math/rand/v2"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func retrievalCorpus() (map[string]string, []string) {
	docs := map[string]string{}
	var gold []string
	rng := rand.New(rand.NewPCG(373, 179))
	perm := rng.Perm(len(retrievalCases) + 4*len(trialNoise))
	for i, r := range retrievalCases {
		name := fmt.Sprintf("a%03d.%s", perm[i], r.Kind)
		gold = append(gold, name)
		docs[name] = r.Body
	}
	for i := 0; i < 4*len(trialNoise); i++ {
		name := fmt.Sprintf("a%03d.md", perm[i+len(retrievalCases)])
		docs[name] = fmt.Sprintf("Bulletin %03d. %s %s", i, trialNoise[i%len(trialNoise)], trialNoise[(i+i/len(trialNoise)+7)%len(trialNoise)])
	}
	return docs, gold
}

// Count acquisition calls separately from provider turns. Give both paths
// the same symbol and require a source digest plus the binding value.
func TestProjectResearchFirstEvidence(t *testing.T) {
	fixtures := map[string]string{}
	for i := 0; i < 8; i++ {
		fixtures[fmt.Sprintf("module%02d.ts", i)] = fmt.Sprintf("export const setup%d = 'target-%d'", i, i)
	}
	s := researchFixture(t, fixtures)
	s.readContent = true
	ctx := context.Background()
	old, newCalls := 0, 0
	for i := 0; i < 8; i++ {
		query := fmt.Sprintf("setup%d", i)
		evidence := fmt.Sprintf("target-%d", i)
		r, err := s.act(ctx, navigationRequest{Action: "find", Query: query}, "executor")
		old++
		if err != nil {
			t.Fatal(err)
		}
		sources := r.(map[string]any)["files"].(map[string]surveyFile)
		if len(sources) != 1 {
			t.Fatal(len(sources))
		}
		if !strings.Contains(string(rawJSON(r)), evidence) {
			for name, src := range sources {
				v, e := s.expand(ctx, navigationRequest{ResearchOptions: ResearchOptions{Items: []researchItem{{Path: name, SHA: src.SHA, Line: 1}}}})
				old++
				if e != nil || !strings.Contains(string(rawJSON(v)), evidence) {
					t.Fatal(v, e)
				}
			}
		}
		page, e := s.probe(ctx, navigationRequest{Action: "probe", ResearchOptions: ResearchOptions{Terms: []string{query}, Snippets: true}})
		newCalls++
		if e != nil {
			t.Fatal(e)
		}
		found := page.(researchPage).Matches
		if len(found) != 1 || !strings.Contains(found[0].Snippet, evidence) || found[0].SHA != sources[found[0].Path].SHA {
			t.Fatal(found)
		}
	}
	if newCalls*2 > old {
		t.Fatal("first-evidence acquisition target missed", old, newCalls)
	}
	t.Logf("eight known-symbol cases: old acquisition calls=%d, probe=%d", old, newCalls)
}

func TestProjectResearchConfigCandidates(t *testing.T) {
	s := researchFixture(t, map[string]string{
		"active.json": `{"03":{"sale":"paper.md","duplicate":"blue.md"},"missing":"hidden-name.md","url":"https://example.com/skip.md","keys":{"boot.ts":1}}`,
		"boot.ts":     "import './active.json'", "blue.md": "old", "paper.md": "plain"})
	if len(s.graph().config) > 0 || len(s.graph().down["active.json"]) > 0 || strings.Contains(string(rawJSON(s)), "hidden-name.md") {
		t.Fatal("content exposed in structure")
	}
	s.readContent = true
	ctx := context.Background()
	v, e := s.probe(ctx, navigationRequest{ResearchOptions: ResearchOptions{Paths: []string{"active.json"}, Graph: true}})
	if e != nil {
		t.Fatal(e)
	}
	rows := v.(researchPage).Matches
	if len(rows) != 1 || !slices.Equal(rows[0].Config, []string{"blue.md", "paper.md"}) || !slices.Equal(rows[0].Config, rows[0].Down) {
		t.Fatal(rows)
	}
	before := s.basis(s.graph(), "blue.md")
	if err := os.WriteFile(filepath.Join(s.Root, "active.json"), []byte(`{"03":{"duplicate":"paper.md"}}`), 0600); err != nil {
		t.Fatal(err)
	}
	for {
		if err := s.advance(ctx, 96); err != nil {
			t.Fatal(err)
		}
		if len(s.Pending) == 0 {
			break
		}
	}
	if before == s.basis(s.graph(), "blue.md") || len(s.graph().up["blue.md"]) > 0 {
		t.Fatal("obsolete configuration link")
	}
}

func TestProjectResearchConfigTrace(t *testing.T) {
	s := researchFixture(t, map[string]string{
		"routes.json": `{"main":"view.ts","experimental":"other.ts"}`,
		"view.ts":     "import './lang/items.json'", "other.ts": "import './lang/other.json'",
		"lang/items.json": `{"notice":"hello"}`, "lang/other.json": `{"notice":"hello"}`})
	q := navigationRequest{ResearchOptions: ResearchOptions{Paths: []string{"lang/items.json"}, Graph: true}}
	for _, allowed := range []bool{false, true} {
		s.readContent = allowed
		result, e := s.probe(context.Background(), q)
		if e != nil {
			t.Fatal(e)
		}
		rows := result.(researchPage).Matches
		if len(rows) != 1 {
			t.Fatal(rows)
		}
		m := rows[0]
		if allowed && !slices.Equal(m.Traces, [][3]string{{"routes.json", "view.ts", "lang/items.json"}}) || !allowed && len(m.Traces) > 0 {
			t.Fatal(m)
		}
	}
}

func TestProjectResearchNegativeScope(t *testing.T) {
	s := researchFixture(t, map[string]string{"entry.ts": "const main=1", "unrelated.md": "docs"})
	s.readContent = true
	ctx := context.Background()
	dir := t.TempDir()
	a := navigationRequest{Action: "probe", ResearchOptions: ResearchOptions{Terms: []string{"retired"}, Kinds: []string{"code"}, Snippets: true}}
	v, e := s.probe(ctx, a)
	if e != nil {
		t.Fatal(e)
	}
	p := v.(researchPage)
	zero := 0
	a.Empty = &emptySearch{Terms: a.Terms, Kinds: a.Kinds, Witness: p.Coverage.Witness}
	a.RequestID = "absent-1"
	a.Expected = &zero
	a.Operation = "record"
	a.Conclusion = "no retired symbol in supported code"
	check := func(want string) {
		t.Helper()
		v, e := s.researchLedger(ctx, dir, a, "workspace")
		if e != nil || !strings.Contains(string(rawJSON(v)), want) {
			t.Fatal(v, e, want)
		}
	}
	check("model_inference")
	check("replayed")
	a.Operation = "recheck"
	check("no_match_in_indexed_scope")
	put := func(f, v string) {
		if e := os.WriteFile(filepath.Join(s.Root, f), []byte(v), 0600); e != nil {
			t.Fatal(e)
		}
	}
	put("unrelated.md", "retired")
	check("no_match_in_indexed_scope")
	put("new.ts", "const another=1")
	check("search_scope_changed")
	put("new.ts", "const retired=1")
	check("new_match")
	a.Operation = "record"
	a.RequestID = "absent-2"
	one := 1
	a.Expected = &one
	check("new_match")
}
func TestProjectResearchRankPassagesOffline(t *testing.T) {
	docs := map[string]string{}
	for i := 0; i < 136; i++ {
		docs[fmt.Sprintf("policy-%03d.md", i)] = strings.Repeat("This default policy applies to the entire department.\n", 6)
	}
	const target = "policy-127.md"
	docs[target] += "Copy requests require an annotated duplicate receipt.\n"
	s := researchFixture(t, docs)
	s.readContent = true
	query := navigationRequest{ResearchOptions: ResearchOptions{Ranked: true, Terms: []string{"policy", "duplicate receipt"}, Snippets: true, Budget: 2048}}
	v, e := s.probe(context.Background(), query)
	if e != nil {
		t.Fatal(e)
	}
	r := v.(researchPage)
	if len(r.Matches) == 0 || r.Matches[0].Path != target || r.Matches[0].Line != 7 || r.Coverage.Order != "bm25" || len(rawJSON(r)) > 2048 || r.Coverage.Cursor == "" {
		t.Fatal(r.Coverage)
	}
	s.readContent = false
	query.Cursor = r.Coverage.Cursor
	if _, err := s.probe(context.Background(), query); err == nil {
		t.Fatal("stale ranked cursor")
	}
	query.Cursor = ""
	v, e = s.probe(context.Background(), query)
	if e != nil || strings.Contains(string(rawJSON(v)), "annotated") {
		t.Fatal("content after revocation", e)
	}
}

func TestProjectResearchRankedPages(t *testing.T) {
	inputs := map[string]string{}
	for i := 0; i < 23; i++ {
		inputs[fmt.Sprintf("doc%02d.md", i)] = fmt.Sprintf("approve order %d", i)
	}
	s := researchFixture(t, inputs)
	s.readContent = true
	a := navigationRequest{Action: "probe", ResearchOptions: ResearchOptions{Ranked: true, Terms: []string{"approve order"}, Budget: 2048}}
	seen := map[string]bool{}
	for {
		v, e := s.probe(context.Background(), a)
		if e != nil {
			t.Fatal(e)
		}
		p := v.(researchPage)
		if p.Coverage.Order != "bm25" || len(rawJSON(p)) > 2048 {
			t.Fatal(p.Coverage)
		}
		for _, m := range p.Matches {
			if m.Snippet != "" || seen[m.Path] {
				t.Fatal(m)
			}
			seen[m.Path] = true
		}
		if p.Coverage.Cursor == "" {
			break
		}
		a.Cursor = p.Coverage.Cursor
	}
	if len(seen) != len(inputs) {
		t.Fatal(len(seen))
	}
}
func TestProjectResearchBilingual(t *testing.T) {
	dir := os.Getenv("AIEYRA_WS_EVIDENCE")
	if dir == "" {
		t.Skip("requires original provider receipt")
	}
	b, e := os.ReadFile(filepath.Join(dir, "provider", "expand-15.json"))
	if os.IsNotExist(e) {
		t.Skip("no receipt")
	}
	var r struct{ Text string }
	var words [][]string
	if e != nil || json.Unmarshal(b, &r) != nil || json.Unmarshal([]byte(r.Text), &words) != nil || len(words) != len(trialQuestions) {
		t.Fatal("expansion unavailable")
	}
	docs, gold := retrievalCorpus()
	s := researchFixture(t, docs)
	s.readContent = true
	ctx := context.Background()
	type result struct {
		Case     int
		Document bool
		Ranks    map[string]int
	}
	var results []result
	for i, q := range trialQuestions {
		rec := result{i + 1, retrievalCases[i].Kind == "md", map[string]int{}}
		rank := func(method string, paths []string) { rec.Ranks[method] = slices.Index(paths, gold[i]) + 1 }
		scan := func(method string, terms []string) {
			a := navigationRequest{Action: "probe", ResearchOptions: ResearchOptions{Terms: terms, Snippets: true, Ranked: method == "tool_ranked"}}
			names := []string{}
			for {
				v, err := s.probe(ctx, a)
				if err != nil {
					t.Fatal(err)
				}
				page := v.(researchPage)
				for _, m := range page.Matches {
					names = append(names, m.Path)
				}
				if page.Coverage.Cursor == "" {
					break
				}
				a.Cursor = page.Coverage.Cursor
			}
			rank(method, names)
		}
		scan("literal", []string{q})
		scan("phrases", words[i])
		terms := projectcog.Variants(words[i])
		scan("expanded", terms)
		scan("tool_ranked", words[i])
		for name, fn := range map[string]func(context.Context, map[string]string, []string) ([]projectcog.Ranked, error){"bm25": projectcog.BM25, "tfidf": projectcog.Cosine} {
			list, err := fn(ctx, docs, terms)
			if err != nil {
				t.Fatal(err)
			}
			names := []string{}
			for _, m := range list {
				names = append(names, m.Path)
			}
			rank(name, names)
		}
		results = append(results, rec)
	}
	if e := os.WriteFile(filepath.Join(dir, "bilingual.json"), rawJSON(results), 0600); e != nil {
		t.Fatal(e)
	}
	for _, method := range []string{"literal", "phrases", "expanded", "tool_ranked", "bm25", "tfidf"} {
		total, doc, found := 0, 0, 0
		var missing []string
		for _, r := range results {
			if n := r.Ranks[method]; n > 0 {
				found++
				if n <= 5 {
					total++
					if r.Document {
						doc++
					}
					continue
				}
			}
			missing = append(missing, fmt.Sprint(r.Case))
		}
		t.Logf("%s total=%d/15 top5=%d/15 document5=%d/5 missing=%s", method, found, total, doc, strings.Join(missing, ","))
	}
}

// Same frozen questions and terms, but put each paragraph amid recurring
// business notices. Score the actual source excerpt, not just its document.
func TestProjectResearchLongDocuments(t *testing.T) {
	dir := os.Getenv("AIEYRA_WS_EVIDENCE")
	if dir == "" {
		t.Skip("requires original provider receipt")
	}
	b, e := os.ReadFile(filepath.Join(dir, "provider", "expand-15.json"))
	if os.IsNotExist(e) {
		t.Skip("no receipt")
	}
	var r struct{ Text string }
	var words [][]string
	if e != nil || json.Unmarshal(b, &r) != nil || json.Unmarshal([]byte(r.Text), &words) != nil || len(words) != len(trialQuestions) {
		t.Fatal("expansion unavailable")
	}
	docs, gold := retrievalCorpus()
	total := 0
	for name, body := range docs {
		if !strings.HasSuffix(name, ".md") {
			delete(docs, name)
			continue
		}
		var n int
		if _, err := fmt.Sscanf(name, "a%d.md", &n); err != nil {
			t.Fatal(err)
		}
		var buf strings.Builder
		fmt.Fprintf(&buf, "# Branch circular %03d\n", n)
		for j := 0; j < 120; j++ {
			fmt.Fprintf(&buf, "Week %02d. %s %s\n", 1+j/3, trialNoise[(j+n)%len(trialNoise)], trialNoise[(j*7+n)%len(trialNoise)])
			if j == 24+(n*23)%92 {
				fmt.Fprintln(&buf, body)
			}
		}
		docs[name] = buf.String()
		total += buf.Len()
	}
	if len(docs) != 125 {
		t.Fatal(len(docs))
	}
	s := researchFixture(t, docs)
	s.readContent = true
	for _, ranked := range []bool{false, true} {
		score := 0
		for i, c := range retrievalCases {
			if c.Kind != "md" {
				continue
			}
			terms := words[i]
			if !ranked {
				terms = projectcog.Variants(terms)
			}
			v, e := s.probe(context.Background(), navigationRequest{ResearchOptions: ResearchOptions{Terms: terms, Snippets: true, Ranked: ranked}})
			if e != nil {
				t.Fatal(e)
			}
			p := v.(researchPage)
			hit := 0
			for j, m := range p.Matches[:min(5, len(p.Matches))] {
				if m.Path == gold[i] && strings.Contains(m.Snippet, c.Body) {
					hit = j + 1
					score++
				}
			}
			t.Logf("long: ranked=%v q=%d result=%d order=%s scanned=%d", ranked, i+1, hit, p.Coverage.Order, p.Coverage.Scanned)
		}
		t.Logf("long: ranked=%v documents=%d bytes=%d correct passage in top5=%d/5", ranked, len(docs), total, score)
	}
}

func TestProjectResearchLocalRanks(t *testing.T) {
	docs := map[string]string{"real": "handleReprintReceipt", "decoy": "archive shipment"}
	ctx := context.Background()
	for _, fn := range []func(context.Context, map[string]string, []string) ([]projectcog.Ranked, error){projectcog.BM25, projectcog.Cosine} {
		list, e := fn(ctx, docs, []string{"reprint receipt"})
		if e != nil || len(list) != 1 || list[0].Path != "real" {
			t.Fatal(list, e)
		}
	}
}
