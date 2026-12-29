// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: reportDirectory; refreshSnapshotReportsLocked; refreshReportsLocked; loadOSReport; loadOSReportWithInfo; saveReportLocked; workflowDirectory; prepareOSRuntime; releaseOSRuntime
// Impact: python -B scripts/code-atlas.py show Core/workspace_os_storage.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
	"github.com/aieyra/aieyra-os/contracts/storage"
	"github.com/aieyra/aieyra-os/program/development/center/situation"
)

func classifyNoticeError(text string) string {
	text = strings.ToLower(text)
	for _, category := range []struct {
		id      string
		markers []string
	}{
		{"account", []string{"账号服务", "重新登录 aieyra token"}},
		{"package", []string{"原生程序", "程序包", "trusted catalog", "package"}},
		{"model", []string{"模型", "provider", "model", "api key", "api_key", "额度", "套餐到期", "context_limit", "reasoning_effort", "reasoning_budget", "参数不受支持或超出范围", "思考强度", "思考预算", "512", "504", "524", "凭据"}},
		{"connection", []string{"连接", "超时", "网络", "timeout", "network", "econn", "connectex", "fetch"}},
		{"storage", []string{"持久化", "草稿", "保存", "存储", "磁盘", "enospc"}},
		{"agent", []string{"任务", "会话", "agent", "工位"}},
	} {
		for _, marker := range category.markers {
			if strings.Contains(text, marker) {
				return category.id
			}
		}
	}
	return "other"
}

// The bell, Center and Eyra count the same open errors, including legacy notices.
func (w *Workspace) noticeErrorCategoryLocked(doc WorkspaceDocument) string {
	if doc.Kind != "system" || doc.Dismissed || doc.ErrorCategory == "" && doc.Title != "需要留意" {
		return ""
	}
	category := doc.ErrorCategory
	// Older desktops put account failures under model and model options under
	// other. Correct the view once without rewriting the user's report.
	if category == "" || category == "other" || category == "model" {
		category = w.legacyNoticeCategories[doc.ID]
		if category == "" {
			category = doc.ErrorCategory
			if category == "" {
				category = "other"
			}
			if text, err := w.readReportBody(doc); err == nil {
				if current := classifyNoticeError(string(text)); category != "model" || current == "account" {
					category = current
				}
				if w.legacyNoticeCategories == nil {
					w.legacyNoticeCategories = map[string]string{}
				}
				w.legacyNoticeCategories[doc.ID] = category
			}
		}
	}
	switch category {
	case "package", "account", "model", "connection", "storage", "agent":
		return category
	default:
		return "other"
	}
}

func (w *Workspace) systemErrorsLocked() *situation.SystemErrors {
	if w.reportsIncomplete {
		return nil // Reports and notices share the index. An unreadable count isn't zero.
	}
	result := &situation.SystemErrors{ByCategory: map[string]int{}}
	for _, doc := range w.state.Documents {
		category := w.noticeErrorCategoryLocked(doc)
		if category == "" {
			continue
		}
		result.ByCategory[category]++
		result.Count++
		if !doc.Read {
			result.Unread++
		}
	}
	return result
}

// Only the local Center user view requests bodies. Polling health and model
// observations use systemErrorsLocked and never acknowledge a bell record.
func (w *Workspace) systemErrorRecords(args json.RawMessage) (any, error) {
	var page struct {
		Before string `json:"before"`
		Limit  int    `json:"limit"`
	}
	if err := json.Unmarshal(args, &page); err != nil {
		return nil, err
	}
	if page.Limit == 0 {
		page.Limit = 40
	}
	if page.Limit < 1 || page.Limit > 40 {
		return nil, fmt.Errorf("每页可读 1 至 40 条错误记录")
	}
	at, id, found := strings.Cut(page.Before, "|")
	if page.Before != "" {
		if _, err := time.Parse(time.RFC3339Nano, at); err != nil || !found || !sessionIDPattern.MatchString(id) {
			return nil, fmt.Errorf("错误记录分页位置无效")
		}
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	if err := w.refreshReportsLocked(); err != nil {
		return nil, err
	}
	items := make([]map[string]any, 0, page.Limit)
	var last string
	var next *string
	for i := len(w.state.Documents) - 1; i >= 0; i-- {
		doc := w.state.Documents[i]
		if page.Before != "" && compareReportPosition(doc.At, doc.ID, at, id) >= 0 {
			continue
		}
		category := w.noticeErrorCategoryLocked(doc)
		if category == "" {
			continue
		}
		if len(items) == page.Limit {
			next = &last
			break
		}
		item := map[string]any{"id": doc.ID, "created_at": doc.At, "category": category, "read": doc.Read, "title": doc.Title, "text": nil}
		if body, err := w.readReportBody(doc); err == nil {
			if redacted, redactErr := w.redactRequired(string(body)); redactErr == nil {
				item["text"] = redacted
			} else {
				item["error"] = "此条闹钟原文暂时无法脱敏读取"
			}
		} else {
			item["error"] = "此条闹钟原文暂时无法读取"
		}
		items = append(items, item)
		last = doc.At + "|" + doc.ID
	}
	return map[string]any{"items": items, "next": next}, nil
}

// RFC3339Nano omits trailing zeros; a whole second ending in Z must precede
// every fractional timestamp within that second.
func compareReportPosition(at, id, otherAt, otherID string) int {
	stamp := strings.Compare(strings.TrimSuffix(at, "Z"), strings.TrimSuffix(otherAt, "Z"))
	if !strings.HasSuffix(at, "Z") || !strings.HasSuffix(otherAt, "Z") {
		a, errA := time.Parse(time.RFC3339Nano, at)
		b, errB := time.Parse(time.RFC3339Nano, otherAt)
		if errA == nil && errB == nil {
			stamp = a.Compare(b)
		}
	}
	if stamp == 0 {
		return strings.Compare(id, otherID)
	}
	return stamp
}

// 独立报告不属于会话，多个 OS 窗口共享正文与逐报告修订。
func (w *Workspace) reportDirectory() string {
	if w.privateAgentScope {
		return filepath.Join(w.dir, "reports")
	}
	if w.Mode().unified() {
		return filepath.Join(PrivatePaths(w.config).Reports, "os")
	}
	return w.dir
}

type cachedOSReportStamp struct {
	modTime int64
	size    int64
}

// Streaming snapshots share a short cache; explicit report actions always read
// the latest metadata while holding the per-report cross-process lock.
func (w *Workspace) refreshSnapshotReportsLocked(now time.Time) error {
	if !w.reportsReadAt.IsZero() && now.Sub(w.reportsReadAt) < time.Second {
		return nil
	}
	if (w.Mode().unified() || w.privateAgentScope) && w.reportFileCache != nil {
		dir := w.reportDirectory()
		if ordinaryRuntimeDirectory(dir) {
			if entries, err := os.ReadDir(dir); err == nil {
				matched, count := true, 0
				for _, entry := range entries {
					id := strings.TrimSuffix(entry.Name(), ".json")
					if entry.IsDir() || entry.Name() == id || !sessionIDPattern.MatchString(id) {
						continue
					}
					count++
					stamp, ok := w.reportFileCache[id]
					if !ok {
						matched = false
						break
					}
					info, infoErr := entry.Info()
					if infoErr != nil || info.ModTime().UnixNano() != stamp.modTime || info.Size() != stamp.size || now.Sub(info.ModTime()) <= 50*time.Millisecond {
						matched = false
						break
					}
				}
				if matched && count == len(w.reportFileCache) {
					w.reportsReadAt = now
					return nil
				}
			}
		}
	}
	err := w.refreshReportsLocked()
	if err == errCorruptReportMetadata && w.reportsIncomplete {
		// The home session can open without a report list. Reuse the normal
		// polling interval, then scan again even if the file stamps match.
		w.reportsReadAt = now
		return nil
	}
	return err
}

func (w *Workspace) refreshReportsLocked() error {
	if !w.Mode().unified() && !w.privateAgentScope {
		return nil
	}
	dir := w.reportDirectory()
	if err := storage.CheckProfilePath(dir); err != nil {
		return fmt.Errorf("报告目录异常")
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	if !ordinaryRuntimeDirectory(dir) {
		return fmt.Errorf("报告目录异常")
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return err
	}
	var docs []WorkspaceDocument
	stamps := make(map[string]cachedOSReportStamp, len(entries))
	for _, entry := range entries {
		id := strings.TrimSuffix(entry.Name(), ".json")
		if entry.IsDir() || entry.Name() == id || !sessionIDPattern.MatchString(id) {
			continue
		}
		doc, info, err := w.loadOSReportWithInfo(id)
		if err != nil {
			if errors.Is(err, os.ErrNotExist) {
				continue
			}
			if err == errCorruptReportMetadata && w.Mode() == HostOS && w.split == nil && !w.privateAgentScope {
				// An explicit read can discover damage before the next poll.
				// Neither the previous list nor a partial scan proves the latest delivery.
				w.state.Documents = nil
				w.reportsIncomplete = true
				w.reportFileCache = nil
				w.reportsReadAt = time.Time{}
			}
			return err
		}
		stamps[id] = cachedOSReportStamp{modTime: info.ModTime().UnixNano(), size: info.Size()}
		docs = append(docs, doc)
	}
	sort.Slice(docs, func(i, j int) bool {
		return compareReportPosition(docs[i].At, docs[i].ID, docs[j].At, docs[j].ID) < 0
	})
	w.state.Documents = docs
	w.reportsIncomplete = false
	w.reportFileCache = stamps
	w.reportsReadAt = time.Now()
	return nil
}

func (w *Workspace) loadOSReport(id string) (WorkspaceDocument, error) {
	doc, _, err := w.loadOSReportWithInfo(id)
	return doc, err
}

var errCorruptReportMetadata = errors.New("报告元数据损坏，原文件已保留")

func (w *Workspace) loadOSReportWithInfo(id string) (WorkspaceDocument, os.FileInfo, error) {
	var doc WorkspaceDocument
	if !sessionIDPattern.MatchString(id) {
		return doc, nil, fmt.Errorf("文档编号无效")
	}
	f, err := privatefile.OpenSnapshot(filepath.Join(w.reportDirectory(), id+".json"))
	if err != nil {
		return doc, nil, err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return doc, nil, err
	}
	if !info.Mode().IsRegular() || info.Size() > 64<<10 {
		return doc, nil, fmt.Errorf("报告元数据过大或不是普通文件")
	}
	raw, err := io.ReadAll(io.LimitReader(f, (64<<10)+1))
	if err != nil {
		return doc, nil, fmt.Errorf("报告元数据读取失败")
	}
	if len(raw) > 64<<10 {
		return doc, nil, fmt.Errorf("报告元数据过大或不是普通文件")
	}
	if json.Unmarshal(raw, &doc) != nil || doc.ID != id || (doc.Format != "md" && doc.Format != "html") {
		return doc, nil, errCorruptReportMetadata
	}
	return doc, info, nil
}

func (w *Workspace) saveReportLocked(doc WorkspaceDocument) error {
	if !w.Mode().unified() && !w.privateAgentScope {
		return w.saveLocked()
	}
	if !sessionIDPattern.MatchString(doc.ID) {
		return fmt.Errorf("文档编号无效")
	}
	data, err := json.Marshal(doc)
	if err != nil {
		return err
	}
	dir := w.reportDirectory()
	if err = storage.CheckProfilePath(dir); err != nil {
		return fmt.Errorf("报告目录异常")
	}
	if err = os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	if !ordinaryRuntimeDirectory(dir) {
		return fmt.Errorf("报告目录异常")
	}
	if err = privatefile.WriteSnapshot(filepath.Join(dir, doc.ID+".json"), data); err != nil {
		return err
	}
	w.state.Revision++
	w.reportsReadAt = time.Time{}
	w.reportFileCache = nil
	return nil
}

func (w *Workspace) workflowDirectory() string {
	if s := w.contextSessionLocked(); s != nil {
		return filepath.Join(w.contextDirectory(), "workflow-"+s.Archive)
	}
	if w.Mode().unified() {
		return w.manager.dir
	}
	return w.dir
}

func readEphemeralMarker(dir string) (string, error) {
	if !ordinaryRuntimeDirectory(dir) {
		return "", fmt.Errorf("runtime directory redirected")
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return "", err
	}
	defer root.Close()
	st, err := root.Lstat(".ephemeral-os")
	if err != nil {
		return "", err
	}
	if !st.Mode().IsRegular() || st.Mode()&(os.ModeSymlink|os.ModeIrregular) != 0 || st.Size() > 64 {
		return "", fmt.Errorf("invalid ephemeral marker")
	}
	f, err := root.Open(".ephemeral-os")
	if err != nil {
		return "", err
	}
	defer f.Close()
	fst, err := f.Stat()
	if err != nil || !fst.Mode().IsRegular() || !os.SameFile(st, fst) {
		return "", fmt.Errorf("ephemeral marker changed")
	}
	raw, err := io.ReadAll(io.LimitReader(f, 65))
	if err != nil || len(raw) > 64 {
		return "", fmt.Errorf("ephemeral marker unreadable")
	}
	return string(raw), nil
}

// 仅清理带本版本标记、且系统锁可取的临时运行目录。锁放在目录外，
// 避免 Windows 删除打开的文件失败；崩溃后的清理由下一次启动接续。
func (w *Workspace) prepareOSRuntime() error {
	if !ordinaryRuntimeDirectory(w.dir) {
		return fmt.Errorf("运行目录异常")
	}
	base := filepath.Dir(w.dir)
	lockPath := w.dir + ".lock"
	if st, err := os.Lstat(lockPath); err == nil && (!st.Mode().IsRegular() || storage.IsRedirectedEntry(lockPath, st)) {
		return fmt.Errorf("运行锁路径异常")
	} else if err != nil && !os.IsNotExist(err) {
		return err
	}
	unlock, err := lockSession(lockPath)
	if err != nil {
		return err
	}
	w.runtimeUnlock = unlock
	if err = privatefile.WriteSnapshot(filepath.Join(w.dir, ".ephemeral-os"), []byte("aieyra-os-ephemeral/1\n")); err != nil {
		// Marker was never confirmed; release only the lock without deleting w.dir.
		w.runtimeUnlock()
		w.runtimeUnlock = nil
		removeEmptyRuntimeLock(lockPath, w.dir)
		return err
	}
	entries, _ := os.ReadDir(base)
	for _, entry := range entries {
		if !entry.IsDir() || entry.Type()&os.ModeSymlink != 0 || !sessionIDPattern.MatchString(entry.Name()) || filepath.Join(base, entry.Name()) == w.dir {
			continue
		}
		dir := filepath.Join(base, entry.Name())
		sibLock := dir + ".lock"
		if st, err := os.Lstat(sibLock); err == nil && (!st.Mode().IsRegular() || storage.IsRedirectedEntry(sibLock, st)) {
			continue
		}
		release, e := lockSession(sibLock)
		if e != nil {
			continue
		}
		// Re-verify directory and bounded ephemeral marker AFTER acquiring the lock.
		if mark, e := readEphemeralMarker(dir); e == nil && mark == "aieyra-os-ephemeral/1\n" && ordinaryRuntimeDirectory(dir) {
			_ = os.RemoveAll(dir)
		}
		release()
		removeEmptyRuntimeLock(sibLock, dir)
	}
	sweepOrphanRuntimeLocks(base, lockPath, time.Now(), runtimeHygieneGrace)
	return nil
}

func (w *Workspace) releaseOSRuntime() {
	if w.runtimeUnlock == nil {
		return
	}
	// 主机已经等待桌面退出，任务窗口也已关闭。报告和调度记录在目录外。
	if ordinaryRuntimeDirectory(w.dir) {
		_ = os.RemoveAll(w.dir)
	}
	w.runtimeUnlock()
	w.runtimeUnlock = nil
	removeEmptyRuntimeLock(w.dir+".lock", w.dir)
}
