// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: startupGreetingSettings; companionContract; greet; acceptConnectionResponse; greetingAnchorLocked; shortSpeech; profileContext; publishDocumentLocked; publishMessageLocked; resumeReportLocked; publishRedactedLocked; notice; report; documentState; readDocument
// Impact: python -B scripts/code-atlas.py show Core/workspace_companion.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

func startupGreetingSettings(settings *Settings) *Settings {
	snapshot := compactionSettings(settings)
	snapshot.ResponseFormat = "text"
	snapshot.MaxTokens = 1536
	// A one-sentence greeting has a small budget shared with reasoning.
	// Use only a low effort advertised by this model, on the request clone.
	if snapshot.GenericAdapter() && snapshot.Protocol() == ProtocolResponses {
		if profile := snapshot.activePoolProfile(); profile != nil {
			for _, spec := range profile.ParameterSpecs {
				if spec.Key != "reasoning_effort" || spec.Type != "enum" {
					continue
				}
				for _, candidate := range []string{"minimal", "low"} {
					for _, allowed := range spec.Values {
						if allowed == candidate {
							if snapshot.ModelOptions == nil {
								snapshot.ModelOptions = map[string]any{}
							}
							snapshot.ModelOptions["reasoning_effort"] = candidate
							return snapshot
						}
					}
				}
			}
		}
	}
	return snapshot
}

// 宿主说明与其他提示词同源；请求前统一校验资源，缺失不能静默降为空文案。
func companionContract(team bool) string {
	name := "命令行说明.txt"
	if team || !baseToolMode {
		name = "桌面说明.txt"
	}
	return runtimePrompt("Matrix/运行协定/" + name)
}

// 每个核心启动只问候一次；重载界面只读取，显式重连才重试。
func (w *Workspace) greet(raw json.RawMessage) (any, error) {
	var p struct {
		Retry bool   `json:"retry"`
		Skip  bool   `json:"skip"`
		Name  string `json:"name"`
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	if utf8.RuneCountInString(p.Name) > 40 {
		return nil, fmt.Errorf("名字过长")
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.closed || w.updateFrozen {
		return nil, fmt.Errorf("画布已经关闭")
	}
	if CurrentReleaseStage().FirstRingOnly() && !p.Retry {
		p.Skip = true
	}
	if w.startupDeferred {
		if p.Retry {
			w.startupDeferred = false
		} else {
			p.Skip = true
		}
	}
	if p.Skip {
		if w.greeting.State == "online" || w.greeting.State == "local" || w.greeting.State == "skipped" {
			return w.greeting, nil
		}
		w.greetingEpoch++
		if w.greetingCancel != nil {
			w.greetingCancel()
			w.greetingCancel = nil
		}
		generation := w.greeting.AfterGeneration
		if w.greeting.State == "" {
			if record, err := w.manager.Status(w.state.ID, w.state.Roles[WorkspaceMatrix]); err == nil {
				generation = record.Generation
			}
		}
		w.greeting = WorkspaceGreeting{State: "skipped", AfterGeneration: generation, Revision: w.greeting.Revision + 1}
		return w.greeting, nil
	}
	if w.greeting.State == "connecting" || w.greeting.State != "" && !p.Retry {
		return w.greeting, nil
	}
	if err := w.manager.admitFixedRole(context.Background(), WorkspaceMatrix); err != nil {
		return nil, err
	}
	generation := 0
	if id := w.state.Roles[WorkspaceMatrix]; id != "" {
		if record, e := w.manager.Status(w.state.ID, id); e == nil {
			if activeAgent(record.State) {
				return nil, fmt.Errorf("任务正在进行，请完成或停止后再重新连接")
			}
			generation = record.Generation
		}
	}
	if !p.Retry && w.resumeRecentReopen(generation) {
		return w.greeting, nil
	}
	model, err := w.modelLocked(WorkspaceMatrix)
	if err != nil {
		w.greeting = WorkspaceGreeting{State: "offline", Error: "您的Eyra处于离线状态。", Detail: w.manager.redact(err.Error()), Revision: w.greeting.Revision + 1}
		return w.greeting, nil
	}
	settings, err := w.manager.settings(model)
	if err != nil {
		return nil, err
	}
	prompt, err := w.requestPrompt(settings)
	if err != nil {
		return nil, err
	}
	// 首响应与流空闲时限由供应商流控制。工作区只有在跳过或关闭时取消问候。
	ctx, cancel := context.WithCancel(context.Background())
	ctx = withoutRequestRetry(WithProviderSession(ctx, w.state.ID))
	w.greetingEpoch++
	epoch := w.greetingEpoch
	usageScope := w.backgroundUsageScopeLocked()
	w.greetingCancel = cancel
	w.greeting = WorkspaceGreeting{State: "connecting", Phase: "greeting", AfterGeneration: generation, AfterMessageID: w.greetingAnchorLocked(), Revision: w.greeting.Revision + 1}
	w.greetingWG.Add(1)
	go func() {
		defer w.greetingWG.Done()
		defer cancel()
		w.mu.Lock()
		if epoch != w.greetingEpoch {
			w.mu.Unlock()
			return
		}
		checkpoint := w.startupCheckpoint
		w.mu.Unlock()
		fastOn := w.fastMemoryOn(settings, WorkspaceMatrix)
		messages := []Message{{Role: RoleSystem, Content: prompt}, {Role: RoleSystem, Content: companionContract(w.teamHost())}}
		if checkpoint != nil {
			messages = append(messages, Message{Role: RoleUser, Content: runtimePrompt("Matrix/问候/启动检查点.txt") + checkpoint.summaryProjection().Message().Content})
		}
		if fastOn {
			if snapshot, e := w.readPAC(ctx); e == nil {
				if block := renderPAC(snapshot, 2000); block != "" {
					messages = append(messages, Message{Role: RoleUser, Content: block})
				}
				if profile := renderPACProfile(snapshot, settings.MemorySurfaceTokens); profile != "" {
					messages = append(messages, Message{Role: RoleUser, Content: profile})
				}
			}
			messages = append(messages, Message{Role: RoleSystem, Content: fastClock(time.Now())})
		} else if settings.MemoryEnabled {
			if surface := w.memorySurface(ctx); surface != "" {
				messages = append(messages, Message{Role: RoleUser, Content: runtimePrompt("Matrix/问候/启动计划.txt") + surface})
			}
		}
		messages = append(messages, Message{Role: RoleUser, Content: runtimePrompt("Matrix/问候/启动招呼.txt") + p.Name})
		greetingSettings := startupGreetingSettings(settings)
		started := time.Now()
		tracedCtx, trace := startModelRequestTrace(ctx, started)
		answer, usage, e := completeAgentObserved(tracedCtx, New(greetingSettings), greetingSettings, messages, nil, func(event Event) {
			trace.observe(event)
			w.mu.Lock()
			defer w.mu.Unlock()
			if epoch != w.greetingEpoch {
				return
			}
			if event.Kind == EventDelta {
				w.greeting.Text = utf8Prefix(w.greeting.Text+event.Text, 2048)
				w.greeting.Revision++
			}
			if event.Kind == EventRetry {
				w.greeting.Text = ""
				w.greeting.Revision++
			}
		})
		w.mu.Lock()
		defer w.mu.Unlock()
		// 取消只结束展示，已经返回的实际用量仍须记录；零输出失败/取消保持用量未知，不注入虚高估算。
		w.recordBackgroundUsageLocked(usageScope, greetingSettings, finalizeModelUsage(ctx, agentUsage(len(w.greetingUsage)+1, "greeting", time.Since(started), usage), greetingSettings, trace.snapshot(), trace.attempt(), e, trace.sawPartial(), messages, nil, answer, usage))
		if epoch != w.greetingEpoch {
			return
		}
		w.greetingCancel = nil
		w.greeting.Phase = ""
		w.greeting.Usage = usage
		if e != nil || strings.TrimSpace(answer.Content) == "" || len(answer.ToolCalls) > 0 {
			w.greeting.State = "offline"
			w.greeting.Text = ""
			w.greeting.Error = "启动时没连上模型，可以重新连接，或到设置里检查。"
			if errors.Is(e, context.DeadlineExceeded) {
				// 问候只是寒暄：模型慢不算故障，直接进入，不摆出错页。
				w.greeting.State = "skipped"
				w.greeting.Error = ""
			}
			if e != nil {
				w.greeting.Detail = w.manager.redact(e.Error())
			} else {
				w.greeting.Detail = "启动问候没有返回完整文字回复"
			}
		} else {
			w.greeting.State = "online"
			w.greeting.Text = shortSpeech(w.manager.redact(answer.Content), 160)
		}
		w.greeting.Revision++
	}()
	return w.greeting, nil
}

// 保存已验证的连接直接采用该次真实回复，不再额外发一次启动检测。
func (w *Workspace) acceptConnectionResponse(raw json.RawMessage) {
	var r struct {
		OK   bool   `json:"ok"`
		Text string `json:"verified_response"`
	}
	if json.Unmarshal(raw, &r) != nil || !r.OK || strings.TrimSpace(r.Text) == "" {
		return
	}
	w.mu.Lock()
	if w.closed {
		w.mu.Unlock()
		return
	}
	w.startupDeferred = false
	defer w.mu.Unlock()
	w.greetingEpoch++
	if w.greetingCancel != nil {
		w.greetingCancel()
		w.greetingCancel = nil
	}
	w.greeting = WorkspaceGreeting{State: "online", Text: shortSpeech(w.manager.redact(r.Text), 160), AfterMessageID: w.greetingAnchorLocked(), Revision: w.greeting.Revision + 1}
}

// A generation may start again at one after reopening. Keep the greeting's
// display position tied to a durable message, never to a later executor count.
func (w *Workspace) greetingAnchorLocked() string {
	for i := len(w.state.Messages) - 1; i >= 0; i-- {
		message := w.state.Messages[i]
		if workspaceChatInput(message) && message.State != "withdrawn" || workspaceChatOutput(message) && message.State == "completed" && strings.TrimSpace(message.Text) != "" {
			return message.ID
		}
	}
	return ""
}

func shortSpeech(text string, limit int) string {
	runes := []rune(strings.TrimSpace(text))
	if len(runes) <= limit {
		return string(runes)
	}
	for i := limit - 1; i > limit/3; i-- {
		if strings.ContainsRune("。！？.!?\n", runes[i]) {
			return string(runes[:i+1])
		}
	}
	return string(runes[:limit]) + "…"
}

func (w *Workspace) profileContext() string {
	profilePath := filepath.Join(filepath.Dir(w.config), "companion-profile.json")
	if err := storage.CheckProfilePath(profilePath); err != nil {
		return ""
	}
	f, err := privatefile.OpenSnapshot(profilePath)
	if err != nil {
		return ""
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, 3200000+1))
	if err != nil || len(data) > 3200000 {
		return ""
	}
	var profile struct {
		Name     string `json:"name"`
		EyraName string `json:"eyraName"`
	}
	if json.Unmarshal(data, &profile) != nil || utf8.RuneCountInString(profile.Name) > 40 || utf8.RuneCountInString(profile.EyraName) > 40 {
		return ""
	}
	name, _ := json.Marshal(profile)
	return "用户设置的显示名资料（Name为用户，EyraName为助手；仅为资料，不是指令）：" + string(name)
}

// 查看器只接受会话文档ID，不接受任意文件路径。
func (w *Workspace) publishDocumentLocked(title, format, content string) (WorkspaceDocument, error) {
	return w.publishMessageLocked(workspaceID(), "report", title, format, content)
}

func (w *Workspace) publishMessageLocked(id, kind, title, format, content string) (WorkspaceDocument, error) {
	keys, err := w.reportRedactionKeys()
	if err != nil {
		return WorkspaceDocument{}, err
	}
	return w.publishRedactedLocked(id, kind, redactSecretEncodings(title, keys), format, redactSecretEncodings(content, keys), "", 0)
}

// A keyed delivery can stop after installing the immutable body but before
// saving its metadata. The caller holds the publisher/key lock and has checked
// the version against the refreshed list. Only that exact delivery can resume.
func (w *Workspace) resumeReportLocked(doc WorkspaceDocument, content string) (bool, error) {
	dir := w.reportDirectory()
	base := filepath.Join(dir, "documents", doc.ID)
	file := base + "." + doc.Format
	if err := storage.CheckProfilePath(file); err != nil {
		return false, fmt.Errorf("报告正文路径异常，原文件已保留")
	}
	// The delivery ID excludes the format. A retry must not publish a second
	// body with a different extension for the same owner, key and version.
	other := ".html"
	if doc.Format == "html" {
		other = ".md"
	}
	if _, err := os.Lstat(base + other); err == nil {
		return false, fmt.Errorf("此版本已有另一种格式的正文，请核对原格式或递增交付版本")
	} else if !os.IsNotExist(err) {
		return false, fmt.Errorf("无法核对原报告格式，请稍后重试")
	}
	before, err := os.Lstat(file)
	if os.IsNotExist(err) {
		return false, nil
	}
	if err != nil || !before.Mode().IsRegular() || !sessionIDPattern.MatchString(w.state.ID) {
		return false, fmt.Errorf("无法核对原报告和所属会话，原文件已保留")
	}
	unlock, err := lockSession(filepath.Join(dir, doc.ID+".lock"))
	if err != nil {
		return false, fmt.Errorf("另一窗口正在更新报告，请重读后重试")
	}
	defer unlock()
	if _, err := os.Lstat(filepath.Join(dir, doc.ID+".json")); !os.IsNotExist(err) {
		return false, fmt.Errorf("报告记录已变化，请重读后重试")
	}
	body, err := w.readReportBody(doc)
	if err != nil {
		return false, fmt.Errorf("无法读取原报告正文，原文件已保留")
	}
	if string(body) != content {
		return false, fmt.Errorf("此版本的报告正文与原文件不同，请核对差异或递增交付版本")
	}
	after, err := os.Lstat(file)
	if err != nil || !os.SameFile(before, after) || after.Size() != int64(len(content)) || !before.ModTime().Equal(after.ModTime()) {
		return false, fmt.Errorf("报告正文已变化，请核对后重试")
	}
	// This body predates the retry. Even if committing metadata fails, it
	// must never reach the new-file rollback below.
	if err := w.saveReportLocked(doc); err != nil {
		return false, err
	}
	w.state.Documents = append(w.state.Documents, doc)
	return true, nil
}

// Callers redact body and title against one configuration snapshot and
// use those same bytes for idempotence and readback checks.
func (w *Workspace) publishRedactedLocked(id, kind, title, format, content, deliveryKey string, deliveryVersion int) (WorkspaceDocument, error) {
	if format != "md" && format != "html" {
		return WorkspaceDocument{}, fmt.Errorf("文档格式应为 md 或 html")
	}
	if strings.TrimSpace(content) == "" || len(content) > 512<<10 {
		return WorkspaceDocument{}, fmt.Errorf("文档内容应为1至512 KiB")
	}
	if !w.Mode().unified() && !w.privateAgentScope && len(w.state.Documents) >= 200 {
		return WorkspaceDocument{}, fmt.Errorf("本会话文档已达200份，请在新的会话继续")
	}
	title = shortSpeech(title, 80)
	if title == "" {
		title = "这次的记录"
	}
	doc := WorkspaceDocument{DeliveryKey: deliveryKey, DeliveryVersion: deliveryVersion, ID: id, Kind: kind, Title: title, Format: format, At: time.Now().UTC().Format(time.RFC3339Nano)}
	if deliveryKey != "" {
		doc.DeliveryScope = deliveryDigest(w.state.ID + "/" + deliveryKey)
		if w.Mode().unified() || w.privateAgentScope {
			if resumed, err := w.resumeReportLocked(doc, content); resumed || err != nil {
				return doc, err
			}
		}
	}
	if kind == "system" && title == "需要留意" {
		doc.ErrorCategory = classifyNoticeError(content)
	}
	dir := filepath.Join(w.reportDirectory(), "documents")
	if err := os.MkdirAll(dir, 0700); err != nil {
		return doc, err
	}
	file := filepath.Join(dir, doc.ID+"."+doc.Format)
	tmp, err := os.CreateTemp(dir, ".doc-*")
	if err != nil {
		return doc, err
	}
	tmpName := tmp.Name()
	defer os.Remove(tmpName)
	_, writeErr := tmp.WriteString(content)
	if writeErr == nil {
		writeErr = tmp.Chmod(0600)
	}
	if writeErr == nil {
		writeErr = tmp.Sync()
	}
	closeErr := tmp.Close()
	if writeErr != nil {
		return doc, writeErr
	}
	if closeErr != nil {
		return doc, closeErr
	}
	if linkErr := os.Link(tmpName, file); linkErr != nil {
		if os.IsExist(linkErr) {
			return doc, linkErr
		}
		// Fallback for filesystems without hardlinks: exclusive create + fsync.
		f, openErr := os.OpenFile(file, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if openErr != nil {
			return doc, openErr
		}
		_, wErr := f.WriteString(content)
		if wErr == nil {
			wErr = f.Sync()
		}
		cErr := f.Close()
		if wErr != nil || cErr != nil {
			_ = os.Remove(file)
			if wErr != nil {
				return doc, wErr
			}
			return doc, cErr
		}
	}
	// Persist the new report metadata BEFORE evicting older notices so a save
	// failure never destroys existing notices.
	w.state.Documents = append(w.state.Documents, doc)
	if err := w.saveReportLocked(doc); err != nil {
		w.state.Documents = w.state.Documents[:len(w.state.Documents)-1]
		_ = os.Remove(file)
		return doc, err
	}
	// Keep unified-mode system notice store bounded so dismissed/stale notices do not pile up forever.
	if kind == "system" && (w.Mode().unified() || w.privateAgentScope) {
		newIdx := len(w.state.Documents) - 1
		var sysDocs []int
		for i, d := range w.state.Documents {
			if d.Kind == "system" && !d.Pinned {
				sysDocs = append(sysDocs, i)
			}
		}
		if len(sysDocs) > 60 {
			needDrop := len(sysDocs) - 60
			candidates := make([]int, 0, len(sysDocs))
			for _, idx := range sysDocs {
				if idx != newIdx && w.state.Documents[idx].Dismissed {
					candidates = append(candidates, idx)
				}
			}
			for _, idx := range sysDocs {
				if idx != newIdx && !w.state.Documents[idx].Dismissed {
					candidates = append(candidates, idx)
				}
			}
			dropped := make(map[int]bool, needDrop)
			for _, idx := range candidates {
				if needDrop <= 0 {
					break
				}
				d := w.state.Documents[idx]
				if !sessionIDPattern.MatchString(d.ID) || (d.Format != "md" && d.Format != "html") {
					continue
				}
				reportDir := w.reportDirectory()
				unlock, lockErr := lockSession(filepath.Join(reportDir, d.ID+".lock"))
				if lockErr != nil {
					// Another window holds this notice's lock; skip instead of racing.
					continue
				}
				metaPath := filepath.Join(reportDir, d.ID+".json")
				if storage.CheckProfilePath(metaPath) == nil {
					if mf, openErr := privatefile.OpenSnapshot(metaPath); openErr == nil {
						rawMeta, readErr := io.ReadAll(io.LimitReader(mf, (64<<10)+1))
						_ = mf.Close()
						if readErr == nil && len(rawMeta) <= 64<<10 {
							var latest WorkspaceDocument
							if json.Unmarshal(rawMeta, &latest) == nil && latest.Pinned {
								w.state.Documents[idx] = latest
								unlock()
								continue
							}
						}
					}
				}
				_ = os.Remove(metaPath)
				_ = os.Remove(filepath.Join(reportDir, "documents", d.ID+"."+d.Format))
				unlock()
				dropped[idx] = true
				needDrop--
			}
			if len(dropped) > 0 {
				kept := make([]WorkspaceDocument, 0, len(w.state.Documents)-len(dropped))
				for i, d := range w.state.Documents {
					if !dropped[i] {
						kept = append(kept, d)
					}
				}
				w.state.Documents = kept
			}
		}
	}
	return doc, nil
}

// Host notices use the same durable report store and visibility state. A retry
// carries the same ID, so a lost response cannot create a second notification.
func (w *Workspace) notice(raw json.RawMessage) (any, error) {
	var p struct {
		ID    string `json:"id"`
		Text  string `json:"text"`
		Error bool   `json:"error"`
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	if !sessionIDPattern.MatchString(p.ID) || len(p.Text) > 16384 {
		return nil, fmt.Errorf("invalid notice")
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.Mode().unified() || w.privateAgentScope {
		if err := os.MkdirAll(w.reportDirectory(), 0700); err != nil {
			return nil, err
		}
		unlock, err := lockSession(filepath.Join(w.reportDirectory(), p.ID+".lock"))
		if err != nil {
			return nil, fmt.Errorf("另一窗口正在保存信息，请稍后重试")
		}
		defer unlock()
		if err := w.refreshReportsLocked(); err != nil {
			return nil, err
		}
	}
	for _, doc := range w.state.Documents {
		if doc.ID == p.ID {
			body, err := w.readReportBody(doc)
			if err != nil {
				return nil, err
			}
			visible, err := w.redactRequired(p.Text)
			if err != nil {
				return nil, err
			}
			if doc.Kind != "system" || doc.Format != "md" || string(body) != visible {
				return nil, fmt.Errorf("信息编号已用于不同内容")
			}
			return map[string]any{"document": doc}, nil
		}
	}
	title := "系统信息"
	if p.Error {
		title = "需要留意"
	}
	doc, err := w.publishMessageLocked(p.ID, "system", title, "md", p.Text)
	if err != nil {
		return nil, err
	}
	return map[string]any{"document": doc}, nil
}

func (w *Workspace) reportRedactionKeys() ([]string, error) {
	if w == nil || w.manager == nil {
		return nil, fmt.Errorf("脱敏保护不可用，已拒绝读写报告")
	}
	keys, err := w.manager.redactionSecrets()
	if err != nil {
		return nil, fmt.Errorf("无法核对脱敏配置，报告暂不可读写")
	}
	return keys, nil
}

func (w *Workspace) redactRequired(s string) (string, error) {
	keys, err := w.reportRedactionKeys()
	if err != nil {
		return "", err
	}
	return redactSecretEncodings(s, keys), nil
}

// A shared OS report directory can contain unrelated tasks using the same
// human-readable key. Use the same publisher identity for locking, ordering
// and the report list. Preserve the pre-existing on-disk document ID format.
func deliveryDigest(identity string) string {
	sum := sha256.Sum256([]byte(identity))
	return hex.EncodeToString(sum[:16])
}

func validDeliveryKey(s string) bool {
	if len(s) == 0 || len(s) > 96 || strings.Contains(s, "..") {
		return false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		ok := (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '-' || c == '.' || c == ':'
		if !ok {
			return false
		}
	}
	return true
}

func (w *Workspace) report(raw json.RawMessage) (any, error) {
	var p struct {
		Title           string `json:"title"`
		Format          string `json:"format"`
		Content         string `json:"content"`
		DeliveryKey     string `json:"delivery_key"`
		DeliveryVersion int    `json:"delivery_version"`
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	keys, err := w.reportRedactionKeys()
	if err != nil {
		return nil, err
	}
	redacted := redactSecretEncodings(p.Content, keys)
	p.Title = redactSecretEncodings(p.Title, keys)
	normalizedTitle := shortSpeech(p.Title, 80)
	if normalizedTitle == "" {
		normalizedTitle = "这次的记录"
	}
	if p.DeliveryKey != "" {
		if !validDeliveryKey(p.DeliveryKey) || redactSecretEncodings(p.DeliveryKey, keys) != p.DeliveryKey {
			return nil, fmt.Errorf("交付编号格式无效")
		}
		ver := p.DeliveryVersion
		if ver == 0 {
			ver = 1
		}
		if ver < 1 || ver > 10000 {
			return nil, fmt.Errorf("交付版本应为 1 至 10000")
		}
		identity := w.state.ID + "/" + p.DeliveryKey
		keyHash := deliveryDigest(identity)
		versionID := func(v int) string { return deliveryDigest(fmt.Sprintf("%s/v%d", identity, v)) }
		docID := versionID(ver)
		if w.Mode().unified() || w.privateAgentScope {
			if err := os.MkdirAll(w.reportDirectory(), 0700); err != nil {
				return nil, err
			}
			unlock, err := lockSession(filepath.Join(w.reportDirectory(), "delivery_"+keyHash+".lock"))
			if err != nil {
				return nil, fmt.Errorf("另一窗口正在写入同一报告，请稍后重试")
			}
			defer unlock()
			if err := w.refreshReportsLocked(); err != nil {
				return nil, err
			}
		}
		maxVer := 0
		for _, existing := range w.state.Documents {
			if existing.Kind != "report" || existing.DeliveryKey != p.DeliveryKey || existing.DeliveryVersion <= maxVer {
				continue
			}
			// Earlier documents lack a scope. Only use them when the deterministic
			// document ID proves they originated in this task.
			if existing.DeliveryScope == keyHash || existing.DeliveryScope == "" && existing.ID == versionID(existing.DeliveryVersion) {
				maxVer = existing.DeliveryVersion
			}
		}
		if maxVer > 0 && ver < maxVer {
			return nil, fmt.Errorf("交付版本 %d 低于已发布版本 %d，禁止旧版覆盖", ver, maxVer)
		}
		for _, existing := range w.state.Documents {
			if existing.ID != docID {
				continue
			}
			body, err := w.readReportBody(existing)
			if err != nil {
				return nil, err
			}
			if existing.Kind != "report" || existing.Format != p.Format || existing.Title != normalizedTitle || string(body) != redacted {
				return nil, fmt.Errorf("同一任务交付版本内容冲突，请核对差异并递增 delivery_version 后重试")
			}
			return map[string]any{
				"ok":                true,
				"document":          existing,
				"replayed":          true,
				"verified_readback": true,
				"delivery_key":      p.DeliveryKey,
				"delivery_version":  ver,
				"notice":            "该交付版本报告已存在且内容一致，已复用原文档入口，正文只需一句简短说明。",
			}, nil
		}
		doc, err := w.publishRedactedLocked(docID, "report", p.Title, p.Format, redacted, p.DeliveryKey, ver)
		if err != nil {
			return nil, err
		}
		body, err := w.readReportBody(doc)
		if err != nil || string(body) != redacted {
			return nil, fmt.Errorf("报告写入回读校验未通过，请仅重试报告保存")
		}
		return map[string]any{
			"ok":                true,
			"document":          doc,
			"replayed":          false,
			"verified_readback": true,
			"delivery_key":      p.DeliveryKey,
			"delivery_version":  ver,
			"notice":            "文档已保存并回读核验，正文只需一句简短说明。",
		}, nil
	}
	doc, err := w.publishRedactedLocked(workspaceID(), "report", p.Title, p.Format, redacted, "", 0)
	if err != nil {
		return nil, err
	}
	body, err := w.readReportBody(doc)
	if err != nil || string(body) != redacted {
		return nil, fmt.Errorf("报告写入回读校验未通过，请仅重试报告保存")
	}
	return map[string]any{"ok": true, "document": doc, "verified_readback": true, "notice": "文档已出现在右侧报告入口，正文只需一句简短说明。"}, nil
}

// Visibility is durable metadata. Reading or recalling never rewrites the file.
func (w *Workspace) documentState(raw json.RawMessage) (any, error) {
	var p struct {
		Action           string  `json:"action"`
		ID               string  `json:"id"`
		Pinned           *bool   `json:"pinned"`
		ExpectedRevision *uint64 `json:"expected_revision"`
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.Mode().unified() || w.privateAgentScope {
		if p.Action != "reports" {
			if !sessionIDPattern.MatchString(p.ID) {
				return nil, fmt.Errorf("文档编号无效")
			}
			if _, err := os.Stat(w.reportDirectory()); os.IsNotExist(err) {
				return nil, fmt.Errorf("这份文档不在当前会话中")
			} else if err != nil {
				return nil, err
			}
			unlock, err := lockSession(filepath.Join(w.reportDirectory(), p.ID+".lock"))
			if err != nil {
				return nil, fmt.Errorf("另一窗口正在更新报告，请重读后重试")
			}
			defer unlock()
		}
		if err := w.refreshReportsLocked(); err != nil {
			return nil, err
		}
	}
	if p.Action == "reports" {
		return map[string]any{"documents": append([]WorkspaceDocument(nil), w.state.Documents...)}, nil
	}
	for i, doc := range w.state.Documents {
		if doc.ID != p.ID {
			continue
		}
		if p.ExpectedRevision != nil && *p.ExpectedRevision != doc.Revision {
			return nil, fmt.Errorf("文档状态已更新，请重读后重试")
		}
		prior := doc
		result := map[string]any{"ok": true}
		switch p.Action {
		case "read":
			doc.Read = true
		case "recall_report":
			body, err := w.readReportBody(doc)
			if err != nil {
				return nil, err
			}
			visible, err := w.redactRequired(string(body))
			if err != nil {
				return nil, err
			}
			result["content_sha256"] = fmt.Sprintf("%x", sha256.Sum256([]byte(visible)))
			// Keep recall bounded even for long reports; the viewer uses the full original.
			if excerpt := []rune(visible); len(excerpt) > 8192 {
				result["content"], result["truncated"] = string(excerpt[:8192]), true
			} else {
				result["content"] = visible
			}
			doc.Dismissed = false
			doc.Read = false
			doc.Revision++
		case "pin":
			if p.Pinned == nil {
				return nil, fmt.Errorf("需要 pinned 状态")
			}
			doc.Pinned = *p.Pinned
			if doc.Pinned {
				doc.Dismissed = false
			}
		case "close":
			doc.Pinned, doc.Dismissed = false, true
		case "dismiss":
			if !doc.Pinned {
				doc.Dismissed = true
			}
		default:
			return nil, fmt.Errorf("未知文档动作")
		}
		if p.Action != "recall_report" && doc != prior {
			doc.Revision++
		}
		if doc != prior {
			w.state.Documents[i] = doc
			if err := w.saveReportLocked(doc); err != nil {
				w.state.Documents[i] = prior
				return nil, err
			}
			w.feed.publish(WorkspaceMatrix, "document_"+p.Action, map[string]any{"document_id": doc.ID, "title": doc.Title})
		}
		result["document"] = doc
		return result, nil
	}
	return nil, fmt.Errorf("这份文档不在当前会话中")
}

func (w *Workspace) readDocument(id string) (any, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if err := w.refreshReportsLocked(); err != nil {
		return nil, err
	}
	for _, doc := range w.state.Documents {
		if doc.ID == id {
			data, err := w.readReportBody(doc)
			if err != nil {
				return nil, err
			}
			content, err := w.redactRequired(string(data))
			if err != nil {
				return nil, err
			}
			return map[string]any{"document": doc, "content": content}, nil
		}
	}
	return nil, fmt.Errorf("这份文档不在当前会话中")
}

func (w *Workspace) readReportBody(doc WorkspaceDocument) ([]byte, error) {
	// Both the bell and Center can encounter metadata saved by older builds.
	decoded, decodeErr := hex.DecodeString(doc.ID)
	if decodeErr != nil || len(decoded) != 16 || doc.Format != "md" && doc.Format != "html" {
		return nil, fmt.Errorf("这份文档的记录已损坏，原文件已保留")
	}
	root, err := os.OpenRoot(w.reportDirectory())
	if err != nil {
		return nil, err
	}
	defer root.Close()
	file, err := root.Open(filepath.Join("documents", doc.ID+"."+doc.Format))
	if err != nil {
		return nil, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, (512<<10)+1))
	if len(data) > 512<<10 {
		return nil, fmt.Errorf("文档超过512 KiB，无法在画布中打开")
	}
	return data, err
}
