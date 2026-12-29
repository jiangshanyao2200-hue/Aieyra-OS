package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/CORE/platform"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

func (m *matrixComputer) projectPath(p *matrixProject) string {
	return filepath.Join(m.root, "projects", p.Owner)
}

// A minimized PTY should not have to stream its output just to paint
// a task indicator. A contended observation is unavailable, never "idle".
type desktopTerminal struct {
	Project    string `json:"project"`
	Owner      string `json:"owner"`
	Target     string `json:"target"`
	Session    int    `json:"session_id"`
	Generation int    `json:"generation"`
}

func (m *matrixComputer) activeTerminals() ([]desktopTerminal, bool) {
	if !m.mu.TryLock() {
		return nil, false
	}
	defer m.mu.Unlock()
	if m.closed {
		return nil, false
	}
	list := make([]desktopTerminal, 0, 8)
	for name, p := range m.state.Projects {
		for _, target := range []string{"windows", "debian"} {
			s := m.shells[p.Owner+"-"+target]
			if s == nil {
				continue
			}
			jobs, ok := s.TrySnapshots()
			if !ok {
				return nil, false
			}
			for _, job := range jobs {
				if job.Pending() && job.SessionID > 0 {
					list = append(list, desktopTerminal{Project: name, Owner: p.Owner, Target: target, Session: job.SessionID, Generation: job.Generation})
				}
			}
		}
	}
	sort.Slice(list, func(i, j int) bool {
		a, b := list[i], list[j]
		if a.Project != b.Project {
			return a.Project < b.Project
		}
		if a.Target != b.Target {
			return a.Target < b.Target
		}
		return a.Session < b.Session
	})
	return list, true
}

func (m *matrixComputer) hasTerminal(p *matrixProject, target string) bool {
	if s := m.shells[p.Owner+"-"+target]; s != nil {
		for _, r := range s.Snapshots() {
			if r.Pending() {
				return true
			}
		}
	}
	return false
}

// waitTerminal sleeps outside m.mu until new PTY output arrives or wait_ms elapses,
// keeping input/resize/stop completely unblocked while delivering <5ms frame latency.
func (m *matrixComputer) waitTerminal(ctx context.Context, r pcRequest) {
	if r.WaitMS <= 0 || r.SessionID <= 0 || (r.Target != "windows" && r.Target != "debian") {
		return
	}
	m.mu.Lock()
	var job *shellJob
	if !m.closed {
		if p := m.state.Projects[r.Project]; p != nil && (r.Confirm == "" || r.Confirm == p.Owner) {
			if s := m.shells[p.Owner+"-"+r.Target]; s != nil {
				job = s.job(r.SessionID)
			}
		}
	}
	m.mu.Unlock()
	if job != nil {
		job.waitTerminalOutput(ctx, r.Offset, time.Duration(r.WaitMS)*time.Millisecond)
	}
}

func (m *matrixComputer) mounts(ctx context.Context, p *matrixProject) ([]string, error) {
	var args []string
	for _, name := range []string{"input", "output"} {
		path := filepath.Join(m.projectPath(p), name)
		if err := matrixEnsureDir(path); err != nil {
			return nil, err
		}
		if p.Backend == "debian" {
			var err error
			path, err = matrixCommand(ctx, matrixShort, nil, m.wslCommand("/usr/bin/wslpath", "-u", path)...)
			if err != nil {
				return nil, err
			}
		}
		access := "rw"
		if name == "input" {
			access = "ro"
		}
		args = append(args, "--volume", path+":/"+name+":"+access)
	}
	return args, nil
}

func sameMatrixDir(a, b string) bool {
	x, err := os.Stat(a)
	if err != nil {
		return false
	}
	y, err := os.Stat(b)
	if err != nil {
		return false
	}
	if runtime.GOOS == "windows" {
		return os.SameFile(x, y) && strings.EqualFold(filepath.Clean(a), filepath.Clean(b))
	}
	return os.SameFile(x, y) && filepath.Clean(a) == filepath.Clean(b)
}

type terminalProfile struct {
	ID      string `json:"id"`
	Kind    string `json:"kind"` // shell | wsl | container
	Target  string `json:"target"`
	Shell   string `json:"shell"`
	Distro  string `json:"distro,omitempty"`
	Name    string `json:"name"`
	Badge   string `json:"badge"`
	Detail  string `json:"detail,omitempty"`
	Ready   bool   `json:"ready"`
	Default bool   `json:"default,omitempty"`
}

func findNamedShell(kind string) (string, string, error) {
	if runtime.GOOS != "windows" {
		sh, err := platform.DefaultShell()
		return sh, "Shell", err
	}
	lookup := func(candidates []string, fallback string) string {
		for _, c := range candidates {
			if st, err := os.Lstat(c); err == nil && st.Mode().IsRegular() && st.Mode()&os.ModeSymlink == 0 && !storage.IsRedirectedEntry(c, st) {
				return c
			}
		}
		if fallback != "" {
			if p, err := exec.LookPath(fallback); err == nil {
				return p
			}
		}
		return ""
	}
	pf := strings.TrimSpace(os.Getenv("ProgramFiles"))
	if pf == "" {
		pf = `C:\Program Files`
	}
	pf86 := strings.TrimSpace(os.Getenv("ProgramFiles(x86)"))
	if pf86 == "" {
		pf86 = `C:\Program Files (x86)`
	}
	sysRoot := strings.TrimSpace(os.Getenv("SystemRoot"))
	if sysRoot == "" {
		sysRoot = `C:\Windows`
	}
	switch strings.ToLower(strings.TrimSpace(kind)) {
	case "", "default":
		sh, err := platform.DefaultShell()
		if err != nil {
			return "", "", err
		}
		switch platform.ShellWordName(sh) {
		case "pwsh":
			return sh, "PS7", nil
		case "cmd":
			return sh, "CMD", nil
		default:
			return sh, "PS", nil
		}
	case "pwsh":
		if p := lookup([]string{filepath.Join(pf, "PowerShell", "7", "pwsh.exe"), filepath.Join(pf86, "PowerShell", "7", "pwsh.exe")}, "pwsh.exe"); p != "" {
			return p, "PS7", nil
		}
		return "", "", errors.New("未找到 PowerShell 7 (pwsh)")
	case "powershell":
		if p := lookup([]string{filepath.Join(sysRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe")}, "powershell.exe"); p != "" {
			return p, "PS", nil
		}
		return "", "", errors.New("未找到 Windows PowerShell")
	case "cmd":
		if p := lookup([]string{filepath.Join(sysRoot, "System32", "cmd.exe")}, "cmd.exe"); p != "" {
			return p, "CMD", nil
		}
		return "", "", errors.New("未找到命令提示符 (cmd.exe)")
	case "wsl":
		if p := lookup([]string{filepath.Join(sysRoot, "System32", "wsl.exe")}, "wsl.exe"); p != "" {
			return p, "WSL", nil
		}
		return "", "", errors.New("未找到 WSL (wsl.exe)")
	default:
		return "", "", errors.New("不支持的终端类型：" + kind)
	}
}

var validWSLDistro = regexp.MustCompile(`^[A-Za-z0-9._-]{1,64}$`)

func discoverWSLDistros(ctx context.Context) []string {
	if runtime.GOOS != "windows" {
		return nil
	}
	wslBin, _, err := findNamedShell("wsl")
	if err != nil || wslBin == "" {
		return nil
	}
	probeCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	cmd := exec.CommandContext(probeCtx, wslBin, "-l", "-q")
	hideModelWorker(cmd)
	raw, err := cmd.Output()
	if err != nil || len(raw) == 0 {
		return nil
	}
	// wsl.exe emits UTF-16LE on Windows; strip NUL bytes safely for ASCII/UTF-8 names.
	cleaned := strings.ReplaceAll(string(raw), "\x00", "")
	cleaned = strings.TrimPrefix(cleaned, "\ufeff")
	cleaned = strings.TrimPrefix(cleaned, "\xff\xfe")
	var distros []string
	seen := map[string]bool{}
	for _, line := range strings.Split(cleaned, "\n") {
		name := strings.TrimSpace(strings.TrimRight(line, "\r"))
		if name == "" || strings.HasPrefix(name, "Aieyra-Matrix-") || strings.HasPrefix(name, "docker-desktop") {
			continue
		}
		if !validWSLDistro.MatchString(name) || seen[name] {
			continue
		}
		seen[name] = true
		distros = append(distros, name)
	}
	return distros
}

func (m *matrixComputer) terminalProfiles(ctx context.Context, p *matrixProject) map[string]any {
	profiles := make([]terminalProfile, 0, 12)
	defaultPath, _ := platform.DefaultShell()
	defaultName := platform.ShellWordName(defaultPath)

	if runtime.GOOS == "windows" {
		if _, _, err := findNamedShell("pwsh"); err == nil {
			profiles = append(profiles, terminalProfile{
				ID: "pwsh", Kind: "shell", Target: "windows", Shell: "pwsh",
				Name: "PowerShell 7", Badge: "PS7", Detail: "本机现代 PowerShell（推荐）", Ready: true, Default: defaultName == "pwsh",
			})
		}
		if _, _, err := findNamedShell("powershell"); err == nil {
			profiles = append(profiles, terminalProfile{
				ID: "powershell", Kind: "shell", Target: "windows", Shell: "powershell",
				Name: "Windows PowerShell", Badge: "PS", Detail: "系统内置 PowerShell 5.1", Ready: true, Default: defaultName == "powershell",
			})
		}
		if _, _, err := findNamedShell("cmd"); err == nil {
			profiles = append(profiles, terminalProfile{
				ID: "cmd", Kind: "shell", Target: "windows", Shell: "cmd",
				Name: "命令提示符 (CMD)", Badge: "CMD", Detail: "经典 Windows CMD (UTF-8)", Ready: true, Default: defaultName == "cmd",
			})
		}
		for _, distro := range discoverWSLDistros(ctx) {
			profiles = append(profiles, terminalProfile{
				ID: "wsl:" + distro, Kind: "wsl", Target: "windows", Shell: "wsl", Distro: distro,
				Name: "WSL · " + distro, Badge: "WSL", Detail: "Linux 子系统（24-bit 真彩直通）", Ready: true,
			})
		}
	} else {
		profiles = append(profiles, terminalProfile{
			ID: "default", Kind: "shell", Target: "windows", Shell: "",
			Name: "系统 Shell", Badge: "SH", Detail: "默认交互 Shell", Ready: true, Default: true,
		})
	}

	debianReady := p != nil && p.Container != ""
	debianDetail := "未创建项目容器，可在「环境」中启用"
	if debianReady {
		debianDetail = "隔离容器 /work（断网沙箱）"
	}
	profiles = append(profiles, terminalProfile{
		ID: "debian", Kind: "container", Target: "debian", Shell: "debian",
		Name: "Debian 13 隔离容器", Badge: "Deb", Detail: debianDetail, Ready: debianReady,
	})

	return map[string]any{"profiles": profiles}
}

type terminalCompletionItem struct {
	Label  string `json:"label"`
	Insert string `json:"insert"`
	Detail string `json:"detail,omitempty"`
	Kind   string `json:"kind"` // path | dir | branch | script
}

func (m *matrixComputer) terminalComplete(p *matrixProject, workdir, query string) map[string]any {
	baseDir := strings.TrimSpace(workdir)
	if baseDir == "" && p != nil {
		baseDir = m.projectPath(p)
	}
	if baseDir == "" || storage.IsUnsafeLocalPath(baseDir) {
		return map[string]any{"items": []terminalCompletionItem{}}
	}
	if st, err := os.Stat(baseDir); err != nil || !st.IsDir() {
		return map[string]any{"items": []terminalCompletionItem{}}
	}

	items := make([]terminalCompletionItem, 0, 24)
	trimmed := strings.TrimLeft(query, " \t")
	lower := strings.ToLower(trimmed)

	// 1. Contextual Git local branches for checkout/switch/merge/rebase/branch
	if strings.HasPrefix(lower, "git checkout ") || strings.HasPrefix(lower, "git switch ") ||
		strings.HasPrefix(lower, "git merge ") || strings.HasPrefix(lower, "git rebase ") ||
		strings.HasPrefix(lower, "git branch -d ") || strings.HasPrefix(lower, "git branch -D ") {
		parts := strings.Fields(trimmed)
		prefix := ""
		if !strings.HasSuffix(trimmed, " ") && len(parts) > 0 {
			prefix = parts[len(parts)-1]
		}
		for _, br := range readLocalGitBranches(baseDir) {
			if prefix == "" || strings.Contains(strings.ToLower(br), strings.ToLower(prefix)) {
				items = append(items, terminalCompletionItem{Label: br, Insert: br, Detail: "本地分支", Kind: "branch"})
				if len(items) >= 16 {
					break
				}
			}
		}
	}

	// 2. Contextual package.json scripts for npm run / pnpm run
	if strings.HasPrefix(lower, "npm run ") || strings.HasPrefix(lower, "pnpm run ") || strings.HasPrefix(lower, "yarn ") {
		parts := strings.Fields(trimmed)
		prefix := ""
		if !strings.HasSuffix(trimmed, " ") && len(parts) > 0 {
			prefix = parts[len(parts)-1]
		}
		for _, sc := range readPackageScripts(baseDir) {
			if prefix == "" || strings.Contains(strings.ToLower(sc.name), strings.ToLower(prefix)) {
				items = append(items, terminalCompletionItem{Label: sc.name, Insert: sc.name, Detail: sc.cmd, Kind: "script"})
				if len(items) >= 20 {
					break
				}
			}
		}
	}

	// 3. Fast filesystem path completion on the active token
	token := lastShellToken(trimmed)
	if len(items) < 24 && (token != "" || strings.HasSuffix(trimmed, " ")) {
		dirPart, namePrefix := splitCompletionPath(baseDir, token)
		if dirPart != "" && !storage.IsUnsafeLocalPath(dirPart) {
			if entries, err := os.ReadDir(dirPart); err == nil {
				sep := "/"
				if strings.Contains(token, `\`) {
					sep = `\`
				}
				basePrefix := ""
				if idx := strings.LastIndexAny(token, `/\`); idx >= 0 {
					basePrefix = token[:idx+1]
				}
				lowPrefix := strings.ToLower(namePrefix)
				for _, entry := range entries {
					name := entry.Name()
					if strings.HasPrefix(name, ".") && !strings.HasPrefix(namePrefix, ".") {
						continue
					}
					if lowPrefix != "" && !strings.HasPrefix(strings.ToLower(name), lowPrefix) {
						continue
					}
					kind := "path"
					insert := basePrefix + name
					detail := "文件"
					if entry.IsDir() {
						kind = "dir"
						insert += sep
						detail = "目录"
					}
					if strings.Contains(insert, " ") {
						insert = `"` + insert + `"`
					}
					items = append(items, terminalCompletionItem{Label: name, Insert: insert, Detail: detail, Kind: kind})
					if len(items) >= 24 {
						break
					}
				}
			}
		}
	}

	return map[string]any{"items": items}
}

func lastShellToken(s string) string {
	if s == "" || strings.HasSuffix(s, " ") || strings.HasSuffix(s, "\t") {
		return ""
	}
	i := strings.LastIndexAny(s, " \t")
	tok := s[i+1:]
	return strings.Trim(tok, `"'`)
}

func splitCompletionPath(baseDir, token string) (string, string) {
	if token == "" {
		return baseDir, ""
	}
	cleaned := strings.ReplaceAll(token, "/", string(filepath.Separator))
	if idx := strings.LastIndexAny(token, `/\`); idx >= 0 {
		dirPart := cleaned[:idx+1]
		namePrefix := cleaned[idx+1:]
		if filepath.IsAbs(dirPart) {
			return filepath.Clean(dirPart), namePrefix
		}
		return filepath.Clean(filepath.Join(baseDir, dirPart)), namePrefix
	}
	return baseDir, cleaned
}

func readLocalGitBranches(dir string) []string {
	cur := dir
	for i := 0; i < 6; i++ {
		heads := filepath.Join(cur, ".git", "refs", "heads")
		if st, err := os.Stat(heads); err == nil && st.IsDir() {
			var out []string
			_ = filepath.WalkDir(heads, func(path string, d os.DirEntry, err error) error {
				if err != nil || d.IsDir() || len(out) >= 32 {
					return nil
				}
				rel, e := filepath.Rel(heads, path)
				if e == nil {
					out = append(out, filepath.ToSlash(rel))
				}
				return nil
			})
			sort.Strings(out)
			return out
		}
		parent := filepath.Dir(cur)
		if parent == cur {
			break
		}
		cur = parent
	}
	return nil
}

type pkgScript struct{ name, cmd string }

func readPackageScripts(dir string) []pkgScript {
	data, err := os.ReadFile(filepath.Join(dir, "package.json"))
	if err != nil || len(data) > 512<<10 {
		return nil
	}
	var pkg struct {
		Scripts map[string]string `json:"scripts"`
	}
	if json.Unmarshal(data, &pkg) != nil || len(pkg.Scripts) == 0 {
		return nil
	}
	names := make([]string, 0, len(pkg.Scripts))
	for k := range pkg.Scripts {
		names = append(names, k)
	}
	sort.Strings(names)
	out := make([]pkgScript, 0, len(names))
	for _, k := range names {
		v := strings.TrimSpace(pkg.Scripts[k])
		if len(v) > 64 {
			v = v[:61] + "..."
		}
		out = append(out, pkgScript{name: k, cmd: v})
	}
	return out
}

// psInteractiveInit configures UTF-8/Unicode ConPTY encoding, a crisp welcome
// line, and a 2-line Starship-inspired 24-bit TrueColor prompt:
//   Line 1 (written via [Console]::Write + CRLF): icon, clean folder name
//   (hiding 24-hex project IDs), zero-spawn .git/HEAD branch, and last exit status.
//   Line 2 (returned cleanly as "╰─ PS> "): pure visible characters so PSReadLine
//   cursor math is 100% exact and never miswraps long input lines.
func psInteractiveInit(shellLabel string) string {
	if shellLabel == "" {
		shellLabel = "PowerShell"
	}
	init := powerShellEncoding(true) + "\n" +
		`$esc=[char]27; [Console]::Write("$esc[38;2;126;247;208m✦ Aieyra$esc[0m $esc[38;2;138;162;196m· ` + shellLabel + ` · TrueColor$esc[0m` + "`r`n" + `")` + "\n" +
		`function global:prompt {` +
		` $ok=$?; $ec=if($ok){0}elseif($null -ne $LASTEXITCODE -and $LASTEXITCODE -ne 0){$LASTEXITCODE}else{1};` +
		` $e=[char]27; $p=$executionContext.SessionState.Path.CurrentLocation.Path;` +
		` $leaf=Split-Path -Leaf $p; if([string]::IsNullOrWhiteSpace($leaf)){$leaf=$p};` +
		` if($leaf -match '^[a-f0-9]{24}$'){$leaf='workspace'};` +
		` $br=''; $d=$p; for($i=0;$i -lt 5 -and $d;$i++){ $hf=Join-Path $d '.git\HEAD'; if(Test-Path -LiteralPath $hf){ $h=(Get-Content -LiteralPath $hf -TotalCount 1 -ErrorAction SilentlyContinue); if($h -match '^ref:\s*refs/heads/(.+)$'){$br=$Matches[1]}; break }; $nd=Split-Path -Parent $d; if($nd -eq $d){break}; $d=$nd };` +
		` $seg="$e[38;2;92;114;148m╭─$e[0m $e[38;2;126;247;208m✦$e[0m $e[38;2;134;184;255m◈ $leaf$e[0m";` +
		` if($br){$seg+=" $e[38;2;216;166;255m⎇ $br$e[0m"};` +
		` if($ec -ne 0){$seg+=" $e[38;2;255;135;153m✗ $ec$e[0m"};` +
		` [Console]::Write("$e]133;D;$ec` + "`a" + `$e]9;9;$p` + "`a" + `$e]133;A` + "`a" + `$seg` + "`r`n" + `");` +
		` "╰─ PS> " }`
	return init
}

func (m *matrixComputer) terminal(ctx context.Context, p *matrixProject, r pcRequest) (any, error) {
	if r.Target != "windows" && r.Target != "debian" {
		return nil, errors.New("请选择 Windows 或 Debian 终端")
	}
	if r.Confirm != "" && r.Confirm != p.Owner {
		return nil, errors.New("终端项目已变化，请重新选择")
	}
	key := p.Owner + "-" + r.Target
	s := m.shells[key]
	if s == nil {
		dir := m.projectPath(p)
		if err := matrixEnsureDir(dir); err != nil {
			return nil, err
		}
		logDir := filepath.Join(m.root, "terminals", key)
		if err := matrixEnsureDir(logDir); err != nil {
			return nil, err
		}
		var err error
		s, err = newPrivateShellManager(m.config, dir, logDir)
		if err != nil {
			return nil, err
		}
		m.shells[key] = s
	}
	var result ShellResult
	switch r.Action {
	case "terminals":
		rows := s.Snapshots()
		for i := range rows {
			rows[i] = cleanMatrixSession(rows[i])
		}
		return rows, nil
	case "open":
		if !r.Multi && m.hasTerminal(p, r.Target) {
			return nil, errors.New("此项目已有同类终端，请直接接管")
		}
		live := 0
		for _, shell := range m.shells {
			for _, job := range shell.Snapshots() {
				if job.Pending() {
					live++
				}
			}
		}
		limit := 5
		if r.Multi {
			limit = 10
		}
		if live >= limit {
			return nil, errors.New("已达到同时打开终端上限，请先停止一个会话")
		}
		workdir := ""
		if strings.TrimSpace(r.Workdir) != "" {
			wd := strings.TrimSpace(r.Workdir)
			if storage.IsUnsafeLocalPath(wd) {
				return nil, errors.New("工作目录路径无效或不安全")
			}
			st, err := os.Stat(wd)
			if err != nil || !st.IsDir() {
				return nil, errors.New("所选目录不存在")
			}
			workdir = wd
		}
		label := strings.TrimSpace(r.Label)
		if r.Target == "debian" {
			if p.Container == "" {
				return nil, errors.New("请先创建项目环境")
			}
			e, err := m.engine(ctx, p.Backend)
			if err != nil {
				return nil, err
			}
			if err = m.prepare(ctx, e, p); err != nil {
				return nil, err
			}
			argv := e.argv(
				"exec", "-it",
				"-e", "TERM=xterm-256color",
				"-e", "COLORTERM=truecolor",
				"-e", "LANG=C.UTF-8",
				"-e", "LC_ALL=C.UTF-8",
				p.Container,
				"/bin/sh", "-c",
				`printf '\033[38;2;201;168;255m✦ Aieyra\033[0m \033[38;2;138;162;196m· Debian 13 · /work\033[0m\r\n'; export PS1='\033[38;2;201;168;255m◈ debian\033[0m \033[38;2;134;184;255m$(pwd)\033[0m $ '; if [ -x /bin/bash ]; then exec /bin/bash --norc -i; else exec /bin/sh -i; fi`,
			)
			if label == "" {
				label = "Debian"
			}
			result = s.startInteractive(ctx, argv[0], argv[1:], workdir, nil, label)
		} else {
			shellKind := strings.ToLower(strings.TrimSpace(r.Shell))
			shellBin, badge, err := findNamedShell(shellKind)
			if err != nil {
				return nil, err
			}
			if label == "" {
				label = badge
				if shellKind == "wsl" && r.Distro != "" {
					label = "WSL · " + r.Distro
				}
			}
			var args []string
			envOverrides := map[string]string{"POWERSHELL_UPDATECHECK": "Off"}
			switch platform.ShellWordName(shellBin) {
			case "pwsh", "powershell":
				shellTitle := "PowerShell"
				if platform.ShellWordName(shellBin) == "pwsh" {
					shellTitle = "PowerShell 7"
				}
				args = []string{"-NoLogo", "-NoProfile", "-NoExit", "-Command", psInteractiveInit(shellTitle)}
			case "cmd":
				init := `chcp 65001 >nul & cls & prompt $E[38;2;92;114;148m╭─$E[0m $E[38;2;158;197;248m◈ $P$E[0m$_$E[38;2;92;114;148m╰─$E[0m $E[38;2;126;247;208mCMD$E[0m$G `
				args = []string{"/k", init}
			case "wsl":
				distro := strings.TrimSpace(r.Distro)
				if distro != "" {
					if !validWSLDistro.MatchString(distro) {
						return nil, errors.New("无效的 WSL 发行版名称")
					}
					args = append(args, "-d", distro)
				}
				cdDir := workdir
				if cdDir == "" {
					cdDir = m.projectPath(p)
				}
				args = append(args, "--cd", cdDir)
				wslTag := "WSL"
				if distro != "" {
					wslTag = "WSL · " + distro
				}
				banner := `printf '\033[38;2;120;184;255m✦ Aieyra\033[0m \033[38;2;138;162;196m· ` + wslTag + ` · TrueColor\033[0m\r\n'; `
				args = append(args, "--", "sh", "-c", banner+`if [ -x /bin/bash ]; then exec /bin/bash -li; else exec "${SHELL:-/bin/sh}" -l; fi`)
			default:
				args = []string{"-i"}
			}
			result = s.startInteractive(ctx, shellBin, args, workdir, envOverrides, label)
		}
	default:
		job := s.job(r.SessionID)
		if job == nil {
			return nil, errors.New("此项目没有该终端")
		}
		if r.Confirm != "" || r.SessionGeneration != 0 {
			job.mu.Lock()
			generation := job.result.Generation
			job.mu.Unlock()
			if generation != r.SessionGeneration {
				return nil, errors.New("终端代次已变化，请重新选择")
			}
		}
		switch r.Action {
		case "read":
			result = job.terminalRead(r.Offset, r.secrets...)
		case "input", "stop":
			r.Terminate = r.Action == "stop"
			result = job.userInput(ctx, r.workspaceTerminalRequest)
		case "resize":
			result = job.resize(r.Columns, r.Rows)
		default:
			return nil, errors.New("未知终端操作")
		}
	}
	if !result.OK && result.Error != nil && result.SessionID == 0 {
		return nil, errors.New(result.Error.Message)
	}
	if r.Target == "debian" && r.Action != "read" {
		p.LastUse = time.Now().UTC()
	}
	return cleanMatrixSession(result), nil
}

func cleanMatrixSession(r ShellResult) ShellResult {
	r.Output, r.OutputRef, r.Cmd, r.Shell, r.Workdir = "", "", "", "", ""
	return r
}
