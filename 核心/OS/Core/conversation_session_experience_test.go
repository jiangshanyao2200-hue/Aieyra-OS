// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: sessionExperienceCall; sessionExperienceModels; TestSessionModelIsLocalDurableAndUsedByActualRequest; TestConversationGreetingOnceAndRapidCreationUsesLocal; TestConversationUsageAggregatesScopeWithoutSiblingOrPrivateText; TestConversationGreetingStopsOnUserBoundary; TestConversationEmptyContactSurvivesRestart
// Impact: python -B scripts/code-atlas.py show Core/conversation_session_experience_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func sessionExperienceCall(t *testing.T, h *WorkspaceHost, p map[string]any) map[string]any {
	t.Helper()
	v, e := h.conversationCall(context.Background(), rawJSON(p))
	if e != nil {
		t.Fatal(p["action"], e)
	}
	var out map[string]any
	if e = json.Unmarshal(rawJSON(v), &out); e != nil {
		t.Fatal(e)
	}
	return out
}

func sessionExperienceModels(t *testing.T, m *AgentManager) {
	t.Helper()
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.MatrixProfile = "local-model"
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
}

func TestSessionModelIsLocalDurableAndUsedByActualRequest(t *testing.T) {
	var called atomic.Int32
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		json.NewDecoder(r.Body).Decode(&body)
		if body["model"] != "session-model" {
			t.Errorf("wrong model: %v", body["model"])
		}
		called.Add(1)
		fixtureAnswer(w, "session-model", "done", nil)
	})
	sessionExperienceModels(t, m)
	s, e := Load(m.config)
	if e != nil {
		t.Fatal(e)
	}
	p := s.APIProfiles[0]
	p.ID = "session-choice"
	p.Model = "session-model"
	s.APIProfiles = append(s.APIProfiles, p)
	if e = s.Save(); e != nil {
		t.Fatal(e)
	}
	h := NewWorkspaceHost(m.config, "", "")
	defer func() { h.Close() }()
	create := func(request string) map[string]any {
		return sessionExperienceCall(t, h, map[string]any{"action": "session_create", "contact_id": builtinContactID("eyra"), "request_id": request})
	}
	first, second := create("first"), create("second")
	id := first["id"].(string)
	sessionExperienceCall(t, h, map[string]any{"action": "session_model", "id": id, "revision": first["revision"], "model_id": p.ID})
	if _, e = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "session_model", "id": id, "revision": first["revision"], "model_id": "local-model"})); e == nil {
		t.Fatal("stale model choice accepted")
	}
	settings := sessionExperienceCall(t, h, map[string]any{"action": "settings", "id": second["id"]})
	if settings["agent"].(map[string]any)["model_id"] == p.ID {
		t.Fatal("sibling changed")
	}
	contact := sessionExperienceCall(t, h, map[string]any{"action": "contact", "id": builtinContactID("eyra")})
	if contact["model_id"] == p.ID {
		t.Fatal("role default changed")
	}
	h.Close()
	h = NewWorkspaceHost(m.config, "", "")
	sessionExperienceCall(t, h, map[string]any{"action": "send", "id": id, "request_id": "work", "message": "verify session model"})
	cm, _ := h.conversationManager()
	row, e := cm.Wait(context.Background(), cm.owner, id, 10000)
	if e != nil || row.State != "completed" || called.Load() != 1 {
		t.Fatal(row.State, called.Load(), e)
	}
	sessionExperienceCall(t, h, map[string]any{"action": "session_delete", "id": id})
	sessionExperienceCall(t, h, map[string]any{"action": "session_delete", "id": second["id"]})
	contact = sessionExperienceCall(t, h, map[string]any{"action": "contact", "id": builtinContactID("eyra")})
	if len(contact["sessions"].([]any)) != 0 {
		t.Fatal("deleted builtin session recreated")
	}
}

func TestConversationGreetingOnceAndRapidCreationUsesLocal(t *testing.T) {
	var calls atomic.Int32
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		json.NewDecoder(r.Body).Decode(&body)
		if tools, ok := body["tools"].([]any); ok && len(tools) > 0 {
			t.Error("greeting has tools")
		}
		calls.Add(1)
		fixtureAnswer(w, "hello", "你好，准备好了。", nil)
	})
	sessionExperienceModels(t, m)
	h := NewWorkspaceHost(m.config, "", "")
	defer func() { h.Close() }()
	create := func(request string) string {
		return sessionExperienceCall(t, h, map[string]any{"action": "session_create", "contact_id": builtinContactID("eyra"), "request_id": request})["id"].(string)
	}
	first := create("g1")
	g := sessionExperienceCall(t, h, map[string]any{"action": "greet", "id": first})
	if g["state"] != "online" {
		t.Fatal(g)
	}
	sessionExperienceCall(t, h, map[string]any{"action": "greet", "id": first})
	second := create("g2")
	g = sessionExperienceCall(t, h, map[string]any{"action": "greet", "id": second})
	if g["state"] != "local" || !strings.Contains(g["text"].(string), "Eyra") {
		t.Fatal(g)
	}
	cm, _ := h.conversationManager()
	row, _ := cm.Status(cm.owner, first)
	if row.Generation != 0 || len(row.Usage) != 1 || calls.Load() != 1 {
		t.Fatal(row.Generation, len(row.Usage), calls.Load())
	}
	h.Close()
	h = NewWorkspaceHost(m.config, "", "")
	sessionExperienceCall(t, h, map[string]any{"action": "greet", "id": first})
	if calls.Load() != 1 {
		t.Fatal("greeting replayed after reopening")
	}
}

func TestConversationUsageAggregatesScopeWithoutSiblingOrPrivateText(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("usage query executes model") })
	sessionExperienceModels(t, m)
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	ids := []string{}
	for _, request := range []string{"root", "member", "nested", "sibling"} {
		ids = append(ids, sessionExperienceCall(t, h, map[string]any{"action": "session_create", "contact_id": builtinContactID("eyra"), "request_id": request})["id"].(string))
	}
	cm, _ := h.conversationManager()
	cm.mu.Lock()
	for i, id := range ids {
		j := cm.jobs[id]
		j.record.Usage = []AgentUsage{{Input: 10 * (i + 1), Output: i + 1, Reported: true}}
		j.record.Spec.Prompt = "private sentinel"
		if i == 1 || i == 2 {
			j.record.Link = &conversationLinkBinding{Scope: ids[0], Parent: ids[i-1]}
		}
	}
	cm.mu.Unlock()
	value := cm.conversationUsage(ids[0], false)
	sessions := value["sessions"].([]map[string]any)
	if len(sessions) != 1 || len(sessions[0]["roles"].([]map[string]any)) != 3 || sessions[0]["usage"].(map[string]any)["input_tokens"] != 60 {
		t.Fatal(value)
	}
	if strings.Contains(string(rawJSON(value)), "private sentinel") {
		t.Fatal("usage exposed prompt")
	}
	if len(cm.conversationUsage("", true)["sessions"].([]map[string]any)) != 2 {
		t.Fatal("scope grouping lost")
	}
}

func TestConversationUsageSensingSemanticsAndPrivacy(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("usage query executes model") })
	sessionExperienceModels(t, m)
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	rootID := sessionExperienceCall(t, h, map[string]any{"action": "session_create", "contact_id": builtinContactID("eyra"), "request_id": "sensing-root"})["id"].(string)
	cm, _ := h.conversationManager()
	cached := 120
	estCached := 50
	fbMS := int64(135)
	feMS := int64(180)
	cm.mu.Lock()
	cm.jobs[rootID].record.Usage = []AgentUsage{
		{
			At: "2026-12-26T10:00:01Z", Kind: "model:retry:http_503", Attempt: 1, DurationMS: 200,
			Host: "private-conv-host", SourceID: "private-conv-src",
		},
		{
			At: "2026-12-26T10:00:02Z", Kind: "model", Outcome: "succeeded", Attempt: 2,
			UsageStatus: "reported", Reported: true, Input: 400, Output: 60, Cached: &cached, DurationMS: 900,
			Timing: &AgentRequestTiming{QueueMS: 2, PrepareMS: 3, FirstByteMS: &fbMS, FirstEventMS: &feMS},
		},
		{
			At: "2026-12-26T10:00:03Z", Kind: "model", Outcome: "stream_error", ErrorCategory: "unexpected_eof",
			Attempt: 1, PartialOutput: true, UsageStatus: "estimated", Estimated: true,
			Input: 300, Output: 25, Cached: &estCached, DurationMS: 650,
		},
		{
			At: "2026-12-26T10:00:04Z", Kind: "model", Outcome: "failed", ErrorCategory: "https://user:pass@evil.test/v1?key=sk-conv999",
			HTTPStatus: 401, Attempt: 1, UsageStatus: "unknown", Input: 0, Output: 0, DurationMS: 110,
		},
		{
			At: "2026-12-26T10:00:05Z", Kind: "deepseek_search", ServiceRequests: 1,
		},
	}
	cm.mu.Unlock()

	value := cm.conversationUsage(rootID, false)
	sessions := value["sessions"].([]map[string]any)
	if len(sessions) != 1 {
		t.Fatalf("expected 1 session, got %d", len(sessions))
	}
	sess := sessions[0]
	outcomes, ok := sess["outcomes"].(map[string]int)
	if !ok {
		t.Fatalf("missing session-level outcomes summary: %#v", sess["outcomes"])
	}
	if outcomes["retried"] != 1 || outcomes["succeeded"] != 1 || outcomes["stream_error"] != 1 || outcomes["failed"] != 1 || outcomes["unknown"] != 0 {
		t.Fatalf("unexpected session outcomes: %#v", outcomes)
	}
	usageCounts, ok := sess["usage_status_counts"].(map[string]int)
	if !ok {
		t.Fatalf("missing session-level usage_status_counts: %#v", sess["usage_status_counts"])
	}
	if usageCounts["reported"] != 1 || usageCounts["estimated"] != 1 || usageCounts["unknown"] != 2 {
		t.Fatalf("unexpected session usage_status_counts: %#v", usageCounts)
	}

	recent := sess["recent"].([]map[string]any)
	if len(recent) != 5 {
		t.Fatalf("expected 5 recent entries, got %d", len(recent))
	}
	// Row 0: legacy retry -> retried + http_503 + 503 + unknown null tokens
	if recent[0]["outcome"] != "retried" || recent[0]["error_category"] != "http_503" || recent[0]["http_status"] != 503 || recent[0]["usage_status"] != "unknown" {
		t.Fatalf("recent[0] retry derivation mismatch: %#v", recent[0])
	}
	if recent[0]["input"] != nil || recent[0]["output"] != nil {
		t.Fatalf("recent[0] unknown usage must emit nil input/output, got %v/%v", recent[0]["input"], recent[0]["output"])
	}
	// Row 1: reported success with TTFT timing and cached
	if recent[1]["outcome"] != "succeeded" || recent[1]["usage_status"] != "reported" || recent[1]["input"] != 400 || recent[1]["cached"] != 120 {
		t.Fatalf("recent[1] reported mismatch: %#v", recent[1])
	}
	timing, ok := recent[1]["timing"].(*AgentRequestTiming)
	if !ok || timing == nil || timing.FirstByteMS == nil || *timing.FirstByteMS != 135 {
		t.Fatalf("recent[1] timing missing: %#v", recent[1]["timing"])
	}
	// Row 2: stream_error + estimated -> cached must be nil!
	if recent[2]["outcome"] != "stream_error" || recent[2]["partial_output"] != true || recent[2]["usage_status"] != "estimated" || recent[2]["cached"] != nil {
		t.Fatalf("recent[2] stream_error mismatch: %#v", recent[2])
	}
	// Row 3: HTTP 401 failure with hostile error_category -> scrubbed, nil tokens
	if recent[3]["outcome"] != "failed" || recent[3]["http_status"] != 401 || recent[3]["error_category"] != "" || recent[3]["usage_status"] != "unknown" || recent[3]["input"] != nil || recent[3]["output"] != nil {
		t.Fatalf("recent[3] failed/sanitized mismatch: %#v", recent[3])
	}

	serialized := string(rawJSON(value))
	for _, secret := range []string{"private-conv-host", "private-conv-src", "evil.test", "sk-conv999", "user:pass"} {
		if strings.Contains(serialized, secret) {
			t.Fatalf("conversationUsage leaked private string %q", secret)
		}
	}
}

func TestConversationGreetingStopsOnUserBoundary(t *testing.T) {
	for _, boundary := range []string{"send", "cancel", "delete", "close"} {
		t.Run(boundary, func(t *testing.T) {
			started := make(chan struct{})
			var calls atomic.Int32
			m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
				_, _ = io.Copy(io.Discard, r.Body)
				if calls.Add(1) == 1 {
					close(started)
					select {
					case <-r.Context().Done():
					case <-time.After(5 * time.Second):
						t.Error("greeting was not cancelled")
					}
					fixtureAnswer(w, "late", "迟到的招呼", nil)
					return
				}
				fixtureAnswer(w, "work", "用户任务完成", nil)
			})
			sessionExperienceModels(t, m)
			h := NewWorkspaceHost(m.config, "", "")
			defer h.Close()
			id := sessionExperienceCall(t, h, map[string]any{"action": "session_create", "contact_id": builtinContactID("eyra"), "request_id": "greeting-boundary"})["id"].(string)
			cm, _ := h.conversationManager()
			finished := make(chan error, 1)
			go func() { _, err := cm.greetConversation(context.Background(), id); finished <- err }()
			select {
			case <-started:
			case <-time.After(5 * time.Second):
				t.Fatal("greeting not started")
			}
			switch boundary {
			case "send":
				sessionExperienceCall(t, h, map[string]any{"action": "send", "id": id, "message": "do work", "request_id": "work"})
			case "cancel":
				if err := cm.Cancel(cm.owner, id); err != nil {
					t.Fatal(err)
				}
			case "delete":
				sessionExperienceCall(t, h, map[string]any{"action": "session_delete", "id": id})
			case "close":
				h.Close()
			}
			select {
			case err := <-finished:
				if err != nil {
					t.Fatal(err)
				}
			case <-time.After(5 * time.Second):
				t.Fatal("greeting did not finish")
			}
			if boundary == "delete" {
				if _, err := os.Stat(filepath.Join(cm.dir, id+".json")); !os.IsNotExist(err) {
					t.Fatal("late greeting recreated deleted session", err)
				}
				return
			}
			r, err := cm.Status(cm.owner, id)
			if err != nil || r.Greeting == nil || r.Greeting.State != "local" {
				t.Fatal(r.Greeting, err)
			}
			if boundary == "send" {
				r, err = cm.Wait(context.Background(), cm.owner, id, 5000)
				if err != nil || r.State != "completed" || r.Result != "用户任务完成" {
					t.Fatal(r.State, r.Result, err)
				}
			}
		})
	}
}

func TestConversationEmptyContactSurvivesRestart(t *testing.T) {
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("contact operation executes model") })
	h := NewWorkspaceHost(m.config, "", "")
	defer func() { h.Close() }()
	c := sessionExperienceCall(t, h, map[string]any{"action": "contact_create", "name": "保留联系人", "request_id": "empty-contact", "model_id": "local-model", "workdir": dir, "prompt_text": "保留提示词", "tools": []string{"update_plan"}})
	id := c["id"].(string)
	sessionExperienceCall(t, h, map[string]any{"action": "session_delete", "id": id})
	h.Close()
	h = NewWorkspaceHost(m.config, "", "")
	c = sessionExperienceCall(t, h, map[string]any{"action": "contact", "id": id})
	if len(c["sessions"].([]any)) != 0 || c["prompt"] != "保留提示词" || c["model_id"] != "local-model" {
		t.Fatal(c)
	}
	fresh := sessionExperienceCall(t, h, map[string]any{"action": "session_create", "contact_id": id, "request_id": "recreated"})
	if fresh["id"] == id || fresh["model_id"] != "local-model" {
		t.Fatal(fresh)
	}
}

func TestConversationUsageRejectsNegativeTokensAndSortsMixedTimezones(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("usage query executes model") })
	sessionExperienceModels(t, m)
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()

	id := sessionExperienceCall(t, h, map[string]any{"action": "session_create", "contact_id": builtinContactID("eyra"), "request_id": "usage-guard"})["id"].(string)
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	neg := -10
	pos := 30
	cm.mu.Lock()
	job := cm.jobs[id]
	job.record.Usage = []AgentUsage{
		// Earlier instant (17:00Z) written as +08:00 next calendar day, with negative Output & DurationMS -> must stay unknown and sort first.
		{At: "2026-12-27T01:00:00+08:00", Kind: "model", Outcome: "succeeded", Reported: true, Input: 200, Output: -50, Cached: &pos, Reasoning: &neg, Safety: &neg, DurationMS: -25},
		// Valid reported row at 20:00Z
		{At: "2026-12-26T20:00:00Z", Kind: "model", Outcome: "succeeded", Reported: true, Input: 100, Output: 20, Cached: &pos, Reasoning: &pos, Safety: &pos, DurationMS: 120},
	}
	cm.mu.Unlock()

	value := cm.conversationUsage(id, false)
	sessions := value["sessions"].([]map[string]any)
	if len(sessions) != 1 {
		t.Fatalf("expected 1 session, got %d", len(sessions))
	}
	sess := sessions[0]
	summary := sess["usage"].(map[string]any)
	if summary["reported"] != 1 || summary["unknown"] != 1 || summary["input_tokens"] != 100 || summary["output_tokens"] != 20 || summary["safety_tokens"] != 30 || summary["reasoning_tokens"] != 30 {
		t.Fatalf("negative token row corrupted workspaceUsage summary: %#v", summary)
	}
	if summary["complete"] != false {
		t.Fatalf("negative token row must not allow complete=true: %#v", summary)
	}
	recent := sess["recent"].([]map[string]any)
	if len(recent) != 2 {
		t.Fatalf("expected 2 recent rows, got %d", len(recent))
	}
	if recent[0]["at"] != "2026-12-27T01:00:00+08:00" || recent[1]["at"] != "2026-12-26T20:00:00Z" {
		t.Fatalf("mixed-timezone recent order wrong: got %v then %v", recent[0]["at"], recent[1]["at"])
	}
	if recent[0]["usage_status"] != "unknown" || recent[0]["reported"] != false || recent[0]["input"] != nil || recent[0]["output"] != nil || recent[0]["cached"] != nil || recent[0]["duration_ms"] != int64(0) {
		t.Fatalf("negative row emitted invalid recent entry: %#v", recent[0])
	}
}
