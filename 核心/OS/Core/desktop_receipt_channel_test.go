// AI-CHAIN: core.rpc -> hub.desktop-host | Distinguish local tool failures from community publishing.
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
)

func TestDesktopReceiptChannelAndReconnection(t *testing.T) {
	for _, tc := range []struct{ channel, label string }{
		{"desktop", "桌面"}, {"center", "中枢"}, {"center_lab", "中枢实验室"}, {"server", "服务器"}, {"link", "Link"}, {"apps", "应用"}, {"updates", "更新"}, {"community", "分享"},
	} {
		t.Run(tc.channel, func(t *testing.T) {
			s := &SettingsService{}
			invoke := func(ctx context.Context, args json.RawMessage) (json.RawMessage, error) {
				if tc.channel == "community" {
					return s.Community(ctx, args)
				}
				return s.CallTool(ctx, tc.channel, "synthetic-session", args)
			}
			verify := func(stage string, e error) {
				t.Helper()
				if e == nil || !strings.Contains(e.Error(), tc.label) || tc.channel != "community" && (strings.Contains(e.Error(), "分享") || strings.Contains(e.Error(), "登录") || strings.Contains(e.Error(), "发布后")) {
					t.Errorf("%s received wrong advice: %v", stage, e)
					return
				}
				if tc.channel != "community" {
					if need := map[string]string{"cancelled": "已取消", "deadline": "超时", "unavailable": "HTTP 503", "malformed": "响应无效"}[stage]; need != "" && !strings.Contains(e.Error(), need) {
						t.Errorf("%s incorrect cause %v", stage, e)
					}
				}
			}
			raw := json.RawMessage(`{"action":"overview"}`)
			ctx := context.Background()
			_, e := invoke(ctx, raw)
			verify("disconnected", e)
			var hits atomic.Int32
			bridge := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				var q struct {
					Action  string
					Session string `json:"session_id"`
				}
				if err := json.NewDecoder(r.Body).Decode(&q); err != nil {
					t.Error(err)
				}
				if tc.channel == "community" {
					if q.Action != "overview" || q.Session != "" {
						t.Error("community route changed")
					}
				} else if q.Action != "_"+tc.channel || q.Session != "synthetic-session" {
					t.Error("desktop route changed")
				}
				switch hits.Add(1) {
				case 1:
					w.WriteHeader(503)
					fmt.Fprint(w, `{"ok":false}`)
				case 2:
					fmt.Fprint(w, "{")
				default:
					fmt.Fprint(w, `{"ok":true,"receipt":"local-verified"}`)
				}
			}))
			defer bridge.Close()
			if e = s.SetCommunityBridge(bridge.URL + "/" + strings.Repeat("b", 64)); e != nil {
				t.Fatal(e)
			}
			_, e = invoke(ctx, rawJSON(map[string]any{"action": "overview", "fixture": strings.Repeat("a", 65537)}))
			verify("over limit", e)
			cancelled, stop := context.WithCancel(ctx)
			stop()
			_, e = invoke(cancelled, raw)
			verify("cancelled", e)
			if tc.channel == "community" && e != nil && !strings.Contains(e.Error(), "原提交编号") {
				t.Error("lost non-replay advice")
			}
			if tc.channel != "community" {
				deadline, cancel := context.WithTimeout(ctx, 0)
				_, e = invoke(deadline, raw)
				cancel()
				verify("deadline", e)
			}
			for _, stage := range []string{"unavailable", "malformed"} {
				_, e = invoke(ctx, raw)
				verify(stage, e)
			}
			got, e := invoke(ctx, raw)
			if e != nil || !strings.Contains(string(got), "local-verified") || hits.Load() != 3 {
				t.Fatalf("lost receipt or silently repeated, hits=%d err=%v", hits.Load(), e)
			}
		})
	}
}
