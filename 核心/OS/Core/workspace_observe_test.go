package CORE

import (
	"encoding/json"
	"go/ast"
	"go/parser"
	"go/token"
	"strconv"
	"strings"
	"testing"
)

func TestDesktopWorkspaceCatalog(t *testing.T) {
	c := workspaceDescribe(map[string]any{"actions": []string{"matrix.send"}}, &Workspace{})
	rows := c["schemas"].(map[string]any)
	file, err := parser.ParseFile(token.NewFileSet(), "workspace_host.go", nil, 0)
	if err != nil {
		t.Fatal(err)
	}
	// Only the direct dispatch in Workspace.Call serves requests. In
	// particular, a terminal rejection cannot stand in for a missing case.
	found := map[string]bool{}
	for _, decl := range file.Decls {
		fn, ok := decl.(*ast.FuncDecl)
		if !ok || fn.Recv == nil || fn.Name.Name != "Call" {
			continue
		}
		receiver, _ := fn.Recv.List[0].Type.(*ast.StarExpr)
		if receiver == nil || !isIdentifier(receiver.X, "Workspace") {
			continue
		}
		for _, statement := range fn.Body.List {
			sw, ok := statement.(*ast.SwitchStmt)
			if !ok || !isIdentifier(sw.Tag, "action") {
				continue
			}
			for _, branch := range sw.Body.List {
				for _, expr := range branch.(*ast.CaseClause).List {
					literal, ok := expr.(*ast.BasicLit)
					if !ok {
						t.Fatalf("unresolved workspace action %T", expr)
					}
					id, err := strconv.Unquote(literal.Value)
					if err != nil {
						t.Fatalf("unexpected workspace action %s", literal.Value)
					}
					// Matrix actions use the base catalog, outside workspaceDescribe.
					if strings.HasPrefix(id, "matrix.") {
						continue
					}
					if !strings.HasPrefix(id, "workspace.") || found[id] {
						t.Fatalf("unrecognized or duplicate workspace action %s", id)
					}
					found[id] = true
				}
			}
		}
	}
	if len(found) == 0 {
		t.Fatal("no Workspace.Call dispatcher")
	}
	for key := range found {
		if rows[key] == nil {
			t.Error("missing", key)
		}
	}
	for key, r := range rows {
		if !found[key] {
			t.Error("no dispatch", key)
		}
		action := r.(map[string]any)
		for _, name := range action["required"].([]string) {
			if action["properties"].(map[string]any)[name] == nil {
				t.Error(key, name)
			}
		}
	}
}

func isIdentifier(expr ast.Expr, name string) bool {
	id, ok := expr.(*ast.Ident)
	return ok && id.Name == name
}

func TestOperationsCatalogTracksHostAndRequest(t *testing.T) {
	const action = "workspace.operations"
	for _, tc := range []struct {
		name     string
		mode     HostMode
		terminal bool
		visible  bool
	}{
		{"desktop", HostOS, false, true},
		{"legacy", HostLegacy, false, true},
		{"terminal", HostOS, true, false},
		{"cli", HostCLI, false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			w := &Workspace{host: &WorkspaceHost{mode: tc.mode, terminal: tc.terminal}}
			c := workspaceDescribe(map[string]any{"actions": []string{}}, w)
			row, exists := c["schemas"].(map[string]any)[action].(map[string]any)
			listed := false
			for _, name := range c["actions"].([]string) {
				listed = listed || name == action
			}
			if listed != tc.visible || exists != tc.visible {
				t.Fatalf("listed=%v schema=%v want %v", listed, exists, tc.visible)
			}
			if !exists {
				return
			}
			if fields := row["required"].([]string); len(fields) != 1 || fields[0] != "action" {
				t.Fatalf("required fields %v", fields)
			}
			props := row["properties"].(map[string]any)
			for field, kind := range map[string]string{"action": "string", "revision": "integer", "project_id": "string", "spec": "object"} {
				if prop, ok := props[field].(map[string]any); !ok || prop["type"] != kind {
					t.Errorf("%s schema %v, want %s", field, prop, kind)
				}
			}
		})
	}
}

func TestDesktopTurnUsagePage(t *testing.T) {
	cached := 7
	rows := []AgentUsage{{Input: 8, Reported: true}, {Input: 10, Cached: &cached, Reported: true, Host: "private-domain", SourceID: "private-id"}}
	data := turnUsagePage(rows, 0, 1)
	if data["before"] != 1 || data["total"] != 2 || len(data["turns"].([]map[string]any)) != 1 {
		t.Fatal(data)
	}
	b, _ := json.Marshal(data)
	if strings.Contains(string(b), "private-") || !strings.Contains(string(b), "cache_prefix") || !strings.Contains(string(b), `"cached_tokens":7`) {
		t.Fatal(string(b))
	}
}

func TestTurnUsagePageSensingSemanticsAndPrivacy(t *testing.T) {
	cached := 400
	estCached := 100
	connMS := int64(25)
	fbMS := int64(140)
	feMS := int64(190)
	textMS := int64(240)
	rows := []AgentUsage{
		{
			Request: 1, Kind: "model:retry:http_503", At: "2026-12-26T10:00:01Z",
			Host: "private-retry-host", SourceID: "private-src-1", Model: "private-model-1",
			Attempt: 1, DurationMS: 210,
		},
		{
			Request: 2, Kind: "model", At: "2026-12-26T10:00:02Z",
			Outcome: "succeeded", Attempt: 2, UsageStatus: "reported", Reported: true,
			Input: 1000, Output: 120, Cached: &cached, DurationMS: 1400,
			Timing: &AgentRequestTiming{QueueMS: 4, PrepareMS: 3, ConnectionMS: &connMS, FirstByteMS: &fbMS, FirstEventMS: &feMS, TextMS: &textMS},
		},
		{
			Request: 3, Kind: "model", At: "2026-12-26T10:00:03Z",
			Outcome: "stream_error", ErrorCategory: "unexpected_eof", Attempt: 1, PartialOutput: true,
			UsageStatus: "estimated", Estimated: true, Input: 600, Output: 35, Cached: &estCached, DurationMS: 950,
		},
		{
			Request: 4, Kind: "model", At: "2026-12-26T10:00:04Z",
			Outcome: "failed", ErrorCategory: "auth_error", HTTPStatus: 401, Attempt: 1,
			UsageStatus: "unknown", Input: 0, Output: 0, DurationMS: 120,
		},
		{
			Request: 5, Kind: "model", At: "2026-12-26T10:00:05Z",
			Outcome: "cancelled", ErrorCategory: "https://user:pass@evil.test/v1?key=sk-secret999",
			Attempt: 1, UsageStatus: "unknown", DurationMS: 80,
		},
		{
			Request: 6, Kind: "model", At: "2026-12-26T10:00:06Z",
			DurationMS: 50,
		},
		{
			Kind: "deepseek_search", ServiceRequests: 1, At: "2026-12-26T10:00:07Z",
		},
	}

	// Paginated slice (limit=2) must still report full-session outcomes & usage_status_counts.
	paged := turnUsagePage(rows, 0, 2)
	outcomes, ok := paged["outcomes"].(map[string]int)
	if !ok {
		t.Fatalf("missing top-level outcomes summary: %#v", paged["outcomes"])
	}
	if outcomes["retried"] != 1 || outcomes["succeeded"] != 1 || outcomes["stream_error"] != 1 || outcomes["failed"] != 1 || outcomes["cancelled"] != 1 || outcomes["unknown"] != 1 {
		t.Fatalf("unexpected outcomes counts: %#v", outcomes)
	}
	usageCounts, ok := paged["usage_status_counts"].(map[string]int)
	if !ok {
		t.Fatalf("missing top-level usage_status_counts: %#v", paged["usage_status_counts"])
	}
	if usageCounts["reported"] != 1 || usageCounts["estimated"] != 1 || usageCounts["unknown"] != 4 {
		t.Fatalf("unexpected usage_status_counts: %#v", usageCounts)
	}

	// Full slice check for per-turn semantics, null unknown tokens, timing, and privacy.
	full := turnUsagePage(rows, 0, 10)
	turns := full["turns"].([]map[string]any)
	if len(turns) != 7 {
		t.Fatalf("expected 7 turns, got %d", len(turns))
	}

	// Turn 0: legacy retry row derives retried + http_503 + 503 + unknown null tokens
	if turns[0]["outcome"] != "retried" || turns[0]["error_category"] != "http_503" || turns[0]["http_status"] != 503 || turns[0]["usage_status"] != "unknown" {
		t.Fatalf("turn 0 retry derivation failed: %#v", turns[0])
	}
	if turns[0]["input_tokens"] != nil || turns[0]["output_tokens"] != nil {
		t.Fatalf("turn 0 unknown usage must emit nil tokens, got in=%v out=%v", turns[0]["input_tokens"], turns[0]["output_tokens"])
	}

	// Turn 1: reported success with TTFT timing & cached
	if turns[1]["outcome"] != "succeeded" || turns[1]["usage_status"] != "reported" || turns[1]["input_tokens"] != 1000 || turns[1]["output_tokens"] != 120 || turns[1]["attempt"] != 2 {
		t.Fatalf("turn 1 reported success mismatch: %#v", turns[1])
	}
	timing, ok := turns[1]["timing"].(*AgentRequestTiming)
	if !ok || timing == nil || timing.FirstByteMS == nil || *timing.FirstByteMS != 140 || timing.FirstEventMS == nil || *timing.FirstEventMS != 190 {
		t.Fatalf("turn 1 timing missing or wrong: %#v", turns[1]["timing"])
	}

	// Turn 2: stream_error with partial_output + estimated usage (cached must be nil for non-reported!)
	if turns[2]["outcome"] != "stream_error" || turns[2]["error_category"] != "unexpected_eof" || turns[2]["partial_output"] != true || turns[2]["usage_status"] != "estimated" || turns[2]["input_tokens"] != 600 || turns[2]["cached_tokens"] != nil {
		t.Fatalf("turn 2 stream_error mismatch: %#v", turns[2])
	}

	// Turn 3: HTTP 401 failure with unknown usage -> nil tokens, never 0!
	if turns[3]["outcome"] != "failed" || turns[3]["http_status"] != 401 || turns[3]["error_category"] != "auth_error" || turns[3]["usage_status"] != "unknown" || turns[3]["input_tokens"] != nil || turns[3]["output_tokens"] != nil {
		t.Fatalf("turn 3 401 failure mismatch: %#v", turns[3])
	}

	// Turn 4: cancelled with hostile error_category -> scrubbed/dropped!
	if turns[4]["outcome"] != "cancelled" || turns[4]["error_category"] != "" || turns[4]["input_tokens"] != nil {
		t.Fatalf("turn 4 cancelled/sanitized mismatch: %#v", turns[4])
	}

	// Turn 5: legacy blank row -> outcome=unknown, usage_status=unknown, nil tokens
	if turns[5]["outcome"] != "unknown" || turns[5]["usage_status"] != "unknown" || turns[5]["input_tokens"] != nil || turns[5]["output_tokens"] != nil {
		t.Fatalf("turn 5 legacy unknown mismatch: %#v", turns[5])
	}

	raw, err := json.Marshal(full)
	if err != nil {
		t.Fatal(err)
	}
	text := string(raw)
	for _, secret := range []string{"private-retry-host", "private-src-1", "private-model-1", "evil.test", "sk-secret999", "user:pass"} {
		if strings.Contains(text, secret) {
			t.Fatalf("turnUsagePage leaked private value %q in %s", secret, text)
		}
	}
}

func TestDescribeAgentActivity(t *testing.T) {
	for _, w := range []*Workspace{nil, {}} {
		base := func() map[string]any { return map[string]any{"actions": []string{"agents.activity"}} }
		full := workspaceDescribe(base(), w)
		count := 0
		for _, action := range full["actions"].([]string) {
			if action == "agents.activity" {
				count++
			}
		}
		if count != 1 {
			t.Fatalf("activity listed %d times", count)
		}
		query := json.RawMessage(`{"action":"agents.activity"}`)
		lazy, err := workspaceDescribeWithArgs(base(), w, query)
		if err != nil {
			t.Fatal(err)
		}
		for _, desc := range []map[string]any{lazy, full} {
			schema := desc["schemas"].(map[string]any)["agents.activity"].(map[string]any)
			required := schema["required"].([]string)
			fields := schema["properties"].(map[string]any)
			if len(required) != 1 || required[0] != "id" || len(fields) != 5 {
				t.Fatalf("activity arguments: %v", schema)
			}
			for _, key := range []string{"id", "task_id"} {
				if fields[key].(map[string]any)["type"] != "string" {
					t.Fatal(key)
				}
			}
			for _, key := range []string{"since", "before", "limit"} {
				prop := fields[key].(map[string]any)
				if prop["type"] != "integer" || prop["minimum"] != 0 {
					t.Fatal(key)
				}
			}
			limit := fields["limit"].(map[string]any)
			if limit["maximum"] != 400 || limit["default"] != 120 {
				t.Fatalf("activity limit: %v", limit)
			}
		}
		absent, err := workspaceDescribeWithArgs(map[string]any{"actions": []string{}}, w, query)
		if err != nil || absent["schemas"].(map[string]any)["agents.activity"] != nil {
			t.Fatalf("unmounted activity exposed: %v", err)
		}
	}
}

func TestDescribeCompactAndLazySchema(t *testing.T) {
	makeBase := func() map[string]any {
		return map[string]any{
			"version":        1,
			"actions":        []string{"matrix.status", "matrix.send", "settings"},
			"tool_manual":    strings.Repeat("manual ", 400),
			"factory_manual": strings.Repeat("factory ", 400),
			"scope":          "this Matrix session",
		}
	}
	full, err := workspaceDescribeWithArgs(makeBase(), &Workspace{}, nil)
	if err != nil {
		t.Fatal(err)
	}
	compact, err := workspaceDescribeWithArgs(makeBase(), &Workspace{}, json.RawMessage(`{"compact":true}`))
	if err != nil {
		t.Fatal(err)
	}
	fullBytes, _ := json.Marshal(full)
	compactBytes, _ := json.Marshal(compact)
	if compact["mode"] != "compact" {
		t.Fatalf("expected compact mode, got %v", compact["mode"])
	}
	if _, hasSchemas := compact["schemas"]; hasSchemas {
		t.Fatalf("compact describe should omit full schemas map")
	}
	if len(compactBytes)*5 > len(fullBytes) {
		t.Fatalf("expected >80%% payload reduction: full=%d compact=%d", len(fullBytes), len(compactBytes))
	}
	single, err := workspaceDescribeWithArgs(makeBase(), &Workspace{}, json.RawMessage(`{"action":"workspace.turn_usage"}`))
	if err != nil {
		t.Fatal(err)
	}
	if single["mode"] != "schema" {
		t.Fatalf("expected schema mode, got %v", single["mode"])
	}
	matched := single["schemas"].(map[string]any)
	if matched["workspace.turn_usage"] == nil {
		t.Fatalf("missing requested schema workspace.turn_usage")
	}
	if len(matched) != 1 {
		t.Fatalf("expected exactly 1 schema, got %d", len(matched))
	}
	withMissing, err := workspaceDescribeWithArgs(makeBase(), &Workspace{}, json.RawMessage(`{"actions":["workspace.snapshot","no.such.action"]}`))
	if err != nil {
		t.Fatal(err)
	}
	missing := withMissing["missing"].([]string)
	if len(missing) != 1 || missing[0] != "no.such.action" {
		t.Fatalf("unexpected missing list: %v", missing)
	}
}
