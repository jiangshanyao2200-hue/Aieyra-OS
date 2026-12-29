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
	"time"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

const staleShadowStageAge = time.Hour

const (
	envShadowLaunched = "AIEYRA_SHADOW_LAUNCHED"
	envInstallExe     = "AIEYRA_INSTALL_EXE"
	envNoShadow       = "AIEYRA_NO_SHADOW"
)

var validShadowTag = regexp.MustCompile(`^[a-fA-F0-9_-]{8,64}$`)

// The installer emits 32 hex digits. A missing build ID uses 16 digest digits.
var cacheImageTag = regexp.MustCompile(`^(?:[a-fA-F0-9]{16}|[a-fA-F0-9]{32})$`)

func sameCleanPath(a, b string) bool {
	ca, cb := filepath.Clean(a), filepath.Clean(b)
	if runtime.GOOS == "windows" {
		return strings.EqualFold(ca, cb)
	}
	return ca == cb
}

func fileDigest(file string) (int64, string, error) {
	linfo, err := os.Lstat(file)
	if err != nil {
		return 0, "", err
	}
	if !linfo.Mode().IsRegular() || storage.IsRedirectedEntry(file, linfo) {
		return 0, "", fmt.Errorf("启动程序不是普通文件：%s", file)
	}
	f, err := os.Open(file)
	if err != nil {
		return 0, "", err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return 0, "", err
	}
	if !info.Mode().IsRegular() || !os.SameFile(linfo, info) {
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
	linfo, err := os.Lstat(file)
	if err != nil || !linfo.Mode().IsRegular() || storage.IsRedirectedEntry(file, linfo) || linfo.Size() != wantSize {
		return false
	}
	f, err := os.Open(file)
	if err != nil {
		return false
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() || !os.SameFile(linfo, info) || info.Size() != wantSize {
		return false
	}
	h := sha256.New()
	n, err := io.Copy(h, f)
	return err == nil && n == wantSize && hex.EncodeToString(h.Sum(nil)) == wantHash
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
	if storage.IsUnsafeLocalPath(installExe) || !filepath.IsAbs(installExe) {
		return "", true, fmt.Errorf("无效的安装程序路径")
	}
	if currentExe != "" && filepath.IsAbs(currentExe) && !storage.IsUnsafeLocalPath(currentExe) {
		curDir := filepath.Dir(currentExe)
		instDir := filepath.Dir(installExe)
		if !sameCleanPath(curDir, instDir) {
			curEntry := filepath.Join(curDir, "核心", "OS", "Client", "Desktop", "host", "main.cjs")
			if st, err := os.Lstat(curEntry); err == nil && st.Mode().IsRegular() && !storage.IsRedirectedEntry(curEntry, st) {
				return "", true, fmt.Errorf("禁止在已安装目录通过环境变量重定向启动主程序")
			}
			if curInfo, err := os.Lstat(currentExe); err == nil && curInfo.Mode().IsRegular() {
				if !strings.HasPrefix(strings.ToLower(filepath.Base(currentExe)), "aieyra-os-") {
					return "", true, fmt.Errorf("当前进程不是合法的影子运行副本")
				}
			}
		}
	}
	if err := storage.CheckProfilePath(installExe); err != nil {
		return "", true, fmt.Errorf("安装目录主程序路径经过符号链接或重解析点：%s", installExe)
	}
	info, err := os.Lstat(installExe)
	if err != nil || !info.Mode().IsRegular() || storage.IsRedirectedEntry(installExe, info) {
		return "", true, fmt.Errorf("安装目录主程序不可用：%s", installExe)
	}
	entry := filepath.Join(filepath.Dir(installExe), "核心", "OS", "Client", "Desktop", "host", "main.cjs")
	if err := storage.CheckProfilePath(entry); err != nil {
		return "", true, fmt.Errorf("安装目录桌面运行文件路径经过符号链接或重解析点：%s", entry)
	}
	entryInfo, err := os.Lstat(entry)
	if err != nil || !entryInfo.Mode().IsRegular() || storage.IsRedirectedEntry(entry, entryInfo) {
		if err != nil {
			return "", true, fmt.Errorf("安装目录桌面运行文件不可用：%w", err)
		}
		return "", true, fmt.Errorf("安装目录桌面运行文件不是普通文件：%s", entry)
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
	if storage.IsUnsafeLocalPath(sourceExe) || storage.IsUnsafeLocalPath(cacheDir) || !filepath.IsAbs(sourceExe) || !filepath.IsAbs(cacheDir) {
		return "", fmt.Errorf("运行缓存路径必须为本机绝对路径")
	}
	if err := storage.CheckProfilePath(sourceExe); err != nil {
		return "", err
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
	srcLinfo, err := os.Lstat(sourceExe)
	if err != nil || !srcLinfo.Mode().IsRegular() || storage.IsRedirectedEntry(sourceExe, srcLinfo) {
		_ = tmp.Close()
		return "", fmt.Errorf("启动程序不是普通文件：%s", sourceExe)
	}
	src, err := os.Open(sourceExe)
	if err != nil {
		_ = tmp.Close()
		return "", err
	}
	srcInfo, statErr := src.Stat()
	if statErr != nil || !srcInfo.Mode().IsRegular() || !os.SameFile(srcLinfo, srcInfo) || srcInfo.Size() != size {
		_ = src.Close()
		_ = tmp.Close()
		return "", fmt.Errorf("运行副本源文件已变化，请重试")
	}
	copied, copyErr := io.Copy(tmp, io.LimitReader(src, size+1))
	_ = src.Close()
	if copyErr != nil || copied != size {
		_ = tmp.Close()
		if copyErr != nil {
			return "", copyErr
		}
		return "", fmt.Errorf("运行副本复制大小不一致，请重试")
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
		// Clean up only abandoned stage temp files from crashed launches (> 1h old),
		// preserving any active concurrent stage or fresh user-retained temp files.
		if strings.HasPrefix(name, "aieyra-os-stage-") && strings.HasSuffix(strings.ToLower(name), ".tmp") {
			if info, err := entry.Info(); err == nil && info.Mode().IsRegular() && time.Since(info.ModTime()) > staleShadowStageAge {
				_ = os.Remove(filepath.Join(cacheDir, name))
			}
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

func buildShadowEnv(baseEnv []string, installExe string, extraEnv ...string) []string {
	override := map[string]string{
		envShadowLaunched: envShadowLaunched + "=1",
		envInstallExe:     envInstallExe + "=" + installExe,
	}
	order := []string{envShadowLaunched, envInstallExe}
	for _, entry := range extraEnv {
		key, _, ok := strings.Cut(entry, "=")
		upper := strings.ToUpper(strings.TrimSpace(key))
		if !ok || upper == "" || upper == envShadowLaunched || upper == envInstallExe {
			continue
		}
		if _, exists := override[upper]; !exists {
			order = append(order, upper)
		}
		override[upper] = entry
	}
	env := make([]string, 0, len(baseEnv)+len(order))
	for _, entry := range baseEnv {
		key, _, ok := strings.Cut(entry, "=")
		if !ok {
			continue
		}
		if _, blocked := override[strings.ToUpper(key)]; blocked {
			continue
		}
		env = append(env, entry)
	}
	for _, k := range order {
		env = append(env, override[k])
	}
	return env
}

// LaunchShadow starts the shadow executable detached from the stub launcher so
// the installed Aieyra OS.exe is unlocked immediately.
func LaunchShadow(shadowExe, installExe string, args []string, extraEnv ...string) error {
	cmd := exec.Command(shadowExe, args...)
	cmd.Dir = filepath.Dir(installExe)
	cmd.Env = buildShadowEnv(os.Environ(), installExe, extraEnv...)
	if err := cmd.Start(); err != nil {
		return err
	}
	return cmd.Process.Release()
}
