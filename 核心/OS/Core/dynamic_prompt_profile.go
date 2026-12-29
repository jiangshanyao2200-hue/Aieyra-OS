package CORE

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

func (w *Workspace) sharedDynamicPrompts() bool {
	return w.Mode() == HostOS && w.config != "" && w.manager != nil && w.split == nil && !w.privateAgentScope
}

func (w *Workspace) dynamicPromptPath() string {
	if !w.sharedDynamicPrompts() {
		return w.legacyDynamicPromptPath()
	}
	return filepath.Join(storage.Bound(w.config).Root, "center", "prompt-revisions", w.dynamicProfileKey(), dynamicPromptFile)
}

func (w *Workspace) dynamicProfileKey() string {
	profile := storage.Bound(w.config)
	key := profile.ID
	if key == "" {
		// Adjacent legacy configuration files may share DataDir but belong to different users.
		relative, err := filepath.Rel(profile.Root, profile.Config)
		if err != nil {
			relative = filepath.Clean(profile.Config)
		}
		if runtime.GOOS == "windows" {
			relative = strings.ToLower(relative)
		}
		key = workspaceTextHash(filepath.ToSlash(relative))
	}
	return key
}

func (w *Workspace) lockDynamicPrompts() (func(), error) {
	if !w.sharedDynamicPrompts() {
		return func() {}, nil // The caller already holds the workspace mutex.
	}
	if err := ValidatePrivateProfile(w.config); err != nil {
		return nil, err
	}
	path := w.dynamicPromptPath()
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return nil, err
	}
	deadline := time.Now().Add(time.Second)
	for {
		unlock, err := lockSession(path + ".lock")
		if err == nil || !sessionInUse(err) || time.Now().After(deadline) {
			return unlock, err
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func dynamicVisibleState(state dynamicPromptFileState, session string) dynamicPromptFileState {
	filter := func(in []dynamicPromptEntry) []dynamicPromptEntry {
		result := make([]dynamicPromptEntry, 0, len(in))
		for _, e := range in {
			if e.Scope == "global" || e.SessionID == session {
				result = append(result, e)
			}
		}
		return result
	}
	view := dynamicPromptFileState{Version: state.Version, Entries: filter(state.Entries)}
	for _, snapshot := range state.History {
		view.History = append(view.History, dynamicPromptSnapshot{Version: snapshot.Version, Entries: filter(snapshot.Entries)})
	}
	return view
}

func (w *Workspace) loadDynamicPromptContextState() (dynamicPromptFileState, error) {
	// The published snapshot is atomic. Only a first legacy import needs a write lock.
	if w.sharedDynamicPrompts() {
		if err := ValidatePrivateProfile(w.config); err != nil {
			return dynamicPromptFileState{}, err
		}
	}
	state, err := readDynamicPrompts(w.dynamicPromptPath())
	if !os.IsNotExist(err) {
		return state, err
	}
	unlock, err := w.lockDynamicPrompts()
	if err != nil {
		return state, err
	}
	defer unlock()
	return w.loadDynamicPrompts()
}

// Caller holds the profile write lock. Import only from the current workspace
// unless the data declaration identifies one configuration for this whole root.
func (w *Workspace) loadDynamicPrompts() (dynamicPromptFileState, error) {
	state, err := readDynamicPrompts(w.dynamicPromptPath())
	if !os.IsNotExist(err) {
		return state, err
	}
	if !w.sharedDynamicPrompts() {
		return state, nil
	}
	// The previous shared store already merged all workspace histories. Prefer
	// its exact generation to replaying the per-session archives again.
	oldShared := filepath.Join(PrivatePaths(w.config).Context, "dynamic-prompts", w.dynamicProfileKey(), dynamicPromptFile)
	for _, candidate := range append([]string{oldShared}, w.migratedDynamicPromptCandidates()...) {
		oldState, oldErr := readDynamicPrompts(candidate)
		if oldErr == nil {
			if err := w.saveDynamicPrompts(&oldState); err != nil {
				return state, err
			}
			return oldState, nil
		}
		if !os.IsNotExist(oldErr) {
			return state, oldErr
		}
	}
	type prior struct {
		path     string
		modified time.Time
	}
	var files []prior
	add := func(path string) error {
		st, err := os.Lstat(path)
		if os.IsNotExist(err) {
			return nil
		}
		if err != nil {
			return err
		}
		if !st.Mode().IsRegular() {
			return fmt.Errorf("redirected dynamic prompt snapshot")
		}
		files = append(files, prior{path, st.ModTime()})
		return nil
	}
	if storage.Bound(w.config).Unified {
		root := filepath.Dir(managerDirectory(w.config, w.state.ID, HostOS))
		dirs, err := os.ReadDir(root)
		if err != nil && !os.IsNotExist(err) {
			return state, err
		}
		for _, dir := range dirs {
			path := filepath.Join(root, dir.Name())
			if !sessionIDPattern.MatchString(dir.Name()) || !dir.IsDir() || !ordinaryRuntimeDirectory(path) {
				continue
			}
			if err := add(filepath.Join(path, dynamicPromptFile)); err != nil {
				return state, err
			}
		}
	} else if err := add(w.legacyDynamicPromptPath()); err != nil {
		return state, err
	}
	sort.Slice(files, func(i, j int) bool {
		if files[i].modified.Equal(files[j].modified) {
			return files[i].path < files[j].path
		}
		return files[i].modified.Before(files[j].modified)
	})
	for i, file := range files {
		old, err := readDynamicPrompts(file.path)
		if err != nil {
			return state, err
		}
		if i == 0 {
			state = old
			continue
		}
		// Legacy hosts had independent revision counters. Replay only identities
		// touched by this host, including deletions recorded in its retained history.
		seen := map[string]bool{}
		for _, snap := range append(old.History, dynamicPromptSnapshot{Entries: old.Entries}) {
			for _, e := range snap.Entries {
				seen[e.SessionID+"/"+e.ID] = true
			}
		}
		next := cloneDynamicEntries(old.Entries)
		for _, e := range state.Entries {
			if !seen[e.SessionID+"/"+e.ID] {
				next = append(next, e)
			}
		}
		state.History = append(state.History, dynamicPromptSnapshot{Version: state.Version, Entries: state.Entries})
		if len(state.History) > 64 {
			state.History = state.History[len(state.History)-64:]
		}
		state.Entries, state.Version = next, max(state.Version, old.Version)+1
	}
	// Publish even an empty generation once, so everyday model requests do not scan old workspaces.
	if err := w.saveDynamicPrompts(&state); err != nil {
		return state, err
	}
	return state, nil
}

// migratedDynamicPromptCandidates locates legacy dynamic-prompts.json files
// carried over by userdata.Migrate (where legacy Data/center moves into
// Packages/legacy-resources and the profile key changes from legacyHash to ID).
func (w *Workspace) migratedDynamicPromptCandidates() []string {
	profile := storage.Bound(w.config)
	if !profile.Unified {
		return nil
	}
	origins := profile.Origins()
	if len(origins) == 0 {
		return nil
	}
	var legacyRoots []string
	var configOrigins []storage.Origin
	for _, m := range origins {
		if m.Directory && (m.To == "Legacy/Data" || m.To == "Legacy/Adjacent") {
			legacyRoots = append(legacyRoots, m.From)
		}
		if !m.Directory && m.To == "Config/config.json" {
			configOrigins = append(configOrigins, m)
		}
	}
	if idCfg := profile.IdentityConfig(); idCfg != "" {
		found := false
		for _, m := range configOrigins {
			if m.From == idCfg {
				found = true
				break
			}
		}
		if !found {
			configOrigins = append(configOrigins, storage.Origin{From: idCfg, To: "Config/config.json", Windows: runtime.GOOS == "windows"})
		}
	}
	keySeen := map[string]bool{}
	var keys []string
	addKey := func(rel string, windows bool) {
		if windows {
			rel = strings.ToLower(rel)
		}
		k := workspaceTextHash(filepath.ToSlash(rel))
		if k != "" && k != profile.ID && !keySeen[k] {
			keySeen[k] = true
			keys = append(keys, k)
		}
	}
	for _, cfg := range configOrigins {
		normCfg := cfg.From
		if cfg.Windows {
			normCfg = strings.ReplaceAll(normCfg, "\\", "/")
		}
		cfgDir := strings.TrimRight(normCfg[:max(0, strings.LastIndex(normCfg, "/"))], "/")
		cfgBase := normCfg[strings.LastIndex(normCfg, "/")+1:]
		if strings.EqualFold(cfgDir[strings.LastIndex(cfgDir, "/")+1:], "config") {
			addKey("../Config/"+cfgBase, cfg.Windows)
		} else if cfgBase != "" {
			addKey(cfgBase, cfg.Windows)
		}
		for _, r := range legacyRoots {
			if rel, err := filepath.Rel(r, cfg.From); err == nil {
				addKey(rel, cfg.Windows)
			}
		}
	}
	paths := PrivatePaths(w.config)
	seenPath := map[string]bool{}
	var candidates []string
	addPath := func(p string) {
		if p == "" || seenPath[p] {
			return
		}
		seenPath[p] = true
		candidates = append(candidates, p)
	}
	for _, k := range keys {
		addPath(filepath.Join(paths.Resources, "prompt-revisions", k, dynamicPromptFile))
		addPath(filepath.Join(paths.Context, "dynamic-prompts", k, dynamicPromptFile))
	}
	return candidates
}
