// AI-CHAIN: workspace.canvas -> core.rpc | Scoped local evidence used by both project partners. | partners | partners.navigation
package CORE

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/csv"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"path"
	"strconv"
	"strings"
)

type cellVisitor func(sheet, cell, value string, header []string) bool

func tableColumn(i int) string {
	name := ""
	for n := i + 1; n > 0; n = (n - 1) / 26 {
		name = string(rune('A'+(n-1)%26)) + name
	}
	return name
}
func tableHeader(row []string) []string {
	h := make([]string, 0, min(10, len(row)))
	for _, v := range row[:cap(h)] {
		h = append(h, utf8Prefix(v, 64))
	}
	return h
}

// CSV addresses use logical records. Quoted line breaks do not move a cell
// to a different record. No spreadsheet expression is evaluated.
func researchTable(ctx context.Context, name string, b []byte, visit cellVisitor) error {
	if strings.EqualFold(path.Ext(name), ".xlsx") {
		return researchWorkbook(ctx, b, visit)
	}
	r := csv.NewReader(bytes.NewReader(bytes.TrimPrefix(b, []byte{0xef, 0xbb, 0xbf})))
	if strings.EqualFold(path.Ext(name), ".tsv") {
		r.Comma = '\t'
	}
	r.FieldsPerRecord = -1
	var header []string
	for i := 1; ; i++ {
		if err := ctx.Err(); err != nil {
			return err
		}
		row, err := r.Read()
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
		if i == 1 {
			header = tableHeader(row)
		}
		for j, value := range row {
			if !visit("", tableColumn(j)+strconv.Itoa(i), value, header) {
				return nil
			}
		}
	}
}

type sheetText struct {
	Plain string `xml:"t"`
	Runs  []struct {
		Text string `xml:"t"`
	} `xml:"r"`
}

func (s sheetText) text() string {
	var b strings.Builder
	b.WriteString(s.Plain)
	for _, r := range s.Runs {
		b.WriteString(r.Text)
	}
	return b.String()
}

type sheetRow struct {
	Cells []struct {
		Address string    `xml:"r,attr"`
		Type    string    `xml:"t,attr"`
		Formula string    `xml:"f"`
		Value   string    `xml:"v"`
		Inline  sheetText `xml:"is"`
	} `xml:"c"`
}

var errSheet = errors.New("部分工作表未读取，请确认格式或缩小范围")

// Only read named XML entries in the archive. No extraction or external
// relationship resolution. Headers and coordinates are evidence, not units
// inferred from number formatting.
func researchWorkbook(ctx context.Context, b []byte, visit cellVisitor) error {
	z, err := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if err != nil || len(z.File) > 2048 {
		return errSheet
	}
	files := map[string]*zip.File{}
	for _, f := range z.File {
		if files[f.Name] != nil {
			return errSheet
		}
		files[f.Name] = f
	}
	remaining := int64(16 << 20)
	load := func(name string) ([]byte, error) {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		f := files[name]
		if f == nil || f.UncompressedSize64 > uint64(remaining) {
			return nil, errSheet
		}
		r, e := f.Open()
		if e != nil {
			return nil, e
		}
		defer r.Close()
		raw, e := io.ReadAll(io.LimitReader(r, remaining+1))
		remaining -= int64(len(raw))
		if e != nil || remaining < 0 {
			return nil, errSheet
		}
		return raw, nil
	}
	var book struct {
		Sheets []struct {
			Name string `xml:"name,attr"`
			ID   string `xml:"id,attr"`
		} `xml:"sheets>sheet"`
	}
	var links struct {
		List []struct {
			ID     string `xml:"Id,attr"`
			Target string `xml:"Target,attr"`
			Mode   string `xml:"TargetMode,attr"`
		} `xml:"Relationship"`
	}
	data, err := load("xl/workbook.xml")
	if err != nil || xml.Unmarshal(data, &book) != nil || len(book.Sheets) == 0 || len(book.Sheets) > 128 {
		return errSheet
	}
	data, err = load("xl/_rels/workbook.xml.rels")
	if err != nil || xml.Unmarshal(data, &links) != nil {
		return errSheet
	}
	targets := map[string]string{}
	for _, link := range links.List {
		if link.Mode == "External" {
			continue
		}
		target := strings.TrimPrefix(link.Target, "/")
		if !strings.HasPrefix(target, "xl/") {
			target = "xl/" + target
		}
		if strings.HasPrefix(target, "xl/worksheets/") && path.Clean(target) == target {
			targets[link.ID] = target
		}
	}
	walk := func(raw []byte, tag string, callback func(*xml.Decoder, xml.StartElement) error) error {
		dec := xml.NewDecoder(bytes.NewReader(raw))
		for {
			if ctx.Err() != nil {
				return ctx.Err()
			}
			token, e := dec.Token()
			if e == io.EOF {
				return nil
			}
			if e != nil {
				return e
			}
			if el, ok := token.(xml.StartElement); ok && el.Name.Local == tag {
				if e := callback(dec, el); e != nil {
					return e
				}
			}
		}
	}
	var shared []string
	if files["xl/sharedStrings.xml"] != nil {
		data, err = load("xl/sharedStrings.xml")
		if err != nil {
			return err
		}
		err = walk(data, "si", func(d *xml.Decoder, el xml.StartElement) error {
			var v sheetText
			if len(shared) >= 100000 || d.DecodeElement(&v, &el) != nil {
				return errSheet
			}
			shared = append(shared, v.text())
			return nil
		})
		if err != nil {
			return err
		}
	}
	stop := errors.New("found")
	for _, sheet := range book.Sheets {
		if sheet.Name == "" || len(sheet.Name) > 160 {
			return errSheet
		}
		data, err = load(targets[sheet.ID])
		if err != nil {
			return err
		}
		var header []string
		err = walk(data, "row", func(d *xml.Decoder, el xml.StartElement) error {
			var row sheetRow
			if d.DecodeElement(&row, &el) != nil || len(row.Cells) > 16384 {
				return errSheet
			}
			vals := make([]string, len(row.Cells))
			for j, c := range row.Cells {
				if c.Address == "" || len(c.Address) > 16 {
					return errSheet
				}
				v := c.Value
				switch c.Type {
				case "s":
					n, e := strconv.Atoi(v)
					if e != nil || n < 0 || n >= len(shared) {
						return errSheet
					}
					v = shared[n]
				case "inlineStr":
					v = c.Inline.text()
				}
				if c.Formula != "" {
					v = "=" + c.Formula
				}
				vals[j] = v
			}
			if len(header) == 0 {
				header = tableHeader(vals)
			}
			for j, c := range row.Cells {
				if !visit(sheet.Name, c.Address, vals[j], header) {
					return stop
				}
			}
			return nil
		})
		if err == stop {
			return nil
		}
		if err != nil {
			return fmt.Errorf("%w: sheet", errSheet)
		}
	}
	return nil
}
