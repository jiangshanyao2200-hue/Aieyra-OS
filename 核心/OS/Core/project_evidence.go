// AI-CHAIN: workspace.canvas -> core.rpc | Scoped local evidence used by both project partners. | partners | partners.navigation
package CORE

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	_ "modernc.org/sqlite"
)

// Store only claims and locators, never the bytes collected by probe. Neither
// the request nor a copied locator can change the issuer or project.
type investigationRecord struct {
	Revision   int            `json:"revision"`
	ID         string         `json:"request_id"`
	Author     string         `json:"author"`
	Authority  string         `json:"authority"`
	Conclusion string         `json:"conclusion"`
	State      string         `json:"state"`
	Evidence   []researchItem `json:"items,omitempty"`
}

func openResearchDB(ctx context.Context, dir string, write bool) (*sql.DB, error) {
	file := filepath.Join(dir, "cognition.sqlite")
	info, err := os.Lstat(file)
	if err != nil && (!write || !os.IsNotExist(err)) {
		return nil, err
	}
	if info != nil && !info.Mode().IsRegular() {
		return nil, fmt.Errorf("invalid project journal")
	}
	name := filepath.ToSlash(file)
	if filepath.VolumeName(file) != "" && !strings.HasPrefix(name, "/") {
		name = "/" + name
	}
	u := url.URL{Scheme: "file", Path: name}
	mode := "ro"
	if write {
		mode = "rwc"
	}
	u.RawQuery = url.Values{"mode": {mode}, "_pragma": {"busy_timeout(1600)"}}.Encode()
	db, e := sql.Open("sqlite", u.String())
	if e != nil {
		return nil, e
	}
	db.SetMaxOpenConns(1)
	if write {
		_, e = db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS investigation(
 scope TEXT NOT NULL, rev INTEGER NOT NULL, request TEXT NOT NULL, fingerprint TEXT NOT NULL,
 actor TEXT NOT NULL, conclusion TEXT NOT NULL, items TEXT NOT NULL, basis TEXT NOT NULL,
 PRIMARY KEY(scope,rev), UNIQUE(scope,request))`)
		if e != nil {
			db.Close()
			return nil, e
		}
	}
	return db, nil
}

func (s surveyIndex) researchLedger(ctx context.Context, dir string, a navigationRequest, author string) (any, error) {
	if a.Authority != "" && a.Authority != "model_inference" {
		return nil, fmt.Errorf("只能记录成员推断，不能代用户确认")
	}
	write := a.Operation == "record"
	if write {
		for _, it := range a.Items {
			if it.Search != nil {
				return nil, fmt.Errorf("请在最外层提交 empty_search")
			}
		}
		if a.Empty != nil {
			if len(a.Items) > 0 || a.Ranked {
				return nil, fmt.Errorf("否定检索独立存档，请用原始关键词")
			}
			a.Items = []researchItem{{Search: a.Empty}}
		}
	}
	if a.Before < 0 || a.Before > 0 && a.Operation != "read" {
		return nil, fmt.Errorf("before_revision 只用于向前读取历史")
	}
	if !write && a.Operation != "read" && a.Operation != "recheck" {
		return nil, fmt.Errorf("请选择 read、record 或 recheck")
	}
	if a.RequestID != "" && !portableRequest.MatchString(a.RequestID) || len(a.Query) > 180 {
		return nil, fmt.Errorf("请核对请求编号与检索词")
	}
	if write && (a.RequestID == "" || a.Expected == nil || *a.Expected < 0 || strings.TrimSpace(a.Conclusion) == "" || len(a.Conclusion) > 640 || len(a.Items) < 1 || len(a.Items) > 8 || len(rawJSON(a.Items)) > 4096) {
		return nil, fmt.Errorf("记录需 request_id、expected_revision、640 字节内结论与 1 至 8 项版本依据")
	}
	if a.Operation == "recheck" && a.RequestID == "" {
		return nil, fmt.Errorf("请指定要复核的记录 request_id")
	}
	// A structural grant can never replay text from a more privileged investigation.
	scope := portableHash("evidence", s.Project, s.Token, fmt.Sprint(s.readContent))
	db, err := openResearchDB(ctx, dir, write)
	if errors.Is(err, os.ErrNotExist) && !write {
		return map[string]any{"revision": 0, "records": []investigationRecord{}}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("本项目调查记录暂不可用，原件保留")
	}
	defer db.Close()
	result, err := s.applyLedger(ctx, db, scope, a, author)
	if err != nil {
		return nil, fmt.Errorf("调查记录读写未完成，请读取现有修订后再试")
	}
	return result, nil
}

func (s surveyIndex) applyLedger(ctx context.Context, db *sql.DB, scope string, a navigationRequest, author string) (any, error) {
	type obj = map[string]any
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	var rev int
	err = tx.QueryRowContext(ctx, "SELECT coalesce(max(rev),0) FROM investigation WHERE scope=?", scope).Scan(&rev)
	if err != nil {
		return nil, err
	}
	if a.Operation == "record" {
		hash := portableHash(author, a.Conclusion, string(rawJSON(a.Items)), fmt.Sprint(*a.Expected))
		var old string
		var n int
		e := tx.QueryRowContext(ctx, "SELECT fingerprint,rev FROM investigation WHERE scope=? AND request=?", scope, a.RequestID).Scan(&old, &n)
		if e == nil {
			if hash != old {
				return obj{"error": "request_conflict", "revision": rev}, nil
			}
			return obj{"revision": n, "replayed": true, "request_id": a.RequestID}, nil
		}
		if !errors.Is(e, sql.ErrNoRows) {
			return nil, e
		}
		if *a.Expected != rev {
			return obj{"error": "revision_conflict", "revision": rev}, nil
		}
		if len(s.Pending) > 0 || s.Limited || len(s.Invalid) > 0 {
			return obj{"error": "incomplete_map", "revision": rev}, nil
		}
		source := s
		if a.Empty != nil {
			// Force a fresh enumeration before committing a claim about absence.
			fresh, e := s.freshSurvey(ctx)
			if e != nil {
				return obj{"error": "incomplete", "revision": rev}, nil
			}
			source = fresh
		}
		basis, problem := source.recordBasis(ctx, a.Items)
		if problem != "" {
			return obj{"error": problem, "revision": rev}, nil
		}
		_, err = tx.ExecContext(ctx, `INSERT INTO investigation(scope,rev,request,fingerprint,actor,conclusion,items,basis) VALUES(?,?,?,?,?,?,?,?)`, scope, rev+1, a.RequestID, hash, author, a.Conclusion, string(rawJSON(a.Items)), basis)
		if err != nil {
			return nil, err
		}
		if err = tx.Commit(); err != nil {
			return nil, err
		}
		return obj{"revision": rev + 1, "request_id": a.RequestID, "authority": "model_inference"}, nil
	}
	rows, err := tx.QueryContext(ctx, `SELECT rev,request,actor,conclusion,items,basis FROM investigation
 WHERE scope=? AND (?=0 OR rev<?) AND (?='' OR request=?) AND instr(lower(conclusion),lower(?))>0 ORDER BY rev DESC LIMIT 9`, scope, a.Before, a.Before, a.RequestID, a.RequestID, a.Query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []investigationRecord{}
	truncated := false
	for rows.Next() {
		r := investigationRecord{Authority: "model_inference", State: "not_rechecked"}
		var refs, basis string
		if err = rows.Scan(&r.Revision, &r.ID, &r.Author, &r.Conclusion, &refs, &basis); err != nil {
			return nil, err
		}
		if a.Operation == "recheck" {
			if json.Unmarshal([]byte(refs), &r.Evidence) != nil {
				return nil, fmt.Errorf("invalid evidence record")
			}
			r.State = s.recheckRecord(ctx, r.Evidence, basis)
		}
		if len(out) >= 8 || len(out) > 0 && len(rawJSON(append(out, r))) > 3000 {
			truncated = true
			break
		}
		out = append(out, r)
	}
	result := obj{"revision": rev, "records": out, "truncated": truncated}
	if truncated {
		result["before_revision"] = out[len(out)-1].Revision
	}
	return result, rows.Err()
}

// Check the exact graph on disk, including previously unknown callers at
// recheck time. A timeout or an incomplete traversal cannot certify a claim.
func (s surveyIndex) recordBasis(ctx context.Context, items []researchItem) (string, string) {
	root, err := s.openRoot()
	if err != nil {
		return "", "unread"
	}
	defer root.Close()
	graph := s.graph()
	var hashes []string
	checked := map[string]bool{}
	for _, it := range items {
		if it.Search != nil {
			h, problem := s.confirmEmpty(ctx, it.Search)
			if problem != "" {
				return "", problem
			}
			hashes = append(hashes, h)
			continue
		}
		b, failure := s.checkResearchItem(root, it)
		if failure != "" {
			return "", failure
		}
		if it.Page != 0 || it.Paragraph != 0 || it.Line != 0 || it.End != 0 || it.Sheet != "" || it.Cell != "" {
			if !s.readContent {
				return "", "content_not_granted"
			}
			row := map[string]any{}
			it.locate(ctx, b, row)
			if reason, ok := row["error"].(string); ok {
				return "", reason
			}
		}
		checked[it.Path] = true
		hash, paths, limited := s.evidenceGraph(graph, it.Path)
		if limited {
			return "", "limited_graph"
		}
		hashes = append(hashes, hash)
		for _, p := range paths {
			if checked[p] {
				continue
			}
			if ctx.Err() != nil {
				return "", "interrupted"
			}
			f := s.Files[p]
			v, _, e := surveyRead(root, p, f)
			if e != nil || f.SHA != v.SHA {
				return "", "changed_dependency"
			}
			checked[p] = true
		}
	}
	return portableHash(hashes...), ""
}
func (s surveyIndex) recheckRecord(ctx context.Context, items []researchItem, basis string) string {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	fresh, err := s.freshSurvey(ctx)
	if err != nil {
		return "incomplete"
	}
	if fresh.Limited || fresh.Unread > 0 {
		return "incomplete"
	}
	changed, problem := fresh.recordBasis(ctx, items)
	if problem != "" {
		return problem
	}
	if changed != basis {
		return "changed_dependency"
	}
	if len(items) == 1 && items[0].Search != nil {
		return "no_match_in_indexed_scope"
	}
	return "indexed_sources_match"
}
