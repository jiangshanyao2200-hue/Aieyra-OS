// AI-CHAIN: workspace.canvas -> core.rpc | Shared source locations for both project map adapters. | partners | partners.navigation
// Package projectcog extracts bounded, source-relative facts without any session or storage access.
package projectcog

import (
	"crypto/sha256"
	"encoding/hex"
	"go/ast"
	"go/parser"
	"go/token"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"
)

func utf8Prefix(s string, n int) string {
	if n >= len(s) {
		return s
	}
	for n > 0 && !utf8.RuneStart(s[n]) {
		n--
	}
	return s[:n]
}
func workspaceHash(b []byte) string { sum := sha256.Sum256(b); return hex.EncodeToString(sum[:]) }

type MapSymbol struct {
	Name string `json:"name"`
	Kind string `json:"kind"`
	Line int    `json:"line"`
	End  int    `json:"end_line"`
}
type MapFile struct {
	Path        string      `json:"path"`
	Hash        string      `json:"sha256"`
	Bytes       int         `json:"bytes"`
	Language    string      `json:"language"`
	Precision   string      `json:"precision"`
	Symbols     []MapSymbol `json:"symbols"`
	Imports     []string    `json:"imports"`
	Test        bool        `json:"test"`
	Summary     string      `json:"summary,omitempty"`
	SummaryHash string      `json:"summary_sha256,omitempty"`
}

var mapSymbolLine = regexp.MustCompile(`^\s*(?:(?:export|default|async|public|private|protected|static|abstract|declare)\s+)*(?:function\s*\*?|class|interface|type|enum|def|const|let|var)\s+([A-Za-z_$][\w$]*)`)
var mapImportLine = regexp.MustCompile(`(?:\bfrom\s*|\brequire\s*\(|\bimport\s*\(?)["']([^"']{1,200})["']`)

func Language(name string) string {
	switch strings.ToLower(filepath.Ext(name)) {
	case ".go":
		return "go"
	case ".js", ".mjs", ".cjs", ".jsx":
		return "javascript"
	case ".ts", ".tsx":
		return "typescript"
	case ".py":
		return "python"
	case ".rs":
		return "rust"
	case ".java":
		return "java"
	case ".cs":
		return "csharp"
	case ".c", ".h", ".cpp", ".hpp":
		return "c"
	case ".md":
		return "markdown"
	}
	return ""
}
func Parse(name string, b []byte) MapFile {
	f := MapFile{Path: name, Hash: workspaceHash(b), Bytes: len(b), Language: Language(name), Precision: "lexical-navigation-only", Test: strings.Contains(strings.ToLower(name), "test") || strings.Contains(strings.ToLower(name), "spec"), Symbols: []MapSymbol{}, Imports: []string{}}
	if f.Language == "go" {
		set := token.NewFileSet()
		parsed, e := parser.ParseFile(set, name, b, 0)
		if e != nil {
			f.Precision = "parse-error"
			return f
		}
		f.Precision = "go-ast"
		for _, i := range parsed.Imports {
			if v, e := strconv.Unquote(i.Path.Value); e == nil && len(f.Imports) < 80 {
				f.Imports = append(f.Imports, v)
			}
		}
		add := func(name, kind string, start, end token.Pos) {
			if len(f.Symbols) < 160 {
				f.Symbols = append(f.Symbols, MapSymbol{name, kind, set.Position(start).Line, set.Position(end).Line})
			}
		}
		for _, d := range parsed.Decls {
			switch v := d.(type) {
			case *ast.FuncDecl:
				add(v.Name.Name, "function", v.Pos(), v.End())
			case *ast.GenDecl:
				for _, s := range v.Specs {
					switch x := s.(type) {
					case *ast.TypeSpec:
						add(x.Name.Name, "type", x.Pos(), x.End())
					case *ast.ValueSpec:
						for _, n := range x.Names {
							add(n.Name, v.Tok.String(), x.Pos(), x.End())
						}
					}
				}
			}
		}
		return f
	}
	for i, line := range strings.Split(string(b), "\n") {
		if len(f.Symbols) < 160 {
			if m := mapSymbolLine.FindStringSubmatch(line); m != nil {
				f.Symbols = append(f.Symbols, MapSymbol{m[1], "lexical", i + 1, i + 1})
			} else if f.Language == "markdown" && strings.HasPrefix(line, "#") {
				f.Symbols = append(f.Symbols, MapSymbol{utf8Prefix(strings.TrimSpace(strings.TrimLeft(line, "#")), 160), "heading", i + 1, i + 1})
			}
		}
		if len(f.Imports) < 80 {
			for _, m := range mapImportLine.FindAllStringSubmatch(line, 4) {
				if len(f.Imports) < 80 {
					f.Imports = append(f.Imports, m[1])
				}
			}
		}
	}
	return f
}
