package CORE

// AI-CHAIN: operations.canvas -> core.rpc | One bounded contract for Orin and the user's canvas controls.
import (
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

const opsMaxData = 512 << 10

type opsModule struct {
	Columns []string    `json:"columns"`
	Rows    [][]string  `json:"rows,omitempty"`
	HTML    string      `json:"html,omitempty"`
	Actions []opsAction `json:"actions,omitempty"`
	Feed    *opsFeed    `json:"feed,omitempty"`
}
type opsFeed struct {
	Name  string   `json:"name"`
	Path  string   `json:"path,omitempty"`
	Keys  []string `json:"keys"`
	Read  string   `json:"read,omitempty"`
	Write string   `json:"write,omitempty"`
}
type opsAction struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	Op    string `json:"op"`
	Field string `json:"field,omitempty"`
	Value string `json:"value,omitempty"`
}
type opsPending struct {
	Action string `json:"id"`
	Row    int    `json:"row"`
}
type opsBinding struct {
	Widget string `json:"widget_id"`
	Field  string `json:"field"`
	Label  string `json:"label,omitempty"`
	Reduce string `json:"reduce,omitempty"`
}

var opsField = regexp.MustCompile(`^[\p{L}\p{N}_()（）% .-]{1,48}$`)
var opsSensitive = regexp.MustCompile(`(?i)(密码|密钥|令牌|证件号|身份证|手机号|私钥|password|secret|api[-_ ]?key|token|cookie|authorization|private[-_ ]?key|bearer\s+|-----BEGIN)`)
var opsEndpoint = regexp.MustCompile(`^/[a-zA-Z0-9_./~-]{0,239}$`)
var opsClass = regexp.MustCompile(`^(row|stack|grid|muted|number|good|warn|chip|card|line)( (row|stack|grid|muted|number|good|warn|chip|card|line))*$`)
var opsTemplateTag = regexp.MustCompile(`^(section|article|header|footer|main|div|span|p|small|strong|b|em|i|h2|h3|h4|ul|ol|li|table|thead|tbody|tr|td|th|button|br|hr)$`)
var opsBindingPattern = regexp.MustCompile(`\{\{([^{}]*)\}\}`)

func opsSafeField(s string) bool {
	return opsField.MatchString(s) && strings.TrimSpace(s) == s && !opsSensitive.MatchString(s) && s != "__proto__" && s != "prototype" && s != "constructor"
}
func opsSafePath(s string) bool {
	if len(s) > 200 {
		return false
	}
	for _, p := range strings.Split(s, ".") {
		if p == "" || !opsSafeField(p) {
			return false
		}
	}
	return true
}
func opsURLPart(s string) bool {
	return s == "" || opsEndpoint.MatchString(s) && !strings.Contains(s, "//") && !strings.Contains(s, "..")
}
func (m *opsModule) action(id string) *opsAction {
	for i := range m.Actions {
		if m.Actions[i].ID == id {
			return &m.Actions[i]
		}
	}
	return nil
}
func (m *opsModule) validate() error {
	if m == nil || len(m.Columns) == 0 || len(m.Columns) > 32 || len(m.Rows) > 1000 || len(m.Actions) > 16 || len(rawJSON(m.Rows)) > opsMaxData {
		return errors.New("每个区块支持 1 至 32 列、最多 1000 行、512 KiB 和 16 个操作")
	}
	for i, s := range m.Columns {
		if !opsSafeField(s) || slices.Contains(m.Columns[:i], s) {
			return errors.New("请使用不同的列名并移除敏感字段")
		}
	}
	for i, row := range m.Rows {
		if len(row) != len(m.Columns) {
			return fmt.Errorf("第 %d 行列数不一致", i+1)
		}
		for _, s := range row {
			if !opsText(s, 512) || opsSensitive.MatchString(s) {
				return fmt.Errorf("第 %d 行内容过长或含凭据标记", i+1)
			}
		}
	}
	f := m.Feed
	if f != nil {
		if !opsSafeField(f.Name) || !opsURLPart(f.Read) || !opsURLPart(f.Write) || f.Read == "" && f.Write == "" || len(f.Keys) != len(m.Columns) || f.Path != "" && !opsSafePath(f.Path) {
			return errors.New("平台需要名称、相对接口路径和逐列映射。主机与凭据仅在桌面确认时填写")
		}
		for i, k := range f.Keys {
			if !opsSafePath(k) || slices.Contains(f.Keys[:i], k) {
				return errors.New("平台字段映射无效或重复")
			}
		}
	}
	for i, a := range m.Actions {
		if !opsKey.MatchString(a.ID) || m.action(a.ID) != &m.Actions[i] || a.Label == "" || !opsText(a.Label, 36) || !opsText(a.Value, 512) || opsSensitive.MatchString(a.Value) {
			return errors.New("区块操作编号或文字无效")
		}
		switch a.Op {
		case "add", "set":
			if !slices.Contains(m.Columns, a.Field) {
				return errors.New("操作需要指定已有列")
			}
			if a.Op == "add" {
				if v, e := strconv.ParseFloat(a.Value, 64); e != nil || !opsNum(v) {
					return errors.New("增量必须是有效数字")
				}
			}
		case "refresh", "submit":
			if f == nil || a.Op == "submit" && f.Write == "" || a.Op == "refresh" && f.Read == "" || a.Value != "" || a.Field != "" {
				return errors.New("远程操作需要对应的平台接口")
			}
		default:
			return errors.New("不支持的区块操作")
		}
	}
	return m.validateView()
}

// The renderer rebuilds this subset as native nodes. HTML cannot install
// scripts, fetch URLs, apply global styles, or select another project's data.
func (m *opsModule) validateView() error {
	if strings.TrimSpace(m.HTML) == "" {
		return nil
	}
	if len(m.HTML) > 16384 || opsSensitive.MatchString(m.HTML) {
		return errors.New("HTML 超出 16 KiB 或含凭据标记")
	}
	d := xml.NewDecoder(strings.NewReader("<section>" + m.HTML + "</section>"))
	depth, n, each, button := 0, 0, 0, 0
	invalid := errors.New("请检查 HTML 闭合、样式类、字段与操作。区块仅支持受控标签")
	for {
		tok, e := d.Token()
		if e == io.EOF {
			break
		}
		if e != nil {
			return invalid
		}
		switch t := tok.(type) {
		case xml.StartElement:
			depth++
			n++
			if depth > 12 || n > 180 || t.Name.Space != "" || !opsTemplateTag.MatchString(t.Name.Local) {
				return invalid
			}
			id := ""
			seen := map[string]bool{}
			for _, a := range t.Attr {
				key := a.Name.Local
				if a.Name.Space != "" || seen[key] {
					return invalid
				}
				seen[key] = true
				switch key {
				case "class":
					if len(a.Value) > 80 || !opsClass.MatchString(a.Value) {
						return invalid
					}
				case "data-each":
					if each != 0 || a.Value != "rows" {
						return invalid
					}
					each = depth
				case "data-action":
					if t.Name.Local != "button" {
						return invalid
					}
					id = a.Value
				default:
					return invalid
				}
			}
			if t.Name.Local == "button" {
				a := m.action(id)
				if button != 0 || a == nil || a.Op != "refresh" && each == 0 {
					return invalid
				}
				button = depth
			}
		case xml.EndElement:
			if each == depth {
				each = 0
			}
			if button == depth {
				button = 0
			}
			depth--
		case xml.CharData:
			for _, match := range opsBindingPattern.FindAllStringSubmatch(string(t), -1) {
				key := match[1]
				if key == "count" || key == "page" || key == "row" && each > 0 {
					continue
				}
				field, aggregate := strings.CutPrefix(key, "sum:")
				if !slices.Contains(m.Columns, field) || !aggregate && each == 0 {
					return fmt.Errorf("未找到可用字段 %s", key)
				}
			}
		default:
			return invalid
		}
	}
	return nil
}
func (p *opsProject) validateBindings() error {
	for _, w := range p.Widgets {
		if w.Pending != nil {
			if w.Kind == "server" && ((w.Pending.Action == "sample" && p.Server != "") || (w.Pending.Action == "attach" && p.Server == "")) {
				continue
			}
			if w.Module == nil {
				return errors.New("无效的操作请求")
			}
			a := w.Module.action(w.Pending.Action)
			if a == nil || a.Op != "refresh" && a.Op != "submit" || a.Op == "submit" && (w.Pending.Row < 0 || w.Pending.Row >= len(w.Module.Rows)) {
				return errors.New("操作请求已过期")
			}
		}
		b := w.Binding
		if b == nil {
			continue
		}
		i := slices.IndexFunc(p.Widgets, func(q opsWidget) bool { return q.ID == b.Widget })
		if i < 0 || p.Widgets[i].Module == nil {
			return fmt.Errorf("请先修改「%s」绑定的本项目数据区块", w.Title)
		}
		cols := p.Widgets[i].Module.Columns
		if !slices.Contains(cols, b.Field) || b.Label != "" && !slices.Contains(cols, b.Label) || !slices.Contains([]string{"", "sum", "avg", "count", "last"}, b.Reduce) {
			return fmt.Errorf("请检查「%s」的数据列和统计方式", w.Title)
		}
	}
	return nil
}
func (w *opsWidget) runAction(r opsRequest) error {
	if w.Pending != nil {
		return errors.New("此区块已有待确认操作")
	}
	if w.Kind == "server" && (r.ActionID == "sample" || r.ActionID == "attach") {
		w.Pending = &opsPending{Action: r.ActionID}
		return nil
	}
	m := w.Module
	if m == nil {
		return errors.New("请指定可操作区块")
	}
	a := m.action(r.ActionID)
	if a == nil {
		return errors.New("请使用已登记的操作编号")
	}
	if a.Op == "refresh" {
		w.Pending = &opsPending{Action: a.ID}
		return nil
	}
	if r.Row == nil || *r.Row < 0 || *r.Row >= len(m.Rows) {
		return errors.New("请指定从 0 开始的有效行号")
	}
	if a.Op == "submit" {
		w.Pending = &opsPending{Action: a.ID, Row: *r.Row}
		return nil
	}
	row := m.Rows[*r.Row]
	i := slices.Index(m.Columns, a.Field)
	if i < 0 {
		return errors.New("字段已变化")
	}
	switch a.Op {
	case "set":
		row[i] = a.Value
	case "add":
		v, e := strconv.ParseFloat(row[i], 64)
		n, _ := strconv.ParseFloat(a.Value, 64)
		if e != nil || !opsNum(v+n) {
			return errors.New("原值为空或数值不合法，未更改")
		}
		row[i] = strconv.FormatFloat(v+n, 'f', -1, 64)
	default:
		return errors.New("操作无效")
	}
	return nil
}
