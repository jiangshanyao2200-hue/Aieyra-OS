// AI-CHAIN: os.matrix-library -> core.rpc | A native window is scoped to one caller, turn and grant generation. | workspace | workspace.library
package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"runtime"
	"time"
)

// This lease owns only the host's observations. Releasing it never closes the
// application. The model cannot choose a session or reuse another run's handle.
type windowLease struct {
	client *SettingsService
	owner  string
}

func (p *portableRun) windowServiceReady(ctx context.Context) bool {
	if runtime.GOOS != "windows" || p == nil || p.host == nil || p.host.terminal || p.manager == nil || p.slot == "" || p.scope == "" || p.record.ID == "" {
		return false
	}
	s, ok := ctx.Value(settingsServiceKey{}).(settingsServiceContext)
	return ok && s.session == p.record.ID && s.client != nil && s.client == p.manager.service && s.client == p.host.service
}

func (w *windowLease) release() {
	old := *w
	*w = windowLease{}
	if old.owner == "" || old.client == nil {
		return
	}
	// Never start a new settings host merely to clean up an old host.
	old.client.mu.Lock()
	alive := !old.client.closed && old.client.endpoint != ""
	old.client.mu.Unlock()
	if alive {
		ctx, cancel := context.WithTimeout(context.Background(), 1500*time.Millisecond)
		defer cancel()
		_, _ = old.client.CallTool(ctx, "computer-release", old.owner, json.RawMessage("{}"))
	}
}

func (p *portableRun) windowOperation(ctx context.Context, action string, args json.RawMessage) (any, error) {
	if !p.windowServiceReady(ctx) || action == "" {
		return nil, errors.New("当前成员或会话没有可用的 Windows 窗口服务，请按展开的说明传 action")
	}
	s := &p.host.toolControl
	s.mu.Lock()
	ticket, ok := p.issued["computer"]
	if !ok || ticket != p.stampLocked(s, "computer") || !s.enabledLocked("computer") || s.windowCancel[p.slot] != nil {
		s.mu.Unlock()
		return nil, errors.New("窗口授权已变化或上次操作尚未结束，请重新观察")
	}
	request, cancel := context.WithCancel(ctx)
	if s.windowCancel == nil {
		s.windowCancel = make(map[string]context.CancelFunc)
	}
	s.windowCancel[p.slot] = cancel
	s.mu.Unlock()
	defer func() {
		cancel()
		s.mu.Lock()
		delete(s.windowCancel, p.slot)
		s.mu.Unlock()
	}()
	owner := portableHash("windows.v1", p.scope, p.program, p.contact, p.record.ID, p.slot, string(rawJSON(ticket)))
	if p.windows.owner != "" && p.windows.owner != owner {
		p.windows.release()
	}
	if action == "attach" {
		p.windows = windowLease{client: p.manager.service, owner: owner}
	}
	data, err := p.manager.service.CallTool(request, "computer", owner, args)
	if err != nil || request.Err() != nil {
		return nil, errors.New("窗口操作已取消或没有收到完整回执，先重新观察，切勿重复输入")
	}
	var outcome struct {
		OK bool `json:"ok"`
	}
	if json.Unmarshal(data, &outcome) != nil || !outcome.OK {
		return data, errors.New("窗口操作未完成，请先看回执再重新观察")
	}
	return data, nil
}
