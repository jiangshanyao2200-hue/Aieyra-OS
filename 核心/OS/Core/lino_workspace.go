// AI-CHAIN: link.canvas -> core.rpc | Host-owned Link search baseline, limited patches and independent replay. | link | link.lino
package CORE

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/aieyra/aieyra-os/CORE/platform"
	patchtool "github.com/aieyra/aieyra-os/tool/base/official/apply_patch"
	fstools "github.com/aieyra/aieyra-os/tool/base/official/fs"
)

const linoUnit = "station-search.mjs"
const linoWeb = "Program/official/link/product/office/web"
const linoProbe = "AIDEBUG/ui-probe/lino-search.cjs"

type linoTask struct {
	lease                   context.Context
	mu                      sync.Mutex
	scope                   string
	root, digest, candidate string
	baseline                []byte
	patches                 []ToolCall
	created                 time.Time
	report                  *linoReport
	terminal                linoTerminal
}

type linoReport struct {
	ID               string `json:"report_id"`
	OK               bool   `json:"ok"`
	Baseline         string `json:"baseline"`
	Candidate        string `json:"candidate"`
	Check            string `json:"check"`
	Version          string `json:"check_version"`
	PatchDigest      string `json:"patch_digest"`
	BaseVisible      bool   `json:"base_visible"`
	CandidateVisible bool   `json:"candidate_visible"`
	State            string `json:"state"`
}

func (t *linoTask) close() {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.terminal.close()
	if t.root != "" {
		os.RemoveAll(t.root)
		t.root = ""
	}
}

// The release manifest can narrow this list. Changing JSON alone cannot
// authorize a directory, a different check, a second file or deployment.
func (t *linoTask) available() bool {
	data, e := os.ReadFile(filepath.Join(platform.AppRoot(), "../../中枢/Core/editions/modules.json"))
	var manifest struct {
		Modules []struct {
			ID          string
			Maintenance []struct {
				ID, Entry, Host, Activation, Data, Rollback string
				Version                                     int
				Read, Write, Checks                         []string
			}
		}
	}
	if e != nil || json.Unmarshal(data, &manifest) != nil {
		return false
	}
	for _, m := range manifest.Modules {
		if m.ID != "link" || len(m.Maintenance) != 1 {
			continue
		}
		u := m.Maintenance[0]
		return u.ID == "link.search" && u.Version == 1 && u.Activation == "preview-only" && u.Data == "none" &&
			slices.Equal(u.Read, []string{"index.html", "link.css"}) && u.Rollback == "discard-candidate" &&
			slices.Equal(u.Write, []string{linoUnit}) && slices.Equal(u.Checks, []string{"link.lino", "link.search"}) &&
			u.Entry == "核心/OS/"+linoWeb+"/"+linoUnit && u.Host == "核心/OS/"+linoProbe && linoFixturePresent(platform.AppRoot())
	}
	return false
}

// The old search panel is a historical exercise. An installation without its
// files must still expose read-only Link queries, but never offer a broken preview.
func linoFixtureFiles() []string {
	return []string{linoWeb + "/" + linoUnit, linoWeb + "/index.html", linoWeb + "/link.css", linoProbe}
}
func linoFixturePresent(root string) bool {
	for _, name := range linoFixtureFiles() {
		info, err := os.Lstat(filepath.Join(root, name))
		if err != nil || !info.Mode().IsRegular() || info.Size() < 1 || info.Size() > 512<<10 {
			return false
		}
	}
	return true
}

var errLinoConflict = errors.New("演练样件或候选已变更。保留当前文件，请重新核对")
var errLinoCopy = errors.New("无法准备或核验本次 Link 隔离副本")

func linoRead(dir, name string) ([]byte, error) {
	file := filepath.Join(dir, name)
	info, e := os.Lstat(file)
	if e != nil || !info.Mode().IsRegular() || info.Size() > 512<<10 {
		return nil, errLinoCopy
	}
	real, e := filepath.EvalSymlinks(file)
	if e != nil || !strings.EqualFold(filepath.Clean(file), real) {
		return nil, errLinoCopy
	}
	data, e := os.ReadFile(file)
	if e != nil {
		return nil, errLinoCopy
	}
	return data, nil
}
func linoBaseline() ([]byte, string, error) {
	var src []byte
	var stamps []string
	for _, name := range linoFixtureFiles() {
		data, e := linoRead(platform.AppRoot(), name)
		if e != nil {
			return nil, "", e
		}
		if src == nil {
			src = data
		}
		stamps = append(stamps, matrixSHA(data))
	}
	return src, matrixSHA(rawJSON(stamps)), nil
}
func (t *linoTask) prepare(config string) error {
	src, digest, e := linoBaseline()
	if e != nil {
		return e
	}
	if t.root != "" {
		data, e := linoRead(filepath.Join(t.root, "work"), linoUnit)
		if e != nil || t.digest != digest || matrixSHA(data) != t.candidate || time.Since(t.created) > 15*time.Minute {
			t.terminal.close()
			return errLinoConflict
		}
		return nil
	}
	// The drill is opt-in and can only affect the copy of this specific
	// foreground demo profile. No program argument can select a fixture.
	if config != "" && config == os.Getenv("AIEYRA_FOREGROUND_DEMO") && os.Getenv("AIEYRA_LINO_SEARCH_REPLAY") == "1" {
		src = bytes.Replace(src, []byte("if(scroll)target.scrollIntoView({block:'nearest'});"), []byte("if(scroll)void 0;"), 1)
	}
	dir, e := os.MkdirTemp("", "aieyra-link-search-")
	if e != nil {
		return errLinoCopy
	}
	if os.Mkdir(filepath.Join(dir, "work"), 0700) != nil || os.WriteFile(filepath.Join(dir, "work", linoUnit), src, 0600) != nil {
		os.RemoveAll(dir)
		return errLinoCopy
	}
	t.root, t.digest, t.baseline, t.candidate, t.created = dir, digest, src, matrixSHA(src), time.Now()
	return nil
}

func linoPatch(raw string) (string, error) {
	var a struct {
		Patch       string `json:"patch"`
		Description string `json:"description"`
	}
	if len(raw) > 48<<10 || decodeShellArgs(raw, &a) != nil {
		return "", linoBadInput("apply_patch")
	}
	lines := strings.Split(strings.TrimSpace(strings.ReplaceAll(a.Patch, "\r\n", "\n")), "\n")
	if len(lines) < 4 || lines[0] != "*** Begin Patch" || lines[1] != "*** Update File: "+linoUnit || lines[len(lines)-1] != "*** End Patch" {
		return "", linoBadInput("apply_patch")
	}
	for _, line := range lines[2 : len(lines)-1] {
		if strings.HasPrefix(line, "*** ") && line != "*** End of File" {
			return "", linoBadInput("apply_patch")
		}
	}
	return string(rawJSON(map[string]string{"patch": strings.Join(lines, "\n")})), nil
}
func linoFile(ctx context.Context, dir string, call ToolCall) (any, error) {
	name := call.Function.Name
	var args map[string]json.RawMessage
	if len(call.Function.Arguments) > 8192 || json.Unmarshal([]byte(call.Function.Arguments), &args) != nil || args == nil {
		return nil, linoBadInput(name)
	}
	keys := []string{"path", "start_line", "end_line"}
	if name == "grep_search" {
		keys = []string{"path", "query", "include", "regex", "case_sensitive", "context_lines", "max_results"}
	}
	for k := range args {
		if !slices.Contains(keys, k) {
			return nil, linoBadInput(name)
		}
	}
	var path string
	if raw, ok := args["path"]; ok && json.Unmarshal(raw, &path) != nil {
		return nil, linoBadInput(name)
	}
	if path != linoUnit && !(name == "grep_search" && (path == "" || path == ".")) {
		return nil, linoBadInput(name)
	}
	args["path"] = rawJSON(linoUnit)
	call.Function.Arguments = string(rawJSON(args))
	result := fstools.Execute(ctx, dir, call, nil)
	switch r := result.(type) {
	case fstools.ReadResult:
		r.Path = linoUnit
		return r, nil
	case fstools.GrepResult:
		r.BasePath = linoUnit
		for i := range r.Matches {
			r.Matches[i].Path = linoUnit
		}
		return r, nil
	}
	return nil, linoBadInput(name)
}

func (t *linoTask) execute(ctx context.Context, p *portableRun, shell *ShellManager, call ToolCall, r *ToolReceipt) (any, error) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.lease.Err() != nil {
		return nil, errLinoDenied
	}
	request, cancel := context.WithCancel(ctx)
	stop := context.AfterFunc(t.lease, cancel)
	defer func() { stop(); cancel() }()
	ctx = request
	name := call.Function.Name
	if p.validate(ctx, name) != nil {
		return nil, errLinoDenied
	}
	if e := t.prepare(p.manager.config); e != nil {
		return nil, e
	}
	work := filepath.Join(t.root, "work")
	switch name {
	case "read_file", "grep_search":
		return linoFile(ctx, work, call)
	case "apply_patch":
		a, e := linoPatch(call.Function.Arguments)
		if e != nil {
			return nil, e
		}
		if len(t.patches) >= 16 {
			return nil, errors.New("本次副本已达到补丁上限")
		}
		call.Function.Arguments = a
		result := patchtool.ExecutePatch(ctx, work, filepath.Join(t.root, "undo"), call, r.Key)
		if result.OK {
			data, e := linoRead(work, linoUnit)
			if e != nil {
				return nil, e
			}
			t.candidate = matrixSHA(data)
			t.patches = append(t.patches, call)
			t.report = nil
		}
		result.RecoveryPath = ""
		for i := range result.Files {
			result.Files[i].Path = linoUnit
		}
		if result.Error != nil {
			result.Error.Path = linoUnit
		}
		r.Patch = &result
		r.Output = patchtool.PatchModelOutput(result)
		return nil, nil
	case "terminal":
		return t.terminal.run(ctx, p, t, call)
	case "verify":
		return t.verify(ctx, p, shell, call.Function.Arguments)
	case "view_image":
		return t.viewEvidence(ctx, shell, call, r)
	}
	return nil, errLinoDenied
}

func (t *linoTask) viewEvidence(ctx context.Context, shell *ShellManager, call ToolCall, r *ToolReceipt) (any, error) {
	var a struct{ Path, Detail string }
	if t.report == nil || t.report.Candidate != t.candidate || decodeShellArgs(call.Function.Arguments, &a) != nil ||
		!slices.Contains([]string{"candidate.png", "base.png"}, a.Path) || !slices.Contains([]string{"", "auto", "low", "high"}, a.Detail) {
		return nil, linoBadInput("view_image")
	}
	image := filepath.Join(t.root, "checked", a.Path)
	if _, e := linoRead(filepath.Dir(image), a.Path); e != nil {
		return nil, e
	}
	call.Function.Arguments = string(rawJSON(map[string]string{"path": image, "detail": a.Detail}))
	result, images := shell.viewImage(ctx, call)
	r.Images = images
	result.Path = a.Path
	return result, nil
}

func (t *linoTask) verify(ctx context.Context, p *portableRun, shell *ShellManager, raw string) (any, error) {
	var a struct {
		Check string
		ID    string `json:"report_id"`
	}
	if decodeShellArgs(raw, &a) != nil || (a.Check != "" && a.Check != "link.search") {
		return nil, linoBadInput("verify")
	}
	if a.ID != "" {
		if t.report == nil || a.ID != t.report.ID {
			return nil, errLinoConflict
		}
		return t.report, nil
	}
	dir, e := os.MkdirTemp(t.root, "verify-")
	if e != nil {
		return nil, errLinoCopy
	}
	defer os.RemoveAll(dir)
	for _, stage := range []string{"base", "candidate"} {
		if os.Mkdir(filepath.Join(dir, stage), 0700) != nil || os.WriteFile(filepath.Join(dir, stage, linoUnit), t.baseline, 0600) != nil {
			return nil, errLinoCopy
		}
	}
	var patches []string
	for i, patch := range t.patches {
		patches = append(patches, patch.Function.Arguments)
		if !patchtool.ExecutePatch(ctx, filepath.Join(dir, "candidate"), filepath.Join(dir, "rebuild"), patch, fmt.Sprintf("verify-%d", i)).OK {
			return nil, errLinoConflict
		}
	}
	data, e := linoRead(filepath.Join(dir, "candidate"), linoUnit)
	if e != nil || matrixSHA(data) != t.candidate {
		return nil, errLinoConflict
	}
	check, cancel := context.WithTimeout(ctx, 22*time.Second)
	defer cancel()
	cmd := exec.CommandContext(check, platform.ElectronPath(platform.AppRoot()), filepath.Join(platform.AppRoot(), linoProbe), dir, "verify")
	hideModelWorker(cmd)
	cmd.Dir = dir
	for _, k := range []string{"SystemRoot", "WINDIR", "LOCALAPPDATA", "APPDATA", "TEMP", "TMP", "USERPROFILE", "HOME", "DISPLAY", "XDG_RUNTIME_DIR", "PATH"} {
		if v := os.Getenv(k); v != "" {
			cmd.Env = append(cmd.Env, k+"="+v)
		}
	}
	cmd.WaitDelay = 2 * time.Second
	if e = cmd.Run(); e != nil {
		if check.Err() != nil {
			return nil, errors.New("独立回放中断或超时，未验收")
		}
		if stage, err := linoRead(dir, "stage.txt"); err == nil && len(stage) < 48 {
			return nil, fmt.Errorf("搜索回放中止于 %s，候选未启用", stage)
		}
		return nil, errors.New("搜索回放未完成，候选未启用")
	}
	if t.prepare(p.manager.config) != nil || p.validate(ctx, "verify") != nil {
		return nil, errLinoConflict
	}
	type observation struct {
		Width, Height, Rows             int
		Visible, Refresh, Enter, Escape bool
		Scrollbar                       string
	}
	var result struct{ Base, Candidate observation }
	proof, e := linoRead(dir, "search.json")
	if e != nil || json.Unmarshal(proof, &result) != nil {
		return nil, errLinoCopy
	}
	for _, v := range []observation{result.Base, result.Candidate} {
		if v.Width != 360 || v.Height != 440 || v.Rows != 18 || !v.Refresh || !v.Enter || !v.Escape || v.Scrollbar != "none" {
			return nil, errLinoCopy
		}
	}
	state := "failed"
	if result.Candidate.Visible {
		state = "verified_preview"
	}
	report := &linoReport{
		ID: matrixToken(), OK: result.Candidate.Visible, Baseline: matrixSHA(t.baseline), Candidate: t.candidate,
		Check: "link.search", Version: t.digest, PatchDigest: matrixSHA(rawJSON(patches)),
		BaseVisible: result.Base.Visible, CandidateVisible: result.Candidate.Visible, State: state,
	}
	t.report = nil
	dest := filepath.Join(t.root, "checked")
	if os.MkdirAll(dest, 0700) != nil {
		return nil, errLinoCopy
	}
	for _, name := range []string{"base.png", "candidate.png"} {
		b, e := linoRead(dir, name)
		if e != nil || os.WriteFile(filepath.Join(dest, name), b, 0600) != nil {
			return nil, errLinoCopy
		}
	}
	// Keep only a bounded, content-addressed candidate and its receipt beside
	// the owning session. These are not an installed program or an approval.
	out := filepath.Join(shell.dir, "link-preview")
	if ctx.Err() != nil || t.lease.Err() != nil || os.MkdirAll(out, 0700) != nil {
		return nil, errLinoCopy
	}
	entries, err := os.ReadDir(out)
	if err != nil || len(entries) >= 128 {
		return nil, errors.New("请先核对本会话的候选存储，已保留旧证据")
	}
	if atomicWorkspaceFile(out, t.candidate+".mjs", data) != nil || atomicWorkspaceFile(out, report.ID+".json", rawJSON(report)) != nil {
		return nil, errLinoCopy
	}
	t.report = report
	return report, nil
}
