package projectcog

import (
	"archive/zip"
	"bytes"
	"context"
	"errors"
	"testing"
)

func buildTestDOCX(t *testing.T, files map[string]string) []byte {
	t.Helper()
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	for name, content := range files {
		w, err := zw.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := w.Write([]byte(content)); err != nil {
			t.Fatal(err)
		}
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func TestExtractDOCXWithNestedPictTextboxDoesNotAbort(t *testing.T) {
	xmlBody := `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:v="urn:schemas-microsoft-com:vml">
  <w:body>
    <w:p><w:r><w:t>主段落一</w:t></w:r></w:p>
    <w:p>
      <w:r><w:t>含文本框的段落</w:t></w:r>
      <w:r>
        <w:pict>
          <v:shape>
            <v:textbox>
              <w:txbxContent>
                <w:p><w:r><w:t>VML文本框内嵌段落</w:t></w:r></w:p>
              </w:txbxContent>
            </v:textbox>
          </v:shape>
        </w:pict>
      </w:r>
    </w:p>
    <w:p><w:r><w:t>主段落三</w:t></w:r></w:p>
  </w:body>
</w:document>`
	docx := buildTestDOCX(t, map[string]string{"word/document.xml": xmlBody})
	doc, err := Extract(context.Background(), "report.docx", docx)
	if err != nil {
		t.Fatalf("DOCX with VML <w:pict>/<w:txbxContent> nested <w:p> aborted extraction: %v", err)
	}
	if !doc.Partial {
		t.Fatalf("expected Partial=true when skipping <w:pict>, got false")
	}
	if len(doc.Units) != 3 {
		t.Fatalf("expected 3 body paragraphs, got %d: %+v", len(doc.Units), doc.Units)
	}
	if doc.Units[0].Text != "主段落一" || doc.Units[0].Paragraph != 1 ||
		doc.Units[1].Text != "含文本框的段落" || doc.Units[1].Paragraph != 2 ||
		doc.Units[2].Text != "主段落三" || doc.Units[2].Paragraph != 3 {
		t.Fatalf("unexpected extracted paragraphs: %+v", doc.Units)
	}
}

func TestExtractDOCXFallbackTxbxTabsBreaksAndRejections(t *testing.T) {
	xmlBody := `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">
  <w:body>
    <w:p>
      <w:r><w:t>A</w:t><w:tab/><w:t>B</w:t><w:br/><w:t>C</w:t></w:r>
      <w:del><w:r><w:t>deleted</w:t></w:r></w:del>
      <mc:AlternateContent><mc:Fallback><w:txbxContent><w:p><w:r><w:t>fallback-nested</w:t></w:r></w:p></w:txbxContent></mc:Fallback></mc:AlternateContent>
    </w:p>
  </w:body>
</w:document>`
	docx := buildTestDOCX(t, map[string]string{
		"word/document.xml": xmlBody,
		"word/header1.xml":  `<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/>`,
	})
	doc, err := Extract(context.Background(), "notes.DOCX", docx)
	if err != nil {
		t.Fatalf("Extract failed on mc:Fallback txbxContent: %v", err)
	}
	if !doc.Partial || len(doc.Units) != 1 || doc.Units[0].Text != "A\tB\nC" {
		t.Fatalf("unexpected doc: %+v", doc)
	}
	if !IsDocument("a.pdf") || !IsDocument("b.DOCX") || IsDocument("c.txt") {
		t.Fatalf("IsDocument classification mismatch")
	}
	if _, err := Extract(context.Background(), "c.txt", []byte("plain")); !errors.Is(err, ErrDocument) {
		t.Fatalf("expected ErrDocument for unsupported extension, got %v", err)
	}
	if _, err := Extract(context.Background(), "empty.docx", nil); !errors.Is(err, ErrDocument) {
		t.Fatalf("expected ErrDocument for empty payload, got %v", err)
	}
}

func TestBM25AndCosineRanking(t *testing.T) {
	docs := map[string]string{
		"design.md": "Aieyra OS 画布 缩放 引擎 性能优化",
		"notes.md":  "普通购物清单 苹果 香蕉",
	}
	bm, err := BM25(context.Background(), docs, []string{"画布 性能优化"})
	if err != nil {
		t.Fatal(err)
	}
	if len(bm) != 1 || bm[0].Path != "design.md" {
		t.Fatalf("unexpected BM25 ranking: %+v", bm)
	}
	cos, err := Cosine(context.Background(), docs, []string{"画布 性能优化"})
	if err != nil {
		t.Fatal(err)
	}
	if len(cos) != 1 || cos[0].Path != "design.md" || cos[0].Score <= 0 {
		t.Fatalf("unexpected Cosine ranking: %+v", cos)
	}
}
