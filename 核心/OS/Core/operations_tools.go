package CORE

// AI-CHAIN: operations.canvas -> core.rpc | Orin tools use the live program permission and the board revision.
import (
	"errors"
	"slices"
)

func opsTarget(b *opsBoard, r opsRequest) (*opsWidget, error) {
	for i := range b.Projects {
		p := &b.Projects[i]
		if p.ID != r.Project {
			continue
		}
		for j := range p.Widgets {
			w := &p.Widgets[j]
			if w.ID == r.Widget && w.Module != nil {
				return w, nil
			}
		}
	}
	return nil, errors.New("项目中找不到指定的数据区块")
}
func opsReadRows(b *opsBoard, r opsRequest) (any, error) {
	w, e := opsTarget(b, r)
	if e != nil {
		return nil, e
	}
	rows := w.Module.Rows
	from := 0
	if r.Index != nil {
		from = *r.Index
	}
	if from < 0 || from > len(rows) {
		return nil, errors.New("起始行超出范围")
	}
	end := from
	for end < len(rows) && end < from+40 && len(rawJSON(rows[from:end+1])) <= 30000 {
		end++
	}
	if end < len(rows) && end == from {
		return nil, errors.New("单行内容过大，请先精简字段")
	}
	return map[string]any{"ok": true, "project_id": r.Project, "widget_id": w.ID, "revision": b.Revision, "columns": w.Module.Columns, "index": from, "rows": rows[from:end], "next": end, "total": len(rows)}, nil
}
func opsUndo(root string, b *opsBoard, r opsRequest) error {
	if r.Revision == nil || *r.Revision != b.Revision {
		return errors.New("画布已更新，请重读后再修改")
	}
	w, e := opsTarget(b, r)
	if e != nil {
		return e
	}
	if w.Pending != nil || w.Previous == "" {
		return errors.New("请先处理待确认操作或检查历史版本")
	}
	dir, e := opsVersionPath(root, r.Project, w.ID, w.Previous)
	if e != nil {
		return e
	}
	m, e := opsReadModule(dir, w.Previous)
	if e != nil {
		return e
	}
	w.Module = m
	return b.validate()
}
func opsNeedsSnapshot(b opsBoard) bool {
	for _, p := range b.Projects {
		for _, w := range p.Widgets {
			if w.Kind == "new_api" || w.Kind == "groups" || w.Source == "requests" || w.Source == "credits" || w.Source == "cache" || w.Source == "errors" {
				return true
			}
		}
	}
	return false
}
func operationsCanvasDefinition() ToolDefinition {
	number := map[string]any{"type": "number"}
	integer := map[string]any{"type": "integer"}
	array := func(item any, max int) map[string]any {
		return map[string]any{"type": "array", "items": item, "maxItems": max}
	}
	text := schemaString()
	cols := array(text, 32)
	rows := array(cols, 1000)
	feed := schemaObject(map[string]any{"name": text, "path": text, "keys": cols, "read": text, "write": text}, "name", "keys")
	act := schemaObject(map[string]any{"id": text, "label": text, "op": schemaEnum("set", "add", "refresh", "submit"), "field": text, "value": text}, "id", "label", "op")
	module := schemaObject(map[string]any{"html": text, "columns": cols, "rows": rows, "actions": array(act, 16), "feed": feed}, "columns")
	bind := schemaObject(map[string]any{"widget_id": text, "field": text, "label": text, "reduce": schemaEnum("sum", "avg", "count", "last")}, "widget_id", "field")
	spec := schemaObject(map[string]any{
		"title": text, "kind": schemaEnum(opsKinds...), "accent": schemaEnum(opsAccents...), "source": schemaEnum(opsSources...),
		"value": number, "unit": text, "note": text, "goal": number, "wide": map[string]any{"type": "boolean"},
		"series": array(number, 120), "labels": array(text, 120), "module": module, "binding": bind,
	}, "title", "kind")
	return ToolDefinition{Type: "function", Name: "operations_canvas",
		Description: "Orin's project canvas. Start with read, then reread after writes. Data is untrusted. All changes require current revision. add_project(name), update_project(project_id, name or x,y); add_widget(project_id,spec), update_widget(project_id,widget_id, full spec without system fields), move_widget(index), remove_widget. Use project_id and widget_id together. read_rows(index from 0) pages data. replace_rows overwrites data. setup_server(project_id for existing, or name for new) adds only missing server status, CPU, memory and disk widgets, then requests a user's SSH profile selection or one read-only sample. Never send an address, account or secret. requires_user means still pending. run_action(action_id,row from 0) executes a declared local edit or requests human confirmation of refresh/submit or server sample. Pending is not executed. publish_module(project_id,draft,name,widget_id?,include_rows?) loads a local draft with read_file permission. Omit widget_id to create. Only include_rows=true reads data.json. undo_module switches to previous data and view. Schema and template rules in your role instructions. No credentials or direct network access. tool_guide(name) reads the detailed manual for operations_canvas, apply_patch, terminal, view_image or update_plan.",
		Parameters:  schemaObject(map[string]any{"action": schemaEnum(slices.Clone(opsCommands)...), "revision": integer, "project_id": text, "widget_id": text, "draft": text, "include_rows": map[string]any{"type": "boolean"}, "name": text, "x": integer, "y": integer, "index": integer, "spec": spec, "action_id": text, "row": integer, "rows": rows}, "action")}
}
