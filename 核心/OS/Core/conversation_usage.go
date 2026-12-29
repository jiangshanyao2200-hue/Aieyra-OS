// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: conversationUsageScope; conversationUsage
// Impact: python -B scripts/code-atlas.py show Core/conversation_usage.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"sort"
	"time"
)

// One accounting scope is a user conversation, not a contact or execution
// instance. Nested collaborators retain the original scope through Core Link.
func conversationUsageScope(r AgentRecord) string {
	if r.Spec.GroupID != "" {
		return r.Spec.GroupID
	}
	if r.Link != nil {
		return r.Link.Scope
	}
	return r.ID
}

// AI-NODE: core.usage | 会话用量归属 | session_usage | topbar.usage.source
func (m *AgentManager) conversationUsage(id string, all bool) map[string]any {
	return m.conversationUsageSince(id, all, time.Time{})
}

func (m *AgentManager) conversationUsageSince(id string, all bool, since time.Time) map[string]any {
	records := m.List(m.owner)
	scopes := map[string][]AgentRecord{}
	for _, r := range records {
		if r.Spec.Kind == "conversation" {
			scope := conversationUsageScope(r)
			if all || scope == id {
				scopes[scope] = append(scopes[scope], r)
			}
		}
	}
	sessions := []map[string]any{}
	for scope, rows := range scopes {
		sort.Slice(rows, func(i, j int) bool { return rows[i].ID < rows[j].ID })
		roles := []map[string]any{}
		usage := []AgentUsage{}
		recent := []map[string]any{}
		outcomes := map[string]int{
			"succeeded":    0,
			"retried":      0,
			"stream_error": 0,
			"cancelled":    0,
			"failed":       0,
			"unknown":      0,
		}
		usageStatusCounts := map[string]int{
			"reported":  0,
			"estimated": 0,
			"unknown":   0,
		}
		title, kind, model := "Eyra", "home", ""
		var lead *AgentRecord
		for _, r := range rows {
			name, role := r.Spec.Title, "conversation"
			if c, e := m.readContact(conversationPromptID(r)); e == nil {
				if c.Builtin != "" {
					name = m.builtinProfile(c).Name
					role = builtinConversationRole(c.Builtin)
				} else if c.Name != "" {
					name = c.Name
				}
			}
			if r.ID == scope {
				copy := r
				lead = &copy
				title, kind = name, "conversation"
			}
			if r.Spec.GroupID != "" {
				kind = "group"
			}
			scopedUsage := filterUsageSince(r.Usage, since)
			roles = append(roles, map[string]any{"id": r.ID, "name": name, "role": role, "state": r.State, "generation": r.Generation, "usage": workspaceUsage(scopedUsage), "context": r.Context})
			usage = append(usage, scopedUsage...)
			for _, u := range scopedUsage {
				outcome := normalizeTurnOutcome(u)
				usageStatus := normalizeTurnUsageStatus(u)
				errCat, httpStatus := normalizeTurnErrorAndHTTP(u)
				if u.ServiceRequests == 0 {
					outcomes[outcome]++
					usageStatusCounts[usageStatus]++
				}
				isReported := usageStatus == "reported"
				isEstimated := usageStatus == "estimated"
				var inputTokens, outputTokens, cachedTokens, reasoningTokens any
				if isReported || isEstimated {
					inputTokens = u.Input
					outputTokens = u.Output
				}
				if isReported && u.Cached != nil && *u.Cached >= 0 && *u.Cached <= u.Input {
					cachedTokens = *u.Cached
				}
				if isReported && u.Reasoning != nil && *u.Reasoning >= 0 {
					reasoningTokens = *u.Reasoning
				}
				durationMS := u.DurationMS
				if durationMS < 0 {
					durationMS = 0
				}
				recent = append(recent, map[string]any{
					"at":             u.At,
					"role":           name,
					"model":          u.Model,
					"kind":           u.Kind,
					"outcome":        outcome,
					"error_category": errCat,
					"http_status":    httpStatus,
					"attempt":        u.Attempt,
					"partial_output": u.PartialOutput,
					"usage_status":   usageStatus,
					"input":          inputTokens,
					"output":         outputTokens,
					"cached":         cachedTokens,
					"reasoning":      reasoningTokens,
					"reported":       isReported,
					"estimated":      isEstimated,
					"duration_ms":    durationMS,
					"timing":         cloneTurnTiming(u.Timing),
					"session":        scope,
					"task":           r.ID,
				})
			}
		}
		if kind == "group" {
			if g, e := m.readGroup(scope); e == nil {
				title = g.Name
				for _, r := range rows {
					if host := g.member(g.coordinatorKey()); host != nil && r.ID == host.Session {
						copy := r
						lead = &copy
					}
				}
			}
		}
		var context *AgentContext
		revision := 0
		target := ""
		override := false
		if lead != nil {
			context, revision, target = lead.Context, lead.ConversationRevision, lead.ID
			override = lead.ConversationModel != ""
			if spec, e := m.resolveConversationSpec(*lead); e == nil {
				model = spec.ModelID
			}
		}
		modelName := ""
		if model != "" {
			if s, e := m.settings(model); e == nil {
				modelName = s.Model
			}
		}
		sort.SliceStable(recent, func(i, j int) bool {
			ai, aj := recent[i]["at"].(string), recent[j]["at"].(string)
			ti, ei := time.Parse(time.RFC3339Nano, ai)
			tj, ej := time.Parse(time.RFC3339Nano, aj)
			if ei == nil && ej == nil && !ti.Equal(tj) {
				return ti.Before(tj)
			}
			if (ei == nil) != (ej == nil) {
				return ej == nil
			}
			return ai < aj
		})
		if len(recent) > 200 {
			recent = recent[len(recent)-200:]
		}
		sessions = append(sessions, map[string]any{
			"id":                  scope,
			"session_id":          scope,
			"title":               title,
			"kind":                kind,
			"roles":               roles,
			"usage":               workspaceUsage(usage),
			"outcomes":            outcomes,
			"usage_status_counts": usageStatusCounts,
			"context":             context,
			"model_id":            model,
			"model_name":          modelName,
			"model_override":      override,
			"model_target":        target,
			"revision":            revision,
			"recent":              recent,
		})
	}
	sort.Slice(sessions, func(i, j int) bool { return sessions[i]["id"].(string) < sessions[j]["id"].(string) })
	return map[string]any{"ok": true, "sessions": sessions}
}
