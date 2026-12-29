// AI-CHAIN: code.canvas -> core.rpc | Local project structure, versioned observations and confirmed edits | partners | partners.navigation
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
)

// An observation is never a transcript. No arguments, file body, command
// output, contact IDs or absolute paths are copied into the board journal.
type mapStep struct {
	Role      string `json:"role"`
	Action    string `json:"action"`
	Path      string `json:"path,omitempty"`
	At        int64  `json:"at"`
	Line      int    `json:"line,omitempty"`
	EndLine   int    `json:"end_line,omitempty"`
	Added     int    `json:"added,omitempty"`
	Removed   int    `json:"removed,omitempty"`
	Before    string `json:"before,omitempty"`
	After     string `json:"after,omitempty"`
	Directory bool   `json:"directory,omitempty"`
	Count     int    `json:"count,omitempty"`
	Hunks     int    `json:"hunks,omitempty"`
	Change    string `json:"change,omitempty"`
	Receipt   string `json:"receipt"`
}
type mapLog struct {
	Owner string
	Steps []mapStep
	Edits *codingEditLog `json:"edits,omitempty"`
}
type mapCard struct {
	Key       string `json:"key"`
	Name      string `json:"name"`
	Files     int    `json:"files"`
	Documents int    `json:"documents"`
	At        int64  `json:"at"`
}
type boardNode struct {
	Path    string `json:"path"`
	Kind    string `json:"kind"`
	Links   int    `json:"links"`
	Imports int    `json:"imports,omitempty"`
	Users   int    `json:"users,omitempty"`
}
type boardData struct {
	Connected bool                `json:"connected"`
	Name      string              `json:"name"`
	Revision  int                 `json:"revision"`
	Files     int                 `json:"files"`
	Documents int                 `json:"documents"`
	Links     int                 `json:"links"`
	Pending   int                 `json:"pending"`
	Gaps      int                 `json:"gaps"`
	Listed    int                 `json:"listed"`
	Skipped   int                 `json:"skipped"`
	Unread    int                 `json:"unread"`
	Stale     int                 `json:"stale"`
	Limited   bool                `json:"limited"`
	Content   bool                `json:"content"`
	Focus     string              `json:"focus,omitempty"`
	Nodes     []boardNode         `json:"nodes,omitempty"`
	Edges     [][2]int            `json:"edges,omitempty"`
	Docs      []string            `json:"docs,omitempty"`
	Agreement []projectSection    `json:"agreement,omitempty"`
	Notes     []map[string]string `json:"notes,omitempty"`
	Steps     []mapStep           `json:"steps,omitempty"`
	Kept      []mapCard           `json:"kept,omitempty"`
	Stamp     string              `json:"stamp,omitempty"`
}

func boardStamp(dir string, g navigationGrant) string {
	stamp := navigationBinding(g)
	for _, n := range []string{"structure.json", "map-events.json", "map-shelf.json", "project-plan.json"} {
		if f, e := os.Stat(filepath.Join(dir, n)); e == nil {
			stamp += fmt.Sprintf("/%d/%d", f.ModTime().UnixNano(), f.Size())
		}
	}
	return portableHash("canvas", stamp)
}
func boardLog(dir, token string) mapLog {
	var l mapLog
	b, err := readGroupSnapshot(filepath.Join(dir, "map-events.json"))
	if err != nil || json.Unmarshal(b, &l) != nil || l.Owner != token {
		return mapLog{Owner: token}
	}
	return l
}
func boardShelf(dir string) ([]mapCard, error) {
	b, e := readGroupSnapshot(filepath.Join(dir, "map-shelf.json"))
	if os.IsNotExist(e) {
		return nil, nil
	}
	var rows []mapCard
	if e != nil || json.Unmarshal(b, &rows) != nil {
		return nil, fmt.Errorf("项目收藏暂不可读，已保留原件")
	}
	return rows, nil
}
func isMapDoc(name string) bool {
	ext := strings.ToLower(path.Ext(name))
	return ext == ".md" || ext == ".mdx" || ext == ".markdown" || researchKind(name) == "document"
}

// Keep chronological storage and newest-first display. Reserve up to half
// for each partner, lending unused space to the active partner.
func recentMapSteps(rows []mapStep, limit int) []mapStep {
	var observer, executor int
	for _, step := range rows {
		switch step.Role {
		case "workspace":
			observer++
		case "executor":
			executor++
		}
	}
	observer, executor = limit-min(limit/2, executor), limit-min(limit/2, observer)
	out := make([]mapStep, 0, min(len(rows), limit))
	for i := len(rows) - 1; i >= 0 && len(out) < limit; i-- {
		switch rows[i].Role {
		case "workspace":
			if observer == 0 {
				continue
			}
			observer--
		case "executor":
			if executor == 0 {
				continue
			}
			executor--
		}
		out = append(out, rows[i])
	}
	return out
}

func (s *surveyIndex) projectBoard(dir string, compact bool) boardData {
	data := boardData{Connected: true, Name: filepath.Base(s.Root), Revision: s.Revision, Pending: len(s.Pending), Gaps: s.Unread + len(s.Invalid), Limited: s.Limited, Content: s.readContent}
	data.Listed, data.Skipped, data.Unread, data.Stale = s.Listed, s.Skipped, s.Unread, len(s.Invalid)
	data.Kept, _ = boardShelf(dir)
	if !compact {
		if book, err := loadProjectBook(dir, s.Project); err == nil && book.Revision > 0 {
			sheet := book.view(planScope(dir, s.Project), projectPlanAction{}, true)
			for _, key := range planNames {
				if item, ok := sheet.Sections[key]; ok {
					item.Text = utf8Prefix(item.Text, 420)
					data.Agreement = append(data.Agreement, item)
				}
			}
		}
	}
	// Larger projections are desktop-only. Keep the compact tool response bounded.
	maxNodes, maxSteps := 48, 24
	if compact {
		maxNodes, maxSteps = 4, 3
	}
	data.Steps = recentMapSteps(boardLog(dir, s.Token).Steps, maxSteps)
	graph := s.graph()
	type rankedPath struct {
		name  string
		score int
	}
	names := make([]rankedPath, 0, len(s.Files))
	boost := map[string]int{}
	for name, file := range s.Files {
		if !s.current(name) {
			continue
		}
		data.Links += len(graph.down[name])
		score := min(30, len(graph.up[name])*3+len(graph.down[name]))
		if s.Focus == name {
			score += 1000
		}
		if file.Entry != "" {
			score += 35
			boost[file.Entry] += 38
		}
		switch strings.ToLower(path.Base(name)) {
		case "readme.md", "agents.md":
			score += 50
		case "main.go", "main.py", "index.html", "index.ts", "app.mjs", "main.cjs":
			score += 32
		}
		names = append(names, rankedPath{name: name, score: score})
	}
	data.Files = len(names)
	for i := len(s.Evidence) - 1; i >= 0 && len(data.Notes) < 4; i-- {
		e := s.Evidence[i]
		if e.Content && !s.readContent || !s.current(e.Path) || s.Files[e.Path].SHA != e.SHA || e.Basis != "" && e.Basis != s.basis(graph, e.Path) {
			continue
		}
		data.Notes = append(data.Notes, map[string]string{"path": e.Path, "author": e.Author, "text": e.Conclusion})
		boost[e.Path] += 54
	}
	for i, step := range data.Steps {
		if step.Path != "" {
			boost[step.Path] += max(1, 120-i*14)
		}
	}
	if s.current(s.Focus) {
		data.Focus = s.Focus
	}
	// Sort once after scoring actual activity. Resolve equal scores by path
	// so identical receipts always produce the same board.
	for i := range names {
		names[i].score += boost[names[i].name]
	}
	slices.SortFunc(names, func(a, b rankedPath) int {
		if d := b.score - a.score; d != 0 {
			return d
		}
		return strings.Compare(a.name, b.name)
	})
	for _, entry := range names {
		name := entry.name
		if isMapDoc(name) {
			data.Documents++
			if len(data.Docs) < 6 {
				data.Docs = append(data.Docs, name)
			}
		}
	}
	ids := map[string]int{}
	add := func(n string) {
		if _, ok := ids[n]; ok || len(ids) >= maxNodes || !s.current(n) || isMapDoc(n) {
			return
		}
		ids[n] = len(data.Nodes)
		data.Nodes = append(data.Nodes, boardNode{Path: n, Kind: researchKind(n), Links: len(graph.up[n]) + len(graph.down[n]), Imports: len(graph.down[n]), Users: len(graph.up[n])})
	}
	// One large dependency fan-out must not hide the other partner's latest file.
	add(data.Focus)
	pinned := map[string]bool{}
	for _, step := range data.Steps {
		if !pinned[step.Role] && s.current(step.Path) && !isMapDoc(step.Path) {
			add(step.Path)
			pinned[step.Role] = true
		}
	}
	for _, entry := range names {
		n := entry.name
		if isMapDoc(n) {
			continue
		}
		add(n)
		for _, near := range [][]string{graph.down[n], graph.up[n]} {
			for _, dep := range near {
				add(dep)
				if len(ids) >= maxNodes-2 {
					break
				}
			}
		}
		if len(ids) >= maxNodes {
			break
		}
	}
	for i, n := range data.Nodes {
		for _, dep := range graph.down[n.Path] {
			if j, ok := ids[dep]; ok && i != j {
				data.Edges = append(data.Edges, [2]int{i, j})
			}
		}
	}
	if compact {
		data.Edges = nil
		data.Notes = data.Notes[:min(2, len(data.Notes))]
		data.Docs = data.Docs[:min(3, len(data.Docs))]
		data.Kept = nil
	}
	return data
}

// Shelf cards contain only the explicitly retained project name and totals.
// Removing a card cannot unlink the live grant, edit the index or touch files.
func (s *surveyIndex) boardCommand(dir string, a navigationRequest) (any, error) {
	switch a.Operation {
	case "", "read":
		return s.projectBoard(dir, true), nil
	case "focus":
		if a.Path != "" && !s.current(a.Path) {
			return nil, fmt.Errorf("请指定已核对的项目相对路径")
		}
		s.Focus = a.Path
		s.Revision++
		return map[string]any{"focus": s.Focus}, nil
	case "list", "keep", "remove":
		cards, err := boardShelf(dir)
		if err != nil {
			return nil, err
		}
		if a.Operation == "list" {
			return cards, nil
		}
		key := portableHash("kept", s.Project, s.Token)[:16]
		remove := a.Query
		if a.Operation == "keep" {
			remove = key
		} else if remove == key {
			return nil, fmt.Errorf("只可移除过去的地图卡片")
		}
		next := make([]mapCard, 0, len(cards)+1)
		if a.Operation == "keep" {
			total := 0
			for n := range s.Files {
				if s.current(n) && isMapDoc(n) {
					total++
				}
			}
			next = append(next, mapCard{key, filepath.Base(s.Root), s.visitedCurrent(), total, time.Now().UnixMilli()})
		}
		for _, c := range cards {
			if c.Key != remove {
				next = append(next, c)
			}
		}
		if a.Operation == "remove" && len(next) == len(cards) {
			return nil, fmt.Errorf("未找到旧项目卡片")
		}
		if len(next) > 32 {
			return nil, fmt.Errorf("已收藏 32 项，请先移除旧项目卡片")
		}
		if err = privatefile.WriteSnapshot(filepath.Join(dir, "map-shelf.json"), rawJSON(next)); err != nil {
			return nil, err
		}
		return map[string]any{"kept": len(next)}, nil
	}
	return nil, fmt.Errorf("未知地图指令")
}

func mapPath(root, workdir, name string) string {
	if name == "" {
		return ""
	}
	if !filepath.IsAbs(name) {
		if workdir == "" {
			workdir = root
		} else if !filepath.IsAbs(workdir) {
			workdir = filepath.Join(root, workdir)
		}
		name = filepath.Join(workdir, name)
	}
	rel, e := relCaseAware(root, name)
	rel = filepath.ToSlash(rel)
	if e != nil || !surveyAllowed(rel) || !surveySource(rel) {
		return ""
	}
	return rel
}
func mapReceipt(g navigationGrant, role string, call ToolCall, r ToolReceipt) []mapStep {
	if r.Key == "" {
		return nil
	}
	// The durable receipt keeps the outer toolbox call for replay. Read its
	// inner operation only here; never re-open a tool or execute the call.
	if call.Function.Name == "toolbox" {
		a, err := unpackPortable(call)
		if err != nil || a.Action != "call" || portableService(a.Name) || a.Name == "toolbox" {
			return nil
		}
		call.Function.Name, call.Function.Arguments = a.Name, string(a.Arguments)
	}
	id := portableHash("receipt", g.Token, r.Key)[:16]
	step := mapStep{Role: role, At: time.Now().UnixMilli(), Receipt: id}
	switch call.Function.Name {
	case "apply_patch":
		if r.Patch == nil || !r.Patch.OK {
			return nil
		}
		var a struct{ Workdir string }
		if json.Unmarshal([]byte(call.Function.Arguments), &a) != nil {
			return nil
		}
		var rows []mapStep
		for _, f := range r.Patch.Files {
			names := []string{f.Path}
			if f.NewPath != "" && f.NewPath != f.Path {
				names = append(names, f.NewPath)
			}
			for _, name := range names {
				x := step
				x.Path = mapPath(g.Root, a.Workdir, name)
				if x.Path == "" {
					continue
				}
				x.Action = "patch"
				x.Hunks = len(f.Hunks)
				switch f.Operation {
				case "add", "update", "delete", "move", "rename", "create":
					x.Change = f.Operation
				}
				if f.NewPath != "" && f.NewPath != f.Path {
					x.Change = "move"
				}
				x.Added = f.Added
				x.Removed = f.Removed
				if len(f.Hunks) > 0 {
					x.Line = f.Hunks[0].NewStart
				}
				rows = append(rows, x)
			}
		}
		return rows
	case "glob_files", "grep_search":
		// Use the tool's resolved result, never the model's query, pattern,
		// matching lines or an unverified directory from call arguments.
		var out struct {
			OK    bool
			Path  string
			Total int
		}
		if json.Unmarshal([]byte(r.Output), &out) != nil || !out.OK || !filepath.IsAbs(out.Path) {
			return nil
		}
		real, err := filepath.EvalSymlinks(out.Path)
		if err != nil || !sameCodingProjectRoot(real, out.Path) {
			return nil
		}
		rel, err := filepath.Rel(g.Root, real)
		name := filepath.ToSlash(rel)
		if err != nil || (name != "." && !surveyAllowed(name)) {
			return nil
		}
		file, err := os.Stat(real)
		if err != nil || (!file.IsDir() && !surveySource(name)) {
			return nil
		}
		step.Path, step.Directory, step.Action, step.Count = name, file.IsDir(), call.Function.Name, max(out.Total, 0)
	case "edit_file", "read_file":
		var out struct {
			OK      bool
			Path    string
			Added   int `json:"added_lines"`
			Removed int `json:"removed_lines"`
			Start   int `json:"start_line"`
			End     int `json:"end_line"`
			Total   int `json:"total_lines"`
		}
		if json.Unmarshal([]byte(r.Output), &out) != nil || !out.OK {
			return nil
		}
		step.Path = mapPath(g.Root, "", out.Path)
		if step.Path == "" {
			return nil
		}
		step.Action = call.Function.Name
		step.Added = out.Added
		step.Removed = out.Removed
		step.Line = out.Start
		// The tool can truncate a requested range at its byte or line budget.
		if step.Action == "read_file" && out.Start > 0 && out.End > out.Start && (out.Total == 0 || out.End <= out.Total) {
			step.EndLine = out.End
		}
	case "exec_command", "terminal":
		// Observe only the verified working directory inside the granted root,
		// never the command line, arguments, environment, or stdout/stderr.
		var out struct {
			OK        bool   `json:"ok"`
			CommandOK *bool  `json:"command_ok"`
			Workdir   string `json:"workdir"`
			ExitCode  *int   `json:"exit_code"`
		}
		if json.Unmarshal([]byte(r.Output), &out) != nil || !out.OK || !filepath.IsAbs(out.Workdir) {
			return nil
		}
		if out.CommandOK != nil && !*out.CommandOK {
			return nil
		}
		if out.ExitCode != nil && *out.ExitCode != 0 {
			return nil
		}
		real, err := filepath.EvalSymlinks(out.Workdir)
		if err != nil || !sameCodingProjectRoot(real, out.Workdir) {
			return nil
		}
		rel, err := filepath.Rel(g.Root, real)
		name := filepath.ToSlash(rel)
		if err != nil || (name != "." && !surveyAllowed(name)) {
			return nil
		}
		file, err := os.Stat(real)
		if err != nil || !file.IsDir() {
			return nil
		}
		step.Path, step.Directory, step.Action = name, true, "exec_command"
	case "project_map":
		var a navigationRequest
		var result struct {
			Error     string
			OK        *bool
			Stale     bool
			Verified  bool
			Project   string
			Reference string
			Source    struct {
				SHA string `json:"sha256"`
			}
			Focus    string
			Path     string
			Line     int
			State    string
			Saved    *bool
			Proposal string `json:"proposal_id"`
			Matches  []struct {
				Path string
				Line int
			}
		}
		if json.Unmarshal([]byte(call.Function.Arguments), &a) != nil || json.Unmarshal([]byte(r.Output), &result) != nil || result.Error != "" || result.OK != nil && !*result.OK {
			return nil
		}
		switch a.Action {
		case "board":
			// A plain board read can echo an old focus. Only a confirmed,
			// explicit selection is a new location on the shared timeline.
			if a.Operation != "focus" || result.Stale || result.Focus == "" || result.Focus != a.Path || !surveyAllowed(result.Focus) || !surveySource(result.Focus) {
				return nil
			}
			step.Action, step.Path = "focus", result.Focus
			return []mapStep{step}
		case "proposal":
			// A review request is not a file edit. Copy only the location
			// confirmed by the paired executor's receipt, never its patch.
			if role != "executor" || !g.ReadContent || result.Stale || result.State != "pending_review" ||
				result.Proposal == "" || result.Saved == nil || *result.Saved || result.Line < 1 ||
				result.Path != a.Path || !codeDocumentAllowed(result.Path) {
				return nil
			}
			step.Action, step.Path, step.Line = "proposal", result.Path, result.Line
			return []mapStep{step}
		case "verify":
			step.Action = "verify"
			if !result.Stale {
				source := codingSource{Path: result.Path, SHA: result.Source.SHA}
				index := surveyIndex{Project: g.Project, Token: g.Token}
				if !result.Verified || result.Project != g.Project || result.Path != a.Path || !source.valid() ||
					result.Reference != index.sourceReference(source.Path, source.SHA) ||
					a.Reference != "" && a.Reference != result.Reference || a.SHA != "" && a.SHA != source.SHA {
					return nil
				}
				step.Path, step.After = source.Path, source.SHA
				return []mapStep{step}
			}
		case "note", "survey", "find", "impact", "probe", "expand", "ledger":
			step.Action = a.Action
		default:
			return nil
		}
		if result.Stale {
			step.Action = "stale"
		}
		if a.Action == "probe" {
			// A query path can be missing or have no match. Keep only the
			// returned relative locations, never terms, snippets or commands.
			seen := map[string]bool{}
			var rows []mapStep
			for _, hit := range result.Matches {
				if seen[hit.Path] || !surveyAllowed(hit.Path) || !surveySource(hit.Path) {
					continue
				}
				seen[hit.Path] = true
				if len(rows) < 6 {
					row := step
					row.Path, row.Line = hit.Path, max(hit.Line, 0)
					rows = append(rows, row)
				}
			}
			if len(rows) == 0 {
				return []mapStep{step}
			}
			for i := range rows {
				rows[i].Count = len(seen)
			}
			slices.Reverse(rows)
			return rows
		}
		step.Path = mapPath(g.Root, "", a.Path)
		if step.Path == "" && len(a.Paths) == 1 {
			step.Path = mapPath(g.Root, "", a.Paths[0])
		}
		if step.Path == "" && len(a.Items) == 1 {
			step.Path = mapPath(g.Root, "", a.Items[0].Path)
		}
	default:
		return nil
	}
	return []mapStep{step}
}
func recordMapReceipt(ctx context.Context, call ToolCall, r *ToolReceipt, digest string) {
	switch call.Function.Name {
	case "apply_patch", "edit_file", "read_file", "project_map", "glob_files", "grep_search", "exec_command", "terminal", "toolbox":
	default:
		return
	}
	if _, ok := ctx.Value(navigationKey{}).(navigationGrant); !ok {
		return
	}
	p, g, ok := activeNavigation(ctx)
	if !ok {
		return
	}
	steps := mapReceipt(g, p.program, call, *r)
	if len(steps) == 0 {
		return
	}
	dir := navigationDir(p.manager.config, g.Project)
	defer navigationLock(dir)()
	if _, _, ok := activeNavigation(ctx); !ok {
		return
	}
	if (digest != "" || steps[0].Action == "verify") && !toolAllowed(ctx, "project_map") {
		digest = ""
		steps[0].After = ""
	}
	if !commitMapSteps(dir, g, steps, &p.record, digest) || digest == "" || len(steps) != 1 || ctx.Err() != nil {
		return
	}
	attachMapFileVersion(dir, g, steps[0], digest, r)
}

// Match the exact I/O bytes to the current index, even for a one-line read
// or when another writer raced the edit. Only verify reopens the file and
// issues a verified reference. Never refresh a stale index on a read.
func attachMapFileVersion(dir string, g navigationGrant, step mapStep, digest string, r *ToolReceipt) {
	switch step.Action {
	case "read_file":
		s, err := navigationIndex(dir, g)
		if err != nil || !s.current(step.Path) || s.Files[step.Path].SHA != digest {
			return
		}
	case "edit_file":
		if step.After != digest {
			return
		}
	default:
		return
	}
	var output map[string]json.RawMessage
	if json.Unmarshal([]byte(r.Output), &output) == nil && output != nil {
		output["project_map"] = rawJSON(map[string]string{"path": step.Path, "sha256": digest, "receipt": step.Receipt})
		r.Output = string(rawJSON(output))
	}
}

func commitMapSteps(dir string, g navigationGrant, steps []mapStep, actor *AgentRecord, digest string) bool {
	if len(steps) == 0 {
		return false
	}
	log := boardLog(dir, g.Token)
	for _, v := range log.Steps {
		if v.Receipt == steps[0].Receipt {
			return false
		}
	}
	if steps[0].Action == "patch" || steps[0].Action == "edit_file" {
		s, e := navigationIndex(dir, g)
		if e != nil {
			return false
		}
		root, e := s.openRoot()
		if e != nil {
			return false
		}
		defer root.Close()
		if s.Files == nil {
			s.Files = map[string]surveyFile{}
		}
		for i := range steps {
			v := &steps[i]
			prior := s.Files[v.Path]
			v.Before = prior.SHA
			if i >= 16 {
				if s.Invalid == nil {
					s.Invalid = map[string]bool{}
				}
				s.Invalid[v.Path] = true
				continue
			}
			v.After, _ = s.refreshSurveyFile(root, v.Path)
		}
		s.Revision++
		if navigationSave(dir, s) != nil {
			return false
		}
	}
	if actor != nil {
		for _, step := range steps {
			recordCodingStep(&log, g, *actor, step, digest)
		}
	}
	log.Steps = append(log.Steps, steps...)
	if len(log.Steps) > 48 {
		log.Steps = recentMapSteps(log.Steps, 48)
		slices.Reverse(log.Steps)
	}
	return privatefile.WriteSnapshot(filepath.Join(dir, "map-events.json"), rawJSON(log)) == nil
}
