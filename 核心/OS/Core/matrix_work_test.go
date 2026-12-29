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
)

func TestVeraSharedPreview(t *testing.T) {
	m, err := newMatrixComputer("", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	p := m.state.Projects["默认项目"]
	dir := filepath.Join(m.projectPath(p), "output")
	if err = os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(dir, "index.html")
	if err = os.WriteFile(file, []byte("<title>Aria and Navi</title>"), 0600); err != nil {
		t.Fatal(err)
	}
	v, err := m.sharePreview(context.Background(), p)
	if err != nil {
		t.Fatal(err)
	}
	address := v.(map[string]any)["url"].(string)
	read := func(url string) (string, int) {
		res, err := http.Get(url)
		if err != nil {
			return "", 0
		}
		defer res.Body.Close()
		b, _ := io.ReadAll(res.Body)
		if res.StatusCode == 200 && (!strings.HasPrefix(res.Header.Get("Content-Security-Policy"), "sandbox") || res.Header.Get("Cache-Control") != "private, no-store") {
			t.Fatal("missing preview boundary")
		}
		return string(b), res.StatusCode
	}
	if err = os.WriteFile(file, []byte("do not expose live changes"), 0600); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if data, code := read(address); code != 200 || data != "<title>Aria and Navi</title>" {
			t.Fatal(data, code)
		}
	}
	if _, code := read(address + "2"); code != 404 {
		t.Fatal(code)
	}
	m.previews[p.Owner].close()
	if _, code := read(address); code != 0 {
		t.Fatal("preview was not reclaimed")
	}
}

func TestMatrixPreviewOwnerAndReplacement(t *testing.T) {
	m, err := newMatrixComputer("", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	ctx := context.Background()
	if _, err := m.manage(ctx, pcRequest{Action: "new", Project: "另一项目"}); err != nil {
		t.Fatal(err)
	}
	publish := func(name string) string {
		t.Helper()
		dir := filepath.Join(m.projectPath(m.state.Projects[name]), "output")
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte(name), 0600); err != nil {
			t.Fatal(err)
		}
		result, err := m.manage(ctx, pcRequest{Action: "publish", Project: name})
		if err != nil {
			t.Fatal(err)
		}
		return result.(map[string]any)["url"].(string)
	}
	a := publish("默认项目")
	b := publish("另一项目")
	a2 := publish("默认项目")
	end := func(name, address string) error {
		_, err := m.manage(ctx, pcRequest{Action: "unpublish", Project: name, Confirm: address})
		return err
	}
	for _, stale := range []string{a, b, ""} {
		if end("默认项目", stale) == nil {
			t.Fatal("unconfirmed or stale close accepted")
		}
	}
	first, other := m.state.Projects["默认项目"], m.state.Projects["另一项目"]
	if m.previews[first.Owner].info()["url"] != a2 || m.previews[other.Owner].info()["url"] != b {
		t.Fatal("unrelated share changed")
	}
	if err := end(first.Name, a2); err != nil || m.previews[first.Owner] != nil || m.previews[other.Owner].info()["url"] != b {
		t.Fatal("close must only end the confirmed snapshot", err)
	}
	if err := end(other.Name, b); err != nil || len(m.previews) != 0 {
		t.Fatal("preview was not released", err)
	}
}

func TestVeraProgramGateway(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	var delegated, queried, delivered atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Tools []ToolDefinition
			Input []struct {
				CallID string `json:"call_id"`
				Output string
			}
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
			return
		}
		tools := map[string]bool{}
		for _, d := range body.Tools {
			tools[d.Name] = true
			if d.Name == "delegate_task" && !strings.Contains(string(rawJSON(d.Parameters)), "workstation") {
				t.Error("Vera missing from dispatch schema")
			}
		}
		output := map[string]string{}
		for _, i := range body.Input {
			if i.Output != "" {
				output[i.CallID] = i.Output
			}
		}
		send := func(id, name string, args map[string]any) {
			fixtureAnswer(w, id, "", []any{map[string]any{"type": "function_call", "id": "fc_" + id, "call_id": id, "name": name, "arguments": string(rawJSON(args))}})
		}
		if tools["delegate_task"] {
			if !tools["work_computer"] {
				t.Error("missing Eyra project function")
			}
			if result := output["vera-result"]; result != "" {
				if !strings.Contains(result, "VERA_ACK") {
					t.Errorf("missing specialist result %.320s", result)
				}
				delivered.Add(1)
				fixtureAnswer(w, "home-done", "交接完成", nil)
				return
			}
			if sent := output["vera-send"]; sent != "" {
				var receipt struct{ Data struct{ Generation int } }
				if err := json.Unmarshal([]byte(sent), &receipt); err != nil || receipt.Data.Generation < 1 {
					t.Errorf("Vera dispatch failed %.340s", sent)
					fixtureAnswer(w, "failed", "交接完成", nil)
					return
				}
				send("vera-result", "delegate_task", map[string]any{"action": "program_result", "program": "workstation", "generation": receipt.Data.Generation, "timeout_ms": 12000})
				return
			}
			delegated.Add(1)
			send("vera-send", "delegate_task", map[string]any{"action": "program_send", "program": "workstation", "request_id": "vera-handoff", "reason": "核验项目服务", "message": "列出本机项目状态并回报。"})
			return
		}
		if tools["work_computer"] {
			if tools["terminal"] || tools["use_terminal"] || tools["browser"] || tools["edit_file"] {
				t.Error("leaked grants")
			}
			if proposal := output["vera-propose"]; proposal != "" {
				if !strings.Contains(proposal, "outline") || !strings.Contains(proposal, "digest") {
					t.Errorf("proposal failed %.360s", proposal)
				}
				fixtureAnswer(w, "vera-done", "VERA_ACK", nil)
				return
			}
			if result := output["vera-projects"]; result != "" {
				if !strings.Contains(result, "默认项目") {
					t.Errorf("no real receipt %.420s", result)
				}
				queried.Add(1)
				send("vera-propose", "work_computer", map[string]any{"action": "propose", "project": "默认项目", "draft": sampleMatrixTool()})
				return
			}
			send("vera-projects", "work_computer", map[string]any{"action": "projects"})
			return
		}
		fixtureAnswer(w, "ok", "ready", nil)
	})
	h, home := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]string{"action": "program_open", "program": "workstation"})); err != nil {
		t.Fatal(err)
	}
	if _, err := home.Send("vera-start", "请让 Vera 核对电脑项目。"); err != nil {
		t.Fatal(err)
	}
	waitCoreLink(t, "Vera gateway did not respond", func() bool {
		home.mu.Lock()
		defer home.mu.Unlock()
		for _, message := range home.state.Messages {
			if strings.Contains(message.Text, "交接完成") {
				return true
			}
		}
		return false
	})
	home.mu.Lock()
	homeID := home.state.ID
	home.mu.Unlock()
	pair, err := h.conversationCall(context.Background(), rawJSON(map[string]string{"action": "program", "program": "workstation", "home_session": homeID}))
	if err != nil {
		t.Fatal(err)
	}
	if session, _ := pair.(map[string]any)["session"].(map[string]any); session == nil || session["generation"] == 0 {
		t.Fatal("Vera was not dispatched to the current home")
	}
	if delegated.Load() != 1 || queried.Load() != 1 || delivered.Load() != 1 {
		t.Fatal(delegated.Load(), queried.Load(), delivered.Load())
	}
	response, err := home.computerCall(context.Background(), rawJSON(pcRequest{Action: "ledger", Project: "默认项目"}))
	if err != nil {
		t.Fatal(err)
	}
	var result struct{ Value matrixLedgerPage }
	if err = json.Unmarshal(response.(json.RawMessage), &result); err != nil || len(result.Value.Rows) != 1 {
		t.Fatal(result, err)
	}
	row := result.Value.Rows[0]
	if row.Actor != "Vera" || row.Author != "Vera" || row.TaskID == "" || row.Generation < 1 || row.Action != "propose" || row.Active != "" || row.Revision != 0 {
		t.Fatal(row)
	}
}

func TestMatrixWorkOrinIdentityAndLibraryGrant(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: false, ShellOnly: false})
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		fixtureAnswer(w, "ok", "ready", nil)
	})
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()

	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]string{"action": "program_open", "program": "operations"})); err != nil {
		t.Fatal(err)
	}
	rec := AgentRecord{
		ID:                "orin-test-job",
		Parent:            cm.owner,
		State:             "running",
		Generation:        1,
		ConversationModel: "local-model",
		Spec:              AgentSpec{ProfileID: programContactID("operations"), ModelID: "local-model"},
	}
	cm.mu.Lock()
	cm.jobs[rec.ID] = &agentJob{record: rec}
	cm.mu.Unlock()
	orinCtx := cm.withProgramAgent(context.Background(), rec)
	w, actor, err := matrixWorkCaller(orinCtx)
	if err != nil || w == nil || actor != "Orin" {
		t.Fatalf("matrixWorkCaller(operations) = (w=%v, actor=%q, err=%v), want actor=\"Orin\"", w != nil, actor, err)
	}

	// Tool library: Orin proposes, user verifies & activates granting Orin,
	// Orin sees the tool in catalog, and unknown/duplicate roles stay rejected.
	mc, err := newMatrixComputer("", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer mc.close()
	ctx := context.Background()
	p := mc.state.Projects["默认项目"]
	d := sampleMatrixTool()
	if _, err := mc.library(ctx, p, actor, "propose", matrixToolArgs{Tool: d.ID, Version: d.Version, Draft: &d}); err != nil {
		t.Fatalf("Orin propose failed: %v", err)
	}
	s, err := mc.shelf()
	if err != nil {
		t.Fatal(err)
	}
	hash := s.Versions[d.ID][d.Version]
	if hash == "" {
		t.Fatal("proposed tool hash missing")
	}
	asset, err := mc.asset(s, d.ID, d.Version)
	if err != nil || asset.Author != "Orin" {
		t.Fatalf("expected proposed asset Author=\"Orin\", got asset=%+v err=%v", asset, err)
	}
	s.Verified[hash] = "2026-12-25T00:00:00Z"
	if err := mc.saveShelf(s); err != nil {
		t.Fatal(err)
	}
	if _, err := mc.library(ctx, p, "用户", "activate", matrixToolArgs{Tool: d.ID, Version: d.Version, Roles: []string{"Orin"}}); err != nil {
		t.Fatalf("activate for Orin failed: %v", err)
	}
	// Counterexamples: unknown or duplicate roles must still be rejected.
	if _, err := mc.library(ctx, p, "用户", "activate", matrixToolArgs{Tool: d.ID, Version: d.Version, GrantRevision: 1, Roles: []string{"UnknownRole"}}); err == nil {
		t.Fatal("expected unknown role to be rejected")
	}
	if _, err := mc.library(ctx, p, "用户", "activate", matrixToolArgs{Tool: d.ID, Version: d.Version, GrantRevision: 1, Roles: []string{"Orin", "Orin"}}); err == nil {
		t.Fatal("expected duplicate role to be rejected")
	}
	cat, err := mc.library(ctx, p, "Orin", "catalog", matrixToolArgs{})
	if err != nil || !strings.Contains(string(rawJSON(cat)), d.ID) {
		t.Fatalf("expected Orin catalog to include %s, got cat=%v err=%v", d.ID, cat, err)
	}
	// Non-empty actor enables user interrupt handoff epoch increment.
	before := mc.workEpoch(p.Name)
	cancelled := false
	mc.cancelMu.Lock()
	mc.active = "op-orin"
	mc.actor = actor
	mc.project = p.Name
	mc.cancel = func() { cancelled = true }
	mc.cancelMu.Unlock()
	if !mc.interrupt("op-orin") || !cancelled {
		t.Fatal("expected interrupt to cancel active Orin operation")
	}
	if after := mc.workEpoch(p.Name); after <= before {
		t.Fatalf("expected interrupt with actor=%q to advance workEpoch (%d -> %d)", actor, before, after)
	}
}

func TestMatrixPreviewCloseBeforeTimerAndRejectsOversizedOutput(t *testing.T) {
	// Closing a matrixPreview before timer initialization must not nil-dereference.
	(&matrixPreview{server: &http.Server{}}).close()

	m, err := newMatrixComputer("", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer m.close()
	p := m.state.Projects["默认项目"]
	dir := filepath.Join(m.projectPath(p), "output")
	if err = os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(dir, "index.html")
	if err = os.WriteFile(file, make([]byte, (2<<20)+16), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err = m.sharePreview(context.Background(), p); err == nil {
		t.Fatal("oversized index.html preview should be rejected by matrixReadFile")
	}
	if err = os.WriteFile(file, []byte("<!doctype html><title>ok</title>"), 0600); err != nil {
		t.Fatal(err)
	}
	v, err := m.sharePreview(context.Background(), p)
	if err != nil || v == nil {
		t.Fatalf("valid index.html preview failed: %v", err)
	}
	// Immediate replacement and teardown must not race with TTL timer.
	if _, err = m.sharePreview(context.Background(), p); err != nil {
		t.Fatalf("replacing preview failed: %v", err)
	}
	m.close()
}
