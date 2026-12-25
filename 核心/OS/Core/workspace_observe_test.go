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
