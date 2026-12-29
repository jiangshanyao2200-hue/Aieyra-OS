package CORE

// AI-NODE: matrix.computer | Matrix 共享电脑 | workspace.computer | workspace.computer
// Reading the desktop, starting Core and listing the library never start an engine.
import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

type matrixProject struct {
	Log           []string
	Users         []string
	LastActor     string
	Name          string
	Owner         string
	Backend       string
	Image         string
	Container     string
	Keep          bool
	Status        string
	EngineVersion string
	Compose       string
	Builder       string
	Sampled       string
	Stats         string
	LastUse       time.Time
}
type matrixRecord struct {
	Version  int
	ID       string
	Distro   string
	Projects map[string]*matrixProject
	Images   map[string]string
}
type matrixComputer struct {
	actor, project             string
	previews                   map[string]*matrixPreview
	mu                         sync.Mutex
	root, config, base         string
	state                      matrixRecord
	shells                     map[string]*ShellManager
	closed                     bool
	stop                       context.CancelFunc
	cancelMu                   sync.Mutex
	installPhase               int
	guest                      *matrixLifetime   // m.mu, one connection for this computer
	handoff                    map[string]uint64 // guarded by cancelMu, per project
	active                     string
	activeTarget, activeAction string // guarded by cancelMu
	cancel                     context.CancelFunc
}
type pcRequest struct {
	matrixToolArgs
	Expected *matrixSelection `json:"expected_project,omitempty"`
	Action   string           `json:"action"`
	Project  string           `json:"project"`
	Backend  string           `json:"backend"`
	Target   string           `json:"target"`
	Shell    string           `json:"shell,omitempty"`
	Distro   string           `json:"distro,omitempty"`
	Workdir  string           `json:"workdir,omitempty"`
	Preset   string           `json:"preset,omitempty"`
	Label    string           `json:"label,omitempty"`
	Query    string           `json:"query,omitempty"`
	Multi    bool             `json:"multi,omitempty"`
	Keep     bool             `json:"keep"`
	Request  string           `json:"request"`
	Confirm  string           `json:"confirm"`
	secrets  []string
	workspaceTerminalRequest
}

var matrixName = regexp.MustCompile(`^[\p{L}\p{N}_][\p{L}\p{N} _-]{0,39}$`)
var matrixKey = regexp.MustCompile("^[a-f0-9]{24}$")

func matrixToken() string { b := make([]byte, 12); rand.Read(b); return hex.EncodeToString(b) }
func newMatrixComputer(config, root string) (*matrixComputer, error) {
	if err := matrixEnsureDir(root); err != nil {
		return nil, err
	}
	m := &matrixComputer{config: config, root: root, base: matrixBaseFile(), shells: map[string]*ShellManager{}}
	b, err := matrixOptionalFile(root, "computer.json", 1<<20)
	if os.IsNotExist(err) {
		m.state = matrixRecord{1, matrixToken(), "", map[string]*matrixProject{}, map[string]string{}}
		m.state.Projects["默认项目"] = &matrixProject{Name: "默认项目", Owner: matrixToken(), Backend: "local", Status: "未创建"}
		if err = m.save(); err != nil {
			return nil, err
		}
	} else {
		if err != nil {
			return nil, err
		}
		if len(b) > 1<<20 || json.Unmarshal(b, &m.state) != nil || m.state.Version != 1 || !validMatrixStage(m.state.Distro) || !matrixKey.MatchString(m.state.ID) || len(m.state.Projects) == 0 || len(m.state.Projects) > 48 || m.state.Images == nil {
			return nil, errors.New("电脑索引异常，已保留原件")
		}
		seen := map[string]bool{}
		for name, p := range m.state.Projects {
			if p == nil || !matrixName.MatchString(name) || p.Name != name || !matrixKey.MatchString(p.Owner) || seen[p.Owner] || p.Backend != "local" && p.Backend != "debian" {
				return nil, errors.New("项目归属异常，未接入环境")
			}
			seen[p.Owner] = true
			if p.Container != "" {
				p.Status = "待核验"
				p.Stats = ""
			}
		}
	}
	return m, nil
}
func (m *matrixComputer) save() error {
	if storage.CheckProfilePath(filepath.Join(m.root, "computer.json")) != nil {
		return errors.New("电脑索引位置已改变，已保留原件")
	}
	return atomicWorkspaceFile(m.root, "computer.json", rawJSON(m.state))
}
func (w *Workspace) computer() (*matrixComputer, error) {
	h := w.host
	if h == nil || w.Mode() != HostOS || h.terminal {
		return nil, errors.New("共享电脑仅在 OS 宿主可用")
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.closed {
		return nil, errors.New("工作电脑正在退出")
	}
	if h.computer == nil {
		root, err := storage.Root(DataDir(w.config), "matrix_computer")
		if err != nil {
			return nil, err
		}
		c, err := newMatrixComputer(w.config, root)
		if err != nil {
			return nil, err
		}
		h.computer = c
		ctx, stop := context.WithCancel(context.Background())
		c.stop = stop
		go c.reaper(ctx)
	}
	return h.computer, nil
}

func (m *matrixComputer) interrupt(id string) bool {
	m.cancelMu.Lock()
	defer m.cancelMu.Unlock()
	if id == "" || m.cancel == nil || m.active != id {
		return false
	}
	if m.actor != "" {
		if m.handoff == nil {
			m.handoff = make(map[string]uint64)
		}
		m.handoff[m.project]++
	}
	m.cancel()
	m.cancel = nil
	return true
}
func (m *matrixComputer) close() {
	if m == nil {
		return
	}
	m.cancelMu.Lock()
	if m.cancel != nil {
		m.cancel()
	}
	m.cancelMu.Unlock()
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.closed {
		return
	}
	m.closed = true
	defer m.releaseGuest()
	if m.stop != nil {
		m.stop()
	}
	for _, v := range m.previews {
		v.close()
	}
	for _, s := range m.shells {
		s.Close()
	}
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()
	for _, p := range m.state.Projects {
		if p.Container != "" && !p.Keep && (p.Status == "运行中" || p.Status == "已创建") {
			if e, err := m.engine(ctx, p.Backend); err == nil && p.idleGuest(ctx, e) {
				_ = m.remove(ctx, e, p)
			}
		}
	}
}
func (m *matrixComputer) reaper(ctx context.Context) {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			if !m.mu.TryLock() {
				continue
			}
			if m.closed || ctx.Err() != nil {
				m.mu.Unlock()
				return
			}
			for _, p := range m.state.Projects {
				if m.closed || ctx.Err() != nil {
					break
				}
				if !m.mayCollect(p, now) {
					continue
				}
				if e, err := m.engine(ctx, p.Backend); err == nil && p.idleGuest(ctx, e) {
					_ = m.remove(ctx, e, p)
				}
			}
			m.mu.Unlock()
		}
	}
}
func (m *matrixComputer) remove(ctx context.Context, e matrixEngine, p *matrixProject) error {
	if err := m.hibernate(ctx, e, p); err != nil {
		return err
	}
	if _, err := e.run(ctx, matrixShort, "container", "rm", p.Container); err != nil {
		return err
	}
	p.Container = ""
	p.Stats = ""
	p.Status = "已回收"
	p.Keep = false
	return m.save()
}

func (m *matrixComputer) prepare(ctx context.Context, e matrixEngine, p *matrixProject) error {
	if p.Container == "" {
		if err := matrixAwaitCapacity(ctx, matrixAvailableMemory); err != nil {
			return err
		}
		count := 0
		for _, other := range m.state.Projects {
			if other.Container != "" {
				count++
			}
		}
		if count >= 3 {
			return errors.New("已有三个项目占用容器，先回收闲置环境")
		}
		image, err := m.baseImage(ctx, e, p.Backend)
		if err != nil {
			return err
		}
		p.Image = image
		p.Status = "创建中"
		if err := m.save(); err != nil {
			return err
		}
		args := append([]string{"create", "--init", "--name", p.containerName(), "--label", matrixOwnerLabel + "=" + p.Owner, "--label", matrixHostLabel + "=" + e.binding()}, p.limits()...)
		mounts, err := m.mounts(ctx, p)
		if err != nil {
			return err
		}
		args = append(args, mounts...)
		args = append(args, image, "/bin/sleep", "infinity")
		id, err := e.run(ctx, 30*time.Second, args...)
		if err != nil {
			return err
		}
		if !matrixDigest.MatchString(id) {
			return errors.New("环境创建未读回容器编号")
		}
		p.Container = id
		p.Status = "已创建"
		if err = m.save(); err != nil {
			return err
		}
	}
	info, err := p.inspect(ctx, e)
	if err != nil {
		return err
	}
	if !info.State.Running {
		if _, err = e.run(ctx, 25*time.Second, "start", p.Container); err != nil {
			return err
		}
	}
	if _, err = e.run(ctx, matrixShort, "exec", p.Container, "/bin/sh", "-ec", "test -w /work && test -r /input && test ! -w /input && test -w /output && test ! -w /etc && test ! -e /var/run/docker.sock && test \"$(id -u)\" = 65534"); err != nil {
		return fmt.Errorf("环境边界检查失败：%w", err)
	}
	p.LastUse = time.Now().UTC()
	p.Status = "运行中"
	p.Sampled = p.LastUse.Format(time.RFC3339)
	return m.saveProjectState(ctx)
}
func (p *matrixProject) sampleUsage(ctx context.Context, e matrixEngine) {
	p.Stats = ""
	if p.Container == "" || p.Status != "运行中" {
		return
	}
	usage, err := e.run(ctx, matrixShort, "stats", "--no-stream", "--format", "{{.CPUPerc}}  /  {{.MemUsage}}", p.Container)
	if err == nil && len(usage) <= 160 && !strings.ContainsAny(usage, "\r\n") && strings.Contains(usage, "  /  ") {
		p.Stats = usage
		p.Sampled = time.Now().UTC().Format(time.RFC3339)
	}
}
func (m *matrixComputer) probe(ctx context.Context, e matrixEngine, p *matrixProject) error {
	version, err := e.run(ctx, matrixShort, "version", "--format", "{{.Server.Os}}/{{.Server.Arch}} {{.Server.Version}}")
	if err != nil {
		return err
	}
	if !strings.HasPrefix(version, "linux/amd64 ") {
		return errors.New("此引擎不支持当前的 Linux x64 基础包")
	}
	if p.Status == "创建中" && p.Container == "" {
		id, err := e.run(ctx, matrixShort, "ps", "-a", "-q", "--no-trunc", "--filter", "name=^/"+p.containerName()+"$", "--filter", "label="+matrixOwnerLabel+"="+p.Owner)
		if err != nil {
			return err
		}
		if id != "" {
			check := *p
			check.Container = id
			if _, err = check.inspect(ctx, e); err != nil {
				return err
			}
			p.Container = id
		}
	}
	p.EngineVersion = version
	p.Compose, _ = e.run(ctx, matrixShort, "compose", "version", "--short")
	p.Builder, _ = e.run(ctx, matrixShort, "buildx", "version")
	p.Sampled = time.Now().UTC().Format(time.RFC3339)
	p.Stats = ""
	if p.Container != "" {
		if !matrixDigest.MatchString(p.Container) {
			return errors.New("容器编号无效")
		}
		found, err := e.run(ctx, matrixShort, "ps", "-a", "-q", "--no-trunc", "--filter", "id="+p.Container)
		if err != nil {
			return err
		}
		if found == "" {
			p.Container = ""
			p.Status = "已移除"
			p.Keep = false
			return m.saveProjectState(ctx)
		}
		entry, err := p.inspect(ctx, e)
		if err != nil {
			return err
		}
		if p.Status != "已休眠" {
			p.Status = "已停止"
		}
		if entry.State.Running {
			p.Status = "运行中"
			p.sampleUsage(ctx, e)
		}
	} else {
		p.Status = "可创建"
	}
	return m.saveProjectState(ctx)
}

// Bind delayed UI actions to the exact environment that was displayed. The
// browser may open multiple views with the same project name but stale owners.
type matrixSelection struct {
	Computer, Owner, Backend, Container string
}

func (m *matrixComputer) toolTarget(p *matrixProject) string {
	// Disposable tools do not mount the interactive container. Their target
	// follows the project owner and selected backend even between restarts.
	return matrixSHA([]byte("matrix-tool-v1\x00" + m.engineScope(p.Backend) + "\x00" + p.Owner + "\x00" + p.Name))[:32]
}

func (m *matrixComputer) manage(ctx context.Context, r pcRequest) (any, error) {
	p := m.state.Projects[r.Project]
	if expected := r.Expected; expected != nil && (p == nil || expected.Computer != m.state.ID || expected.Owner != p.Owner || expected.Backend != p.Backend || expected.Container != p.Container) {
		return nil, errors.New("工作电脑、项目或容器已变化，请刷新后核对目标")
	}
	switch r.Action {
	case "list":
		return rawJSON(m.state), nil
	case "new":
		if !matrixName.MatchString(r.Project) || strings.TrimSpace(r.Project) != r.Project || p != nil || len(m.state.Projects) >= 48 {
			return nil, errors.New("项目名重复、无效或已达到 48 个项目上限")
		}
		m.state.Projects[r.Project] = &matrixProject{Owner: matrixToken(), Name: r.Project, Backend: "local", Status: "未创建"}
		return nil, m.save()
	case "install":
		if err := matrixAwaitCapacity(ctx, matrixAvailableMemory); err != nil {
			return nil, err
		}
		return nil, m.bootstrap(ctx)
	case "uninstall":
		return nil, m.uninstall(ctx, r.Confirm)
	case "sleep":
		return nil, m.sleepDistro(ctx)
	case "profiles":
		return m.terminalProfiles(ctx, p), nil
	case "complete":
		return m.terminalComplete(p, r.Workdir, r.Query), nil
	}
	if p == nil {
		return nil, errors.New("请先选择项目")
	}
	switch r.Action {
	case "catalog", "detail", "propose", "verify", "activate", "disable", "trial", "rollback", "run", "artifact", "ledger":
		// AI-CHAIN: matrix.computer -> matrix.library | 当前项目工具目录与候选详情 | workspace | workspace.library
		return m.library(ctx, p, "用户", r.Action, r.matrixToolArgs)
	case "terminals", "open", "read", "input", "resize", "stop":
		return m.terminal(ctx, p, r)
	case "keep":
		if p.Container == "" {
			return nil, errors.New("没有项目环境")
		}
		p.Keep = r.Keep
		return nil, m.save()
	case "publish":
		return m.sharePreview(ctx, p)
	case "unpublish":
		// A delayed close must not revoke a different project's or a replacement
		// snapshot. The loopback URL is unique for every publication.
		share := m.previews[p.Owner]
		if share == nil || share.URL != r.Confirm {
			return nil, errors.New("项目共享已变化，请重新打开环境后确认")
		}
		share.close()
		delete(m.previews, p.Owner)
		return nil, nil
	case "folder":
		if r.Target != "input" && r.Target != "output" && r.Target != "artifacts" {
			return nil, errors.New("仅能打开项目输入、输出和工具成果")
		}
		path := filepath.Join(m.projectPath(p), r.Target)
		if err := matrixEnsureDir(path); err != nil {
			return nil, err
		}
		return path, nil
	case "probe", "prepare", "hibernate", "remove", "reimport", "purge":
		backend := r.Backend
		if backend == "" {
			backend = p.Backend
		}
		if p.Container != "" && backend != p.Backend {
			return nil, errors.New("请先回收当前项目环境再切换引擎")
		}
		e, err := m.engine(ctx, backend)
		if err != nil {
			return nil, err
		}
		if backend != p.Backend {
			p.Backend = backend
			p.Stats = ""
			p.Image = ""
			p.EngineVersion = ""
			p.Status = "未创建"
		}
		if r.Action == "hibernate" {
			return nil, m.hibernate(ctx, e, p)
		}
		if r.Action == "remove" {
			if m.hasTerminal(p, "debian") {
				return nil, errors.New("请先停止项目的 Linux 终端")
			}
			return nil, m.remove(ctx, e, p)
		}
		if err = m.probe(ctx, e, p); err != nil {
			return nil, err
		}
		if r.Action == "purge" {
			id := m.state.Images[backend]
			if id == "" || id != r.Confirm || !matrixDigest.MatchString(strings.TrimPrefix(id, "sha256:")) {
				return nil, errors.New("镜像已变化，未清除")
			}
			for _, entry := range m.state.Projects {
				if entry.Backend == backend && entry.Container != "" {
					return nil, errors.New("请先回收使用此镜像的项目")
				}
			}
			if err = m.recoverRunner(ctx, e, backend); err != nil {
				return nil, err
			}
			owned, err := matrixImageIdentity(ctx, e, id)
			if err != nil {
				return nil, err
			}
			if !owned {
				return nil, errors.New("旧镜像没有资料目录标记，已保留。可用修复镜像建立独立副本")
			}
			if _, err = e.run(ctx, 30*time.Second, "image", "rm", id); err != nil {
				return nil, err
			}
			delete(m.state.Images, backend)
			for _, entry := range m.state.Projects {
				if entry.Backend == backend {
					entry.Image = ""
				}
			}
			return nil, m.save()
		}
		if r.Action == "reimport" {
			if p.Container != "" {
				return nil, errors.New("请先回收环境")
			}
			if current := m.state.Images[backend]; current != "" {
				if owned, proof := matrixImageIdentity(ctx, e, current); proof == nil && owned {
					return "当前镜像已通过核验，无需重复导入", nil
				}
			}
			for _, other := range m.state.Projects {
				if other.Backend == backend && other.Container != "" {
					return nil, errors.New("请先回收使用此镜像的项目")
				}
			}
			if err = m.recoverRunner(ctx, e, backend); err != nil {
				return nil, err
			}
			id, err := matrixImport(ctx, e, m.base)
			if err != nil {
				return nil, err
			}
			m.state.Images[backend] = id
			return nil, m.save()
		}
		if r.Action == "prepare" {
			if err = m.prepare(ctx, e, p); err != nil {
				return nil, err
			}
			// A first prepare probes before creating the container. Give the
			// desktop one real reading, without polling on the landing page.
			if p.Stats == "" {
				p.sampleUsage(ctx, e)
			}
			return nil, nil
		}
		return nil, nil
	}
	return nil, errors.New("不支持的电脑操作")
}

// The same public names reach every OS team member and the launcher. This
// directory carries neither host addresses nor execution capabilities.
var desktopTools = []struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Purpose string `json:"purpose"`
}{
	{"terminal", "终端", "Windows 和项目终端"},
	{"environment", "环境", "项目与容器"},
	{"library", "工具库", "验证、授权和运行记录"},
	{"servers", "服务器管理", "SSH 档案、监控和远程终端"},
}

func desktopDirectory() string {
	items := make([]string, 0, len(desktopTools))
	for _, item := range desktopTools {
		items = append(items, item.Name+"（"+item.Purpose+"）")
	}
	return "OS 首页公共工具有" + strings.Join(items, "、") + "。目录只说明用途。仅可调用本轮开放且已授权的工具。服务器登录由用户在专页完成，切勿索取凭据。"
}

func (w *Workspace) computerCall(ctx context.Context, args json.RawMessage) (any, error) {
	var r pcRequest
	if len(args) > 128<<10 || json.Unmarshal(args, &r) != nil || r.TaskID != "" || r.AgentID != "" {
		return nil, errors.New("电脑请求无效")
	}
	if r.Action == "tool_directory" || r.Action == "tool_switch" {
		if w.Mode() != HostOS || w.host == nil || w.split != nil || w.privateAgentScope {
			return nil, errors.New("工具开关仅限系统桌面")
		}
		return w.host.portableOffice(ctx, args)
	}
	if r.Action == "public_tools" && w.Mode() == HostOS {
		return map[string]any{"ok": true, "tools": desktopTools}, nil
	}
	m, err := w.computer()
	if err != nil {
		return nil, err
	}
	if r.Action == "bundle" {
		if err = m.bundled(); err != nil {
			return nil, err
		}
		m.mu.Lock()
		inst := m.installation()
		m.mu.Unlock()
		return map[string]any{"ok": true, "size": 89228801 + matrixEngineArchive, "verified": true, "installation": inst}, nil
	}
	if r.Action == "activity" {
		var terminals []desktopTerminal
		var observed bool
		if r.Target == "terminal" {
			terminals, observed = m.activeTerminals()
		}
		m.cancelMu.Lock()
		result := map[string]any{"ok": true, "installation": m.installPhase}
		if m.actor != "" {
			result["member"] = m.actor
			result["project"] = m.project
			result["request"] = m.active
			result["target_id"] = m.activeTarget
			result["action"] = m.activeAction
		}
		m.cancelMu.Unlock()
		if r.Target == "library" && w.Mode() == HostOS && w.host != nil && w.split == nil && !w.privateAgentScope && CurrentReleaseStage().PortableToolbox {
			result["toolsEpoch"] = w.host.toolControl.currentEpoch()
		}
		if observed {
			result["terminals"] = terminals
		}
		return json.RawMessage(w.manager.redact(string(rawJSON(result)))), nil
	}
	if r.Action == "cancel" {
		return map[string]any{"ok": m.interrupt(r.Request)}, nil
	}
	if r.Action == "read" {
		keys, err := w.manager.redactionSecrets()
		if err != nil {
			return nil, errors.New("终端凭据过滤未就绪")
		}
		r.secrets = keys
		if r.WaitMS > 0 {
			m.waitTerminal(ctx, r)
		}
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.closed {
		return nil, errors.New("工作电脑已关闭")
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	ctx, stop := context.WithCancel(ctx)
	m.cancelMu.Lock()
	m.active = r.Request
	m.cancel = stop
	m.cancelMu.Unlock()
	defer func() { stop(); m.cancelMu.Lock(); m.cancel = nil; m.active = ""; m.cancelMu.Unlock() }()
	value, err := m.manage(ctx, r)
	if p := m.state.Projects[r.Project]; p != nil {
		if label := map[string]string{"prepare": "准备环境", "hibernate": "项目休眠", "remove": "回收容器", "open": "打开终端", "stop": "停止终端", "reimport": "导入镜像", "keep": "更新保留策略", "install": "安装引擎", "sleep": "环境休眠", "uninstall": "移除专用系统"}[r.Action]; label != "" {
			state := "完成"
			if err == nil && r.Action == "open" {
				p.LastActor = "用户 / Windows"
				if r.Target == "debian" {
					p.LastActor = "用户 / Debian"
				} else if r.Shell == "wsl" {
					p.LastActor = "用户 / WSL"
				} else if r.Shell == "cmd" {
					p.LastActor = "用户 / CMD"
				}
			}
			if err != nil {
				state = "失败"
			}
			p.Log = append([]string{time.Now().Format("01-02 15:04:05") + "  " + label + "  " + state}, p.Log[:min(len(p.Log), 15)]...)
			if saveErr := m.save(); err == nil {
				err = saveErr
			}
		}
	}
	if err != nil {
		return nil, errors.New(w.manager.redact(err.Error()))
	}
	response := map[string]any{"ok": true, "value": value}
	if r.Action != "read" && r.Action != "input" && r.Action != "resize" && r.Action != "profiles" && r.Action != "complete" {
		for _, p := range m.state.Projects {
			p.Users = nil
			if m.hasTerminal(p, "debian") {
				p.Users = append(p.Users, "用户 / Debian")
			}
			if m.hasTerminal(p, "windows") {
				p.Users = append(p.Users, "用户 / Windows")
			}
		}
		response["computer"] = m.state
		if active := m.state.Projects[r.Project]; active != nil {
			response["preview"] = m.previews[active.Owner].info()
		}
	}
	return json.RawMessage(w.manager.redact(string(rawJSON(response)))), nil
}

func (m *matrixComputer) baseImage(ctx context.Context, e matrixEngine, backend string) (string, error) {
	image := m.state.Images[backend]
	if image == "" {
		var err error
		image, err = matrixImport(ctx, e, m.base)
		if err != nil {
			return "", err
		}
		m.state.Images[backend] = image
		if err = m.save(); err != nil {
			return "", err
		}
	}
	if _, err := matrixImageIdentity(ctx, e, image); err != nil {
		return "", err
	}
	return image, nil
}
