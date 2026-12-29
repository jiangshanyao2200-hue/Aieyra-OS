// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: runtimeHygieneGrace; runtimeHygieneResult; settingsObservedPattern; sweepRuntimeHygiene; sweepRuntimeHygieneAt; sweepStaleMatrixAPI; sweepOrphanRuntimeLocks; sweepStaleSettingsObserved; removeEmptyRuntimeLock
// Impact: python -B scripts/code-atlas.py show Core/runtime_hygiene.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/CORE/sessionservice"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

const runtimeHygieneGrace = 2 * time.Minute

type runtimeHygieneResult struct {
	MatrixAPIRemoved        int    `json:"matrix_api_removed"`
	OSLocksRemoved          int    `json:"os_locks_removed"`
	SettingsObservedRemoved int    `json:"settings_observed_removed"`
	Skipped                 string `json:"skipped,omitempty"`
}

var settingsObservedPattern = regexp.MustCompile(`^(profile|appearance|interface)-([1-9]\d{0,9})(?:-([1-9]\d{0,15}))?\.json$`)

// sweepRuntimeHygiene reclaims dead, settled runtime-only discovery files,
// orphan 0-byte ephemeral OS/CLI directory locks, and dead Electron settings
// observation receipts. Active locks, live processes, non-empty historical lock
// records, and all user session/draft/report stores are strictly untouched.
func sweepRuntimeHygiene(config string) runtimeHygieneResult {
	return sweepRuntimeHygieneAt(config, time.Now(), runtimeHygieneGrace)
}

func sweepRuntimeHygieneAt(config string, now time.Time, grace time.Duration) (result runtimeHygieneResult) {
	releaseOwner, err := storage.Enter(config)
	if err != nil {
		result.Skipped = "profile_invalid"
		return result
	}
	defer releaseOwner()
	if err := ValidatePrivateProfile(config); err != nil {
		result.Skipped = "profile_invalid"
		return result
	}
	if grace < 0 {
		grace = 0
	}
	paths := PrivatePaths(config)
	if _, e := os.Lstat(paths.Runtime); os.IsNotExist(e) {
		return result
	} else if e != nil || !ordinaryRuntimeDirectory(paths.Runtime) {
		result.Skipped = "runtime_redirected"
		return result
	}
	result.MatrixAPIRemoved = sweepStaleMatrixAPI(paths.MatrixAPI, now, grace)
	result.OSLocksRemoved = sweepOrphanRuntimeLocks(filepath.Join(paths.Runtime, "os"), "", now, grace) +
		sweepOrphanRuntimeLocks(filepath.Join(paths.Runtime, "cli"), "", now, grace)
	result.SettingsObservedRemoved = sweepStaleSettingsObserved(filepath.Join(paths.Runtime, "settings-observed"), now, grace)
	return result
}

func sweepStaleMatrixAPI(dir string, now time.Time, grace time.Duration) int {
	if _, err := os.Lstat(dir); err != nil || !ordinaryRuntimeDirectory(dir) {
		return 0
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return 0
	}
	cutoff := now.Add(-grace)
	selfPID := os.Getpid()
	root, err := os.OpenRoot(dir)
	if err != nil {
		return 0
	}
	defer root.Close()
	removed := 0
	for _, entry := range entries {
		name := entry.Name()
		if entry.IsDir() || !strings.HasSuffix(name, ".json") {
			continue
		}
		id := strings.TrimSuffix(name, ".json")
		if !sessionIDPattern.MatchString(id) {
			continue
		}
		if _, lockErr := root.Lstat(name + ".write-lock"); lockErr == nil {
			continue
		}
		if _, tmpErr := root.Lstat(name + ".tmp"); tmpErr == nil {
			continue
		}
		st, err := root.Lstat(name)
		if err != nil || !st.Mode().IsRegular() || st.Size() <= 0 || st.Size() > 65536 || st.ModTime().After(cutoff) {
			continue
		}
		data, err := root.ReadFile(name)
		if err != nil {
			continue
		}
		var desc struct {
			Version   int    `json:"version"`
			SessionID string `json:"session_id"`
			PID       int    `json:"pid"`
			URL       string `json:"url"`
			CreatedAt string `json:"created_at"`
		}
		if json.Unmarshal(data, &desc) != nil || desc.Version != 1 || desc.SessionID != id || desc.PID <= 0 || desc.PID == selfPID {
			continue
		}
		if !strings.HasPrefix(desc.URL, "http://127.0.0.1:") {
			continue
		}
		if desc.CreatedAt != "" {
			if created, parseErr := time.Parse(time.RFC3339Nano, desc.CreatedAt); parseErr != nil || created.After(cutoff) {
				continue
			}
		}
		if !attachmentProcessAbsent(desc.PID) {
			continue
		}
		// Re-verify contents through os.Root before unlink so a concurrent
		// replacement cannot be deleted by a stale sweep pass.
		latest, err := root.ReadFile(name)
		if err != nil || !bytes.Equal(latest, data) {
			continue
		}
		if root.Remove(name) == nil {
			removed++
		}
	}
	return removed
}

// sweepOrphanRuntimeLocks removes 0-byte <sessionID>.lock files in Runtime/os
// or Runtime/cli ONLY when:
//  1. The companion ephemeral directory <sessionID> no longer exists;
//  2. The file is regular, 0 bytes (non-empty historical locks are preserved),
//     and older than the grace window;
//  3. A non-blocking OS exclusive lock succeeds immediately (proving no live
//     process holds the handle). Active locks are never preempted or removed.
func sweepOrphanRuntimeLocks(dir, excludeLockPath string, now time.Time, grace time.Duration) int {
	if _, err := os.Lstat(dir); err != nil || !ordinaryRuntimeDirectory(dir) {
		return 0
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return 0
	}
	cutoff := now.Add(-grace)
	root, err := os.OpenRoot(dir)
	if err != nil {
		return 0
	}
	defer root.Close()
	removed := 0
	for _, entry := range entries {
		name := entry.Name()
		if entry.IsDir() || !strings.HasSuffix(name, ".lock") {
			continue
		}
		id := strings.TrimSuffix(name, ".lock")
		if !sessionIDPattern.MatchString(id) {
			continue
		}
		lockPath := filepath.Join(dir, name)
		if excludeLockPath != "" && filepath.Clean(lockPath) == filepath.Clean(excludeLockPath) {
			continue
		}
		// Companion directory still present -> handled by prepareOSRuntime or active.
		if _, dirErr := root.Lstat(id); !os.IsNotExist(dirErr) {
			continue
		}
		st, err := root.Lstat(name)
		if err != nil || !st.Mode().IsRegular() || st.Size() != 0 || st.ModTime().After(cutoff) {
			continue
		}
		f, err := sessionservice.OpenLocked(lockPath)
		if err != nil {
			continue
		}
		// Inspect size via GetFileInformationByHandle on the locked descriptor itself
		// (avoiding Windows ERROR_SHARING_VIOLATION from path-based Lstat while dwShareMode=0).
		_, dirAfter := root.Lstat(id)
		stAfter, statErr := f.Stat()
		eligible := os.IsNotExist(dirAfter) && statErr == nil && stAfter.Mode().IsRegular() && stAfter.Size() == 0
		if runtime.GOOS != "windows" {
			// On Unix, unlink while still holding flock so a concurrent owner
			// cannot acquire the lock on this inode before removal.
			if eligible && root.Remove(name) == nil {
				removed++
			}
			_ = f.Close()
		} else {
			_ = f.Close()
			if eligible && root.Remove(name) == nil {
				removed++
			}
		}
	}
	return removed
}

func sweepStaleSettingsObserved(dir string, now time.Time, grace time.Duration) int {
	if _, err := os.Lstat(dir); err != nil || !ordinaryRuntimeDirectory(dir) {
		return 0
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return 0
	}
	cutoff := now.Add(-grace)
	selfPID := os.Getpid()
	root, err := os.OpenRoot(dir)
	if err != nil {
		return 0
	}
	defer root.Close()
	removed := 0
	for _, entry := range entries {
		name := entry.Name()
		if entry.IsDir() {
			continue
		}
		m := settingsObservedPattern.FindStringSubmatch(name)
		if m == nil {
			continue
		}
		scope := m[1]
		pid, err := strconv.Atoi(m[2])
		if err != nil || pid <= 0 || pid > 0x7fffffff || pid == selfPID {
			continue
		}
		hasWinID := m[3] != ""
		var winID int64
		if hasWinID {
			winID, err = strconv.ParseInt(m[3], 10, 64)
			if err != nil || winID < 1 {
				continue
			}
		}
		if _, lockErr := root.Lstat(name + ".write-lock"); lockErr == nil {
			continue
		}
		if _, tmpErr := root.Lstat(name + ".tmp"); tmpErr == nil {
			continue
		}
		st, err := root.Lstat(name)
		if err != nil || !st.Mode().IsRegular() || st.Size() <= 0 || st.Size() > 16384 || st.ModTime().After(cutoff) {
			continue
		}
		if !attachmentProcessAbsent(pid) {
			continue
		}
		data, err := root.ReadFile(name)
		if err != nil {
			continue
		}
		var row struct {
			Scope    string `json:"scope"`
			Version  string `json:"version"`
			PID      int    `json:"pid"`
			WindowID int64  `json:"window_id"`
			At       string `json:"at"`
		}
		if json.Unmarshal(data, &row) != nil || row.Scope != scope || row.PID != pid || row.Version == "" {
			continue
		}
		if hasWinID && row.WindowID != winID {
			continue
		}
		if row.At != "" {
			if at, parseErr := time.Parse(time.RFC3339Nano, row.At); parseErr != nil || at.After(cutoff) {
				continue
			}
		}
		latest, err := root.ReadFile(name)
		if err != nil || !bytes.Equal(latest, data) {
			continue
		}
		if root.Remove(name) == nil {
			removed++
		}
	}
	return removed
}

func removeEmptyRuntimeLock(lockPath, dirPath string) {
	base := filepath.Dir(lockPath)
	lockName := filepath.Base(lockPath)
	dirName := filepath.Base(dirPath)
	if !ordinaryRuntimeDirectory(base) {
		return
	}
	root, err := os.OpenRoot(base)
	if err != nil {
		return
	}
	defer root.Close()
	if _, err := root.Lstat(dirName); !os.IsNotExist(err) {
		return
	}
	st, err := root.Lstat(lockName)
	if err != nil || !st.Mode().IsRegular() || st.Size() != 0 {
		return
	}
	f, err := sessionservice.OpenLocked(lockPath)
	if err != nil {
		return
	}
	_, dirAfter := root.Lstat(dirName)
	stAfter, statErr := f.Stat()
	eligible := os.IsNotExist(dirAfter) && statErr == nil && stAfter.Mode().IsRegular() && stAfter.Size() == 0
	if runtime.GOOS != "windows" {
		if eligible {
			_ = root.Remove(lockName)
		}
		_ = f.Close()
	} else {
		_ = f.Close()
		if eligible {
			_ = root.Remove(lockName)
		}
	}
}
