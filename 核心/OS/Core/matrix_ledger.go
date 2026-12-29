package CORE

// Project history keeps a short, bounded working set. Immutable pages are written
// before the index references them. A failed commit leaves the old index usable.
import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

const (
	matrixArchiveSize     = 30
	matrixHistoryLimit    = 60
	matrixLedgerPageSize  = 20
	matrixLedgerScanLimit = 300
)

type matrixArchive struct {
	Owner  string
	Number int
	Rows   []matrixReceipt
}
type matrixLedgerRow struct {
	matrixReceipt
	Position int
}
type matrixLedgerPage struct {
	Rows        []matrixLedgerRow
	Next, Total int
}

// A successful exit only proves command completion. Verify the artifact at its
// final location before recording it as readable. Never repeat a failed write.
func verifyMatrixArtifact(dir string, receipt matrixReceipt) error {
	data, err := matrixReadFile(dir, receipt.Artifact, 64<<10)
	if err != nil || matrixSHA(data) != receipt.Digest {
		return errors.New("工具已执行，成果文件回读未通过。请先核查项目成果，勿重复执行")
	}
	return nil
}

func (m *matrixComputer) archivePath(owner string) string {
	return filepath.Join(m.shelfRoot(), "ledger", owner)
}

// The host has already checked the caller's live identity. Do not accept
// task IDs, program names or grants supplied in function arguments.
func matrixTask(ctx context.Context, actor string) (string, int) {
	if actor == "用户" {
		return "", 0
	}
	var rec AgentRecord
	if agent, ok := ctx.Value(programAgentContextKey{}).(programAgentContext); ok {
		rec = agent.record
	} else if mother, _ := ctx.Value(motherIdentityKey{}).(*motherIdentity); mother != nil {
		rec = mother.record
	}
	if len(rec.ID) > 128 || rec.ID == "" {
		return "", 0
	}
	return rec.ID, rec.Generation
}

func (m *matrixComputer) record(ctx context.Context, s *matrixShelf, p *matrixProject, r matrixReceipt) error {
	r.Time = time.Now().UTC().Format(time.RFC3339Nano)
	if r.ID == "" {
		r.ID = matrixToken()
	}
	r.TaskID, r.Generation = matrixTask(ctx, r.Actor)
	r.Manifest = s.Versions[r.Tool][r.Version]
	if grant := s.Projects[p.Owner][r.Tool]; grant != nil {
		r.Revision = grant.Revision
		r.Active = grant.Active
		r.Members = slices.Clone(grant.Allow)
	}
	history := append([]matrixReceipt{r}, s.History[p.Owner]...)
	if len(history) > matrixHistoryLimit {
		if s.Archives == nil {
			s.Archives = map[string][]string{}
		}
		refs := s.Archives[p.Owner]
		cut := len(history) - matrixArchiveSize
		data := rawJSON(matrixArchive{p.Owner, len(refs), history[cut:]})
		if len(data) > 1<<20 {
			return errors.New("项目记录过大，原索引已保留")
		}
		digest := matrixSHA(data)
		dir := m.archivePath(p.Owner)
		if err := matrixEnsureDir(dir); err != nil {
			return err
		}
		if err := atomicWorkspaceFile(dir, digest+".json", data); err != nil {
			return err
		}
		s.Archives[p.Owner] = append(refs, digest)
		history = history[:cut]
	}
	s.History[p.Owner] = history
	if err := m.saveShelf(s); err != nil {
		return err
	}
	if r.Action == "verify" || r.Action == "trial" || r.Action == "run" {
		p.LastActor = r.Actor
		p.LastUse = time.Now().UTC()
	}
	return nil
}

// Check existing components before making a missing suffix. An ownership
// check after MkdirAll alone is too late to protect a different project's files.
func matrixEnsureDir(dir string) error {
	if storage.CheckProfilePath(dir) != nil {
		return errors.New("项目目录引用了其他位置")
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	real, err := filepath.EvalSymlinks(dir)
	if err != nil || !sameMatrixDir(dir, real) {
		return errors.New("项目目录引用了其他位置")
	}
	return nil
}

// Only an absent optional file can be initialized. A failed open, oversized
// file, redirect or a change during inspection must not reset a ledger.
func matrixOptionalFile(dir, name string, limit int64) ([]byte, error) {
	path := filepath.Join(dir, name)
	if filepath.Base(name) != name || storage.CheckProfilePath(path) != nil {
		return nil, errors.New("项目索引位置不可用")
	}
	if _, err := os.Lstat(path); os.IsNotExist(err) {
		return nil, os.ErrNotExist
	} else if err != nil {
		return nil, errors.New("项目索引暂不可读")
	}
	return matrixReadFile(dir, name, limit)
}

func matrixReadFile(dir, name string, limit int64) ([]byte, error) {
	invalid := errors.New("文件不可用")
	if storage.CheckProfilePath(dir) != nil {
		return nil, invalid
	}
	real, err := filepath.EvalSymlinks(dir)
	if err != nil || !sameMatrixDir(dir, real) || filepath.Base(name) != name {
		return nil, invalid
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, invalid
	}
	defer root.Close()
	info, err := root.Lstat(name)
	if err != nil || !info.Mode().IsRegular() || storage.IsRedirectedEntry(filepath.Join(dir, name), info) || info.Size() > limit {
		return nil, invalid
	}
	f, err := root.Open(name)
	if err != nil {
		return nil, invalid
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !os.SameFile(info, opened) {
		return nil, invalid
	}
	data, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil || int64(len(data)) > limit || int64(len(data)) != info.Size() {
		return nil, invalid
	}
	return data, nil
}

// Positions count from the oldest receipt, so adding a record (including an
// archive rotation) cannot move an item across a reader's page boundary.
func (m *matrixComputer) ledgerBlock(s *matrixShelf, p *matrixProject, pos int) ([]matrixReceipt, error) {
	refs := s.Archives[p.Owner]
	cold := len(refs) * matrixArchiveSize
	if pos <= 0 || pos > cold+len(s.History[p.Owner]) {
		return nil, errors.New("项目记录位置无效，请刷新")
	}
	if pos > cold {
		rows := s.History[p.Owner]
		return rows[len(rows)-(pos-cold):], nil
	}
	index := (pos - 1) / matrixArchiveSize
	hash := refs[index]
	broken := errors.New("项目历史校验失败，已保留原件")
	if !matrixDigest.MatchString(hash) {
		return nil, broken
	}
	data, err := matrixReadFile(m.archivePath(p.Owner), hash+".json", 1<<20)
	var page matrixArchive
	if err != nil || matrixSHA(data) != hash || json.Unmarshal(data, &page) != nil || page.Owner != p.Owner || page.Number != index || len(page.Rows) != matrixArchiveSize {
		return nil, broken
	}
	return page.Rows[matrixArchiveSize-1-(pos-1)%matrixArchiveSize:], nil
}

func (m *matrixComputer) ledger(ctx context.Context, s *matrixShelf, p *matrixProject, pos int, query string) (matrixLedgerPage, error) {
	page := matrixLedgerPage{Total: len(s.History[p.Owner]) + len(s.Archives[p.Owner])*matrixArchiveSize}
	if pos == 0 {
		pos = page.Total
	}
	query = strings.ToLower(strings.TrimSpace(query))
	if pos < 0 || pos > page.Total || len(query) > 384 {
		return page, errors.New("请刷新记录或缩短搜索内容")
	}
	stop := max(0, pos-matrixLedgerScanLimit)
	for pos > stop {
		if err := ctx.Err(); err != nil {
			return page, err
		}
		rows, err := m.ledgerBlock(s, p, pos)
		if err != nil {
			return page, err
		}
		for _, r := range rows {
			if query == "" || strings.Contains(strings.ToLower(strings.Join([]string{r.Tool, r.Version, r.Actor, r.Author, r.Status, r.Action, r.TaskID, r.ID, r.Artifact, r.Manifest, r.Digest, r.Instance, r.TargetID, r.State}, " ")), query) {
				page.Rows = append(page.Rows, matrixLedgerRow{r, pos})
			}
			pos--
			if len(page.Rows) == matrixLedgerPageSize || pos == stop {
				page.Next = pos
				return page, nil
			}
		}
	}
	return page, nil
}

var matrixArtifactName = regexp.MustCompile("^[a-z][a-z0-9_]{0,39}-[0-9a-f]{24}[.]txt$")

func (m *matrixComputer) artifact(s *matrixShelf, p *matrixProject, position int, name string) (string, error) {
	missing := errors.New("未找到当前项目的成果")
	if !matrixArtifactName.MatchString(name) {
		return "", missing
	}
	// Older clients only know the file name of a receipt from the recent list.
	rows := s.History[p.Owner]
	if position != 0 {
		block, err := m.ledgerBlock(s, p, position)
		if err != nil {
			return "", err
		}
		rows = block[:1]
	}
	for _, row := range rows {
		if row.Artifact != name || row.Action != "run" {
			continue
		}
		data, err := matrixReadFile(filepath.Join(m.projectPath(p), "artifacts"), name, 64<<10)
		if err != nil || matrixSHA(data) != row.Digest || !utf8.Valid(data) {
			return "", errors.New("成果已变更或不可用")
		}
		return string(data), nil
	}
	return "", missing
}
