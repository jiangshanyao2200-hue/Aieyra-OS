// AI-CHAIN: code.canvas -> core.rpc | Desktop editing reuses the current project map grant without conferring write access on project_map. | partners | partners.navigation
package CORE

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/CORE/projectcog"
)

type codeDocumentDependency struct {
	Path string `json:"path"`
	SHA  string `json:"sha256"`
}

type codeDocumentRequest struct {
	Action       string                   `json:"action"`
	Project      string                   `json:"project_id"`
	Binding      string                   `json:"binding"`
	Path         string                   `json:"path"`
	ExpectedSHA  string                   `json:"expected_sha"`
	Reference    string                   `json:"reference"`
	Query        string                   `json:"query"`
	Cursor       string                   `json:"cursor"`
	Ranked       bool                     `json:"ranked"`
	Version      string                   `json:"version"`
	Text         *string                  `json:"text"`
	Buffer       json.RawMessage          `json:"buffer_revision"`
	Dependencies []codeDocumentDependency `json:"dependencies"`
	Preview      string                   `json:"preview_id"`
	Proposal     string                   `json:"proposal_id"`
	Request      string                   `json:"request_id"`
	Approved     bool                     `json:"approved"`
}

type codeDocument struct {
	Path      string `json:"path"`
	Binding   string `json:"binding"`
	Text      string `json:"text"`
	Version   string `json:"version"`
	SHA       string `json:"sha256"`
	Reference string `json:"reference"`
	Editable  bool   `json:"editable"`
	EOL       string `json:"eol"`
	BOM       bool   `json:"bom"`
	mode      fs.FileMode
}

func codeDocumentAllowed(name string) bool {
	return surveyAllowed(name) && surveySource(name) && !projectcog.IsDocument(name) &&
		!strings.EqualFold(path.Ext(name), ".xlsx") && filepath.IsLocal(filepath.FromSlash(name))
}

func codeDocumentDigest(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

// Read through the existing confined root, then check both the handle and
// name again. A shared hardlink is never an editor or excerpt source.
func codeDocumentBytes(root *os.Root, name string) ([]byte, fs.FileMode, string, error) {
	if !codeDocumentAllowed(name) {
		return nil, 0, "", fs.ErrPermission
	}
	f, err := surveyOpen(root, name, false)
	if err != nil {
		return nil, 0, "", fs.ErrPermission
	}
	defer f.Close()
	before, err := f.Stat()
	if err != nil {
		return nil, 0, "", fs.ErrPermission
	}
	id, ok := codeDocumentIdentity(f)
	if !ok {
		return nil, 0, "", fs.ErrPermission
	}
	data, err := io.ReadAll(io.LimitReader(f, surveyMaxSize+1))
	if err != nil || len(data) > surveyMaxSize || !utf8.Valid(data) || bytes.IndexByte(data, 0) >= 0 {
		return nil, 0, "", fs.ErrInvalid
	}
	after, err := root.Lstat(filepath.FromSlash(name))
	current, ok := codeDocumentIdentity(f)
	if err != nil || !ok || current != id || !after.Mode().IsRegular() || !os.SameFile(before, after) ||
		!after.ModTime().Equal(before.ModTime()) || before.Size() != after.Size() || int64(len(data)) != after.Size() || before.Mode() != after.Mode() {
		return nil, 0, "", fs.ErrInvalid
	}
	stamp := fmt.Sprintf("%s/%d/%o", id, after.ModTime().UnixNano(), after.Mode())
	return data, after.Mode(), stamp, nil
}

func (s surveyIndex) codeDocument(root *os.Root, name string) (codeDocument, error) {
	return s.readCodeVersion(root, name, false)
}

// Explicit "compare with disk" reads may reopen a known but stale entry.
// Search hits, proposals, dependency reads and saves must still match the
// indexed version and can never refresh their own validation baseline.
func (s surveyIndex) readCodeVersion(root *os.Root, name string, recheck bool) (codeDocument, error) {
	var d codeDocument
	if !s.readContent || s.Files[name].SHA == "" || !recheck && !s.current(name) || !codeDocumentAllowed(name) {
		return d, fmt.Errorf("请选择当前已索引并授权的普通文本文件")
	}
	data, mode, stamp, err := codeDocumentBytes(root, name)
	if err != nil {
		return d, fmt.Errorf("无法读取该文件，请核对文件类型、链接、大小与编码")
	}
	sha := codeDocumentDigest(data)
	if !recheck && sha != s.Files[name].SHA {
		return d, fmt.Errorf("文件已在外部改变，请保留草稿并重新索引")
	}
	d = codeDocument{Path: name, Binding: s.binding, SHA: sha, Reference: s.sourceReference(name, sha),
		Version: portableHash("code-document-v1", s.binding, name, sha, stamp), EOL: "LF", Editable: mode.Perm()&0222 != 0, mode: mode}
	text := string(data)
	d.BOM = strings.HasPrefix(text, "\uFEFF")
	text = strings.TrimPrefix(text, "\uFEFF")
	d.Text = strings.ReplaceAll(text, "\r\n", "\n")
	if strings.Contains(text, "\r\n") {
		d.EOL = "CRLF"
	}
	if strings.Contains(d.Text, "\r") || d.EOL == "CRLF" && strings.Count(text, "\r\n") != strings.Count(text, "\n") {
		d.Editable = false
		d.EOL = "mixed"
	}
	return d, nil
}

// The visible editor uses LF offsets. Restore the original representation
// only at the commit boundary and keep the file inside the map's size limit.
func (d codeDocument) encode(text string) ([]byte, error) {
	if !d.Editable || !utf8.ValidString(text) || strings.ContainsAny(text, "\x00\r") || strings.HasPrefix(text, "\uFEFF") {
		return nil, fmt.Errorf("文件只读或包含无法无损保存的字符，请保留草稿")
	}
	if text == d.Text {
		return nil, fmt.Errorf("文件内容未变化")
	}
	if d.EOL == "CRLF" {
		text = strings.ReplaceAll(text, "\n", "\r\n")
	}
	if d.BOM {
		text = "\uFEFF" + text
	}
	if len(text) > surveyMaxSize {
		return nil, fmt.Errorf("保存后超过 512 KiB 地图限制，请保留草稿")
	}
	return []byte(text), nil
}

func (s surveyIndex) codeList(ctx context.Context, a codeDocumentRequest) (any, error) {
	query := strings.ToLower(strings.TrimSpace(a.Query))
	if len(query) > 128 || len(a.Cursor) > 96 {
		return nil, fmt.Errorf("请缩短文件名或更新游标")
	}
	c := researchCoverage{Scope: "structure", IndexedAt: s.Updated, Revision: s.Revision, Indexed: s.visitedCurrent(),
		Pending: len(s.Pending), Unread: s.Unread, Limited: s.Limited, Changed: len(s.Invalid), Skipped: s.Skipped}
	names := make([]string, 0, len(s.Files))
	for name := range s.Files {
		if !s.current(name) {
			continue
		}
		if !codeDocumentAllowed(name) {
			c.Skipped++
			continue
		}
		if strings.Contains(strings.ToLower(name), query) {
			names = append(names, name)
		}
	}
	slices.Sort(names)
	c.Candidates = len(names)
	cursor := func(offset int) string {
		return fmt.Sprintf("%d.%s", offset, portableHash("code-list", s.binding, query, fmt.Sprint(s.Revision), fmt.Sprint(offset)))
	}
	start := 0
	if a.Cursor != "" {
		if _, err := fmt.Sscanf(a.Cursor, "%d.", &start); err != nil || start < 1 || start >= len(names) || a.Cursor != cursor(start) {
			return nil, fmt.Errorf("文件列表已变化，请从第一页重新读取")
		}
	}
	end := min(start+60, len(names))
	files := make([]researchMatch, 0, end-start)
	for _, name := range names[start:end] {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		sha := s.Files[name].SHA
		files = append(files, researchMatch{Path: name, SHA: sha, Kind: researchKind(name), Reference: s.sourceReference(name, sha), Matched: "path"})
	}
	c.Scanned = len(files)
	if end < len(names) {
		c.Truncated = true
		c.Cursor = cursor(end)
	}
	return map[string]any{"binding": s.binding, "files": files, "cursor": c.Cursor, "total": len(names), "coverage": c}, nil
}

func (s surveyIndex) codeSearch(ctx context.Context, a codeDocumentRequest) (any, error) {
	query := strings.TrimSpace(a.Query)
	if query == "" || len(query) > 128 || len(a.Cursor) > 96 {
		return nil, fmt.Errorf("请输入 1 至 128 字节的检索词并核对游标")
	}
	// One representative per file. Keep exactly the same probe ranking,
	// coverage and cursor checks as the paired program sessions.
	for name := range s.Files {
		if !codeDocumentAllowed(name) {
			delete(s.Files, name)
			s.Skipped++
		}
	}
	result, err := s.probe(ctx, navigationRequest{document: true, Action: "probe", ResearchOptions: ResearchOptions{
		Terms: []string{query}, Snippets: true, Ranked: a.Ranked, Budget: 11 << 10, Cursor: a.Cursor,
	}})
	if err != nil {
		return nil, err
	}
	page := result.(researchPage)
	return map[string]any{"binding": s.binding, "matches": page.Matches, "coverage": page.Coverage, "cursor": page.Coverage.Cursor}, nil
}

func documentCurrent(ctx context.Context, dir string, g navigationGrant) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	now, ok := navigationLoad(dir, g.Project)
	if !ok || !now.ReadContent || now != g {
		return fmt.Errorf("正文授权已撤回或项目关联已改变")
	}
	return nil
}

func (h *WorkspaceHost) projectDocument(ctx context.Context, raw json.RawMessage) (any, error) {
	var a codeDocumentRequest
	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.DisallowUnknownFields()
	if len(raw) > 4<<20 || !utf8.Valid(raw) || decoder.Decode(&a) != nil || a.Project == "" || a.Binding == "" ||
		len(a.Dependencies) > 32 || len(a.Buffer) > 128 {
		return nil, fmt.Errorf("文档参数无效，请从当前项目重新打开")
	}
	dir := navigationDir(h.config, a.Project)
	unlock := navigationLock(dir)
	defer func() {
		if unlock != nil {
			unlock()
		}
	}()
	g, ok := navigationLoad(dir, a.Project)
	if !ok || !g.ReadContent || navigationBinding(g) != a.Binding {
		return nil, fmt.Errorf("正文未授权或项目已切换，请重新打开文件")
	}
	s, err := navigationIndex(dir, g)
	if err != nil {
		return nil, err
	}
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	switch a.Action {
	case "document_read", "document_search", "document_list":
		// Revocation must not wait behind a slow disk or an entire search.
		unlock()
		unlock = nil
		var result any
		if a.Action == "document_list" {
			result, err = s.codeList(ctx, a)
		} else if a.Action == "document_search" {
			result, err = s.codeSearch(ctx, a)
		} else {
			root, e := s.openRoot()
			if e != nil {
				return nil, fmt.Errorf("项目目录不可用")
			}
			defer root.Close()
			doc, e := s.readCodeVersion(root, a.Path, a.ExpectedSHA == "" && a.Reference == "")
			if e != nil {
				return nil, e
			}
			if a.ExpectedSHA != "" && doc.SHA != a.ExpectedSHA || a.Reference != "" && a.Reference != doc.Reference {
				return nil, fmt.Errorf("命中位置已过期，请重新查找")
			}
			result = doc
		}
		if err != nil {
			return nil, err
		}
		unlock = navigationLock(dir)
		if err = documentCurrent(ctx, dir, g); err != nil {
			return nil, err
		}
		latest, e := navigationIndex(dir, g)
		if e != nil || latest.Revision != s.Revision {
			return nil, fmt.Errorf("项目地图已更新，请重新查询")
		}
		if d, ok := result.(codeDocument); ok && (!latest.current(d.Path) || latest.Files[d.Path].SHA != d.SHA) {
			if a.ExpectedSHA != "" || a.Reference != "" {
				return nil, fmt.Errorf("文件已变化，请重新选择入口")
			}
			root, e := latest.openRoot()
			if e != nil {
				return nil, fmt.Errorf("项目目录不可用")
			}
			defer root.Close()
			sha, e := latest.refreshSurveyFile(root, d.Path)
			if e != nil || sha != d.SHA {
				return nil, fmt.Errorf("文件正在变化，请稍后核对")
			}
			check, e := latest.codeDocument(root, d.Path)
			if e != nil || check.Version != d.Version {
				return nil, fmt.Errorf("磁盘版本已改变，请重新核对")
			}
			if e = documentCurrent(ctx, dir, g); e != nil {
				return nil, e
			}
			latest.Revision++
			latest.Updated = time.Now().UTC().Format(time.RFC3339Nano)
			if navigationSave(dir, latest) != nil {
				return nil, fmt.Errorf("地图更新失败，请保留草稿")
			}
		}
		return result, nil
	case "document_receipt":
		return s.inspectDocumentReceipt(ctx, dir, g, a)
	case "document_preview", "document_apply":
		return s.reviewDocument(ctx, dir, g, a)
	case "document_proposal", "document_proposal_discard":
		return s.pendingDocumentProposal(ctx, dir, g, a)
	default:
		return nil, fmt.Errorf("不支持该文档操作")
	}
}
