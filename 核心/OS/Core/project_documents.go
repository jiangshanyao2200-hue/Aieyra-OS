// AI-CHAIN: workspace.canvas -> core.rpc | Document locations stay in their original authorization scope. | partners | partners.navigation
package CORE

import (
	"context"
	"github.com/aieyra/aieyra-os/CORE/projectcog"
	"strings"
)

func probeDocument(ctx context.Context, b []byte, m researchMatch, terms []string, snippets, collect bool) (researchMatch, string) {
	doc, err := projectcog.Extract(ctx, m.Path, b)
	if err != nil {
		return m, "unread"
	}
	var seen uint16
	for _, u := range doc.Units {
		if collect {
			m.considerPassage(u, terms, &seen)
			if int(seen) == (1<<len(terms))-1 {
				break
			}
			continue
		}
		if len(terms) > 0 && researchText(u.Text, terms) == "" {
			continue
		}
		m.Matched = "paragraph"
		if u.Page != 0 {
			m.Matched = "page_line"
		}
		m.Page, m.Line, m.Paragraph = u.Page, u.Line, u.Paragraph
		if snippets {
			m.Snippet = researchExcerpt(u.Text, terms, 520)
			m.Limited = len(m.Snippet) < len(u.Text)
		}
		break
	}
	if doc.Partial {
		m.Limited = true
		return m, "incomplete_document"
	}
	return m, ""
}
func (it researchItem) locateDocument(ctx context.Context, b []byte, row map[string]any) {
	if it.Cell != "" || it.Sheet != "" || !(it.Page > 0 && it.Paragraph == 0 && it.Line > 0 || it.Paragraph > 0 && it.Page == 0 && it.Line == 0 && it.End == 0) {
		row["error"] = "invalid_document_location"
		return
	}
	doc, e := projectcog.Extract(ctx, it.Path, b)
	if e != nil {
		row["error"] = "unread"
		return
	}
	last := it.End
	if last == 0 {
		last = it.Line
	}
	if last < it.Line || last-it.Line >= 80 {
		row["error"] = "invalid_range"
		return
	}
	var lines []string
	var first, final bool
	for _, u := range doc.Units {
		if u.Paragraph != it.Paragraph || u.Page != it.Page || u.Line < it.Line || u.Line > last {
			continue
		}
		first = first || u.Line == it.Line
		final = final || u.Line == last
		lines = append(lines, u.Text)
	}
	if !first || !final {
		row["error"] = "invalid_document_location"
		return
	}
	if it.Page > 0 {
		row["page"] = it.Page
		row["line"] = it.Line
		row["end_line"] = last
	} else {
		row["paragraph"] = it.Paragraph
	}
	text := strings.Join(lines, "\n")
	row["text"] = utf8Prefix(text, 8192)
	row["partial"] = len(text) > 8192 || doc.Partial
}
