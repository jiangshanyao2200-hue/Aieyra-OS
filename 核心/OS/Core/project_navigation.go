// AI-CHAIN: code.canvas -> core.rpc | The desktop picker grants the paired project a revocable, read-only directory capability. | partners | partners.scope
package CORE

import (
	"context"
	"crypto/rand"
	"encoding/hex"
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

type navigationGrant struct {
	Project, Root, Token string
	ReadContent          bool
	Epoch                string `json:",omitempty"`
}
type navigationKey struct{}
type navigationRequest struct {
	document bool              // Set only by the desktop document service, never accepted from an agent.
	Plan     projectPlanAction `json:"plan,omitempty"`
	ResearchOptions
	Binding    string `json:"binding,omitempty"`
	Action     string `json:"action"`
	Project    string `json:"project_id"`
	Root       string `json:"root"`
	Query      string `json:"query"`
	Path       string `json:"path"`
	SHA        string `json:"sha256"`
	Reference  string `json:"reference"`
	Receipt    string `json:"receipt,omitempty"`
	Conclusion string `json:"conclusion"`
}

var navigationLocks [31]sync.Mutex

func navigationLock(dir string) func() {
	var n uint32
	for _, x := range strings.ToLower(dir) {
		n = 31*n + uint32(x)
	}
	mu := &navigationLocks[n%uint32(len(navigationLocks))]
	mu.Lock()
	return mu.Unlock
}
func navigationDir(config, project string) string {
	return filepath.Join(PrivatePaths(config).Programs, "workspace", "projects", project)
}
func navigationLoad(dir, project string) (navigationGrant, bool) {
	var g navigationGrant
	if !canvasProjectID.MatchString(project) {
		return g, false
	}
	b, e := readGroupSnapshot(filepath.Join(dir, "navigation.json"))
	if e != nil || json.Unmarshal(b, &g) != nil || g.Project != project || len(g.Token) != 32 || !filepath.IsAbs(g.Root) {
		return navigationGrant{}, false
	}
	return g, true
}

func navigationIndex(dir string, g navigationGrant) (surveyIndex, error) {
	s := surveyIndex{Project: g.Project, Root: g.Root, Token: g.Token, readContent: g.ReadContent, binding: navigationBinding(g)}
	b, err := readGroupSnapshot(filepath.Join(dir, "structure.json"))
	if os.IsNotExist(err) {
		return s, nil
	}
	var old surveyIndex
	if err != nil || json.Unmarshal(b, &old) != nil {
		return s, fmt.Errorf("地图不可读，请重新选择项目目录")
	}
	if old.Project == s.Project && old.Token == s.Token && sameCodingProjectRoot(old.Root, s.Root) {
		old.readContent = g.ReadContent
		old.binding = s.binding
		return old, nil
	}
	return s, nil
}
func navigationSave(dir string, s surveyIndex) error {
	return privatefile.WriteSnapshot(filepath.Join(dir, "structure.json"), rawJSON(s))
}

// Only the trusted desktop can bind a root. Document operations accept only
// current map-relative references, never a replacement directory or grant.
func (h *WorkspaceHost) projectNavigation(ctx context.Context, raw json.RawMessage) (any, error) {
	var p navigationRequest
	if json.Unmarshal(raw, &p) != nil || p.Project == "" {
		return nil, fmt.Errorf("请选择画布")
	}
	if _, e := h.partnerKey(ctx, "workspace", partnerScope{Project: p.Project}); e != nil {
		return nil, e
	}
	if p.Action == "plan" {
		return h.projectPlan(ctx, p.Project, p.Plan, "user")
	}
	if strings.HasPrefix(p.Action, "document_") {
		return h.projectDocument(ctx, raw)
	}
	dir := navigationDir(h.config, p.Project)
	defer navigationLock(dir)()
	g, ok := navigationLoad(dir, p.Project)
	switch p.Action {
	case "attach":
		if p.Root == "" || validContactWorkdir(p.Root) != nil {
			return nil, fmt.Errorf("请选择本机项目目录")
		}
		actual, e := filepath.EvalSymlinks(p.Root)
		if e != nil || filepath.Dir(actual) == actual || strings.HasPrefix(actual, `\\`) || !sameCodingProjectRoot(actual, p.Root) {
			return nil, fmt.Errorf("请选择本机项目的实际目录")
		}
		if !ok || !sameCodingProjectRoot(g.Root, actual) {
			var token [16]byte
			if _, e = rand.Read(token[:]); e != nil {
				return nil, e
			}
			g = navigationGrant{Project: p.Project, Root: actual, Token: hex.EncodeToString(token[:])}
			if e = os.MkdirAll(dir, 0700); e != nil {
				return nil, e
			}
			if e = privatefile.WriteSnapshot(filepath.Join(dir, "navigation.json"), rawJSON(g)); e != nil {
				return nil, e
			}
			clearDocumentProposals(dir)
			ok = true
		}
	case "allow_content", "restrict_content":
		// A confirmation belongs to one exact directory grant, even if the user
		// changes projects or unlinks and reattaches a directory with the same name.
		if !ok || p.Binding != navigationBinding(g) {
			return nil, fmt.Errorf("目录关联已改变，请重新打开项目菜单")
		}
		if read := p.Action == "allow_content"; g.ReadContent != read {
			var token [16]byte
			if _, err := rand.Read(token[:]); err != nil {
				return nil, err
			}
			g.ReadContent = read
			// Keep the directory identity and structure notes. Only the live
			// permission changes, invalidating in-flight operations and cursors.
			g.Epoch = hex.EncodeToString(token[:])
			if err := privatefile.WriteSnapshot(filepath.Join(dir, "navigation.json"), rawJSON(g)); err != nil {
				return nil, err
			}
			clearDocumentProposals(dir)
		}
	case "detach":
		if e := os.Remove(filepath.Join(dir, "navigation.json")); e != nil && !os.IsNotExist(e) {
			return nil, e
		}
		clearDocumentProposals(dir)
		return map[string]any{"connected": false}, nil
	case "status", "scan", "board":
	default:
		return nil, fmt.Errorf("未知地图操作")
	}
	if !ok {
		return map[string]any{"connected": false}, nil
	}
	unchanged := p.Action == "board" && p.Cursor != "" && p.Cursor == boardStamp(dir, g)
	if unchanged && p.Operation != "continue" {
		return map[string]any{"unchanged": true}, nil
	}
	s, e := navigationIndex(dir, g)
	if e != nil {
		return nil, e
	}
	if p.Action == "board" {
		if unchanged && len(s.Pending) == 0 {
			return map[string]any{"unchanged": true}, nil
		}
		if len(s.Pending) > 0 && p.Operation == "continue" {
			if err := s.advance(ctx, 96); err != nil {
				return nil, err
			}
			if err := navigationSave(dir, s); err != nil {
				return nil, err
			}
		}
		b := s.projectBoard(dir, false)
		b.Stamp = boardStamp(dir, g)
		return b, nil
	}
	if p.Action == "scan" || p.Action == "attach" {
		if e = s.advance(ctx, 96); e != nil {
			return nil, e
		}
		if e = navigationSave(dir, s); e != nil {
			return nil, e
		}
	}
	return map[string]any{"connected": true, "binding": navigationBinding(g), "read_content": g.ReadContent, "name": filepath.Base(s.Root), "files": s.visitedCurrent(), "pending": len(s.Pending), "limited": s.Limited, "unread": s.Unread, "revision": s.Revision, "stale": len(s.Invalid)}, nil
}
func navigationBinding(g navigationGrant) string {
	return portableHash("folder", g.Project, g.Token, g.Epoch)
}
func (s surveyIndex) visitedCurrent() int {
	if len(s.Pending) == 0 && len(s.Invalid) == 0 {
		return len(s.Files)
	}
	n := 0
	for name := range s.Files {
		if s.current(name) {
			n++
		}
	}
	return n
}
func navigationContext(ctx context.Context, config string, r AgentRecord) context.Context {
	role := pairedProgram(r)
	if (role != "executor" && role != "workspace") || CurrentReleaseStage().ChatOnly {
		return ctx
	}
	project := strings.TrimPrefix(r.Spec.RequestID, "program/"+role+"/pair/")
	if !canvasProjectID.MatchString(project) {
		return ctx
	}
	if g, ok := navigationLoad(navigationDir(config, project), project); ok {
		return context.WithValue(ctx, navigationKey{}, g)
	}
	return ctx
}
func activeNavigation(ctx context.Context) (programAgentContext, navigationGrant, bool) {
	p, _ := ctx.Value(programAgentContextKey{}).(programAgentContext)
	g, ok := ctx.Value(navigationKey{}).(navigationGrant)
	if !ok || p.manager == nil || CurrentReleaseStage().ChatOnly || (p.program != "executor" && p.program != "workspace") ||
		pairedProgram(p.record) != p.program || p.record.Spec.RequestID != "program/"+p.program+"/pair/"+g.Project || p.valid(ctx) != nil {
		return p, g, false
	}
	now, on := navigationLoad(navigationDir(p.manager.config, g.Project), g.Project)
	return p, g, on && now == g
}
func navigationDefinition() ToolDefinition {
	return projectResearchDefinition()
}

// A reference identifies one verified source across the two project sessions.
// It grants no file access. Reattaching a directory rotates the grant even if
// relative paths and file contents match. Unrelated scans keep the same proof.
func (s *surveyIndex) sourceReference(name, sha string) string {
	return "map1-" + portableHash(s.Project, s.Token, name, sha)
}

// Called under the project lock. The public step alone can describe another
// writer's bytes after a race. Require the private, exact publication from the
// same assignment and grant as well. The caller still runs the normal verify.
func (a *navigationRequest) resolveEditReceipt(dir string, g navigationGrant, r AgentRecord) bool {
	if a.Action != "verify" || len(a.Receipt) != 16 || !surveyAllowed(a.Path) || !surveySource(a.Path) {
		return false
	}
	_, task := codingEditTask(g, r)
	if task == "" {
		return false
	}
	log := boardLog(dir, g.Token)
	if log.Edits == nil || log.Edits.Task != task {
		return false
	}
	for _, step := range slices.Backward(log.Steps) {
		if step.Path != a.Path || step.Action != "edit_file" && step.Action != "patch" {
			continue
		}
		if step.Action != "edit_file" || step.Role != "executor" || step.Receipt != a.Receipt || step.After == "" {
			return false
		}
		for _, edit := range log.Edits.Files {
			if edit.Path == a.Path && edit.Receipt == a.Receipt && edit.valid() && edit.SHA == step.After && (a.SHA == "" || a.SHA == edit.SHA) {
				a.SHA, a.Receipt = edit.SHA, ""
				return true
			}
		}
		return false
	}
	return false
}

func navigateProject(ctx context.Context, call ToolCall) any {
	p, g, on := activeNavigation(ctx)
	var args navigationRequest
	if !on || len(call.Function.Arguments) > 64<<10 || json.Unmarshal([]byte(call.Function.Arguments), &args) != nil || args.Root != "" || args.Project != "" || args.Binding != "" {
		return map[string]any{"error": "请核对项目与目录授权"}
	}
	dir := navigationDir(p.manager.config, g.Project)
	unlock := navigationLock(dir)
	defer func() {
		if unlock != nil {
			unlock()
		}
	}()
	if _, _, ok := activeNavigation(ctx); !ok {
		return map[string]any{"error": "本次目录授权已收回"}
	}
	if args.Receipt != "" && (p.program != "executor" || !args.resolveEditReceipt(dir, g, p.record)) {
		return map[string]any{"error": "请用当前受派任务中该路径最新的 edit_file 回执核验，或重新读取后按版本核验"}
	}
	s, e := navigationIndex(dir, g)
	if e != nil {
		return map[string]any{"error": e.Error()}
	}
	// Do not hold the project lock during file I/O. Revocation and cancellation
	// must be able to invalidate a running query before it returns any evidence.
	if args.Action == "probe" || args.Action == "expand" || args.Action == "ledger" && args.Operation != "record" {
		unlock()
		unlock = nil
	}
	before := s.Revision
	var value any
	if args.Action == "proposal" {
		if p.program != "executor" || !g.ReadContent {
			return map[string]any{"error": "仅当前已授权正文的 Aria 项目会话可提交提案"}
		}
		value, e = s.proposeDocument(ctx, dir, p, call.Function.Arguments)
	} else if args.Action == "board" {
		value, e = s.boardCommand(dir, args)
	} else if args.Action == "ledger" {
		value, e = s.researchLedger(ctx, dir, args, p.program)
	} else {
		value, e = s.act(ctx, args, p.program)
	}
	if e != nil {
		return map[string]any{"error": e.Error()}
	}
	if _, _, ok := activeNavigation(ctx); !ok || ctx.Err() != nil {
		return map[string]any{"error": "任务已停止或授权已改变"}
	}
	if unlock != nil && s.Revision != before {
		if e = navigationSave(dir, s); e != nil {
			return map[string]any{"error": "地图保存失败，可从上次断点继续"}
		}
	}
	return value
}
func (s *surveyIndex) act(ctx context.Context, a navigationRequest, author string) (any, error) {
	if a.Receipt != "" {
		return nil, fmt.Errorf("编辑回执未经当前任务核对")
	}
	if a.Reference != "" && a.Action != "verify" {
		return nil, fmt.Errorf("交接引用请先用 verify 核对")
	}
	if len(a.Query) > 200 {
		return nil, fmt.Errorf("请缩短查询")
	}
	switch a.Action {
	case "probe":
		return s.probe(ctx, a)
	case "expand":
		return s.expand(ctx, a)
	case "survey":
		if err := s.advance(ctx, 96); err != nil {
			return nil, err
		}
	case "find":
		if root, err := s.openRoot(); err != nil {
			return nil, fmt.Errorf("项目根已变化，请重新选择")
		} else {
			root.Close()
		}
	case "verify", "note", "impact":
		f := s.Files[a.Path]
		if f.SHA == "" || !surveyAllowed(a.Path) || !surveySource(a.Path) {
			return nil, fmt.Errorf("请先更新地图并选择其中的文件")
		}
		if a.Reference != "" {
			if a.Reference != s.sourceReference(a.Path, f.SHA) || a.SHA != "" && a.SHA != f.SHA {
				return map[string]any{"stale": true, "next": "交接引用与当前项目、目录或文件版本不符，请重新核对入口"}, nil
			}
			a.SHA = f.SHA
		}
		root, err := s.openRoot()
		if err != nil {
			return nil, fmt.Errorf("项目目录不可读")
		}
		defer root.Close()
		current, _, err := surveyRead(root, a.Path, f)
		if err != nil || f.SHA != current.SHA {
			// Only a change observed on disk invalidates the shared index.
			// A caller quoting an older hash cannot poison current evidence.
			if !s.Invalid[a.Path] {
				if s.Invalid == nil {
					s.Invalid = map[string]bool{}
				}
				s.Invalid[a.Path] = true
				s.Revision++
			}
			return map[string]any{"stale": true, "revision": s.Revision, "next": "来源已变更，旧结论已停用，请 survey 后再次 verify"}, nil
		}
		if a.SHA != f.SHA || !s.current(a.Path) {
			return map[string]any{"stale": true, "next": "来源已变更或缺少完整摘要，请 survey 后再次 verify"}, nil
		}
		if a.Action == "impact" {
			return s.impact(a.Path), nil
		}
		if a.Action == "verify" {
			result := map[string]any{
				"verified": true, "scope": "仅验证结构与 SHA-256，未运行", "project": s.Project, "path": a.Path,
				"reference": s.sourceReference(a.Path, current.SHA), "revision": s.Revision, "checked_at": time.Now().UTC().Format(time.RFC3339Nano),
			}
			if a.Operation == "brief" {
				result["source"] = surveyFile{SHA: current.SHA}
			} else {
				result["root"], result["source"] = s.Root, current
			}
			return result, nil
		}
		text := strings.TrimSpace(a.Conclusion)
		if text == "" || len(text) > 640 {
			return nil, fmt.Errorf("请提交简短的结构判断")
		}
		n := surveyEvidence{Content: s.readContent, Path: a.Path, SHA: f.SHA, Author: author, When: time.Now().UTC().Format(time.RFC3339Nano), Conclusion: text, Kind: "结构判断，待实测", Basis: s.basis(s.graph(), a.Path)}
		prior := slices.IndexFunc(s.Evidence, func(old surveyEvidence) bool {
			return old.Content == n.Content && old.SHA == n.SHA && old.Path == n.Path && old.Author == author && old.Conclusion == text && old.Basis == n.Basis
		})
		if prior >= 0 {
			n = s.Evidence[prior] // A retry acknowledges the original observation and time.
		} else {
			s.Evidence = append(s.Evidence, n)
			if len(s.Evidence) > 32 {
				s.Evidence = s.Evidence[1:]
			}
			s.Revision++
		}
		return map[string]any{
			"ok": true, "duplicate": prior >= 0, "project": s.Project, "revision": s.Revision,
			"evidence": []surveyEvidence{n}, "scope": "仅记录结构判断，未运行。用 find 查看地图与冲突。",
		}, nil
	default:
		return nil, fmt.Errorf("未知调查动作")
	}
	return s.review(a.Query), nil
}
