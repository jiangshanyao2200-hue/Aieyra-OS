// AI-CHAIN: workspace.canvas -> core.rpc | Project-owned image work, session and immutable input bindings | workspace | workspace.canvas
package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
	"github.com/aieyra/aieyra-os/api/catalog"
)

// A project specialist has a durable conversation on the canvas. It does not
// share the most recent chat of a program contact (or require a chat model).
type canvasImageOwner struct {
	ProjectID string `json:"project_id"`
	ActorID   string `json:"actor_id"`
	SessionID string `json:"session_id"`
	RegionID  string `json:"region_id"`
}

type canvasImageModel struct {
	ProfileID string `json:"profile_id"`
	ModelID   string `json:"model_id"`
	Revision  string `json:"config_revision"`
}

type canvasImageBinding struct {
	canvasImageOwner
	Coord          string           `json:"coord_ref"`
	Artifact       string           `json:"target_artifact_id"`
	SourceArtifact string           `json:"source_artifact_id,omitempty"`
	SourceVersion  string           `json:"source_version_id,omitempty"`
	Model          canvasImageModel `json:"model_binding"`
	InputHash      string           `json:"input_sha256"`
	GrantRevision  uint64           `json:"grant_revision,omitempty"`
}

type canvasImageReply struct {
	imageGenResult
	Canvas          *canvasImageBinding `json:"canvas,omitempty"`
	CancelRequested bool                `json:"cancel_requested,omitempty"`
	RemoteUnknown   bool                `json:"remote_unknown,omitempty"`
}
type canvasImageKey struct{}

const canvasArtist = "artist-default"

var canvasProjectID = regexp.MustCompile(`^proj-[a-z0-9][a-z0-9_-]{0,62}$`)
var canvasCoordinate = regexp.MustCompile(`^-?[A-Z]{1,7}-?[1-9][0-9]{0,7}$`)

func canvasOwner(project string) (canvasImageOwner, error) {
	if !canvasProjectID.MatchString(project) {
		return canvasImageOwner{}, fmt.Errorf("绘图项目标识无效")
	}
	sum := sha256.Sum256([]byte("workspace/artist/v1/" + project + "/" + canvasArtist))
	return canvasImageOwner{ProjectID: project, ActorID: canvasArtist, RegionID: canvasArtist, SessionID: hex.EncodeToString(sum[:16])}, nil
}

func canvasModel(choice imageGenChoice) canvasImageModel {
	return canvasImageModel{choice.ProfileID, choice.Model, programImageConfiguration(choice)}
}

type canvasImageOption struct {
	canvasImageModel
	Name       string   `json:"name"`
	Ready      bool     `json:"ready"`
	Reason     string   `json:"reason,omitempty"`
	Default    bool     `json:"default"`
	Edit       bool     `json:"edit"` // Permission to attempt an edit, not provider evidence.
	Source     string   `json:"source,omitempty"`
	Media      bool     `json:"image_model,omitempty"`
	Managed    bool     `json:"managed,omitempty"`
	Group      string   `json:"group,omitempty"`
	Multiplier *float64 `json:"multiplier,omitempty"`
	Sizes      []string `json:"sizes,omitempty"`
}

// Present the entire enabled pool without exposing endpoints or credentials.
// A default suggests a starting point. It is not required for manual selection.
func canvasImageOptions(config string, project string) (any, error) {
	return canvasOptionsWithOffers(config, project, nil, nil)
}
func canvasOptionsWithOffers(config string, project string, cloud *canvasCloud, contact *conversationContact) (any, error) {
	owner, err := canvasOwner(project)
	if err != nil {
		return nil, err
	}
	grant, err := canvasGrantFor(config, project)
	if err != nil {
		return nil, err
	}
	actor := mediaOwner{canvasArtist, true}
	defaults, _ := roleImageDefaults(config, actor)
	choice := mediaImageChoice(config, actor, "")
	options := []canvasImageOption{}
	settings, e := Load(config)
	if e == nil {
		for _, p := range settings.APIProfiles {
			if p.Enabled != nil && !*p.Enabled {
				continue
			}
			primary := len(defaults) > 0 && defaults[0] == p.ID
			c := resolveImageGenSettings(settings, []string{p.ID}, true, p.ID)
			capability := catalog.ResolveImageRoute(c.baseURL, c.Model, c.imageProtocol)
			if capability.Unavailable && c.Ready {
				c.Ready, c.Reason = false, "所选型号不是图片生成模型"
			}
			_, hasMedia := p.MediaParameters["image"]
			image := primary || p.Kind == "image" || hasMedia || capability.Muse || catalog.IsCanvasImageName(c.Model)
			options = append(options, canvasImageOption{canvasImageModel: canvasModel(c), Name: c.Name, Ready: c.Ready, Reason: c.Reason, Default: primary, Edit: canvasSupportsEdit(c), Media: image, Sizes: canvasRouteSizes(c)})
		}
	}
	defaultChat := ""
	if contact != nil && settings != nil {
		defaultChat, _ = irisBinding(settings, *contact, "")
	}
	options = joinCanvasOffers(options, settings, cloud)
	expert, note := drawingExpertView(config, project)
	return map[string]any{"ok": true, "owner": owner, "access": grant, "expert": expert, "expert_note": note, "configured": choice.Ready && grant.Enabled, "model": choice.Model, "profile_id": choice.ProfileID, "reason": choice.Reason, "revision": programImageConfiguration(choice), "models": options, "catalog_incomplete": cloud != nil && cloud.Incomplete, "iris_default": defaultChat, "iris_models": conversationModelChoices(settings)}, nil
}

func canvasSupportsEdit(c imageGenChoice) bool {
	if c.workbench != nil {
		return c.Ready && c.workbench.offer.Edit
	}
	return c.Ready && catalog.ResolveImageRoute(c.baseURL, c.Model, c.imageProtocol).AcceptsEdits
}

func (b *canvasImageBinding) prepare(config string, a *imageBatchArgs) error {
	if !imageBatchID.MatchString(b.Artifact) || !canvasCoordinate.MatchString(b.Coord) || a.Count > 1 || a.Count < 0 || len(a.Items) > 0 || a.Mask != "" || a.BatchID != "" {
		return fmt.Errorf("单图任务需要目标作品、画布坐标和唯一请求")
	}
	if b.Model.ProfileID == "" || b.Model.ModelID == "" || b.Model.Revision == "" || a.ProfileID != "" && a.ProfileID != b.Model.ProfileID {
		return fmt.Errorf("请先为本次工作选择图像模型")
	}
	a.ProfileID = b.Model.ProfileID
	if a.Operation == "edit" {
		if !imageBatchID.MatchString(b.SourceArtifact) || !imageBatchID.MatchString(b.SourceVersion) || len(a.Images) < 1 || len(a.Images) > 8 {
			return fmt.Errorf("重绘需要一至八张已选参考图和原版本")
		}
		root := filepath.Join(PrivatePaths(config).Programs, "workspace", "projects", b.ProjectID, "assets")
		for _, file := range a.Images {
			if !filepath.IsAbs(file) || filepath.Dir(file) != root || !canvasAssetName.MatchString(filepath.Base(file)) {
				return fmt.Errorf("参考图不属于此项目")
			}
			resolved, e := filepath.EvalSymlinks(file)
			if e != nil || !strings.EqualFold(resolved, file) {
				return fmt.Errorf("请重新定位原始参考图")
			}
		}
	} else if b.SourceVersion != "" || b.SourceArtifact != "" || len(a.Images) > 0 {
		return fmt.Errorf("引用图片时请使用重绘")
	}
	digest := sha256.Sum256(rawJSON(a.imageBatchInput))
	b.InputHash = hex.EncodeToString(digest[:])
	return nil
}

var canvasAssetName = regexp.MustCompile(`^[0-9a-f]{64}\.(png|jpe?g|webp)$`)

func (b *canvasImageBinding) checkModel(c imageGenChoice, operation string) error {
	if !c.Ready || b.Model != canvasModel(c) || catalog.ResolveImageRoute(c.baseURL, c.Model, c.imageProtocol).Unavailable {
		return fmt.Errorf("原任务的图像模型或连接已变化，未提交。请重新选择")
	}
	if operation == "edit" && !canvasSupportsEdit(c) {
		return fmt.Errorf("当前模型仅支持文生图，参考图和修改要求已保留")
	}
	return nil
}

// Keep ownership inside the kernel-locked batch. The generic image_gen tool
// must not be able to run or recover a canvas order simply by knowing its ID.
func checkCanvasBatch(ctx context.Context, batch *imageBatch, creating bool) error {
	scope, _ := ctx.Value(canvasImageKey{}).(*canvasImageBinding)
	if batch.Canvas == nil {
		if scope != nil {
			return fmt.Errorf("旧批次仅可查看，不能作为新绘图单执行")
		}
		return nil
	}
	if scope == nil || scope.canvasImageOwner != batch.Canvas.canvasImageOwner || batch.TaskID != scope.SessionID {
		return fmt.Errorf("图片任务不属于此项目或绘图会话")
	}
	if creating && *scope != *batch.Canvas {
		return fmt.Errorf("同一请求号已绑定其他作品、版本或参数")
	}
	return nil
}

// A stop signal must survive process shutdown even while the dispatch owns
// the batch lock. The durable marker is written before cancelling the context.
func canvasCancelPath(dir, id string) string { return filepath.Join(dir, id, "cancel_requested.json") }
func markCanvasCancelled(dir string, b *imageBatch) error {
	file := canvasCancelPath(dir, b.ID)
	if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
		return err
	}
	return privatefile.Write(file, rawJSON(map[string]any{"cancel_requested": true, "request_id": b.ID, "session_id": b.TaskID}))
}
func canvasCancelled(dir, id string) bool {
	_, err := os.Stat(canvasCancelPath(dir, id))
	return !os.IsNotExist(err)
}
