// AI-CHAIN: settings.main -> desktop.ipc | Sera's program-bound settings service | models | models.controls
package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"

	programagent "github.com/aieyra/aieyra-os/agent/program"
)

const seraManual = "Sera 设置。action=overview 返回全局页面和工具索引。global 可一次跨区读取或修改，mode 选 inspect、verify、validate、apply。targets 为 1–12 个 {scope,resource?,fields?,expected_version?,patch?}，先全部预检，再按序提交，失败看各项回执。roles 查看各角色生图与视频来源。models、connections 查看模型和连接。schema(scope,query?)、inspect(scope,resource?,fields?) 按需读取。validate / apply 使用 scope、resource、expected_version、patch。verify 重读，history 查询恢复点，restore 使用 expected_version 和 recovery_id，diagnostics 本机诊断，requests(model?,role?,start?,end?,page?,limit?) 查询本地用量与缓存命中，时间为 Unix 秒。media 用角色 id 作 resource，image 与 video 可分别设置 {mode:follow}、{mode:off} 或 {mode:custom,profile_id:模型ID}。model 用模型 id。eyra_prompt 的 resource 选 self 人格、work 工作或 boundary 安全，patch.text 为该区正文。update_status 读取更新与冲突摘要，update_check 检查官方版本，update_review 下载核对。adapters(profile_id) 查询适配包与绑定。adapter_preview、adapter_apply 传 profile_id、id、expected_digest 和 expected_version，adapter_reset 还原内置适配。"

func (p *portableRun) ownPrompt(ctx context.Context, raw json.RawMessage) (any, error) {
	if p.program != "eyra" || p.manager == nil || p.manager.service == nil || !p.manager.primaryCoreLink(p.record) {
		return nil, errors.New("仅首页 Eyra 可以编辑自己的提示词")
	}
	if _, _, err := p.manager.workspace.coreLinkActor(p.record.ID, p.record.Generation); err != nil {
		return nil, err
	}
	var args map[string]any
	if json.Unmarshal(raw, &args) != nil || args == nil {
		return nil, errors.New("提示词参数无效")
	}
	switch args["action"] {
	case "inspect", "validate", "apply", "verify", "history", "restore":
	default:
		return nil, errors.New("未知分区操作")
	}
	switch args["resource"] {
	case "self", "work", "boundary":
	default:
		return nil, errors.New("请选择提示词分区")
	}
	args["scope"] = "eyra_prompt"
	return p.settingsReceipt(ctx, rawJSON(args))
}

func seraStockTools(tools []string) bool {
	if len(tools) == 0 {
		return true
	}
	for _, previous := range [][]string{
		{"view_image", "web_search", "agents", "toolbox", "settings", "software_api", "human"},
		{"view_image", "web_search", "agents", "toolbox", "software_api", "human"},
	} {
		if slices.Equal(tools, previous) {
			return true
		}
	}
	return false
}

func seraEnabled(stage ReleaseStage) bool {
	return stage.ShellOnly && stage.PortableToolbox && !stage.ChatOnly && programagent.AllowsProgram("settings")
}
func (p *portableRun) sera(ctx context.Context, raw json.RawMessage) (any, error) {
	bound, ok := ctx.Value(programAgentContextKey{}).(programAgentContext)
	if !ok || !seraEnabled(CurrentReleaseStage()) || p.program != "settings" || bound.program != "settings" || bound.manager != p.manager || bound.record.ID != p.record.ID || bound.record.Generation != p.record.Generation || p.record.Spec.RequestID != "program/settings" {
		return nil, errors.New("仅 Sera 当前设置会话可使用设置工具")
	}
	if err := bound.valid(ctx); err != nil {
		return nil, err
	}
	if p.manager.service == nil || p.manager.linkHome == nil || p.manager.linkHome.terminal {
		return nil, errors.New("设置服务尚未连接")
	}
	var args struct{ Action string }
	if err := json.Unmarshal(raw, &args); err != nil {
		return nil, err
	}
	switch args.Action {
	case "update_status", "update_check", "update_review":
		op := map[string]string{"update_status": "status", "update_check": "check", "update_review": "review"}[args.Action]
		out, err := p.manager.service.CallTool(ctx, "updates", p.record.ID, rawJSON(map[string]string{"action": op}))
		if err != nil {
			return nil, err
		}
		var summary map[string]json.RawMessage
		if json.Unmarshal(out, &summary) != nil || summary == nil {
			return nil, errors.New("更新服务返回无效状态")
		}
		// Keep the summary compact. File bodies, paths outside the product, and logs stay local.
		delete(summary, "files")
		delete(summary, "evidence")
		return summary, nil
	case "adapters", "adapter_preview", "adapter_apply", "adapter_reset":
		return p.manager.service.seraAdapter(ctx, args.Action, raw)
	}
	return p.settingsReceipt(ctx, raw)
}
func (p *portableRun) settingsReceipt(ctx context.Context, raw json.RawMessage) (any, error) {
	var fields map[string]json.RawMessage
	if json.Unmarshal(raw, &fields) != nil || fields == nil {
		return nil, errors.New("设置操作参数无效")
	}
	fields["actor"] = rawJSON(p.program)
	out, err := p.manager.service.Call(ctx, p.record.ID, "sera", rawJSON(fields))
	if err != nil {
		return nil, err
	}
	var receipt struct {
		OK    bool   `json:"ok"`
		Error string `json:"error"`
		Code  string `json:"code"`
	}
	if json.Unmarshal(out, &receipt) != nil {
		return nil, errors.New("设置服务返回了无效回执")
	}
	if !receipt.OK {
		return out, fmt.Errorf("设置未完成 %s %s", receipt.Code, receipt.Error)
	}
	return out, nil
}
