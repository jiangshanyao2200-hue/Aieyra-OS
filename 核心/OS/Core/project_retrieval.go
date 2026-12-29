// AI-CHAIN: workspace.canvas -> core.rpc | Bounded local search across one authorized map. | partners | partners.navigation
package CORE

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/CORE/projectcog"
)

// A frequent generic word early in a long file must not hide a more
// informative paragraph further down. Keep at most one new location for
// each query term and rank these locations together, retaining real addresses.
func (m *researchMatch) considerPassage(u projectcog.TextUnit, terms []string, seen *uint16) {
	lowered := strings.ToLower(u.Text)
	var mask uint16
	for i, term := range terms {
		if strings.Contains(lowered, term) {
			mask |= 1 << i
		}
	}
	if mask&^*seen == 0 {
		return
	}
	*seen |= mask
	excerpt := researchExcerpt(u.Text, terms, 520)
	if len(excerpt) < len(u.Text) {
		m.Limited = true
	}
	u.Text = excerpt
	if len(m.passages) == 0 {
		m.usePassage(u)
	}
	m.passages = append(m.passages, u)
}
func (m *researchMatch) usePassage(u projectcog.TextUnit) {
	m.Matched = "line"
	if u.Page != 0 {
		m.Matched = "page_line"
	} else if u.Paragraph != 0 {
		m.Matched = "paragraph"
	}
	m.Snippet, m.Line, m.Paragraph, m.Page = u.Text, u.Line, u.Paragraph, u.Page
}

// Stable cursors bind a particular ordering and permission. A very broad query
// falls back to the unranked cursor rather than discarding tail candidates.
func (s surveyIndex) probe(ctx context.Context, a navigationRequest) (any, error) {
	if !a.Ranked {
		return s.probeExact(ctx, a)
	}
	terms, e := probeTerms(a)
	if e != nil {
		return nil, e
	}
	a.Terms = projectcog.Variants(terms)
	a.Ranked = false
	fallback := func() (any, error) {
		if strings.HasPrefix(a.Cursor, "r.") {
			return nil, fmt.Errorf("候选范围变化，请从第一页重新检索")
		}
		out, e := s.probeExact(ctx, a)
		if e != nil {
			return nil, e
		}
		page := out.(researchPage)
		page.Coverage.Order = "expanded_unranked"
		return page, nil
	}
	if !s.readContent || len(terms) == 0 || a.Cursor != "" && !strings.HasPrefix(a.Cursor, "r.") {
		return fallback()
	}
	req := a
	req.Cursor = ""
	req.Snippets = true
	req.Budget = 32768
	v, e := s.scanPage(ctx, req, true)
	if e != nil {
		return nil, e
	}
	all := v.(researchPage)
	if len(all.Matches) == 0 && !all.Coverage.Truncated && a.Cursor == "" {
		all.Coverage.Order = "expanded_unranked"
		return all, nil
	}
	if all.Coverage.Truncated || len(all.Matches) == 0 {
		return fallback()
	}
	// Only candidate excerpts enter the ephemeral database. All supplied paths
	// are map-relative. An empty lexical score never hides a literal match.
	docs := map[string]string{}
	matches := map[string]researchMatch{}
	for _, m := range all.Matches {
		locations := m.passages
		m.passages = nil
		for j := 0; j < max(1, len(locations)); j++ {
			if len(locations) > 0 {
				m.usePassage(locations[j])
			}
			id := fmt.Sprintf("%s\x1f%02d", m.Path, j)
			docs[id] = m.Path + " " + m.Snippet
			matches[id] = m
		}
	}
	ranked, e := projectcog.BM25(ctx, docs, a.Terms)
	if e != nil {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		return fallback()
	}
	sorted := make([]researchMatch, 0, len(all.Matches))
	seen := map[string]bool{}
	add := func(m researchMatch) {
		if seen[m.Path] {
			return
		}
		seen[m.Path] = true
		m.passages = nil
		if !a.Snippets {
			m.Snippet = ""
			m.Header = nil
		}
		sorted = append(sorted, m)
	}
	for _, r := range ranked {
		add(matches[r.Path])
	}
	for _, m := range all.Matches {
		add(m)
	}
	page := researchPage{Coverage: all.Coverage, Matches: []researchMatch{}}
	page.Coverage.Order = "bm25"
	digest := portableHash(s.binding, fmt.Sprint(s.Revision), page.Coverage.Witness, string(rawJSON(sorted)))
	cursor := func(pos int) string { return fmt.Sprintf("r.%d.%s", pos, portableHash(digest, fmt.Sprint(pos))) }
	start := 0
	if a.Cursor != "" {
		if _, e := fmt.Sscanf(a.Cursor, "r.%d.", &start); e != nil || start < 1 || start >= len(sorted) || cursor(start) != a.Cursor {
			return nil, fmt.Errorf("候选范围变化，请从第一页重新检索")
		}
	}
	size := 720
	for i := start; i < len(sorted); i++ {
		n := len(rawJSON(sorted[i])) + 1
		if n+size > a.limit() || a.document && len(page.Matches) >= 8 {
			if len(page.Matches) == 0 {
				return nil, fmt.Errorf("位置超出预算，请增加 budget_bytes")
			}
			page.Coverage.Cursor = cursor(i)
			page.Coverage.Truncated = true
			break
		}
		page.Matches = append(page.Matches, sorted[i])
		size += n
	}
	if len(rawJSON(page)) > a.limit() {
		return nil, fmt.Errorf("请增加 budget_bytes")
	}
	return page, nil
}

// An absence claim applies only to the exact file set and query. It cannot
// establish that no other mechanism exists outside the supported source scope.
type emptySearch struct {
	Terms   []string `json:"terms"`
	Paths   []string `json:"paths,omitempty"`
	Kinds   []string `json:"kinds,omitempty"`
	Witness string   `json:"witness_hash"`
}

func (s surveyIndex) confirmEmpty(ctx context.Context, q *emptySearch) (string, string) {
	if !s.readContent || len(q.Terms) == 0 || len(q.Witness) != 32 {
		return "", "insufficient_scope"
	}
	v, err := s.probeExact(ctx, navigationRequest{ResearchOptions: ResearchOptions{Terms: q.Terms, Paths: q.Paths, Kinds: q.Kinds}})
	if err != nil {
		return "", "incomplete"
	}
	p := v.(researchPage)
	c := p.Coverage
	if len(p.Matches) != 0 {
		return "", "new_match"
	}
	if c.Truncated || c.Limited || c.Unread+c.Changed+c.PartialDocs+c.Missing+c.Pending > 0 || c.Scanned != c.Candidates || c.Candidates == 0 {
		return "", "incomplete"
	}
	if q.Witness != c.Witness {
		return "", "search_scope_changed"
	}
	return c.Witness, ""
}
func (s surveyIndex) freshSurvey(ctx context.Context) (surveyIndex, error) {
	fresh := surveyIndex{Project: s.Project, Root: s.Root, Token: s.Token, readContent: s.readContent, binding: s.binding}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	for {
		if e := fresh.advance(ctx, 256); e != nil {
			return fresh, e
		}
		if len(fresh.Pending) == 0 {
			return fresh, ctx.Err()
		}
	}
}
