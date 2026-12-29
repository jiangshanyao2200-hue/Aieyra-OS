// AI-CHAIN: workspace.canvas -> core.rpc | Paired navigation shares only a versioned structural index. | partners | partners.scope
package CORE

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"github.com/aieyra/aieyra-os/CORE/projectcog"
	"io"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

const surveyMaxSize = 512 << 10

type surveyFile struct {
	SHA     string   `json:"sha256"`
	Entry   string   `json:"entry,omitempty"`
	Imports []string `json:"imports,omitempty"`
	Symbols []string `json:"symbols,omitempty"`
	Dynamic bool     `json:"conditional,omitempty"`
}
type surveyEvidence struct {
	Content                                   bool `json:"content,omitempty"`
	Path, SHA, Author, When, Conclusion, Kind string
	Basis                                     string `json:"basis,omitempty"`
}
type surveyIndex struct {
	Focus string `json:"focus,omitempty"`
	// Candidate paths are salted until they match an actual file. Never persist
	// arbitrary configuration values or reveal them via a structure-only query.
	ConfigRefs              map[string][]string `json:"config_refs,omitempty"`
	binding                 string
	readContent             bool // current grant only, never restored from the structural index
	Project, Root, Token    string
	Revision                int
	Files                   map[string]surveyFile
	Previous                map[string]string
	Invalid                 map[string]bool `json:",omitempty"`
	Evidence                []surveyEvidence
	Pending                 []string
	Started, Updated        string
	Skipped, Unread, Listed int
	Limited                 bool
}

var surveySymbol = regexp.MustCompile(`(?m)^[ \t]*(?:(?:export|default|async|public|private|static)\s+)*(?:func(?:\s+\([^)\n]+\))?|function|class|def|interface|type|const)\s+([a-zA-Z_$][\w$]{0,75})`)
var surveyImport = regexp.MustCompile(`(?:\bfrom\s+|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*|\bsrc\s*=\s*)["'](\.{1,2}/[^'"\n?#]{1,220})["']`)
var surveySensitive = regexp.MustCompile(`(?i)(^\.|passwd|secret|credential|password|access[-_]?key|token|private[-_]?key|auth\.json|\.min\.|[\\/:\x00-\x1f]|密钥|凭据|口令)`)

func surveyAllowed(s string) bool {
	if !fs.ValidPath(s) || s == "." || len(s) > 560 {
		return false
	}
	for _, part := range strings.Split(s, "/") {
		if surveySensitive.MatchString(part) {
			return false
		}
		switch strings.ToLower(part) {
		case "node_modules", "site-packages", "vendor", "target", "out", "build", "coverage", "dist", "bin", "obj", "__pycache__", "cache", "logs", "userdata", "appdata", "coredata", "runtime", "downloads", "history", "backup", "backups", "logs_old", "数据备份", "运行资料":
			return false
		}
	}
	return true
}

func surveySource(s string) bool {
	switch strings.ToLower(path.Ext(s)) {
	case ".go", ".mjs", ".js", ".ts", ".tsx", ".jsx", ".cjs", ".vue", ".svelte", ".html", ".css", ".rs", ".py", ".cpp", ".hpp", ".c", ".h", ".java", ".cs", ".sh", ".ps1", ".md", ".mdx", ".markdown", ".mod", ".toml", ".json", ".yaml", ".yml", ".ini", ".txt", ".csv", ".tsv", ".xlsx", ".pdf", ".docx":
		return true
	}
	return path.Base(s) == "package.json" || path.Base(s) == "Makefile"
}

func surveySizeLimit(name string) int64 {
	if projectcog.IsDocument(name) || strings.EqualFold(path.Ext(name), ".xlsx") {
		return 8 << 20
	}
	return surveyMaxSize
}

func (s surveyIndex) openRoot() (*os.Root, error) {
	actual, err := filepath.EvalSymlinks(s.Root)
	if err != nil || !sameCodingProjectRoot(actual, s.Root) {
		return nil, fs.ErrPermission
	}
	return os.OpenRoot(s.Root)
}

// Reject intermediate links as well as leaf links. OpenRoot keeps the walk
// inside the selected root even if a path changes while opening.
func surveyOpen(root *os.Root, name string, dir bool) (*os.File, error) {
	if name != "." && !surveyAllowed(name) {
		return nil, fs.ErrPermission
	}
	p := "."
	for _, part := range strings.Split(name, "/") {
		p = path.Join(p, part)
		info, e := root.Lstat(filepath.FromSlash(p))
		if e != nil || info.Mode()&os.ModeSymlink != 0 || (!info.IsDir() && !info.Mode().IsRegular()) {
			return nil, fs.ErrPermission
		}
	}
	file, e := root.Open(filepath.FromSlash(name))
	if e != nil {
		return nil, e
	}
	info, e := file.Stat()
	if e != nil || info.IsDir() != dir || (!dir && (!info.Mode().IsRegular() || info.Size() > surveySizeLimit(name))) {
		file.Close()
		return nil, fs.ErrPermission
	}
	return file, nil
}

func surveyRead(root *os.Root, name string, old surveyFile) (surveyFile, []byte, error) {
	file, e := surveyOpen(root, name, false)
	if e != nil {
		return surveyFile{}, nil, e
	}
	defer file.Close()
	limit := surveySizeLimit(name)
	b, e := io.ReadAll(io.LimitReader(file, limit+1))
	if e != nil || int64(len(b)) > limit || (!projectcog.IsDocument(name) && !strings.EqualFold(path.Ext(name), ".xlsx") && (!utf8.Valid(b) || bytes.IndexByte(b, 0) >= 0)) {
		return surveyFile{}, nil, fs.ErrInvalid
	}
	sum := sha256.Sum256(b)
	f := surveyFile{SHA: hex.EncodeToString(sum[:])}
	if old.SHA == f.SHA {
		return old, b, nil
	}
	if path.Base(name) == "package.json" {
		var meta struct{ Main string }
		if json.Unmarshal(b, &meta) == nil && len(meta.Main) > 0 && len(meta.Main) < 240 && !path.IsAbs(meta.Main) && !strings.Contains(meta.Main, ":") {
			if entry := path.Join(path.Dir(name), meta.Main); surveyAllowed(entry) {
				f.Entry = entry
			}
		}
	}
	if researchKind(name) != "code" {
		return f, b, nil
	}
	for _, s := range surveyImport.FindAllSubmatch(b, 64) {
		to := path.Join(path.Dir(name), string(s[1]))
		// An extensionless import can name an allowed file such as target.ts
		// even when the directory "target" is excluded. This is a graph hint
		// only. The scanner and reads still check the full resolved filename.
		if (surveyAllowed(to) || path.Ext(to) == "" && surveyAllowed(to+".ts")) && !slices.Contains(f.Imports, to) {
			f.Imports = append(f.Imports, to)
		}
	}
	for _, s := range surveySymbol.FindAllSubmatch(b, 48) {
		f.Symbols = append(f.Symbols, string(s[1]))
	}
	f.Dynamic = bytes.Contains(b, []byte("import(")) || bytes.Contains(b, []byte("require("))
	return f, b, nil
}

// Each round is bounded. Only hashes and structure survive across rounds.
// Unvisited files are never advertised as current.
func (s *surveyIndex) advance(ctx context.Context, maxFiles int) error {
	root, e := s.openRoot()
	if e != nil {
		return fmt.Errorf("项目根不可读，请重新选择目录")
	}
	defer root.Close()
	if len(s.Pending) == 0 {
		s.Previous = make(map[string]string, len(s.Files))
		for name, f := range s.Files {
			s.Previous[name] = f.SHA
		}
		s.Pending = []string{"."}
		s.Skipped = 0
		s.Unread = 0
		s.Listed = 0
		s.Limited = false
		s.Started = time.Now().UTC().Format(time.RFC3339Nano)
	}
	if s.Files == nil {
		s.Files = map[string]surveyFile{}
	}
	stop := time.Now().Add(180 * time.Millisecond)
	count := 0
	for len(s.Pending) > 0 && count < maxFiles && time.Now().Before(stop) {
		if err := ctx.Err(); err != nil {
			return err
		}
		name := s.Pending[0]
		s.Pending = s.Pending[1:]
		if name == "." || strings.HasSuffix(name, "/") {
			dir := strings.TrimSuffix(name, "/")
			f, err := surveyOpen(root, dir, true)
			if err != nil {
				s.Unread++
				continue
			}
			list, err := f.ReadDir(4097)
			f.Close()
			if err != nil && err != io.EOF {
				s.Unread++
				continue
			}
			if len(list) > 4096 {
				s.Limited = true
				list = list[:4096]
			}
			var priority, normal []string
			for _, d := range list {
				n := path.Join(dir, d.Name())
				if !surveyAllowed(n) || d.Type()&os.ModeSymlink != 0 {
					s.Skipped++
					continue
				}
				if s.Listed >= 10000 {
					s.Limited = true
					break
				}
				s.Listed++
				if d.IsDir() {
					normal = append(normal, n+"/")
				} else if !surveySource(n) {
					s.Skipped++
				} else {
					switch d.Name() {
					case "AGENTS.md", "README.md", "package.json", "go.mod", "main.go", "index.html", "Makefile":
						priority = append(priority, n)
					default:
						normal = append(normal, n)
					}
				}
			}
			slices.Sort(priority)
			slices.Sort(normal)
			s.Pending = append(append(priority, s.Pending...), normal...)
			continue
		}
		count++
		if _, err := s.refreshSurveyFile(root, name); err != nil {
			s.Unread++
		}
	}
	if len(s.Pending) == 0 {
		for name, sha := range s.Previous {
			if s.Files[name].SHA == sha {
				delete(s.ConfigRefs, name)
				delete(s.Files, name)
			}
		}
		for name := range s.Invalid {
			if _, found := s.Files[name]; !found {
				delete(s.Invalid, name)
			}
		}
	}
	s.Updated = time.Now().UTC().Format(time.RFC3339Nano)
	s.Revision++
	return nil
}
func (s *surveyIndex) review(query string) map[string]any {
	var names []string
	current := s.current
	for name := range s.Files {
		if current(name) {
			names = append(names, name)
		}
	}
	slices.Sort(names)
	rows := map[string]surveyFile{}
	entries, stale, renamed := map[string]string{}, map[string]string{}, map[string]string{}
	hashes := map[string]string{}
	for _, name := range names {
		f := s.Files[name]
		if _, found := hashes[f.SHA]; !found {
			hashes[f.SHA] = name
		} else {
			hashes[f.SHA] = ""
		}
		if f.Entry != "" && len(entries) < 24 && current(f.Entry) {
			entries[name] = f.Entry
		}
		if len(rows) < 8 && (strings.Contains(strings.ToLower(name), strings.ToLower(query)) || strings.Contains(strings.ToLower(strings.Join(f.Symbols, " ")), strings.ToLower(query))) {
			rows[name] = f
		}
	}
	if len(s.Pending) == 0 {
		for old, sha := range s.Previous {
			if !current(old) && hashes[sha] != "" && len(renamed) < 32 {
				renamed[old] = hashes[sha]
			}
		}
		for _, n := range names {
			f := s.Files[n]
			for _, dep := range append(slices.Clone(f.Imports), f.Entry) {
				if dep != "" && !current(dep) && path.Ext(dep) != "" && len(stale) < 32 {
					stale[n] = dep
				}
			}
		}
	}
	var notes []surveyEvidence
	var graph surveyGraph
	if len(s.Evidence) > 0 {
		graph = s.graph()
	}
	bases := map[string]string{}
	recheck := map[string]string{}
	for name := range s.Invalid {
		if len(recheck) < 16 {
			recheck[name] = "来源已变化，先更新索引"
		}
	}
	conflicts := map[string]string{}
	byPath := map[string]surveyEvidence{}
	obsolete := 0
	for _, note := range s.Evidence {
		if note.Content && !s.readContent {
			continue
		}
		if !current(note.Path) || s.Files[note.Path].SHA != note.SHA {
			obsolete++
			continue
		}
		basis, found := bases[note.Path]
		if !found {
			basis = s.basis(graph, note.Path)
			bases[note.Path] = basis
		}
		if note.Basis != basis {
			obsolete++
			if len(recheck) < 16 {
				recheck[note.Path] = "依赖已变化或未记录，请重新核对"
			}
			continue
		}
		if prev, ok := byPath[note.Path]; ok && prev.Author != note.Author && prev.Conclusion != note.Conclusion {
			conflicts[note.Path] = "保留两份记录，先核对当前构建入口，再做一次仅覆盖这条路径的最小运行验证"
		}
		byPath[note.Path] = note
		notes = append(notes, note)
	}
	for _, note := range notes {
		delete(recheck, note.Path)
	}
	return map[string]any{"project": s.Project, "revision": s.Revision, "indexed_at": s.Updated, "structure_count": len(names), "listed": s.Listed, "pending": len(s.Pending), "limited": s.Limited, "skipped": s.Skipped, "unread": s.Unread, "files": rows, "manifest_entries": entries, "unresolved": stale, "renamed": renamed, "evidence": notes, "stale_evidence": obsolete, "recheck": recheck, "needs_check": conflicts, "scope": "静态结构候选。旧链接、条件分支与转述均待验证。以 verify 核对版本，运行结果须另附实证。"}
}

// Use the same source checks and configuration references for scans and individual edit receipts.
func (s *surveyIndex) refreshSurveyFile(root *os.Root, name string) (string, error) {
	f, body, err := surveyRead(root, name, s.Files[name])
	delete(s.ConfigRefs, name)
	delete(s.Invalid, name)
	if err != nil {
		delete(s.Files, name)
		return "", err
	}
	s.Files[name] = f
	if strings.EqualFold(path.Ext(name), ".json") {
		refs := projectcog.JSONReferences(name, body, func(p string) bool { return surveyAllowed(p) && surveySource(p) })
		if len(refs) > 0 {
			if s.ConfigRefs == nil {
				s.ConfigRefs = map[string][]string{}
			}
			for _, ref := range refs {
				s.ConfigRefs[name] = append(s.ConfigRefs[name], portableHash("ref", s.Token, ref))
			}
		}
	}
	if s.Previous[name] == f.SHA {
		delete(s.Previous, name)
	}
	return f.SHA, nil
}
