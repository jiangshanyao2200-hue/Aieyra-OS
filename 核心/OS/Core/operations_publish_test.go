package CORE

// AI-CHAIN: operations.canvas -> core.rpc | No platform or live user data in these fixtures.
import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestOperationsPublishProjectFiles(t *testing.T) {
	cfg := filepath.Join(t.TempDir(), "config.json")
	root, e := opsRoot(cfg)
	if e != nil {
		t.Fatal(e)
	}
	draft := filepath.Join(root, "项目", "p-new-api", "开发", "d-stock")
	if e = os.MkdirAll(draft, 0700); e != nil {
		t.Fatal(e)
	}
	put := func(name, s string) {
		t.Helper()
		if e := os.WriteFile(filepath.Join(draft, name), []byte(s), 0600); e != nil {
			t.Fatal(e)
		}
	}
	put("module.json", `{"columns":["门店","库存"]}`)
	put("view.html", `<p>{{sum:库存}}</p>`)
	put("data.json", `[["南店","5"],["北店","7"]]`)
	req := map[string]any{"action": "publish_module", "revision": 0, "project_id": "new-api", "draft": "stock", "name": "门店库存", "include_rows": true}
	run := func(want, desktop, allowed bool) map[string]any {
		t.Helper()
		grants := []string{"operations_canvas"}
		if allowed {
			grants = append(grants, "read_file")
		}
		ctx := WithToolPermissions(context.Background(), grants)
		v, e := operationsCanvas(ctx, cfg, json.RawMessage(rawJSON(req)), desktop, func() error { return nil })
		if (e == nil) != want {
			t.Fatalf("%v expected %t, got %v", req, want, e)
		}
		if !want {
			return nil
		}
		return v.(map[string]any)
	}
	run(false, true, true)
	run(false, false, false)
	req["draft"] = "../stock"
	run(false, false, true)
	req["draft"] = "stock"
	created := run(true, false, true)
	if created["project_dir"] != "p-new-api" {
		t.Fatal(created)
	}
	req["widget_id"] = created["widget_id"]
	put("data.json", `[["滞后数据","99"]]`)
	put("view.html", `<b>合计 {{sum:库存}}</b>`)
	req["include_rows"] = false
	run(false, false, true)
	req["revision"] = 1
	run(true, false, true)
	req["revision"] = 2
	put("view.html", `<script>alert(1)</script>`)
	run(false, false, true)
	req = map[string]any{"action": "read"}
	state := run(true, true, true)["board"].(*opsBoard)
	widget := state.Projects[0].Widgets[4]
	if state.Revision != 2 || widget.Previous == "" || len(widget.Module.Rows) != 2 || widget.Module.Rows[0][1] != "5" || widget.Module.HTML != "<b>合计 {{sum:库存}}</b>" {
		t.Fatal(widget)
	}
}
