// AI-CHAIN: code.canvas -> core.rpc | A paired Aria may suggest one replacement. Only a desktop user can review and commit it. | partners | partners.navigation
package CORE

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"sync"
	"time"
)

func pairedNavigationDefinition(program string, readContent bool) ToolDefinition {
	d := navigationDefinition()
	if program != "executor" || !readContent {
		return d
	}
	props := d.Parameters.(map[string]any)["properties"].(map[string]any)
	action := props["action"].(map[string]any)
	action["enum"] = append(action["enum"].([]string), "proposal")
	props["old_text"], props["new_text"] = schemaString(), schemaString()
	d.Description += " 单文件审阅用 proposal，传 path、sha256、唯一匹配 old_text 与替换 new_text，换行用 LF。可用 items 附入口 path、expected_sha。仅给用户预览，10 分钟有效。同一项目只留一份待审，绝不代用户批准或另行写入。"
	return d
}

type codeProposalInput struct {
	Action    string         `json:"action"`
	Path      string         `json:"path"`
	SHA       string         `json:"sha256"`
	Reference string         `json:"reference"`
	Old       string         `json:"old_text"`
	New       *string        `json:"new_text"`
	Items     []researchItem `json:"items"`
}

// Store only an ephemeral replacement, not the full source, old file or
// editor buffer. A project rebind, permission change or restart invalidates it.
type codeProposal struct {
	id, binding, path, version, old, next, origin string
	deps                                          []codeDocumentDependency
	until                                         time.Time
	timer                                         *time.Timer
}

var codeProposals = struct {
	sync.Mutex
	pending map[string]*codeProposal
}{pending: map[string]*codeProposal{}}

func clearDocumentProposals(dir string) {
	codeProposals.Lock()
	defer codeProposals.Unlock()
	if p := codeProposals.pending[dir]; p != nil {
		p.timer.Stop()
		delete(codeProposals.pending, dir)
	}
}

func dropDocumentProposal(dir, id string) bool {
	codeProposals.Lock()
	defer codeProposals.Unlock()
	p := codeProposals.pending[dir]
	if p == nil || p.id != id {
		return false
	}
	p.timer.Stop()
	delete(codeProposals.pending, dir)
	return true
}

func liveDocumentProposal(dir, binding string) *codeProposal {
	codeProposals.Lock()
	defer codeProposals.Unlock()
	p := codeProposals.pending[dir]
	if p == nil || p.binding != binding || !time.Now().Before(p.until) {
		return nil
	}
	return p
}

func queueDocumentProposal(dir string, p *codeProposal) (*codeProposal, error) {
	codeProposals.Lock()
	defer codeProposals.Unlock()
	if old := codeProposals.pending[dir]; old != nil {
		if time.Now().Before(old.until) {
			if old.origin == p.origin {
				return old, nil
			}
			return nil, fmt.Errorf("本项目仍有待审提案，请等待用户采纳或拒绝")
		}
		old.timer.Stop()
	}
	if len(codeProposals.pending) >= 128 {
		return nil, fmt.Errorf("待审项目过多，请稍后再试")
	}
	p.id = rand.Text()
	p.until = time.Now().Add(10 * time.Minute)
	id := p.id
	p.timer = time.AfterFunc(time.Until(p.until), func() { dropDocumentProposal(dir, id) })
	codeProposals.pending[dir] = p
	return p, nil
}

func (s surveyIndex) proposeDocument(ctx context.Context, dir string, p programAgentContext, arguments string) (any, error) {
	var in codeProposalInput
	decoder := json.NewDecoder(strings.NewReader(arguments))
	decoder.DisallowUnknownFields()
	if p.program != "executor" || !s.readContent || decoder.Decode(&in) != nil || in.Action != "proposal" ||
		in.Old == "" || in.New == nil || in.Old == *in.New || len(in.Old)+len(*in.New) > 32<<10 || len(in.Items) > 32 ||
		strings.ContainsAny(in.Old, "\x00\r") || strings.ContainsAny(*in.New, "\x00\r") {
		return nil, fmt.Errorf("提案需指定 path、sha256、唯一原文与新文本，合计最多 32 KiB，使用 LF 换行")
	}
	root, err := s.openRoot()
	if err != nil {
		return nil, fmt.Errorf("项目目录不可用")
	}
	defer root.Close()
	d, err := s.codeDocument(root, in.Path)
	if err != nil {
		return nil, err
	}
	if d.SHA != in.SHA || in.Reference != "" && in.Reference != d.Reference {
		return nil, fmt.Errorf("提案来源已过期，请重新核对")
	}
	i := strings.Index(d.Text, in.Old)
	if i < 0 || i != strings.LastIndex(d.Text, in.Old) {
		return nil, fmt.Errorf("原文必须在当前文件中且仅出现一次，请补充定位上下文")
	}
	text := strings.Replace(d.Text, in.Old, *in.New, 1)
	if _, err := d.encode(text); err != nil {
		return nil, err
	}
	a := codeDocumentRequest{Path: in.Path}
	for _, item := range in.Items {
		if item.Search != nil || item.Reference != "" && item.Reference != s.sourceReference(item.Path, item.SHA) {
			return nil, fmt.Errorf("入口依赖必须来自当前项目版本")
		}
		a.Dependencies = append(a.Dependencies, codeDocumentDependency{Path: item.Path, SHA: item.SHA})
	}
	deps, err := s.documentDependencies(a)
	if err != nil {
		return nil, err
	}
	if err = s.checkDocumentDependencies(ctx, root, deps); err != nil {
		return nil, err
	}
	// Recheck member, generation and live grant after every file read.
	member, g, ok := activeNavigation(ctx)
	if !ok || member.program != "executor" || member.record.ID != p.record.ID || member.record.Generation != p.record.Generation ||
		navigationBinding(g) != s.binding || !g.ReadContent {
		return nil, fmt.Errorf("任务或授权已失效")
	}
	origin := portableHash(s.binding, p.record.ID, fmt.Sprint(p.record.Generation), d.Version, in.Old, *in.New, string(rawJSON(deps)))
	proposal, err := queueDocumentProposal(dir, &codeProposal{binding: s.binding, path: in.Path, version: d.Version, old: in.Old, next: *in.New, origin: origin, deps: deps})
	if err != nil {
		return nil, err
	}
	return map[string]any{"proposal_id": proposal.id, "path": d.Path, "sha256": d.SHA, "expires_at": proposal.until.UTC().Format(time.RFC3339Nano),
		"line": strings.Count(d.Text[:i], "\n") + 1, "state": "pending_review", "saved": false, "message": "已提交到 Code 等待用户审阅，文件未修改"}, nil
}

func checkDocumentProposal(dir string, a codeDocumentRequest, d codeDocument, deps []codeDocumentDependency) error {
	if a.Proposal == "" {
		return nil
	}
	p := liveDocumentProposal(dir, a.Binding)
	if p == nil || p.id != a.Proposal || p.path != d.Path || p.version != d.Version || a.Text == nil ||
		!slices.Equal(deps, p.deps) || *a.Text != strings.Replace(d.Text, p.old, p.next, 1) {
		return fmt.Errorf("Aria 提案已失效或与当前内容不符，请保留草稿并重新核对")
	}
	return nil
}

func (s surveyIndex) pendingDocumentProposal(ctx context.Context, dir string, g navigationGrant, a codeDocumentRequest) (any, error) {
	if err := documentCurrent(ctx, dir, g); err != nil {
		return nil, err
	}
	if a.Action == "document_proposal_discard" {
		if a.Proposal == "" || !dropDocumentProposal(dir, a.Proposal) {
			return nil, fmt.Errorf("待审提案已变化，请刷新")
		}
		return map[string]any{"binding": s.binding, "discarded": true}, nil
	}
	out := map[string]any{"binding": s.binding, "proposal": nil}
	p := liveDocumentProposal(dir, s.binding)
	if p == nil {
		return out, nil
	}
	root, err := s.openRoot()
	if err != nil {
		return nil, fmt.Errorf("项目目录不可用")
	}
	defer root.Close()
	d, err := s.codeDocument(root, p.path)
	deps, depErr := s.documentDependencies(codeDocumentRequest{Path: p.path, Dependencies: p.deps})
	if err != nil || d.Version != p.version || depErr != nil || !slices.Equal(p.deps, deps) || s.checkDocumentDependencies(ctx, root, p.deps) != nil {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		dropDocumentProposal(dir, p.id)
		out["stale"] = true
		return out, nil
	}
	if err := documentCurrent(ctx, dir, g); err != nil {
		return nil, err
	}
	if liveDocumentProposal(dir, s.binding) != p {
		return out, nil
	}
	text := strings.Replace(d.Text, p.old, p.next, 1)
	out["proposal"] = map[string]any{"proposal_id": p.id, "path": p.path, "version": d.Version, "sha256": d.SHA, "reference": d.Reference,
		"text": text, "change": documentChange(d.Text, text), "dependencies": p.deps, "expires_at": p.until.UTC().Format(time.RFC3339Nano)}
	return out, nil
}
