package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
)

func TestNaviScopeAndArguments(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	archived := []string{"terminal", "browser", "update_plan", "toolbox", "view_image", "apply_patch"}
	if got := scopedProgramTools("browser", archived); !slices.Equal(got, []string{"browser", "update_plan"}) || archived[0] != "terminal" {
		t.Fatal(got)
	}
	if toolAllowed(WithToolPermissions(context.Background(), archived), "browser") {
		t.Fatal("ordinary agent received browser")
	}
	if !chatProgram("browser") {
		t.Fatal("research browser missing")
	}
	for _, raw := range []string{
		`{"action":"tabs","owner":"other"}`, `{"action":"evaluate","script":"1"}`, `{"action":"open","url":"file:///test"}`,
		`{"action":"click","element_id":"1","tab_id":"a"}`, `{"action":"clear_site_data"}`, `{"action":"upload"}`,
		`{"action":"open","url":"https://u:p@example.invalid/"}`, `{"action":"open","url":"https://example.invalid","profile":"other"}`,
		`{"action":"tabs","Action":"evaluate"}`, `{"action":"fill","revision":"1","tab_id":"a","element_id":"3"}`,
	} {
		if _, _, err := browserArguments(raw); err == nil {
			t.Error(raw)
		}
	}
	for _, raw := range []string{`{"action":"tabs"}`, `{"action":"snapshot","tab_id":"a"}`, `{"action":"fill","tab_id":"a","revision":"b","element_id":"1","value":"Hi"}`, `{"action":"open","url":"https://example.invalid/"}`} {
		if _, _, err := browserArguments(raw); err != nil {
			t.Error(err)
		}
	}
	t.Setenv("AIEYRA_PRODUCT_EDITION", "research")
	t.Setenv("AIEYRA_EDITION_MODULES", "core,shell,home,settings")
	t.Setenv("AIEYRA_EDITION_CAPABILITIES", "")
	if chatProgram("browser") || len(scopedProgramTools("browser", archived)) > 0 {
		t.Fatal("browser leaked into a reduced module set")
	}
}

func TestNaviShellOnlyBridge(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	var requests, visits atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Tools []ToolDefinition
			Input json.RawMessage
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
		}
		var names []string
		for _, d := range body.Tools {
			names = append(names, d.Name)
			if d.Name == "browser" {
				wire, _ := json.Marshal(d.Parameters)
				for _, action := range []string{"plugin_create", "source_read", "source_patch", "source_undo"} {
					if !strings.Contains(string(wire), action) {
						t.Error("missing browser capability", action)
					}
				}
			}
		}
		slices.Sort(names)
		if !slices.Equal(names, []string{"browser", "update_plan", "work_computer"}) {
			t.Error("unexpected tools", names)
		}
		if requests.Add(1) == 1 {
			fixtureAnswer(w, "inspect", "", []any{map[string]any{"type": "function_call", "id": "fc_tabs", "call_id": "tabs_1", "name": "browser", "arguments": `{"action":"tabs"}`}})
			return
		}
		if !strings.Contains(string(body.Input), "OWNED_LOCAL_TAB") {
			t.Errorf("missing tab result: %.380s", body.Input)
		}
		fixtureAnswer(w, "done", "browser verified", nil)
	})
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	bridge := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Owner     string
			Navi      bool
			Task      string `json:"browser_task"`
			Arguments struct{ Action string }
		}
		if json.NewDecoder(r.Body).Decode(&req) != nil || !req.Navi || req.Task == "" || req.Owner != "program/browser" || req.Arguments.Action != "tabs" {
			t.Error("invalid owner or action", req)
		}
		visits.Add(1)
		_, _ = w.Write([]byte(`{"ok":true,"tabs":[{"tab_id":"OWNED_LOCAL_TAB"}]}`))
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
	if _, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "send", "id": id, "request_id": "navi-shell", "message": "Check tabs"})); err != nil {
		t.Fatal(err)
	}
	cm, _ := h.conversationManager()
	finished, err := cm.Wait(context.Background(), cm.owner, id, 15000)
	if err != nil || finished.State != "completed" || requests.Load() != 2 || visits.Load() != 1 {
		t.Fatal(finished.State, finished.Error, err, requests.Load(), visits.Load())
	}
}

func TestNaviHomeDelegation(t *testing.T) {
	checkBrowserDelegation(t, false)
}

// Local Responses fixture. Aria edits an actual disposable project and runs
// its check. Navi is served the resulting title by an isolated bridge.
func TestAriaRepairThenNaviVerification(t *testing.T) {
	checkBrowserDelegation(t, true)
}

func checkBrowserDelegation(t *testing.T, repair bool) {
	t.Helper()
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	var scans, delivered, edits, verified, executorReceipt atomic.Int32
	var pageFile string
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
		}
		var navi, dispatch, executor bool
		for _, d := range body.Tools {
			if d.Name == "browser" {
				navi = true
			}
			if d.Name == "edit_file" {
				executor = true
			}
			if d.Name == "delegate_task" {
				dispatch = strings.Contains(string(rawJSON(d.Parameters)), `"browser"`)
			}
		}
		output := map[string]string{}
		for _, item := range body.Input {
			if item.Output != "" {
				output[item.CallID] = item.Output
			}
		}
		call := func(id, name string, args map[string]any) {
			fixtureAnswer(w, id, "", []any{map[string]any{"type": "function_call", "id": "fc_" + id, "call_id": id, "name": name, "arguments": string(rawJSON(args))}})
		}
		switch {
		case executor && repair:
			if dispatch || navi {
				t.Error("executor received another role's tools")
			}
			switch {
			case output["test-page"] != "":
				if !strings.Contains(output["test-page"], "PAGE_TEST_OK") {
					t.Errorf("missing page test output %.200s", output["test-page"])
				}
				verified.Add(1)
				fixtureAnswer(w, "tested", "ARIA_TEST_PASSED", nil)
			case output["repair"] != "":
				if !strings.Contains(output["repair"], `"ok":true`) {
					t.Errorf("missing edit receipt %.200s", output["repair"])
				}
				call("test-page", "terminal", map[string]any{"action": "exec", "cmd": "node verify.cjs", "description": "Verify the local page title"})
			default:
				edits.Add(1)
				call("repair", "edit_file", map[string]any{"path": "page.html", "old_string": "WRONG_TITLE", "new_string": "LOCAL_BRIDGE_TAB"})
			}
		case navi && dispatch:
			t.Error("recursive delegation")
			fixtureAnswer(w, "bad", "NAVI_FINISH", nil)
		case navi && output["browse"] != "":
			if !strings.Contains(output["browse"], "LOCAL_BRIDGE_TAB") {
				t.Error("missing page evidence")
			}
			fixtureAnswer(w, "page", "BROWSER_OBSERVED_TAB", nil)
		case navi:
			call("browse", "browser", map[string]any{"action": "tabs"})
		case output["collect"] != "":
			if !strings.Contains(output["collect"], "BROWSER_OBSERVED_TAB") {
				t.Errorf("missing result %.240s", output["collect"])
			}
			delivered.Add(1)
			fixtureAnswer(w, "home", "NAVI_FINISH", nil)
		case output["assign"] != "":
			var receipt struct{ Data struct{ Generation int } }
			if json.Unmarshal([]byte(output["assign"]), &receipt) != nil || receipt.Data.Generation == 0 {
				t.Errorf("invalid assignment: %.300s", output["assign"])
				fixtureAnswer(w, "failed", "NAVI_FINISH", nil)
				return
			}
			call("collect", "delegate_task", map[string]any{"action": "program_result", "program": "browser", "generation": receipt.Data.Generation, "timeout_ms": 8000})
		case repair && output["collect-executor"] != "":
			if !strings.Contains(output["collect-executor"], "ARIA_TEST_PASSED") {
				t.Error("missing executor verification")
			}
			executorReceipt.Add(1)
			call("assign", "delegate_task", map[string]any{"action": "program_send", "program": "browser", "request_id": "verify-title", "message": "Check the repaired page title", "reason": "核实网页结果"})
		case repair && output["assign-executor"] != "":
			var receipt struct{ Data struct{ Generation int } }
			if json.Unmarshal([]byte(output["assign-executor"]), &receipt) != nil || receipt.Data.Generation < 1 {
				t.Errorf("invalid executor receipt %.220s", output["assign-executor"])
				fixtureAnswer(w, "failed", "NAVI_FINISH", nil)
				return
			}
			call("collect-executor", "delegate_task", map[string]any{"action": "program_result", "program": "executor", "generation": receipt.Data.Generation, "timeout_ms": 8000})
		case repair && dispatch:
			call("assign-executor", "delegate_task", map[string]any{"action": "program_send", "program": "executor", "request_id": "repair-title", "message": "Fix the title then run node verify.cjs", "reason": "修复测试页"})
		case dispatch:
			call("assign", "delegate_task", map[string]any{"action": "program_send", "program": "browser", "request_id": "test-navi", "brief": "核对当前标签", "message": "Read the current tab", "reason": "用户要求检查浏览器"})
		default:
			fixtureAnswer(w, "idle", "ready", nil)
		}
	})
	h, home := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	if repair {
		cm, err := h.conversationManager()
		if err != nil {
			t.Fatal(err)
		}
		contact, err := cm.readContact(programContactID("executor"))
		if err != nil || contact.Defaults == nil || !strings.HasPrefix(filepath.Clean(contact.Defaults.Workdir), filepath.Clean(dir)+string(os.PathSeparator)) {
			t.Fatal("expected a disposable executor workdir", err)
		}
		work := contact.Defaults.Workdir
		pageFile = filepath.Join(work, "page.html")
		if err := os.WriteFile(pageFile, []byte("<title>WRONG_TITLE</title>\n"), 0600); err != nil {
			t.Fatal(err)
		}
		const verify = `const fs=require("node:fs"); if(fs.readFileSync("page.html","utf8").trim()!=="<title>LOCAL_BRIDGE_TAB</title>")process.exit(1);fs.appendFileSync("checked","1");console.log("PAGE_TEST_OK")`
		if err := os.WriteFile(filepath.Join(work, "verify.cjs"), []byte(verify), 0600); err != nil {
			t.Fatal(err)
		}
	}
	bridge := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		scans.Add(1)
		if repair {
			src, err := os.ReadFile(pageFile)
			if err != nil || executorReceipt.Load() != 1 {
				t.Error("Navi read the page before Aria's receipt", err)
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "tabs": []any{map[string]string{"tab_id": "fixture", "title": string(src)}}})
			return
		}
		_, _ = w.Write([]byte(`{"ok":true,"tabs":[{"tab_id":"LOCAL_BRIDGE_TAB"}]}`))
	}))
	defer bridge.Close()
	if err := h.service.SetBrowserBridge(bridge.URL + "/" + strings.Repeat("a", 64)); err != nil {
		t.Fatal(err)
	}
	if _, err := home.Send("check-navi", "让 Navi 检查浏览器标签"); err != nil {
		t.Fatal(err)
	}
	waitCoreLink(t, "browser assignment", func() bool {
		home.mu.Lock()
		defer home.mu.Unlock()
		for _, m := range home.state.Messages {
			if strings.Contains(m.Text, "NAVI_FINISH") {
				return true
			}
		}
		return false
	})
	if repair {
		count, err := os.ReadFile(filepath.Join(filepath.Dir(pageFile), "checked"))
		if err != nil || string(count) != "1" || edits.Load() != 1 || verified.Load() != 1 || executorReceipt.Load() != 1 {
			t.Fatalf("repair verification runs=%q edits=%d verified=%d receipts=%d err=%v", count, edits.Load(), verified.Load(), executorReceipt.Load(), err)
		}
	}
	// The public board must attribute the delegation to the existing program
	// session. No second "Navi" seat and no private assignment envelope.
	board, boardErr := home.internalLinkBoard()
	if boardErr != nil {
		t.Fatal(boardErr)
	}
	snapshot := board.(map[string]any)
	bound := map[string]string{}
	for _, seat := range snapshot["seats"].([]internalLinkSeat) {
		if seat.Program != "" && seat.Current {
			bound[seat.ID] = seat.Program
		}
	}
	foundAssignment := false
	for _, msg := range snapshot["briefs"].([]internalLinkBrief) {
		if msg.Assignment && bound[msg.Recipient] == "browser" {
			foundAssignment = true
			if !repair && msg.Text != "核对当前标签" {
				t.Fatal("missing public assignment")
			}
		}
	}
	if !foundAssignment {
		t.Fatalf("program binding missing, desks=%d; assignments=%d", len(bound), len(snapshot["briefs"].([]internalLinkBrief)))
	}
	if scans.Load() != 1 || delivered.Load() != 1 {
		t.Fatal(scans.Load(), delivered.Load())
	}
}

func TestNaviReducedModulesKeepDirectWorkTools(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	t.Setenv("AIEYRA_PRODUCT_EDITION", "research")
	t.Setenv("AIEYRA_EDITION_MODULES", "core,shell,home,settings")
	t.Setenv("AIEYRA_EDITION_CAPABILITIES", "")
	m, dir := matrixTestManager(t, nil)
	h, home := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	grants := home.permissions(WorkspaceMatrix)
	if !slices.Contains(grants, "terminal") || !slices.Contains(grants, "edit_file") || !slices.Contains(grants, "apply_patch") || slices.Contains(grants, "browser") {
		t.Fatal(grants)
	}
}
