// AI-CHAIN: workspace.canvas -> core.rpc | Scoped local evidence used by both project partners. | partners | partners.navigation
package CORE

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func researchFixture(t *testing.T, files map[string]string) surveyIndex {
	t.Helper()
	s := surveyIndex{Root: t.TempDir(), Project: "proj-test", Token: strings.Repeat("e", 32)}
	for name, data := range files {
		p := filepath.Join(s.Root, name)
		if os.MkdirAll(filepath.Dir(p), 0700) != nil || os.WriteFile(p, []byte(data), 0600) != nil {
			t.Fatal(name)
		}
	}
	for {
		if err := s.advance(context.Background(), 96); err != nil {
			t.Fatal(err)
		}
		if len(s.Pending) == 0 {
			return s
		}
	}
}
func TestProjectResearchProbePages(t *testing.T) {
	files := map[string]string{
		"old.ts":          "export const reissue = 'sale'",
		"index.ts":        "import './old.ts'",
		"department.json": "{\"receiptTemplate\":\"legacy-v1\"}",
		"memo.md":         "# 打印政策\n小票按门店模板",
		"offers.csv":      "型号,单价（万元）\n\"A,B\",12\n",
		"password.txt":    "小票 secret",
	}
	for i := 0; i < 21; i++ {
		files[fmt.Sprintf("part%d.txt", i)] = "打印" + strings.Repeat("x", 300)
	}
	s := researchFixture(t, files)
	ctx := context.Background()
	a := navigationRequest{Action: "probe", ResearchOptions: ResearchOptions{Terms: []string{"小票", "打印", "receipt", "reissue", "万元"}, Snippets: true, Graph: true, Budget: 2048}}
	res, err := s.act(ctx, a, "workspace")
	if err != nil {
		t.Fatal(err)
	}
	raw := string(rawJSON(res))
	if strings.Contains(raw, "legacy-v1") || strings.Contains(raw, "打印") || !strings.Contains(raw, "structure") || !strings.Contains(raw, "old.ts") {
		t.Fatal("unexpected structure projection", raw)
	}
	if _, e := s.expand(ctx, a); e == nil {
		t.Fatal("structure allowed reading")
	}
	s.readContent = true
	seen := map[string]researchMatch{}
	pageCount := 0
	for {
		result, e := s.act(ctx, a, "executor")
		if e != nil {
			t.Fatal(e)
		}
		page := result.(researchPage)
		if len(rawJSON(page)) > 2048 || len(page.Matches) == 0 {
			t.Fatal("bad page")
		}
		for _, m := range page.Matches {
			if seen[m.Path].Path != "" || m.Reference == "" || m.SHA == "" {
				t.Fatalf("invalid or duplicate locator: %s", m.Path)
			}
			seen[m.Path] = m
		}
		pageCount++
		if page.Coverage.Cursor == "" {
			break
		}
		if pageCount > 30 {
			t.Fatal("pager stuck")
		}
		a.Cursor = page.Coverage.Cursor
		other := a
		other.Terms = []string{"another"}
		if _, err := s.probe(ctx, other); err == nil {
			t.Fatal("reused query cursor")
		}
	}
	if len(seen) != 25 || pageCount <= 1 || seen["memo.md"].Line != 1 || seen["offers.csv"].Cell != "B1" || len(seen["old.ts"].Up) != 1 || seen["old.ts"].Up[0] != "index.ts" || !strings.Contains(seen["department.json"].Snippet, "legacy-v1") {
		t.Fatal(len(seen), seen["memo.md"], seen["offers.csv"], seen["old.ts"])
	}
	if strings.Contains(string(rawJSON(s)), "legacy-v1") || strings.Contains(string(rawJSON(s)), "打印政策") {
		t.Error("stored original text in structural index")
	}
	m := seen["memo.md"]
	a.Items = []researchItem{{Path: m.Path, SHA: m.SHA, Reference: m.Reference, Line: 2}, {Path: "offers.csv", SHA: seen["offers.csv"].SHA, Cell: "A2"}}
	r, err := s.expand(ctx, a)
	if err != nil || !strings.Contains(string(rawJSON(r)), "小票按门店模板") || !strings.Contains(string(rawJSON(r)), "A,B") {
		t.Fatalf("%s %v", rawJSON(r), err)
	}
	if err = os.WriteFile(filepath.Join(s.Root, m.Path), []byte("replacement"), 0600); err != nil {
		t.Fatal(err)
	}
	r, err = s.expand(ctx, a)
	if err != nil || !strings.Contains(string(rawJSON(r)), "stale") || strings.Contains(string(rawJSON(r)), "replacement") {
		t.Fatal(r, err)
	}
	a.Cursor = ""
	a.Terms = []string{"no-evidence"}
	got, err := s.probe(ctx, a)
	if err != nil || got.(researchPage).Coverage.Changed != 1 || len(got.(researchPage).Matches) != 0 {
		t.Fatal(got, err)
	}
	c, stop := context.WithCancel(ctx)
	stop()
	if _, err = s.probe(c, a); err == nil {
		t.Fatal("cancel ignored")
	}
}

func TestProjectResearchSheet(t *testing.T) {
	var buf bytes.Buffer
	z := zip.NewWriter(&buf)
	for path, body := range map[string]string{
		"xl/workbook.xml":            `<workbook xmlns:r="ref"><sheets><sheet name="报价" r:id="r1"/></sheets></workbook>`,
		"xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="r1" Target="worksheets/sheet4.xml"/></Relationships>`,
		"xl/sharedStrings.xml":       `<sst><si><r><t>金额</t></r><r><t>（元）</t></r></si></sst>`,
		"xl/worksheets/sheet4.xml":   `<worksheet><sheetData><row><c r="A1" t="inlineStr"><is><t>货号</t></is></c><c r="B1" t="s"><v>0</v></c></row><row><c r="B14"><f>SUM(B2:B13)</f><v>9</v></c></row></sheetData></worksheet>`,
	} {
		w, err := z.Create(path)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = io.WriteString(w, body); err != nil {
			t.Fatal(err)
		}
	}
	if err := z.Close(); err != nil {
		t.Fatal(err)
	}
	s := researchFixture(t, map[string]string{"book.xlsx": buf.String(), "broken.xlsx": "bad zip"})
	s.readContent = true
	a := navigationRequest{Action: "probe", ResearchOptions: ResearchOptions{Terms: []string{"sum"}, Snippets: true}}
	out, e := s.probe(context.Background(), a)
	if e != nil {
		t.Fatal(e)
	}
	page := out.(researchPage)
	if len(page.Matches) != 1 || page.Coverage.Unread != 1 {
		t.Fatal(page)
	}
	m := page.Matches[0]
	if m.Cell != "B14" || m.Sheet != "报价" || m.Snippet != "=SUM(B2:B13)" || strings.Join(m.Header, "|") != "货号|金额（元）" {
		t.Fatal(m)
	}
	a.Items = []researchItem{{Path: m.Path, SHA: m.SHA, Sheet: m.Sheet, Cell: "B1"}}
	expanded, e := s.expand(context.Background(), a)
	if e != nil || !strings.Contains(string(rawJSON(expanded)), "金额（元）") {
		t.Fatal(expanded, e)
	}
}

func TestProjectResearchLedger(t *testing.T) {
	s := researchFixture(t, map[string]string{"caller.ts": "import './item.ts'", "item.ts": "export const run=1", "unrelated.ts": "other"})
	zero := 0
	a := navigationRequest{Action: "ledger", Conclusion: "候选入口", ResearchOptions: ResearchOptions{Operation: "record", RequestID: "probe-11", Expected: &zero, Items: []researchItem{{Path: "item.ts", SHA: s.Files["item.ts"].SHA}}}}
	dir := t.TempDir()
	call := func(want string) {
		t.Helper()
		out, err := s.researchLedger(context.Background(), dir, a, "workspace")
		if err != nil || !strings.Contains(string(rawJSON(out)), want) {
			t.Fatalf("expected %q, got %s %v", want, rawJSON(out), err)
		}
	}
	a.Authority = "user_quote"
	if _, err := s.researchLedger(context.Background(), dir, a, "workspace"); err == nil {
		t.Error("self promoted")
	}
	a.Authority = ""
	call("model_inference")
	call("replayed")
	a.Conclusion = "changed"
	call("request_conflict")
	a.RequestID = "probe-12"
	call("revision_conflict")
	a.RequestID = "probe-11"
	a.Operation = "read"
	call("not_rechecked")
	a.Operation = "recheck"
	call("indexed_sources_match")
	if err := os.WriteFile(filepath.Join(s.Root, "unrelated.ts"), []byte("unknown"), 0600); err != nil {
		t.Fatal(err)
	}
	call("indexed_sources_match")
	if err := os.WriteFile(filepath.Join(s.Root, "caller.ts"), []byte("import './other.ts'"), 0600); err != nil {
		t.Fatal(err)
	}
	call("changed_dependency")
	s.Token = strings.Repeat("f", 32)
	a.Operation = "read"
	call(`"records":[]`)
}

func TestProjectResearchPairedTools(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	root := t.TempDir()
	put := func(name, src string) {
		t.Helper()
		if e := os.WriteFile(filepath.Join(root, name), []byte(src), 0600); e != nil {
			t.Fatal(e)
		}
	}

	const note = "依据\n小票季度模板 rc-413"
	put("brief.txt", note)
	sha := fmt.Sprintf("%x", sha256.Sum256([]byte(note)))
	type obj = map[string]any
	item := obj{"path": "brief.txt", "expected_sha": sha, "line": 2}
	steps := []struct {
		args obj
		want string
	}{
		{obj{"action": "probe", "terms": []string{"小票"}, "include_snippets": true}, "rc-413"},
		{obj{"action": "ledger", "operation": "record", "request_id": "finding-1", "expected_revision": 0, "conclusion": "核对小票模板", "items": []obj{item}}, "model_inference"},
		{},
		{obj{"action": "ledger", "operation": "recheck", "request_id": "finding-1"}, "indexed_sources_match"},
		{obj{"action": "expand", "items": []obj{item}}, "rc-413"},
		{},
	}
	var n atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		i := int(n.Add(1)) - 1
		var payload struct {
			Input []struct{ Type, Output string }
		}
		if e := json.NewDecoder(r.Body).Decode(&payload); e != nil {
			t.Error(e)
		}
		id := fmt.Sprintf("research%d", i)
		if i > 0 && i <= len(steps) && steps[i-1].want != "" {
			last := ""
			for _, v := range payload.Input {
				if v.Type == "function_call_output" {
					last = v.Output
				}
			}
			if !strings.Contains(last, steps[i-1].want) {
				t.Errorf("step %d: %.490s", i-1, last)
			}
		}
		if i >= len(steps) || steps[i].args == nil {
			fixtureAnswer(w, id, "verified", nil)
			return
		}
		fixtureAnswer(w, id, "", []any{obj{"type": "function_call", "id": "fc_" + id, "call_id": "call_" + id, "name": "project_map", "arguments": string(rawJSON(steps[i].args))}})
	})
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	if e := os.MkdirAll(filepath.Join(folder, "projects", "proj-a"), 0700); e != nil {
		t.Fatal(e)
	}
	if e := os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-a"}]}`), 0600); e != nil {
		t.Fatal(e)
	}
	ctx := context.Background()

	grant := func(action, bind string) obj {
		t.Helper()
		req := navigationRequest{Action: action, Project: "proj-a", Binding: bind}
		if action == "attach" {
			req.Root = root
		}
		out, e := h.projectNavigation(ctx, rawJSON(req))
		if e != nil {
			t.Fatal(e)
		}
		return out.(obj)
	}
	before := grant("attach", "")
	b := before["binding"].(string)
	mapDir := navigationDir(m.config, "proj-a")
	localMap := func() surveyIndex {
		t.Helper()
		g, ok := navigationLoad(mapDir, "proj-a")
		if !ok {
			t.Fatal("missing grant")
		}
		idx, e := navigationIndex(mapDir, g)
		if e != nil {
			t.Fatal(e)
		}
		return idx
	}
	addNote := func(text string) {
		t.Helper()
		idx := localMap()
		if _, e := idx.act(ctx, navigationRequest{Action: "note", Path: "brief.txt", SHA: sha, Conclusion: text}, "workspace"); e != nil {
			t.Fatal(e)
		}
		if e := navigationSave(mapDir, idx); e != nil {
			t.Fatal(e)
		}
	}
	addNote("structure-only")
	after := grant("allow_content", b)
	addNote("private-review")
	if before["read_content"] != false || after["read_content"] != true || after["binding"] == b {
		t.Fatal(before, after)
	}
	if _, err := h.projectNavigation(ctx, rawJSON(navigationRequest{Action: "restrict_content", Project: "proj-a", Binding: b})); err == nil {
		t.Error("stale confirmation succeeded")
	}
	run := func(name string) {
		t.Helper()
		s, e := h.conversationCall(ctx, rawJSON(obj{"action": "program_open", "program": name, "project_id": "proj-a"}))
		if e != nil {
			t.Fatal(e)
		}
		id := s.(obj)["session"].(obj)["id"].(string)
		_, e = programTaskFixture(t, h, name, obj{"action": "send", "id": id, "message": "verify revised entry", "request_id": "case-" + name, "project_id": "proj-a"})
		if e != nil {
			t.Fatal(e)
		}
		cm, _ := h.conversationManager()
		result, e := cm.Wait(ctx, cm.owner, id, 42000)
		if e != nil || activeAgent(result.State) || result.Error != "" {
			t.Fatalf("%s %v %s %v at %d", name, e, result.State, result.Error, n.Load())
		}
	}
	run("workspace")
	run("executor")
	if int(n.Load()) != len(steps) {
		t.Fatalf("calls %d", n.Load())
	}

	restricted := grant("restrict_content", after["binding"].(string))
	if restricted["read_content"] != false || restricted["binding"] == after["binding"] {
		t.Error(restricted)
	}
	idx := localMap()
	review := string(rawJSON(idx.review("")))
	if strings.Contains(review, "private-review") || !strings.Contains(review, "structure-only") {
		t.Fatal("lost structure or disclosed content")
	}
	read, e := idx.researchLedger(ctx, mapDir, navigationRequest{ResearchOptions: ResearchOptions{Operation: "read"}}, "workspace")
	if e != nil || !strings.Contains(string(rawJSON(read)), `"records":[]`) {
		t.Fatal("ledger survived downgrade", e)
	}
	again := grant("allow_content", restricted["binding"].(string))
	if again["binding"] == after["binding"] {
		t.Fatal("revived permission")
	}
	idx = localMap()
	read, e = idx.researchLedger(ctx, mapDir, navigationRequest{ResearchOptions: ResearchOptions{Operation: "read"}}, "workspace")
	if e != nil || !strings.Contains(string(rawJSON(read)), "finding-1") {
		t.Fatal("lost same directory records")
	}
}

func TestProjectResearchBoundaries(t *testing.T) {
	s := researchFixture(t, map[string]string{"long.json": strings.Repeat("表", 400) + "小票明细", "a.tsv": "name\t社保（万元）\n李\t22\n", "unknown.bin": "ignored"})
	ctx := context.Background()
	s.readContent = true
	a := navigationRequest{Action: "probe", ResearchOptions: ResearchOptions{Terms: []string{"小票", "社保"}, Snippets: true}}
	out, err := s.probe(ctx, a)
	if err != nil {
		t.Fatal(err)
	}
	p := out.(researchPage)
	if len(p.Matches) != 2 || !p.Matches[0].Limited || !strings.Contains(p.Matches[0].Snippet, "小票") || p.Matches[1].Cell != "B1" || p.Coverage.Skipped == 0 {
		t.Fatal(p)
	}
	it := researchItem{Path: "long.json", SHA: s.Files["long.json"].SHA, Line: 100}
	if _, reason := s.recordBasis(ctx, []researchItem{it}); reason != "invalid_range" {
		t.Fatal(reason)
	}
	it.Line = 1
	s.readContent = false
	if _, reason := s.recordBasis(ctx, []researchItem{it}); reason != "content_not_granted" {
		t.Fatal(reason)
	}
	a.Terms = []string{"小票"}
	a.Paths = []string{"missing.md"}
	out, err = s.probe(ctx, a)
	if err != nil || out.(researchPage).Coverage.Missing != 1 || len(out.(researchPage).Matches) != 0 {
		t.Fatal(err, out)
	}
}

func TestProjectResearchScale(t *testing.T) {
	if os.Getenv("AIEYRA_TEST_RESEARCH_SCALE") != "1" {
		t.Skip("opt-in 5000-file local measurement")
	}
	files := make(map[string]string, 5000)
	for i := 0; i < 5000; i++ {
		files[fmt.Sprintf("dir%02d/part%04d.ts", i%50, i)] = "export function entry" + fmt.Sprint(i) + "() {return 0}\n" + strings.Repeat("// local module\n", 32)
	}
	files["dir49/part4999.ts"] = "export function reissueReceipt(){return 1}"
	s := researchFixture(t, files)
	if len(s.Files) != 5000 || s.Limited || s.Unread > 0 {
		t.Fatal(len(s.Files), s.Unread)
	}
	s.readContent = true
	var times []time.Duration
	for i := 0; i < 20; i++ {
		a := navigationRequest{Action: "probe", ResearchOptions: ResearchOptions{Terms: []string{"补打", "小票", "reissue", "receipt"}, Snippets: true, Graph: true}}
		started := time.Now()
		found, scanned := 0, 0
		for {
			r, err := s.probe(context.Background(), a)
			if err != nil {
				t.Fatal(err)
			}
			p := r.(researchPage)
			found += len(p.Matches)
			scanned += p.Coverage.Scanned
			if p.Coverage.Cursor == "" {
				break
			}
			a.Cursor = p.Coverage.Cursor
		}
		if found != 1 || scanned != 5000 {
			t.Fatal(found, scanned)
		}
		times = append(times, time.Since(started))
	}
	slices.Sort(times)
	t.Logf("indexed=5000 samples=20 p50=%v p95=%v max=%v", times[9], times[18], times[19])
}

func TestProjectResearchHistory(t *testing.T) {
	ctx := context.Background()
	s := researchFixture(t, map[string]string{"memo.md": "# 用户建议\n只在本机运行", "later.md": "# 会议意见\n允许同步"})
	s.readContent = true
	dir := t.TempDir()
	type obj = map[string]any
	call := func(a navigationRequest) obj {
		t.Helper()
		v, e := s.researchLedger(ctx, dir, a, "workspace")
		if e != nil {
			t.Fatal(e)
		}
		return v.(obj)
	}
	a := navigationRequest{Action: "ledger", ResearchOptions: ResearchOptions{Operation: "read"}}
	if call(a)["revision"] != 0 {
		t.Fatal("unexpected previous findings")
	}
	for rev := 0; rev < 10; rev++ {
		file := "memo.md"
		if rev%2 == 1 {
			file = "later.md"
		}
		a.Operation = "record"
		a.Expected = &rev
		a.RequestID = fmt.Sprintf("memo-%d", rev)
		a.Conclusion = "仍须向用户核对 " + file
		a.Items = []researchItem{{Path: file, SHA: s.Files[file].SHA, Line: 2}}
		if call(a)["revision"] != rev+1 || call(a)["replayed"] != true {
			t.Fatal("replay")
		}
	}
	a = navigationRequest{Action: "ledger", ResearchOptions: ResearchOptions{Operation: "read"}}
	expected := 10
	for {
		part := call(a)
		for _, r := range part["records"].([]investigationRecord) {
			if r.Revision != expected || r.Authority != "model_inference" {
				t.Fatal(r)
			}
			expected--
		}
		if part["truncated"] != true {
			break
		}
		a.Before = part["before_revision"].(int)
	}
	if expected != 0 {
		t.Fatal("missing history")
	}
	s.Project = "proj-another"
	if call(a)["revision"] != 0 {
		t.Fatal("shared claim across projects")
	}
}

func TestProjectResearchEmptyAndLateCandidate(t *testing.T) {
	ctx := context.Background()
	empty := researchFixture(t, nil)
	a := navigationRequest{Action: "probe", ResearchOptions: ResearchOptions{Terms: []string{"补打", "小票", "receipt", "reissue"}, Budget: 2048, Snippets: true, Graph: true}}
	result, e := empty.probe(ctx, a)
	if e != nil || len(result.(researchPage).Matches) != 0 || result.(researchPage).Coverage.Candidates != 0 {
		t.Fatal(result, e)
	}
	files := map[string]string{"app.ts": "import './z/receipt.ts'", "z/receipt.ts": "export function reissueReceipt(){}"}
	for i := 0; i < 13; i++ {
		files[fmt.Sprintf("ignored%d/receipt.ts", i)] = "export function receipt(){}"
	}
	s := researchFixture(t, files)
	s.readContent = true
	pages := 0
	linked := 0
	for {
		page, e := s.probe(ctx, a)
		if e != nil {
			t.Fatal(e)
		}
		p := page.(researchPage)
		pages++
		for _, m := range p.Matches {
			if len(m.Up) > 0 {
				if m.Path != "z/receipt.ts" || m.Up[0] != "app.ts" || pages == 1 {
					t.Fatal(m)
				}
				linked++
			}
		}
		if p.Coverage.Cursor == "" {
			break
		}
		a.Cursor = p.Coverage.Cursor
		other := s
		other.Project = "proj-another"
		if _, e := other.probe(ctx, a); e == nil {
			t.Fatal("cross-project cursor")
		}
	}
	if linked != 1 {
		t.Fatal("missed the only registered candidate")
	}
}
