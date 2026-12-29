// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: Snapshot; snapshot; workspaceRoleStatus; workspaceJobStatus; workspaceRecordStatus; workspaceUsage; messagePage
// Impact: python -B scripts/code-atlas.py show Core/workspace_snapshot.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"encoding/json"
	"fmt"
	"time"
)

func (w *Workspace) Snapshot(after uint64) (any, error) { return w.snapshot(after, WorkspaceCursor{}) }

func (w *Workspace) snapshot(after uint64, cursors WorkspaceCursor) (any, error) {
	w.mu.Lock()
	if err := w.refreshSnapshotReportsLocked(time.Now()); err != nil {
		w.mu.Unlock()
		return nil, err
	}
	id, workdir, theme, revision := w.state.ID, w.state.Workdir, w.state.Theme, w.state.Revision
	eyraSituation := w.situationReceiptLocked()
	linkScope := w.coreLinkScopeLocked()
	identityController := w.identity
	segment, historyAfter, epoch := w.state.HistorySegment, w.state.HistoryAfter, w.epoch
	greeting := w.greeting
	startup := w.startupStatusLocked()
	plan := ClonePlan(w.workflowPlan)
	planScope := map[string]any{"agent": w.workflowAgent, "generation": w.workflowGeneration}
	// 每次启动重新计“本次”用量，重启后从 0 起算。
	launchAt := time.Time{}
	if w.host != nil {
		launchAt = w.host.startedAt
	}
	// The top bar shows this launch. Conversation totals survive reopening
	// and belong only to the selected archive, including late helper receipts.
	scope := w.backgroundUsageScopeLocked()
	var currentBackground []AgentUsage
	for i, u := range w.greetingUsage {
		owner := w.state.ID
		if i < len(w.greetingScopes) {
			owner = w.greetingScopes[i]
		}
		if owner == w.state.ID && w.initialContextID != "" {
			owner = w.initialContextID
		}
		if owner == scope {
			currentBackground = append(currentBackground, u)
		}
	}
	greetingUsage := workspaceUsageSince(currentBackground, launchAt)
	background := workspaceUsage(currentBackground)
	foreground := w.contextUsageBase
	documents := append([]WorkspaceDocument(nil), w.state.Documents...)
	reportsIncomplete := w.reportsIncomplete
	systemErrors := w.systemErrorsLocked()
	asks := w.pendingAsksLocked()
	talk := w.teamTalkLocked(80)
	live := map[string]WorkspaceLive{}
	for role, value := range w.live {
		// 读取不会改变流状态或修订；公开摘要的显示寿命由 UI 管理。
		if (role == WorkspaceMatrix || role == WorkspaceProject || role == WorkspaceExecution) && value.Revision != cursors.Live[role] {
			live[role] = value
		}
	}
	roleIDs := map[string]string{}
	var statistics *contextStatistics
	if s := w.contextSessionLocked(); s != nil {
		background = s.BackgroundUsage
		if s.Statistics != nil {
			value := *s.Statistics
			if value.Archive != s.Archive {
				value.Context = nil
			}
			statistics = &value
		}
	}
	for role, value := range w.state.Roles {
		roleIDs[role] = value
	}
	messages := []workspaceMessage{}
	total := len(w.state.Messages)
	if cursors.Revision != revision {
		messages = w.snapshotMessagesLocked()
	}
	explicitModels := map[string]string{WorkspaceMatrix: w.state.Models[WorkspaceMatrix]}
	visibleRoles := []string{WorkspaceMatrix}
	if w.Mode() == HostOS && CurrentReleaseStage().TeamCollaboration {
		for _, role := range []string{WorkspaceProject, WorkspaceExecution} {
			if w.collaborationRoleLocked(role) || roleIDs[role] != "" {
				visibleRoles = append(visibleRoles, role)
				explicitModels[role] = w.state.Models[role]
			}
		}
	}
	configPath := w.config
	w.mu.Unlock()
	baseSettings, redactionKeys, baseErr := loadSnapshotSettings(configPath)
	redact := func(text string) string {
		if text == "" || len(redactionKeys) == 0 {
			return text
		}
		return redactSecretEncodings(text, redactionKeys)
	}
	resolveRoleModel := func(role string) (string, *Settings, error) {
		profileID := explicitModels[role]
		if profileID == "" {
			if baseErr != nil {
				return "", nil, baseErr
			}
			profileID = baseSettings.roleProfile(role)
			if profileID == "" {
				profileID = baseSettings.defaultMotherModel()
			}
		}
		if baseErr != nil {
			return profileID, nil, fmt.Errorf("请先接入一个经过验证的模型：%w", baseErr)
		}
		resolved := baseSettings.Clone()
		if resolved.ModelPoolVersion != 1 {
			return profileID, nil, fmt.Errorf("请先接入一个经过验证的模型：a configured model pool is required")
		}
		resolved.ActiveProfile = profileID
		resolved.applyPoolProfile()
		if e := resolved.ValidatePoolRequest(); e != nil {
			return profileID, nil, fmt.Errorf("请先接入一个经过验证的模型：%w", e)
		}
		if resolved.APIKey == "" && !IsLoopbackBaseURL(resolved.BaseURL) {
			return profileID, nil, fmt.Errorf("请先接入一个经过验证的模型：所选模型尚未配置 API 密钥，请在设置中补充凭据")
		}
		return profileID, resolved, nil
	}
	model, settings, err := resolveRoleModel(WorkspaceMatrix)
	roleModels := map[string]string{WorkspaceMatrix: model}
	for _, role := range visibleRoles[1:] {
		roleModels[role], _, _ = resolveRoleModel(role)
	}
	ready := err == nil
	modelName := ""
	if ready {
		modelName = settings.Model
	}
	identity := identityController.projection()
	greeting.Text = redact(greeting.Text)
	greeting.Error = redact(greeting.Error)
	greeting.Detail = redact(greeting.Detail)
	for role, value := range live {
		value.Text = redact(value.Text)
		value.Thought = redact(value.Thought)
		value.StreamBodyParts, value.StreamThoughtParts = nil, nil
		live[role] = value
	}
	roles := []any{}
	// 复用人工请求的过期处理，不能让无人答复的会话永久显示等待。
	if _, err := w.manager.Humans(id); err != nil {
		return nil, err
	}
	for _, role := range visibleRoles {
		row := map[string]any{"role": role, "state": "idle", "model_id": roleModels[role], "execution_started": false}
		// Restore only display facts from the same conversation. A previous
		// task never becomes runnable merely because its usage is visible.
		if role == WorkspaceMatrix && roleIDs[role] == "" && statistics != nil {
			row["usage"] = workspaceUsageSince(nil, launchAt)
			if statistics.Context != nil {
				row["context"] = statistics.Context
			}
			row["statistics_restored"] = true
			row["execution_started"] = false
		}
		if agentID := roleIDs[role]; agentID != "" {
			status, e := w.manager.workspaceRoleStatusSince(id, agentID, launchAt)
			if e != nil {
				return nil, e
			}
			if role == WorkspaceMatrix {
				all, _ := status["record_usage"].(map[string]any)
				foreground = mergeWorkspaceUsage(foreground, all)
			}
			delete(status, "record_usage")
			for key, value := range status {
				row[key] = value
			}
			if role == WorkspaceMatrix && activeAgent(status["state"].(string)) {
				if current, ok := status["request_model"].(string); ok && current != "" {
					modelName = current
				}
			}
			activity, e := w.manager.Activity(id, agentID, cursors.Activity[role], 0, 120)
			if e != nil {
				row["activity_error"] = e.Error()
			} else {
				row["activity"] = activity
			}
		}
		roles = append(roles, row)
	}
	events, cursor, reset := w.feed.read(after)
	subconscious := w.subconsciousView()
	var link map[string]any
	if w.host != nil && w.coreLinkRegistered.Load() && w.split == nil {
		service, e := w.host.conversationManager()
		if e == nil {
			link, e = service.conversationLinkView(AgentRecord{ID: linkScope, Spec: AgentSpec{Kind: "workspace_link"}})
		}
		if e != nil {
			link = map[string]any{"scope": linkScope, "error": redact(e.Error())}
		}
	}
	if plan != nil && len(redactionKeys) > 0 {
		_ = json.Unmarshal([]byte(redact(string(rawJSON(plan)))), &plan)
	}
	snapshot := map[string]any{"started_at": launchAt.UnixMilli(), "system_errors": systemErrors, "eyra_situation": eyraSituation, "identity": identity, "link": link, "ask_requests": asks, "subconscious": subconscious, "collaboration": w.collaborationSnapshot(), "tasks": w.taskList(), "root_id": id, "history_segment": segment, "history_after": historyAfter, "plan": plan, "plan_scope": planScope, "model_id": model, "model_name": redact(modelName), "greeting": greeting, "startup": startup, "greeting_usage": greetingUsage, "conversation_usage": mergeWorkspaceUsage(foreground, background), "documents": documents, "version": 1, "core_epoch": epoch, "session_id": id, "workdir": workdir, "ready": ready, "roles": roles, "messages": messages, "messages_unchanged": cursors.Revision == revision, "message_total": total, "revision": revision, "theme": theme, "team_talk": talk, "events": events, "cursor": cursor, "reset": reset, "live": live}
	if reportsIncomplete {
		snapshot["documents"] = []WorkspaceDocument{}
		snapshot["documents_error"] = errCorruptReportMetadata.Error()
	}
	return snapshot, nil
}

// 高频界面查询只复制显示字段；历史正文、提示词与幂等记录仍由完整 Status 按需读取。
func (m *AgentManager) workspaceRoleStatus(owner, id string) (map[string]any, error) {
	return m.workspaceRoleStatusSince(owner, id, time.Time{})
}

func (m *AgentManager) workspaceRoleStatusSince(owner, id string, since time.Time) (map[string]any, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if !m.ownsLocked(owner, id) {
		return nil, fmt.Errorf("agent not owned by caller")
	}
	job := m.jobs[id]
	status := workspaceJobStatusSince(job, since)
	if since.IsZero() {
		status["record_usage"] = status["usage"]
	} else {
		status["record_usage"] = workspaceUsage(job.record.Usage)
	}
	return status, nil
}

// Display reads the same dispatch fact used by Run for. Intent timestamps are
// written before dispatch, and reading status must not checkpoint the timer.
func workspaceJobStatus(j *agentJob) map[string]any {
	return workspaceJobStatusSince(j, time.Time{})
}

func workspaceJobStatusSince(j *agentJob, since time.Time) map[string]any {
	row := workspaceRecordStatusSince(j.record, j.requestModel, since)
	started := j.runStarted.Load() > 0
	if r := j.record.RunTime; r != nil {
		for _, interval := range r.Intervals {
			started = started || interval.StartedAt > 0
		}
	}
	row["execution_started"] = started
	return row
}

func workspaceRecordStatus(record AgentRecord, requestModel string) map[string]any {
	return workspaceRecordStatusSince(record, requestModel, time.Time{})
}

func workspaceRecordStatusSince(record AgentRecord, requestModel string, since time.Time) map[string]any {
	r := &record
	var context *AgentContext
	if r.Context != nil {
		value := *r.Context
		context = &value
	}
	var humans []HumanRequest
	if r.HumanRequests != nil {
		humans = make([]HumanRequest, 0, len(r.HumanRequests))
		for _, human := range r.HumanRequests {
			humans = append(humans, cloneHuman(human))
		}
	}
	row := map[string]any{"id": r.ID, "state": r.State, "generation": r.Generation, "model_id": r.Spec.ModelID,
		"error": r.Error, "acceptance": r.Acceptance, "requests": r.Requests, "accounted_tokens": r.AccountedTokens,
		"usage": workspaceUsageSince(r.Usage, since), "context": context, "human_requests": humans}
	row["request_model"] = requestModel
	// The workspace may have copied live output just before the agent
	// finished. Bridge that frame with the same validated fact the archived
	// message will own. Never synthesize it from a menu or request model.
	if r.State == "completed" && r.Generation > 0 {
		if name := r.switchLabel(r.Generation); name != "" {
			row["model_change"] = name
		}
	}
	row["chat_retry_attempt"] = r.ChatRetryAttempt
	if r.Failure != nil {
		value := *r.Failure
		row["failure"] = &value
	}
	if r.Compression != nil {
		value := *r.Compression
		row["compression"] = &value
	}
	return row
}

func filterUsageSince(rows []AgentUsage, since time.Time) []AgentUsage {
	if since.IsZero() || len(rows) == 0 {
		return rows
	}
	filtered := make([]AgentUsage, 0, len(rows))
	for _, row := range rows {
		if row.At == "" {
			continue
		}
		if t, err := time.Parse(time.RFC3339Nano, row.At); err == nil && !t.Before(since) {
			filtered = append(filtered, row)
		}
	}
	return filtered
}

func workspaceUsageSince(rows []AgentUsage, since time.Time) map[string]any {
	return workspaceUsage(filterUsageSince(rows, since))
}

// 用量来自供应商收据；预算估算不冒充计费，部分缺失不能显示成完整命中率。
func workspaceUsage(rows []AgentUsage) map[string]any {
	input, output, cached, reported := 0, 0, 0, 0
	estimated := 0
	cacheInput, cacheReported := 0, 0
	var safety, safetyReported, webSearch, webFetch, imageSearch, webReported, searchRequests, fetchRequests int
	cacheKnown := true
	chatSamples, imageSamples, imageReported, imageInput, imageOutput := 0, 0, 0, 0, 0
	reasoning, reasoningReported := 0, 0
	samples, directSearch, directFetch := 0, 0, 0
	for _, row := range rows {
		if row.ServiceRequests > 0 {
			if row.Kind == "deepseek_search" {
				directSearch += row.ServiceRequests
			}
			if row.Kind == "deepseek_fetch" {
				directFetch += row.ServiceRequests
			}
			continue
		}
		samples++
		status := normalizeTurnUsageStatus(row)
		isReported := status == "reported"
		isEstimated := status == "estimated"
		if isReported || isEstimated {
			input += row.Input
			output += row.Output
		}
		if isReported {
			reported++
		} else if isEstimated {
			estimated++
		}
		if row.Kind == "image_gen" {
			imageSamples++
			if isReported {
				imageReported++
				imageInput += row.Input
				imageOutput += row.Output
			}
			continue
		}
		chatSamples++
		if isReported && row.Safety != nil && *row.Safety >= 0 {
			safety += *row.Safety
			safetyReported++
		}
		if tools := row.ServerTools; isReported && tools != nil {
			webSearch += tools.Search
			webFetch += tools.Fetch
			imageSearch += tools.ImageSearch
			webReported++
			searchRequests += tools.WebSearchRequests
			fetchRequests += tools.WebFetchRequests
		}
		if row.Cached == nil || !isReported || *row.Cached < 0 || *row.Cached > row.Input {
			cacheKnown = false
		} else {
			cached += *row.Cached
			cacheInput += row.Input
			cacheReported++
		}
		if isReported && row.Reasoning != nil && *row.Reasoning >= 0 {
			reasoning += *row.Reasoning
			reasoningReported++
		}
	}
	return map[string]any{
		"direct_search_requests": directSearch, "direct_fetch_requests": directFetch, "safety_tokens": safety, "safety_reported": safetyReported,
		"tool_search": webSearch, "tool_fetch": webFetch, "tool_image_search": imageSearch, "server_tool_reported": webReported,
		"web_search_requests": searchRequests, "web_fetch_requests": fetchRequests,
		"image_samples": imageSamples, "image_reported": imageReported, "image_unknown": imageSamples - imageReported, "image_input_tokens": imageInput, "image_output_tokens": imageOutput, "estimated": estimated, "unknown": samples - reported - estimated, "input_tokens": input, "output_tokens": output, "total_tokens": input + output, "cached_tokens": cached, "cached_known": chatSamples > 0 && cacheKnown, "cache_input_tokens": cacheInput, "cache_reported": cacheReported, "reasoning_tokens": reasoning, "reasoning_reported": reasoningReported, "reasoning_known": chatSamples > 0 && reasoningReported == chatSamples, "reported": reported, "samples": samples, "complete": samples > 0 && reported == samples}
}

func (w *Workspace) messagePage(raw json.RawMessage) any {
	var p struct {
		Before int `json:"before"`
	}
	_ = json.Unmarshal(raw, &p)
	w.mu.Lock()
	defer w.mu.Unlock()
	end := p.Before
	if end <= 0 || end > len(w.state.Messages) {
		end = len(w.state.Messages)
	}
	start := max(0, end-200)
	return map[string]any{"messages": append([]workspaceMessage(nil), w.state.Messages[start:end]...), "before": start, "has_more": start > 0}
}
