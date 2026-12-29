// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: programImageRun; programImageConfiguration; programImages
// Impact: python -B scripts/code-atlas.py show Core/program_images.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// AI-NODE: core.image-service | 图像服务 | Core/program_images.go | studio.orders
// AI-CHAIN: core.image-service -> workspace.receipt | 唯一订单与用量 | studio | studio.orders
package CORE

// The canvas uses the existing image batch service. The host only keeps the
// cancellable in-flight request; durable results remain in the shared batch store.
import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

type programImageRun struct {
	cancel context.CancelFunc
	done   chan struct{}
	canvas *canvasImageBinding
}

func programImageConfiguration(choice imageGenChoice) string {
	binding := []string{choice.ProfileID, choice.Model, choice.baseURL, choice.apiKey}
	if choice.imageProtocol != "" || choice.highestImageQuality != "" && choice.highestImageQuality != "high" {
		binding = append(binding, choice.imageProtocol, choice.highestImageQuality)
	}
	value, _ := json.Marshal(binding)
	digest := sha256.Sum256(value)
	return hex.EncodeToString(digest[:])
}

func (h *WorkspaceHost) programImages(ctx context.Context, raw json.RawMessage) (any, error) {
	if h.mode != HostOS || h.terminal {
		return nil, fmt.Errorf("画布生图仅在 OS 中可用")
	}
	// Chat and batch requests have disjoint identities. Route the envelope
	// before interpreting any image-order fields (including old client data).
	var envelope struct {
		Action  string `json:"action"`
		Refresh bool   `json:"refresh"`
	}
	if err := json.Unmarshal(raw, &envelope); err != nil {
		return nil, fmt.Errorf("无效的绘图请求")
	}
	if envelope.Action == "iris_turn" || envelope.Action == "iris_stop" {
		return h.irisChat(ctx, raw)
	}
	var args imageBatchArgs
	var binding canvasImageBinding
	if json.Unmarshal(raw, &args) != nil || json.Unmarshal(raw, &binding) != nil {
		return nil, fmt.Errorf("无效的绘图请求")
	}
	if args.Action == "access" {
		return h.canvasSetAccess(raw)
	}
	if args.Action == "iris_usage" {
		// Resolve ownership without refreshing provider offers, credentials or tools.
		owner, err := canvasOwner(binding.ProjectID)
		if err != nil {
			return nil, err
		}
		return map[string]any{"ok": true, "owner": owner, "started_at": h.startedAt.UnixMilli()}, nil
	}
	if args.Action == "models" {
		var contact *conversationContact
		if manager, e := h.conversationManager(); e == nil {
			if c, e := manager.readContact(programContactID("iris")); e == nil {
				contact = &c
			}
		}
		return canvasOptionsWithOffers(h.config, binding.ProjectID, h.canvasOffers(ctx, binding.ProjectID, envelope.Refresh), contact)
	}
	creating := args.Action == "create" || args.Action == "generate"
	id := args.BatchID
	if creating {
		id = args.RequestID
	}
	switch args.Action {
	case "create", "generate", "run", "recover", "cancel", "status":
	default:
		return nil, fmt.Errorf("当前版本不支持此画布操作，请重启 Aieyra OS 后重试")
	}
	if !strings.HasPrefix(id, "canvas-") || !imageBatchID.MatchString(id) {
		return nil, fmt.Errorf("画布批次需要稳定的 canvas- 请求编号")
	}
	dir := PrivatePaths(h.config).ImageBatches
	file := filepath.Join(dir, id+".json")
	existing, err := loadImageBatch(file)
	if err != nil && (!creating || !os.IsNotExist(err)) {
		return nil, err
	}
	if existing != nil && existing.ID != id {
		return nil, fmt.Errorf("批次记录不一致，已保留原件")
	}
	if existing != nil && existing.Canvas == nil {
		// Historical orders were created by the legacy workspace contact.
		// Deliberately never transfer them to an active project or execute them.
		if args.Action != "status" || binding.ProjectID != "" {
			return nil, fmt.Errorf("旧画布记录只支持查阅")
		}
		return summarizeImageBatch(existing, 0, 20), nil
	}
	owner, err := canvasOwner(binding.ProjectID)
	if err != nil || binding.canvasImageOwner != owner {
		return nil, fmt.Errorf("缺少对应的绘图专家或项目会话")
	}
	if creating {
		if existing != nil {
			binding.GrantRevision = existing.Canvas.GrantRevision
		} else {
			grant, e := canvasGrantFor(h.config, owner.ProjectID)
			if e != nil {
				return nil, e
			}
			if !grant.Enabled {
				return nil, fmt.Errorf("此项目已暂停绘图，草稿已保留")
			}
			binding.GrantRevision = grant.Revision
		}
		if err = binding.prepare(h.config, &args); err != nil {
			return nil, err
		}
	}
	ctx = context.WithValue(ctx, canvasImageKey{}, &binding)
	ctx = context.WithValue(ctx, imageGenTaskKey{}, owner.SessionID)
	if existing != nil {
		if err = checkCanvasBatch(ctx, existing, creating); err != nil {
			return nil, err
		}
		binding = *existing.Canvas
		if creating {
			args = imageBatchArgs{Action: "status", BatchID: id}
		}
	}
	if args.Action == "cancel" {
		if existing.Items[0].State == "prepared" || existing.Items[0].State == "in_flight" {
			if err = markCanvasCancelled(dir, existing); err != nil {
				return nil, err
			}
			h.mu.Lock()
			if run := h.programImageRuns[id]; run != nil {
				run.cancel()
			}
			h.mu.Unlock()
		}
		args.Action = "status"
	}
	if args.Action != "status" {
		h.mu.Lock()
		if h.closed || h.updateFrozen {
			h.mu.Unlock()
			return nil, fmt.Errorf("OS 正在退出或更新")
		}
		if h.programImageRuns == nil {
			h.programImageRuns = map[string]*programImageRun{}
		}
		if active := h.programImageRuns[id]; active != nil {
			// Only a client repeating the same intent can join an active order.
			if active.canvas == nil || *active.canvas != binding {
				h.mu.Unlock()
				return nil, fmt.Errorf("另一个绘图任务已使用此请求编号")
			}
			h.mu.Unlock()
			if existing == nil {
				select {
				case <-active.done:
				case <-ctx.Done():
					return nil, ctx.Err()
				}
			}
			args = imageBatchArgs{Action: "status", BatchID: id}
		} else {
			runCtx, cancel := context.WithCancel(ctx)
			run := &programImageRun{cancel: cancel, done: make(chan struct{}), canvas: &binding}
			h.programImageRuns[id] = run
			h.mu.Unlock()
			defer func() { cancel(); h.mu.Lock(); delete(h.programImageRuns, id); close(run.done); h.mu.Unlock() }()
			ctx = runCtx
		}
	}
	ctx = canvasAccounting(ctx, h.config, id, &binding)
	// Keep the per-order snapshot authoritative. Mirror each successful
	// update to the same project scope as Iris chat, never on status reads.
	if args.Action != "status" {
		save := ctx.Value(imageUsageWriterKey{}).(func(AgentUsage) error)
		ctx = context.WithValue(ctx, imageUsageWriterKey{}, func(u AgentUsage) error {
			if err := save(u); err != nil {
				return err
			}
			if u.At != "" && u.SourceID != "" {
				if manager, e := h.conversationManager(); e == nil {
					manager.appendBackgroundUsage(owner.SessionID, defaultArtistName, nil, u)
				}
			}
			return nil
		})
	}
	if strings.HasPrefix(binding.Model.ProfileID, canvasCloudPrefix) && (args.Action == "create" || args.Action == "generate" || args.Action == "run" || args.Action == "recover") {
		if cloud := h.canvasOffers(ctx, binding.ProjectID, false); cloud != nil {
			ctx = context.WithValue(ctx, canvasCloudKey{}, cloud)
		}
	}
	result, callErr := runImageGen(ctx, h.config, rawJSON(args))
	if callErr != nil {
		return nil, callErr
	}
	return canvasImageReply{imageGenResult: result, Canvas: &binding, CancelRequested: canvasCancelled(dir, id), RemoteUnknown: result.Unknown}, nil
}
