// AI-CHAIN: workspace.canvas -> core.rpc | The artist has an explicit project grant. Revocation never prevents receipt lookup. | studio | studio.orders
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

var (
	canvasUsageIDPattern  = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$`)
	canvasWinReservedName = regexp.MustCompile(`(?i)^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)`)
)

type canvasGrant struct {
	Project  string `json:"project_id"`
	Actor    string `json:"actor_id"`
	Revision uint64 `json:"revision"`
	Enabled  bool   `json:"enabled"`
}

// No paths from a model or a renderer are accepted. Keys in the registry are
// confined to their project and are independent of scene edits, undo and import.
func canvasDirectory(config, project string) (string, error) {
	if !canvasProjectID.MatchString(project) {
		return "", fmt.Errorf("画布项目无效")
	}
	dir := filepath.Join(PrivatePaths(config).Programs, "workspace", "projects", project)
	if err := storage.CheckProfilePath(dir); err != nil {
		return "", fmt.Errorf("画布项目目录已改变")
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return "", err
	}
	if !ordinaryRuntimeDirectory(dir) {
		return "", fmt.Errorf("画布项目目录已改变")
	}
	actual, err := filepath.EvalSymlinks(dir)
	if err != nil || !strings.EqualFold(filepath.Clean(dir), actual) {
		return "", fmt.Errorf("画布项目目录已改变")
	}
	return dir, nil
}

func canvasGrantFor(config, project string) (canvasGrant, error) {
	dir, err := canvasDirectory(config, project)
	if err != nil {
		return canvasGrant{}, err
	}
	data, err := readBoundedSnapshotFile(filepath.Join(dir, "artist-access.json"), 64<<10)
	if os.IsNotExist(err) {
		return canvasGrant{project, canvasArtist, 0, true}, nil
	}
	var grant canvasGrant
	if err != nil || json.Unmarshal(data, &grant) != nil || grant.Project != project || grant.Actor != canvasArtist || grant.Revision == 0 {
		return canvasGrant{}, fmt.Errorf("无法核验该项目的绘图权限，已保留原件")
	}
	return grant, nil
}

// Only the authenticated desktop's explicit member switch can change grants.
// Never register this operation on the program tool bridge.
func (h *WorkspaceHost) canvasSetAccess(raw json.RawMessage) (canvasGrant, error) {
	var q struct {
		Project  string  `json:"project_id"`
		Actor    string  `json:"actor_id"`
		Enabled  *bool   `json:"enabled"`
		Revision *uint64 `json:"revision"`
	}
	if json.Unmarshal(raw, &q) != nil || q.Actor != canvasArtist || q.Enabled == nil || q.Revision == nil {
		return canvasGrant{}, fmt.Errorf("请重新打开绘图权限设置")
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.closed || h.updateFrozen {
		return canvasGrant{}, fmt.Errorf("正在退出或更新")
	}
	dir, err := canvasDirectory(h.config, q.Project)
	if err != nil {
		return canvasGrant{}, err
	}
	lockPath := filepath.Join(dir, "artist-access.lock")
	if st, lerr := os.Lstat(lockPath); lerr == nil && (!st.Mode().IsRegular() || storage.IsRedirectedEntry(lockPath, st)) {
		return canvasGrant{}, fmt.Errorf("绘图权限锁路径异常")
	} else if lerr != nil && !os.IsNotExist(lerr) {
		return canvasGrant{}, lerr
	}
	unlock, err := lockSession(lockPath)
	if err != nil {
		return canvasGrant{}, fmt.Errorf("绘图权限正在更新，请稍后重试")
	}
	defer unlock()
	current, err := canvasGrantFor(h.config, q.Project)
	if err != nil {
		return canvasGrant{}, err
	}
	if current.Revision != *q.Revision {
		return canvasGrant{}, fmt.Errorf("权限已更新，请刷新后重试")
	}
	if current.Enabled == *q.Enabled {
		return current, nil
	}
	current.Enabled = *q.Enabled
	current.Revision++
	return current, privatefile.WriteSnapshot(filepath.Join(dir, "artist-access.json"), rawJSON(current))
}

func (b *canvasImageBinding) allowed(config string) error {
	grant, err := canvasGrantFor(config, b.ProjectID)
	if err != nil {
		return err
	}
	if !grant.Enabled || grant.Revision != b.GrantRevision {
		return fmt.Errorf("项目绘图权限已变更，尚未发送。草稿已保留")
	}
	return nil
}

// A single order corresponds to a single image. Usage may first be a timestamp
// and then a final measurement. Replacing one local receipt is idempotent.
func canvasAccounting(ctx context.Context, config, id string, b *canvasImageBinding) context.Context {
	owner := "workspace:" + b.ProjectID + "/" + b.ActorID + "/" + b.SessionID
	ctx = context.WithValue(ctx, imageUsageOwnerKey{}, owner)
	return context.WithValue(ctx, imageUsageWriterKey{}, func(u AgentUsage) error {
		if !canvasUsageIDPattern.MatchString(id) || strings.Contains(id, "..") || strings.HasSuffix(id, ".") || canvasWinReservedName.MatchString(id) {
			return fmt.Errorf("画布用量编号无效")
		}
		dir, err := canvasDirectory(config, b.ProjectID)
		if err != nil {
			return err
		}
		ledger := filepath.Join(dir, "usage")
		if err = storage.CheckProfilePath(ledger); err != nil {
			return fmt.Errorf("画布用量目录变更，原回执已保留")
		}
		if err = os.MkdirAll(ledger, 0700); err != nil {
			return err
		}
		if !ordinaryRuntimeDirectory(ledger) {
			return fmt.Errorf("画布用量目录变更，原回执已保留")
		}
		if actual, e := filepath.EvalSymlinks(ledger); e != nil || !strings.EqualFold(ledger, actual) {
			return fmt.Errorf("画布用量目录变更，原回执已保留")
		}
		row := map[string]any{"batch_id": id, "owner": b.canvasImageOwner, "artifact_id": b.Artifact, "source_version": b.SourceVersion, "model_binding": b.Model, "usage": u}
		return privatefile.WriteSnapshot(filepath.Join(ledger, id+".json"), rawJSON(row))
	})
}
