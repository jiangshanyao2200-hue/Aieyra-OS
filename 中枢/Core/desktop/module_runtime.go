// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/host/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: reuseModuleRuntime; acquireModuleRuntime; ValidateDesktopModule
// Impact: python -B scripts/code-atlas.py show Core/host/module_runtime.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package desktop

import (
	"bufio"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"time"

	programcontract "github.com/aieyra/aieyra-os/program/contract"

	agent "github.com/aieyra/aieyra-os/CORE"
	"github.com/aieyra/aieyra-os/CORE/modules"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

var errBoundedFileTooLarge = errors.New("file exceeds limit")

func isUNCPath(p string) bool {
	return storage.IsUnsafeLocalPath(p)
}

func readBoundedRegularFile(path string, maxBytes int64) ([]byte, error) {
	if strings.ContainsAny(path, "\x00\r\n") || isUNCPath(path) {
		return nil, fmt.Errorf("目标路径无效：%s", path)
	}
	if err := storage.CheckProfilePath(path); err != nil {
		return nil, err
	}
	linfo, err := os.Lstat(path)
	if err != nil {
		return nil, err
	}
	if !linfo.Mode().IsRegular() || storage.IsRedirectedEntry(path, linfo) {
		return nil, fmt.Errorf("目标不是普通文件：%s", path)
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	finfo, err := f.Stat()
	if err != nil {
		return nil, err
	}
	if !finfo.Mode().IsRegular() || !os.SameFile(linfo, finfo) {
		return nil, fmt.Errorf("目标文件身份异常：%s", path)
	}
	if finfo.Size() > maxBytes {
		return nil, errBoundedFileTooLarge
	}
	data, err := io.ReadAll(io.LimitReader(f, maxBytes+1))
	if err != nil {
		return nil, err
	}
	if int64(len(data)) > maxBytes {
		return nil, errBoundedFileTooLarge
	}
	return data, nil
}

const (
	moduleHandshakeTimeout = 2 * time.Second
	moduleRequestTimeout   = 30 * time.Second
)

type moduleDeniedError struct {
	err error
}

func (e moduleDeniedError) Error() string { return e.err.Error() }
func (e moduleDeniedError) Unwrap() error { return e.err }

func isTransientDiscoveryReadErr(err error) bool {
	if err == nil {
		return false
	}
	var errno syscall.Errno
	if errors.As(err, &errno) {
		// Windows ERROR_SHARING_VIOLATION (32) or ERROR_LOCK_VIOLATION (33) during atomic os.json update.
		return errno == 32 || errno == 33
	}
	return false
}

// LaunchOptions describes how a launcher interacts with an existing OS runtime.
type LaunchOptions struct {
	Module          string
	Restart         bool
	ExpectedBuildID string
	WaitHandoff     bool
}

// ReuseModuleRuntime delegates a launch to an already-running OS module host.
func ReuseModuleRuntime(config, module string) (bool, error) {
	reused, _, err := ReuseModuleRuntimeWithOptions(config, LaunchOptions{Module: module})
	return reused, err
}

func reuseModuleRuntime(config, module string) (bool, error) {
	return ReuseModuleRuntime(config, module)
}

// ReuseModuleRuntimeWithOptions delegates a launch, upgrade handoff, or hot
// restart to an already-running OS module host.
func ReuseModuleRuntimeWithOptions(config string, opts LaunchOptions) (reused bool, handedOff bool, err error) {
	return reuseModuleRuntimeAt(agent.PrivatePaths(config).Runtime, opts)
}

// Discovery is only a hint. Authenticate the live loopback peer before reuse.
// If no live runtime holds runtime.lock, a corrupt os.json or stale port
// pointing at an unrelated loopback service must fall through so startup can
// self-heal via acquireRuntimeLockOptions instead of bricking.
func reuseModuleRuntimeAt(runtime string, opts LaunchOptions) (bool, bool, error) {
	reused, handedOff, err := reuseModuleAtOptions(runtime, opts)
	if err == nil {
		return reused, handedOff, nil
	}
	modDir := filepath.Join(runtime, "modules")
	if st, statErr := os.Stat(modDir); statErr != nil || !st.IsDir() {
		return reused, handedOff, err
	}
	unlock, busy, lockErr := tryAcquireRuntimeLock(modDir)
	if lockErr != nil {
		return reused, handedOff, err
	}
	if !busy {
		unlock()
		return false, false, nil
	}
	if isTransientDiscoveryReadErr(err) {
		return false, false, nil
	}
	return reused, handedOff, err
}

func reuseModuleAtOptions(runtime string, opts LaunchOptions) (bool, bool, error) {
	data, err := readBoundedRegularFile(filepath.Join(runtime, "modules", "os.json"), 8192)
	if err != nil {
		if os.IsNotExist(err) {
			return false, false, nil
		}
		if errors.Is(err, errBoundedFileTooLarge) {
			return false, false, fmt.Errorf("模块发现记录无效，原文件已保留")
		}
		return false, false, err
	}
	var record struct {
		Protocol string `json:"protocol"`
		ID       string `json:"id"`
		Port     int    `json:"port"`
		PID      int    `json:"pid"`
		Token    string `json:"token"`
	}
	if json.Unmarshal(data, &record) != nil || record.Protocol != "aieyra-module/1" || record.ID != "os" || record.Port < 1 || record.Port > 65535 || len(record.Token) != 64 {
		return false, false, fmt.Errorf("模块发现记录无效，原文件已保留")
	}
	conn, err := net.DialTimeout("tcp", fmt.Sprintf("127.0.0.1:%d", record.Port), 800*time.Millisecond)
	if err != nil {
		return false, false, nil
	}
	defer conn.Close()
	// Bound the unauthenticated hello/welcome handshake tightly so a stale os.json
	// pointing at a recycled unrelated loopback service cannot stall startup for 30s.
	_ = conn.SetDeadline(time.Now().Add(moduleHandshakeTimeout))
	reader := bufio.NewReaderSize(conn, 64*1024)
	read := func() (map[string]any, error) {
		line, err := reader.ReadSlice('\n')
		if err != nil {
			return nil, err
		}
		var value map[string]any
		err = json.Unmarshal(line, &value)
		return value, err
	}
	if err = json.NewEncoder(conn).Encode(map[string]any{"type": "hello", "token": record.Token}); err != nil {
		return true, false, err
	}
	welcome, err := read()
	if err != nil {
		return true, false, err
	}
	if welcome["type"] != "welcome" || welcome["module"] != "os" || welcome["pid"] != float64(record.PID) {
		return true, false, fmt.Errorf("模块身份核验未通过")
	}
	_ = conn.SetDeadline(time.Now().Add(moduleRequestTimeout))
	const maxModuleSkipFrames = 1024
	sendRequest := func(id, method string, params map[string]any) (map[string]any, error) {
		if err := json.NewEncoder(conn).Encode(map[string]any{"type": "request", "id": id, "method": method, "params": params}); err != nil {
			return nil, err
		}
		for skipped := 0; skipped < maxModuleSkipFrames; skipped++ {
			reply, err := read()
			if err != nil {
				return nil, err
			}
			if reply["type"] == "response" && reply["id"] == id {
				return reply, nil
			}
		}
		return nil, fmt.Errorf("模块响应超出允许帧数上限")
	}
	runningBuildID, _ := welcome["build_id"].(string)
	wantUpgrade := !opts.Restart && opts.ExpectedBuildID != "" && runningBuildID != "" && runningBuildID != opts.ExpectedBuildID
	if opts.Restart || wantUpgrade {
		handoffParams := map[string]any{
			"module":  opts.Module,
			"force":   opts.Restart,
			"upgrade": wantUpgrade,
		}
		reply, err := sendRequest("handoff", "runtime_handoff", handoffParams)
		if err != nil {
			return true, false, err
		}
		if reply["ok"] == true {
			result, _ := reply["result"].(map[string]any)
			if result["handed_off"] == true {
				return false, true, nil
			}
			return true, false, nil
		}
		errMsg, _ := reply["error"].(string)
		// Backward compatibility: older host without runtime_handoff falls back to module_action on upgrade check.
		if !wantUpgrade || errMsg != "模块不支持此操作" {
			if opts.Restart {
				return true, false, moduleDeniedError{fmt.Errorf("现有运行时未能热重启：%v", reply["error"])}
			}
			return true, false, moduleDeniedError{fmt.Errorf("现有运行时未能切换新版：%v", reply["error"])}
		}
	}
	params := map[string]any{}
	if opts.Module != "" {
		params["module"] = opts.Module
		params["action"] = "detach"
	}
	reply, err := sendRequest("launch", "module_action", params)
	if err != nil {
		return true, false, err
	}
	if reply["ok"] != true {
		return true, false, moduleDeniedError{fmt.Errorf("现有运行时未能打开模块：%v", reply["error"])}
	}
	return true, false, nil
}

// Held by the Core for its lifetime. Concurrent launches wait for discovery,
// never create competing chat or browser owners while the first is starting.
func acquireModuleRuntime(config string, opts LaunchOptions) (func(), bool, error) {
	runtime := agent.PrivatePaths(config).Runtime
	return acquireRuntimeLockOptions(filepath.Join(runtime, "modules"), runtime, opts)
}

func tryAcquireRuntimeLock(dir string) (unlock func(), busy bool, err error) {
	lockPath := filepath.Join(dir, "runtime.lock")
	if strings.ContainsAny(lockPath, "\x00\r\n") || isUNCPath(lockPath) {
		return nil, false, fmt.Errorf("运行锁路径无效：%s", lockPath)
	}
	if err := storage.CheckProfilePath(lockPath); err != nil {
		return nil, false, err
	}
	for attempt := 0; attempt < 8; attempt++ {
		if info, lerr := os.Lstat(lockPath); lerr == nil {
			if !info.Mode().IsRegular() || storage.IsRedirectedEntry(lockPath, info) {
				return nil, false, fmt.Errorf("运行锁路径不是普通文件：%s", lockPath)
			}
		} else if !os.IsNotExist(lerr) {
			return nil, false, lerr
		}
		file, err := os.OpenFile(lockPath, os.O_CREATE|os.O_RDWR, 0600)
		if err != nil {
			return nil, false, err
		}
		if lockModuleRuntime(file) != nil {
			_ = file.Close()
			return nil, true, nil
		}
		// Verify inode identity AFTER acquiring the exclusive lock so an unlink
		// race before flock cannot grant two concurrent owners different inodes.
		finfo, statErr := file.Stat()
		afterInfo, afterErr := os.Lstat(lockPath)
		if statErr == nil && afterErr == nil && finfo.Mode().IsRegular() && afterInfo.Mode().IsRegular() && !storage.IsRedirectedEntry(lockPath, afterInfo) && os.SameFile(afterInfo, finfo) {
			return func() { _ = file.Close() }, false, nil
		}
		_ = file.Close()
		if statErr != nil {
			return nil, false, statErr
		}
		if afterErr != nil && !os.IsNotExist(afterErr) {
			return nil, false, afterErr
		}
		if afterErr == nil && (!afterInfo.Mode().IsRegular() || storage.IsRedirectedEntry(lockPath, afterInfo)) {
			return nil, false, fmt.Errorf("运行锁文件身份异常：%s", lockPath)
		}
	}
	return nil, false, fmt.Errorf("运行锁文件并发变化，请重试：%s", lockPath)
}

func acquireRuntimeLockOptions(dir, runtime string, opts LaunchOptions) (func(), bool, error) {
	if err := os.MkdirAll(dir, 0700); err != nil {
		return nil, false, err
	}
	waitingHandoff := opts.WaitHandoff
	deadline := time.Now().Add(35 * time.Second)
	discoveryGrace := time.Now().Add(2 * time.Second)
	var lastErr error
	for {
		if !waitingHandoff {
			reused, handedOff, err := reuseModuleAtOptions(runtime, opts)
			if err == nil {
				if reused {
					return nil, true, nil
				}
				if handedOff {
					waitingHandoff = true
				}
			} else {
				// If no live OS runtime holds runtime.lock, os.json is stale or corrupted
				// (e.g. crash left a truncated file or a dead PID whose port was recycled).
				// Acquire the lock directly so startup self-heals instead of bricking.
				unlock, busy, lockErr := tryAcquireRuntimeLock(dir)
				if lockErr != nil {
					return nil, false, lockErr
				}
				if !busy {
					return unlock, false, nil
				}
				// Only an explicit rejection from an authenticated live peer is terminal immediately.
				// Handshake I/O errors (EOF/reset/sharing violation) retry until the full 35s deadline,
				// while persistent corrupt os.json / identity mismatch retries for a short startup grace
				// window so fresh instances booting after a crash can rewrite os.json without stalling 35s.
				var denied moduleDeniedError
				if errors.As(err, &denied) {
					return nil, reused, err
				}
				if !isTransientDiscoveryReadErr(err) && !errors.Is(err, io.EOF) && !errors.Is(err, io.ErrUnexpectedEOF) && time.Now().After(discoveryGrace) {
					return nil, reused, err
				}
				lastErr = err
			}
		}
		unlock, busy, err := tryAcquireRuntimeLock(dir)
		if err != nil {
			return nil, false, err
		}
		if !busy {
			return unlock, false, nil
		}
		if time.Now().After(deadline) {
			if lastErr != nil {
				return nil, false, lastErr
			}
			return nil, false, fmt.Errorf("现有运行时尚未就绪，请稍后重试")
		}
		time.Sleep(200 * time.Millisecond)
	}
}

func handoffMainHidden(config string) bool {
	file := filepath.Join(agent.PrivatePaths(config).Runtime, "modules", "handoff.json")
	data, err := readBoundedRegularFile(file, 16384)
	if err != nil {
		return false
	}
	var state struct {
		Schema    int   `json:"schema"`
		CreatedAt int64 `json:"created_at"`
		MainOpen  bool  `json:"main_open"`
	}
	if json.Unmarshal(data, &state) != nil || state.Schema != 1 {
		return false
	}
	age := time.Now().UnixMilli() - state.CreatedAt
	if age < -5000 || age > 90000 {
		return false
	}
	return !state.MainOpen
}

// ValidateDesktopModule reads the same public catalog as the native host.
func ValidateDesktopModule(root, id string) error {
	if id == "" {
		return nil
	}
	data, err := readBoundedRegularFile(filepath.Join(root, "Client/Desktop", "host", "module-catalog.json"), 32768)
	if err != nil {
		if errors.Is(err, errBoundedFileTooLarge) {
			return fmt.Errorf("模块目录无效")
		}
		return fmt.Errorf("模块目录不可读：%w", err)
	}
	var catalog []struct {
		ID         string `json:"id"`
		Detachable *bool  `json:"detachable"`
	}
	if json.Unmarshal(data, &catalog) != nil {
		return fmt.Errorf("模块目录无效")
	}
	for _, row := range catalog {
		if row.ID == id {
			if row.Detachable != nil && !*row.Detachable {
				product := os.Getenv("AIEYRA_PRODUCT_NAME")
				if product == "" {
					product = "Aieyra OS"
				}
				return fmt.Errorf("首页固定在 OS 主窗口，请直接启动 %s", product)
			}
			return nil
		}
	}
	// Native Programs own their navigation since the desktop relocation.
	// This only validates a launch name; the running host still performs the
	// shared package admission, including disabled or uninstalled packages.
	programRoot := filepath.Join(root, "Program", "official")
	data, err = readBoundedRegularFile(filepath.Join(programRoot, "catalog.json"), 32768)
	if err != nil {
		if errors.Is(err, errBoundedFileTooLarge) {
			return fmt.Errorf("程序目录无效")
		}
		return fmt.Errorf("程序目录不可读：%w", err)
	}
	var folders []string
	if json.Unmarshal(data, &folders) != nil || len(folders) > 64 {
		return fmt.Errorf("程序目录无效")
	}
	validFolder := regexp.MustCompile(`^[a-z][a-z0-9_-]{0,47}$`)
	for _, folder := range folders {
		if !validFolder.MatchString(folder) {
			return fmt.Errorf("程序目录身份无效")
		}
		if folder != id {
			continue
		}
		base := filepath.Join(programRoot, folder)
		data, err = readBoundedRegularFile(filepath.Join(base, "manifest.json"), modules.MaxManifest)
		if err != nil {
			if errors.Is(err, errBoundedFileTooLarge) {
				return fmt.Errorf("程序清单身份无效")
			}
			return fmt.Errorf("程序清单不可读：%w", err)
		}
		manifest, err := modules.DecodeManifest(data)
		if err != nil || manifest.ID != "aieyra."+folder || manifest.Kind != "program" {
			return fmt.Errorf("程序清单身份无效")
		}
		entry := manifest.Entrypoints["program"]
		_, declared := manifest.Files[entry]
		if modules.FileName(entry) != nil || !declared {
			return fmt.Errorf("程序定义入口无效")
		}
		data, err = readBoundedRegularFile(filepath.Join(base, entry), 64<<10)
		if err != nil {
			if errors.Is(err, errBoundedFileTooLarge) {
				return fmt.Errorf("程序导航与目录不一致")
			}
			return fmt.Errorf("程序定义不可读：%w", err)
		}
		files := map[string]bool{}
		for name := range manifest.Files {
			files[name] = true
		}
		definition, err := programcontract.Decode(data, files)
		if err != nil || definition.Desktop.Native != folder {
			return fmt.Errorf("程序导航与目录不一致")
		}
		return nil
	}
	return fmt.Errorf("未知模块：%s", id)
}
