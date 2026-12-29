// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: visionImageGrant; agentVisionTurn; visionToolAllowed; admit; bind; recordNativeToolImages; project; workerVisionBinding; restoreWorkerVision
// Impact: python -B scripts/code-atlas.py show Core/agent_vision.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"maps"
	"sync"
)

type visionImageGrant struct {
	role   string
	image  ImageAttachment
	callID string
}

// Cached evidence says a connection can see. Only the current turn's admitted
// attachments and successful tool calls say which pictures it may see.
type agentVisionTurn struct {
	mu       sync.Mutex
	key      visionRouteKey
	images   map[visionImageGrant]int
	toolOnly bool
}

type toolVisionAdmissionKey struct{}
type toolVisionAdmission func(context.Context, ImageAttachment) (bool, error)

func visionToolAllowed(ctx context.Context, fromTool bool) bool {
	return ctx.Err() == nil && officialToolEnabled(ctx, "view_image") &&
		(toolAllowed(ctx, "view_image") || fromTool && portable(ctx).canvasViewAllowed(ctx))
}

func (v *agentVisionTurn) admit(ctx context.Context, m *AgentManager, job *agentJob, s *Settings, images []ImageAttachment, fromTool bool) (bool, error) {
	if len(images) == 0 || job == nil || !visionToolAllowed(ctx, fromTool) {
		return false, ctx.Err()
	}
	key := s.probeVisionRoute()
	ok, err := m.verifySelectedVision(ctx, s, key, "", job)
	if err != nil || !ok || !visionToolAllowed(ctx, fromTool) {
		return false, err
	}
	v.mu.Lock()
	defer v.mu.Unlock()
	if v.key != key {
		v.key = key
		v.images = make(map[visionImageGrant]int)
		v.toolOnly = true
	}
	// The scoped canvas grant is available only after tool admission.
	// A turn containing user attachments always needs the general grant.
	v.toolOnly = v.toolOnly && fromTool
	role := RoleUser
	if fromTool {
		role = RoleTool
	}
	for _, img := range images {
		v.images[visionImageGrant{role: role, image: img}]++
	}
	return true, nil
}

// An agent can switch profiles at a tool boundary. A frozen profile must
// also still match its live connection before an authorized follow-up.
func (v *agentVisionTurn) bind(ctx context.Context, m *AgentManager, s *Settings) error {
	s.verifiedVision = visionRouteKey{}
	v.mu.Lock()
	key, toolOnly := v.key, v.toolOnly
	v.mu.Unlock()
	if key == (visionRouteKey{}) || key != s.probeVisionRoute() || !visionToolAllowed(ctx, toolOnly) {
		return nil
	}
	live, err := m.settings(s.ActiveProfile)
	if err != nil || live.probeVisionRoute() != key {
		return errors.New("看图连接已变化，未发送图片")
	}
	s.verifiedVision = key
	return nil
}

// A catalog route needs no probe. Its own completed tool calls are the
// authority for the current turn. Never derive these grants from the archive.
func (v *agentVisionTurn) recordNativeToolImages(messages []Message) {
	v.mu.Lock()
	defer v.mu.Unlock()
	for _, msg := range messages {
		if msg.Role != RoleTool || msg.ToolCallID == "" || len(msg.Images) == 0 {
			continue
		}
		if v.images == nil {
			v.images = make(map[visionImageGrant]int)
		}
		for _, img := range msg.Images {
			v.images[visionImageGrant{role: RoleTool, image: img, callID: msg.ToolCallID}]++
		}
	}
}

func (v *agentVisionTurn) project(s *Settings, messages []Message) []Message {
	native := SupportsToolImages(s)
	if !native && !s.visionAuthorized() {
		return conversationTextProjection(messages)
	}
	v.mu.Lock()
	key, remaining := v.key, maps.Clone(v.images)
	v.mu.Unlock()
	// An immutable asset can occur in many turns. Match the newest copies
	// for this source, and keep counts local to each request projection.
	projected := append([]Message(nil), messages...)
	for i := len(messages) - 1; i >= 0; i-- {
		msg := messages[i]
		// Native user attachments retain their existing conversation semantics.
		if len(msg.Images) == 0 || native && msg.Role != RoleTool {
			continue
		}
		allowed := key == s.verifiedVision
		callID := ""
		if native {
			callID = msg.ToolCallID
			allowed = callID != ""
		}
		for _, img := range msg.Images {
			grant := visionImageGrant{role: msg.Role, image: img, callID: callID}
			if remaining[grant] == 0 {
				allowed = false
			} else {
				remaining[grant]--
			}
		}
		if !allowed {
			projected[i].Images = nil
			// Omission is local to this message, not a capability verdict.
			projected[i].Content += "\n" + string(rawJSON(map[string]int{"omitted_image_inputs_in_this_message": len(msg.Images)}))
		}
	}
	return projected
}

// A worker receives a single private pipe request. A JSON field on Settings
// must never enable vision. Bind the handoff to this session, route, account,
// call IDs and exact asset metadata, and verify again after deserialization.
func workerVisionBinding(req *modelWorkerRequest, key visionRouteKey) string {
	if key == (visionRouteKey{}) || req.Session == "" || req.ProfileConfig == "" {
		return ""
	}
	mac := hmac.New(sha256.New, key[:])
	mac.Write(rawJSON([]string{req.ProfileConfig, req.Session}))
	images := false
	for i, m := range req.Messages {
		if len(m.Images) == 0 {
			continue
		}
		if m.Role != RoleUser && m.Role != RoleTool {
			return ""
		}
		mac.Write(rawJSON([]any{i, m.Role, m.Name, m.ToolCallID, m.Images}))
		images = true
	}
	if !images {
		return ""
	}
	return hex.EncodeToString(mac.Sum(nil))
}

func (req *modelWorkerRequest) restoreWorkerVision() error {
	req.Settings.verifiedVision = visionRouteKey{}
	if req.VisionBinding == "" {
		return nil
	}
	key := req.Settings.probeVisionRoute()
	if !hmac.Equal([]byte(req.VisionBinding), []byte(workerVisionBinding(req, key))) {
		return errors.New("worker image binding changed")
	}
	req.Settings.verifiedVision = key
	return nil
}
