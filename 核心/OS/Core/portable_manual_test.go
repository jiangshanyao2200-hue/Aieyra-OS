// AI-CHAIN: os.matrix-library -> core.rpc | A catalogue is small without changing an original tool transaction. | workspace | workspace.library
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
)

func TestPortableManualProjection(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected provider") })
	h, _ := openCoreLinkHome(t, m.config, dir)
	p := &portableRun{host: h, manager: m, slot: matrixToken(), who: "Eyra", program: "eyra", scope: "home/test"}
	defer p.finish()
	ctx := context.WithValue(context.Background(), portableKey{}, p)
	d := ToolDefinition{Name: "read_file", Type: "function", Description: "v1_MANUAL_" + strings.Repeat("x", 4096)}
	publish := func() { defs, _ := p.definitions(ctx, []ToolDefinition{d}); p.publish(defs) }
	publish()
	var history []Message
	add := func(action, name string) {
		t.Helper()
		id := fmt.Sprintf("open-%d", len(history))
		c := ToolCall{ID: id, Function: FunctionCall{Name: name, Arguments: string(rawJSON(map[string]any{"action": action, "name": d.Name}))}}
		r := p.toolbox(ctx, c)
		if !r.OK {
			t.Fatal(r.Error)
		}
		var fields map[string]any
		if e := json.Unmarshal(rawJSON(r), &fields); e != nil {
			t.Fatal(e)
		}
		fields["receipt_key"] = "receipt-" + id
		history = append(history, Message{Role: RoleAssistant, ToolCalls: []ToolCall{c}}, Message{Role: RoleTool, ToolCallID: id, Name: name, Content: string(rawJSON(fields))})
	}
	add("open", "use_toolbox")
	first := string(rawJSON(history))
	if !strings.Contains(first, "v1_MANUAL_") || first != string(rawJSON(p.projectManuals(history, false))) {
		t.Fatal("first open must describe the tool")
	}
	add("close", "toolbox")
	add("open", "toolbox")
	opened := string(rawJSON(p.projectManuals(history, false)))
	cached := string(rawJSON(p.projectManuals(history, true)))
	if strings.Count(opened, "v1_MANUAL_") != 1 || strings.Count(cached, "v1_MANUAL_") != 1 || !strings.Contains(cached, "same_as_above") {
		t.Fatal("manual must occur once")
	}
	active := p.projectManuals(history, false)
	if active[1].Content != history[1].Content || !strings.Contains(active[5].Content, "same_as_above") {
		t.Fatal("reopening shifted the first visible manual")
	}
	if cut := p.projectManuals(history[4:], false); cut[1].Content != history[5].Content {
		t.Fatal("compaction left a dangling reference")
	}
	// A handoff can remove the previously referenced receipt.
	narrow := p.projectManuals(history[4:], true)
	if !strings.Contains(narrow[1].Content, "v1_MANUAL_") {
		t.Fatal("dangling manual reference")
	}
	add("close", "use_toolbox")
	if string(rawJSON(p.projectManuals(history, true)[:6])) != cached {
		t.Fatal("invalidated stable cache prefix")
	}
	immutable := string(rawJSON(history))
	closed := string(rawJSON(p.projectManuals(history, false)))
	if strings.Contains(closed, "v1_MANUAL_") || strings.Count(closed, "receipt_key") != 4 || !strings.Contains(closed, "manual_state") || len(closed) >= len(immutable)/3 {
		t.Fatal("closed manuals are consuming context", len(immutable), len(closed))
	}
	t.Logf("two successful open and close pairs: %d original bytes, %d forwarded after close", len(immutable), len(closed))
	if immutable != string(rawJSON(history)) {
		t.Fatal("archive mutated")
	}
	d.Description = "v2_MANUAL_" + strings.Repeat("y", 4096)
	publish()
	add("open", "use_toolbox")
	changed := string(rawJSON(p.projectManuals(history, true)))
	if strings.Count(changed, "v1_MANUAL_") != 1 || strings.Count(changed, "v2_MANUAL_") != 1 {
		t.Fatal("new manual was deduplicated")
	}
	current := string(rawJSON(p.projectManuals(history, false)))
	if strings.Contains(current, "v1_MANUAL_") || strings.Count(current, "v2_MANUAL_") != 1 {
		t.Fatal("a replaced manual survived in the active view")
	}
	delete(p.granted, d.Name)
	if strings.Contains(string(rawJSON(p.projectManuals(history, true))), "_MANUAL_") {
		t.Fatal("disclosed a revoked manual")
	}
}

func TestPortableManualKeepsBusinessReceipts(t *testing.T) {
	p := &portableRun{}
	for _, action := range []string{"list", "call", "open"} {
		c := ToolCall{ID: "k", Function: FunctionCall{Name: "toolbox", Arguments: string(rawJSON(map[string]string{"action": action, "name": "link"}))}}
		data := string(rawJSON(ToolboxResult{OK: action != "open", State: "completed", Data: rawJSON(ToolDefinition{Type: "function", Name: "link", Description: "KEEP_ORIGINAL"})}))
		h := []Message{{Role: RoleAssistant, ToolCalls: []ToolCall{c}}, {Role: RoleTool, ToolCallID: "k", Name: "toolbox", Content: data}}
		if p.projectManuals(h, false)[1].Content != data {
			t.Fatal("changed business response", action)
		}
	}
}
