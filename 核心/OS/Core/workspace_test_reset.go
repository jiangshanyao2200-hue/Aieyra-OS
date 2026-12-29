package CORE

import (
	"fmt"
	"os"
	"path/filepath"

	"github.com/aieyra/aieyra-os/CORE/sessionservice"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

// HomeTestStatus deliberately excludes conversation text, credentials and work paths.
type HomeTestStatus struct {
	Messages int      `json:"context_messages"`
	HasUsage bool     `json:"has_usage"`
	Archives int      `json:"history_archives"`
	Errors   []string `json:"open_error_ids"`
}

// Only unmarked legacy installations lack a product workspace identity.
// The research desktop uses the same current and migrated keys as HostOS.
// Never create a missing catalog or substitute a different project's history.
func homeTestDirectory(config string) (string, error) {
	profile, err := storage.Bind(config)
	if err != nil {
		return "", err
	}
	var dir string
	if profile.Unified {
		root, err := storage.GeneratedRoot(config)
		if err != nil {
			return "", err
		}
		work := filepath.Join(root, "工作区")
		if err := storage.CheckProfilePath(work); err != nil {
			return "", err
		}
		w := &Workspace{config: config, state: workspaceState{Workdir: work}}
		if err := w.resolveContextDirectory(); err != nil {
			return "", err
		}
		dir = w.contextDirectory()
	} else {
		legacy, err := filepath.Glob(filepath.Join(PrivatePaths(config).Context, "eyra", "*", "sessions.json"))
		if err != nil || len(legacy) != 1 {
			return "", fmt.Errorf("需要唯一的旧版首页会话目录，实际找到 %d 个，未改动", len(legacy))
		}
		dir = filepath.Dir(legacy[0])
	}
	file := filepath.Join(dir, "sessions.json")
	if err := storage.CheckProfilePath(file); err != nil {
		return "", fmt.Errorf("首页会话目录无法核实，未改动")
	}
	info, err := os.Lstat(file)
	if err != nil || !info.Mode().IsRegular() {
		return "", fmt.Errorf("未找到当前首页工作区的有效会话目录，未改动")
	}
	return dir, nil
}

// PrepareHomeTest is an offline developer operation. It uses the same exclusive
// owner lock, versioned archive and report updates as the desktop. Never start
// an agent, contact a provider, touch another session or delete a transcript.
func PrepareHomeTest(config string, apply bool, dismiss []string) (HomeTestStatus, error) {
	out := HomeTestStatus{Errors: []string{}}
	dir, err := homeTestDirectory(config)
	if err != nil {
		return out, err
	}
	unlock, err := sessionservice.Lock(filepath.Join(dir, ".owner.lock"))
	if err != nil {
		return out, fmt.Errorf("首页正在使用或无法取得会话锁，未改动: %w", err)
	}
	defer unlock()
	book, digest, err := sessionservice.LoadCatalog[eyraContextSession](dir)
	if err != nil {
		return out, err
	}
	w := &Workspace{config: config, contextRoot: dir, contextBook: book, contextCatalogDigest: digest,
		host: &WorkspaceHost{mode: HostOS}, manager: &AgentManager{config: config}}
	active := w.contextSessionLocked()
	w.state.Messages = active.Messages
	w.state.AskRequests = active.AskRequests
	w.contextMemoryOff.Store(!active.Memory)
	if err = w.contextIdleLocked(); err != nil {
		return out, err
	}
	original, source, err := w.contextSourceLocked()
	if err != nil {
		return out, err
	}
	if apply && (len(original.Messages) > 0 || original.Checkpoint != nil || active.Statistics != nil || active.BackgroundUsage != nil) {
		previous := active.Archive
		if _, err = w.contextMutateLocked("reset", source, "", "", "", active.Memory); err != nil {
			return out, err
		}
		book, _, err = sessionservice.LoadCatalog[eyraContextSession](dir)
		if err != nil {
			return out, err
		}
		w.contextBook = book
		active = w.contextSessionLocked()
		if len(active.Versions) == 0 || active.Versions[len(active.Versions)-1] != previous {
			return out, fmt.Errorf("历史版本回读失败")
		}
		if _, err = os.Stat(w.contextArchivePath(previous)); err != nil {
			return out, err
		}
		original, _, err = w.contextSourceLocked()
		if err != nil {
			return out, err
		}
	}
	out.Messages = len(original.Messages)
	out.HasUsage = active.Statistics != nil || active.BackgroundUsage != nil
	out.Archives = len(active.Versions)
	if err = w.refreshReportsLocked(); err != nil {
		return out, err
	}
	selected := map[string]bool{}
	for _, id := range dismiss {
		selected[id] = true
	}
	for _, doc := range w.state.Documents {
		if w.noticeErrorCategoryLocked(doc) == "" {
			continue
		}
		if apply && selected[doc.ID] && !doc.Pinned {
			_, err = w.documentState(rawJSON(map[string]any{"action": "dismiss", "id": doc.ID, "expected_revision": doc.Revision}))
			if err != nil {
				return out, err
			}
		} else {
			out.Errors = append(out.Errors, doc.ID)
		}
	}
	return out, nil
}
