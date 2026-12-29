// AI-CHAIN: code.entry -> executor.entry | Pass committed edits and checked sources to the original observer without reading a transcript. | partners | partners.navigation
package CORE

import (
	"context"
	"encoding/hex"
	"slices"
	"strconv"
	"strings"
)

const codingEditLimit = 8

// Keep one bounded handoff in the private map journal. The rolling activity
// window can expire while Aria is still checking the edited files.
type codingEditLog struct {
	Task             string
	Files            []codingEdit
	Truncated        bool
	Reads            []codingSource `json:",omitempty"`
	Sources          []codingSource `json:",omitempty"`
	SourcesTruncated bool           `json:",omitempty"`
}

type codingSource struct {
	Path      string `json:"path"`
	SHA       string `json:"sha256"`
	Reference string `json:"reference,omitempty"`
}

func (s codingSource) valid() bool {
	if !surveyAllowed(s.Path) || !surveySource(s.Path) || strings.ContainsAny(s.Path, "\\:") || len(s.SHA) != 64 {
		return false
	}
	_, err := hex.DecodeString(s.SHA)
	return err == nil
}

type codingEdit struct {
	Path      string `json:"path"`
	Line      int    `json:"line"`
	Added     int    `json:"added"`
	Removed   int    `json:"removed"`
	Receipt   string `json:"receipt"`
	SHA       string `json:"sha256"`
	Reference string `json:"reference,omitempty"`
}

func (e codingEdit) valid() bool {
	if e.Line < 1 || e.Added < 0 || e.Removed < 0 || len(e.Receipt) != 16 {
		return false
	}
	_, err := hex.DecodeString(e.Receipt)
	return err == nil && (codingSource{Path: e.Path, SHA: e.SHA}).valid()
}

// A generation that also took another message cannot attribute an edit to
// either input. Never pick an arbitrary request from a map in that case.
func codingEditTask(g navigationGrant, r AgentRecord) (string, string) {
	if r.ID == "" || r.Generation < 1 || pairedProgram(r) != "executor" || r.Spec.RequestID != "program/executor/pair/"+g.Project {
		return "", ""
	}
	var request string
	for id, generation := range r.TurnGenerations {
		if generation != r.Generation {
			continue
		}
		if id == "" || request != "" {
			return "", ""
		}
		request = id
	}
	o := r.TurnOrigins[request]
	key, ok := strings.CutPrefix(request, "mira:"+o.From+":")
	if !ok || !portableRequest.MatchString(key) || len(key) > 80 || o.Kind != "message" ||
		o.Hops != 1 || o.Scope != o.From || o.From == "" || o.Generation < 1 {
		return "", ""
	}
	return request, portableHash("coding-edit", navigationBinding(g), r.ID, strconv.Itoa(r.Generation), request, strconv.Itoa(o.Generation))
}

// A read contributes only a private candidate. Promotion needs an independent
// successful verify of the identical whole-file digest in the same task.
func recordCodingStep(log *mapLog, g navigationGrant, r AgentRecord, step mapStep, digest string) {
	if log.Owner != g.Token || step.Role != "executor" || step.Path == "" {
		return
	}
	switch step.Action {
	case "edit_file", "read_file", "patch", "verify", "stale":
	default:
		return
	}
	_, task := codingEditTask(g, r)
	if task == "" {
		return
	}
	edit := codingEdit{Path: step.Path, Line: step.Line, Added: step.Added,
		Removed: step.Removed, Receipt: step.Receipt, SHA: digest}
	read := codingSource{Path: step.Path, SHA: digest}
	okEdit := step.Action == "edit_file" && step.After == digest && edit.valid()
	okRead := step.Action == "read_file" && read.valid()
	if log.Edits == nil || log.Edits.Task != task {
		if !okEdit && !okRead {
			return
		}
		log.Edits = &codingEditLog{Task: task}
	}
	edits := log.Edits
	samePath := func(s codingSource) bool { return s.Path == step.Path }
	if step.Action == "verify" {
		i := slices.IndexFunc(edits.Reads, samePath)
		if i < 0 {
			return
		}
		read = edits.Reads[i]
		edits.Reads = slices.Delete(edits.Reads, i, i+1)
		if read.SHA != step.After {
			return
		}
		edits.Sources = append(edits.Sources, read)
		if len(edits.Sources) > codingEditLimit {
			edits.Sources = edits.Sources[len(edits.Sources)-codingEditLimit:]
			edits.SourcesTruncated = true
		}
		return
	}
	// A new read of different bytes invalidates the old proof. An edit or
	// stale receipt also prevents that path from being handed off as read-only.
	if okRead && slices.Contains(edits.Sources, read) {
		return
	}
	edits.Reads = slices.DeleteFunc(edits.Reads, samePath)
	edits.Sources = slices.DeleteFunc(edits.Sources, samePath)
	if step.Action == "read_file" {
		if okRead && !slices.ContainsFunc(edits.Files, func(e codingEdit) bool { return e.Path == step.Path }) {
			edits.Reads = append(edits.Reads, read)
			if len(edits.Reads) > codingEditLimit {
				edits.Reads = edits.Reads[len(edits.Reads)-codingEditLimit:]
				edits.SourcesTruncated = true
			}
		}
		return
	}
	if step.Action == "stale" {
		return
	}
	// The latest successful edit on a path supersedes its earlier version.
	edits.Files = slices.DeleteFunc(edits.Files, func(e codingEdit) bool { return e.Path == step.Path })
	if !okEdit {
		return
	}
	if len(edits.Files) >= codingEditLimit {
		edits.Truncated = true
		edits.Files = edits.Files[len(edits.Files)-codingEditLimit+1:]
	}
	edits.Files = append(edits.Files, edit)
}

// Read the private handoff with the same project grant as project_map. Do
// not hold the navigation lock while reading files or block revocation.
func (p *portableRun) codingResultEvidence(ctx context.Context, r AgentRecord, request string, out map[string]any) {
	g, ok := ctx.Value(navigationKey{}).(navigationGrant)
	if !ok || r.State != "completed" || r.Error != "" || p.scope != "project/"+g.Project ||
		!delegatedPartnerTurnLocked(p.record, r) || !toolAllowed(ctx, "project_map") {
		return
	}
	id, task := codingEditTask(g, r)
	if task == "" || request != id {
		return
	}
	dir := navigationDir(p.manager.config, g.Project)
	unlock := navigationLock(dir)
	log := boardLog(dir, g.Token).Edits
	if log == nil || log.Task != task || len(log.Files)+len(log.Sources) == 0 ||
		len(log.Files) > codingEditLimit || len(log.Sources) > codingEditLimit {
		unlock()
		return
	}
	s, err := navigationIndex(dir, g)
	unlock()
	if err != nil {
		return
	}
	// Verify each unique path once. Edits take precedence, including if the
	// file was read again after the write or is now stale.
	seen := map[string]bool{}
	verify := func(path, sha string) string {
		if seen[path] || ctx.Err() != nil {
			return ""
		}
		seen[path] = true
		v, err := s.act(ctx, navigationRequest{Action: "verify", Path: path, SHA: sha}, "workspace")
		result, _ := v.(map[string]any)
		if err != nil || result["verified"] != true {
			return ""
		}
		ref, _ := result["reference"].(string)
		return ref
	}
	edits := make([]codingEdit, 0, len(log.Files))
	for _, file := range log.Files {
		if file.valid() {
			if file.Reference = verify(file.Path, file.SHA); file.Reference != "" {
				edits = append(edits, file)
			}
		}
	}
	sources := make([]codingSource, 0, len(log.Sources))
	for _, file := range log.Sources {
		if file.valid() {
			if file.Reference = verify(file.Path, file.SHA); file.Reference != "" {
				sources = append(sources, file)
			}
		}
	}
	if len(edits)+len(sources) == 0 {
		return
	}
	// toolAllowed re-loads the grant through activeNavigation and compares
	// the entire binding (including its permission epoch) with the frozen one.
	now, err := p.manager.Status(p.manager.owner, r.ID)
	if err != nil || now.State != "completed" || now.Generation != r.Generation || !toolAllowed(ctx, "project_map") {
		return
	}
	if len(edits) > 0 {
		out["edits"] = edits
	}
	if len(sources) > 0 {
		out["sources"] = sources
	}
	if log.Truncated || len(edits) != len(log.Files) {
		out["edits_truncated"] = true
	}
	if log.SourcesTruncated || len(sources) != len(log.Sources) {
		out["sources_truncated"] = true
	}
}
