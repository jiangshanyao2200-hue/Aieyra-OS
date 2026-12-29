package CORE

import (
	"context"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestMatrixSelectionRejectsChangedEnvironment(t *testing.T) {
	m, err := newMatrixComputer("", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	ctx := context.Background()
	p := m.state.Projects["默认项目"]
	current := matrixSelection{Computer: m.state.ID, Owner: p.Owner, Backend: p.Backend, Container: p.Container}
	check := func(expected matrixSelection) error {
		_, err := m.manage(ctx, pcRequest{Action: "catalog", Project: p.Name, Expected: &expected})
		return err
	}
	if err := check(current); err != nil {
		t.Fatal(err)
	}
	for _, change := range []func(*matrixSelection){
		func(v *matrixSelection) { v.Owner = matrixToken() },
		func(v *matrixSelection) { v.Computer = matrixToken() },
		func(v *matrixSelection) { v.Backend = "debian" },
		func(v *matrixSelection) { v.Container = "old" },
	} {
		old := current
		change(&old)
		if err := check(old); err == nil {
			t.Fatalf("accepted stale binding %+v", old)
		}
	}
	ref := m.toolTarget(p)
	p.Backend = "debian"
	if _, err := m.library(ctx, p, "Aria", "catalog", matrixToolArgs{TargetID: ref}); err == nil {
		t.Fatal("changed engine accepted")
	}
	p.Backend = current.Backend
	p.Owner = matrixToken()
	if m.toolTarget(p) == ref {
		t.Fatal("same label redirected to replacement owner")
	}
}

func TestMatrixBoundReceiptRejectsOldGrantsAndChecksOutput(t *testing.T) {
	root := t.TempDir()
	m, err := newMatrixComputer("", root)
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	ctx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{record: AgentRecord{ID: "unit-job", Generation: 9}})
	p := m.state.Projects["默认项目"]
	d := sampleMatrixTool()
	s, err := m.shelf()
	if err != nil {
		t.Fatal(err)
	}
	hash, err := m.propose(ctx, s, p, d, "Aria", "")
	if err != nil {
		t.Fatal(err)
	}
	s.Verified[hash] = "fixture"
	grant := s.grant(p, d.ID)
	grant.Active = d.Version
	grant.Allow = []string{"Aria"}
	grant.Revision = 2
	if err = m.saveShelf(s); err != nil {
		t.Fatal(err)
	}
	ref := m.toolTarget(p)
	rows := m.catalog(s, p, "Aria", false).([]map[string]any)
	if len(rows) != 1 || rows[0]["target_id"] != ref || rows[0]["grant_revision"] != uint64(2) {
		t.Fatal(rows)
	}
	args := matrixToolArgs{Tool: d.ID, Version: d.Version, TargetID: ref, GrantRevision: 1}
	if _, e := m.library(ctx, p, "Aria", "run", args); e == nil || !strings.Contains(e.Error(), "授权已变化") {
		t.Fatal(e)
	}
	dir := filepath.Join(m.projectPath(p), "artifacts")
	if err = matrixEnsureDir(dir); err != nil {
		t.Fatal(err)
	}
	content := []byte("synthetic result")
	rec := matrixReceipt{ID: matrixToken(), Tool: d.ID, Version: d.Version, Actor: "Aria", Action: "run", TargetKind: "isolated_tool", TargetID: ref, Digest: matrixSHA(content), Artifact: d.ID + "-" + matrixToken() + ".txt", State: "completed"}
	if verifyMatrixArtifact(dir, rec) == nil {
		t.Fatal("missing artifact verified")
	}
	if err = atomicWorkspaceFile(dir, rec.Artifact, content); err != nil {
		t.Fatal(err)
	}
	if err = verifyMatrixArtifact(dir, rec); err != nil {
		t.Fatal(err)
	}
	rec.Verified = true
	if err = m.record(ctx, s, p, rec); err != nil {
		t.Fatal(err)
	}
	m.close()
	reopened, err := newMatrixComputer("", root)
	if err != nil {
		t.Fatal(err)
	}
	defer reopened.close()
	p = reopened.state.Projects[p.Name]
	s, err = reopened.shelf()
	if err != nil {
		t.Fatal(err)
	}
	page, err := reopened.ledger(ctx, s, p, 0, ref)
	if err != nil || len(page.Rows) != 1 {
		t.Fatal(page, err)
	}
	row := page.Rows[0]
	if !row.Verified || row.ID != rec.ID || row.Revision != 2 || row.TaskID != "unit-job" || row.Generation != 9 || row.TargetID != reopened.toolTarget(p) {
		t.Fatal(row)
	}
	if err = atomicWorkspaceFile(dir, rec.Artifact, []byte("edited outside")); err != nil {
		t.Fatal(err)
	}
	if verifyMatrixArtifact(dir, rec) == nil {
		t.Fatal("modified output verified")
	}
	if _, err = reopened.artifact(s, p, row.Position, row.Artifact); err == nil {
		t.Fatal("modified output returned")
	}
}

func TestMatrixShelfRejectsIncompleteIndex(t *testing.T) {
	root := t.TempDir()
	m, err := newMatrixComputer("", root)
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	dir := m.shelfRoot()
	if err := matrixEnsureDir(dir); err != nil {
		t.Fatal(err)
	}
	for name, data := range map[string]string{
		"empty": "{}", "null": "null", "partial": `{"Schema":1,"Versions":{},"Verified":{},"Projects":{}}`,
		"unknown":        `{"Schema":1,"Versions":{},"Verified":{},"Projects":{},"History":{},"OtherLibrary":true}`,
		"missing-owner":  `{"Schema":1,"Versions":{},"Verified":{},"Projects":{"owner":null},"History":{}}`,
		"extra-document": `{"Schema":1,"Versions":{},"Verified":{},"Projects":{},"History":{}} {}`,
	} {
		t.Run(name, func(t *testing.T) {
			if err := atomicWorkspaceFile(dir, "index.json", []byte(data)); err != nil {
				t.Fatal(err)
			}
			if _, err := m.shelf(); err == nil {
				t.Error("invalid library accepted as an empty shelf")
			}
			if got, err := os.ReadFile(filepath.Join(dir, "index.json")); err != nil || string(got) != data {
				t.Error("original library changed")
			}
		})
	}
}

func TestMatrixLedgerRotationRestartAndIntegrity(t *testing.T) {
	root := t.TempDir()
	m, err := newMatrixComputer("", root)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { m.close() }()
	ctx := context.Background()
	p := m.state.Projects["默认项目"]
	s, err := m.shelf()
	if err != nil {
		t.Fatal(err)
	}
	file := "outline-" + matrixToken() + ".txt"
	dir := filepath.Join(m.projectPath(p), "artifacts")
	if err = matrixEnsureDir(dir); err != nil {
		t.Fatal(err)
	}
	output := []byte("旧版成果")
	if err = atomicWorkspaceFile(dir, file, output); err != nil {
		t.Fatal(err)
	}
	if err = matrixEnsureDir(m.shelfRoot()); err != nil {
		t.Fatal(err)
	}
	// Same JSON shape as a pre-ledger receipt. Reading never invents a task.
	if err = atomicWorkspaceFile(m.shelfRoot(), "index.json", rawJSON(map[string]any{
		"Schema": 1, "Versions": s.Versions, "Verified": s.Verified, "Projects": s.Projects,
		"History": map[string]any{p.Owner: []map[string]string{{"Actor": "Aria", "Tool": "outline", "Action": "run", "Version": "1.0.0", "Time": "2026-12-12T12:00:00Z", "Digest": matrixSHA(output), "Artifact": file}}},
	})); err != nil {
		t.Fatal(err)
	}
	s, err = m.shelf()
	if err != nil {
		t.Fatal(err)
	}
	add := func() {
		t.Helper()
		if e := m.record(ctx, s, p, matrixReceipt{Action: "trial", Actor: "用户", Tool: "outline", Version: "1.0.1", Status: "完成"}); e != nil {
			t.Fatal(e)
		}
	}
	for range 59 {
		add()
	}
	head, err := m.ledger(ctx, s, p, 0, "")
	if err != nil || len(head.Rows) != 20 || head.Next != 40 {
		t.Fatal(head.Next, err)
	}
	add()
	if len(s.History[p.Owner]) > 60 || len(s.Archives[p.Owner]) != 1 {
		t.Fatal("rotation not bounded")
	}
	second, err := m.ledger(ctx, s, p, head.Next, "")
	if err != nil || second.Next != 20 || second.Rows[0].Position != 40 || second.Rows[19].Position != 21 {
		t.Fatal("cursor drift", err)
	}
	for range 250 {
		add()
	}
	m.close()
	m, err = newMatrixComputer("", root)
	if err != nil {
		t.Fatal(err)
	}
	p = m.state.Projects["默认项目"]
	s, err = m.shelf()
	if err != nil {
		t.Fatal(err)
	}
	found, err := m.ledger(ctx, s, p, 0, "ARiA")
	if err != nil || len(found.Rows) != 0 || found.Total != 311 || found.Next != 11 {
		t.Fatal("query budget", found, err)
	}
	found, err = m.ledger(ctx, s, p, found.Next, "ARiA")
	if err != nil || len(found.Rows) != 1 || found.Rows[0].Position != 1 || found.Rows[0].ID != "" {
		t.Fatal("legacy receipt", found, err)
	}
	req := matrixToolArgs{Position: 1, Text: file}
	got, err := m.library(ctx, p, "用户", "artifact", req)
	if err != nil || got != string(output) {
		t.Fatal(got, err)
	}
	for _, act := range []string{"artifact", "ledger"} {
		if _, e := m.library(ctx, p, "Aria", act, req); e == nil {
			t.Fatal("exposed", act)
		}
	}
	if _, e := m.library(ctx, p, "用户", "artifact", matrixToolArgs{Position: 2, Text: file}); e == nil {
		t.Fatal("wrong receipt")
	}
	if _, e := m.artifact(s, p, 1, "../"+file); e == nil {
		t.Fatal("invalid path")
	}
	if _, e := m.ledger(ctx, s, p, -1, ""); e == nil {
		t.Fatal("invalid position")
	}
	other := &matrixProject{Name: "另一项目", Owner: matrixToken()}
	if _, e := m.artifact(s, other, 1, file); e == nil {
		t.Fatal("cross-project read")
	}
	archive := s.Archives[p.Owner][0]
	s.Archives[other.Owner] = []string{archive}
	body, err := os.ReadFile(filepath.Join(m.archivePath(p.Owner), archive+".json"))
	if err != nil {
		t.Fatal(err)
	}
	if err = matrixEnsureDir(m.archivePath(other.Owner)); err != nil {
		t.Fatal(err)
	}
	if err = atomicWorkspaceFile(m.archivePath(other.Owner), archive+".json", body); err != nil {
		t.Fatal(err)
	}
	if _, e := m.ledger(ctx, s, other, 1, ""); e == nil {
		t.Fatal("borrowed other project's page")
	}
	if err = atomicWorkspaceFile(dir, file, []byte("changed")); err != nil {
		t.Fatal(err)
	}
	if _, e := m.artifact(s, p, 1, file); e == nil {
		t.Fatal("tampering")
	}
	if err = atomicWorkspaceFile(m.archivePath(p.Owner), archive+".json", []byte("{}")); err != nil {
		t.Fatal(err)
	}
	if _, e := m.ledger(ctx, s, p, 1, ""); e == nil {
		t.Fatal("corrupt page")
	}
	if _, e := m.ledger(ctx, s, p, 0, ""); e != nil {
		t.Fatal("recent receipts blocked", e)
	}
}

func TestMatrixLedgerGrantAndTask(t *testing.T) {
	m, err := newMatrixComputer("", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	p := m.state.Projects["默认项目"]
	d := sampleMatrixTool()
	ctx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{program: "executor", record: AgentRecord{ID: "job-37", Generation: 3}})
	r := matrixToolArgs{Tool: d.ID, Version: d.Version, Draft: &d, Roles: []string{"Vera"}}
	call := func(action string, success bool) {
		t.Helper()
		_, e := m.library(ctx, p, "用户", action, r)
		if success != (e == nil) {
			t.Fatalf("%s want %v got %v", action, success, e)
		}
	}
	for _, v := range []string{"1.0.0", "1.1.0"} {
		d.Version = v
		if _, err = m.library(ctx, p, "Aria", "propose", matrixToolArgs{Draft: &d}); err != nil {
			t.Fatal(err)
		}
		s, e := m.shelf()
		if e != nil {
			t.Fatal(e)
		}
		row := s.History[p.Owner][0]
		if row.TaskID != "job-37" || row.Generation != 3 || row.Author != "Aria" || row.Actor != "Aria" || row.Manifest != s.Versions[d.ID][v] || row.ID == "" {
			t.Fatal(row)
		}
		s.Verified[row.Manifest] = "test"
		if err = m.saveShelf(s); err != nil {
			t.Fatal(err)
		}
	}
	call("activate", true)
	call("activate", false)
	r.GrantRevision = 1
	r.Version = "1.1.0"
	call("activate", true)
	r.Roles = nil
	call("disable", false)
	call("rollback", false)
	r.GrantRevision = 2
	r.Version = "1.0.0"
	call("disable", false)
	call("rollback", false)
	r.Version = "1.1.0"
	r.Roles = []string{"Aria"}
	call("rollback", false)
	r.Roles = nil
	call("rollback", true)
	s, err := m.shelf()
	if err != nil {
		t.Fatal(err)
	}
	g := s.grant(p, d.ID)
	if len(g.Allow) != 0 || g.Active != "1.0.0" || g.Revision != 3 {
		t.Fatal(g)
	}
	history := s.History[p.Owner]
	if len(history) != 5 || !slices.Equal(history[1].Members, []string{"Vera"}) || history[0].TaskID != "" || history[0].Revision != 3 {
		t.Fatal(history)
	}
	if b := string(rawJSON(m.catalog(s, p, "Vera", false))); strings.Contains(b, "job-37") || strings.Contains(b, "outline") {
		t.Fatal("catalog leak")
	}
	if b := string(rawJSON(history)); strings.Contains(b, d.Code) || strings.Contains(b, "Pear") {
		t.Fatal("input leaked")
	}
}

func TestMatrixComputerUserHandoff(t *testing.T) {
	m := &matrixComputer{}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	m.cancel = cancel
	m.active = matrixToken()
	m.actor = "Vera"
	m.project = "项目甲"
	old := m.workEpoch(m.project)
	if m.interrupt("") || m.interrupt(matrixToken()) || ctx.Err() != nil || old != m.workEpoch(m.project) {
		t.Fatal("unrelated request cancelled work")
	}
	m.mu.Lock()
	if !m.interrupt(m.active) || ctx.Err() == nil || m.interrupt(m.active) || m.workEpoch("项目乙") != 0 {
		t.Fatal("current task still live")
	}
	if err := m.waitWork(context.Background(), m.project, old); err == nil {
		t.Fatal("old queue survived handoff")
	}
	m.mu.Unlock()
	if err := m.waitWork(context.Background(), m.project, old); err == nil {
		t.Fatal("stale task acquired resource")
	}
	if err := m.waitWork(context.Background(), m.project, m.workEpoch(m.project)); err != nil {
		t.Fatal(err)
	}
	m.mu.Unlock()
}

func TestMatrixShelfStaleIndexKeepsNewerReceipts(t *testing.T) {
	m, err := newMatrixComputer("", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	p := m.state.Projects["默认项目"]
	first, err := m.shelf()
	if err != nil {
		t.Fatal(err)
	}
	second, err := m.shelf()
	if err != nil {
		t.Fatal(err)
	}
	if err = matrixEnsureDir(m.shelfRoot()); err != nil {
		t.Fatal(err)
	}
	if err = m.saveShelf(first); err != nil {
		t.Fatal(err)
	}
	second.History[p.Owner] = []matrixReceipt{{Action: "stale"}}
	if err = m.saveShelf(second); err == nil {
		t.Error("stale first-use snapshot replaced a newer index")
	}
	next, err := m.shelf()
	if err != nil {
		t.Fatal(err)
	}
	first.History[p.Owner] = []matrixReceipt{{Action: "keep"}}
	if err = m.saveShelf(first); err != nil {
		t.Fatal(err)
	}
	if err = m.saveShelf(next); err == nil {
		t.Error("stale page overwrote new receipts")
	}
	check, err := m.shelf()
	if err != nil || len(check.History[p.Owner]) != 1 || check.History[p.Owner][0].Action != "keep" {
		t.Error("lost newest local receipt", err)
	}
	file := filepath.Join(m.shelfRoot(), "index.json")
	if err = os.WriteFile(file, []byte("null"), 0600); err != nil {
		t.Fatal(err)
	}
	if err = m.saveShelf(first); err == nil {
		t.Error("overwrote a damaged index")
	}
	if data, err := os.ReadFile(file); err != nil || string(data) != "null" {
		t.Error("damaged original not preserved", err)
	}
}
