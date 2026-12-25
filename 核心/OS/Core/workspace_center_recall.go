package CORE

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"maps"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/CORE/platform"
)

// Bind recall to the registered primary actor. Private workspaces also call
// their local role Matrix, and a takeover can retain the parent's tool list.
func centerRecallSession(ctx context.Context, c workspaceContext) (string, bool) {
	w := c.workspace
	caller, ok := ctx.Value(conversationLinkCallerKey{}).(conversationLinkCaller)
	manager, _ := ctx.Value(agentManagerKey{}).(agentManagerContext)
	identity, _ := ctx.Value(motherIdentityKey{}).(*motherIdentity)
	if !ok || ctx.Err() != nil || w == nil || w.privateAgentScope || w.Mode() != HostOS || w.isTerminal() ||
		c.role != WorkspaceMatrix || w.manager == nil || manager.manager != w.manager || manager.owner != caller.ID ||
		identity == nil || identity.w != w || identity.record.ID != caller.ID || identity.record.Generation != caller.Generation || identity.active() {
		return "", false
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	_, scope, err := w.coreLinkActorLocked(caller.ID, caller.Generation)
	return scope, err == nil && scope != ""
}

func centerRecallDefinition(d ToolDefinition) ToolDefinition {
	params := maps.Clone(d.Parameters.(map[string]any))
	properties := maps.Clone(params["properties"].(map[string]any))
	action := maps.Clone(properties["action"].(map[string]any))
	action["enum"] = append(append([]string(nil), action["enum"].([]string)...), "center_recall", "center_quality", "situation", "receipt")
	properties["input_offset"], properties["output_offset"] = map[string]any{"type": "integer", "minimum": 0}, map[string]any{"type": "integer", "minimum": 0}
	properties["action"], params["properties"], d.Parameters = action, properties, params
	d.Description += "\ncenter_recall 只读查询本中枢会话获准的事实。query 必填（最多256字符），limit 为1到5，默认5。center_quality 无参数，按需读取本机中枢最近索引的工程修订、证据时间、评分下限、覆盖率和桌面测试结果。"
	return d
}

func centerRecall(ctx context.Context, c workspaceContext, args map[string]any) (any, error) {
	session, allowed := centerRecallSession(ctx, c)
	if !allowed {
		return nil, errors.New("中枢召回仅对当前桌面 Eyra 母体开放")
	}
	switch args["action"] {
	case "situation":
		caller := ctx.Value(conversationLinkCallerKey{}).(conversationLinkCaller)
		return json.RawMessage(c.workspace.situation(ctx, caller.ID)), nil
	case "receipt":
		var page struct {
			ID     string `json:"id"`
			Input  int    `json:"input_offset"`
			Output int    `json:"output_offset"`
		}
		if err := json.Unmarshal(rawJSON(args), &page); err != nil {
			return nil, err
		}
		return c.workspace.toolReceipt(toolReceiptRequest{Agent: session, ID: page.ID, InputOffset: page.Input, OutputOffset: page.Output})
	}
	if args["action"] == "center_quality" {
		if len(args) != 1 {
			return nil, errors.New("中枢工程质量查询仅接受 action")
		}
		data, err := readCenterWorker(ctx, c, session, map[string]any{"session": session, "action": "center_quality"})
		if err != nil {
			return nil, err
		}
		var reply struct {
			OK      bool                  `json:"ok"`
			Quality *centerQualitySummary `json:"quality"`
		}
		if json.Unmarshal(data, &reply) != nil || !reply.OK || reply.Quality == nil || reply.Quality.Source != "atlas.engineering_quality" {
			return nil, errors.New("中枢工程质量暂不可用")
		}
		return reply, nil
	}
	query, _ := args["query"].(string)
	query = strings.TrimSpace(query)
	if query == "" || utf8.RuneCountInString(query) > 256 {
		return nil, errors.New("中枢召回需要1到256字符的 query")
	}
	limit := 5
	if value, specified := args["limit"]; specified {
		n, ok := value.(float64)
		if !ok || n < 1 || n > 5 || n != float64(int(n)) {
			return nil, errors.New("中枢召回 limit 必须是1到5的整数")
		}
		limit = int(n)
	}
	for key := range args {
		if key != "action" && key != "query" && key != "limit" {
			return nil, fmt.Errorf("中枢召回仅接受 action、query 和 limit")
		}
	}
	data, err := readCenterWorker(ctx, c, session, map[string]any{"session": session, "query": query, "limit": limit})
	if err != nil {
		return nil, err
	}
	var reply struct {
		OK      bool `json:"ok"`
		Records []struct {
			ID         string  `json:"id"`
			Key        string  `json:"key"`
			Value      string  `json:"value"`
			Version    int64   `json:"version"`
			Confidence float64 `json:"confidence"`
		} `json:"records"`
	}
	if json.Unmarshal(data, &reply) != nil || !reply.OK || reply.Records == nil || len(reply.Records) > limit {
		return nil, errors.New("中枢事实暂不可用")
	}
	for _, record := range reply.Records {
		if record.ID == "" || len(record.ID) > 128 || utf8.RuneCountInString(record.Key) > 128 ||
			utf8.RuneCountInString(record.Value) > 1024 || record.Version < 1 || record.Confidence < 0 || record.Confidence > 1 {
			return nil, errors.New("中枢事实暂不可用")
		}
	}
	return reply, nil
}

type centerQualitySummary struct {
	Source             string   `json:"source"`
	State              string   `json:"state"`
	Revision           string   `json:"revision,omitempty"`
	ObservedAt         *float64 `json:"observedAt,omitempty"`
	ScoreLowerBound    *float64 `json:"scoreLowerBound,omitempty"`
	Coverage           *float64 `json:"coverage,omitempty"`
	MissingCritical    *int     `json:"missingCritical,omitempty"`
	LatestDesktopSuite *struct {
		Job             int     `json:"job"`
		Revision        string  `json:"revision"`
		MatchesRevision bool    `json:"matchesRevision"`
		Ended           float64 `json:"ended"`
		Outcome         string  `json:"outcome"`
		Tests           int     `json:"tests"`
		Pass            int     `json:"pass"`
		Fail            int     `json:"fail"`
		Cancelled       int     `json:"cancelled"`
		Skipped         int     `json:"skipped"`
		Todo            int     `json:"todo"`
	} `json:"latestDesktopSuite,omitempty"`
}

func readCenterWorker(ctx context.Context, c workspaceContext, session string, request map[string]any) ([]byte, error) {
	root, err := filepath.Abs(platform.AppRoot())
	if err != nil {
		return nil, err
	}
	name := "center-worker"
	if runtime.GOOS == "windows" {
		name += ".exe"
	}
	requestCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	cmd := exec.CommandContext(requestCtx, filepath.Join(root, "runtime", "central", name),
		"--root", root, "--data-root", DataDir(c.workspace.config), "--recall")
	hideSettingsProcess(cmd)
	cmd.WaitDelay = time.Second
	cmd.Stdin = bytes.NewReader(rawJSON(request))
	unavailable := errors.New("中枢事实暂不可用")
	if request["action"] == "center_quality" {
		unavailable = errors.New("中枢工程质量暂不可用")
	}
	stdout, err := cmd.StdoutPipe()
	if err != nil || cmd.Start() != nil {
		return nil, unavailable
	}
	const maxReply = 48 * 1024
	data, readErr := io.ReadAll(io.LimitReader(stdout, maxReply+1))
	if readErr != nil || len(data) > maxReply {
		cancel()
	}
	if err = cmd.Wait(); err != nil || readErr != nil || len(data) > maxReply {
		return nil, unavailable
	}
	if current, ok := centerRecallSession(ctx, c); !ok || current != session {
		return nil, errors.New("中枢召回会话已切换")
	}
	return data, nil
}
