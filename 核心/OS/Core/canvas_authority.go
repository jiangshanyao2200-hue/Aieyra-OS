// AI-CHAIN: workspace.canvas -> core.rpc | The artist has an explicit project grant. Revocation never prevents receipt lookup. | studio | studio.orders
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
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
	if err := os.MkdirAll(dir, 0700); err != nil {
		return "", err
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
	data, err := os.ReadFile(filepath.Join(dir, "artist-access.json"))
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
	current, err := canvasGrantFor(h.config, q.Project)
	if err != nil {
		return canvasGrant{}, err
	}
	if current.Enabled == *q.Enabled {
		return current, nil
	}
	if current.Revision != *q.Revision {
		return canvasGrant{}, fmt.Errorf("权限已更新，请刷新后重试")
	}
	dir, err := canvasDirectory(h.config, q.Project)
	if err != nil {
		return canvasGrant{}, err
	}
	current.Enabled = *q.Enabled
	current.Revision++
	return current, privatefile.Write(filepath.Join(dir, "artist-access.json"), rawJSON(current))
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
		dir, err := canvasDirectory(config, b.ProjectID)
		if err != nil {
			return err
		}
		ledger := filepath.Join(dir, "usage")
		if err = os.MkdirAll(ledger, 0700); err != nil {
			return err
		}
		if actual, e := filepath.EvalSymlinks(ledger); e != nil || !strings.EqualFold(ledger, actual) {
			return fmt.Errorf("画布用量目录变更，原回执已保留")
		}
		row := map[string]any{"batch_id": id, "owner": b.canvasImageOwner, "artifact_id": b.Artifact, "source_version": b.SourceVersion, "model_binding": b.Model, "usage": u}
		return privatefile.Write(filepath.Join(ledger, id+".json"), rawJSON(row))
	})
}
