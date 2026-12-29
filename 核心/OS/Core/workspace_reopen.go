// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: reopenPolicy; shutdownStamp; startupReopenPolicy; reopenFile; recentShutdown; consumeRecentShutdown; saveNormalShutdown; resumeRecentReopen; shownGreeting
// Impact: python -B scripts/code-atlas.py show Core/workspace_reopen.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

type reopenPolicy struct {
	Seconds int `json:"window_seconds"`
}

// 上次正常退出时屏幕上的问候。问候不进对话历史，不存下来重开后就没了。
type shutdownStamp struct {
	ClosedAt      time.Time `json:"closed_at"`
	Greeting      string    `json:"greeting,omitempty"`
	GreetingAfter int       `json:"greeting_after,omitempty"`
}

func startupReopenPolicy() reopenPolicy {
	p := struct {
		Reopen reopenPolicy `json:"startup_reopen"`
	}{Reopen: reopenPolicy{300}}
	_ = ReadRuntimeConfig("运行参数.json", &p)
	if p.Reopen.Seconds < 0 || p.Reopen.Seconds > 3600 {
		p.Reopen.Seconds = 300
	}
	return p.Reopen
}
const reopenReceiptName = "os.json"
const maxReopenReceiptBytes = 16384

func reopenDir(config string) (string, string) {
	runtimeDir := PrivatePaths(config).Runtime
	return runtimeDir, filepath.Join(runtimeDir, "startup")
}
func reopenFile(config string) string {
	_, dir := reopenDir(config)
	return filepath.Join(dir, reopenReceiptName)
}
func recentShutdown(config string, started time.Time, seconds int) (shutdownStamp, bool) {
	var stamp shutdownStamp
	if seconds <= 0 {
		return stamp, false
	}
	runtimeDir, startupDir := reopenDir(config)
	if !ordinaryRuntimeDirectory(runtimeDir) || !ordinaryRuntimeDirectory(startupDir) {
		return stamp, false
	}
	root, err := os.OpenRoot(startupDir)
	if err != nil {
		return stamp, false
	}
	defer root.Close()
	st, err := root.Lstat(reopenReceiptName)
	if err != nil || !st.Mode().IsRegular() || st.Size() > maxReopenReceiptBytes || storage.IsRedirectedEntry(filepath.Join(startupDir, reopenReceiptName), st) {
		return stamp, false
	}
	f, err := root.Open(reopenReceiptName)
	if err != nil {
		return stamp, false
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !opened.Mode().IsRegular() || !os.SameFile(st, opened) || opened.Size() > maxReopenReceiptBytes {
		return stamp, false
	}
	data, err := io.ReadAll(io.LimitReader(f, maxReopenReceiptBytes+1))
	if err != nil || len(data) > maxReopenReceiptBytes {
		return stamp, false
	}
	if json.Unmarshal(data, &stamp) != nil || stamp.ClosedAt.IsZero() {
		return shutdownStamp{}, false
	}
	age := started.Sub(stamp.ClosedAt)
	return stamp, age >= 0 && age <= time.Duration(seconds)*time.Second
}

// Consume the previous clean close once. A crash in this run must not reuse it.
// Called only by the OS owner; a CLI launch must leave the OS receipt alone.
func consumeRecentShutdown(config string, started time.Time, seconds int) (shutdownStamp, bool) {
	stamp, recent := recentShutdown(config, started, seconds)
	runtimeDir, startupDir := reopenDir(config)
	if !ordinaryRuntimeDirectory(runtimeDir) || !ordinaryRuntimeDirectory(startupDir) {
		return shutdownStamp{}, false
	}
	root, err := os.OpenRoot(startupDir)
	if err != nil {
		if os.IsNotExist(err) {
			return stamp, recent
		}
		return shutdownStamp{}, false
	}
	defer root.Close()
	if st, statErr := root.Lstat(reopenReceiptName); statErr == nil {
		if !st.Mode().IsRegular() || storage.IsRedirectedEntry(filepath.Join(startupDir, reopenReceiptName), st) {
			return shutdownStamp{}, false
		}
		if err := root.Remove(reopenReceiptName); err != nil && !os.IsNotExist(err) {
			return shutdownStamp{}, false
		}
	} else if !os.IsNotExist(statErr) {
		return shutdownStamp{}, false
	}
	return stamp, recent
}
func saveNormalShutdown(config string, now time.Time, greeting string, after int) error {
	runtimeDir, startupDir := reopenDir(config)
	if err := storage.CheckProfilePath(startupDir); err != nil {
		return err
	}
	if err := os.MkdirAll(startupDir, 0700); err != nil {
		return err
	}
	if !ordinaryRuntimeDirectory(runtimeDir) || !ordinaryRuntimeDirectory(startupDir) {
		return fmt.Errorf("startup runtime directory is redirected")
	}
	root, err := os.OpenRoot(startupDir)
	if err != nil {
		return err
	}
	defer root.Close()
	if st, statErr := root.Lstat(reopenReceiptName); statErr == nil {
		if !st.Mode().IsRegular() || storage.IsRedirectedEntry(filepath.Join(startupDir, reopenReceiptName), st) {
			return fmt.Errorf("startup receipt target is redirected or not a regular file")
		}
	} else if !os.IsNotExist(statErr) {
		return statErr
	}
	data, err := json.Marshal(shutdownStamp{ClosedAt: now.UTC(), Greeting: utf8Prefix(greeting, 2048), GreetingAfter: after})
	if err != nil {
		return err
	}
	var nonce [16]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return err
	}
	tempName := ".shutdown-" + hex.EncodeToString(nonce[:]) + ".tmp"
	temp, err := root.OpenFile(tempName, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(tempName)
	_, err = temp.Write(data)
	if err == nil {
		err = temp.Sync()
	}
	closeErr := temp.Close()
	if err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	return root.Rename(tempName, reopenReceiptName)
}

// 短时间重开不算一次新的见面：不问候、不跑启动流程、不压缩，屏幕接着上次。
// 上次之后对话有变化，那句问候就不再是“上次的显示”，不恢复。
func (w *Workspace) resumeRecentReopen(generation int) bool {
	if w.host == nil || w.Mode() != HostOS || w.split != nil || !w.host.recentReopen {
		return false
	}
	if text := w.host.reopenStamp.Greeting; text != "" && w.host.reopenStamp.GreetingAfter == generation {
		w.greeting = WorkspaceGreeting{State: "local", Text: text, AfterGeneration: generation, AfterMessageID: w.greetingAnchorLocked(), Resumed: true, Revision: w.greeting.Revision + 1}
		return true
	}
	w.greeting = WorkspaceGreeting{State: "skipped", AfterGeneration: generation, Revision: w.greeting.Revision + 1}
	return true
}

// 主工作区屏幕上正显示的问候，退出时写进关闭回执。
func (w *Workspace) shownGreeting() (string, int) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.split != nil || w.greeting.State != "online" && w.greeting.State != "local" {
		return "", 0
	}
	return strings.TrimSpace(w.greeting.Text), w.greeting.AfterGeneration
}
