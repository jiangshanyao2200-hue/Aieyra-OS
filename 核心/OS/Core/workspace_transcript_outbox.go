// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: transcriptEnvelope; transcriptOutboxDirectory; transcribe; transcriptObserver; transcribeAt; drainTranscript; flushTranscript
// Impact: python -B scripts/code-atlas.py show Core/workspace_transcript_outbox.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

const maxTranscriptQueueRows = 4096

type transcriptEnvelope struct {
	Project string          `json:"project"`
	Session string          `json:"session"`
	Rows    []transcriptRow `json:"rows"`
}

func (w *Workspace) transcriptOutboxDirectory() string {
	// Session runtime directories are removed on normal close and stale-runtime
	// cleanup. Pending originals must outlive both, including a new workspace ID.
	if w.privateAgentScope {
		return filepath.Join(w.service.memoryDirectory, "transcript-outbox")
	}
	return filepath.Join(PrivatePaths(w.config).Memory, "transcript-outbox")
}

// Originals reach this durable outbox before asynchronous SQLite writes. Failed
// or interrupted commits remain here and replay idempotently on the next run.
// Only this workspace's files are read, never the production database directly.
func (w *Workspace) transcribe(rows []transcriptRow) {
	if w == nil {
		return
	}
	w.mu.Lock()
	session, workdir := w.state.ID, w.state.Workdir
	w.mu.Unlock()
	w.transcribeAt(session, workdir, rows)
}

// Capture immutable routing before attaching the observer. Archive.Append can
// run under w.mu while draining user supplements; its synchronous callback must
// never reacquire the workspace lock (or reverse the archive/workspace order).
func (w *Workspace) transcriptObserver(key string, redact func(string) string) func(int, []Message) {
	w.mu.Lock()
	session, workdir := w.state.ID, w.state.Workdir
	w.mu.Unlock()
	return func(pos int, messages []Message) {
		w.transcribeAt(session, workdir, transcriptRows(key, pos, messages, redact))
	}
}

func (w *Workspace) transcribeAt(session, workdir string, rows []transcriptRow) {
	if w == nil || w.service == nil {
		return
	}
	settings, _, settingsErr := loadSnapshotSettings(w.config)
	if settingsErr == nil && !settings.MemoryEnabled {
		return
	}
	f := &w.fast
	f.mu.Lock()
	defer f.mu.Unlock()
	// Retain new observations with their immutable (Project, Session) route even
	// when the durable directory cannot be read, so a transient write failure never
	// misattributes queued rows to a later session or workdir.
	route := transcriptRoute{project: w.memoryProject(workdir), session: session}
	if len(f.queueRoutes) > len(f.queue) {
		f.queueRoutes = f.queueRoutes[:len(f.queue)]
	}
	for len(f.queueRoutes) < len(f.queue) {
		f.queueRoutes = append(f.queueRoutes, route)
	}
	if len(rows) > 0 {
		room := maxTranscriptQueueRows - len(f.queue)
		if room > 0 {
			keep := rows
			if len(keep) > room {
				keep = keep[:room]
			}
			f.queue = append(f.queue, keep...)
			for range keep {
				f.queueRoutes = append(f.queueRoutes, route)
			}
		}
	}
	if settingsErr != nil {
		f.writeError = "配置暂不可读；原文仍保留在当前会话"
		return
	}
	dir := w.transcriptOutboxDirectory()
	if !f.loaded {
		if err := storage.CheckProfilePath(dir); err != nil {
			f.writeError = "原文待写队列目录异常"
			return
		}
		if _, err := os.Lstat(dir); err == nil && !ordinaryRuntimeDirectory(dir) {
			f.writeError = "原文待写队列目录异常"
			return
		}
		entries, err := os.ReadDir(dir)
		if err != nil && !os.IsNotExist(err) {
			f.writeError = "原文待写队列读取失败"
			return
		}
		for _, entry := range entries {
			if !entry.IsDir() && entry.Type()&os.ModeSymlink == 0 && strings.HasSuffix(entry.Name(), ".json") {
				f.outbox = append(f.outbox, filepath.Join(dir, entry.Name()))
			}
		}
		sort.Strings(f.outbox)
		f.loaded = true
	}
	for len(f.queue) > 0 {
		batchRoute := route
		if len(f.queueRoutes) > 0 {
			batchRoute = f.queueRoutes[0]
		}
		limit := min(128, len(f.queue))
		n := 1
		for n < limit && n < len(f.queueRoutes) && f.queueRoutes[n] == batchRoute {
			n++
		}
		batch := f.queue[:n]
		env := transcriptEnvelope{Project: batchRoute.project, Session: batchRoute.session, Rows: batch}
		data, err := json.Marshal(env)
		if err == nil {
			err = storage.CheckProfilePath(dir)
		}
		if err == nil {
			err = os.MkdirAll(dir, 0700)
		}
		if err == nil && !ordinaryRuntimeDirectory(dir) {
			err = fmt.Errorf("transcript outbox directory redirected")
		}
		name := fmt.Sprintf("%020d-%s.json", batch[0].At, workspaceHash(data))
		file := filepath.Join(dir, name)
		queued := false
		for _, pending := range f.outbox {
			if pending == file {
				queued = true
				break
			}
		}
		// Names are content hashes: an existing regular file already holds these exact
		// rows. Rewriting it races the drain reading it (Windows denies rename
		// over an open file) and would leave a permanent write error.
		if err == nil && !queued {
			st, lerr := os.Lstat(file)
			if os.IsNotExist(lerr) {
				err = privatefile.WriteSnapshot(file, data)
			} else if lerr != nil {
				err = lerr
			} else if !st.Mode().IsRegular() || storage.IsRedirectedEntry(file, st) {
				err = fmt.Errorf("transcript outbox entry is redirected or non-regular")
			}
		}
		if err != nil {
			f.writeError = "原文暂存写入失败；原文仍保留在当前会话"
			break
		}
		if !queued {
			f.outbox = append(f.outbox, file)
		}
		clear(f.queue[:n])
		f.queue = f.queue[n:]
		if len(f.queueRoutes) >= n {
			clear(f.queueRoutes[:n])
			f.queueRoutes = f.queueRoutes[n:]
		}
		if len(f.queue) == 0 {
			f.queue = nil
			f.queueRoutes = nil
		}
	}
	if f.running || len(f.outbox) == 0 {
		return
	}
	f.running = true
	f.drained = make(chan struct{})
	go w.drainTranscript()
}

func (w *Workspace) drainTranscript() {
	f := &w.fast
	stopLocked := func() { f.running = false; close(f.drained) }
	attempted := map[string]bool{}
	failed := false
	for {
		f.mu.Lock()
		file := ""
		for _, pending := range f.outbox {
			if !attempted[pending] {
				file = pending
				break
			}
		}
		if file == "" {
			if failed {
				f.writeError = "部分原文数据库提交未完成；已保留待写文件，其余原文继续保存"
			} else if len(f.queue) == 0 {
				f.writeError = ""
			}
			stopLocked()
			f.mu.Unlock()
			return
		}
		// One bad batch cannot hold back later sessions. Keep failures intact,
		// try every other batch once, then retry on the next observer/flush.
		attempted[file] = true
		f.mu.Unlock()
		data, err := readBoundedGCFile(file, 32<<20)
		// Another OS window may already have committed this shared durable file.
		acknowledged := os.IsNotExist(err)
		var env transcriptEnvelope
		if err == nil {
			err = json.Unmarshal(data, &env)
		}
		if err == nil && (env.Session == "" || env.Project == "" || len(env.Rows) == 0) {
			err = fmt.Errorf("invalid transcript outbox")
		}
		if err == nil {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			raw, e := w.service.CallTool(ctx, "memory", env.Session, rawJSON(map[string]any{"action": "transcript_append", "_project": env.Project, "rows": env.Rows}))
			_, err = memoryResult(raw, e)
			cancel()
		}
		if err == nil {
			dir := filepath.Dir(file)
			if ordinaryRuntimeDirectory(dir) {
				if root, rerr := os.OpenRoot(dir); rerr == nil {
					err = root.Remove(filepath.Base(file))
					_ = root.Close()
				} else {
					err = rerr
				}
			} else {
				err = fmt.Errorf("transcript outbox directory redirected")
			}
			if os.IsNotExist(err) {
				err = nil
			}
		} // acknowledged, owned outbox file only
		if acknowledged {
			err = nil
		}
		f.mu.Lock()
		if err != nil {
			failed = true
			f.mu.Unlock()
			continue
		}
		for i, pending := range f.outbox {
			if pending == file {
				f.outbox = append(f.outbox[:i], f.outbox[i+1:]...)
				break
			}
		}
		// A duplicate observer write can recreate the same content-named file
		// after this commit. Only failures are skipped for the rest of the pass.
		delete(attempted, file)
		f.mu.Unlock()
	}
}

func (w *Workspace) flushTranscript(limit time.Duration) {
	w.transcribe(nil)
	f := &w.fast
	f.mu.Lock()
	running, drained := f.running, f.drained
	f.mu.Unlock()
	if running {
		select {
		case <-drained:
		case <-time.After(limit):
		}
	}
}
