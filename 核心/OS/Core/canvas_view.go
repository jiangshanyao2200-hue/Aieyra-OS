// AI-CHAIN: workspace.canvas -> core.rpc | Only a project-owned immutable revision can supply pixels. | partners | partners.scope
package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"maps"
	"os"
	"path/filepath"
	"strings"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

// Only identify failures the host can establish for this exact revision.
// Keep invalid references, denied access and unverifiable paths generic.
var (
	errCanvasOriginalMissing = errors.New("未找到指定版本的原图。请等待原图恢复后重试，不要改用其他版本。")
	errCanvasOriginalChanged = errors.New("原图内容已变化，校验失败。请等待原版本恢复或让用户指定新版本，不要推测图像内容。")
)

type canvasReadArtifact struct {
	ArtifactID, AdoptedVersionID string
	Serial                       int64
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
		assetsInfo, err := root.Lstat("assets")
		if errors.Is(err, os.ErrNotExist) {
			return nil, errCanvasOriginalMissing
		}
		if err != nil || !assetsInfo.IsDir() || assetsInfo.Mode()&os.ModeSymlink != 0 || storage.IsRedirectedEntry(filepath.Join(root.Name(), "assets"), assetsInfo) {
			return nil, bad
		}
		linfo, err := root.Lstat(name)
		if errors.Is(err, os.ErrNotExist) {
			return nil, errCanvasOriginalMissing
		}
		if err != nil || !linfo.Mode().IsRegular() || storage.IsRedirectedEntry(filepath.Join(root.Name(), name), linfo) {
			return nil, bad
		}
		file, err := root.Open(name)
		if errors.Is(err, os.ErrNotExist) {
			return nil, errCanvasOriginalMissing
		}
		if err != nil {
			return nil, bad
		}
		defer file.Close()
		const max = 64 << 20
		info, err := file.Stat()
		if err != nil || !os.SameFile(linfo, info) || !info.Mode().IsRegular() || info.Size() <= 0 || info.Size() > max {
			return nil, bad
		}
		body, err := io.ReadAll(io.LimitReader(file, max+1))
		if err != nil || int64(len(body)) != info.Size() {
			return nil, bad
		}
		sha := sha256.Sum256(body)
		if hex.EncodeToString(sha[:]) != v.SHA256 {
			return nil, errCanvasOriginalChanged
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
	address := ticket.facts["address"]
	if address == "" {
		address = ticket.facts["readFromCoord"]
	}
	image := ImageRequest{Path: file.Name(), Description: "查看用户引用的画布作品 " + address + " " + a.Version}
	viewed, attachments := shell.viewImage(ctx, ToolCall{ID: call.ID + "-canvas-view", Type: "function", Function: FunctionCall{Name: "view_image", Arguments: string(rawJSON(image))}})
	if !viewed.OK || len(attachments) == 0 && viewed.Observation == "" {
		return fail("未取得图片内容，请核对当前模型的看图能力、权限或本机识别设置。请勿据此推断画面。")
	}
	// The project reader uses toolbox rather than a direct view_image
	// call. Carry the actual mode alongside the verified project facts.
	facts := maps.Clone(ticket.facts)
	facts["image_mode"] = viewed.Mode
	result.Data = rawJSON(facts)
	result.Output = "已附上指定版本的画布图像"
	if viewed.Observation != "" {
		result.Output = viewed.Observation
	}
	return attachments
}
