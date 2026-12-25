// AI-CHAIN: api.models -> core.rpc | Media defaults follow the authenticated contact, never a chat model id. | models | models.binding
package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"strings"
)

type mediaOwner struct {
	id       string
	inherits bool
}
type mediaSelection struct {
	Mode    string `json:"mode"`
	Profile string `json:"profile_id"`
}
type mediaDefaults struct {
	Images []string                             `json:"image_profiles"`
	Video  string                               `json:"video_profile"`
	Roles  map[string]map[string]mediaSelection `json:"role_media"`
}

func mediaContact(c conversationContact) mediaOwner {
	if c.Builtin == "eyra" {
		return mediaOwner{}
	}
	return mediaOwner{c.ID, c.Defaults == nil || c.Defaults.ModelID == ""}
}
func mediaCaller(ctx context.Context) (mediaOwner, error) {
	if b, _ := ctx.Value(canvasImageKey{}).(*canvasImageBinding); b != nil {
		return mediaOwner{canvasArtist, true}, nil
	}
	if p, ok := ctx.Value(programAgentContextKey{}).(programAgentContext); ok && p.manager != nil {
		c, ok := p.manager.programContact(p.record)
		if !ok || c.Deleted || c.Program != p.program {
			return mediaOwner{}, errors.New("角色绑定已失效，请重新打开角色")
		}
		return mediaContact(c), nil
	}
	if a, ok := ctx.Value(agentManagerKey{}).(agentManagerContext); ok && a.manager != nil {
		m := a.manager
		// A home workflow is bound to the manager itself, not to a child
		// session. Do not look up its owner as an AgentRecord.
		if a.owner == m.owner {
			return mediaOwner{}, nil
		}
		r, e := m.Status(m.owner, a.owner)
		if e != nil {
			return mediaOwner{}, errors.New("无法确认媒体调用方")
		}
		if m.primaryCoreLink(r) {
			return mediaOwner{}, nil
		}
		if r.Spec.Kind == "conversation" {
			c, e := m.contactOf(r)
			if e != nil || c.Deleted || c.ID == "" {
				return mediaOwner{}, errors.New("联系人已失效，未选择媒体连接")
			}
			return mediaContact(c), nil
		}
		if r.Spec.ProfileID != "" {
			return mediaOwner{r.Spec.ProfileID, false}, nil
		}
		return mediaOwner{r.ID, false}, nil
	}
	return mediaOwner{}, nil
}
func (d mediaDefaults) resolve(owner mediaOwner, kind string) (string, string) {
	inherited := ""
	if kind == "video" {
		inherited = strings.TrimSpace(d.Video)
	} else if len(d.Images) > 0 {
		inherited = strings.TrimSpace(d.Images[0])
	}
	if owner.id == "" {
		return inherited, "eyra"
	}
	choice, exists := d.Roles[owner.id][kind]
	if !exists && owner.inherits || choice.Mode == "follow" {
		return inherited, "follow"
	}
	if choice.Mode == "custom" && strings.TrimSpace(choice.Profile) != "" {
		return strings.TrimSpace(choice.Profile), "custom"
	}
	return "", "off"
}
func mediaFor(config string, owner mediaOwner, kind string) (string, string) {
	var d mediaDefaults
	raw, e := os.ReadFile(config)
	if e != nil || json.Unmarshal(raw, &d) != nil {
		return "", "unavailable"
	}
	return d.resolve(owner, kind)
}
func roleImageDefaults(config string, owner mediaOwner) ([]string, bool) {
	if owner.id == "" {
		return readImageGenKeys(config)
	}
	id, _ := mediaFor(config, owner, "image")
	if id == "" {
		return nil, false
	}
	return []string{id}, true
}
func mediaImageChoice(config string, owner mediaOwner, explicit string) imageGenChoice {
	if owner.id == "" {
		return resolveImageGenChoice(config, explicit)
	}
	id, mode := mediaFor(config, owner, "image")
	// A canvas has its own project grant. Following an unset global default
	// must not discard the explicit model selected by this user.
	if owner.id == canvasArtist && explicit != "" && mode == "follow" {
		return boundImageChoice(config, explicit)
	}
	if id == "" {
		reason := "当前角色尚未配置生图模型，请在设置 → 模型连接中选择角色"
		if mode == "follow" {
			reason = "当前角色跟随 Eyra，Eyra 尚未配置生图模型"
		}
		return imageGenChoice{Reason: reason}
	}
	// A per-request selection (e.g. a canvas model picker) remains explicit.
	if explicit != "" {
		id = explicit
	}
	return boundImageChoice(config, id)
}

// An accepted job is pinned to its original id. Recheck readiness and the
// existing route fingerprint, even after someone clears their current default.
func boundImageChoice(config, profile string) imageGenChoice {
	if profile == "" {
		return imageGenChoice{Reason: "原任务的生图连接缺失"}
	}
	s, e := Load(config)
	if e != nil {
		return imageGenChoice{Reason: "配置暂时无法读取"}
	}
	return resolveImageGenSettings(s, []string{profile}, true, profile)
}
