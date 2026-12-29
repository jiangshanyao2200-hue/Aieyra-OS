package CORE

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

// Only an explicit desktop request can create this private distribution.
// An existing distribution is never adopted, reset, stopped or upgraded.
func (m *matrixComputer) wslName() string { return "Aieyra-Matrix-" + m.state.ID }
func (m *matrixComputer) wslCommand(command ...string) []string {
	return append([]string{"wsl.exe", "--distribution", m.wslName(), "--user", "root", "--exec"}, command...)
}
func (m *matrixComputer) ownsDistro(ctx context.Context) error {
	if runtime.GOOS != "windows" || m.state.Distro == "" {
		return errors.New("尚未启用专用 Debian")
	}
	if err := matrixRegistered(m.wslName(), m.distroDir()); err != nil {
		return err
	}
	owner, err := matrixCommand(ctx, 30*time.Second, nil, m.wslCommand("/bin/cat", "/etc/aieyra-matrix-owner")...)
	if err != nil || owner != m.state.ID {
		return errors.New("无法确认专用 Debian 的归属，未更改其他发行版")
	}
	return nil
}
func (m *matrixComputer) engine(ctx context.Context, backend string) (matrixEngine, error) {
	switch backend {
	case "local":
		return matrixLocalEngine(ctx, m.engineScope(backend))
	case "debian":
		if m.state.Distro != "ready" && m.state.Distro != "engine" {
			return nil, errors.New("请先完成专用 Debian 的引擎装配")
		}
		if err := m.ownsDistro(ctx); err != nil {
			return nil, err
		}
		e := matrixCLI{prefix: m.wslCommand("/usr/bin/docker", "--host", "unix:///var/run/docker.sock"), profile: m.engineScope(backend)}
		if !m.guest.alive() {
			wake, stop := context.WithTimeout(ctx, 12*time.Second)
			defer stop()
			if err := awaitMatrixEngine(wake, e, 320*time.Millisecond); err != nil {
				return nil, err
			}
		}
		return e, nil
	default:
		return nil, errors.New("未选择可用的引擎")
	}
}

// A WSL guest can pass its owner check a little before Docker is ready.
// Retry the read-only health query, never the original work or import.
func awaitMatrixEngine(ctx context.Context, e matrixEngine, interval time.Duration) error {
	for {
		if err := ctx.Err(); err != nil {
			return err
		}
		server, err := e.run(ctx, matrixShort, "version", "--format", "{{.Server.Os}}/{{.Server.Arch}}")
		if err == nil {
			if server != "linux/amd64" {
				return errors.New("专用引擎架构不匹配，已保留项目")
			}
			return nil
		}
		select {
		case <-ctx.Done():
			if errors.Is(ctx.Err(), context.Canceled) {
				return ctx.Err()
			}
			return errors.New("专用引擎仍未就绪，稍后可刷新。未重复执行项目任务")
		case <-time.After(interval):
		}
	}
}

// Checkpoint before the non-repeatable import and again before writing
// the private marker. Cancellation is honored at the first safe boundary.
func (m *matrixComputer) importDistro(ctx context.Context) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	dir := m.distroDir()
	if m.state.Distro == "" || m.state.Distro == "importing" {
		_, err := os.Lstat(dir)
		if os.IsNotExist(err) {
			if err := m.checkpoint("importing"); err != nil {
				return err
			}
			if _, err := matrixCommand(context.WithoutCancel(ctx), 4*time.Minute, nil, "wsl.exe", "--import", m.wslName(), dir, m.base, "--version", "2"); err != nil {
				return fmt.Errorf("专用 Debian 导入未完成，已保留现场。%w", err)
			}
			if err = m.checkpoint("registered"); err != nil {
				return err
			}
		} else if m.state.Distro == "importing" && err == nil && m.ownsDistro(ctx) == nil {
			return m.checkpoint("imported")
		} else {
			return errors.New("专用目录已有内容，导入归属未能确认。保留原件，不会重复导入")
		}
	}
	if m.state.Distro == "registered" {
		if err := matrixRegistered(m.wslName(), dir); err != nil {
			return err
		}
		const marker = `file=/etc/aieyra-matrix-owner
if test -e "$file" || test -L "$file"; then
 test -f "$file" && test ! -L "$file" && test "$(cat "$file")" = "$1" || exit 1
else
 umask 077
 set -C
 printf '%s' "$1" >"$file"
fi`
		if _, err := matrixCommand(context.WithoutCancel(ctx), 45*time.Second, nil, m.wslCommand("/bin/sh", "-ec", marker, "owner", m.state.ID)...); err != nil {
			return errors.New("已导入，暂未确认专用 Debian 的标记。请在原位置继续安装")
		}
		if err := m.checkpoint("imported"); err != nil {
			return err
		}
	}
	if ctx.Err() != nil {
		return errors.New("已暂停。已保存专用 Debian，下次可继续装配")
	}
	return m.ownsDistro(ctx)
}

func (m *matrixComputer) beginInstall(ctx context.Context) error {
	m.installStep(1)
	if err := m.bundled(); err != nil {
		return err
	}
	m.installStep(2)
	if err := m.installation().check(m.state.Distro); err != nil {
		return err
	}
	if _, err := matrixCommand(ctx, 12*time.Second, nil, "wsl.exe", "--status"); err != nil {
		return fmt.Errorf("WSL 2 状态检查未通过，未开始新的导入。%w", err)
	}
	m.installStep(3)
	return m.importDistro(ctx)
}

func (m *matrixComputer) bootstrap(ctx context.Context) error {
	defer m.installStep(0)
	if err := m.beginInstall(ctx); err != nil {
		return err
	}
	m.installStep(4)
	// Private distro only. Keep a failed import available to resume without a download.
	const matrixEngineArchiveSHA = "a6a3eb67a283624a5d4afcc67a1912b4fc8b2b03af06e2bbde677d00631c15cf"
	const install = `export DEBIAN_FRONTEND=noninteractive
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
archive="$dir/engine.tar"
cat >"$archive"
printf '%s  %s\n' "` + matrixEngineArchiveSHA + `" "$archive" | sha256sum -c - >/dev/null
tar -xf "$archive" -C "$dir"
rm -f "$archive"
dpkg --unpack "$dir"/*.deb >/dev/null
dpkg --configure -a >/dev/null
test -z "$(dpkg --audit)"
docker --version
dockerd --version
command -v dockerd
systemctl start docker
/usr/bin/docker --host unix:///var/run/docker.sock version --format '{{.Server.Version}}'`
	if m.state.Distro == "imported" {
		archive := filepath.Join(filepath.Dir(m.base), "docker-debian13-amd64.tar")
		f, err := os.Open(archive)
		if err != nil {
			return err
		}
		defer f.Close()
		if err = ctx.Err(); err != nil {
			return err
		}
		if _, err = matrixCommand(context.WithoutCancel(ctx), 10*time.Minute, io.LimitReader(f, matrixEngineArchive+1), m.wslCommand("/bin/sh", "-ec", install)...); err != nil {
			return fmt.Errorf("已保留 Debian，可重试安装引擎。%w", err)
		}
		if err = m.checkpoint("engine"); err != nil {
			return err
		}
	}
	if ctx.Err() != nil {
		return errors.New("已暂停。引擎装配已保存，下次可继续自检")
	}
	m.installStep(5)
	engine, err := m.engine(ctx, "debian")
	if err != nil {
		return err
	}
	version, err := engine.run(ctx, matrixShort, "version", "--format", "{{.Server.Os}}/{{.Server.Arch}}")
	if err != nil || version != "linux/amd64" {
		return errors.New("专用引擎自检未通过，保留现有安装")
	}
	return m.checkpoint("ready")
}

func (m *matrixComputer) sleepDistro(ctx context.Context) error {
	for _, p := range m.state.Projects {
		if p.Backend == "debian" && p.Container != "" && p.Status != "已休眠" && p.Status != "已停止" {
			return errors.New("请先休眠或核验专用系统中的活动项目")
		}
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if m.state.Distro != "ready" {
		return errors.New("专用系统尚未就绪")
	}
	// Do not wake, terminate or force a shutdown of a distro to request
	// idle release. External WSL sessions must continue undisturbed.
	if err := matrixRegistered(m.wslName(), m.distroDir()); err != nil {
		return err
	}
	m.releaseGuest()
	return nil
}

var psSingleQuoteEscaper = strings.NewReplacer(
	"'", "''",
	"\u2018", "\u2018\u2018",
	"\u2019", "\u2019\u2019",
	"\u201a", "\u201a\u201a",
	"\u201b", "\u201b\u201b",
)

func matrixQuote(s string) string {
	if runtime.GOOS == "windows" {
		return "'" + psSingleQuoteEscaper.Replace(s) + "'"
	}
	return "'" + strings.ReplaceAll(s, "'", "'\"'\"'") + "'"
}
func matrixShell(args ...string) string {
	quoted := make([]string, len(args))
	for i, s := range args {
		quoted[i] = matrixQuote(s)
	}
	if runtime.GOOS == "windows" {
		return "& " + strings.Join(quoted, " ") + "; exit $LASTEXITCODE"
	}
	return "exec " + strings.Join(quoted, " ")
}

func (m *matrixComputer) uninstall(ctx context.Context, confirm string) error {
	if confirm != m.state.ID {
		return errors.New("需要确认当前专用发行版的标识")
	}
	for _, p := range m.state.Projects {
		if p.Backend == "debian" && p.Container != "" {
			return errors.New("专用环境仍有项目")
		}
	}
	if err := m.ownsDistro(ctx); err != nil {
		return err
	}
	if m.state.Distro == "ready" || m.state.Distro == "engine" {
		e, err := m.engine(ctx, "debian")
		if err != nil {
			return err
		}
		for _, cmd := range [][]string{{"ps", "-aq"}, {"volume", "ls", "-q"}} {
			ids, err := e.run(ctx, matrixShort, cmd...)
			if err != nil || ids != "" {
				return errors.New("专用环境中仍有容器或数据卷，已保留")
			}
		}
	}
	if _, err := matrixCommand(ctx, time.Minute, nil, "wsl.exe", "--unregister", m.wslName()); err != nil {
		return err
	}
	m.state.Distro = ""
	delete(m.state.Images, "debian")
	for _, p := range m.state.Projects {
		if p.Backend == "debian" {
			p.EngineVersion = ""
			p.Image = ""
			p.Stats = ""
			p.Status = "未启用"
		}
	}
	return m.save()
}
