package CORE

// AI-NODE: matrix.library | Matrix 私有工具库 | workspace.computer | workspace.library
// One atomic index commits per-project grants, current versions, recent
// receipts and references to immutable pages. Models can only propose versions.
import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	toolcontract "github.com/aieyra/aieyra-os/tool/contract"
)

type matrixDraft struct {
	ID          string `json:"id"`
	Version     string `json:"version"`
	Description string `json:"description"`
	Code        string `json:"code"`
	Sample      string `json:"sample"`
	Expected    string `json:"expected"`
}
type matrixAsset struct {
	matrixDraft
	Author       string
	Created      string
	Platform     string
	Input        string
	Output       string
	Dependencies []string
	Permissions  []string
	SourceHash   string
}
type matrixGrant struct {
	Revision uint64
	Active   string
	Previous string
	Allow    []string
}
type matrixReceipt struct {
	TargetKind                                                   string `json:"target_kind,omitempty"`
	TargetID                                                     string `json:"target_id,omitempty"`
	State                                                        string `json:"state,omitempty"`
	Verified                                                     bool   `json:"verified,omitempty"`
	Tool, Version, Actor, Action, Time, Artifact, Digest, Status string
	Millis                                                       int64
	ID                                                           string   `json:",omitempty"`
	TaskID                                                       string   `json:",omitempty"`
	Author                                                       string   `json:",omitempty"`
	Manifest                                                     string   `json:",omitempty"`
	Backend                                                      string   `json:",omitempty"`
	Instance                                                     string   `json:",omitempty"`
	Active                                                       string   `json:",omitempty"`
	Generation                                                   int      `json:",omitempty"`
	Revision                                                     uint64   `json:",omitempty"`
	Members                                                      []string `json:",omitempty"`
}
type matrixShelf struct {
	// In-memory witness only. Re-read before committing a delayed operation.
	sourceHash string
	Archives   map[string][]string
	Schema     int
	Versions   map[string]map[string]string
	Verified   map[string]string
	Projects   map[string]map[string]*matrixGrant
	History    map[string][]matrixReceipt
}
type matrixToolArgs struct {
	TargetID      string `json:"target_id,omitempty"`
	ListOnly      bool   `json:"list_only"`
	operation     string
	GrantRevision uint64       `json:"grant_revision"`
	Position      int          `json:"position"`
	Query         string       `json:"query"`
	Tool          string       `json:"tool"`
	Version       string       `json:"version"`
	Text          string       `json:"text"`
	Roles         []string     `json:"roles"`
	Draft         *matrixDraft `json:"draft"`
}

var matrixToolID = regexp.MustCompile("^[a-z][a-z0-9_]{0,39}$")
var matrixVersion = regexp.MustCompile("^(0|[1-9][0-9]{0,3})[.]([0]|[1-9][0-9]{0,3})[.](0|[1-9][0-9]{0,3})$")

func matrixSHA(data []byte) string          { return fmt.Sprintf("%x", sha256.Sum256(data)) }
func (m *matrixComputer) shelfRoot() string { return filepath.Join(m.root, "library") }
func (m *matrixComputer) shelf() (*matrixShelf, error) {
	data, err := matrixOptionalFile(m.shelfRoot(), "index.json", 8<<20)
	if os.IsNotExist(err) {
		return &matrixShelf{Schema: 1, Versions: map[string]map[string]string{}, Verified: map[string]string{}, Projects: map[string]map[string]*matrixGrant{}, History: map[string][]matrixReceipt{}}, nil
	}
	// Decode existing bytes into a zero value. A prefilled object would make
	// null, {} or a partial ledger indistinguishable from a new installation.
	var s matrixShelf
	invalid := errors.New("工具索引异常，原件已保留")
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.DisallowUnknownFields()
	if err != nil || !json.Valid(data) || dec.Decode(&s) != nil || s.Schema != 1 || s.Versions == nil || s.Verified == nil || s.Projects == nil || s.History == nil {
		return nil, invalid
	}
	for _, grants := range s.Projects {
		if grants == nil {
			return nil, invalid
		}
		for _, grant := range grants {
			if grant == nil {
				return nil, invalid
			}
		}
	}
	for _, versions := range s.Versions {
		if versions == nil {
			return nil, invalid
		}
	}
	s.sourceHash = matrixSHA(data)
	return &s, nil
}
func (m *matrixComputer) saveShelf(s *matrixShelf) error {
	data := rawJSON(s)
	if len(data) > 8<<20 {
		return errors.New("工具索引已达容量上限")
	}
	if err := matrixEnsureDir(m.shelfRoot()); err != nil {
		return err
	}
	prior, err := matrixOptionalFile(m.shelfRoot(), "index.json", 8<<20)
	if err != nil && (!os.IsNotExist(err) || s.sourceHash != "") || err == nil && s.sourceHash != matrixSHA(prior) {
		return errors.New("工具索引已变化，原件保留。请重新读取工具库")
	}
	if err = atomicWorkspaceFile(m.shelfRoot(), "index.json", data); err != nil {
		return err
	}
	s.sourceHash = matrixSHA(data)
	return nil
}
func validateMatrixDraft(d matrixDraft) error {
	if !matrixToolID.MatchString(d.ID) || !matrixVersion.MatchString(d.Version) {
		return errors.New("请输入英文工具名和 x.y.z 版本号")
	}
	if len(d.Sample) == 0 || len(d.Expected) == 0 || len(d.Expected) > 4096 || len(d.Sample) > 4096 || len(d.Code) > 8192 || strings.ContainsRune(d.Code+d.Sample+d.Expected+d.Description, 0) {
		return errors.New("需要有效的脚本、输入和预期输出样本")
	}
	return toolcontract.ValidateCustom(toolcontract.CustomTool{Name: d.ID, Description: d.Description, Code: d.Code, Schema: map[string]any{"type": "object", "properties": map[string]any{"text": map[string]any{"type": "string"}}, "required": []any{"text"}, "additionalProperties": false}}, false)
}
func (m *matrixComputer) propose(ctx context.Context, s *matrixShelf, p *matrixProject, d matrixDraft, actor, operation string) (string, error) {
	if err := validateMatrixDraft(d); err != nil {
		return "", err
	}
	if hash := s.Versions[d.ID][d.Version]; hash != "" {
		a, err := m.asset(s, d.ID, d.Version)
		if err != nil {
			return "", err
		}
		if a.matrixDraft != d {
			return "", errors.New("此版本内容已锁定，请提高版本号")
		}
		return hash, nil
	}
	if len(s.Versions[d.ID]) >= 64 || s.Versions[d.ID] == nil && len(s.Versions) >= 256 {
		return "", errors.New("工具库已达容量上限")
	}
	asset := matrixAsset{d, actor, time.Now().UTC().Format(time.RFC3339), "Debian 13 / linux-amd64", "UTF-8 文本 ≤ 16 KiB", "UTF-8 文本 ≤ 64 KiB", []string{"/bin/sh", matrixBaseSHA}, []string{"标准输入", "临时目录", "标准输出"}, matrixSHA([]byte(d.Code))}
	data := rawJSON(asset)
	hash := matrixSHA(data)
	root := filepath.Join(m.shelfRoot(), "versions", d.ID, d.Version)
	if err := matrixEnsureDir(root); err != nil {
		return "", err
	}
	if old, err := matrixOptionalFile(root, "manifest.json", 128<<10); err == nil {
		// Recover a valid revision staged before a power loss. Never overwrite a conflict.
		var prior matrixAsset
		if json.Unmarshal(old, &prior) != nil || prior.matrixDraft != d || prior.Author != actor || prior.SourceHash != asset.SourceHash {
			return "", errors.New("检测到版本冲突，已保留旧文件")
		}
		hash = matrixSHA(old)
	} else if !os.IsNotExist(err) {
		return "", err
	} else if err := atomicWorkspaceFile(root, "manifest.json", data); err != nil {
		return "", err
	}
	if s.Versions[d.ID] == nil {
		s.Versions[d.ID] = map[string]string{}
	}
	s.Versions[d.ID][d.Version] = hash
	if _, err := m.asset(s, d.ID, d.Version); err != nil {
		return "", err
	}
	return hash, m.record(ctx, s, p, matrixReceipt{ID: operation, Actor: actor, Author: actor, Tool: d.ID, Version: d.Version, Action: "propose", Status: "已提交"})
}
func (m *matrixComputer) asset(s *matrixShelf, id, version string) (matrixAsset, error) {
	var a matrixAsset
	if !matrixToolID.MatchString(id) || !matrixVersion.MatchString(version) || s.Versions[id][version] == "" {
		return a, errors.New("未登记该工具版本")
	}
	root := filepath.Join(m.shelfRoot(), "versions", id, version)
	data, err := matrixReadFile(root, "manifest.json", 128<<10)
	if err != nil || len(data) > 128<<10 || matrixSHA(data) != s.Versions[id][version] || json.Unmarshal(data, &a) != nil || a.ID != id || a.Version != version || validateMatrixDraft(a.matrixDraft) != nil || a.SourceHash != matrixSHA([]byte(a.Code)) || !slices.Contains(a.Dependencies, matrixBaseSHA) {
		return matrixAsset{}, errors.New("版本内容或基础依赖校验失败，请选择其他版本")
	}
	return a, nil
}
func (s *matrixShelf) grant(p *matrixProject, id string) *matrixGrant {
	if s.Projects[p.Owner] == nil {
		s.Projects[p.Owner] = map[string]*matrixGrant{}
	}
	if s.Projects[p.Owner][id] == nil {
		s.Projects[p.Owner][id] = &matrixGrant{}
	}
	return s.Projects[p.Owner][id]
}
func (m *matrixComputer) catalog(s *matrixShelf, p *matrixProject, actor string, listOnly bool) any {
	var rows []map[string]any
	for id, versions := range s.Versions {
		grant := s.grant(p, id)
		for version, hash := range versions {
			if actor != "用户" && (version != grant.Active || !slices.Contains(grant.Allow, actor)) {
				continue
			}
			a, err := m.asset(s, id, version)
			if actor != "用户" {
				if err == nil && s.Verified[hash] != "" {
					rows = append(rows, map[string]any{"tool": id, "version": version, "description": a.Description, "grant_revision": grant.Revision, "target_id": m.toolTarget(p), "target_kind": "isolated_tool"})
				}
				continue
			}
			rows = append(rows, map[string]any{"id": id, "version": version, "description": a.Description, "author": a.Author, "created": a.Created, "hash": hash, "verified": s.Verified[hash], "grant": grant, "broken": err != nil})
		}
	}
	if actor != "用户" {
		return rows
	}
	reply := map[string]any{"rows": rows}
	if !listOnly {
		reply["history"] = s.History[p.Owner]
	}
	return reply
}

func (m *matrixComputer) library(ctx context.Context, p *matrixProject, actor, action string, r matrixToolArgs) (any, error) {
	if p == nil || m.state.Projects[p.Name] != p || r.TargetID != "" && r.TargetID != m.toolTarget(p) {
		return nil, errors.New("工具目标或项目归属已变化，请重新读取当前项目目录")
	}
	if actor != "用户" && !slices.Contains([]string{"catalog", "propose", "run"}, action) {
		return nil, errors.New("只有用户可以验证工具或变更权限")
	}
	s, err := m.shelf()
	if err != nil {
		return nil, err
	}
	switch action {
	case "ledger":
		return m.ledger(ctx, s, p, r.Position, r.Query)
	case "artifact":
		return m.artifact(s, p, r.Position, r.Text)
	case "catalog":
		return m.catalog(s, p, actor, r.ListOnly), nil
	case "propose":
		if r.Draft == nil {
			return nil, errors.New("缺少候选版本")
		}
		hash, err := m.propose(ctx, s, p, *r.Draft, actor, r.operation)
		if err != nil {
			return nil, err
		}
		return map[string]any{"tool": r.Draft.ID, "version": r.Draft.Version, "digest": hash, "next": "用户在工具库验证样例并授权后才可运行"}, nil
	}
	g := s.grant(p, r.Tool)
	// A stale window must not overwrite a changed member list, even when
	// the same version has since been enabled again.
	if action == "activate" || action == "disable" || action == "rollback" {
		if r.GrantRevision != g.Revision || action != "activate" && (g.Active == "" || r.Version != g.Active) {
			return nil, errors.New("项目授权已变化，请重新打开工具库确认")
		}
		if action != "activate" && len(r.Roles) > 0 {
			return nil, errors.New("回退或停用不能授予成员权限")
		}
	}
	switch action {
	case "rollback":
		if g.Previous == "" {
			return nil, errors.New("没有可回退的版本")
		}
		r.Version = g.Previous
	case "run":
		if g.Active == "" || actor != "用户" && !slices.Contains(g.Allow, actor) {
			return nil, errors.New("项目尚未授权此成员使用工具")
		}
		if (r.GrantRevision != 0 || r.TargetID != "") && g.Revision != r.GrantRevision {
			return nil, errors.New("工具授权已变化，请重新读取 catalog")
		}
		if r.Version != "" && g.Active != r.Version {
			return nil, errors.New("启用版本发生变化，请重新查询工具")
		}
		r.Version = g.Active
	}
	if action == "disable" {
		g.Active = ""
		g.Allow = nil
		g.Revision++
		return nil, m.record(ctx, s, p, matrixReceipt{Actor: actor, Tool: r.Tool, Version: r.Version, Action: action, Status: "已停用"})
	}
	a, err := m.asset(s, r.Tool, r.Version)
	if err != nil {
		return nil, err
	}
	hash := s.Versions[a.ID][a.Version]
	if action == "detail" {
		return a, nil
	}
	if action != "verify" && s.Verified[hash] == "" {
		return nil, errors.New("必须先验证此候选版本")
	}
	receipt := matrixReceipt{ID: r.operation, Tool: a.ID, Version: a.Version, Actor: actor, Author: a.Author, Action: action, Status: "完成"}
	if receipt.ID == "" {
		receipt.ID = matrixToken()
	}
	switch action {
	case "activate", "rollback":
		for i, role := range r.Roles {
			if slices.Contains(r.Roles[:i], role) || !slices.Contains([]string{"Eyra", "Vera", "Aria", "Navi", "Sera", "Orin"}, role) {
				return nil, errors.New("无此角色")
			}
		}
		if g.Active != a.Version {
			g.Previous = g.Active
		}
		g.Active = a.Version
		g.Allow = slices.Clone(r.Roles)
		g.Revision++
		receipt.Status = "已启用"
	case "verify", "trial", "run":
		input := r.Text
		if action == "verify" {
			input = a.Sample
		}
		if len(input) == 0 || len(input) > 16<<10 || !utf8.ValidString(input) || strings.ContainsRune(input, 0) {
			return nil, errors.New("输入应为 1 到 16384 字节的 UTF-8 文本")
		}
		start := time.Now()
		receipt.Backend = p.Backend
		receipt.TargetID = m.toolTarget(p)
		receipt.TargetKind = "isolated_tool"
		receipt.Revision = g.Revision
		receipt.Manifest = hash
		receipt.TaskID, receipt.Generation = matrixTask(ctx, actor)
		out, runErr := m.runAsset(ctx, p, a, input, 8*time.Second, &receipt)
		receipt.Millis = time.Since(start).Milliseconds()
		if runErr == nil {
			runErr = ctx.Err()
		}
		if runErr == nil && action == "verify" && strings.TrimSpace(a.Expected) != out {
			runErr = errors.New("实际输出与样例预期不符，未启用")
		}
		if runErr != nil {
			receipt.Status = "失败"
			receipt.State = "failed"
			if ctx.Err() != nil {
				receipt.Status = "已取消"
				receipt.State = "cancelled"
				if receipt.Instance != "" {
					receipt.State = "interrupted_unknown"
				}
			}
			if err = m.record(ctx, s, p, receipt); err != nil {
				return nil, err
			}
			return nil, runErr
		}
		if action == "verify" {
			s.Verified[hash] = time.Now().UTC().Format(time.RFC3339)
			receipt.Status = "验证通过"
			receipt.Verified = true
		}
		receipt.State = "completed"
		receipt.Digest = matrixSHA([]byte(out))
		if action == "run" {
			dir := filepath.Join(m.projectPath(p), "artifacts")
			if err = matrixEnsureDir(dir); err == nil {
				receipt.Artifact = a.ID + "-" + matrixToken() + ".txt"
				err = atomicWorkspaceFile(dir, receipt.Artifact, []byte(out))
			}
			if err == nil {
				err = verifyMatrixArtifact(dir, receipt)
				receipt.Verified = err == nil
			}
			if err != nil {
				receipt.State = "unverified"
				receipt.Status = "保存失败"
				if commitErr := m.record(ctx, s, p, receipt); commitErr != nil {
					return nil, commitErr
				}
				return nil, err
			}
		}
		if err = m.record(ctx, s, p, receipt); err != nil {
			return nil, err
		}
		if actor != "用户" {
			receipt.Instance = ""
		}
		return map[string]any{"tool": a.ID, "version": a.Version, "output": out, "receipt": receipt, "request_id": receipt.ID, "target_kind": receipt.TargetKind, "target_id": receipt.TargetID, "state": receipt.State, "verified": receipt.Verified}, nil
	default:
		return nil, errors.New("未知工具操作")
	}
	return nil, m.record(ctx, s, p, receipt)
}
