package CORE

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func linkFixture(scope, from, to string, index int) linkBrief {
	request := fmt.Sprintf("brief-%d", index)
	return linkBrief{ID: portableHash(scope, from, request), From: from, To: to, Request: request, Brief: "核对入口", Delivered: time.Unix(int64(100+index), 0).UTC().Format(time.RFC3339Nano), State: "delivered", Task: "task-id"}
}
func TestPortableInboxOwnershipAndPaging(t *testing.T) {
	const scope = "home/paired"
	var rows []linkBrief
	for i := 0; i < 45; i++ {
		r := linkFixture(scope, "Eyra", "Vera", i)
		if i%3 == 2 {
			r.State = "completed"
			r.Result = "done"
			r.Completed = r.Delivered
		}
		rows = append(rows, r)
	}
	wrong := linkFixture(scope, "Vera", "Eyra", 85)
	rows = append(rows, wrong)
	if _, err := scopedBriefs(rawJSON(rows), scope); err != nil {
		t.Fatal(err)
	}
	first, err := inboxPage(rows, "Vera", portableArgs{State: "delivered"})
	if err != nil || len(first) != 16 || first[0].Request != "brief-43" {
		t.Fatal(err, len(first))
	}
	id := first[15].ID
	for i, r := range rows {
		if r.ID == id {
			rows[i].State = "completed"
			rows[i].Completed = r.Delivered
			rows[i].Result = "checked"
		}
	}
	rows = append(rows, linkFixture(scope, "Eyra", "Vera", 95))
	next, err := inboxPage(rows, "Vera", portableArgs{State: "delivered", Delivery: id})
	if err != nil || len(next) != 14 || next[len(next)-1].Request != "brief-0" {
		t.Fatal("older work lost", err, len(next))
	}
	for _, a := range []portableArgs{{State: "unknown"}, {Delivery: wrong.ID}, {Delivery: "made-up"}} {
		if _, err := inboxPage(rows, "Vera", a); err == nil {
			t.Fatal(a)
		}
	}
	// The first pending brief remains an actionable status pointer even under a
	// very small model budget. Its free text is not promoted to an instruction.
	h := []Message{{Role: RoleUser, Content: "查简报"}, {Role: RoleAssistant, Provider: "old"}, {Role: RoleTool, Name: "toolbox", Content: string(rawJSON(map[string]any{"ok": true, "data": first}))}, {Role: RoleUser, Content: "下一轮"}}
	v, _ := switchHistory(h, "new")
	text := string(rawJSON(minimumDialogue(v, handoverSizes[2])))
	for _, r := range first {
		if !strings.Contains(text, r.ID) {
			t.Fatal("lost delivery", r.Request)
		}
	}
	if strings.Contains(text, "核对入口") || !strings.Contains(text, "task-id") {
		t.Fatal(text)
	}
}
func TestPortableDamagedInboxesStayReadOnly(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model call") })
	h, _ := openCoreLinkHome(t, m.config, dir)
	const scope = "home/read-only"
	p := &portableRun{host: h, program: "eyra", scope: scope, manager: m}
	file := filepath.Join(PrivatePaths(m.config).Programs, "link", "briefs", portableHash(scope)+".json")
	if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
		t.Fatal(err)
	}
	r := linkFixture(scope, "Eyra", "Vera", 1)
	foreign := linkFixture("home/elsewhere", "Eyra", "Vera", 1)
	bad := r
	bad.State = "completed"
	future := string(rawJSON([]linkBrief{r}))
	future = strings.Replace(future, "[{", `[{"future":true,`, 1)
	for _, d := range []string{"null", "[{", future, string(rawJSON([]linkBrief{r, r})), string(rawJSON([]linkBrief{foreign})), string(rawJSON([]linkBrief{bad}))} {
		if e := os.WriteFile(file, []byte(d), 0600); e != nil {
			t.Fatal(e)
		}
		for _, a := range []portableArgs{{Action: "send", To: "Vera", Brief: "new", Request: "new"}, {Action: "inbox"}, {Action: "status", Delivery: r.ID}} {
			if _, e := p.deliver(context.Background(), a); !errors.Is(e, errLinkLedger) {
				t.Fatalf("unexpected read or mutation %s %v", a.Action, e)
			}
		}
		if raw, e := os.ReadFile(file); e != nil || string(raw) != d {
			t.Fatal("replacement after invalid receipt", e)
		}
	}
}
