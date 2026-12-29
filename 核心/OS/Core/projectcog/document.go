// AI-CHAIN: workspace.canvas -> core.rpc | Offline document text with stable page and paragraph addresses. | partners | partners.navigation
package projectcog

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/xml"
	"errors"
	"io"
	"path"
	"strings"
	"unicode/utf8"

	"github.com/ledongthuc/pdf"
)

// Only native text is inspected. Unsupported parts are gaps, never proof of a
// negative result. Paragraphs include empty paragraphs in their ordinal.
type TextUnit struct {
	Page, Paragraph, Line int
	Text                  string
}
type Document struct {
	Units   []TextUnit
	Partial bool
	bytes   int
}

var ErrDocument = errors.New("document text unavailable")

const maxDocumentText = 4 << 20

func (d *Document) add(u TextUnit) error {
	if strings.TrimSpace(u.Text) == "" {
		return nil
	}
	if !utf8.ValidString(u.Text) || strings.ContainsRune(u.Text, 0) || len(d.Units) >= 50000 || d.bytes+len(u.Text) > maxDocumentText {
		return ErrDocument
	}
	d.bytes += len(u.Text)
	d.Units = append(d.Units, u)
	return nil
}
func IsDocument(name string) bool {
	switch strings.ToLower(path.Ext(name)) {
	case ".pdf", ".docx":
		return true
	}
	return false
}
func Extract(ctx context.Context, name string, b []byte) (out Document, err error) {
	if err = ctx.Err(); err != nil {
		return
	}
	if len(b) == 0 || len(b) > 8<<20 {
		return out, ErrDocument
	}
	switch strings.ToLower(path.Ext(name)) {
	case ".docx":
		err = out.word(ctx, b)
	case ".pdf":
		err = out.pages(ctx, b)
	default:
		err = ErrDocument
	}
	if err != nil {
		return Document{}, err
	}
	if len(out.Units) == 0 {
		return Document{}, ErrDocument
	}
	return out, ctx.Err()
}
func (d *Document) word(ctx context.Context, b []byte) error {
	z, err := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if err != nil || len(z.File) > 2048 {
		return ErrDocument
	}
	var part *zip.File
	for _, f := range z.File {
		switch {
		case f.Name == "word/document.xml":
			if part != nil || f.UncompressedSize64 > 16<<20 {
				return ErrDocument
			}
			part = f
		case strings.HasPrefix(f.Name, "word/header"), strings.HasPrefix(f.Name, "word/footer"), strings.HasPrefix(f.Name, "word/media/"), f.Name == "word/footnotes.xml", f.Name == "word/endnotes.xml":
			d.Partial = true
		}
	}
	if part == nil {
		return ErrDocument
	}
	f, err := part.Open()
	if err != nil {
		return ErrDocument
	}
	defer f.Close()
	dec := xml.NewDecoder(io.LimitReader(f, (16<<20)+1))
	var p strings.Builder
	index, depth, body, paragraph, text, skip := 0, 0, 0, 0, 0, 0
	const wml = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
	const strict = "http://purl.oclc.org/ooxml/wordprocessingml/main"
	for {
		if err := ctx.Err(); err != nil {
			return err
		}
		tok, e := dec.Token()
		if e == io.EOF {
			break
		}
		if e != nil {
			return ErrDocument
		}
		switch v := tok.(type) {
		case xml.StartElement:
			depth++
			if depth > 192 {
				return ErrDocument
			}
			if skip != 0 || (v.Name.Space != wml && v.Name.Space != strict) {
				continue
			}
			switch v.Name.Local {
			case "body":
				body = depth
			case "del", "moveFrom", "drawing", "object", "altChunk", "pict", "txbxContent":
				skip = depth
				d.Partial = true
			case "p":
				if body > 0 {
					if paragraph != 0 {
						return ErrDocument
					}
					index++
					paragraph = depth
					p.Reset()
				}
			case "t":
				if paragraph != 0 {
					text = depth
				}
			case "tab":
				if paragraph != 0 {
					p.WriteByte('\t')
				}
			case "br", "cr":
				if paragraph != 0 {
					p.WriteByte('\n')
				}
			}
		case xml.CharData:
			if skip == 0 && text != 0 {
				if p.Len()+len(v) > maxDocumentText {
					return ErrDocument
				}
				p.Write(v)
			}
		case xml.EndElement:
			if depth == skip {
				skip = 0
			}
			if depth == text {
				text = 0
			}
			if depth == paragraph {
				if e := d.add(TextUnit{Paragraph: index, Text: p.String()}); e != nil {
					return e
				}
				paragraph = 0
			}
			if depth == body {
				body = 0
			}
			depth--
		}
	}
	if dec.InputOffset() > 16<<20 || depth != 0 {
		return ErrDocument
	}
	return nil
}
const maxPDFStreamBytes = 16 << 20
const maxPDFStreamDepth = 16
const maxPDFStreamNodes = 1024

func checkPDFStreamValue(ctx context.Context, val pdf.Value, budget *int64, depth int, nodes *int) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	if depth > maxPDFStreamDepth || *nodes <= 0 {
		return ErrDocument
	}
	*nodes--
	if val.IsNull() {
		return nil
	}
	if val.Kind() == pdf.Array {
		n := val.Len()
		if n < 0 || n > 128 {
			return ErrDocument
		}
		for i := 0; i < n; i++ {
			if err := checkPDFStreamValue(ctx, val.Index(i), budget, depth+1, nodes); err != nil {
				return err
			}
		}
		return nil
	}
	if val.Kind() != pdf.Stream {
		return nil
	}
	filter := val.Key("Filter")
	if filter.Kind() == pdf.Array && filter.Len() > 2 {
		return ErrDocument
	}
	rd := val.Reader()
	defer rd.Close()
	buf := make([]byte, 32<<10)
	for {
		if err := ctx.Err(); err != nil {
			return err
		}
		n, err := rd.Read(buf)
		if n > 0 {
			*budget -= int64(n)
			if *budget < 0 {
				return ErrDocument
			}
		}
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return ErrDocument
		}
	}
}

func (d *Document) pages(ctx context.Context, b []byte) (err error) {
	// A malformed page must not abort the other candidate documents.
	defer func() {
		if recover() != nil {
			err = ErrDocument
		}
	}()
	r, err := pdf.NewReader(bytes.NewReader(b), int64(len(b)))
	if err != nil {
		return ErrDocument
	}
	n := r.NumPage()
	if n < 1 || n > 320 {
		return ErrDocument
	}
	budget := int64(maxPDFStreamBytes)
	for i := 1; i <= n; i++ {
		if e := ctx.Err(); e != nil {
			return e
		}
		page := r.Page(i)
		nodes := maxPDFStreamNodes
		if e := checkPDFStreamValue(ctx, page.V.Key("Contents"), &budget, 0, &nodes); e != nil {
			return e
		}
		s, e := page.GetPlainText(nil)
		if e != nil || strings.TrimSpace(s) == "" {
			d.Partial = true
			continue
		}
		if len(s) > maxDocumentText {
			return ErrDocument
		}
		if strings.Contains(s, "\uFFFD") || !page.Resources().Key("XObject").IsNull() {
			d.Partial = true
		}
		line := 0
		for raw := range strings.SplitSeq(strings.Trim(s, "\r\n"), "\n") {
			line++
			if e := d.add(TextUnit{Page: i, Line: line, Text: strings.TrimSuffix(raw, "\r")}); e != nil {
				return e
			}
		}
	}
	return nil
}
