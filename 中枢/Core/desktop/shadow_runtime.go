package desktop

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

const (
	envShadowLaunched = "AIEYRA_SHADOW_LAUNCHED"
	envInstallExe     = "AIEYRA_INSTALL_EXE"
	envNoShadow       = "AIEYRA_NO_SHADOW"
)

var validShadowTag = regexp.MustCompile(`^[a-fA-F0-9_-]{8,64}$`)

// The installer emits 32 hex digits. A missing build ID uses 16 digest digits.
var cacheImageTag = regexp.MustCompile(`^(?:[a-fA-F0-9]{16}|[a-fA-F0-9]{32})$`)

func fileDigest(file string) (int64, string, error) {
	f, err := os.Open(file)
	if err != nil {
		return 0, "", err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return 0, "", err
	}
	if !info.Mode().IsRegular() {
		return 0, "", fmt.Errorf("启动程序不是普通文件：%s", file)
	}
	h := sha256.New()
	n, err := io.Copy(h, f)
	if err != nil {
		return 0, "", err
	}
	return n, hex.EncodeToString(h.Sum(nil)), nil
}

func sameFileDigest(file string, wantSize int64, wantHash string) bool {
	info, err := os.Lstat(file)
	if err != nil || !info.Mode().IsRegular() || info.Size() != wantSize {
		return false
	}
	size, digest, err := fileDigest(file)
	return err == nil && size == wantSize && digest == wantHash
}

// ShouldShadowLaunch reports whether the launcher should run from a versioned
// copy under LOCALAPPDATA so rebuilding Aieyra OS.exe on Windows never fails
// with a file lock while OS or standalone modules are open.
func ShouldShadowLaunch() bool {
	return runtime.GOOS == "windows" && os.Getenv(envShadowLaunched) != "1" && os.Getenv(envNoShadow) != "1"
}

// ResolveInstalledExecutable returns the real installed Aieyra OS.exe path even
// when the current process is executing from a shadow copy.
func ResolveInstalledExecutable(currentExe string) (string, bool, error) {
	if os.Getenv(envShadowLaunched) != "1" {
		return currentExe, false, nil
	}
	installExe := os.Getenv(envInstallExe)
	if !filepath.IsAbs(installExe) {
		return "", true, fmt.Errorf("无效的安装程序路径")
	}
	info, err := os.Lstat(installExe)
	if err != nil || !info.Mode().IsRegular() {
		return "", true, fmt.Errorf("安装目录主程序不可用：%s", installExe)
	}
	entry := filepath.Join(filepath.Dir(installExe), "核心", "OS", "Client", "Desktop", "host", "main.cjs")
	if _, err := os.Stat(entry); err != nil {
		return "", true, fmt.Errorf("安装目录桌面运行文件不可用：%w", err)
	}
	return installExe, true, nil
}

// PrepareShadowExecutable publishes an immutable versioned copy of sourceExe
// inside cacheDir. Concurrent launches safely share the published image, and
// rebuilding sourceExe is never blocked by a running shadow process.
func PrepareShadowExecutable(sourceExe, cacheDir, tag string) (string, error) {
	return prepareShadowExecutable(sourceExe, cacheDir, tag, nil)
}

// StartShadow keeps this build reserved until Windows has started the child.
// A failed start releases the reservation without pruning other builds.
func StartShadow(installExe, cacheDir, tag string, args []string, extraEnv ...string) error {
	_, err := prepareShadowExecutable(installExe, cacheDir, tag, func(target string) error {
		return LaunchShadow(target, installExe, args, extraEnv...)
	})
	return err
}

func prepareShadowExecutable(sourceExe, cacheDir, tag string, start func(string) error) (string, error) {
	if !filepath.IsAbs(sourceExe) || !filepath.IsAbs(cacheDir) {
		return "", fmt.Errorf("运行缓存路径必须为绝对路径")
	}
	if err := storage.CheckProfilePath(cacheDir); err != nil {
		return "", err
	}
	size, digest, err := fileDigest(sourceExe)
	if err != nil {
		return "", err
	}
	id := strings.ToLower(strings.TrimSpace(tag))
	if !validShadowTag.MatchString(id) {
		id = digest[:16]
	}
	ext := filepath.Ext(sourceExe)
	target := filepath.Join(cacheDir, "aieyra-os-"+id+ext)
	if err := storage.CheckProfilePath(target); err != nil {
		return "", err
	}
	release, err := holdShadowName(target, false)
	if err != nil {
		return "", err
	}
	defer release()
	ready := func() (string, error) {
		if start != nil {
			if err := start(target); err != nil {
				return "", err
			}
		}
		pruneShadowImages(cacheDir, filepath.Base(target), ext)
		return target, nil
	}
	if sameFileDigest(target, size, digest) {
		return ready()
	}
	if err := os.MkdirAll(cacheDir, 0700); err != nil {
		return "", err
	}
	tmp, err := os.CreateTemp(cacheDir, "aieyra-os-stage-*.tmp")
	if err != nil {
		return "", err
	}
	tmpPath := tmp.Name()
	defer os.Remove(tmpPath)
	src, err := os.Open(sourceExe)
	if err != nil {
		_ = tmp.Close()
		return "", err
	}
	_, copyErr := io.Copy(tmp, src)
	_ = src.Close()
	if copyErr != nil {
		_ = tmp.Close()
		return "", copyErr
	}
	if err := tmp.Sync(); err != nil {
		_ = tmp.Close()
		return "", err
	}
	if err := tmp.Close(); err != nil {
		return "", err
	}
	if runtime.GOOS != "windows" {
		_ = os.Chmod(tmpPath, 0700)
	}
	if !sameFileDigest(tmpPath, size, digest) {
		return "", fmt.Errorf("运行副本校验不一致，请重试")
	}
	if err := publishShadowImage(tmpPath, target); err != nil {
		// Another process may have won the same build. Accept only its exact
		// bytes, without replacing a different image under a reused build ID.
		if check := storage.CheckProfilePath(target); check != nil {
			return "", check
		}
		if !sameFileDigest(target, size, digest) {
			return "", fmt.Errorf("无法发布运行副本：%w", err)
		}
	}
	return ready()
}

func pruneShadowImages(cacheDir, keepName, ext string) {
	entries, err := os.ReadDir(cacheDir)
	if err != nil {
		return
	}
	for _, entry := range entries {
		name := entry.Name()
		if entry.IsDir() || strings.EqualFold(name, keepName) {
			continue
		}
		tail, prefix := strings.CutPrefix(name, "aieyra-os-")
		if !prefix || len(tail) <= len(ext) || !strings.EqualFold(tail[len(tail)-len(ext):], ext) {
			continue
		}
		if cacheImageTag.MatchString(tail[:len(tail)-len(ext)]) {
			path := filepath.Join(cacheDir, name)
			if release, err := holdShadowName(path, true); err == nil {
				_ = os.Remove(path)
				release()
			}
		}
	}
}

// LaunchShadow starts the shadow executable detached from the stub launcher so
// the installed Aieyra OS.exe is unlocked immediately.
func LaunchShadow(shadowExe, installExe string, args []string, extraEnv ...string) error {
	cmd := exec.Command(shadowExe, args...)
	cmd.Dir = filepath.Dir(installExe)
	var env []string
	for _, entry := range os.Environ() {
		key, _, _ := strings.Cut(strings.ToUpper(entry), "=")
		if key == envShadowLaunched || key == envInstallExe {
			continue
		}
		env = append(env, entry)
	}
	env = append(env, envShadowLaunched+"=1", envInstallExe+"="+installExe)
	env = append(env, extraEnv...)
	cmd.Env = env
	if err := cmd.Start(); err != nil {
		return err
	}
	return cmd.Process.Release()
}
