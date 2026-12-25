// AI-CHAIN: workspace.canvas -> core.rpc | Native documents with missing pages, fields and stale file digests. | partners | partners.navigation
package CORE

import (
	"archive/zip"
	"bytes"
	"context"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func trialDocx(t *testing.T) string {
	var buf bytes.Buffer
	z := zip.NewWriter(&buf)
	files := map[string]string{
		"[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
		"_rels/.rels":         `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
		"word/document.xml":   `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p/><w:p><w:del><w:r><w:delText>旧版规则</w:delText></w:r></w:del><w:r><w:t>季度</w:t></w:r><w:r><w:t>结算</w:t><w:tab/><w:t>每月核对</w:t></w:r></w:p></w:body></w:document>`}
	for n, s := range files {
		w, e := z.Create(n)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = io.WriteString(w, s); e != nil {
			t.Fatal(e)
		}
	}
	if e := z.Close(); e != nil {
		t.Fatal(e)
	}
	return buf.String()
}
func trialPDF(body string) string {
	var b bytes.Buffer
	b.WriteString("%PDF-1.4\n")
	offsets := []int{}
	obj := func(s string) {
		offsets = append(offsets, b.Len())
		fmt.Fprintf(&b, "%d 0 obj\n%s\nendobj\n", len(offsets), s)
	}
	obj("<< /Type /Catalog /Pages 2 0 R >>")
	obj("<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>")
	obj("<< /Type /Page /Parent 2 0 R /Resources <<>> /MediaBox [0 0 600 800] >>")
	obj("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 6 0 R /Resources << /Font << /F1 5 0 R >> >> >>")
	obj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
	stream := "BT /F1 12 Tf 40 600 Td (" + body + ") Tj ET"
	obj(fmt.Sprintf("<< /Length %d >>\nstream\n%s\nendstream", len(stream), stream))
	pos := b.Len()
	fmt.Fprintf(&b, "xref\n0 7\n0000000000 65535 f \n")
	for _, v := range offsets {
		fmt.Fprintf(&b, "%010d 00000 n \n", v)
	}
	fmt.Fprintf(&b, "trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n", pos)
	return b.String()
}
func TestProjectResearchDocuments(t *testing.T) {
	files := map[string]string{"memo.docx": trialDocx(t), "amount.pdf": trialPDF("settlement for June"), "blank.pdf": trialPDF(""), "corrupt.docx": "not a zip", "bad.pdf": "not pdf"}
	s := researchFixture(t, files)
	ctx := context.Background()
	a := navigationRequest{Action: "probe", ResearchOptions: ResearchOptions{Terms: []string{"季度结算", "settlement", "旧版规则"}, Snippets: true}}
	r, err := s.probe(ctx, a)
	if err != nil || len(r.(researchPage).Matches) != 0 {
		t.Fatal(err, r)
	}
	s.readContent = true
	r, err = s.probe(ctx, a)
	if err != nil {
		t.Fatal(err)
	}
	p := r.(researchPage)
	if len(p.Matches) != 2 || p.Coverage.PartialDocs != 2 || p.Coverage.Unread != 3 {
		t.Fatalf("%+v", p)
	}
	for _, m := range p.Matches {
		if m.Path == "amount.pdf" && (m.Page != 2 || m.Line != 1 || !strings.Contains(m.Snippet, "June")) {
			t.Fatal(m)
		}
		if m.Path == "memo.docx" && (m.Paragraph != 2 || m.Snippet != "季度结算\t每月核对") {
			t.Fatal(m)
		}
		a.Items = append(a.Items, researchItem{Path: m.Path, SHA: m.SHA, Reference: m.Reference, Page: m.Page, Paragraph: m.Paragraph, Line: m.Line})
	}
	a.Items = append(a.Items, researchItem{Path: "amount.pdf", SHA: s.Files["amount.pdf"].SHA, Line: 1})
	v, e := s.expand(ctx, a)
	out := string(rawJSON(v))
	if e != nil || strings.Contains(out, "旧版") || !strings.Contains(out, "季度结算") || !strings.Contains(out, "June") || !strings.Contains(out, "invalid_document_location") {
		t.Fatal(out, e)
	}
	if e = os.WriteFile(filepath.Join(s.Root, "amount.pdf"), []byte(trialPDF("replacement")), 0600); e != nil {
		t.Fatal(e)
	}
	v, e = s.expand(ctx, a)
	if e != nil || !strings.Contains(string(rawJSON(v)), "stale") {
		t.Fatal(e, v)
	}
}
