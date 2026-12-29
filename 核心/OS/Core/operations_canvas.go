package CORE

// AI-CHAIN: operations.canvas -> core.rpc | Orin and the manual editor share one revisioned canvas. | operations | operations.canvas

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

type opsWidget struct {
	Module   *opsModule  `json:"module,omitempty"`
	Binding  *opsBinding `json:"binding,omitempty"`
	Ref      string      `json:"ref,omitempty"`
	Previous string      `json:"previous,omitempty"`
	Pending  *opsPending `json:"pending,omitempty"`
	ID       string      `json:"id,omitempty"`
	Kind     string      `json:"kind"`
	Title    string      `json:"title"`
	Accent   string      `json:"accent,omitempty"`
	Source   string      `json:"source,omitempty"`
	Value    *float64    `json:"value,omitempty"`
	Goal     *float64    `json:"goal,omitempty"`
	Wide     bool        `json:"wide,omitempty"`
	Unit     string      `json:"unit,omitempty"`
	Note     string      `json:"note,omitempty"`
	Series   []float64   `json:"series,omitempty"`
	Labels   []string    `json:"labels,omitempty"`
}
type opsSample struct {
	At     int64    `json:"at"`
	CPU    *float64 `json:"cpu"`
	Memory *float64 `json:"memory"`
	Disk   *float64 `json:"disk"`
}
type opsProject struct {
	ID      string      `json:"id"`
	Name    string      `json:"name"`
	X       int         `json:"x"`
	Y       int         `json:"y"`
	Widgets []opsWidget `json:"widgets"`
	Server  string      `json:"server,omitempty"`
	Bound   bool        `json:"bound,omitempty"`
	Sample  *opsSample  `json:"sample,omitempty"`
	History []opsSample `json:"history,omitempty"`
}
type opsBoard struct {
	Version  int          `json:"version"`
	Revision int          `json:"revision"`
	Projects []opsProject `json:"projects"`
}
type opsRequest struct {
	Draft       string     `json:"draft,omitempty"`
	IncludeRows bool       `json:"include_rows,omitempty"`
	ActionID    string     `json:"action_id,omitempty"`
	Row         *int       `json:"row,omitempty"`
	Rows        [][]string `json:"rows,omitempty"`
	Action      string     `json:"action"`
	Revision    *int       `json:"revision,omitempty"`
	Project     string     `json:"project_id,omitempty"`
	Widget      string     `json:"widget_id,omitempty"`
	Name        string     `json:"name,omitempty"`
	X           *int       `json:"x,omitempty"`
	Y           *int       `json:"y,omitempty"`
	Index       *int       `json:"index,omitempty"`
	Spec        *opsWidget `json:"spec,omitempty"`
	Server      string     `json:"server,omitempty"`
	Sample      *opsSample `json:"sample,omitempty"`
}

var opsMu sync.Mutex
var opsKey = regexp.MustCompile("^[a-zA-Z0-9_-]{1,80}$")
var opsKinds = []string{"new_api", "groups", "server", "metric", "trend", "bars", "list", "note", "module"}
var opsSources = []string{"manual", "requests", "credits", "cache", "errors", "cpu", "memory", "disk"}
var opsAccents = []string{"mint", "blue", "amber", "lilac", "rose"}
var opsCommands = []string{"read", "add_project", "update_project", "add_widget", "update_widget", "move_widget", "remove_widget", "run_action", "replace_rows", "read_rows", "undo_module", "publish_module", "setup_server", "tool_guide"}

func opsID() string { var id [10]byte; rand.Read(id[:]); return hex.EncodeToString(id[:]) }
func opsDefault() opsBoard {
	return opsBoard{Version: 1, Projects: []opsProject{{ID: "new-api", Name: "NEW API 运营", Widgets: []opsWidget{
		{ID: "overview", Kind: "new_api", Title: "业务概览"},
		{ID: "host", Kind: "server", Title: "服务器"},
		{ID: "traffic", Kind: "trend", Title: "请求趋势", Source: "requests", Accent: "blue"},
		{ID: "channels", Kind: "groups", Title: "渠道与毛利"},
	}}}}
}
func opsText(s string, n int) bool {
	return utf8.RuneCountInString(s) <= n && strings.IndexFunc(s, func(r rune) bool { return (unicode.IsControl(r) && r != '\n') || r == '\u202e' }) < 0
}
func opsWithin(x int) bool  { return x >= -100000 && x <= 100000 }
func opsNum(x float64) bool { return x >= -1e16 && x <= 1e16 }
func (w *opsWidget) validate() error {
	w.Title = strings.TrimSpace(w.Title)
	if w.Kind == "module" {
		if e := w.Module.validate(); e != nil {
			return e
		}
		if w.Previous != "" && !opsDigest.MatchString(w.Previous) {
			return errors.New("历史版本无效")
		}
	} else if w.Module != nil || w.Ref != "" || w.Previous != "" {
		return errors.New("请选择自定义区块")
	}
	if w.Binding != nil && (!slices.Contains([]string{"metric", "trend", "bars"}, w.Kind) || w.Source != "" || w.Value != nil || len(w.Series) > 0 || len(w.Labels) > 0) {
		return errors.New("关联数据只用于指标或图表，不能同时设置手填值")
	}
	if !slices.Contains(opsKinds, w.Kind) || w.Title == "" || !opsText(w.Title, 48) || strings.Contains(w.Title, "\n") {
		return errors.New("请核对区块类型和名称")
	}
	if w.Accent != "" && !slices.Contains(opsAccents, w.Accent) || w.Source != "" && !slices.Contains(opsSources, w.Source) {
		return errors.New("配色或数据源无效")
	}
	if w.Value != nil && !opsNum(*w.Value) || w.Goal != nil && (*w.Goal <= 0 || !opsNum(*w.Goal)) {
		return errors.New("数值或目标无效")
	}
	if !opsText(w.Note, 800) || !opsText(w.Unit, 12) || len(w.Series) > 120 || len(w.Labels) > 120 {
		return errors.New("区块数据过长")
	}
	for _, v := range w.Series {
		if !opsNum(v) {
			return errors.New("图表数值超出范围")
		}
	}
	for _, s := range w.Labels {
		if !opsText(s, 72) {
			return errors.New("标签过长")
		}
	}
	if w.Kind == "list" && len(w.Labels) == 0 {
		return errors.New("请填写列表项目")
	}
	if w.Kind == "note" && strings.TrimSpace(w.Note) == "" {
		return errors.New("请填写便签内容")
	}
	if w.Kind == "trend" || w.Kind == "bars" {
		if w.Binding != nil {
			return nil
		}
		if w.Source == "" || w.Source == "manual" {
			if len(w.Series) == 0 || len(w.Labels) != 0 && len(w.Labels) != len(w.Series) {
				return errors.New("图表需要数值，标签数量须与数值一致")
			}
		} else if w.Source != "requests" {
			return errors.New("趋势数据可选手填数列或请求趋势")
		}
	}
	return nil
}
func (b *opsBoard) validate() error {
	if b.Version != 1 || b.Revision < 0 || len(b.Projects) > 32 || b.Projects == nil {
		return errors.New("画布版本或区域数量无效")
	}
	ids := map[string]bool{}
	names := map[string]bool{}
	for i := range b.Projects {
		p := &b.Projects[i]
		p.Name = strings.TrimSpace(p.Name)
		if p.Name == "" || !opsText(p.Name, 48) || strings.Contains(p.Name, "\n") || names[strings.ToLower(p.Name)] {
			return errors.New("请为每个区域填写不同的名称，最多 48 字")
		}
		names[strings.ToLower(p.Name)] = true
		if !opsKey.MatchString(p.ID) || ids[p.ID] || !opsWithin(p.X) || !opsWithin(p.Y) || p.Widgets == nil || len(p.Widgets) > 32 {
			return errors.New("位置或区块数量超出范围")
		}
		ids[p.ID] = true
		if p.Server != "" && !opsKey.MatchString(p.Server) {
			return errors.New("服务器编号无效")
		}
		if s := p.Sample; s != nil {
			if p.Server == "" || s.At <= 0 || s.At > time.Now().UnixMilli()+120000 {
				return errors.New("探针时间或来源无效")
			}
			for _, v := range []*float64{s.CPU, s.Memory, s.Disk} {
				if v != nil && (*v < 0 || *v > 100) {
					return errors.New("探针数据无效")
				}
			}
		}
		if err := p.checkSamples(); err != nil {
			return err
		}
		for j := range p.Widgets {
			w := &p.Widgets[j]
			if !opsKey.MatchString(w.ID) || ids[w.ID] {
				return errors.New("区块编号重复或无效")
			}
			ids[w.ID] = true
			if err := w.validate(); err != nil {
				return err
			}
		}
		if err := p.validateBindings(); err != nil {
			return err
		}
	}
	return nil
}
func (b *opsBoard) change(r opsRequest, desktop bool) error {
	if r.Revision == nil || *r.Revision != b.Revision {
		return errors.New("画布已更新，请重读后再修改")
	}
	if !desktop && (r.Server != "" || r.Sample != nil || !slices.Contains(opsCommands, r.Action)) {
		return errors.New("此操作需要用户在画布上完成")
	}
	if (r.X == nil) != (r.Y == nil) {
		return errors.New("请同时指定 x 和 y")
	}
	if r.Action == "add_project" {
		// Place a new area to the right of the existing ones unless given a position.
		x, y := 0, 0
		for _, q := range b.Projects {
			x = max(x, q.X+1050)
		}
		if r.X != nil {
			x, y = *r.X, *r.Y
		}
		b.Projects = append(b.Projects, opsProject{ID: opsID(), Name: r.Name, X: x, Y: y, Widgets: []opsWidget{}})
		return b.validate()
	}
	i := slices.IndexFunc(b.Projects, func(p opsProject) bool { return p.ID == r.Project })
	if i < 0 {
		return errors.New("找不到运营区域，请重新读取画布")
	}
	p := &b.Projects[i]
	pos := slices.IndexFunc(p.Widgets, func(w opsWidget) bool { return w.ID == r.Widget })
	switch r.Action {
	case "update_project":
		if r.Name == "" && r.X == nil {
			return errors.New("请填写名称或位置")
		}
		if r.Name != "" {
			p.Name = r.Name
		}
		if r.X != nil {
			p.X, p.Y = *r.X, *r.Y
		}
	case "remove_project":
		b.Projects = slices.Delete(b.Projects, i, i+1)
	case "setup_server":
		if err := p.setupServer(); err != nil {
			return err
		}
	case "bind_server":
		for j := range p.Widgets {
			if p.Widgets[j].Kind == "server" {
				p.Widgets[j].Pending = nil
			}
		}
		if p.Server != r.Server {
			p.Server = r.Server
			p.Sample = nil
			p.History = nil
		}
	case "sample":
		if p.Server == "" || p.Server != r.Server || r.Sample == nil {
			return errors.New("服务器已变动")
		}
		if err := p.recordSample(r.Sample); err != nil {
			return err
		}
	case "replace_rows", "run_action", "resolve_action":
		if pos < 0 {
			return errors.New("找不到目标区块")
		}
		w := &p.Widgets[pos]
		if r.Action == "run_action" {
			if w.Kind == "server" && p.Server == "" && r.ActionID == "sample" {
				r.ActionID = "attach"
			}
			if err := w.runAction(r); err != nil {
				return err
			}
		} else if r.Action == "resolve_action" {
			if !desktop || w.Pending == nil || r.ActionID != w.Pending.Action {
				return errors.New("待处理请求已变更")
			}
			w.Pending = nil
		} else {
			if w.Module == nil || r.Rows == nil || w.Pending != nil {
				return errors.New("请检查区块、数据行和待确认操作")
			}
			w.Module.Rows = r.Rows
		}
	case "add_widget", "update_widget":
		if r.Spec == nil || r.Spec.ID != "" || r.Spec.Ref != "" || r.Spec.Previous != "" || r.Spec.Pending != nil {
			return errors.New("请提供区块规格，编号由画布分配")
		}
		w := *r.Spec
		if r.Action == "add_widget" {
			w.ID = opsID()
			p.Widgets = append(p.Widgets, w)
		} else {
			if pos < 0 {
				return errors.New("找不到区块")
			}
			old := p.Widgets[pos]
			if old.Pending != nil {
				return errors.New("请先处理待确认操作")
			}
			if old.Module != nil && w.Module != nil {
				if w.Module.Rows == nil {
					if !slices.Equal(w.Module.Columns, old.Module.Columns) {
						return errors.New("变更列时请同时提交对应数据")
					}
					w.Module.Rows = old.Module.Rows
				}
				w.Ref, w.Previous = old.Ref, old.Previous
			}
			w.ID = r.Widget
			p.Widgets[pos] = w
		}
	case "move_widget":
		if pos < 0 || r.Index == nil || *r.Index < 0 || *r.Index >= len(p.Widgets) {
			return errors.New("区块位置无效")
		}
		w := p.Widgets[pos]
		p.Widgets = slices.Delete(p.Widgets, pos, pos+1)
		p.Widgets = slices.Insert(p.Widgets, *r.Index, w)
	case "remove_widget":
		if pos < 0 {
			return errors.New("找不到区块")
		}
		p.Widgets = slices.Delete(p.Widgets, pos, pos+1)
	default:
		return errors.New("无法识别的画布动作")
	}
	return b.validate()
}
func opsDecode(raw []byte, target any) error {
	d := json.NewDecoder(bytes.NewReader(raw))
	d.DisallowUnknownFields()
	if d.Decode(target) != nil || d.Decode(new(any)) != io.EOF {
		return errors.New("画布内容格式不正确")
	}
	return nil
}

// Limit the tool's New API projection to numeric aggregates. The full local
// snapshot stays in the existing desktop reader, never in the conversation.
func opsSummary(root string) any {
	path := filepath.Join(root, "new-api.json")
	if storage.CheckProfilePath(path) != nil {
		return nil
	}
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() || storage.IsRedirectedEntry(path, info) || info.Size() > 128<<10 {
		return nil
	}
	f, err := privatefile.OpenSnapshot(path)
	if err != nil {
		return nil
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || !st.Mode().IsRegular() || !os.SameFile(info, st) || st.Size() > 128<<10 {
		return nil
	}
	var v struct {
		Name       string
		At, Quoted int64
		Partial    bool
		Groups     []struct {
			Requests, Failures, Cache int64
			Credits                   float64
			Buckets                   []int64
		}
	}
	data, e := io.ReadAll(io.LimitReader(f, 128<<10+1))
	if e != nil || len(data) > 128<<10 || json.Unmarshal(data, &v) != nil || v.Name != "New API" || v.At < 1 || v.At > time.Now().Unix()+120 || v.Quoted > v.At+120 || len(v.Groups) < 1 || len(v.Groups) > 32 {
		return nil
	}
	var requests, failures, cache int64
	var credits float64
	for _, g := range v.Groups {
		if len(g.Buckets) != 8 || g.Requests < 0 || g.Requests > 1e14 || g.Cache < 0 || g.Cache > 1e14 || g.Failures < 0 || g.Failures > 1e14 || g.Credits < 0 || g.Credits > 1e14 {
			return nil
		}
		var sum int64
		for _, n := range g.Buckets {
			if n < 0 || n > 1e14 {
				return nil
			}
			sum += n
		}
		if sum != g.Requests {
			return nil
		}
		requests += g.Requests
		failures += g.Failures
		cache += g.Cache
		credits += g.Credits
	}
	return map[string]any{"at": v.At, "quoted": v.Quoted, "partial": v.Partial, "requests": requests, "credits": credits, "errors": failures, "cache": cache}
}
func operationsCanvas(ctx context.Context, config string, args json.RawMessage, desktop bool, check func() error) (any, error) {
	var r opsRequest
	if (!desktop && len(args) > 65536) || len(args) > 800<<10 || opsDecode(args, &r) != nil {
		return nil, errors.New("请核对运营画布参数")
	}
	opsMu.Lock()
	defer opsMu.Unlock()
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if !desktop && check == nil {
		return nil, errors.New("运营授权不可用")
	}
	if check != nil {
		if e := check(); e != nil {
			return nil, e
		}
	}
	if r.Action == "tool_guide" {
		if desktop {
			return nil, errors.New("请在运营会话内查阅工具说明")
		}
		return opsGuide(ctx, r.Name)
	}
	legacy, err := storage.Root(DataDir(config), "operations")
	if err != nil {
		return nil, errors.New("运营资料归属无效")
	}
	root, err := opsRoot(config)
	if err != nil {
		return nil, errors.New("运营成果目录不可用")
	}
	b, sourceRoot, err := opsLoadBoard(config, root, legacy)
	if err != nil {
		return nil, err
	}
	if r.Action == "read" && desktop && r.Revision != nil && *r.Revision == b.Revision {
		return map[string]any{"ok": true, "unchanged": true}, nil
	}
	if err = opsHydrate(sourceRoot, &b); err != nil {
		return nil, err
	}
	publishing := r.Action == "publish_module"
	valid := func() error {
		if err := ctx.Err(); err != nil {
			return err
		}
		if publishing && !toolAllowed(ctx, "read_file") {
			return errors.New("文件读取授权已改变")
		}
		if check != nil {
			return check()
		}
		return nil
	}
	if publishing {
		if desktop || !toolAllowed(ctx, "read_file") {
			return nil, errors.New("从项目发布需要运营会话和文件读取授权")
		}
		r, err = opsFromDraft(root, &b, r)
		if err != nil {
			return nil, err
		}
	}
	if r.Action == "read_rows" {
		if e := valid(); e != nil {
			return nil, e
		}
		return opsReadRows(&b, r)
	}
	// A new panel and its pending user choice share one revision and one commit.
	// Existing project names never switch the target implicitly.
	newPanel := r.Action == "setup_server" && r.Project == ""
	if r.Action == "setup_server" && r.Project != "" && r.Name != "" {
		return nil, errors.New("已有项目传 project_id，新建项目只传 name")
	}
	if newPanel {
		if r.Name == "" {
			return nil, errors.New("请先读取画布，指定项目或填写新项目名称")
		}
		create := r
		create.Action = "add_project"
		if e := b.change(create, desktop); e != nil {
			return nil, e
		}
		r.Project = b.Projects[len(b.Projects)-1].ID
	}
	if r.Action != "read" {
		if r.Action == "undo_module" {
			if err := opsUndo(sourceRoot, &b, r); err != nil {
				return nil, err
			}
		} else if e := b.change(r, desktop); e != nil {
			return nil, e
		}
		b.Revision++
		if e := valid(); e != nil {
			return nil, e
		}
		if e := opsPersist(root, sourceRoot, &b, valid); e != nil {
			return nil, errors.New("画布未保存，请检查目录权限、数据量或授权")
		}
	}
	// Scope after persistence so a partial read or receipt can never replace the board.
	if !desktop && r.Project != "" && r.Action != "remove_project" && r.Action != "add_project" {
		idx := slices.IndexFunc(b.Projects, func(p opsProject) bool { return p.ID == r.Project })
		if idx < 0 {
			return nil, errors.New("找不到运营区域，请重新读取画布")
		}
		b.Projects = b.Projects[idx : idx+1 : idx+1]
	}
	out := map[string]any{"ok": true, "board": &b}
	if r.Action == "add_project" || newPanel {
		out["project_id"] = b.Projects[len(b.Projects)-1].ID
	}
	if r.Project != "" && opsKey.MatchString(r.Project) && !desktop {
		out["project_dir"] = "p-" + r.Project
	} else if r.Action == "add_project" && !desktop {
		out["project_dir"] = "p-" + b.Projects[len(b.Projects)-1].ID
	}
	if desktop {
		out["directory"] = root
	}
	for i := range b.Projects {
		p := &b.Projects[i]
		p.Bound = p.Server != ""
		if !desktop {
			p.Server = ""
			p.History = nil
			if p.ID == r.Project && (r.Action == "setup_server" || r.Action == "run_action") {
				for _, w := range p.Widgets {
					if w.Kind == "server" && w.Pending != nil && (r.Action == "setup_server" || w.ID == r.Widget) {
						out["pending"] = w.Pending.Action
						out["widget_id"] = w.ID
						out["requires_user"] = true
						break
					}
				}
			}
		}
	}
	if !desktop {
		if r.Action == "read" && (r.Project == "" || opsNeedsSnapshot(b)) {
			if summary := opsSummary(legacy); summary != nil {
				out["new_api"] = summary
			}
		}
		if e := valid(); e != nil {
			return nil, e
		}
		// Never send raw business rows during discovery. A targeted read_rows is paged.
		for i := range b.Projects {
			p := &b.Projects[i]
			for j := range p.Widgets {
				w := &p.Widgets[j]
				if w.Module != nil {
					w.Module.Rows = nil
					if r.Widget != w.ID || r.Action != "read" {
						w.Module.HTML = ""
					}
				}
			}
		}
		if len(rawJSON(b)) > 32000 || r.Action != "read" {
			// Keep each receipt small. Selecting a project or widget restores its details.
			for i := range b.Projects {
				p := &b.Projects[i]
				if p.ID != r.Project {
					p.Widgets = nil
					continue
				}
				if r.Action == "add_widget" {
					out["widget_id"] = p.Widgets[len(p.Widgets)-1].ID
				}
				for j, w := range p.Widgets {
					if r.Widget != "" && r.Widget == w.ID && r.Action == "read" {
						continue
					}
					p.Widgets[j] = opsWidget{ID: w.ID, Title: w.Title, Kind: w.Kind, Source: w.Source, Pending: w.Pending, Binding: w.Binding}
				}
			}
			out["summary"] = true
		}
	}
	return out, nil
}

func executeOperationsCanvas(ctx context.Context, call ToolCall) ToolboxResult {
	r := ToolboxResult{Package: "aieyra.operations", State: "failed", Description: "Orin · 运营画布"}
	fail := func(s string) ToolboxResult { r.Error = &ShellError{Code: "operations_canvas", Message: s}; return r }
	p, ok := ctx.Value(programAgentContextKey{}).(programAgentContext)
	if !ok || p.program != "operations" || p.manager == nil {
		return fail("需要运营会话")
	}
	check := func() error {
		if !toolAllowed(ctx, "operations_canvas") || p.manager.installedProgramAvailable(ctx, p.program) != nil || p.valid(ctx) != nil {
			return fmt.Errorf("运营会话已停止或授权已改变")
		}
		return nil
	}
	data, err := operationsCanvas(ctx, p.manager.config, json.RawMessage(call.Function.Arguments), false, check)
	if err != nil {
		return fail(err.Error())
	}
	r.OK, r.State, r.Data = true, "completed", rawJSON(data)
	if info, ok := data.(map[string]any); ok && info["requires_user"] == true {
		r.Output = "等待用户确认，远程操作尚未执行。"
	}
	return r
}
