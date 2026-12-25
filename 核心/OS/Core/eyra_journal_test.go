// AI-CHAIN: os.matrix-library -> core.compact | Home journal uses real portable tools and synthetic model responses. | eyra | eyra.chat
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
)

func TestMatrixHomeJournalMerge(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	var turns, summaries atomic.Int32
	var children []string
	var previous int64
	m, dir := memoryTestManager(t, func(rw http.ResponseWriter, r *http.Request) {
		var req struct {
			Input []struct {
				Type, Output string
				Content      json.RawMessage
			}
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Error(err)
		}
		input := string(rawJSON(req.Input))
		if strings.Contains(input, "【工作上下文封存】") {
			summaries.Add(1)
			fixtureAnswer(rw, "summary", "已检查 A 和 B，保留 C 待核，准备核对版本。", nil)
			return
		}
		n := turns.Add(1)
		var last string
		for _, item := range req.Input {
			if item.Type == "function_call_output" {
				last = item.Output
			}
		}
		command := map[string]any{"action": "call", "name": "journal"}
		var items []any
		switch n {
		case 1:
			if !strings.Contains(input, "当前项目摘要较多") {
				t.Error("missing journal hint")
			}
			command["action"] = "open"
		case 2:
			items = append(items, map[string]any{"type": "message", "id": "progress", "role": "assistant", "status": "completed", "content": []any{map[string]any{"type": "output_text", "text": strings.Repeat("已核实的阶段进展；", 2000)}}})
			command["arguments"] = map[string]any{"action": "prepare"}
		case 3:
			command["arguments"] = map[string]any{"action": "roots"}
		case 4:
			var receipt struct {
				Data struct {
					Version int64
					Roots   []struct{ ID string }
				}
			}
			if err := json.Unmarshal([]byte(last), &receipt); err != nil || receipt.Data.Version <= previous || len(receipt.Data.Roots) < 2 {
				t.Errorf("directory after prepare %.390s", last)
			}
			command["arguments"] = map[string]any{"action": "merge", "expected_version": receipt.Data.Version, "children": children, "title": "AB", "content": "A 和 B 已核对，C 待核。", "request_id": "ab", "keywords": "fixture"}
		default:
			if !strings.Contains(last, "A 和 B 已核对") || !strings.Contains(last, `"ok":true`) {
				t.Errorf("merge receipt %.380s", last)
			}
			fixtureAnswer(rw, "done", "整理完成", nil)
			return
		}
		items = append(items, map[string]any{"type": "function_call", "id": fmt.Sprint("fc_", n), "call_id": fmt.Sprint("call_", n), "name": "use_toolbox", "arguments": string(rawJSON(command))})
		fixtureAnswer(rw, fmt.Sprint("r", n), "", items)
	})
	sessionExperienceModels(t, m)
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	setTestProfileCompact(s, 0)
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}
	_, home := openCoreLinkHome(t, m.config, dir)
	ctx := context.Background()
	history := []Message{{Role: RoleUser, Content: "A"}, {Role: RoleAssistant, Content: "A已核"}, {Role: RoleUser, Content: "B"}, {Role: RoleAssistant, Content: "B已核"}}
	for i := 0; i < 2; i++ {
		id, err := home.sealPAC(ctx, "historic", history, i*2, i*2+2, "旧阶段", strings.Repeat("阶段核验结果保留；", 1500), "阶段 核验")
		if err != nil {
			t.Fatal(err)
		}
		children = append(children, id)
	}
	snap, err := home.readPAC(ctx)
	if err != nil || !snap.MergeRecommended {
		t.Fatal("test fixture", err)
	}
	previous = snap.Version
	contextTestTurn(t, home, "请整理旧阶段，保留待核 C")
	after, err := home.readPAC(ctx)
	if err != nil || len(after.Packets) != 2 || turns.Load() != 5 || summaries.Load() != 1 {
		t.Fatal(len(after.Packets), turns.Load(), summaries.Load(), err)
	}
	for _, id := range children {
		if _, err := memoryResult(home.memory(ctx, map[string]any{"action": "pac_original", "id": id})); err != nil {
			t.Fatal(err)
		}
	}
}

func TestMatrixHomeJournalShortTurn(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	var turns, summaries atomic.Int32
	m, dir := memoryTestManager(t, func(rw http.ResponseWriter, r *http.Request) {
		var req struct {
			Input []struct {
				Type, Output string
				Content      json.RawMessage
			}
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Error(err)
		}
		if strings.Contains(string(rawJSON(req.Input)), "【工作上下文封存】") {
			summaries.Add(1)
			fixtureAnswer(rw, "summary", "用户希望记住本次偏好", nil)
			return
		}
		n := turns.Add(1)
		command := map[string]any{"action": "call", "name": "journal"}
		switch n {
		case 1:
			command["action"] = "open"
		case 2:
			command["arguments"] = map[string]any{"action": "prepare"}
		case 3:
			if !strings.Contains(string(rawJSON(req.Input)), "薄荷绿") {
				t.Error("user input lost")
			}
			command["arguments"] = map[string]any{"action": "record", "kind": "preference", "title": "配色", "content": "薄荷绿", "request_id": "pref"}
		default:
			last := ""
			for _, item := range req.Input {
				if item.Type == "function_call_output" {
					last = item.Output
				}
			}
			if !strings.Contains(last, "薄荷绿") || !strings.Contains(last, "\"ok\":true") {
				t.Errorf("record %.365s", last)
			}
			fixtureAnswer(rw, "done", "记忆核对完成", nil)
			return
		}
		fixtureAnswer(rw, fmt.Sprint("r", n), "", []any{map[string]any{"type": "function_call", "id": fmt.Sprint("fc_", n), "call_id": fmt.Sprint("call_", n), "name": "use_toolbox", "arguments": string(rawJSON(command))}})
	})
	sessionExperienceModels(t, m)
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	setTestProfileCompact(s, 0)
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}
	_, home := openCoreLinkHome(t, m.config, dir)
	contextTestTurn(t, home, "请记住我喜欢薄荷绿")
	snap, err := home.readPAC(context.Background())
	if err != nil || len(snap.Packets) != 1 || turns.Load() != 4 || summaries.Load() != 0 {
		t.Fatal(len(snap.Packets), turns.Load(), summaries.Load(), err)
	}
}

func TestMatrixHomeJournalRevision(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := memoryTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model call") })
	_, w := openCoreLinkHome(t, m.config, dir)
	ctx := context.Background()
	prepare := func(extra ...Message) context.Context {
		c := &contextCompaction{last: &CompactionState{State: "completed", Purpose: "memory_edit", RequestID: "test"}, editReady: "test"}
		edit := context.WithValue(ctx, contextCompactionKey{}, c)
		edit = context.WithValue(edit, compactBoundaryKey{}, true)
		return context.WithValue(edit, memoryEditHistoryKey{}, extra)
	}
	v, err := w.eyraJournal(prepare(), rawJSON(memoryRow{"action": "record", "kind": "fact", "request_id": "add-pref", "title": "主题", "content": "薄荷绿"}))
	var reply struct {
		Record struct {
			ID, Content string
			Revision    int64
		}
	}
	if err != nil || json.Unmarshal(rawJSON(v), &reply) != nil || reply.Record.ID == "" {
		t.Fatal("record", err, v)
	}
	id := reply.Record.ID
	change := rawJSON(memoryRow{"action": "update", "request_id": "revise-pref", "id": id, "expected_revision": reply.Record.Revision, "content": "深绿"})
	if _, err = w.eyraJournal(prepare(Message{Role: RoleUser, Content: "取消修改"}), change); err == nil {
		t.Fatal("ignored interruption")
	}
	once := prepare()
	v, err = w.eyraJournal(once, change)
	if err != nil || json.Unmarshal(rawJSON(v), &reply) != nil || reply.Record.Content != "深绿" || reply.Record.Revision != 2 {
		t.Fatal("update", err, v)
	}
	if _, err = w.eyraJournal(prepare(), change); err == nil {
		t.Fatal("accepted stale revision")
	}
	forget := rawJSON(memoryRow{"action": "forget", "request_id": "forget-pref", "id": id, "expected_revision": 2})
	if _, err = w.eyraJournal(once, forget); err == nil {
		t.Fatal("reused permission")
	}
	if _, err = w.eyraJournal(prepare(), forget); err != nil {
		t.Fatal("forget", err)
	}
	if _, err = w.eyraJournal(ctx, rawJSON(memoryRow{"action": "read", "id": id})); err == nil {
		t.Fatal("entry still readable")
	}
	other, err := memoryResult(w.memory(ctx, memoryRow{"action": "record", "kind": "fact", "title": "资料", "content": "其他来源", "source": "另一角色"}))
	if err != nil || json.Unmarshal(rawJSON(other), &reply) != nil || reply.Record.ID == id {
		t.Fatal("other fixture", err)
	}
	if _, err = w.eyraJournal(prepare(), rawJSON(memoryRow{"action": "forget", "request_id": "wrong-owner", "id": reply.Record.ID, "expected_revision": reply.Record.Revision})); err == nil {
		t.Fatal("foreign source")
	}
}
