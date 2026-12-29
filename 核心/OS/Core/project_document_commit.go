// AI-CHAIN: code.canvas -> core.rpc | User-reviewed single-file commits bind the selected document and its entry points. | partners | partners.navigation
package CORE

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
)

// No source or drafts are retained by the approval cache. Restarting Core
// requires a fresh preview. Rechecking a preview never extends its lifetime.
type codeDocumentTicket struct {
	id    string
	until time.Time
}

var codeDocumentTickets = struct {
	sync.Mutex
	byProof map[string]codeDocumentTicket
}{byProof: map[string]codeDocumentTicket{}}

func documentTicket(proof, id string, issue bool) (codeDocumentTicket, error) {
	codeDocumentTickets.Lock()
	defer codeDocumentTickets.Unlock()
	tickets := codeDocumentTickets.byProof
	now := time.Now()
	for key, t := range tickets {
		if !now.Before(t.until) {
			delete(tickets, key)
		}
	}
	t, found := tickets[proof]
	if issue {
		if !found {
			if len(tickets) >= 256 {
				return t, fmt.Errorf("待审阅提案过多，请稍后重新预览")
			}
			t = codeDocumentTicket{rand.Text(), now.Add(10 * time.Minute)}
			tickets[proof] = t
		}
	} else if !found || id != t.id {
		return t, fmt.Errorf("提案已失效或内容、草稿、依赖已改变，请重新预览")
	}
	return t, nil
}

// A contiguous replacement preserves empty last lines and exact whitespace.
// The UI can render the two ranges side by side without computing a new diff.
func documentChange(before, after string) map[string]any {
	a, b := strings.SplitAfter(before, "\n"), strings.SplitAfter(after, "\n")
	line := 1
	for len(a) > 0 && len(b) > 0 && a[0] == b[0] {
		line++
		a = a[1:]
		b = b[1:]
	}
	for len(a) > 0 && len(b) > 0 && a[len(a)-1] == b[len(b)-1] {
		a = a[:len(a)-1]
		b = b[:len(b)-1]
	}
	return map[string]any{"line": line, "before": strings.Join(a, ""), "after": strings.Join(b, "")}
}

func (s surveyIndex) documentDependencies(a codeDocumentRequest) ([]codeDocumentDependency, error) {
	graph := s.graph()
	names := map[string]string{}
	for _, dep := range a.Dependencies {
		if !s.current(dep.Path) || !codeDocumentAllowed(dep.Path) || s.Files[dep.Path].SHA != dep.SHA {
			return nil, fmt.Errorf("依赖入口已改变，请重新核对索引和提案")
		}
		names[dep.Path] = dep.SHA
	}
	// A routing entry can select a configuration which in turn names the
	// target. Keep both edges, not only the file that happened to match.
	for _, caller := range graph.up[a.Path] {
		names[caller] = s.Files[caller].SHA
		for _, entry := range graph.up[caller] {
			names[entry] = s.Files[entry].SHA
		}
	}
	delete(names, a.Path)
	if len(names) > 32 {
		return nil, fmt.Errorf("关联入口超出 32 项，无法在本次单文件审阅中完整核验")
	}
	result := make([]codeDocumentDependency, 0, len(names))
	for name, sha := range names {
		result = append(result, codeDocumentDependency{Path: name, SHA: sha})
	}
	slices.SortFunc(result, func(a, b codeDocumentDependency) int { return strings.Compare(a.Path, b.Path) })
	return result, nil
}

func (s surveyIndex) checkDocumentDependencies(ctx context.Context, root *os.Root, deps []codeDocumentDependency) error {
	for _, dep := range deps {
		if err := ctx.Err(); err != nil {
			return err
		}
		d, err := s.codeDocument(root, dep.Path)
		if err != nil || d.SHA != dep.SHA {
			return fmt.Errorf("关联入口 %s 已变化或不可用，请保留草稿并重新核对", dep.Path)
		}
	}
	return nil
}

func validDocumentBuffer(value json.RawMessage) bool {
	if len(value) == 0 || len(value) > 128 {
		return false
	}
	if value[0] == '"' {
		var s string
		return json.Unmarshal(value, &s) == nil && strings.TrimSpace(s) != ""
	}
	var n int64
	return value[0] >= '0' && value[0] <= '9' && json.Unmarshal(value, &n) == nil
}

// A durable intent is written *before* rename. If a crash or I/O error
// interrupts the acknowledgement, reusing its ID can never trigger a retry.
type codeDocumentReceipt struct {
	Fingerprint string `json:"fingerprint"`
	Scope       string `json:"scope,omitempty"`
	SHA         string `json:"sha256"`
	Version     string `json:"version,omitempty"`
	Verified    bool   `json:"verified"`
}

func receiptScope(a codeDocumentRequest) string {
	return portableHash("code-receipt-v1", a.Project, a.Binding, a.Path, a.Request)
}

func (s surveyIndex) matchesReceipt(name string, r codeDocumentReceipt) bool {
	if !r.Verified || r.Version == "" {
		return false
	}
	root, err := s.openRoot()
	if err != nil {
		return false
	}
	defer root.Close()
	d, err := s.readCodeVersion(root, name, true)
	return err == nil && d.Version == r.Version && d.SHA == r.SHA
}

// A timeout is not permission to submit again. Only a durable verified receipt
// for this exact grant, request, path and current file can resolve the doubt.
func (s surveyIndex) inspectDocumentReceipt(ctx context.Context, dir string, g navigationGrant, a codeDocumentRequest) (any, error) {
	if !codeDocumentAllowed(a.Path) || !portableRequest.MatchString(a.Request) || len(a.ExpectedSHA) != 64 ||
		a.Approved || a.Text != nil || a.Preview != "" || a.Proposal != "" || len(a.Buffer) != 0 {
		return nil, fmt.Errorf("请从原始保存请求核对文件")
	}
	defer documentWriteLock(s.Root, a.Path)()
	if err := documentCurrent(ctx, dir, g); err != nil {
		return nil, err
	}
	result := map[string]any{"request_id": a.Request, "path": a.Path, "binding": a.Binding, "verified": false, "saved": false, "state": "missing"}
	data, err := readGroupSnapshot(filepath.Join(dir, "code-save-"+portableHash(a.Request)+".json"))
	if os.IsNotExist(err) {
		return result, nil
	}
	var r codeDocumentReceipt
	if err != nil || json.Unmarshal(data, &r) != nil || r.Scope != receiptScope(a) || r.SHA != a.ExpectedSHA {
		return nil, fmt.Errorf("保存回执与当前文件或授权不匹配")
	}
	if !r.Verified {
		result["state"] = "unconfirmed"
	} else if !s.matchesReceipt(a.Path, r) {
		result["state"] = "changed"
	} else {
		result = r.answer(s, a, true)
		result["state"] = "current"
	}
	if err := documentCurrent(ctx, dir, g); err != nil {
		return nil, err
	}
	return result, nil
}

func (r codeDocumentReceipt) answer(s surveyIndex, a codeDocumentRequest, replay bool) map[string]any {
	return map[string]any{"saved": true, "path": a.Path, "version": r.Version, "sha256": r.SHA,
		"reference": s.sourceReference(a.Path, r.SHA), "binding": s.binding, "request_id": a.Request,
		"verified": r.Verified, "replayed": replay}
}

// Serialize editor commits to the same path even if two project IDs happen
// to point at an overlapping folder. The project grant lock is held first.
var codeDocumentWrites [61]sync.Mutex

func documentWriteLock(root, name string) func() {
	key := strings.ToLower(filepath.Join(root, filepath.FromSlash(name)))
	var slot uint32
	for _, ch := range key {
		slot = slot*31 + uint32(ch)
	}
	mu := &codeDocumentWrites[slot%uint32(len(codeDocumentWrites))]
	mu.Lock()
	return mu.Unlock
}

func (s surveyIndex) reviewDocument(ctx context.Context, dir string, g navigationGrant, a codeDocumentRequest) (any, error) {
	apply := a.Action == "document_apply"
	if !codeDocumentAllowed(a.Path) || a.Text == nil || a.Version == "" || !validDocumentBuffer(a.Buffer) ||
		len(*a.Text) > surveyMaxSize || a.Approved != apply || apply && (!portableRequest.MatchString(a.Request) || a.Preview == "") {
		return nil, fmt.Errorf("请核对项目、文件版本、草稿与本次审阅授权")
	}
	// Keep requests and previews in separate namespaces. A receipt contains
	// only digests, never the old text, new text or an absolute project path.
	fingerprint := portableHash("code-apply-v1", string(rawJSON(a)))
	receiptFile := filepath.Join(dir, "code-save-"+portableHash(a.Request)+".json")
	if apply {
		defer documentWriteLock(s.Root, a.Path)()
		if data, e := readGroupSnapshot(receiptFile); e == nil {
			var r codeDocumentReceipt
			if json.Unmarshal(data, &r) != nil || r.Fingerprint != fingerprint {
				return nil, fmt.Errorf("该保存请求号已使用，请重新核对原请求")
			}
			if !r.Verified {
				return nil, fmt.Errorf("该次保存结果未知，请核对磁盘，禁止重复写入")
			}
			if !s.matchesReceipt(a.Path, r) {
				return nil, fmt.Errorf("原保存已完成，但当前文件已变化或不可用，禁止重复写入")
			}
			if err := documentCurrent(ctx, dir, g); err != nil {
				return nil, err
			}
			return r.answer(s, a, true), nil
		} else if !os.IsNotExist(e) {
			return nil, fmt.Errorf("无法核对原请求，已停止写入")
		}
	}
	root, err := s.openRoot()
	if err != nil {
		return nil, fmt.Errorf("项目目录不可用")
	}
	defer root.Close()
	d, err := s.codeDocument(root, a.Path)
	if err != nil {
		return nil, err
	}
	if d.Version != a.Version || a.ExpectedSHA != "" && a.ExpectedSHA != d.SHA || a.Reference != "" && a.Reference != d.Reference {
		return nil, fmt.Errorf("文件版本已改变，请保留草稿并重新比较")
	}
	data, err := d.encode(*a.Text)
	if err != nil {
		return nil, err
	}
	deps, err := s.documentDependencies(a)
	if err != nil {
		return nil, err
	}
	if err = s.checkDocumentDependencies(ctx, root, deps); err != nil {
		return nil, err
	}
	if err = documentCurrent(ctx, dir, g); err != nil {
		return nil, err
	}
	targetSHA := codeDocumentDigest(data)
	if err = checkDocumentProposal(dir, a, d, deps); err != nil {
		return nil, err
	}
	proof := portableHash("code-preview-v1", s.binding, d.Path, d.Version, targetSHA, a.Proposal, string(a.Buffer), string(rawJSON(deps)))
	ticket, err := documentTicket(proof, a.Preview, !apply)
	if err != nil {
		return nil, err
	}
	if !apply {
		scope := "核对显式依赖和当前索引中的两级调用入口，静态关系不证明实际运行结果"
		if s.Limited || len(s.Pending) > 0 || s.Unread > 0 || len(s.Invalid) > 0 {
			scope += "。索引覆盖不完整，请核对遗漏"
		}
		return map[string]any{"path": a.Path, "binding": a.Binding, "version": d.Version, "preview_id": ticket.id,
			"buffer_revision": a.Buffer, "change": documentChange(d.Text, *a.Text), "dependencies": deps, "scope": scope,
			"expires_at": ticket.until.UTC().Format(time.RFC3339Nano), "sha256": targetSHA}, nil
	}
	r := codeDocumentReceipt{Fingerprint: fingerprint, Scope: receiptScope(a), SHA: targetSHA}
	if err = s.commitDocument(ctx, root, dir, g, a, d, data, deps, proof, receiptFile, r); err != nil {
		return nil, err
	}
	// Re-read through the map parser so both the UI and paired agents see
	// the new symbols, config edges, digest and invalidation boundary.
	sha, e := s.refreshSurveyFile(root, a.Path)
	if e != nil || sha != targetSHA {
		return nil, fmt.Errorf("已发出写入但无法核对结果，请保留草稿并重读文件")
	}
	s.Revision++
	s.Updated = time.Now().UTC().Format(time.RFC3339Nano)
	if navigationSave(dir, s) != nil {
		return nil, fmt.Errorf("文件已写入，地图尚未刷新，请重新索引并核对原请求")
	}
	after, e := s.codeDocument(root, a.Path)
	if e != nil || after.SHA != targetSHA || after.Text != *a.Text || s.checkDocumentDependencies(ctx, root, deps) != nil ||
		documentCurrent(ctx, dir, g) != nil {
		return nil, fmt.Errorf("文件已写入，但文件或入口状态已改变，请保留草稿并复核")
	}
	r.Version = after.Version
	r.Verified = true
	if privatefile.WriteSnapshot(receiptFile, rawJSON(r)) != nil {
		return nil, fmt.Errorf("文件已写入，保存回执未完成，禁止重复提交")
	}
	if a.Proposal != "" {
		dropDocumentProposal(dir, a.Proposal)
	}
	return r.answer(s, a, false), nil
}

func (s surveyIndex) commitDocument(ctx context.Context, root *os.Root, dir string, g navigationGrant, a codeDocumentRequest,
	d codeDocument, data []byte, deps []codeDocumentDependency, proof, file string, r codeDocumentReceipt) error {
	name := filepath.FromSlash(a.Path)
	tmp := filepath.Join(filepath.Dir(name), ".aieyra-"+rand.Text()+".tmp")
	f, err := root.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return fmt.Errorf("无法在原目录暂存文件，请保留草稿")
	}
	defer root.Remove(tmp)
	if _, err = f.Write(data); err == nil {
		err = f.Chmod(d.mode.Perm())
	}
	if err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err != nil || closeErr != nil {
		return fmt.Errorf("暂存失败，原文件未变")
	}
	if err = s.checkDocumentDependencies(ctx, root, deps); err != nil {
		return err
	}
	if err = documentCurrent(ctx, dir, g); err != nil {
		return err
	}
	if _, err = documentTicket(proof, a.Preview, false); err != nil {
		return err
	}
	if privatefile.WriteExclusive(file, rawJSON(r)) != nil {
		return fmt.Errorf("保存请求已登记或无法持久化，请核对原请求")
	}
	// Compare once more after staging. Do not touch the original on a
	// conflict, cancellation or replacement of the bound project root.
	latest, e := s.openRoot()
	if e != nil {
		return fmt.Errorf("项目目录已变更，请重新关联")
	}
	defer latest.Close()
	current, e := s.codeDocument(latest, a.Path)
	if e != nil || current.Version != d.Version {
		return fmt.Errorf("文件已在审阅后改变，草稿已保留")
	}
	if err = documentCurrent(ctx, dir, g); err != nil {
		return err
	}
	if err = checkDocumentProposal(dir, a, d, deps); err != nil {
		return err
	}
	if err = root.Rename(tmp, name); err != nil {
		return fmt.Errorf("无法完成替换，请核对文件状态并保留草稿")
	}
	return nil
}
