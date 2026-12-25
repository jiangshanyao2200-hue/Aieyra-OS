package CORE

// AI-CHAIN: operations.canvas -> core.rpc | Publish a project-local draft without running it or returning its raw dataset.
import (
	"errors"
	"path/filepath"
	"slices"
	"unicode/utf8"
)

// Convert a draft to an ordinary add/update. The same validation, pending
// action guard, history, and atomic commit apply to both publishing paths.
func opsFromDraft(root string, b *opsBoard, r opsRequest) (opsRequest, error) {
	if r.Revision == nil || *r.Revision != b.Revision {
		return r, errors.New("画布已更新，请重读后再修改")
	}
	if r.Spec != nil || r.Rows != nil || !opsKey.MatchString(r.Project) || !opsKey.MatchString(r.Draft) ||
		!slices.ContainsFunc(b.Projects, func(p opsProject) bool { return p.ID == r.Project }) {
		return r, errors.New("请选择已有项目和草稿编号，编号仅含英文字母、数字、下划线或连字符")
	}
	m := &opsModule{}
	spec := &opsWidget{Kind: "module", Title: r.Name, Module: m, Wide: true}
	r.Action = "add_widget"
	if r.Widget != "" {
		current, e := opsTarget(b, r)
		if e != nil {
			return r, e
		}
		if spec.Title == "" {
			spec.Title = current.Title
		}
		spec.Wide, spec.Accent = current.Wide, current.Accent
		r.Action = "update_widget"
	}
	dir := filepath.Join(root, "项目", "p-"+r.Project, "开发", "d-"+r.Draft)
	meta, e := opsReadFile(filepath.Join(dir, "module.json"), 65536)
	if e != nil || !utf8.Valid(meta) || opsDecode(meta, m) != nil || m.Rows != nil || m.HTML != "" {
		return r, errors.New("请在草稿的 module.json 里只提供 columns、actions 和 feed")
	}
	html, e := opsReadFile(filepath.Join(dir, "view.html"), 16384)
	if e != nil || !utf8.Valid(html) {
		return r, errors.New("请提供 UTF-8 的 view.html，使用默认表格时留空")
	}
	m.HTML = string(html)
	// A lingering local export must never overwrite edits on the canvas.
	if r.IncludeRows {
		rows, e := opsReadFile(filepath.Join(dir, "data.json"), opsMaxData)
		if e != nil || !utf8.Valid(rows) || opsDecode(rows, &m.Rows) != nil || m.Rows == nil {
			return r, errors.New("请检查 data.json，数据需要是按列排列的二维字符串数组")
		}
	}
	r.Spec = spec
	return r, nil
}
