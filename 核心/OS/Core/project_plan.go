// AI-CHAIN: workspace.canvas -> core.rpc | The shared project plan exists even before a folder is attached. | partners | partners.scope
package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
)

type projectPlanAction struct {
	Binding   string `json:"binding,omitempty"`
	Operation string `json:"operation"`
	Section   string `json:"section,omitempty"`
	Text      string `json:"text,omitempty"`
	ID        string `json:"request_id,omitempty"`
	Expected  *int   `json:"expected_revision,omitempty"`
	Before    int    `json:"before_revision,omitempty"`
}
type projectSection struct {
	NeedsRecheck bool   `json:"needs_recheck,omitempty"`
	Revision     int    `json:"revision"`
	Section      string `json:"section"`
	Actor        string `json:"actor"`
	Authority    string `json:"authority"`
	Text         string `json:"text"`
	Updated      string `json:"updated"`
	Scope        string `json:"scope,omitempty"`
}
type projectBook struct {
	Project  string            `json:"project"`
	Revision int               `json:"revision"`
	Entries  []projectSection  `json:"entries"`
	Requests map[string]string `json:"requests"`
	Review   *reviewStamp      `json:"review,omitempty"`
}
type projectSheet struct {
	Binding  string                    `json:"binding,omitempty"`
	Route    string                    `json:"route,omitempty"`
	Revision int                       `json:"revision"`
	Sections map[string]projectSection `json:"sections"`
	History  []projectSection          `json:"history,omitempty"`
	Before   int                       `json:"before_revision,omitempty"`
	Review   *reviewStamp              `json:"review,omitempty"`
	Replayed bool                      `json:"replayed,omitempty"`
	Conflict bool                      `json:"conflict,omitempty"`
}

var planNames = []string{"request", "decision", "criteria", "investigation", "delivery", "review"}

// A change of grant invalidates the pending confirmation even when the
// same folder and read mode are restored. Retained sections keep their scope.
func planBinding(dir, id string) string {
	g, ok := navigationLoad(dir, id)
	if !ok {
		return ""
	}
	return navigationBinding(g)
}

func planScope(dir, id string) string {
	g, ok := navigationLoad(dir, id)
	if !ok {
		return "canvas"
	}
	return portableHash("plan", id, g.Token, fmt.Sprint(g.ReadContent))
}
func loadProjectBook(dir, id string) (projectBook, error) {
	b := projectBook{Project: id, Requests: map[string]string{}}
	raw, e := readGroupSnapshot(filepath.Join(dir, "project-plan.json"))
	if os.IsNotExist(e) {
		return b, nil
	}
	if e != nil || len(raw) > 5<<20 || json.Unmarshal(raw, &b) != nil || b.Project != id || b.Revision < 0 || b.Requests == nil {
		return b, errors.New("计划版本不可读，原始记录已保留")
	}
	prior := 0
	for _, v := range b.Entries {
		if v.Revision <= prior || v.Revision > b.Revision || !slices.Contains(planNames, v.Section) || len(v.Text) > 12288 {
			return b, errors.New("计划记录不完整")
		}
		prior = v.Revision
	}
	return b, nil
}
func (b projectBook) save(dir string) error {
	data := rawJSON(b)
	if len(data) > 4<<20 {
		return errors.New("项目计划历史已达上限，请先导出整理")
	}
	if e := os.MkdirAll(dir, 0700); e != nil {
		return errors.New("项目目录不可写")
	}
	if e := privatefile.WriteSnapshot(filepath.Join(dir, "project-plan.json"), data); e != nil {
		return errors.New("计划未能保存，请重新读取修订")
	}
	return nil
}
func (b projectBook) view(scope string, a projectPlanAction, desktop bool) projectSheet {
	v := projectSheet{Revision: b.Revision, Sections: map[string]projectSection{}, Route: "single"}
	userRevision := 0
	if desktop && b.Review != nil && (b.Review.Scope == scope || b.Review.pending()) {
		copy := *b.Review
		copy.Scope = ""
		copy.Binding = ""
		if copy.pending() {
			v.Route = "review_running"
		}
		v.Review = &copy
	}
	for i := len(b.Entries) - 1; i >= 0; i-- {
		row := b.Entries[i]
		if row.Scope != "" && row.Scope != scope {
			continue
		}
		row.Scope = ""
		if desktop && a.Operation == "history" {
			if a.Before != 0 && row.Revision >= a.Before {
				continue
			}
			if len(v.History) == 12 {
				v.Before = v.History[11].Revision
				break
			}
			v.History = append(v.History, row)
			continue
		}
		if row.Section == "review" && row.Revision != b.Revision {
			continue
		}
		if row.Actor == "user" {
			userRevision = max(userRevision, row.Revision)
		}
		if a.Section != "" && !desktop && a.Section != row.Section {
			continue
		}
		if _, ok := v.Sections[row.Section]; ok {
			continue
		}
		if row.Actor != "user" && userRevision > row.Revision {
			row.NeedsRecheck = true
			if v.Route == "single" {
				v.Route = "recheck_requirements"
			}
		}
		if !desktop && a.Section == "" {
			row.Text = utf8Prefix(row.Text, 380)
		}
		v.Sections[row.Section] = row
	}
	return v
}
func (b *projectBook) append(scope, actor, section, text string) {
	authority := "model_inference"
	if actor == "user" {
		authority = "confirmed_decision"
		if section == "request" {
			authority = "user_quote"
		}
		scope = ""
	}
	if b.Review != nil && b.Review.State == "completed" {
		b.Review.State = "superseded"
	}
	b.Revision++
	b.Entries = append(b.Entries, projectSection{Revision: b.Revision, Section: section, Text: text, Actor: actor, Authority: authority, Updated: time.Now().UTC().Format(time.RFC3339Nano), Scope: scope})
}
func (h *WorkspaceHost) projectPlan(ctx context.Context, id string, a projectPlanAction, actor string) (projectSheet, error) {
	empty := projectSheet{}
	desktop := actor == "user"
	if !canvasProjectID.MatchString(id) || ctx.Err() != nil || desktop && conversationCaller(ctx) != "user" {
		return empty, errors.New("请回到原来的项目")
	}
	dir := navigationDir(h.config, id)
	if desktop {
		switch a.Operation {
		case "review", "cancel", "pause", "status":
			return h.controlReview(ctx, id, a)
		}
	}
	defer navigationLock(dir)()
	b, err := loadProjectBook(dir, id)
	if err != nil {
		return empty, err
	}
	scope := planScope(dir, id)
	if !desktop {
		previous, bound := ctx.Value(navigationKey{}).(navigationGrant)
		live, connected := navigationLoad(dir, id)
		if bound != connected || bound && previous != live {
			return empty, errors.New("目录授权已变化，请从新会话轮次核对")
		}
	}
	view := func() projectSheet {
		v := b.view(scope, a, desktop)
		if desktop {
			v.Binding = planBinding(dir, id)
		}
		return v
	}
	if a.Operation == "read" || desktop && a.Operation == "history" {
		return view(), nil
	}
	if !portableRequest.MatchString(a.ID) || a.Expected == nil || *a.Expected < 0 || len(a.Text) > 12288 {
		return empty, errors.New("请提交简短内容、原请求编号和计划版本")
	}
	switch a.Operation {
	case "record":
		switch actor {
		case "user":
			if !slices.Contains([]string{"request", "decision", "criteria"}, a.Section) {
				return empty, errors.New("请编辑用户需求、决定或验收")
			}
		case "workspace", "executor":
			want := "investigation"
			if actor == "executor" {
				want = "delivery"
			}
			if a.Section != want || strings.TrimSpace(a.Text) == "" || len(a.Text) > 4096 {
				return empty, fmt.Errorf("当前成员只能写 %s 章节，限 4096 字节", want)
			}
		default:
			return empty, errors.New("未知成员")
		}
	case "clear":
		if !desktop {
			return empty, errors.New("仅本人可清除计划")
		}
	default:
		return empty, errors.New("未知计划操作")
	}
	// Redelivery is scoped to the caller. Revision checks and snapshot replacement
	// are serialized with folder authorization changes and review submission.
	key := portableHash(actor, a.ID)
	fingerprint := portableHash(a.Operation, a.Section, a.Text, fmt.Sprint(*a.Expected))
	if old := b.Requests[key]; old != "" {
		if old != fingerprint {
			return empty, errors.New("请求编号已用于其他计划内容")
		}
		v := view()
		v.Replayed = true
		return v, nil
	}
	if b.Revision != *a.Expected {
		v := view()
		v.Conflict = true
		return v, nil
	}
	if a.Operation == "clear" {
		if b.Review != nil && b.Review.pending() {
			return empty, errors.New("请先停止独立复核")
		}
		b.Entries = nil
		b.Requests = map[string]string{}
		b.Review = nil
		b.Revision++
	} else {
		b.append(scope, actor, a.Section, a.Text)
	}
	b.Requests[key] = fingerprint
	if ctx.Err() != nil {
		return empty, ctx.Err()
	}
	if e := b.save(dir); e != nil {
		return empty, e
	}
	return view(), nil
}

func (p *portableRun) planTool(ctx context.Context, raw json.RawMessage) (any, error) {
	if p.program != "workspace" && p.program != "executor" {
		return nil, errors.New("当前会话没有项目计划")
	}
	id, _, e := p.projectRoot()
	if e != nil {
		return nil, e
	}
	var a projectPlanAction
	if json.Unmarshal(raw, &a) != nil {
		return nil, errors.New("请核对计划操作")
	}
	return p.host.projectPlan(ctx, id, a, p.program)
}
