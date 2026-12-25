// AI-CHAIN: workspace.artist -> core.rpc | A create receipt never crosses a project, key or role. | partners | partners.navigation
package CORE

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"testing"
)

func TestPortableDrawingMember(t *testing.T) {
	dir, proj := t.TempDir(), "proj-cliff"
	file := filepath.Join(dir, artistFile)
	init := portableArgs{Action: "create", Request: "create/1", Name: "墨青", Description: "绘画", Prompt: "深蓝海面", Domain: "image"}
	status := portableArgs{Action: "status", Request: "create/1"}
	if _, err := registerDrawingMember(dir, proj, true, status); err == nil {
		t.Fatal("missing")
	}
	if _, err := os.Stat(file); !os.IsNotExist(err) {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	results := make(chan map[string]any, 6)
	for i := 0; i < cap(results); i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			result, e := registerDrawingMember(dir, proj, true, init)
			if e != nil {
				t.Error(e)
				return
			}
			results <- result.(map[string]any)
		}()
	}
	wg.Wait()
	close(results)
	n := 0
	for row := range results {
		if row["created"] == true {
			n++
		}
		if row["name"] != init.Name || row["request_id"] != init.Request || row["id"] != canvasArtist || row["project_id"] != proj || strings.Contains(string(rawJSON(row)), init.Prompt) {
			t.Fatal(row)
		}
	}
	if n != 1 {
		t.Fatal("created", n)
	}
	unknown := portableArgs{Action: "status", Request: "other"}
	if _, e := registerDrawingMember(dir, proj, false, unknown); e == nil {
		t.Fatal("queried another request")
	}
	retry := init
	retry.Prompt = "different"
	if _, e := registerDrawingMember(dir, proj, true, retry); e == nil {
		t.Fatal("template changed")
	}
	retry.Request = "other"
	if _, e := registerDrawingMember(dir, proj, true, retry); e == nil {
		t.Fatal("profile replaced")
	}
	alias := portableArgs{Request: "other", Action: "create"}
	result, e := registerDrawingMember(dir, proj, false, alias)
	if e != nil || result.(map[string]any)["reused"] != true || result.(map[string]any)["enabled"] != false {
		t.Fatal(e, result)
	}
	before, _ := os.ReadFile(file)
	for _, arg := range []portableArgs{unknown, status, init, alias} {
		r, e := registerDrawingMember(dir, proj, false, arg)
		if e != nil || r.(map[string]any)["request_id"] != arg.Request || r.(map[string]any)["enabled"] != false {
			t.Fatal(e, r)
		}
	}
	row, e := readDrawingRegistration(dir, proj)
	if e != nil || row.Template != init.Prompt || len(row.Receipts) != 2 {
		t.Fatal(e, row)
	}
	if _, err := registerDrawingMember(dir, "proj-someone", true, init); err == nil {
		t.Fatal("wrong owner")
	}
	after, _ := os.ReadFile(file)
	if !bytes.Equal(before, after) {
		t.Fatal("changed original")
	}
}

func TestPortableDrawingMigration(t *testing.T) {
	dir, project := t.TempDir(), "proj-from-032"
	legacy := map[string]any{"project_id": project, "id": canvasArtist, "kind": "canvas_expert", "domain": "image", "request_id": "seed", "name": "绘图专家"}
	file := filepath.Join(dir, artistFile)
	write := func(v []byte) {
		t.Helper()
		if err := os.WriteFile(file, v, 0600); err != nil {
			t.Fatal(err)
		}
	}
	write(rawJSON(legacy))
	request := portableArgs{Action: "create", Request: "seed"}
	if _, err := registerDrawingMember(dir, project, false, request); err != nil {
		t.Fatal(err)
	}
	request.Request = "other"
	if _, err := registerDrawingMember(dir, project, false, request); err != nil {
		t.Fatal(err)
	}
	row, e := readDrawingRegistration(dir, project)
	if e != nil || row.Request != "seed" || len(row.Receipts) != 2 {
		t.Fatal(e, row)
	}
	legacy["schema"] = 90
	for _, data := range [][]byte{rawJSON(legacy), []byte("{"), []byte("null"), []byte("{}"), []byte("")} {
		write(data)
		if _, err := registerDrawingMember(dir, project, false, request); err == nil {
			t.Fatal("damaged profile")
		}
		after, _ := os.ReadFile(file)
		if !bytes.Equal(data, after) {
			t.Fatal("overwritten")
		}
	}
}

func TestPortableMemberProjects(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) { t.Error("network") })
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	a, b := "proj-mist", "proj-summer"
	path := filepath.Join(PrivatePaths(h.config).Programs, "workspace", "projects.json")
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, rawJSON(map[string]any{"version": 1, "projects": []map[string]string{{"id": a}, {"id": b}}}), 0600); err != nil {
		t.Fatal(err)
	}
	p := &portableRun{host: h, program: "workspace", scope: "project/" + a, who: "Mira", record: AgentRecord{Spec: AgentSpec{Kind: "conversation", RequestID: "program/workspace/pair/" + a, ProfileID: programContactID("workspace")}}}
	request := portableArgs{Action: "create", Request: "map-2026", Name: "岚", Description: "专注绘图", Prompt: "水墨", Domain: "image"}
	ctx := context.Background()
	if _, err := p.member(ctx, request); err == nil {
		t.Fatal("Code reached the retired artist registration path")
	}
	// Build a pre-split registration directly to verify legacy reads and scope.
	if _, err := p.drawingMember(request); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{a, b} {
		value, err := canvasImageOptions(h.config, id)
		if err != nil {
			t.Fatal(err)
		}
		var view struct {
			Expert *drawingProfile
			Owner  canvasImageOwner
		}
		if json.Unmarshal(rawJSON(value), &view) != nil || view.Owner.ProjectID != id {
			t.Fatal("data")
		}
		if id == a && (view.Expert == nil || view.Expert.Name != "岚" || view.Expert.Template != "水墨") || id == b && view.Expert != nil {
			t.Fatal("wrong expert", id, view)
		}
	}
	p.scope = "project/" + b
	if _, err := p.drawingMember(request); err == nil {
		t.Fatal("wrong project")
	}
	p.record.Spec.RequestID = "program/workspace/pair/" + b
	request.Action = "status"
	if _, err := p.drawingMember(request); err == nil {
		t.Fatal("foreign receipt")
	}
	request.Action = "create"
	request.Domain = "music"
	if _, err := p.drawingMember(request); err == nil {
		t.Fatal("other domain")
	}
	request.Domain = "image"
	request.ToolsMode = "all"
	if _, err := p.drawingMember(request); err == nil {
		t.Fatal("expanded permissions")
	}
	request.ToolsMode = ""
	request.Prompt = strings.Repeat("墨", 2401)
	if _, err := p.drawingMember(request); err == nil {
		t.Fatal("too long")
	}
}

func TestPortableVeraDigest(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) { t.Error("unexpected provider") })
	sessionExperienceModels(t, m)
	h, home := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	contacts, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	home.mu.Lock()
	id := home.state.ID
	home.mu.Unlock()
	p := &portableRun{host: h, manager: contacts, who: "Vera", program: "workstation", scope: "home/" + id, record: AgentRecord{Spec: AgentSpec{Kind: "conversation", RequestID: "program/workstation/pair/" + id, ProfileID: programContactID("workstation")}}}
	tools := []string{"link", "read_file"}
	arg := portableArgs{Action: "create", Request: "a/b", Name: "水墨", Description: "水墨构图", ToolsMode: "custom", Tools: &tools}
	r, e := p.member(ctx, arg)
	if e != nil {
		t.Fatal(e)
	}
	member := r.(map[string]any)["id"].(string)
	check := func(a portableArgs) {
		t.Helper()
		r, e := p.member(ctx, a)
		if e != nil || r.(map[string]any)["id"] != member || r.(map[string]any)["reused"] != true {
			t.Fatal(e, r)
		}
	}
	slices.Reverse(tools)
	check(arg)
	wrong := arg
	wrong.Description = "另一份介绍"
	if _, e := p.member(ctx, wrong); e == nil {
		t.Fatal("description changed")
	}
	reduced := []string{"read_file", "toolbox"}
	wrong = arg
	wrong.Tools = &reduced
	if _, e := p.member(ctx, wrong); e == nil {
		t.Fatal("link removed")
	}
	wrong = arg
	wrong.Request = "missing"
	wrong.Action = "status"
	if _, e := p.member(ctx, wrong); e == nil {
		t.Fatal("false status")
	}
	name := "手动改名"
	if _, e := contacts.updateContact(contactPatch{ID: member, Name: &name, ToolsMode: "none"}); e != nil {
		t.Fatal(e)
	}
	check(arg)
	check(portableArgs{Action: "status", Request: arg.Request})
	c, e := contacts.readContact(member)
	if e != nil || c.Name != name || c.ToolsMode != "none" || c.VeraDigest == "" {
		t.Fatal(e, c.Name, c.ToolsMode)
	}
	p.scope = "home/else"
	if _, e := p.member(ctx, arg); e == nil {
		t.Fatal("other conversation")
	}
}

func TestDrawingNameIsNotASessionKey(t *testing.T) {
	for _, name := range []string{"", legacyArtistName, "墨青"} {
		t.Run(name, func(t *testing.T) {
			dir := t.TempDir()
			const project = "proj-iris"
			req := portableArgs{Action: "create", Request: "seed", Name: name}
			want := defaultArtistName
			if name == "墨青" {
				want = name
			}
			for _, action := range []string{"create", "status", "create"} {
				req.Action = action
				got, err := registerDrawingMember(dir, project, false, req)
				if err != nil {
					t.Fatal(err)
				}
				m := got.(map[string]any)
				if m["id"] != canvasArtist || m["name"] != want || m["enabled"] != false || m["project_id"] != project {
					t.Fatal(m)
				}
			}
			row, err := readDrawingRegistration(dir, project)
			if err != nil || row.Receipts["seed"] != drawingIntent(req).digest() || name != "" && row.Name != name {
				t.Fatal("project identity changed", err)
			}
		})
	}
}
