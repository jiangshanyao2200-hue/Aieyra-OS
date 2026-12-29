package CORE

import (
	"context"
	"encoding/json"
	"github.com/aieyra/aieyra-os/contracts/storage"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestOperationsModuleLifecycle(t *testing.T) {
	cfg := filepath.Join(t.TempDir(), "config.json")
	root, e := opsRoot(cfg)
	if e != nil {
		t.Fatal(e)
	}
	call := func(req string, desktop, pass bool) map[string]any {
		t.Helper()
		v, err := operationsCanvas(context.Background(), cfg, json.RawMessage(req), desktop, func() error { return nil })
		if (err == nil) != pass {
			t.Fatalf("%s: %v", req, err)
		}
		if !pass {
			return nil
		}
		return v.(map[string]any)
	}
	add := `{"action":"add_widget","revision":0,"project_id":"new-api","spec":{"title":"库存","kind":"module","module":{"columns":["品名","余量"],"rows":[["鲜奶","0"],["奶茶","14"]],"html":"<p data-each=\"rows\">{{品名}}<button data-action=\"inc\">+1</button></p>","feed":{"name":"ERP","keys":["sku","qty"],"read":"/v1/items","write":"/adjust"},"actions":[{"id":"inc","op":"add","label":"入库","field":"余量","value":"1"},{"id":"pull","op":"refresh","label":"同步"},{"id":"post","op":"submit","label":"提交"}]}}}`
	res := call(add, false, true)
	id := res["widget_id"].(string)
	w := func() opsWidget {
		b := call(`{"action":"read"}`, true, true)["board"].(*opsBoard)
		return b.Projects[0].Widgets[4]
	}
	original := w()
	if original.Module.Rows[0][1] != "0" || original.Ref == "" {
		t.Fatal("missing snapshot")
	}
	dir, e := opsVersionPath(root, "new-api", id, original.Ref)
	if e != nil {
		t.Fatal(e)
	}
	for _, name := range []string{"module.json", "view.html", "data.json"} {
		if _, e := os.Stat(filepath.Join(dir, name)); e != nil {
			t.Fatal(e)
		}
	}
	if strings.Contains(string(rawJSON(call(`{"action":"read"}`, false, true))), "鲜奶") {
		t.Fatal("row data in discovery")
	}
	receipt := call(`{"action":"read_rows","project_id":"new-api","widget_id":"`+id+`","index":1}`, false, true)
	if receipt["total"] != 2 || receipt["next"] != 2 {
		t.Fatal(receipt)
	}
	change := `{"action":"run_action","project_id":"new-api","widget_id":"` + id + `","revision":1,"action_id":"inc","row":0}`
	call(change, false, true)
	call(change, true, false)
	if v := w(); v.Module.Rows[0][1] != "1" || v.Previous != original.Ref {
		t.Fatal("counter or version failed")
	}
	call(`{"action":"undo_module","project_id":"new-api","widget_id":"`+id+`","revision":2}`, false, true)
	if w().Ref != original.Ref {
		t.Fatal("undo failed")
	}
	call(`{"action":"run_action","project_id":"new-api","widget_id":"`+id+`","revision":3,"action_id":"post","row":1}`, false, true)
	if w().Pending == nil || w().Pending.Row != 1 {
		t.Fatal("missing manual confirmation")
	}
	clear := `{"action":"resolve_action","project_id":"new-api","widget_id":"` + id + `","revision":4,"action_id":"post"}`
	call(clear, false, false)
	call(clear, true, true)
	call(clear, true, false)
	call(`{"action":"replace_rows","project_id":"new-api","widget_id":"`+id+`","revision":5,"rows":[["鲜奶","22"]]}`, true, true)
	if w().Module.Rows[0][1] != "22" {
		t.Fatal("data was not persisted")
	}
	call(`{"action":"add_widget","revision":6,"project_id":"new-api","spec":{"kind":"metric","title":"合计","binding":{"widget_id":"`+id+`","field":"余量","reduce":"sum"}}}`, false, true)
	call(`{"action":"remove_widget","revision":7,"project_id":"new-api","widget_id":"`+id+`"}`, false, false)
	other := call(`{"action":"add_project","name":"另一家店","revision":7}`, false, true)["project_id"].(string)
	call(`{"action":"add_widget","revision":8,"project_id":"`+other+`","spec":{"kind":"metric","title":"合计","binding":{"widget_id":"`+id+`","field":"余量"}}}`, false, false)
	call(`{"action":"read_rows","project_id":"`+other+`","widget_id":"`+id+`"}`, false, false)
	if e := os.WriteFile(filepath.Join(root, "项目", "p-new-api", "区块", "w-"+id, w().Ref, "view.html"), []byte("<b>changed</b>"), 0600); e != nil {
		t.Fatal(e)
	}
	call(`{"action":"read"}`, true, false)
}
func TestOperationsModuleValidation(t *testing.T) {
	for _, html := range []string{`<script>alert(1)</script>`, `<b style="color:red">1</b>`, `<img src="x" />`, `<button data-action="bad">+</button>`, `<div onclick="alert(1)"></div>`, `<div>{{bad}}</div>`, `<div data-each="rows"><div data-each="rows"></div></div>`, `<svg></svg>`} {
		m := opsModule{Columns: []string{"门店"}, HTML: html}
		if m.validate() == nil {
			t.Fatal("unexpected template", html)
		}
	}
	for _, s := range []string{"../other", "//example.org/path", "http://example.org", "/a?token=123", "/v1/../x"} {
		if opsURLPart(s) {
			t.Fatal("invalid endpoint", s)
		}
	}
	if _, err := opsVersionPath(t.TempDir(), "..", "demo", strings.Repeat("a", 64)); err == nil {
		t.Fatal("invalid project")
	}
	for _, m := range []opsModule{{Columns: []string{"token"}}, {Columns: []string{"门店", "门店"}}, {Columns: []string{"门店"}, Rows: [][]string{{"a", "b"}}}, {Columns: []string{"门店"}, Rows: make([][]string, 1001)}} {
		if m.validate() == nil {
			t.Fatal("invalid data")
		}
	}
}
func TestOperationsLegacyReadThroughAndRevoke(t *testing.T) {
	cfg := filepath.Join(t.TempDir(), "config.json")
	old, _ := storage.Root(DataDir(cfg), "operations")
	if err := os.MkdirAll(old, 0700); err != nil {
		t.Fatal(err)
	}
	original := opsDefault()
	original.Revision = 5
	path := filepath.Join(old, opsCanvasFile)
	before := rawJSON(original)
	if e := os.WriteFile(path, before, 0600); e != nil {
		t.Fatal(e)
	}
	req := json.RawMessage(`{"action":"add_project","revision":5,"name":"南店"}`)
	n := 0
	_, err := operationsCanvas(context.Background(), cfg, req, false, func() error {
		n++
		if n == 3 {
			return context.Canceled
		}
		return nil
	})
	if err == nil {
		t.Fatal("revocation ignored")
	}
	if _, err = operationsCanvas(context.Background(), cfg, req, true, nil); err != nil {
		t.Fatal(err)
	}
	if got, e := os.ReadFile(path); e != nil || string(got) != string(before) {
		t.Fatal("legacy data changed")
	}
	b, err := operationsCanvas(context.Background(), cfg, json.RawMessage(`{"action":"read"}`), true, nil)
	if err != nil || b.(map[string]any)["board"].(*opsBoard).Revision != 6 {
		t.Fatal(err)
	}
}

func TestOperationsLegacyModuleCanvasHydratesAndMigratesCleanly(t *testing.T) {
	cfg := filepath.Join(t.TempDir(), "config.json")
	old, _ := storage.Root(DataDir(cfg), "operations")
	if err := os.MkdirAll(old, 0700); err != nil {
		t.Fatal(err)
	}
	mod := &opsModule{
		Columns: []string{"品名", "余量"},
		Rows:    [][]string{{"鲜奶", "8"}},
		HTML:    `<p data-each="rows">{{品名}}: {{余量}}</p>`,
	}
	ref := opsHash(mod)
	modDir, err := opsVersionPath(old, "new-api", "mod-1", ref)
	if err != nil {
		t.Fatal(err)
	}
	if err := opsPublishModule(modDir, mod); err != nil {
		t.Fatal(err)
	}
	board := opsDefault()
	board.Revision = 3
	board.Projects[0].Widgets = append(board.Projects[0].Widgets, opsWidget{
		ID: "mod-1", Title: "库存", Kind: "module", Ref: ref,
	})
	before := rawJSON(board)
	legacyCanvas := filepath.Join(old, opsCanvasFile)
	if err := os.WriteFile(legacyCanvas, before, 0600); err != nil {
		t.Fatal(err)
	}

	// 1) Read legacy canvas containing a custom module widget without modifying legacy dir
	readRes, err := operationsCanvas(context.Background(), cfg, json.RawMessage(`{"action":"read"}`), true, nil)
	if err != nil {
		t.Fatalf("read legacy module canvas failed: %v", err)
	}
	if readRes.(map[string]any)["board"].(*opsBoard).Revision != 3 {
		t.Fatalf("unexpected legacy revision: %#v", readRes)
	}

	// 2) First unrelated edit migrates canvas AND publishes unchanged module into new root
	if _, err := operationsCanvas(context.Background(), cfg, json.RawMessage(`{"action":"add_project","revision":3,"name":"东店"}`), true, nil); err != nil {
		t.Fatalf("first edit migration failed: %v", err)
	}
	if got, e := os.ReadFile(legacyCanvas); e != nil || string(got) != string(before) {
		t.Fatal("legacy canvas was altered during migration")
	}

	// 3) Subsequent read and read_rows from migrated root must succeed cleanly
	afterRead, err := operationsCanvas(context.Background(), cfg, json.RawMessage(`{"action":"read"}`), true, nil)
	if err != nil || afterRead.(map[string]any)["board"].(*opsBoard).Revision != 4 {
		t.Fatalf("post-migration read failed: %v %#v", err, afterRead)
	}
	rowsRes, err := operationsCanvas(context.Background(), cfg, json.RawMessage(`{"action":"read_rows","project_id":"new-api","widget_id":"mod-1","index":0}`), false, func() error { return nil })
	if err != nil || rowsRes.(map[string]any)["total"] != 1 {
		t.Fatalf("post-migration read_rows failed: %v %#v", err, rowsRes)
	}
}
