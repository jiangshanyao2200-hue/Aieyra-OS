package CORE

// A backend is selected by Matrix, never by a web page or a tool's command.
// All Docker operations use an explicit local endpoint. No global context changes.
import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"hash"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"time"
)

const matrixBaseSHA = "5ec7dc68216e75d1d4d4761474e99d8461a98d316537110314b137122a879e0f"
const matrixOwnerLabel = "io.aieyra.matrix"
const matrixHostLabel = "io.aieyra.computer"

// The hash binds new imports, project containers and disposable tool runners
// to this profile. No local path or Windows user name is stored in Docker.
func (m *matrixComputer) engineScope(backend string) string {
	root := filepath.Clean(m.root)
	if runtime.GOOS == "windows" {
		root = strings.ToLower(root)
	}
	return matrixSHA([]byte("matrix-v1\x00" + backend + "\x00" + root + "\x00" + m.state.ID))
}

var matrixDigest = regexp.MustCompile("^[0-9a-f]{64}$")

type matrixEngine interface {
	run(context.Context, time.Duration, ...string) (string, error)
	argv(...string) []string
	binding() string
}
type matrixCLI struct {
	prefix  []string
	profile string
}

func (e matrixCLI) binding() string { return e.profile }

func (e matrixCLI) argv(args ...string) []string {
	return append(append([]string{}, e.prefix...), args...)
}
func (e matrixCLI) run(ctx context.Context, timeout time.Duration, args ...string) (string, error) {
	return matrixCommand(ctx, timeout, nil, e.argv(args...)...)
}

type matrixBuffer struct {
	buf     bytes.Buffer
	clipped bool
}

func (b *matrixBuffer) Write(p []byte) (int, error) {
	n := len(p)
	if left := 64<<10 - b.buf.Len(); n > left {
		p = p[:left]
		b.clipped = true
	}
	_, _ = b.buf.Write(p)
	return n, nil
}
func matrixCommand(ctx context.Context, timeout time.Duration, input io.Reader, args ...string) (string, error) {
	if len(args) == 0 || args[0] == "" {
		return "", fmt.Errorf("未配置本地引擎")
	}
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, args[0], args[1:]...)
	hideModelWorker(cmd)
	cmd.WaitDelay = 2 * time.Second
	var out, bad matrixBuffer
	cmd.Stdout, cmd.Stderr, cmd.Stdin = &out, &bad, input
	err := cmd.Run()
	text := strings.TrimSpace(strings.ReplaceAll(out.buf.String(), "\x00", ""))
	if ctx.Err() != nil {
		return "", ctx.Err()
	}
	if err != nil {
		info := strings.TrimSpace(strings.ReplaceAll(bad.buf.String(), "\x00", ""))
		if info == "" {
			info = text
		}
		if info == "" {
			info = err.Error()
		}
		return "", fmt.Errorf("%s", string([]rune(info)[:min(420, len([]rune(info)))]))
	}
	if out.clipped {
		return "", errors.New("引擎回执过大，未继续执行")
	}
	return text, nil
}

func matrixLocalEngine(ctx context.Context, profile string) (matrixEngine, error) {
	bin, err := exec.LookPath("docker")
	if err != nil {
		return nil, fmt.Errorf("未找到 Docker，可启用内置 Debian 环境")
	}
	endpoint := os.Getenv("DOCKER_HOST")
	if endpoint == "" || os.Getenv("DOCKER_CONTEXT") != "" {
		endpoint, err = matrixCommand(ctx, 6*time.Second, nil, bin, "context", "inspect", "--format", "{{.Endpoints.docker.Host}}")
		if err != nil {
			return nil, err
		}
	}
	if !strings.HasPrefix(endpoint, "npipe:////./pipe/") && !strings.HasPrefix(endpoint, "unix:///") {
		return nil, errors.New("仅连接本机引擎，远程 Docker 上下文未使用")
	}
	return matrixCLI{prefix: []string{bin, "--host", endpoint}, profile: profile}, nil
}

func matrixBaseFile() string {
	return filepath.Join(ResourceRoot(), "..", "..", "中枢", "依赖", "Matrix", "Debian-13-amd64.wsl")
}
func verifyMatrixBase(file string) error { return verifyMatrixFile(file, 89228801, matrixBaseSHA) }
func verifyMatrixFile(file string, size int64, digest string) error {
	if runtime.GOARCH != "amd64" {
		return errors.New("此离线环境仅支持 x64，Windows 终端仍可用")
	}
	f, err := os.Open(file)
	if err != nil {
		return fmt.Errorf("内置 Debian 资源不可用，请修复安装包：%w", err)
	}
	defer f.Close()
	sum := sha256.New()
	n, err := io.Copy(sum, io.LimitReader(f, size+1))
	if err != nil || n != size || hex.EncodeToString(sum.Sum(nil)) != digest {
		return errors.New("Debian 安装包校验失败，已保留原文件")
	}
	return nil
}

const matrixShort = 10 * time.Second

var matrixImportCommand = matrixCommand

type countingHashReader struct {
	r io.Reader
	h hash.Hash
	n int64
}

func (c *countingHashReader) Read(p []byte) (int, error) {
	n, err := c.r.Read(p)
	if n > 0 {
		c.n += int64(n)
		_, _ = c.h.Write(p[:n])
	}
	return n, err
}

func matrixImport(ctx context.Context, engine matrixEngine, file string) (string, error) {
	return matrixImportVerified(ctx, engine, file, 89228801, matrixBaseSHA)
}

func matrixImportVerified(ctx context.Context, engine matrixEngine, file string, expectedSize int64, expectedSHA string) (string, error) {
	if !matrixDigest.MatchString(engine.binding()) {
		return "", errors.New("无法确认导入镜像的资料目录")
	}
	if err := verifyMatrixFile(file, expectedSize, expectedSHA); err != nil {
		return "", err
	}
	// Import by stdin also works with a managed WSL daemon. No paths, sockets or
	// account data are copied to the imported image. Hash the exact streamed bytes
	// to prevent TOCTOU swaps between verifyMatrixFile and docker image import.
	f, err := os.Open(file)
	if err != nil {
		return "", err
	}
	defer f.Close()
	stream := &countingHashReader{r: io.LimitReader(f, expectedSize+1), h: sha256.New()}
	id, err := matrixImportCommand(ctx, 3*time.Minute, stream, engine.argv("image", "import", "--change", "LABEL io.aieyra.debian="+expectedSHA, "--change", "LABEL "+matrixHostLabel+"="+engine.binding(), "--change", "CMD [\"/bin/sh\"]", "-")...)
	if err != nil {
		return "", err
	}
	if !matrixDigest.MatchString(strings.TrimPrefix(id, "sha256:")) {
		return "", errors.New("Debian 导入未返回有效镜像编号")
	}
	if stream.n != expectedSize || hex.EncodeToString(stream.h.Sum(nil)) != expectedSHA {
		_, _ = engine.run(context.WithoutCancel(ctx), matrixShort, "image", "rm", "-f", id)
		return "", errors.New("Debian 安装包在导入期间发生变化，已清理未认证镜像")
	}
	return id, nil
}

type matrixInstance struct {
	ID    string `json:"Id"`
	Name  string
	Image string
	State struct {
		Running  bool
		ExitCode int
	}
	Config struct{ Labels map[string]string }
}

func (p matrixProject) inspect(ctx context.Context, e matrixEngine) (matrixInstance, error) {
	var entry matrixInstance
	if !matrixDigest.MatchString(p.Container) || p.Owner == "" {
		return entry, errors.New("此项目没有可核验的容器")
	}
	data, err := e.run(ctx, matrixShort, "container", "inspect", "--format", "{{json .}}", p.Container)
	if err != nil {
		return entry, err
	}
	if json.Unmarshal([]byte(data), &entry) != nil || entry.ID != p.Container || entry.Config.Labels[matrixOwnerLabel] != p.Owner || entry.Image != p.Image || entry.Name != "/"+p.containerName() {
		return matrixInstance{}, errors.New("容器所有权或镜像不匹配，已拒绝操作")
	}
	if owner := entry.Config.Labels[matrixHostLabel]; owner != "" && owner != e.binding() {
		return matrixInstance{}, errors.New("容器来自另一份工作电脑资料，已保留")
	}
	return entry, nil
}

// Legacy 0.3.2 images have the verified base digest only. They can still
// start a project but are never deleted implicitly or on ambiguous proof.
func matrixImageIdentity(ctx context.Context, e matrixEngine, id string) (owned bool, err error) {
	if !matrixDigest.MatchString(strings.TrimPrefix(id, "sha256:")) {
		return false, errors.New("无效的基础镜像")
	}
	actual, err := e.run(ctx, matrixShort, "image", "inspect", "--format", `{{.Id}} {{index .Config.Labels "io.aieyra.debian"}} {{if index .Config.Labels "io.aieyra.computer"}}{{index .Config.Labels "io.aieyra.computer"}}{{end}}`, id)
	if err != nil {
		return false, errors.New("本地镜像不可用，请检查引擎后再修复")
	}
	expected := id + " " + matrixBaseSHA
	if actual == expected {
		return false, nil
	}
	if !matrixDigest.MatchString(e.binding()) || actual != expected+" "+e.binding() {
		return false, errors.New("基础镜像或所属资料不一致，原件已保留")
	}
	return true, nil
}
func (p matrixProject) containerName() string { return "aieyra-" + p.Owner }
func (p matrixProject) limits() []string {
	return []string{"--network", "none", "--cap-drop", "ALL", "--security-opt", "no-new-privileges=true", "--user", "65534:65534", "--read-only", "--tmpfs", "/tmp:rw,nosuid,nodev,size=64m,mode=1777", "--tmpfs", "/work:rw,nosuid,nodev,size=48m,mode=1777", "--workdir", "/work", "--env", "HOME=/work", "--pids-limit", "96", "--memory", "256m", "--memory-swap", "256m", "--cpus", "0.75", "--log-driver", "local", "--log-opt", "max-size=1m", "--log-opt", "max-file=2"}
}

func matrixAwaitCapacity(ctx context.Context, available func() uint64) error {
	deadline := time.NewTimer(15 * time.Second)
	defer deadline.Stop()
	for {
		if err := ctx.Err(); err != nil {
			return err
		}
		if memory := available(); memory == 0 || memory >= 768<<20 {
			return nil
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-deadline.C:
			return errors.New("可用内存不足，排队 15 秒后仍无法启动。请稍后重试")
		case <-time.After(750 * time.Millisecond):
		}
	}
}
