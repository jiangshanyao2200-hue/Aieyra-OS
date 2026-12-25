package CORE

import (
	"context"
	"encoding/json"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
)

func TestOperationsBoardEdits(t *testing.T) {
	cfg := filepath.Join(t.TempDir(), "config.json")
	call := func(input string, desktop bool, valid bool) string {
		t.Helper()
		b, e := operationsCanvas(context.Background(), cfg, json.RawMessage(input), desktop, func() error { return nil })
		if valid != (e == nil) {
			t.Fatalf("%s %v", input, e)
		}
		return string(rawJSON(b))
	}
	call(`{"action":"read"}`, true, true)
	call(`{"action":"add_project","name":"北店","revision":0}`, false, true)
	call(`{"action":"update_project","project_id":"new-api","name":"北店","revision":1}`, true, false)
	call(`{"action":"add_widget","project_id":"new-api","revision":0,"spec":{"kind":"note","title":"旧","note":"无效"}}`, false, false)
	call(`{"action":"add_widget","project_id":"new-api","revision":1,"spec":{"kind":"trend","title":"周客流","series":[1,3,6],"script":"alert(1)"}}`, false, false)
	call(`{"action":"add_widget","project_id":"new-api","revision":1,"spec":{"kind":"trend","title":"周客流","series":[1,3,6]}}`, false, true)
	call(`{"action":"move_widget","project_id":"new-api","widget_id":"traffic","index":0,"revision":2}`, true, true)
	call(`{"action":"bind_server","project_id":"new-api","server":"private-id","revision":3}`, false, false)
	call(`{"action":"bind_server","project_id":"new-api","server":"private-id","revision":3}`, true, true)
	call(`{"action":"sample","project_id":"new-api","server":"private-id","revision":4,"sample":{"at":1000,"cpu":21,"disk":24,"memory":73}}`, true, true)
	s := call(`{"action":"read"}`, false, true)
	if strings.Contains(s, "private-id") || !strings.Contains(s, "周客流") || !strings.Contains(s, `"cpu":21`) {
		t.Fatal("bad agent projection", s)
	}
	call(`{"action":"remove_project","project_id":"new-api","revision":5}`, false, false)
	call(`{"action":"remove_widget","project_id":"new-api","widget_id":"traffic","revision":5}`, false, true)
	if !strings.Contains(call(`{"action":"read","revision":6}`, true, true), "unchanged") {
		t.Fatal("expected unchanged")
	}
}
func TestOperationsConcurrentEdits(t *testing.T) {
	cfg := filepath.Join(t.TempDir(), "config.json")
	var successes atomic.Int32
	var wg sync.WaitGroup
	for range 8 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, e := operationsCanvas(context.Background(), cfg, rawJSON(map[string]any{"action": "add_project", "name": "新业务", "revision": 0}), true, nil)
			if e == nil {
				successes.Add(1)
			}
		}()
	}
	wg.Wait()
	if successes.Load() != 1 {
		t.Fatalf("accepted %d edits", successes.Load())
	}
	if toolAllowed(WithToolPermissions(context.Background(), []string{"operations_canvas"}), "operations_canvas") {
		t.Fatal("generic context gained access")
	}
}
