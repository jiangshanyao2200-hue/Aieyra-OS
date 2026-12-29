// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: testAvatarURL; TestBuiltinContactCannotDeleteOrConfigureModelThroughSession; TestConversationContactsSessionsSharedPromptAndArchive; TestConversationContactWorkTools; ordinaryContactViews; builtinContactViews; TestIdleContactOrderRemainsStableAcrossPolling; TestConversationListTiesUsePersistentIdentity
// Impact: python -B scripts/code-atlas.py show Core/conversation_contacts_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/png"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func testAvatarURL(t *testing.T) string {
	var b bytes.Buffer
	if err := png.Encode(&b, image.NewRGBA(image.Rect(0, 0, 8, 8))); err != nil {
		t.Fatal(err)
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(b.Bytes())
}

// Exercise both contact and direct-session APIs: hiding the model selector in
// the renderer alone must not let an old client edit a builtin's model.
func TestBuiltinContactCannotDeleteOrConfigureModelThroughSession(t *testing.T) {
	for _, builtin := range []string{"eyra", "cota", "vaya"} {
		t.Run(builtin, func(t *testing.T) {
			m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("editing a contact started a model") })
			h := NewWorkspaceHost(m.config, "", "")
			t.Cleanup(h.Close)
			ctx := context.Background()
			created, err := h.conversationCall(ctx, rawJSON(map[string]any{"action": "contact_create", "request_id": "builtin-fixture", "model_id": "local-model", "name": "自定义显示名", "prompt_text": "private role text"}))
			if err != nil {
				t.Fatal(err)
			}
			id := created.(map[string]any)["id"].(string)
			cm, _ := h.conversationManager()
			c, err := cm.readContact(id)
			if err != nil {
				t.Fatal(err)
			}
			c.Builtin = builtin
			if err = cm.writeContact(c); err != nil {
				t.Fatal(err)
			}
			before, err := cm.Status(cm.owner, id)
			if err != nil {
				t.Fatal(err)
			}
			for _, request := range []map[string]any{
				{"action": "contact_delete", "id": id},
				{"action": "contact_update", "id": id, "model_id": "local-model", "name": "不可部分保存"},
				{"action": "contact_update", "id": id, "model_parameters": map[string]any{"reasoning_effort": "high"}},
				{"action": "configure", "id": id, "revision": before.ConversationRevision, "model_id": "local-model"},
			} {
				if _, err = h.conversationCall(ctx, rawJSON(request)); err == nil {
					t.Fatalf("accepted builtin mutation: %s", request["action"])
				}
			}
			after, err := cm.Status(cm.owner, id)
			if err != nil || before.ConversationRevision != after.ConversationRevision || before.Spec.ModelID != after.Spec.ModelID {
				t.Fatal("rejected edit changed the session", err)
			}
			c, err = cm.readContact(id)
			if err != nil || c.Deleted || c.Name != "自定义显示名" {
				t.Fatal("rejected edit changed the contact", err)
			}
			if _, err = h.conversationCall(ctx, rawJSON(map[string]any{"action": "contact_update", "id": id, "name": "可编辑名字", "prompt_text": "updated role text", "prompt_hash": conversationPromptHash("private role text")})); err == nil {
				t.Fatal("builtin accepted a second editable profile store")
			}
		})
	}
}

func TestContactReopenUsesMessageTimeAfterModelChange(t *testing.T) {
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		fixtureAnswer(w, "local", "done", nil)
	})
	h := NewWorkspaceHost(m.config, "", "")
	defer func() { h.Close() }()
	call := func(p map[string]any) map[string]any {
		t.Helper()
		return sessionExperienceCall(t, h, p)
	}
	person := call(map[string]any{"action": "contact_create", "request_id": "person", "name": "会话归属", "model_id": "local-model"})["id"].(string)
	second := call(map[string]any{"action": "session_create", "contact_id": person, "request_id": "second"})["id"].(string)
	if person == second {
		t.Fatal("fixture needs two distinct sessions")
	}
	send := func(id, request string) {
		t.Helper()
		ack := call(map[string]any{"action": "send", "id": id, "request_id": request, "message": request})
		if ack["id"] != id {
			t.Fatal("send acknowledged by another session")
		}
		cm, err := h.conversationManager()
		if err != nil {
			t.Fatal(err)
		}
		if result, err := cm.Wait(context.Background(), cm.owner, id, 5000); err != nil || result.State != "completed" {
			t.Fatal(result.State, err)
		}
	}
	check := func(phase, want string) {
		t.Helper()
		rows := call(map[string]any{"action": "contact", "id": person})["sessions"].([]any)
		if len(rows) != 2 {
			t.Fatalf("%s: expected two sessions, got %d", phase, len(rows))
		}
		top := rows[0].(map[string]any)
		got := call(map[string]any{"action": "session_create", "contact_id": person, "request_id": phase, "reuse_existing": true})
		if top["id"] != want || got["id"] != want || got["contact_id"] != person {
			t.Errorf("%s: latest message in %s, list head %s, reopened %s", phase, want, top["id"], got["id"])
		}
		last, _ := top["last"].(map[string]any)
		if top["activity"] != last["at"] {
			t.Errorf("%s: activity %v does not match preview time %v", phase, top["activity"], last["at"])
		}
	}
	send(person, "earlier")
	send(second, "later")
	check("initial", second)
	older := call(map[string]any{"action": "status", "id": person})
	call(map[string]any{"action": "session_model", "id": person, "revision": older["revision"], "model_id": "local-model"})
	check("settings", second)

	// Existing multi-session contacts must also reopen correctly in the current shell.
	h.Close()
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	h = NewWorkspaceHost(m.config, "", "")
	check("reloaded", second)
	for id, request := range map[string]string{person: "earlier", second: "later"} {
		messages := call(map[string]any{"action": "snapshot", "id": id})["messages"].([]any)
		if len(messages) != 2 || messages[0].(map[string]any)["id"] != request || messages[1].(map[string]any)["id"] != id+":1:reply" {
			t.Fatal("reopening changed the original turn or its reply")
		}
	}
	send(person, "new-turn")
	check("another-turn", person)
}

func TestSessionActivityFollowsInboxPreview(t *testing.T) {
	const created = "2026-01-01T00:00:00Z"
	const sent = "2026-01-02T00:00:00Z"
	const finished = "2026-01-03T00:00:00Z"
	const saved = "2026-01-04T00:00:00Z"
	for _, tt := range []struct {
		name   string
		record AgentRecord
		want   string
	}{
		{"legacy", AgentRecord{Updated: saved}, saved},
		{"empty", AgentRecord{Created: created, Updated: saved}, created},
		{"greeting", AgentRecord{Created: created, Greeting: &conversationGreeting{At: sent}, Updated: saved}, sent},
		{"running", AgentRecord{State: "running", SubmittedAt: sent, Updated: saved}, sent},
		{"no reply", AgentRecord{State: "cancelled", SubmittedAt: sent, CompletedAt: finished, Updated: saved}, sent},
		{"reply", AgentRecord{State: "completed", SubmittedAt: sent, CompletedAt: finished, Result: "done", Updated: saved}, finished},
	} {
		if got := sessionActivity(tt.record); got != tt.want {
			t.Errorf("%s: got %q, want %q", tt.name, got, tt.want)
		}
	}
}

func TestContactReopenSkipsPendingAndConvergesAcrossWindows(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("opening a contact called a model") })
	h := NewWorkspaceHost(m.config, "", "")
	t.Cleanup(h.Close)
	call := func(p map[string]any) map[string]any {
		t.Helper()
		out, err := h.conversationCall(context.Background(), rawJSON(p))
		if err != nil {
			t.Fatal(err)
		}
		return out.(map[string]any)
	}
	person := call(map[string]any{"action": "contact_create", "request_id": "fixture", "name": "同一联系人", "model_id": "local-model"})["id"].(string)
	open := func(request string, reuse bool) map[string]any {
		return map[string]any{"action": "session_create", "contact_id": person, "request_id": request, "reuse_existing": reuse}
	}
	second := call(open("second", false))["id"].(string)
	manager, _ := h.conversationManager()
	manager.mu.Lock()
	// Empty sessions use creation order, even across differently sized fractions.
	manager.jobs[person].record.Created = "2026-01-01T00:00:00.1Z"
	manager.jobs[second].record.Created = "2026-01-01T00:00:00.12Z"
	manager.jobs[person].record.Updated = "2099-01-01T00:00:00Z"
	manager.mu.Unlock()
	if got := call(open("recent", true))["id"]; got != second {
		t.Fatal("did not open most recent", got)
	}
	manager.mu.Lock()
	manager.jobs[second].record.DeletionPending = true
	manager.mu.Unlock()
	if got := call(open("fallback", true))["id"]; got != person {
		t.Fatal("selected pending deletion", got)
	}
	manager.mu.Lock()
	manager.jobs[person].record.DeletionPending = true
	manager.mu.Unlock()
	type attempt struct {
		id  string
		err error
	}
	start, results := make(chan struct{}), make(chan attempt, 2)
	for _, request := range []string{"left-window", "right-window"} {
		go func(request string) {
			<-start
			v, e := h.conversationCall(context.Background(), rawJSON(open(request, true)))
			r := attempt{err: e}
			if e == nil {
				r.id = v.(map[string]any)["id"].(string)
			}
			results <- r
		}(request)
	}
	close(start)
	a, b := <-results, <-results
	if a.err != nil || b.err != nil || a.id == "" || a.id == person || a.id == second || a.id != b.id {
		t.Fatal("concurrent open did not converge", a, b)
	}
}

// Contacts: one identity, several sessions sharing its prompt but not context;
// rename and model follow every session; delete archives and refuses new turns.
func TestConversationContactsSessionsSharedPromptAndArchive(t *testing.T) {
	var mu sync.Mutex
	bodies := []string{}
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		text, _ := json.Marshal(body)
		mu.Lock()
		bodies = append(bodies, string(text))
		mu.Unlock()
		fixtureAnswer(w, "chat", "reply", nil)
	})
	h := NewWorkspaceHost(m.config, "", " ")
	t.Cleanup(h.Close)
	call := func(ctx context.Context, p map[string]any) any {
		t.Helper()
		v, err := h.conversationCall(ctx, rawJSON(p))
		if err != nil {
			t.Fatal(p["action"], err)
		}
		return v
	}
	created := call(context.Background(), map[string]any{"action": "contact_create", "request_id": "c1", "model_id": "local-model", "name": "  小橘 ", "description": "爱聊天", "prompt_text": "persona-orange", "avatar": testAvatarURL(t)}).(map[string]any)
	id := created["id"].(string)
	if created["name"] != "小橘" || created["created_by"] != "user" || created["avatar_rev"] != 1 || len(created["sessions"].([]map[string]any)) != 1 {
		t.Fatal(created)
	}
	if again := call(context.Background(), map[string]any{"action": "contact_create", "request_id": "c1", "model_id": "local-model", "name": "  小橘 ", "description": "爱聊天", "prompt_text": "persona-orange", "avatar": testAvatarURL(t)}).(map[string]any); again["id"] != id {
		t.Fatal("retry created another contact", again)
	}
	if a := call(context.Background(), map[string]any{"action": "contact_avatar", "id": id}).(map[string]any); !strings.HasPrefix(a["avatar"].(string), "data:image/png;base64,") {
		t.Fatal(a)
	}
	second := call(context.Background(), map[string]any{"action": "session_create", "contact_id": id, "request_id": "s2"}).(map[string]any)
	sid := second["id"].(string)
	if sid == id || second["contact_id"] != id {
		t.Fatal(second)
	}
	if a := call(context.Background(), map[string]any{"action": "contact_avatar", "id": sid}).(map[string]any); a["avatar_rev"] != 1 {
		t.Fatal("session id did not resolve to its contact", a)
	}
	if st := call(context.Background(), map[string]any{"action": "settings", "id": sid}).(map[string]any); st["contact"].(map[string]any)["id"] != id {
		t.Fatal(st["contact"])
	}
	cm, _ := h.conversationManager()
	send := func(session, request string, generation int) {
		t.Helper()
		call(context.Background(), map[string]any{"action": "send", "id": session, "request_id": request, "message": request, "generation": generation})
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if r, err := cm.Wait(ctx, cm.owner, session, 5000); err != nil || r.State != "completed" {
			t.Fatal(r.State, err)
		}
	}
	send(sid, "hello-second", 0)
	if !strings.Contains(bodies[0], "persona-orange") {
		t.Fatal("second session lost the contact prompt")
	}
	detail := call(context.Background(), map[string]any{"action": "contact", "id": id}).(map[string]any)
	name, desc := "大橘", ""
	call(context.Background(), map[string]any{"action": "contact_update", "id": id, "name": name, "description": desc, "prompt_text": "persona-big", "prompt_hash": detail["prompt_hash"], "avatar": ""})
	send(id, "hello-first", 0)
	if !strings.Contains(bodies[1], "persona-big") || strings.Contains(bodies[1], "hello-second") {
		t.Fatal("prompt not shared or context leaked between sessions")
	}
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "contact_update", "id": id, "prompt_text": "x", "prompt_hash": "stale"})); err == nil {
		t.Fatal("stale prompt hash accepted")
	}
	contacts := call(context.Background(), map[string]any{"action": "contacts"}).([]map[string]any)
	contacts = ordinaryContactViews(contacts)
	if len(contacts) != 1 || contacts[0]["name"] != "大橘" || contacts[0]["description"] != "" || contacts[0]["avatar_rev"] != 0 || len(contacts[0]["sessions"].([]map[string]any)) != 2 {
		t.Fatal(contacts)
	}
	for _, row := range call(context.Background(), map[string]any{"action": "list"}).([]map[string]any) {
		if row["title"] != "大橘" || row["contact_id"] != id {
			t.Fatal("rename did not reach every session", row)
		}
	}
	if last := contacts[0]["sessions"].([]map[string]any)[0]["last"].(map[string]any); last["text"] != "reply" {
		t.Fatal(last)
	}
	// Eyra-created profiles stay available for existing OS conversations.
	eyra := call(context.WithValue(context.Background(), conversationCallerKey{}, "eyra"), map[string]any{"action": "create", "request_id": "e1", "model_id": "local-model", "title": "研究员"}).(AgentRecord)
	contacts = call(context.Background(), map[string]any{"action": "contacts"}).([]map[string]any)
	for _, c := range contacts {
		if c["id"] == eyra.ID {
			t.Fatal("Eyra-created helper listed in the current contacts")
		}
	}
	contacts = call(context.Background(), map[string]any{"action": "contacts", "include_archived": true}).([]map[string]any)
	found := false
	for _, c := range contacts {
		found = found || c["id"] == eyra.ID && c["created_by"] == "eyra" && c["name"] == "研究员" && c["archived_contact"] == true
	}
	if !found {
		t.Fatal("Eyra-created helper and its earlier conversation were not returned in the archive")
	}
	call(context.Background(), map[string]any{"action": "contact_delete", "id": id})
	for _, c := range call(context.Background(), map[string]any{"action": "contacts"}).([]map[string]any) {
		if c["id"] == id {
			t.Fatal("deleted contact still listed")
		}
	}
	for _, row := range call(context.Background(), map[string]any{"action": "list"}).([]map[string]any) {
		if row["contact_id"] == id {
			t.Fatal("deleted contact still on the rail")
		}
	}
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "send", "id": sid, "request_id": "late", "message": "late", "generation": 1})); err == nil {
		t.Fatal("deleted contact accepted a turn")
	}
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "snapshot", "id": sid})); err != nil {
		t.Fatal("archived history unreadable", err)
	}
	for _, bad := range []map[string]any{
		{"action": "contact_create", "request_id": "b1", "model_id": "local-model", "description": strings.Repeat("长", 1001)},
		{"action": "contact_create", "request_id": "b2", "model_id": "local-model", "name": "x", "avatar": "data:image/gif;base64,AAAA"},
		{"action": "contact_create", "request_id": "b3", "model_id": "local-model", "name": strings.Repeat("长", 121)},
		{"action": "session_create", "contact_id": id, "request_id": "b4"},
	} {
		if _, err := h.conversationCall(context.Background(), rawJSON(bad)); err == nil {
			t.Fatal("accepted", bad)
		}
	}
}

// Working contacts get exactly their assigned tools on top of search and vision;
// removing them returns the contact to the plain chat pair.
func TestConversationContactWorkTools(t *testing.T) {
	var mu sync.Mutex
	var last []string
	var system string
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		names := []string{}
		for _, v := range body["tools"].([]any) {
			names = append(names, v.(map[string]any)["name"].(string))
		}
		text, _ := json.Marshal(body)
		mu.Lock()
		last, system = names, string(text)
		mu.Unlock()
		fixtureAnswer(w, "chat", "ok", nil)
	})
	h := NewWorkspaceHost(m.config, "", " ")
	t.Cleanup(h.Close)
	cm, _ := h.conversationManager()
	run := func(id, request string, generation int) []string {
		t.Helper()
		if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "send", "id": id, "request_id": request, "message": request, "generation": generation})); err != nil {
			t.Fatal(err)
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if r, err := cm.Wait(ctx, cm.owner, id, 5000); err != nil || r.State != "completed" {
			t.Fatal(r.State, r.Error, err)
		}
		mu.Lock()
		defer mu.Unlock()
		return append([]string(nil), last...)
	}
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "contact_create", "request_id": "bad", "model_id": "local-model", "name": "越权", "tools": []string{"settings"}})); err == nil {
		t.Fatal("global settings tool accepted for a contact")
	}
	v, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "contact_create", "request_id": "w1", "model_id": "local-model", "name": "工匠", "tools": []string{"terminal", "apply_patch"}}))
	if err != nil {
		t.Fatal(err)
	}
	c := v.(map[string]any)
	id := c["id"].(string)
	if c["works"] != true || strings.Join(c["tools"].([]string), ",") != "agents,apply_patch,memory,terminal,view_image,web_search" {
		t.Fatal(c)
	}
	names := strings.Join(run(id, "work", 0), ",")
	if names != "apply_patch,core_link,memory,terminal,view_image,web_search" {
		t.Fatal("work tools", names)
	}
	if !strings.Contains(system, "当前实例配置了工作工具") {
		t.Fatal("working contact missing its runtime notes")
	}
	empty := []string{}
	if _, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "contact_update", "id": id, "tools": empty})); err != nil {
		t.Fatal(err)
	}
	if names = strings.Join(run(id, "chat", 1), ","); names != "core_link,memory,view_image,web_search" {
		t.Fatal("tools not removed", names)
	}
	if strings.Contains(system, "当前实例配置了工作工具") {
		t.Fatal("chat contact still sees the shell runtime")
	}
}

func ordinaryContactViews(rows []map[string]any) []map[string]any {
	out := []map[string]any{}
	for _, row := range rows {
		if row["builtin"] == "" && row["embedded"] != true && row["program"] == "" {
			out = append(out, row)
		}
	}
	return out
}

func builtinContactViews(rows []map[string]any) []map[string]any {
	out := []map[string]any{}
	for _, row := range rows {
		if row["builtin"] != "" {
			out = append(out, row)
		}
	}
	return out
}

// Empty activity is normal for bundled contacts before their first conversation.
// Repeated polls must not reshuffle these identities as Go iterates its maps.
func TestIdleContactOrderRemainsStableAcrossPolling(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("contact polling called a model") })
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	var originalIDs []string
	for poll := 0; poll < 32; poll++ {
		value, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "contacts"}))
		if err != nil {
			t.Fatal(err)
		}
		all := value.([]map[string]any)
		for i, row := range all {
			id := row["id"].(string)
			if poll == 0 {
				originalIDs = append(originalIDs, id)
			} else if i >= len(originalIDs) || originalIDs[i] != id {
				t.Fatalf("poll %d changed persistent identity order at %d", poll, i)
			}
		}
		if len(all) != len(originalIDs) {
			t.Fatal("contact catalogue changed during read-only polling")
		}
		rows := builtinContactViews(all)
		if len(rows) != 3 {
			t.Fatalf("unexpected contacts: %d", len(rows))
		}
		for i, want := range []string{"eyra", "cota", "vaya"} {
			if rows[i]["builtin"] != want {
				t.Fatalf("poll %d position %d: got %v, want %s", poll, i, rows[i]["builtin"], want)
			}
		}
	}
}

func TestConversationListTiesUsePersistentIdentity(t *testing.T) {
	a := map[string]any{"id": "a", "activity": "2026-11-11T02:00:00Z"}
	b := map[string]any{"id": "b", "activity": "2026-11-11T02:00:00Z"}
	if !conversationListLess(a, b) || conversationListLess(b, a) || conversationListLess(a, a) {
		t.Fatal("equal timestamps are not ordered by identity")
	}
	b["activity"] = "2026-11-11T02:00:01Z"
	if conversationListLess(a, b) || !conversationListLess(b, a) {
		t.Fatal("recent activity no longer sorts first")
	}
	a["activity"], b["activity"] = "2026-11-11T02:00:01.1Z", "2026-11-11T02:00:01.12Z"
	if conversationListLess(a, b) || !conversationListLess(b, a) {
		t.Fatal("fractional seconds were compared as text")
	}
	b["activity"] = "2026-11-11T10:00:01.100+08:00"
	if !conversationListLess(a, b) || conversationListLess(b, a) {
		t.Fatal("equal instants must use the persistent identity")
	}
}

func TestInboxPreviewPreservesLongEndingAndExistingSummary(t *testing.T) {
	body := strings.Repeat("前文。", 90) + "\r\n最后一个结果。  \n"
	preview := conversationPreview("agent", body, "now")
	if preview["tail"] != "最后一个结果。" || preview["text"] != clipRunes(body, 80) || preview["at"] != "now" {
		t.Fatal(preview)
	}
	if _, ok := conversationPreview("user", "短句。", "")["tail"]; ok {
		t.Fatal("a short preview was sent twice")
	}
	long := conversationPreview("agent", strings.Repeat("🟢", 400), "")["tail"].(string)
	if len([]rune(long)) != 241 || !strings.HasPrefix(long, "…") || !strings.HasSuffix(long, "🟢") {
		t.Fatal("invalid UTF-8 tail")
	}
}

func TestContactEffectsPersistAndValidate(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("editing effects called a model") })
	h := NewWorkspaceHost(m.config, "", "")
	t.Cleanup(h.Close)
	ctx := context.Background()

	created, err := h.conversationCall(ctx, rawJSON(map[string]any{
		"action":     "contact_create",
		"request_id": "effects-create",
		"name":       "动效样本",
		"model_id":   "local-model",
		"effects": map[string]any{
			"status_animation":   "slide",
			"thinking_animation": "unfold",
			"spread_animation":   "tide",
			"work_animation":     "scan",
			"name_animation":     "relay",
			"inner_animation":    "vernier",
		},
	}))
	if err != nil {
		t.Fatal(err)
	}
	row := created.(map[string]any)
	id := row["id"].(string)
	if row["ring"] != "vernier" {
		t.Fatalf("expected ring synced to vernier, got %v", row["ring"])
	}
	eff := row["effects"].(*contactEffects)
	if eff == nil || eff.Status != "slide" || eff.Thinking != "unfold" || eff.Spread != "tide" || eff.Work != "scan" || eff.Name != "relay" || eff.Inner != "vernier" {
		t.Fatalf("unexpected created effects: %+v", eff)
	}

	// Reject unknown effect key or value
	for _, bad := range []map[string]any{
		{"action": "contact_update", "id": id, "effects": map[string]any{"unknown_animation": "fade"}},
		{"action": "contact_update", "id": id, "effects": map[string]any{"spread_animation": "bogus"}},
	} {
		if _, err := h.conversationCall(ctx, rawJSON(bad)); err == nil {
			t.Fatalf("expected rejection for %v", bad)
		}
	}

	// Update partially and clear to inherit appearance
	updated, err := h.conversationCall(ctx, rawJSON(map[string]any{
		"action": "contact_update",
		"id":     id,
		"effects": map[string]any{
			"status_animation": "pivot",
			"inner_animation":  "orbit",
		},
	}))
	if err != nil {
		t.Fatal(err)
	}
	uRow := updated.(map[string]any)
	if uRow["ring"] != "orbit" {
		t.Fatalf("expected updated ring orbit, got %v", uRow["ring"])
	}
	uEff := uRow["effects"].(*contactEffects)
	if uEff == nil || uEff.Status != "pivot" || uEff.Inner != "orbit" || uEff.Spread != "" {
		t.Fatalf("unexpected updated effects: %+v", uEff)
	}

	cleared, err := h.conversationCall(ctx, rawJSON(map[string]any{
		"action":  "contact_update",
		"id":      id,
		"effects": nil,
	}))
	if err != nil {
		t.Fatal(err)
	}
	cRow := cleared.(map[string]any)
	if cRow["ring"] != "" || cRow["effects"].(*contactEffects) != nil {
		t.Fatalf("expected cleared effects, got ring=%v effects=%+v", cRow["ring"], cRow["effects"])
	}
}

func TestUpdateContactRollbackPreservesConcurrentTurnCompletion(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("contact rollback test called model") })
	h := NewWorkspaceHost(m.config, "", "")
	t.Cleanup(h.Close)
	ctx := context.Background()

	// 1) Projection helper restores only contact-projected fields without clobbering concurrent turn completion fields.
	j := &agentJob{
		record: AgentRecord{
			ID: "session-live",
			Spec: AgentSpec{
				Title:           "旧名字",
				ModelID:         "model-a",
				ModelParameters: json.RawMessage(`{"temperature":0.2}`),
				Tools:           []string{"read"},
				Workdir:         "/old",
			},
			ConversationModel:    "conv-a",
			ConversationRevision: 3,
			State:                "running",
			Result:               "",
			AccountedTokens:      100,
		},
	}
	snap := captureContactSessionProjection(j)
	j.record.Spec.Title = "新名字"
	j.record.Spec.ModelID = "model-b"
	j.record.Spec.ModelParameters = json.RawMessage(`{"temperature":0.9}`)
	j.record.Spec.Tools = []string{"read", "write"}
	j.record.Spec.Workdir = "/new"
	j.record.ConversationModel = "conv-b"
	j.record.ConversationRevision = 4
	// Simulate concurrent turn completion while updateContact is writing contact metadata.
	j.record.State = "completed"
	j.record.Result = "并发回合已完成回复"
	j.record.CompletedAt = "2026-12-26T22:00:00Z"
	j.record.AccountedTokens = 5432

	restoreContactSessionProjection(snap)
	if j.record.Spec.Title != "旧名字" || j.record.Spec.ModelID != "model-a" || string(j.record.Spec.ModelParameters) != `{"temperature":0.2}` || j.record.Spec.Workdir != "/old" || j.record.ConversationModel != "conv-a" || j.record.ConversationRevision != 3 {
		t.Fatalf("projected fields were not rolled back cleanly: %+v", j.record)
	}
	if j.record.State != "completed" || j.record.Result != "并发回合已完成回复" || j.record.CompletedAt != "2026-12-26T22:00:00Z" || j.record.AccountedTokens != 5432 {
		t.Fatalf("rollback clobbered live turn completion fields: state=%q result=%q completed=%q tokens=%d", j.record.State, j.record.Result, j.record.CompletedAt, j.record.AccountedTokens)
	}

	// 2) End-to-end updateContact rollback when one session save fails restores the other session cleanly.
	created, err := h.conversationCall(ctx, rawJSON(map[string]any{
		"action":     "contact_create",
		"request_id": "rb-create",
		"name":       "回滚联系人",
		"model_id":   "local-model",
	}))
	if err != nil {
		t.Fatal(err)
	}
	row := created.(map[string]any)
	cid := row["id"].(string)
	second, err := h.conversationCall(ctx, rawJSON(map[string]any{
		"action":     "session_create",
		"contact_id": cid,
		"request_id": "rb-second",
	}))
	if err != nil {
		t.Fatal(err)
	}
	sid2 := second.(map[string]any)["id"].(string)
	// Replace session 2's JSON path with a directory so saveLocked fails deterministically and triggers rollback.
	s2File := filepath.Join(h.conversations.dir, sid2+".json")
	if err := os.Remove(s2File); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(s2File, 0700); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(s2File) })

	if _, err := h.conversationCall(ctx, rawJSON(map[string]any{
		"action": "contact_update",
		"id":     cid,
		"name":   "不应生效的新名",
	})); err == nil {
		t.Fatal("expected contact_update to fail when session save fails")
	}
	h.conversations.mu.Lock()
	s1 := h.conversations.jobs[cid]
	gotTitle := s1.record.Spec.Title
	h.conversations.mu.Unlock()
	if gotTitle != "回滚联系人" {
		t.Fatalf("session 1 title was not rolled back after updateContact failure: got %q", gotTitle)
	}
}
