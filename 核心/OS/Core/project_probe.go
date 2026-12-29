// AI-CHAIN: workspace.canvas -> core.rpc | Scoped local evidence used by both project partners. | partners | partners.navigation
package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"github.com/aieyra/aieyra-os/CORE/projectcog"
	"os"
	"path"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

type ResearchOptions struct {
	Ranked    bool           `json:"ranked,omitempty"`
	Empty     *emptySearch   `json:"empty_search,omitempty"`
	Before    int            `json:"before_revision,omitempty"`
	Terms     []string       `json:"terms,omitempty"`
	Paths     []string       `json:"paths,omitempty"`
	Kinds     []string       `json:"kinds,omitempty"`
	Snippets  bool           `json:"include_snippets,omitempty"`
	Graph     bool           `json:"include_graph,omitempty"`
	Cursor    string         `json:"cursor,omitempty"`
	Budget    int            `json:"budget_bytes,omitempty"`
	Items     []researchItem `json:"items,omitempty"`
	Operation string         `json:"operation,omitempty"`
	RequestID string         `json:"request_id,omitempty"`
	Expected  *int           `json:"expected_revision,omitempty"`
	Authority string         `json:"authority,omitempty"`
}
type researchItem struct {
	Search    *emptySearch `json:"empty_search,omitempty"`
	Page      int          `json:"page,omitempty"`
	Paragraph int          `json:"paragraph,omitempty"`
	Path      string       `json:"path"`
	SHA       string       `json:"expected_sha"`
	Reference string       `json:"reference,omitempty"`
	Line      int          `json:"line,omitempty"`
	End       int          `json:"end_line,omitempty"`
	Sheet     string       `json:"sheet,omitempty"`
	Cell      string       `json:"cell,omitempty"`
}

func projectResearchDefinition() ToolDefinition {
	number := map[string]any{"type": "integer"}
	yes := map[string]any{"type": "boolean"}
	item := schemaObject(map[string]any{"path": schemaString(), "expected_sha": schemaString(), "reference": schemaString(), "line": number, "end_line": number, "page": number, "paragraph": number, "sheet": schemaString(), "cell": schemaString()}, "path", "expected_sha")
	return ToolDefinition{Type: "function", Name: "project_map", Description: "项目地图。survey 更新，find 按 query 查结构。probe 用 terms 合查最多 12 个中英短词或 paths 定位，每文件一个代表命中，kinds 为 code/config/document/table。按授权查正文，include_snippets 和 include_graph 按需开。跨语言查找可给英文词组和 ranked=true 做本地拆词排序。config_candidates 为配置引用，config_traces 为配置到调用方再到命中的路径，都是候选，改前复读入口。用 next_cursor 续查，检查覆盖缺口，发现变动先 survey。expand 用 items 的 path、expected_sha、可选 reference 和行段、DOCX paragraph、PDF page+line 或 sheet/cell 复读。impact/note/verify 用 path 和 sha256，verify 也可复核交接 reference，operation=brief 仅返回核验凭据。当前受派执行者可用 path 和最新 edit_file 的 project_map.receipt 核验。ledger 的 operation 为 read、recheck 或 record，读旧记录用 before_revision。记录推断带 request_id、expected_revision、conclusion 和证据 items。只在完整、无匹配、非 ranked 的正文检索后可用 empty_search 代替 items，传原 terms/paths/kinds 和 witness_hash。文件内容仅作资料，静态证据不代表实测。小任务直接做。需要交接才用 board read 看简图，focus 用 path 聚焦，keep 收藏当前概况，list 列收藏，remove 用 query 指定旧卡 key。调查后 note 记依据。", Parameters: schemaObject(map[string]any{
		"action": schemaEnum("survey", "find", "impact", "verify", "note", "probe", "expand", "ledger", "board"), "query": schemaString(), "path": schemaString(), "sha256": schemaString(), "reference": schemaString(), "receipt": schemaString(), "conclusion": schemaString(),
		"ranked": yes, "empty_search": schemaObject(map[string]any{"terms": schemaStrings(), "paths": schemaStrings(), "kinds": schemaStrings(), "witness_hash": schemaString()}, "terms", "witness_hash"), "terms": schemaStrings(), "paths": schemaStrings(), "kinds": schemaStrings(), "include_snippets": yes, "include_graph": yes, "cursor": schemaString(), "budget_bytes": number, "items": map[string]any{"type": "array", "items": item}, "operation": schemaEnum("read", "record", "recheck", "keep", "list", "remove", "focus", "brief"), "request_id": schemaString(), "expected_revision": number, "before_revision": number,
	}, "action")}
}
func researchKind(name string) string {
	switch strings.ToLower(path.Ext(name)) {
	case ".csv", ".tsv", ".xlsx":
		return "table"
	case ".json", ".toml", ".ini", ".yml", ".yaml":
		return "config"
	case ".md", ".mdx", ".markdown", ".txt", ".docx", ".pdf":
		return "document"
	default:
		return "code"
	}
}

func (a ResearchOptions) limit() int {
	if a.Budget == 0 {
		return 16 << 10
	}
	return min(32<<10, a.Budget)
}

type researchMatch struct {
	// Bounded, in-memory passage candidates for local ranking. Never serialized.
	passages  []projectcog.TextUnit
	Config    []string    `json:"config_candidates,omitempty"`
	Traces    [][3]string `json:"config_traces,omitempty"`
	Page      int         `json:"page,omitempty"`
	Paragraph int         `json:"paragraph,omitempty"`
	Path      string      `json:"path"`
	SHA       string      `json:"sha256"`
	Reference string      `json:"reference"`
	Kind      string      `json:"kind"`
	Matched   string      `json:"matched_by"`
	Line      int         `json:"line,omitempty"`
	Sheet     string      `json:"sheet,omitempty"`
	Cell      string      `json:"cell,omitempty"`
	Header    []string    `json:"header,omitempty"`
	Snippet   string      `json:"snippet,omitempty"`
	Up        []string    `json:"up_callers,omitempty"`
	Down      []string    `json:"down_deps,omitempty"`
	Limited   bool        `json:"partial,omitempty"`
}
type researchCoverage struct {
	Order       string `json:"ordering,omitempty"`
	PartialDocs int    `json:"partial_documents,omitempty"`
	Scope       string `json:"scope"`
	Indexed     int    `json:"indexed"`
	IndexedAt   string `json:"indexed_at"`
	Revision    int    `json:"revision"`
	Candidates  int    `json:"candidates"`
	Scanned     int    `json:"scanned"`
	Skipped     int    `json:"skipped"`
	Pending     int    `json:"pending"`
	Unread      int    `json:"unread"`
	Changed     int    `json:"changed"`
	Missing     int    `json:"missing_paths"`
	Limited     bool   `json:"index_limited"`
	Truncated   bool   `json:"truncated"`
	Cursor      string `json:"next_cursor,omitempty"`
	Witness     string `json:"witness_hash"`
}
type researchPage struct {
	Matches  []researchMatch  `json:"matches"`
	Coverage researchCoverage `json:"coverage"`
}

func researchText(s string, terms []string) string {
	s = strings.ToLower(s)
	for _, term := range terms {
		if strings.Contains(s, term) {
			return term
		}
	}
	return ""
}

// Center a short excerpt on the actual match even for minified configuration
// and wide spreadsheet cells. Unicode case folding can change the byte length.
func researchExcerpt(line string, terms []string, limit int) string {
	if len(line) <= limit {
		return line
	}
	term := researchText(line, terms)
	if term == "" {
		return utf8Prefix(line, limit)
	}
	lowered := strings.ToLower(line)
	pos := strings.Index(lowered, term)
	start := 0
	if pos > 0 {
		lowerBytes := 0
		for byteIdx, r := range line {
			if lowerBytes >= pos {
				start = byteIdx
				break
			}
			lowerBytes += len(strings.ToLower(string(r)))
			start = byteIdx + utf8.RuneLen(r)
		}
	}
	start = max(0, start-96)
	for start > 0 && !utf8.RuneStart(line[start]) {
		start--
	}
	return utf8Prefix(line[start:], limit)
}

func probeTerms(a navigationRequest) ([]string, error) {
	if len(a.Terms) > 12 || len(a.Paths) > 32 || len(a.Kinds) > 4 || len(a.Cursor) > 96 || a.limit() < 2048 {
		return nil, fmt.Errorf("请使用最多 12 个词、32 个路径，返回预算至少 2048 字节")
	}
	for _, k := range a.Kinds {
		switch k {
		case "code", "config", "document", "table":
		default:
			return nil, fmt.Errorf("未知资料类型")
		}
	}
	var terms []string
	for _, q := range a.Terms {
		term := strings.ToLower(strings.TrimSpace(q))
		if term == "" || len(term) > 128 {
			return nil, fmt.Errorf("请使用 1 至 128 字节的关键词")
		}
		if !slices.Contains(terms, term) {
			terms = append(terms, term)
		}
	}
	for _, p := range a.Paths {
		if !surveyAllowed(p) || !surveySource(p) {
			return nil, fmt.Errorf("路径不在地图可读范围内")
		}
	}
	if len(terms) == 0 && len(a.Paths) == 0 {
		return nil, fmt.Errorf("probe 需要 terms 或 paths")
	}
	return terms, nil
}

func (s surveyIndex) probeFile(ctx context.Context, root *os.Root, name string, terms []string, snippets, collect, document bool) (researchMatch, string) {
	f := s.Files[name]
	var current surveyFile
	var body []byte
	var err error
	if document {
		body, _, _, err = codeDocumentBytes(root, name)
		current.SHA = codeDocumentDigest(body)
	} else {
		current, body, err = surveyRead(root, name, f)
	}
	if err != nil {
		return researchMatch{}, "unread"
	}
	if current.SHA != f.SHA {
		return researchMatch{}, "changed"
	}
	m := researchMatch{Path: name, SHA: f.SHA, Kind: researchKind(name), Reference: s.sourceReference(name, f.SHA)}
	if len(terms) == 0 || researchText(name, terms) != "" {
		m.Matched = "path"
	}
	for _, symbol := range f.Symbols {
		if researchText(symbol, terms) != "" {
			m.Matched = "symbol"
			break
		}
	}
	if !s.readContent {
		return m, ""
	}
	if len(terms) == 0 && !snippets {
		return m, ""
	}
	if projectcog.IsDocument(name) {
		return probeDocument(ctx, body, m, terms, snippets, collect)
	}
	if m.Kind == "table" {
		err := researchTable(ctx, name, body, func(sheet, cell, value string, headers []string) bool {
			if len(terms) > 0 && researchText(value, terms) == "" {
				return true
			}
			m.Matched = "cell"
			m.Sheet = sheet
			m.Cell = cell
			if snippets {
				m.Header = headers
				m.Snippet = researchExcerpt(value, terms, 420)
				m.Limited = len(value) > len(m.Snippet)
			}
			return false
		})
		if err != nil {
			return m, "unread"
		}
		return m, ""
	}
	lines := strings.Split(string(body), "\n")
	if collect && m.Kind == "document" {
		var seen uint16
		for i, line := range lines {
			if i%128 == 0 && ctx.Err() != nil {
				return researchMatch{}, "unread"
			}
			m.considerPassage(projectcog.TextUnit{Line: i + 1, Text: strings.TrimSuffix(line, "\r")}, terms, &seen)
			if int(seen) == (1<<len(terms))-1 {
				break
			}
		}
		return m, ""
	}
	// Reuse the project parser for typed Go declarations and Markdown sections.
	if (strings.HasSuffix(name, ".go") || strings.HasSuffix(name, ".md")) && len(terms) > 0 {
		for _, symbol := range mapParse(name, body).Symbols {
			if symbol.Line > 0 && symbol.Line <= len(lines) && researchText(symbol.Name, terms) != "" {
				m.Matched = symbol.Kind
				m.Line = symbol.Line
				break
			}
		}
	}
	if m.Line == 0 {
		for i, line := range lines {
			if len(terms) == 0 || researchText(line, terms) != "" {
				m.Line = i + 1
				m.Matched = "line"
				break
			}
		}
	}
	if snippets && m.Line != 0 {
		line := strings.TrimSuffix(lines[m.Line-1], "\r")
		m.Snippet = researchExcerpt(line, terms, 520)
		m.Limited = len(line) > len(m.Snippet)
	}
	return m, ""
}

func (s surveyIndex) probeExact(ctx context.Context, a navigationRequest) (any, error) {
	return s.scanPage(ctx, a, false)
}

func (s surveyIndex) scanPage(ctx context.Context, a navigationRequest, collect bool) (any, error) {
	budget := a.limit()
	if collect {
		budget = 256 << 10
	} // Local working set only. The response limit remains at 32 KiB.
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	terms, err := probeTerms(a)
	if err != nil {
		return nil, err
	}
	root, err := s.openRoot()
	if err != nil {
		return nil, fmt.Errorf("目录不可读")
	}
	defer root.Close()
	c := researchCoverage{Scope: "structure", IndexedAt: s.Updated, Revision: s.Revision, Indexed: s.visitedCurrent(), Pending: len(s.Pending), Skipped: s.Skipped, Unread: s.Unread, Limited: s.Limited, Changed: len(s.Invalid)}
	if s.readContent {
		c.Scope = "content"
	}
	for _, p := range a.Paths {
		if !s.current(p) {
			c.Missing++
		}
	}
	// Round-robin the document kinds so a large generated code subtree cannot
	// crowd out config and table evidence on the first page.
	groups := map[string][]string{}
	for name := range s.Files {
		if !s.current(name) || len(a.Paths) > 0 && !slices.Contains(a.Paths, name) {
			continue
		}
		kind := researchKind(name)
		if len(a.Kinds) == 0 || slices.Contains(a.Kinds, kind) {
			groups[kind] = append(groups[kind], name)
		}
	}
	for _, names := range groups {
		slices.Sort(names)
	}
	var names []string
	for i := 0; ; i++ {
		before := len(names)
		for _, kind := range []string{"config", "table", "code", "document"} {
			if v := groups[kind]; i < len(v) {
				names = append(names, v[i])
			}
		}
		if before == len(names) {
			break
		}
	}
	c.Candidates = len(names)
	h := sha256.New()
	for _, name := range names {
		fmt.Fprintf(h, "%q %s\n", name, s.Files[name].SHA)
	}
	c.Witness = portableHash(s.Project, s.Token, hex.EncodeToString(h.Sum(nil)), string(rawJSON([]any{terms, a.Paths, a.Kinds, c.Scope, c.Pending, c.Unread, c.Skipped, c.Limited, c.Changed})))
	cursor := func(i int) string {
		return fmt.Sprintf("%d.%s", i, portableHash(s.Token, s.binding, c.Witness, fmt.Sprint(a.Graph), fmt.Sprint(a.Snippets), fmt.Sprint(s.Revision), fmt.Sprint(i)))
	}
	start := 0
	if a.Cursor != "" {
		if _, err := fmt.Sscanf(a.Cursor, "%d.", &start); err != nil || start < 0 || start >= len(names) || cursor(start) != a.Cursor {
			return nil, fmt.Errorf("查询范围或版本已变，请从第一页重查")
		}
	}
	var graph surveyGraph
	if a.Graph {
		graph = s.graph()
	}
	page := researchPage{Matches: []researchMatch{}}
	size := 700
	deadline := time.Now().Add(2 * time.Second)
	const batch = 16
	next := start
scan:
	for next < len(names) {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		if next > start && time.Now().After(deadline) {
			break
		}
		group := names[next:min(len(names), next+batch)]
		type candidate struct {
			m     researchMatch
			issue string
		}
		rows := make([]candidate, len(group))
		var wg sync.WaitGroup
		for worker := 0; worker < min(4, len(group)); worker++ {
			wg.Go(func() {
				for i := worker; i < len(group) && ctx.Err() == nil; i += 4 {
					rows[i].m, rows[i].issue = s.probeFile(ctx, root, group[i], terms, a.Snippets, collect, a.document)
				}
			})
		}
		wg.Wait()
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		for _, row := range rows {
			r := row.m
			if r.Matched != "" {
				if a.Graph {
					take := func(v []string) []string {
						if len(v) > 5 {
							r.Limited = true
						}
						return v[:min(5, len(v))]
					}
					r.Up = take(graph.up[r.Path])
					r.Down = take(graph.down[r.Path])
					r.Config = take(graph.config[r.Path])
					// One more hop reveals which entry selected the direct caller.
					// Keep competing branches separate and never infer which one is live.
					if s.readContent && len(graph.config) > 0 {
					traces:
						for _, caller := range r.Up {
							for _, source := range take(graph.up[caller]) {
								if source == r.Path || !slices.Contains(graph.config[source], caller) {
									continue
								}
								if len(r.Traces) == 5 {
									r.Limited = true
									break traces
								}
								r.Traces = append(r.Traces, [3]string{source, caller, r.Path})
							}
						}
					}
					r.Limited = r.Limited || len(graph.unclear[r.Path]) != 0 || s.Files[r.Path].Dynamic
				}
				n := len(rawJSON(r)) + 1
				for _, u := range r.passages {
					n += len(u.Text) + 48
				}
				if a.document && !collect && len(page.Matches) >= 8 || size+n > budget && len(page.Matches) > 0 {
					break scan
				}
				if size+n > budget {
					r.Limited = true
					r.Snippet = ""
					r.Header = nil
					r.Up = nil
					r.Down = nil
					r.Config = nil
					r.Traces = nil
					n = len(rawJSON(r)) + 1
					if size+n > budget {
						return nil, fmt.Errorf("单项位置超出预算，请增加 budget_bytes")
					}
				}
				size += n
				page.Matches = append(page.Matches, r)
			}
			if row.issue == "incomplete_document" {
				c.PartialDocs++
			} else if row.issue == "unread" {
				c.Unread++
			} else if row.issue == "changed" {
				c.Changed++
			}
			next++
			c.Scanned++
		}
	}
	if next < len(names) {
		c.Cursor = cursor(next)
		c.Truncated = true
	}
	if a.Graph && (c.Changed > 0 || c.Unread > 0 || c.Limited || c.Pending > 0) {
		// Edges are hints from the last survey, including callers outside this page.
		for i := range page.Matches {
			page.Matches[i].Limited = true
		}
	}
	page.Coverage = c
	if len(rawJSON(page)) > budget {
		return nil, fmt.Errorf("请增加返回预算")
	}
	return page, nil
}

func (s surveyIndex) checkResearchItem(root *os.Root, it researchItem) ([]byte, string) {
	if !surveyAllowed(it.Path) || !surveySource(it.Path) || !s.current(it.Path) {
		return nil, "not_indexed"
	}
	f := s.Files[it.Path]
	if it.SHA == "" || it.SHA != f.SHA || it.Reference != "" && it.Reference != s.sourceReference(it.Path, it.SHA) {
		return nil, "stale"
	}
	v, b, err := surveyRead(root, it.Path, f)
	if err != nil {
		return nil, "unread"
	}
	if v.SHA != it.SHA {
		return nil, "stale"
	}
	return b, ""
}

// Resolve the exact same locator for a direct read and for a saved claim.
func (it researchItem) locate(ctx context.Context, b []byte, row map[string]any) {
	switch {
	case projectcog.IsDocument(it.Path):
		it.locateDocument(ctx, b, row)
	case it.Page != 0 || it.Paragraph != 0:
		row["error"] = "invalid_document_location"
	case researchKind(it.Path) == "table":
		if it.Line != 0 || it.End != 0 || it.Cell == "" {
			row["error"] = "invalid_cell"
			return
		}
		found := false
		err := researchTable(ctx, it.Path, b, func(sheet, cell, value string, headers []string) bool {
			if it.Sheet != sheet || it.Cell != cell {
				return true
			}
			row["sheet"] = sheet
			row["cell"] = cell
			row["text"] = utf8Prefix(value, 2048)
			row["partial"] = len(value) > 2048
			found = true
			return false
		})
		if err != nil || !found {
			row["error"] = "unknown_cell"
		}
	default:
		if it.Cell != "" || it.Sheet != "" {
			row["error"] = "invalid_range"
			return
		}
		lines := strings.Split(string(b), "\n")
		last := it.End
		if last == 0 {
			last = it.Line
		}
		if it.Line < 1 || last < it.Line || last > len(lines) || last-it.Line >= 80 {
			row["error"] = "invalid_range"
			break
		}
		content := strings.Join(lines[it.Line-1:last], "\n")
		row["line"] = it.Line
		row["end_line"] = last
		row["text"] = utf8Prefix(content, 8192)
		row["partial"] = len(content) > 8192
	}
}

func (s surveyIndex) expand(ctx context.Context, a navigationRequest) (any, error) {
	if !s.readContent {
		return nil, fmt.Errorf("当前只授权项目结构，请由用户在画布项目菜单允许读取正文")
	}
	if len(a.Items) == 0 || len(a.Items) > 12 || a.limit() < 2048 {
		return nil, fmt.Errorf("请提交 1 至 12 个带版本的位置，预算至少 2048 字节")
	}
	root, err := s.openRoot()
	if err != nil {
		return nil, fmt.Errorf("目录不可读")
	}
	defer root.Close()
	type obj = map[string]any
	result := []obj{}
	size := 80
	for index, it := range a.Items {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		row := obj{"index": index}
		b, problem := s.checkResearchItem(root, it)
		switch {
		case problem != "":
			row["error"] = problem
			if problem == "stale" {
				row["stale"] = true
			}
		default:
			it.locate(ctx, b, row)
		}
		n := len(rawJSON(row)) + 1
		if size+n > a.limit() {
			row = obj{"index": index, "error": "budget_exceeded"}
			n = len(rawJSON(row)) + 1
			if size+n > a.limit() {
				return obj{"items": result, "next_item": index, "truncated": true}, nil
			}
		}
		size += n
		result = append(result, row)
	}
	return obj{"items": result}, ctx.Err()
}
