// AI-CHAIN: api.models -> core.rpc | Sera 预检已注册协议并核对摘要
package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"github.com/aieyra/aieyra-os/CORE/extensionhost"
	"github.com/aieyra/aieyra-os/CORE/modules"
	"github.com/aieyra/aieyra-os/CORE/platform"
	"github.com/aieyra/aieyra-os/api/adapter"
	"os"
)

// Reuse the same registry and protocol check as inference. No header values or private paths leave it.
func (s *SettingsService) seraAdapter(ctx context.Context, action string, raw json.RawMessage) (any, error) {
	var p struct {
		Profile string `json:"profile_id"`
		ID      string `json:"id"`
		Digest  string `json:"expected_digest"`
		Version string `json:"expected_version"`
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	before, err := os.ReadFile(s.config)
	if err != nil {
		return nil, err
	}
	version := fmt.Sprintf("%x", sha256.Sum256(before))
	cfg, err := Load(s.config)
	if err != nil {
		return nil, err
	}
	var profile *APIProfile
	for i := range cfg.APIProfiles {
		if cfg.APIProfiles[i].ID == p.Profile {
			profile = &cfg.APIProfiles[i]
			break
		}
	}
	if profile == nil {
		return nil, fmt.Errorf("请指定已登记的 profile_id")
	}
	if action == "adapters" {
		layout := platform.ResolveLayout(platform.AppRoot(), s.config, "")
		result, e := extensionhost.New(layout.Packages, extensionhost.Desktop()).Call(ctx, modules.Request{Action: "list"})
		if e != nil {
			return nil, e
		}
		list := []map[string]any{}
		for _, item := range result.Items {
			if item.Manifest.Kind == "api" {
				list = append(list, map[string]any{"id": item.Manifest.ID, "version": item.Manifest.Version, "digest": item.Digest, "enabled": item.Enabled})
			}
		}
		return map[string]any{"ok": true, "version": version, "binding": profile.AdapterPackage, "protocol": profile.Protocol, "items": list}, nil
	}
	if p.Version != version {
		return nil, fmt.Errorf("模型连接已变化，请重新读取")
	}
	if action == "adapter_preview" {
		d, err := resolveAPIAdapter(ctx, s.config, &adapter.Selection{ID: p.ID, Digest: p.Digest})
		if err != nil {
			return nil, err
		}
		if d.Protocol != profile.Protocol {
			return nil, fmt.Errorf("API适配包与模型协议不兼容")
		}
		return map[string]any{"ok": true, "version": version, "before": profile.AdapterPackage, "protocol": d.Protocol, "path": d.Path, "stream_path": d.StreamPath, "headers": len(d.Headers), "defaults": len(d.Defaults), "aliases": len(d.ModelAliases), "network_requests": 0}, nil
	}
	if action != "adapter_apply" && action != "adapter_reset" {
		return nil, fmt.Errorf("未知适配操作")
	}
	result, err := s.apiAdapterCall(ctx, "api_"+action, raw)
	if err != nil {
		return nil, err
	}
	var receipt struct {
		OK             bool
		Version, Error string
	}
	if err = json.Unmarshal(result, &receipt); err != nil {
		return nil, err
	}
	if !receipt.OK {
		return nil, fmt.Errorf("适配器未保存 %s", receipt.Error)
	}
	return map[string]any{"ok": true, "version": receipt.Version, "previous": profile.AdapterPackage, "effect": "next_request"}, nil
}
