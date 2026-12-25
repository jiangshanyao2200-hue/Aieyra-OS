// AI-CHAIN: os.matrix-library -> core.rpc | Exercise the actual Home tools in a temporary profile. | eyra | eyra.chat
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
)

func TestMatrixHomeFreshSituation(t *testing.T) {
	old := Message{Role: RoleUser, Name: "aieyra_situation", ContextObservation: true, Content: "old"}
	live := old
	live.Content = "new"
	stable := Message{Role: RoleSystem, Name: "pac_memory", ContextObservation: true, Content: "stable"}
	h := []Message{{Role: RoleUser, Content: "question"}, stable, old, {Role: RoleAssistant, Content: "answer"}}
	for _, cached := range []bool{true, false} {
		v := eyraDialogueHistory(h, true, "fixture", cached)
		if strings.Contains(string(rawJSON(v.messages)), "old") || v.archiveCut(len(v.messages)-1) != 3 || v.archiveCut(len(v.messages)) != 4 {
			t.Fatal("archive mapping or stale observation", cached, v)
		}
		for _, now := range []Message{old, live} {
			u := eyraContextUpdate(true, cached, h, []Message{stable, now})
			if len(u.Messages) != 1 || u.Messages[0].Content != now.Content || len(u.forArchive(true).Messages) != 0 {
				t.Fatal("snapshot missing, duplicated or stored", cached, u)
			}
		}
		if u := eyraContextUpdate(true, cached, h, []Message{stable}); len(u.Messages) > 0 {
			t.Fatal("removed status replayed", cached, u)
		}
	}
	if u := eyraContextUpdate(true, true, nil, []Message{stable, live}); !slices.EqualFunc(u.forArchive(true).Messages, []Message{stable}, func(a, b Message) bool { return a.Content == b.Content }) || len(u.Messages) != 2 {
		t.Fatal("stable history lost", u)
	}
}

func TestMatrixHomePriorReceipts(t *testing.T) {
	input := Message{Role: RoleUser, Content: "check"}
	large := strings.Repeat("old-program-status ", 512)
	call := Message{Role: RoleAssistant, ResponseID: "r1", ToolCalls: []ToolCall{
		{ID: "read", Function: FunctionCall{Name: "toolbox", Arguments: `{"action":"call","name":"programs","arguments":{"action":"modules"}}`}},
		{ID: "write", Function: FunctionCall{Name: "toolbox", Arguments: `{"action":"call","name":"members","arguments":{"action":"group_create"}}`}},
	}}
	h := []Message{input, call,
		{Role: RoleTool, Name: "toolbox", ToolCallID: "read", Content: string(rawJSON(ToolboxResult{OK: true, Data: rawJSON(large), Output: "stale text"}))},
		{Role: RoleTool, Name: "toolbox", ToolCallID: "write", Content: `{"ok":true,"data":{"id":"group-id"}}`},
		{Role: RoleUser, Name: "memory_surface", ContextObservation: true, Content: "from-archive"},
	}
	for _, cache := range []bool{false, true} {
		fresh := eyraDialogueHistory(h, true, "fixture", cache)
		if !strings.Contains(fresh.messages[2].Content, large) {
			t.Fatal("stripped current result")
		}
		next := append(slices.Clone(h), Message{Role: RoleUser, Content: "next", Name: ""}, Message{Role: RoleUser, Name: "aieyra_situation", Content: "user-authored"})
		past := eyraDialogueHistory(next, true, "fixture", cache)
		body := string(rawJSON(past.messages))
		if strings.Contains(body, "old-program-status") || strings.Contains(body, "stale text") || strings.Contains(body, "from-archive") ||
			!strings.Contains(body, "r1:read") || !strings.Contains(body, "user-authored") || !strings.Contains(body, "group-id") || !strings.Contains(h[2].Content, large) {
			t.Fatalf("receipt reduction, cache=%v %.320s", cache, body)
		}
		t.Logf("cache=%v synthetic module receipt bytes %d -> %d", cache, len(fresh.messages[2].Content), len(past.messages[2].Content))
	}
}

func TestMatrixHomeProfileBudget(t *testing.T) {
	p := pacSnapshot{Profile: []memoryRow{{"title": "oversize", "content": strings.Repeat("夜", 1800)}, {"title": "short-preference", "content": "简洁"}}}
	small := renderPACProfile(p, 750)
	if !strings.Contains(small, "short-preference") || strings.Contains(small, "oversize") || !strings.Contains(small, `"has_more":true`) || EstimateMessages([]Message{{Role: RoleUser, Content: small}}) > 750 {
		t.Fatalf("budget ignored %.250s", small)
	}
}

func TestMatrixHomeMemoryToggleAcrossTurns(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	const marker = "fixture_memory_turn_572"
	var turns atomic.Int32
	m, dir := memoryTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body json.RawMessage
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
		}
		n := turns.Add(1)
		got := strings.Count(string(body), marker)
		if n == 2 && got != 0 || n != 2 && got != 1 {
			t.Errorf("turn %d preference copies %d", n, got)
		}
		fixtureAnswer(w, fmt.Sprint("memory", n), "done", nil)
	})
	sessionExperienceModels(t, m)
	h, home := openCoreLinkHome(t, m.config, dir)
	if _, err := memoryResult(home.memory(context.Background(), map[string]any{"action": "record", "kind": "preference", "title": "format", "content": marker})); err != nil {
		t.Fatal(err)
	}
	contextTestTurn(t, home, "hello")
	for i, enabled := range []bool{false, true} {
		s, err := Load(m.config)
		if err != nil {
			t.Fatal(err)
		}
		s.MemoryEnabled = enabled
		if err := s.Save(); err != nil {
			t.Fatal(err)
		}
		if i == 1 {
			h.Close()
			_, home = openCoreLinkHome(t, m.config, dir)
		}
		contextTestTurn(t, home, fmt.Sprint("hello again ", i))
	}
	if turns.Load() != 3 {
		t.Fatal(turns.Load())
	}
}

func TestMatrixHomePortableToolboxPrefix(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	var turns atomic.Int32
	var prefix string
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var req struct{ Input []json.RawMessage }
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Error(err)
			return
		}
		n := turns.Add(1)
		menu, situation := -1, -1
		receipts := 0
		for i, item := range req.Input {
			var row struct {
				Type, Output string
				CallID       string `json:"call_id"`
			}
			if err := json.Unmarshal(item, &row); err != nil {
				t.Error(err)
				return
			}
			if row.Type == "function_call_output" {
				receipts++
				if row.CallID != fmt.Sprint("call_", receipts) || !strings.Contains(row.Output, "\"ok\":true") {
					t.Errorf("bad receipt %d on request %d", receipts, n)
				}
			}
			if strings.Contains(string(item), "section: os_toolbox") {
				if menu >= 0 {
					t.Errorf("duplicate menu on request %d", n)
				}
				menu = i
			}
			if strings.Contains(string(item), "section: aieyra_situation") {
				situation = i
			}
		}
		if receipts != min(int(n)-1, 2) {
			t.Errorf("request %d has %d receipts", n, receipts)
		}
		if menu < 1 || situation != len(req.Input)-1 {
			t.Errorf("request %d menu %d, situation %d of %d", n, menu, situation, len(req.Input))
		} else if n == 1 {
			prefix = string(rawJSON(req.Input[:menu+1]))
		} else if string(rawJSON(req.Input[:menu+1])) != prefix {
			t.Errorf("os_toolbox moved or changed after glob_files on request %d at item %d", n, menu)
		}
		if n == 4 && !strings.Contains(string(rawJSON(req.Input)), "Continue the same fixture") {
			t.Error("missing follow-up user message")
		}
		if n < 3 {
			fixtureAnswer(w, fmt.Sprint("glob", n), "", []any{map[string]any{"type": "function_call", "name": "glob_files", "id": fmt.Sprint("fc_", n), "call_id": fmt.Sprint("call_", n), "arguments": "{\"pattern\":\"*\"}"}})
			return
		}
		fixtureAnswer(w, "done", "done", nil)
	})
	sessionExperienceModels(t, m)
	_, home := openCoreLinkHome(t, m.config, dir)
	contextTestTurn(t, home, "List the fixture files twice")
	if turns.Load() != 3 {
		t.Fatal("incomplete tool turn", turns.Load())
	}
	contextTestTurn(t, home, "Continue the same fixture")
	if turns.Load() != 4 {
		t.Fatal("incomplete exchanges", turns.Load())
	}
}

func TestHomePortableToolboxChanges(t *testing.T) {
	user := Message{Role: RoleUser, Content: "question"}
	menu := Message{Role: RoleSystem, Name: "os_toolbox", Content: "open", ContextObservation: true}
	now := Message{Role: RoleUser, Name: "aieyra_situation", Content: "new", ContextObservation: true}
	call := Message{Role: RoleAssistant, ToolCalls: []ToolCall{{ID: "id"}}}
	receipt := Message{Role: RoleTool, ToolCallID: "id", Content: "ok"}
	changed := menu
	changed.Content = "reduced"
	other := Message{Role: RoleUser, Content: "another"}
	hint := Message{Role: RoleUser, Name: "narration_123456789abc", Content: "progress"}
	for _, test := range []struct {
		name        string
		input, want []Message
	}{
		{"stable", []Message{user, call, receipt, menu, now}, []Message{user, menu, call, receipt, now}},
		{"changed", []Message{user, call, receipt, changed, now}, nil},
		{"reminder", []Message{user, call, receipt, hint, menu, now}, []Message{user, menu, call, receipt, hint, now}},
		{"removed", []Message{user, call, receipt, now}, nil},
		{"new input", []Message{user, call, receipt, other, menu, now}, nil},
		{"switched", []Message{other, call, receipt, menu, now}, nil},
	} {
		t.Run(test.name, func(t *testing.T) {
			var p homeToolboxPosition
			p.place([]Message{user, menu, now})
			if test.want == nil {
				test.want = slices.Clone(test.input)
			}
			p.place(test.input)
			if string(rawJSON(test.input)) != string(rawJSON(test.want)) {
				t.Fatal("wrong live observation or placement", test.input)
			}
		})
	}
}

func TestMatrixHomeOffice(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	var turns atomic.Int32
	var person string
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		n := int(turns.Add(1))
		var b struct {
			Tools []ToolDefinition
			Input []struct {
				Type, Output string
				CallID       string `json:"call_id"`
				Content      json.RawMessage
			}
		}
		if err := json.NewDecoder(r.Body).Decode(&b); err != nil {
			t.Error(err)
			return
		}
		schema := string(rawJSON(b.Tools))
		if !strings.Contains(schema, "use_toolbox") || !strings.Contains(schema, "delegate_task") || strings.Contains(schema, "center_lab") {
			t.Errorf("invalid home grants at %d", n)
		}
		if cnt := strings.Count(string(rawJSON(b.Input)), "section: aieyra_situation"); cnt != 1 {
			t.Errorf("situation count %d on turn %d", cnt, n)
		}
		previous := ""
		for _, item := range b.Input {
			if item.CallID == fmt.Sprint("call_", n-1) && item.Type == "function_call_output" {
				previous = item.Output
			}
		}
		if n > 1 && !strings.Contains(previous, `"ok":true`) {
			t.Errorf("turn %d receipt %.480s", n, previous)
			fixtureAnswer(w, "stop", "failed", nil)
			return
		}
		if n == 3 || n == 4 {
			var out struct{ Data struct{ ID string } }
			if json.Unmarshal([]byte(previous), &out) != nil || out.Data.ID == "" || person != "" && person != out.Data.ID {
				t.Errorf("contact receipt %.440s", previous)
			}
			person = out.Data.ID
		}
		if n == 8 && (!strings.Contains(previous, "iris_canvas") || strings.Contains(previous, "center_doctor")) {
			t.Errorf("catalogue query %.380s", previous)
		}
		if n == 10 && !strings.Contains(previous, `"enabled":false`) {
			t.Errorf("memory disabled %.300s", previous)
		}
		input := []string{
			`{"action":"open","name":"members"}`,
			`{"action":"call","name":"members","arguments":{"action":"contact_create","name":"云朵","reason":"chat","request_id":"chat"}}`,
			`{"action":"call","name":"members","arguments":{"action":"contact_create","name":"云朵","reason":"chat","request_id":"chat"}}`,
			`{"action":"call","name":"members","arguments":{"action":"contact_create","name":"索引员","toolsMode":"custom","tools":["read_file"],"reason":"read","request_id":"reader"}}`,
			fmt.Sprintf(`{"action":"call","name":"members","arguments":{"action":"group_create","name":"读书会","members":[%q],"reason":"group","request_id":"book"}}`, person),
			`{"action":"open","name":"programs"}`,
			`{"action":"call","name":"programs","arguments":{"action":"catalog","query":"iris"}}`,
			`{"action":"open","name":"journal"}`,
			`{"action":"call","name":"journal","arguments":{"action":"status"}}`,
		}
		if n > len(input) {
			fixtureAnswer(w, "done", "done", nil)
			return
		}
		fixtureAnswer(w, fmt.Sprint("r", n), "", []any{map[string]any{"type": "function_call", "name": "use_toolbox", "id": fmt.Sprint("fc_", n), "call_id": fmt.Sprint("call_", n), "arguments": input[n-1]}})
	})
	sessionExperienceModels(t, m)
	h, home := openCoreLinkHome(t, m.config, dir)
	contextTestTurn(t, home, "Test member and department tools")
	if turns.Load() != 10 {
		t.Fatal("unfinished turn", turns.Load())
	}
	h.Close()
	next, _ := openCoreLinkHome(t, m.config, dir)
	cm, err := next.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	contacts, err := cm.listContacts()
	if err != nil {
		t.Fatal(err)
	}
	count := 0
	for _, row := range contacts {
		tools, _ := row["tool_grants"].([]string)
		switch row["name"] {
		case "云朵":
			if len(tools) != 0 || row["toolsMode"] != "none" {
				t.Fatal("privileged chat", tools)
			}
			count++
		case "索引员":
			if !slices.Equal(tools, []string{"read_file"}) {
				t.Fatal("unexpected grants", tools)
			}
			count++
		}
	}
	groups, err := cm.listGroups()
	if count != 2 || err != nil || !slices.ContainsFunc(groups, func(g map[string]any) bool { return g["name"] == "读书会" }) {
		t.Fatal("missing or repeated contacts/group", count, len(groups), err)
	}
}

func TestMatrixHomeJournal(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := memoryTestManager(t, func(w http.ResponseWriter, r *http.Request) { t.Error("journal started model") })
	h, home := openCoreLinkHome(t, m.config, dir)
	ctx := context.Background()
	entry := rawJSON(map[string]any{"action": "record", "kind": "diary", "request_id": "day-one", "title": "星图", "content": "fixtureorion 绘制星图"})
	if _, err := home.eyraJournal(ctx, entry); err == nil {
		t.Fatal("unchecked edit")
	}
	for i := 0; i < 2; i++ {
		c := &contextCompaction{last: &CompactionState{State: "completed", Purpose: "memory_edit", RequestID: "boundary"}, editReady: "boundary"}
		edit := context.WithValue(ctx, contextCompactionKey{}, c)
		edit = context.WithValue(edit, compactBoundaryKey{}, true)
		edit = context.WithValue(edit, memoryEditHistoryKey{}, []Message{})
		rec, err := home.eyraJournal(edit, entry)
		if err != nil || i == 1 && !strings.Contains(string(rawJSON(rec)), "replayed") {
			t.Fatal("write or replay", err, rec)
		}
	}
	h.Close()
	_, home = openCoreLinkHome(t, m.config, dir)
	for _, action := range []string{"diaries", "lookup", "surface"} {
		found, err := home.eyraJournal(ctx, rawJSON(map[string]any{"action": action, "query": "fixtureorion"}))
		if err != nil || !strings.Contains(string(rawJSON(found)), "fixtureorion") {
			t.Fatal("missing recall", action, err, found)
		}
	}
	found, err := home.eyraJournal(ctx, rawJSON(map[string]any{"action": "calendar"}))
	if body := string(rawJSON(found)); err != nil || !strings.Contains(body, "星图") || strings.Contains(body, "fixtureorion") {
		t.Fatal("expected only heading", found, err)
	}
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	for _, enabled := range []bool{false, true} {
		s.MemoryEnabled = enabled
		if err := s.Save(); err != nil {
			t.Fatal(err)
		}
		status, err := home.eyraJournal(ctx, rawJSON(map[string]any{"action": "status"}))
		if err != nil || status.(map[string]any)["enabled"] != enabled {
			t.Fatal("stale switch", status, err)
		}
		if _, err := home.eyraJournal(ctx, rawJSON(map[string]any{"action": "calendar"})); (err == nil) != enabled {
			t.Fatal("calendar after toggle", enabled, err)
		}
	}
	for _, action := range []string{"forget", "transcript_append", "dream_write", "deep_search"} {
		if _, err := home.eyraJournal(ctx, rawJSON(map[string]any{"action": action})); err == nil {
			t.Fatal("internal action", action)
		}
	}
}
