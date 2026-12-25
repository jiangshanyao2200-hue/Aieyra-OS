// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestProgramBrowserKeepsDesktopBridgeWithPrivateMemory; TestProgramContactShowsEffectiveToolsBeforeAndAfterEdit; TestProgramNamesMigrateOnlyUneditedDefaults; TestRetiredThemeAgentLeavesArchiveButCannotResume; TestEveryProgramAgentOpensWithShippingToolSelection; TestProgramAgentsFollowEyraWithoutCopyingModelsAndKeepIdentity; TestProgramDelegationUsesPersistentSessionAndMotherMailbox; TestProgramAgentCapabilitiesCannotBeAcquiredByOrdinaryConversation; TestProgramModelSelectionBeforeSessionUsesRevisionAndFollowsCurrentMother; TestProgramHumanUpgradePreservesEditedCapabilities; TestProgramAndOSChatsBindIndependentlyAndCanDeleteOnlyOSChat
// Impact: python -B scripts/code-atlas.py show Core/program_agents_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/aieyra/aieyra-os/CORE/modules"
	programagent "github.com/aieyra/aieyra-os/agent/program"
)

func TestProgramBrowserKeepsDesktopBridgeWithPrivateMemory(t *testing.T) {
	useTestStage(t, ReleaseStage{Toolbox: true})
	var requests atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		n := requests.Add(1)
		var args string
		switch n {
		case 1:
			args = `{"action":"open","name":"browser","section":"web"}`
		case 2:
			args = `{"action":"call","name":"browser","section":"web","arguments":{"action":"tabs"}}`
		case 3:
			if !strings.Contains(string(rawJSON(body)), "OWNED_DESKTOP_TAB") {
				t.Error("Navi did not receive the browser tab")
			}
			fixtureAnswer(w, "browser-done", "browser checked", nil)
			return
		case 4:
			args = `{"action":"open","name":"link","section":"servers"}`
		case 5:
			args = `{"action":"call","name":"link","section":"servers","arguments":{"action":"list"}}`
		default:
			if strings.Contains(string(rawJSON(body)), "OWNED_DESKTOP_TAB") {
				t.Error("Link saw Navi's private tab result")
			}
			if !strings.Contains(string(rawJSON(body)), "OWNED_ADDRESS") {
				t.Error("server list missing in Link's conversation")
			}
			fixtureAnswer(w, "done", "browser checked", nil)
			return
		}
		fixtureAnswer(w, fmt.Sprint("tool-", n), "", []any{map[string]any{"type": "function_call", "id": fmt.Sprint("browser-call-", n), "call_id": fmt.Sprint("browser-call-", n), "name": "toolbox", "arguments": args}})
	})
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	owners := make(chan string, 2)
	hostSessions := make(chan string, 1)
	serverBridge := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Action    string
			Session   string `json:"session_id"`
			Arguments struct{ Action string }
		}
		if json.NewDecoder(r.Body).Decode(&req) != nil || req.Action != "_server" || req.Arguments.Action != "list" {
			t.Error("invalid server request", req)
		}
		hostSessions <- req.Session
		_, _ = w.Write([]byte(`{"ok":true,"servers":[{"id":"OWNED_ADDRESS"}]}`))
	}))
	defer serverBridge.Close()
	if err := h.service.SetCommunityBridge(serverBridge.URL + "/" + strings.Repeat("b", 64)); err != nil {
		t.Fatal(err)
	}
	bridge := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Owner     string                  `json:"owner"`
			Arguments struct{ Action string } `json:"arguments"`
		}
		if json.NewDecoder(r.Body).Decode(&body) != nil || body.Arguments.Action != "tabs" {
			t.Error("invalid browser tool request")
		}
		owners <- body.Owner
		_, _ = w.Write([]byte(`{"ok":true,"tabs":[{"id":"OWNED_DESKTOP_TAB"}]}`))
	}))
	defer bridge.Close()
	if err := h.service.SetBrowserBridge(bridge.URL + "/" + strings.Repeat("a", 64)); err != nil {
		t.Fatal(err)
	}
	v, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "program_open", "program": "browser"}))
	if err != nil {
		t.Fatal(err)
	}
	id := v.(map[string]any)["session"].(map[string]any)["id"].(string)
	if _, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "send", "id": id, "request_id": "browser-host", "message": "Read current browser tabs"})); err != nil {
		t.Fatal(err)
	}
	cm, _ := h.conversationManager()
	finished, err := cm.Wait(context.Background(), cm.owner, id, 10000)
	if err != nil || finished.State != "completed" || requests.Load() != 3 {
		t.Fatal("program browser tool did not complete", finished.State, finished.Error, err)
	}
	v, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "program_open", "program": "servers"}))
	if err != nil {
		t.Fatal(err)
	}
	serverSession := v.(map[string]any)["session"].(map[string]any)["id"].(string)
	if serverSession == id {
		t.Fatal("browser and Link share a session")
	}
	if _, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "send", "id": serverSession, "request_id": "link-host", "message": "Read the server list"})); err != nil {
		t.Fatal(err)
	}
	finished, err = cm.Wait(context.Background(), cm.owner, serverSession, 10000)
	if err != nil || finished.State != "completed" || requests.Load() != 6 {
		t.Fatal("Link server tool did not complete", finished.State, finished.Error, err)
	}
	select {
	case session := <-hostSessions:
		if session != serverSession {
			t.Fatal("server call changed conversation")
		}
	default:
		t.Fatal("server execution missing")
	}
	select {
	case owner := <-owners:
		if owner != "program/browser" {
			t.Fatal("browser specialist did not share the human browser scope", owner)
		}
	default:
		t.Fatal("embedded browser bridge was bypassed")
	}
	h.service.mu.Lock()
	closed := h.service.closed
	h.service.mu.Unlock()
	if closed {
		t.Fatal("private memory cleanup closed the shared desktop service")
	}
}

func TestResearchProgramChatOnly(t *testing.T) {
	useTestStage(t, ReleaseStage{ChatOnly: true})
	var requests atomic.Int32
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body struct{ Tools []any }
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || len(body.Tools) != 0 {
			t.Errorf("pure chat sent tools: %v (%v)", body.Tools, err)
		}
		requests.Add(1)
		fixtureAnswer(w, "answer", "fixture reply", nil)
	})
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	call := func(args map[string]any) any {
		t.Helper()
		v, err := h.conversationCall(context.Background(), rawJSON(args))
		if err != nil {
			t.Fatal(args["action"], args["program"], err)
		}
		return v
	}
	rows := call(map[string]any{"action": "programs"}).([]map[string]any)
	programs := []string{"settings", "center", "center_lab", "link", "operations", "workspace"}
	// Iris is in the catalogue but owns the project canvas, not a chat session.
	iris := call(map[string]any{"action": "program_open", "program": "iris"}).(map[string]any)
	if len(rows) != len(programs)+1 || iris["project_bound"] != true || iris["session"] != nil {
		t.Fatalf("expected %d chat programs plus Iris, got %d", len(programs), len(rows))
	}
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "eyra_session", "request_id": "second-eyra"})); err == nil {
		t.Fatal("created a second Eyra session")
	}
	sessions := map[string]bool{}
	for _, program := range programs {
		open := func() string {
			v := call(map[string]any{"action": "program_open", "program": program}).(map[string]any)
			return v["session"].(map[string]any)["id"].(string)
		}
		id := open()
		if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "session_create", "request_id": "outside-" + program, "contact_id": programContactID(program)})); err == nil {
			t.Fatal("program escaped its own session")
		}
		if id != open() || sessions[id] {
			t.Fatal("incorrect session binding", program)
		}
		sessions[id] = true
		if requests.Load() != int32(len(sessions)-1) {
			t.Fatal("opening initiated a request")
		}
		if _, err := programTaskFixture(t, h, program, map[string]any{"action": "send", "id": id, "request_id": "research-" + program, "message": "hello"}); err != nil {
			t.Fatal(err)
		}
		cm, _ := h.conversationManager()
		end, err := cm.Wait(context.Background(), cm.owner, id, 10000)
		if err != nil || end.State != "completed" {
			t.Fatal(program, end.State, end.Error, err)
		}
	}
	if requests.Load() != int32(len(programs)) {
		t.Fatal(requests.Load())
	}
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "program_open", "program": "browser"})); err == nil {
		t.Fatal("unexpected program enabled")
	}
}

func TestProgramDisableDuringModelRequestFencesToolsAndPreservesSession(t *testing.T) {
	useTestStage(t, ReleaseStage{Toolbox: true})
	started, release := make(chan struct{}), make(chan struct{})
	var once sync.Once
	unblock := func() { once.Do(func() { close(release) }) }
	var calls atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		if calls.Add(1) == 1 {
			close(started)
			<-release
			fixtureAnswer(w, "late", "", []any{map[string]any{"type": "function_call", "id": "late-call", "call_id": "late-call", "name": "toolbox", "arguments": `{"action":"open","name":"browser"}`}})
			return
		}
		fixtureAnswer(w, "done", "received", nil)
	})
	h, home := openCoreLinkHome(t, m.config, dir)
	defer unblock()
	ctx := context.Background()
	packages := func(p modules.Request) modules.Result {
		t.Helper()
		v, err := home.Call(ctx, "workspace.packages", rawJSON(p))
		if err != nil {
			t.Fatal(p.Action, err)
		}
		return v.(modules.Result)
	}
	checkListed := func(want bool) {
		t.Helper()
		v, err := h.conversationCall(ctx, rawJSON(map[string]string{"action": "programs"}))
		if err != nil {
			t.Fatal(err)
		}
		found := slices.ContainsFunc(v.([]map[string]any), func(row map[string]any) bool { return row["program"] == "browser" })
		if found != want {
			t.Fatalf("browser listed = %v, want %v", found, want)
		}
	}
	pkg := packages(modules.Request{Action: "resolve", ID: "aieyra.browser"})
	open := rawJSON(map[string]string{"action": "program_open", "program": "browser"})
	v, err := h.conversationCall(ctx, open)
	if err != nil {
		t.Fatal(err)
	}
	id := v.(map[string]any)["session"].(map[string]any)["id"].(string)
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	checkListed(true)
	_, err = h.conversationCall(ctx, rawJSON(map[string]string{"action": "send", "id": id, "request_id": "held-request", "message": "Read the current tab"}))
	if err != nil {
		t.Fatal(err)
	}
	select {
	case <-started:
	case <-time.After(10 * time.Second):
		t.Fatal("model request never arrived")
	}
	record, err := cm.Status(cm.owner, id)
	if err != nil {
		t.Fatal(err)
	}
	turn := programAgentContext{manager: cm, record: record, program: "browser"}
	if err = turn.valid(ctx); err != nil {
		t.Fatal(err)
	}
	disabled := packages(modules.Request{Action: "disable", ID: "aieyra.browser", ExpectedDigest: pkg.Item.Digest, ExpectedRevision: &pkg.Revision, RequestID: "disable-during-turn"})
	checkListed(false)
	if _, err = h.conversationCall(ctx, open); err == nil {
		t.Fatal("disabled program opened")
	}
	if err = turn.valid(ctx); err == nil || cm.currentConversationToolAllowed(record, "toolbox") {
		t.Fatal("in-flight turn kept its program tools")
	}
	packages(modules.Request{Action: "enable", ID: "aieyra.browser", ExpectedDigest: pkg.Item.Digest, ExpectedRevision: &disabled.Revision, RequestID: "enable-before-reply"})
	checkListed(true)
	if err = turn.valid(ctx); err == nil || cm.currentConversationToolAllowed(record, "memory") {
		t.Fatal("re-enabling the program restored an old call's authority")
	}
	unblock()
	final, err := cm.Wait(ctx, cm.owner, id, 10000)
	if err != nil || activeAgent(final.State) || calls.Load() != 1 {
		t.Fatal("revoked turn continued", final.State, calls.Load(), err)
	}
	v, err = h.conversationCall(ctx, open)
	if err != nil || v.(map[string]any)["session"].(map[string]any)["id"] != id {
		t.Fatal("enabled program lost its session", err)
	}
	if err = turn.valid(ctx); err == nil {
		t.Fatal("old completed turn regained access")
	}
	_, err = h.conversationCall(ctx, rawJSON(map[string]string{"action": "send", "id": id, "request_id": "fresh-after-enable", "message": "Continue in this conversation"}))
	if err != nil {
		t.Fatal(err)
	}
	fresh, err := cm.Wait(ctx, cm.owner, id, 10000)
	if err != nil || fresh.State != "completed" || fresh.Generation <= record.Generation || calls.Load() != 2 {
		t.Fatal("fresh turn did not complete independently", fresh.State, fresh.Generation, calls.Load(), err)
	}
}

func TestProgramBrowserChatsWithClosedBrowserCapability(t *testing.T) {
	useTestStage(t, ReleaseStage{Toolbox: true})
	config := filepath.Join(ResourceRoot(), "Config", "运行参数.json")
	var values map[string]any
	data, err := os.ReadFile(config)
	if err != nil || json.Unmarshal(data, &values) != nil {
		t.Fatal("invalid staged runtime config", err)
	}
	values["toolbox_capabilities"] = []string{"settings", "human"}
	if err = os.WriteFile(config, rawJSON(values), 0600); err != nil {
		t.Fatal(err)
	}
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		fixtureAnswer(w, "chat", "program chat received", nil)
	})
	h, _ := openCoreLinkHome(t, m.config, dir)
	open, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "program_open", "program": "browser"}))
	if err != nil {
		t.Fatal(err)
	}
	id := open.(map[string]any)["session"].(map[string]any)["id"].(string)
	manager, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	record, err := manager.Status(manager.owner, id)
	if err != nil || slices.Contains(record.Spec.Tools, "browser") || !slices.Contains(record.Spec.Tools, "view_image") {
		t.Fatal("effective capabilities", record.Spec.Tools, err)
	}
	contact, err := manager.readContact(programContactID("browser"))
	if err != nil || !slices.Contains(contact.Defaults.Tools, "browser") || toolAllowed(programPermissions(context.Background(), contact.Defaults.Tools), "browser") {
		t.Fatal("stored preference or stage enforcement changed", err)
	}
	if _, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "send", "id": id, "request_id": "browser-chat", "message": "Reply to this program chat"})); err != nil {
		t.Fatal(err)
	}
	record, err = manager.Wait(context.Background(), manager.owner, id, 10000)
	if err != nil || record.State != "completed" || record.Result != "program chat received" {
		t.Fatal(record.State, record.Error, err)
	}
}

func TestProgramContactShowsEffectiveToolsBeforeAndAfterEdit(t *testing.T) {
	m, _ := matrixTestManager(t, nil)
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	id := programContactID("workspace")
	c, err := cm.readContact(id)
	if err != nil {
		t.Fatal(err)
	}
	stored := slices.Clone(c.Defaults.Tools)
	call := func(args map[string]any) map[string]any {
		t.Helper()
		v, e := h.conversationCall(context.Background(), rawJSON(args))
		if e != nil {
			t.Fatal(e)
		}
		return v.(map[string]any)
	}
	shown := call(map[string]any{"action": "contact", "id": id})["tools"].([]string)
	if !slices.Contains(shown, "memory") {
		t.Fatal("shared memory is missing from the managed program profile")
	}
	c, err = cm.readContact(id)
	if err != nil || !slices.Equal(stored, c.Defaults.Tools) {
		t.Fatal("reading effective capabilities changed the stored selection", err)
	}
	selected := slices.DeleteFunc(slices.Clone(shown), func(name string) bool {
		return slices.Contains([]string{"terminal", "exec_command", "write_stdin", "read_shell_output"}, name)
	})
	saved := call(map[string]any{"action": "contact_update", "id": id, "tools": selected})
	if !slices.Equal(saved["tools"].([]string), selected) {
		t.Fatal("editing the displayed selection unexpectedly changed capabilities", saved["tools"])
	}
	again := call(map[string]any{"action": "contact", "id": id})
	if !slices.Equal(again["tools"].([]string), selected) {
		t.Fatal("rereading did not preserve the selected effective tools", again["tools"])
	}
}

func TestProgramNamesMigrateOnlyUneditedDefaults(t *testing.T) {
	m, _ := matrixTestManager(t, nil)
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	for _, def := range programagent.Catalog() {
		if def.PreviousName == "" {
			continue
		}
		c, err := m.readContact(programContactID(def.ID))
		if err != nil {
			t.Fatal(err)
		}
		c.Name, c.Description = def.PreviousName, def.PreviousDescription
		c.ProgramRoleVersion = 0
		if err = m.writeContact(c); err != nil {
			t.Fatal(err)
		}
	}
	custom, _ := m.readContact(programContactID("center"))
	custom.Name, custom.Description = "我的联系人专员", "保留我的简介"
	if err := m.writeContact(custom); err != nil {
		t.Fatal(err)
	}
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	for _, def := range programagent.Catalog() {
		c, err := m.readContact(programContactID(def.ID))
		if err != nil {
			t.Fatal(err)
		}
		if def.ID == "center" {
			if c.Name != custom.Name || c.Description != custom.Description {
				t.Fatal("custom profile overwritten")
			}
			continue
		}
		if c.Name != def.Name || c.Description != def.Description {
			t.Fatalf("default profile not migrated: %s", def.ID)
		}
		if c.Defaults.ModelID != "" {
			t.Fatal("name migration configured a model")
		}
	}
}

func TestRetiredThemeAgentLeavesArchiveButCannotResume(t *testing.T) {
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("retired program executed") })
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	id := programContactID("market")
	c := conversationContact{ID: id, Program: "market", Name: "Vela", CreatedBy: "system", Defaults: &AgentSpec{ModelID: "local-model", Workdir: dir}}
	if err = cm.writeContact(c); err != nil {
		t.Fatal(err)
	}
	before, err := os.ReadFile(filepath.Join(cm.contactDir(), id+".json"))
	if err != nil {
		t.Fatal(err)
	}
	rows, err := cm.listContacts()
	if err != nil {
		t.Fatal(err)
	}
	for _, row := range rows {
		if row["id"] == id {
			t.Fatal("retired agent still discoverable")
		}
	}
	if _, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "program_open", "program": "market"})); err == nil {
		t.Fatal("retired app opened")
	}
	if err = cm.checkConversationAuthority(AgentRecord{ID: id, Spec: AgentSpec{Kind: "conversation", ModelID: "local-model"}}); err == nil {
		t.Fatal("retired agent can resume")
	}
	after, err := os.ReadFile(filepath.Join(cm.contactDir(), id+".json"))
	if err != nil || string(before) != string(after) {
		t.Fatal("retirement rewrote private records", err)
	}
}

func TestMergedProgramsKeepOldAuthorsAndShareOnlyTheNewBinding(t *testing.T) {
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("migration ran a model") })
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	for page, parent := range map[string]string{"contacts": "center", "servers": "link"} {
		c := conversationContact{ID: programContactID(page), Program: page, Name: "Original " + page, CreatedBy: "system", Defaults: &AgentSpec{ModelID: "local-model", Workdir: dir, Tools: []string{"view_image"}}}
		if err := cm.writeContact(c); err != nil {
			t.Fatal(err)
		}
		fixture := *c.Defaults
		fixture.ProfileID, fixture.Kind, fixture.RequestID = c.ID, "conversation", "program/"+page
		legacy, err := cm.Create(context.WithValue(context.Background(), programAgentCreateKey{}, page), cm.owner, fixture)
		if err != nil {
			t.Fatal(err)
		}
		for _, id := range []string{parent, page} {
			value, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "program_open", "program": id}))
			if err != nil {
				t.Fatal(err)
			}
			row := value.(map[string]any)
			if row["contact"].(map[string]any)["id"] != programContactID(parent) || row["session"].(map[string]any)["id"] == legacy.ID {
				t.Fatal("legacy identity rebound", page)
			}
		}
		rows, err := cm.contactList(true, true)
		if err != nil {
			t.Fatal(err)
		}
		found := false
		for _, row := range rows {
			if row["id"] != c.ID {
				continue
			}
			sessions := row["sessions"].([]map[string]any)
			found = row["archived_contact"] == true && row["name"] == c.Name && len(sessions) == 1 && sessions[0]["id"] == legacy.ID && sessions[0]["read_only"] == true
		}
		if !found {
			t.Fatal("original archived binding missing", page)
		}
		for _, p := range []map[string]any{{"action": "session_create", "contact_id": c.ID, "request_id": "new"}, {"action": "send", "id": legacy.ID, "message": "new", "request_id": "new"}, {"action": "contact_update", "id": c.ID, "name": "changed"}} {
			if _, err := h.conversationCall(context.Background(), rawJSON(p)); err == nil {
				t.Fatal("archive accepted change", p)
			}
		}
	}
}

func TestEveryProgramAgentOpensWithShippingToolSelection(t *testing.T) {
	useTestStage(t, ReleaseStage{Toolbox: true, TeamCollaboration: true})
	shipping, err := os.ReadFile(filepath.Join("..", "Config", "运行参数.json"))
	if err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(filepath.Join(ResourceRoot(), "Config", "运行参数.json"), shipping, 0600); err != nil {
		t.Fatal(err)
	}
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("opening invoked a model") })
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	query := func(action, program string) (any, error) {
		return h.conversationCall(context.Background(), rawJSON(map[string]any{"action": action, "program": program}))
	}
	rows, err := query("programs", "")
	if err != nil {
		t.Fatal(err)
	}
	if CurrentReleaseStage().FirstRingOnly() {
		var got []string
		for _, row := range rows.([]map[string]any) {
			got = append(got, row["program"].(string))
		}
		slices.Sort(got)
		expected := []string{"center", "center_lab", "iris", "link", "operations", "settings", "workspace"}
		if CurrentReleaseStage().ShellOnly && !CurrentReleaseStage().ChatOnly {
			expected = []string{"browser", "center", "center_lab", "executor", "iris", "link", "operations", "settings", "workspace", "workstation"}
		}
		if !slices.Equal(got, expected) {
			t.Fatalf("unexpected first-ring program profiles: %v", got)
		}
	}
	for _, def := range programagent.Catalog() {
		if CurrentReleaseStage().FirstRingOnly() && !chatProgram(def.ID) {
			continue
		}
		before, err := query("program", def.ID)
		if err != nil || before.(map[string]any)["session"] != nil {
			t.Fatalf("status must not create a program session: %s, %v", def.ID, err)
		}
		_, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "contact_update", "id": programContactID(def.ID), "model_id": "local-model"}))
		if err != nil {
			t.Fatal(def.ID, err)
		}
		value, err := query("program_open", def.ID)
		if def.ID == "iris" {
			if err != nil {
				t.Fatal(err)
			}
			for range 2 {
				row := value.(map[string]any)
				if row["project_bound"] != true || row["view"] != "workspace-module-view" || row["session"] != nil || row["configured"] != true {
					t.Fatal("Iris must resume the project canvas without spawning a second room", row)
				}
				value, err = query("program_open", def.ID)
				if err != nil {
					t.Fatal(err)
				}
			}
			continue
		}
		if err != nil || value.(map[string]any)["session"] == nil {
			t.Fatalf("%s cannot open with the shipping capability selection: %v", def.ID, err)
		}
		resumed, err := query("program_open", def.ID)
		if err != nil || resumed.(map[string]any)["session"].(map[string]any)["id"] != value.(map[string]any)["session"].(map[string]any)["id"] {
			t.Fatalf("%s did not keep its program session: %v", def.ID, err)
		}
	}
}

func TestProgramAgentsFollowEyraWithoutCopyingModelsAndKeepIdentity(t *testing.T) {
	var requests atomic.Int32
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		fixtureAnswer(w, "program-answer", "program-result", nil)
	})
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	call := func(args map[string]any) any {
		t.Helper()
		v, err := h.conversationCall(context.Background(), rawJSON(args))
		if err != nil {
			t.Fatal(args["action"], args["program"], err)
		}
		return v
	}
	rows := call(map[string]any{"action": "programs"}).([]map[string]any)
	if len(rows) != len(programagent.Catalog()) {
		t.Fatalf("missing program profiles: %d", len(rows))
	}
	for _, row := range rows {
		if row["model_id"] != "local-model" || row["model_inherited"] != true || row["embedded"] != embeddedProgram(row["program"].(string)) || row["active"] != false {
			t.Fatalf("registration copied a model or started work: %+v", row)
		}
		v := call(map[string]any{"action": "program_open", "program": row["program"]}).(map[string]any)
		if row["program"] == "iris" {
			profile := v["contact"].(map[string]any)
			if v["configured"] != true || v["session"] != nil || v["project_bound"] != true || profile["id"] != programContactID("iris") {
				t.Fatal("Iris did not resolve the built-in contact", v)
			}
			continue
		}
		if v["configured"] != true || v["session"] == nil {
			t.Fatal("following Eyra did not create an idle session", v)
		}
	}
	const program = "center"
	id := programContactID(program)
	detail := call(map[string]any{"action": "contact", "id": id}).(map[string]any)
	for _, layer := range []string{"人格与沟通", "执行与工作", "安全与边界", "思考方式"} {
		if !strings.Contains(detail["prompt"].(string), "## "+layer) {
			t.Fatal("missing editable prompt layer", layer)
		}
	}
	call(map[string]any{"action": "contact_update", "id": id, "name": "我的中枢", "model_id": "local-model"})
	first := call(map[string]any{"action": "program_open", "program": program}).(map[string]any)
	session := first["session"].(map[string]any)["id"].(string)
	for range 3 {
		v := call(map[string]any{"action": "program_open", "program": program}).(map[string]any)
		if v["session"].(map[string]any)["id"] != session {
			t.Fatal("program opening duplicated the conversation")
		}
	}
	for _, args := range []map[string]any{
		{"action": "contact_delete", "id": id},
		{"action": "session_delete", "id": session, "request_id": "delete"},
	} {
		if _, err := h.conversationCall(context.Background(), rawJSON(args)); err == nil {
			t.Fatalf("embedded identity accepted independent operation: %v", args)
		}
	}
	if requests.Load() != 0 {
		t.Fatal("read/edit/open invoked a model")
	}
	h.Close()
	h = NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	v := call(map[string]any{"action": "program_open", "program": program}).(map[string]any)
	if v["session"].(map[string]any)["id"] != session || v["contact"].(map[string]any)["name"] != "我的中枢" {
		t.Fatal("reopening replaced the program identity or user profile")
	}
	revision := v["session"].(map[string]any)["revision"]
	call(map[string]any{"action": "session_model", "id": session, "revision": revision, "model_id": ""})
	v = call(map[string]any{"action": "program", "program": program}).(map[string]any)
	if v["configured"] != true || v["contact"].(map[string]any)["model_id"] != "local-model" || v["contact"].(map[string]any)["model_inherited"] != false || v["session"].(map[string]any)["model_override"] != false {
		t.Fatal("resetting a conversation must keep the independent member binding")
	}
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	c, err := cm.readContact(id)
	if err != nil || c.Defaults.ModelID != "local-model" {
		t.Fatal("conversation choice changed member defaults", err)
	}
	if requests.Load() != 0 {
		t.Fatal("model selection started a request")
	}

}

func TestProgramDelegationUsesPersistentSessionAndMotherMailbox(t *testing.T) {
	for _, program := range []string{"browser", "center"} {
		t.Run(program, func(t *testing.T) {
			entered, release := make(chan struct{}), make(chan struct{})
			var once sync.Once
			var programCalls, motherCalls atomic.Int32
			m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
				var body map[string]any
				_ = json.NewDecoder(r.Body).Decode(&body)
				data := string(rawJSON(body))
				if strings.Contains(data, "PROGRAM-ONLY-PERSONA") {
					programCalls.Add(1)
					if strings.Contains(data, "MOTHER-PRIVATE-HISTORY") || !strings.Contains(data, "程序委派") {
						t.Error("program delegation leaked history or lost source")
					}
					fixtureAnswer(w, "program", "PROGRAM-RESULT-RECEIPT", nil)
					return
				}
				if motherCalls.Add(1) == 1 {
					close(entered)
					select {
					case <-release:
					case <-r.Context().Done():
						return
					}
				} else if !strings.Contains(data, "PROGRAM-RESULT-RECEIPT") {
					t.Error("mother did not receive the real result")
				}
				fixtureAnswer(w, "mother", "reviewed", nil)
			})
			h, home := openCoreLinkHome(t, m.config, dir)
			defer h.Close()
			defer once.Do(func() { close(release) })
			call := func(args map[string]any) any {
				t.Helper()
				v, e := h.conversationCall(context.Background(), rawJSON(args))
				if e != nil {
					t.Fatal(e)
				}
				return v
			}
			id := programContactID(program)
			detail := call(map[string]any{"action": "contact", "id": id}).(map[string]any)
			call(map[string]any{"action": "contact_update", "id": id, "model_id": "local-model", "prompt_text": "PROGRAM-ONLY-PERSONA", "prompt_hash": detail["prompt_hash"]})
			opened := call(map[string]any{"action": "program_open", "program": program}).(map[string]any)
			target := opened["session"].(map[string]any)["id"].(string)
			if _, err := home.Send("start", "MOTHER-PRIVATE-HISTORY"); err != nil {
				t.Fatal(err)
			}
			select {
			case <-entered:
			case <-time.After(10 * time.Second):
				home.mu.Lock()
				messages := append([]workspaceMessage(nil), home.state.Messages...)
				home.mu.Unlock()
				t.Fatalf("mother did not start: %+v", messages)
			}
			home.mu.Lock()
			actor, scope := home.state.Roles[WorkspaceMatrix], home.coreLinkScopeLocked()
			home.mu.Unlock()
			ctx := context.WithValue(context.Background(), conversationLinkCallerKey{}, conversationLinkCaller{ID: actor, Generation: 1})
			args := map[string]any{"kind": "conversation", "action": "program_send", "program": program, "request_id": "delegation", "generation": 0, "reason": "核对页面", "message": "Inspect the supplied page."}
			if _, err := home.manager.Call(ctx, actor, rawJSON(args)); err != nil {
				t.Fatal(err)
			}
			cm, _ := h.conversationManager()
			finished, err := cm.Wait(context.Background(), cm.owner, target, 10000)
			if err != nil || finished.State != "completed" || programCalls.Load() != 1 {
				t.Fatal("program execution", finished.State, finished.Error, err)
			}
			if len(finished.TurnOrigins) != 1 {
				t.Fatal("delegation origin missing")
			}
			for _, origin := range finished.TurnOrigins {
				if origin.From != scope || origin.Scope != scope || origin.Kind != "message" {
					t.Fatal(origin)
				}
			}
			if _, err := home.manager.Call(ctx, actor, rawJSON(args)); err != nil || programCalls.Load() != 1 {
				t.Fatal("repeated delegation was not idempotent", err)
			}
			current := call(map[string]any{"action": "program", "program": program}).(map[string]any)
			if current["session"].(map[string]any)["id"] != target {
				t.Fatal("delegation cloned the program")
			}
			waitCoreLink(t, "result not committed to mother mailbox", func() bool {
				conversationGroupsMu.Lock()
				defer conversationGroupsMu.Unlock()
				g, e := cm.readGroup(linkLogID(scope))
				if e != nil {
					return false
				}
				msgs, e := cm.groupRange(g, 0, 100)
				if e != nil {
					return false
				}
				for _, msg := range msgs {
					if msg.Kind == "result" && msg.From == target && strings.Contains(msg.Text, "PROGRAM-RESULT-RECEIPT") {
						return true
					}
				}
				return false
			})
			if err := cm.CancelGeneration(cm.owner, target, finished.Generation); err != nil {
				t.Fatal(err)
			}
			args["request_id"], args["generation"] = "after-stop", finished.Generation
			if _, err := home.manager.Call(ctx, actor, rawJSON(args)); err == nil {
				t.Fatal("mother restarted a user-stopped program")
			}
			once.Do(func() { close(release) })
			waitCoreLink(t, "program result not consumed by mother", func() bool { return motherCalls.Load() >= 2 })

		})
	}
}

func TestProgramAgentCapabilitiesCannotBeAcquiredByOrdinaryConversation(t *testing.T) {
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) { t.Error("unexpected model call") })
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	for _, tool := range []string{"software_api", "settings", "browser", "server", "toolbox"} {
		_, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "create", "request_id": tool, "model_id": "local-model", "tools": []string{tool}}))
		if err == nil {
			t.Fatalf("ordinary conversation acquired program capability: %s", tool)
		}
	}
}

func TestProgramModelSelectionBeforeSessionUsesRevisionAndFollowsCurrentMother(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("model selection invoked provider") })
	settings, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	settings.ActiveProfile, settings.MatrixProfile = "", ""
	if err = settings.Save(); err != nil {
		t.Fatal(err)
	}
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	call := func(args map[string]any) map[string]any {
		t.Helper()
		v, err := h.conversationCall(context.Background(), rawJSON(args))
		if err != nil {
			t.Fatal(err)
		}
		return v.(map[string]any)
	}
	binding := call(map[string]any{"action": "program_open", "program": "browser"})
	if binding["configured"] != false || binding["session"] != nil {
		t.Fatal("unconfigured program started a session", binding)
	}
	id := programContactID("browser")
	choice := map[string]any{"action": "contact_update", "id": id, "model_id": "local-model", "expected_model_revision": 0}
	call(choice)
	if _, err = h.conversationCall(context.Background(), rawJSON(choice)); err == nil {
		t.Fatal("stale model revision accepted")
	}
	binding = call(map[string]any{"action": "program_open", "program": "browser"})
	if binding["configured"] != true || binding["session"] == nil {
		t.Fatal("selected model did not open idle session", binding)
	}
	call(map[string]any{"action": "contact_update", "id": id, "model_unconfigured": true, "expected_model_revision": 1})
	binding = call(map[string]any{"action": "program", "program": "browser"})
	if binding["configured"] != false {
		t.Fatal("missing inherited model reported configured")
	}
	settings.ActiveProfile = "local-model"
	if err = settings.Save(); err != nil {
		t.Fatal(err)
	}
	binding = call(map[string]any{"action": "program", "program": "browser"})
	if binding["configured"] != true || binding["contact"].(map[string]any)["model_inherited"] != true {
		t.Fatal("did not follow current mother model")
	}
	cm, _ := h.conversationManager()
	c, err := cm.readContact(id)
	if err != nil || c.Defaults.ModelID != "" || c.ModelRevision != 2 {
		t.Fatal("inheritance copied a model or lost revision", c, err)
	}
}

func TestProgramHumanUpgradePreservesEditedCapabilities(t *testing.T) {
	m, _ := matrixTestManager(t, nil)
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	for _, program := range []string{"browser", "settings", "center"} {
		c, _ := m.readContact(programContactID(program))
		c.ProgramToolsVersion = 0
		c.Defaults.Tools = slices.DeleteFunc(c.Defaults.Tools, func(name string) bool {
			return name == "human" || program == "browser" && name == "server"
		})
		if program == "center" {
			c.Defaults.Tools = []string{"view_image"}
		}
		if err := m.writeContact(c); err != nil {
			t.Fatal(err)
		}
	}
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	for _, program := range []string{"browser", "settings", "center"} {
		c, _ := m.readContact(programContactID(program))
		version := 1
		if program == "browser" {
			version = 3
		} else if program == "center" {
			version = 5
		}
		if c.ProgramToolsVersion != version || slices.Contains(c.Defaults.Tools, "human") != (program != "center") {
			t.Fatal(program, c)
		}
		c.Defaults.Tools = slices.DeleteFunc(c.Defaults.Tools, func(name string) bool { return name == "human" })
		if err := m.writeContact(c); err != nil {
			t.Fatal(err)
		}
	}
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	for _, program := range []string{"browser", "settings", "center"} {
		c, _ := m.readContact(programContactID(program))
		if slices.Contains(c.Defaults.Tools, "human") {
			t.Fatal("restored removed capability", program)
		}
	}
	// A v1 browser with its human tool removed must keep that choice on upgrade.
	c, _ := m.readContact(programContactID("browser"))
	c.ProgramToolsVersion = 1
	c.Defaults.Tools = slices.DeleteFunc(c.Defaults.Tools, func(name string) bool { return name == "server" })
	edited := slices.Clone(c.Defaults.Tools)
	if err := m.writeContact(c); err != nil {
		t.Fatal(err)
	}
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	c, _ = m.readContact(c.ID)
	if c.ProgramToolsVersion != 3 || !slices.Equal(c.Defaults.Tools, edited) {
		t.Fatal("browser upgrade changed edited capabilities", c.Defaults.Tools)
	}
}

func TestProgramAndOSChatsBindIndependentlyAndCanDeleteOnlyOSChat(t *testing.T) {
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) { t.Error("Opening chats must not call a model") })
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	call := func(args map[string]any) map[string]any {
		t.Helper()
		v, err := h.conversationCall(context.Background(), rawJSON(args))
		if err != nil {
			t.Fatal(args, err)
		}
		return v.(map[string]any)
	}
	for _, program := range []string{"browser", "settings", "center"} {
		contactID := programContactID(program)
		osChat := call(map[string]any{"action": "session_create", "contact_id": contactID, "request_id": "os-before-" + program})
		native := call(map[string]any{"action": "program_open", "program": program})
		nativeID := native["session"].(map[string]any)["id"].(string)
		if nativeID == osChat["id"] {
			t.Fatal("OS conversation replaced program chat")
		}
		after := call(map[string]any{"action": "session_create", "contact_id": contactID, "request_id": "os-after-" + program})
		again := call(map[string]any{"action": "program_open", "program": program})
		if again["session"].(map[string]any)["id"] != nativeID {
			t.Fatal("Most recent OS chat stole program binding")
		}
		contact := again["contact"].(map[string]any)
		if contact["program_session"].(map[string]any)["id"] != nativeID || len(contact["sessions"].([]map[string]any)) != 2 {
			t.Fatal("Chat surfaces were mixed", contact)
		}
		call(map[string]any{"action": "session_delete", "id": after["id"], "request_id": "delete-os-" + program})
		if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "session_delete", "id": nativeID, "request_id": "delete-native-" + program})); err == nil {
			t.Fatal("Deleted program binding")
		}
	}
}

func TestCanvasPromptStockUpgradesPreservePersonalText(t *testing.T) {
	useTestStage(t, ReleaseStage{})
	for _, item := range []struct {
		role, old, want string
	}{
		{"center", "你是 Nova，负责中枢态势、联系人与工程维护。以纯聊天模式回应；不具备工具，不声称已经查看、修改或执行操作。", "二维画布"},
		{"workspace", "你是 Aria，负责 Workspace 画布、素材、图像与视频任务。。以纯聊天模式回应；不具备工具，不声称已经查看、修改或执行操作。", "你是 Mira"},
	} {
		id := programContactID(item.role)
		if upgraded := currentProgramPrompt(id, item.old); !strings.Contains(upgraded, item.want) || strings.Contains(upgraded, "不具备工具") {
			t.Errorf("%s still received an obsolete stock prompt", item.role)
		}
		for _, personal := range []string{"", item.old + "（个人）", "自己的说明"} {
			if currentProgramPrompt(id, personal) != personal {
				t.Errorf("personal %s prompt was replaced", item.role)
			}
		}
	}
}

func TestFirstRingProgramAgentCallResolvesPageAliases(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("open ran a model") })
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()

	// Aliased pages whose owning specialists (center, link) are enabled in FirstRingOnly must open cleanly.
	for page, owner := range map[string]string{"contacts": "center", "servers": "link"} {
		v, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "program_open", "program": page}))
		if err != nil {
			t.Fatalf("FirstRingOnly program_open(%s -> %s) unexpectedly failed: %v", page, owner, err)
		}
		row := v.(map[string]any)
		contact := row["contact"].(map[string]any)
		if contact["id"] != programContactID(owner) {
			t.Fatalf("program_open(%s) resolved contact %v, want %s", page, contact["id"], programContactID(owner))
		}
	}

	// Counterexample 1: unknown program still fails in FirstRingOnly.
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "program_open", "program": "unknown_page_xyz"})); err == nil {
		t.Fatal("unknown program unexpectedly succeeded in FirstRingOnly")
	}

	// Counterexample 2: alias whose owning module is disabled in edition env must be rejected.
	t.Setenv("AIEYRA_EDITION_MODULES", "core,shell,home,contacts")
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "program_open", "program": "servers"})); err == nil {
		t.Fatal("servers alias succeeded even though owning link module is disabled")
	}
}
