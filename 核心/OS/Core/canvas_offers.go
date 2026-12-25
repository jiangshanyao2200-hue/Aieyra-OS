// AI-CHAIN: workspace.canvas -> core.rpc | Signed-in offers and explicit Key bindings never enter a global model pool. | studio | studio.orders
package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/api/catalog"
	"github.com/aieyra/aieyra-os/contracts"
)

type canvasOffer struct {
	Model      string   `json:"model"`
	Group      string   `json:"group"`
	Multiplier *float64 `json:"multiplier"`
	Ref        string   `json:"ref"`
	Source     string   `json:"source"`
	Connection string   `json:"connection"`
	Edit       bool     `json:"edit"`
	Sizes      []string `json:"sizes"`
}
type canvasCloud struct {
	Models        []canvasOffer `json:"models"`
	Incomplete    bool          `json:"incomplete"`
	pipe, project string
}
type canvasCloudKey struct{}

func (h *WorkspaceHost) canvasOffers(ctx context.Context, project string, refresh bool) *canvasCloud {
	if h.service == nil || !canvasProjectID.MatchString(project) {
		return nil
	}
	h.service.mu.Lock()
	pipe, closed := h.service.browserURL, h.service.closed
	h.service.mu.Unlock()
	if closed || pipe == "" {
		return nil
	}
	offer := &canvasCloud{project: project, pipe: pipe}
	ctx, cancel := context.WithTimeout(ctx, 18*time.Second)
	defer cancel()
	data, err := postDesktop(ctx, pipe, map[string]any{"channel": "canvas-image", "owner": project, "arguments": map[string]any{"action": "catalog", "refresh": refresh}})
	var result struct {
		OK         bool          `json:"ok"`
		Models     []canvasOffer `json:"models"`
		Incomplete bool          `json:"incomplete"`
	}
	if err != nil || len(data) > 1<<20 || json.Unmarshal(data, &result) != nil || !result.OK || len(result.Models) > 512 {
		offer.Incomplete = true
		return offer
	}
	offer.Models, offer.Incomplete = result.Models, result.Incomplete
	return offer
}

const canvasCloudPrefix = "iris-cloud-"

func (r canvasOffer) profile() string {
	tag := sha256.Sum256([]byte(r.Ref + "\x00" + r.Connection + "\x00" + r.Group + "\x00" + r.Model))
	return canvasCloudPrefix + hex.EncodeToString(tag[:14])
}

func (r canvasOffer) choice(s *Settings, cloud *canvasCloud) imageGenChoice {
	c := imageGenChoice{ProfileID: r.profile(), Model: r.Model, Name: r.Model, Reason: "账号或授权已变化，请刷新模型"}
	if r.Model == "" || len(r.Model) > 240 || strings.ContainsAny(r.Model, "\r\n\x00") {
		return c
	}
	if r.Connection != "" {
		if s == nil || !strings.HasPrefix(r.Connection, "user-aieyra-") || r.Ref != "" {
			return c
		}
		for _, p := range s.APIProfiles {
			if p.ConnectionID == r.Connection && p.Model == r.Model {
				return c
			} // Never revive an explicitly disabled profile.
		}
		for _, k := range s.ProviderConnections {
			if k.ID != r.Connection || !catalog.VerifiedGateway(k.BaseURL) || k.APIKey == "" || k.Enabled != nil && !*k.Enabled {
				continue
			}
			c.Ready, c.Reason, c.apiKey, c.baseURL, c.highestImageQuality = true, "", k.APIKey, k.BaseURL, "high"
			return c
		}
		return c
	}
	if _, err := hex.DecodeString(r.Ref); err != nil || len(r.Ref) != 32 || r.Group == "" || cloud.pipe == "" {
		return c
	}
	c.Ready, c.Reason, c.baseURL, c.highestImageQuality = true, "", contracts.Official().Account, "high"
	c.workbench = &canvasWorkbench{offer: r, pipe: cloud.pipe, project: cloud.project}
	return c
}

// Only a project-scoped order may resolve a transient profile. A missing
// offer never falls back to a different account, key, or price group.
func resolveCanvasChoice(ctx context.Context, config, profile string) imageGenChoice {
	if !strings.HasPrefix(profile, canvasCloudPrefix) {
		return boundImageChoice(config, profile)
	}
	missing := imageGenChoice{ProfileID: profile, Reason: "工作台模型已变化，请刷新后重选"}
	cloud, _ := ctx.Value(canvasCloudKey{}).(*canvasCloud)
	owner, _ := ctx.Value(canvasImageKey{}).(*canvasImageBinding)
	if cloud == nil || owner == nil || owner.ProjectID != cloud.project || owner.Model.ProfileID != profile {
		return missing
	}
	_, mode := mediaFor(config, mediaOwner{canvasArtist, true}, "image")
	if mode != "follow" && mode != "custom" {
		return missing
	}
	for _, r := range cloud.Models {
		if r.profile() != profile {
			continue
		}
		s, err := Load(config)
		if err != nil {
			return missing
		}
		return r.choice(s, cloud)
	}
	return missing
}

func canvasRouteSizes(c imageGenChoice) []string {
	if c.workbench != nil {
		return c.workbench.offer.Sizes
	}
	if catalog.VerifiedGateway(c.baseURL) && catalog.CanvasNativeSize(c.Model) {
		return []string{"auto"}
	}
	return nil
}

func joinCanvasOffers(rows []canvasImageOption, s *Settings, cloud *canvasCloud) []canvasImageOption {
	if s == nil || cloud == nil {
		return rows
	}
	indices := map[string]int{}
	for i, r := range rows {
		indices[r.ProfileID] = i
	}
	existing := map[string]int{}
	for _, p := range s.APIProfiles {
		if i, ok := indices[p.ID]; ok {
			existing[p.ConnectionID+"\x00"+p.Model] = i
		}
	}
	for _, r := range cloud.Models {
		if i, ok := existing[r.Connection+"\x00"+r.Model]; ok && r.Connection != "" {
			rows[i].Source = r.Source
			rows[i].Media = true
			continue
		}
		c := r.choice(s, cloud)
		if _, dup := indices[c.ProfileID]; dup || !c.Ready {
			continue
		}
		indices[c.ProfileID] = len(rows)
		rows = append(rows, canvasImageOption{canvasImageModel: canvasModel(c), Name: r.Model, Ready: true, Edit: canvasSupportsEdit(c), Source: r.Source, Media: true, Group: r.Group, Multiplier: r.Multiplier, Managed: c.workbench != nil, Sizes: canvasRouteSizes(c)})
	}
	return rows
}
