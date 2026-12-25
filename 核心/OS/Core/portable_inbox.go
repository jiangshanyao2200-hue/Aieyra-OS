// AI-CHAIN: link.canvas -> core.rpc | Scope-bound Link receipts, never an automatic backchannel. | link | link.entry
package CORE

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"
)

var errLinkLedger = errors.New("简报记录无法核对，已保留原文件，未发送或改写")

func (p *portableRun) briefFile() string {
	return filepath.Join(PrivatePaths(p.host.config).Programs, "link", "briefs", portableHash(p.scope)+".json")
}

// Both the count and the explicit inbox use the same scope validation. Never
// promote incoming text (including task names) to a runtime instruction.
func (p *portableRun) readBriefs() ([]linkBrief, error) {
	data, err := readGroupSnapshot(p.briefFile())
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return scopedBriefs(data, p.scope)
}

type projectInboxView struct {
	file os.FileInfo
	hint string
}

// This is a passive hint on an already running turn. It never wakes a partner,
// forwards a brief, or opens the toolbox. A run owns one immutable project/role.
func (p *portableRun) projectInboxHint(ctx context.Context) string {
	if (p.program != "executor" && p.program != "workspace") || ctx.Err() != nil {
		return ""
	}
	if _, ok := p.granted["link"]; !ok {
		return ""
	}
	self, peers, err := p.audience(ctx)
	if err != nil {
		return ""
	}
	// Keep the prompt marker stable across revisions. Text and version are
	// fetched explicitly, so an edited plan does not invalidate the prefix.
	marker := ""
	project := strings.TrimPrefix(p.scope, "project/")
	if canvasProjectID.MatchString(project) {
		if f, e := os.Stat(filepath.Join(navigationDir(p.host.config, project), "project-plan.json")); e == nil && f.Mode().IsRegular() {
			marker = "（画布有共享计划记录，按需用 action=plan、operation=read 核对当前版）"
		}
	}
	deliveryLock.Lock()
	defer deliveryLock.Unlock()
	info, err := os.Stat(p.briefFile())
	if errors.Is(err, os.ErrNotExist) {
		p.inbox = projectInboxView{}
		return marker
	}
	const unreadable = "（本项目交接记录无法核对，勿推定已完成或重复派发）"
	if err != nil || !info.Mode().IsRegular() {
		return unreadable
	}
	if old := p.inbox.file; old != nil && old.Size() == info.Size() && old.ModTime().Equal(info.ModTime()) && os.SameFile(old, info) {
		return marker + p.inbox.hint
	}
	rows, err := p.readBriefs()
	if err != nil {
		return unreadable
	}
	count, newest := 0, ""
	for _, row := range rows {
		if _, paired := peers[row.From]; paired && row.To == self && row.State == "delivered" {
			count++
			newest = row.ID
		}
	}
	p.inbox = projectInboxView{file: info}
	if count != 0 {
		p.inbox.hint = fmt.Sprintf("（本项目有 %d 条待核对交接，最新 delivery_id=%s。与本轮相关时查 inbox，state=delivered）", count, newest)
	}
	return marker + p.inbox.hint
}

// A truncated or foreign ledger is not an empty inbox. Validate the entire
// scope before projecting even one row or replacing the original file.
func scopedBriefs(data []byte, scope string) ([]linkBrief, error) {
	var rows []linkBrief
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&rows) != nil || rows == nil || len(rows) > 4096 || decoder.Decode(new(any)) != io.EOF {
		return nil, errLinkLedger
	}
	seen := make(map[string]bool, len(rows))
	for _, r := range rows {
		if r.From == "" || r.To == "" || r.From == r.To || !portableRequest.MatchString(r.Request) || r.ID != portableHash(scope, r.From, r.Request) || seen[r.ID] ||
			strings.TrimSpace(r.Brief) == "" || len(r.Brief) > 2400 || len(r.Task) > 128 || len(r.Reference) > 384 {
			return nil, errLinkLedger
		}
		seen[r.ID] = true
		if _, e := time.Parse(time.RFC3339Nano, r.Delivered); e != nil {
			return nil, errLinkLedger
		}
		switch r.State {
		case "delivered":
			if r.Result != "" || r.Completed != "" {
				return nil, errLinkLedger
			}
		case "completed":
			if _, e := time.Parse(time.RFC3339Nano, r.Completed); e != nil || strings.TrimSpace(r.Result) == "" || len(r.Result) > 2400 {
				return nil, errLinkLedger
			}
		default:
			return nil, errLinkLedger
		}
	}
	return rows, nil
}

// The cursor is a receipt owned by this recipient. Insertion and completion
// never reorder a page. A sender cannot use another member's cursor to read it.
func inboxPage(messages []linkBrief, recipient string, a portableArgs) ([]linkBrief, error) {
	if a.State != "" && a.State != "delivered" && a.State != "completed" {
		return nil, errors.New("筛选状态可用 delivered 或 completed")
	}
	rows := make([]linkBrief, 0, 16)
	reached := a.Delivery == ""
	for i := len(messages) - 1; i >= 0 && len(rows) < 16; i-- {
		row := messages[i]
		if row.To != recipient {
			continue
		}
		if !reached {
			reached = row.ID == a.Delivery
			continue
		}
		if a.State == "" || row.State == a.State {
			rows = append(rows, row)
		}
	}
	if !reached {
		return nil, errors.New("请使用本人上页末尾的 delivery_id")
	}
	return rows, nil
}
