// AI-CHAIN: workspace.canvas -> core.rpc | Only a project-owned immutable revision can supply pixels. | partners | partners.scope
package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
)

type canvasReadArtifact struct {
	ArtifactID, AdoptedVersionID string
	Versions                     []struct{ VersionID, File, SHA256 string }
}

// The snapshot is kept only across the local call. No arbitrary path or
// image embedded in a model reply can mint a ticket.
type canvasViewTicket struct {
	facts map[string]string
	bytes []byte
	ext   string
}

func (p *portableRun) canvasViewAllowed(ctx context.Context) bool {
	return p != nil && p.host.toolEnabled("view_image") && (p.program == "workspace" || p.program == "executor" && toolAllowed(ctx, "view_image"))
}

func readCanvasPixels(root *os.Root, project string, item canvasReadArtifact, coord string, a portableArgs) (*canvasViewTicket, error) {
	bad := errors.New("原图版本或内容校验失败，请重新确认画布引用")
	if a.Artifact == "" || item.ArtifactID != a.Artifact || a.Version == "" || !canvasCoordinate.MatchString(coord) {
		return nil, bad
	}
	for _, v := range item.Versions {
		if v.VersionID != a.Version {
			continue
		}
		if !canvasAssetName.MatchString(v.File) || strings.SplitN(v.File, ".", 2)[0] != v.SHA256 {
			return nil, bad
		}
		name := filepath.Join("assets", v.File)
		real, err := filepath.EvalSymlinks(filepath.Join(root.Name(), name))
		if err != nil || !strings.EqualFold(real, filepath.Join(root.Name(), name)) {
			return nil, bad
		}
		file, err := root.Open(name)
		if err != nil {
			return nil, bad
		}
		defer file.Close()
		const max = 64 << 20
		info, err := file.Stat()
		if err != nil || !info.Mode().IsRegular() || info.Size() <= 0 || info.Size() > max {
			return nil, bad
		}
		body, err := io.ReadAll(io.LimitReader(file, max+1))
		if err != nil || int64(len(body)) != info.Size() {
			return nil, bad
		}
		sha := sha256.Sum256(body)
		if hex.EncodeToString(sha[:]) != v.SHA256 {
			return nil, bad
		}
		return &canvasViewTicket{facts: map[string]string{"project_id": project, "artifact_id": a.Artifact, "placement_id": a.Placement, "version_id": v.VersionID, "readFromCoord": coord, "sha256": v.SHA256}, bytes: body, ext: filepath.Ext(v.File)}, nil
	}
	return nil, bad
}

func (ticket *canvasViewTicket) attach(ctx context.Context, shell *ShellManager, call ToolCall, result *ToolboxResult) []ImageAttachment {
	fail := func(message string) []ImageAttachment {
		result.OK, result.State = false, "failed"
		result.Error = &ShellError{Code: "canvas_view_failed", Message: message}
		return nil
	}
	p := portable(ctx)
	args, err := unpackPortable(call)
	var a portableArgs
	if shell == nil || !result.OK || call.Function.Name != "toolbox" || err != nil || args.Name != "canvas" || args.Action != "call" || json.Unmarshal(args.Arguments, &a) != nil || a.Action != "view" || a.Artifact != ticket.facts["artifact_id"] || a.Placement != ticket.facts["placement_id"] || a.Version != ticket.facts["version_id"] || !p.canvasViewAllowed(ctx) || p.scope != "project/"+ticket.facts["project_id"] || p.validate(ctx, "canvas") != nil {
		return fail("会话或项目看图权限已变化")
	}
	// Read the verified snapshot through the shared decoder. Reopening the
	// mutable source after the hash check could send different bytes.
	file, e := os.CreateTemp(shell.dir, "canvas-view-*"+ticket.ext)
	if e != nil {
		return fail("无法准备图像快照")
	}
	defer os.Remove(file.Name())
	_, e = file.Write(ticket.bytes)
	if closeErr := file.Close(); e != nil || closeErr != nil {
		return fail("无法保存图像快照")
	}
	image := ImageRequest{Path: file.Name(), Description: "查看用户引用的画布作品 " + ticket.facts["readFromCoord"] + " " + a.Version}
	viewed, attachments := shell.viewImage(ctx, ToolCall{ID: call.ID + "-canvas-view", Type: "function", Function: FunctionCall{Name: "view_image", Arguments: string(rawJSON(image))}})
	if !viewed.OK || len(attachments) == 0 && viewed.Observation == "" {
		return fail("未取得图片内容，请核对当前模型的看图能力、权限或本机识别设置。请勿据此推断画面。")
	}
	result.Output = "已附上指定版本的画布图像"
	if viewed.Observation != "" {
		result.Output = viewed.Observation
	}
	return attachments
}
