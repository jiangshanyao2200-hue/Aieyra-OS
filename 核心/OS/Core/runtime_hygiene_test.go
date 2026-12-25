// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestRuntimeHygieneActiveLockHelper; TestRuntimeHygieneReclaimsStaleAndProtectsActiveAndUserFiles; TestOSRuntimeLifecycleLeavesZeroOrphanLocks
// Impact: python -B scripts/code-atlas.py show Core/runtime_hygiene_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bufio"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestRuntimeHygieneActiveLockHelper(t *testing.T) {
	lockPath := os.Getenv("AIEYRA_HYGIENE_LOCK_HELPER")
	if lockPath == "" {
		return
	}
	release, err := lockSession(lockPath)
	if err != nil {
		fmt.Println("error", err)
		os.Exit(2)
	}
	defer release()
	fmt.Println("locked", os.Getpid())
	_, _ = bufio.NewReader(os.Stdin).ReadString('\n')
}

func TestRuntimeHygieneReclaimsStaleAndProtectsActiveAndUserFiles(t *testing.T) {
	config, _ := gcFixture(t)
	paths := PrivatePaths(config)
	osDir := filepath.Join(paths.Runtime, "os")
	cliDir := filepath.Join(paths.Runtime, "cli")
	matrixAPIDir := paths.MatrixAPI
	obsDir := filepath.Join(paths.Runtime, "settings-observed")
	sessionsDir := paths.Sessions
	reportsDir := filepath.Join(paths.Reports, "os")
	for _, dir := range []string{osDir, cliDir, matrixAPIDir, obsDir, sessionsDir, reportsDir} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}

	now := time.Now().UTC()
	staleTime := now.Add(-15 * time.Minute)
	freshTime := now.Add(-10 * time.Second)
	// Pick a guaranteed-absent PID in a high non-existent range, verified by attachmentProcessAbsent.
	deadPID := 999991
	for !attachmentProcessAbsent(deadPID) && deadPID < 1999999 {
		deadPID++
	}
	if !attachmentProcessAbsent(deadPID) {
		t.Skip("unable to locate an absent PID probe on this host")
	}

	// 1. Spawn a real child process holding an active OS lock & live PID.
	activeID := strings.Repeat("1", 32)
	activeLock := filepath.Join(osDir, activeID+".lock")
	cmd := exec.Command(os.Args[0], "-test.run=^TestRuntimeHygieneActiveLockHelper$")
	cmd.Env = append(os.Environ(), "AIEYRA_HYGIENE_LOCK_HELPER="+activeLock)
	stdin, err := cmd.StdinPipe()
	if err != nil {
		t.Fatal(err)
	}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	childAlive := true
	t.Cleanup(func() {
		if childAlive {
			_ = stdin.Close()
			_ = cmd.Wait()
		}
	})
	line, err := bufio.NewReader(stdout).ReadString('\n')
	if err != nil || !strings.HasPrefix(line, "locked ") {
		t.Fatalf("helper failed to acquire active lock: %q err=%v", line, err)
	}
	livePID := cmd.Process.Pid
	_ = os.Chtimes(activeLock, staleTime, staleTime)

	// Active process matrix-api and settings-observed files (aged past grace, but live PID!).
	activeMatrixFile := filepath.Join(matrixAPIDir, activeID+".json")
	gcWrite(t, activeMatrixFile, map[string]any{
		"version": 1, "session_id": activeID, "pid": livePID,
		"url": "http://127.0.0.1:54321/v1/rpc", "token": "secret",
		"created_at": staleTime.Format(time.RFC3339Nano), "mode": "os",
	})
	_ = os.Chtimes(activeMatrixFile, staleTime, staleTime)

	activeObsFile := filepath.Join(obsDir, fmt.Sprintf("interface-%d-1.json", livePID))
	gcWrite(t, activeObsFile, map[string]any{
		"scope": "interface", "version": "v-live", "pid": livePID, "window_id": 1,
		"at": staleTime.Format(time.RFC3339Nano),
	})
	_ = os.Chtimes(activeObsFile, staleTime, staleTime)

	// 2. Stale artifacts from dead processes (should be reclaimed).
	staleMatrixID := strings.Repeat("2", 32)
	staleMatrixFile := filepath.Join(matrixAPIDir, staleMatrixID+".json")
	gcWrite(t, staleMatrixFile, map[string]any{
		"version": 1, "session_id": staleMatrixID, "pid": deadPID,
		"url": "http://127.0.0.1:54322/v1/rpc", "token": "old",
		"created_at": staleTime.Format(time.RFC3339Nano), "mode": "os",
	})
	_ = os.Chtimes(staleMatrixFile, staleTime, staleTime)

	staleOSLock := filepath.Join(osDir, strings.Repeat("3", 32)+".lock")
	if err := os.WriteFile(staleOSLock, nil, 0600); err != nil {
		t.Fatal(err)
	}
	_ = os.Chtimes(staleOSLock, staleTime, staleTime)

	staleCLILock := filepath.Join(cliDir, strings.Repeat("4", 32)+".lock")
	if err := os.WriteFile(staleCLILock, nil, 0600); err != nil {
		t.Fatal(err)
	}
	_ = os.Chtimes(staleCLILock, staleTime, staleTime)

	staleObs1 := filepath.Join(obsDir, fmt.Sprintf("profile-%d-1.json", deadPID))
	staleObs2 := filepath.Join(obsDir, fmt.Sprintf("appearance-%d.json", deadPID))
	for _, item := range []struct {
		file, scope string
		winID       int
	}{
		{staleObs1, "profile", 1},
		{staleObs2, "appearance", 0},
	} {
		gcWrite(t, item.file, map[string]any{
			"scope": item.scope, "version": "v-dead", "pid": deadPID, "window_id": item.winID,
			"at": staleTime.Format(time.RFC3339Nano),
		})
		_ = os.Chtimes(item.file, staleTime, staleTime)
	}

	// 3. Protected counterexamples that MUST NOT be deleted:
	// - Fresh orphan lock within grace window
	freshLock := filepath.Join(osDir, strings.Repeat("5", 32)+".lock")
	if err := os.WriteFile(freshLock, nil, 0600); err != nil {
		t.Fatal(err)
	}
	_ = os.Chtimes(freshLock, freshTime, freshTime)

	// - Non-empty historical lock record
	nonEmptyLock := filepath.Join(osDir, strings.Repeat("6", 32)+".lock")
	if err := os.WriteFile(nonEmptyLock, []byte(`{"historical":true}`), 0600); err != nil {
		t.Fatal(err)
	}
	_ = os.Chtimes(nonEmptyLock, staleTime, staleTime)

	// - Lock with existing companion runtime directory
	dirBoundID := strings.Repeat("7", 32)
	if err := os.MkdirAll(filepath.Join(osDir, dirBoundID), 0700); err != nil {
		t.Fatal(err)
	}
	dirBoundLock := filepath.Join(osDir, dirBoundID+".lock")
	if err := os.WriteFile(dirBoundLock, nil, 0600); err != nil {
		t.Fatal(err)
	}
	_ = os.Chtimes(dirBoundLock, staleTime, staleTime)

	// - Settings-observed file with concurrent .write-lock present
	busyObsFile := filepath.Join(obsDir, fmt.Sprintf("interface-%d-9.json", deadPID))
	gcWrite(t, busyObsFile, map[string]any{
		"scope": "interface", "version": "v-busy", "pid": deadPID, "window_id": 9,
		"at": staleTime.Format(time.RFC3339Nano),
	})
	_ = os.Chtimes(busyObsFile, staleTime, staleTime)
	if err := os.WriteFile(busyObsFile+".write-lock", []byte(`{"pid":1}`), 0600); err != nil {
		t.Fatal(err)
	}

	// - User session archive & lock and report lock outside Runtime/os
	userSessionFile := filepath.Join(sessionsDir, strings.Repeat("8", 32)+".jsonl")
	userSessionLock := filepath.Join(sessionsDir, strings.Repeat("8", 32)+".lock")
	reportLock := filepath.Join(reportsDir, strings.Repeat("9", 32)+".lock")
	if err := os.WriteFile(userSessionFile, []byte(`{"kind":"message"}`+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(userSessionLock, nil, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(reportLock, nil, 0600); err != nil {
		t.Fatal(err)
	}
	for _, p := range []string{userSessionFile, userSessionLock, reportLock} {
		_ = os.Chtimes(p, staleTime, staleTime)
	}

	// 4. Run concurrent hygiene sweeps to verify concurrency safety & exact counts.
	var wg sync.WaitGroup
	results := make([]runtimeHygieneResult, 4)
	for i := range results {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			results[idx] = sweepRuntimeHygieneAt(config, now, 2*time.Minute)
		}(i)
	}
	wg.Wait()

	totalMatrix, totalLocks, totalObs := 0, 0, 0
	for _, r := range results {
		if r.Skipped != "" {
			t.Fatalf("unexpected hygiene skip: %+v", r)
		}
		totalMatrix += r.MatrixAPIRemoved
		totalLocks += r.OSLocksRemoved
		totalObs += r.SettingsObservedRemoved
	}
	if totalMatrix != 1 || totalLocks != 2 || totalObs != 2 {
		t.Fatalf("unexpected reclaimed totals: matrix=%d (want 1) locks=%d (want 2) obs=%d (want 2)", totalMatrix, totalLocks, totalObs)
	}

	// Verify stale files are gone.
	for _, gone := range []string{staleMatrixFile, staleOSLock, staleCLILock, staleObs1, staleObs2} {
		if _, err := os.Lstat(gone); !os.IsNotExist(err) {
			t.Fatalf("stale artifact was not reclaimed: %s (err=%v)", gone, err)
		}
	}

	// Verify ALL active and protected files remain intact!
	for _, kept := range []string{
		activeLock, activeMatrixFile, activeObsFile,
		freshLock, nonEmptyLock, dirBoundLock, busyObsFile,
		userSessionFile, userSessionLock, reportLock,
	} {
		if _, err := os.Lstat(kept); err != nil {
			t.Fatalf("PROTECTED FILE WAS DELETED: %s (err=%v)", kept, err)
		}
	}

	// 5. Terminate child process -> active lock/discovery/receipt become stale orphans and are reclaimed cleanly.
	_ = stdin.Close()
	_ = cmd.Wait()
	childAlive = false

	afterExit := sweepRuntimeHygieneAt(config, now, 2*time.Minute)
	if afterExit.MatrixAPIRemoved != 1 || afterExit.OSLocksRemoved != 1 || afterExit.SettingsObservedRemoved != 1 {
		t.Fatalf("post-exit sweep did not reclaim exited child artifacts: %+v", afterExit)
	}
	for _, gone := range []string{activeLock, activeMatrixFile, activeObsFile} {
		if _, err := os.Lstat(gone); !os.IsNotExist(err) {
			t.Fatalf("exited child artifact remained: %s", gone)
		}
	}
}

func TestOSRuntimeLifecycleLeavesZeroOrphanLocks(t *testing.T) {
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) {})
	w := modeWorkspace(t, m.config, dir, HostOS)
	runtimeDir := w.dir
	lockFile := runtimeDir + ".lock"
	if _, err := os.Lstat(lockFile); err != nil {
		t.Fatalf("expected active runtime lock %s: %v", lockFile, err)
	}
	w.Close()
	if _, err := os.Lstat(runtimeDir); !os.IsNotExist(err) {
		t.Fatalf("runtime dir remained: %v", err)
	}
	if _, err := os.Lstat(lockFile); !os.IsNotExist(err) {
		t.Fatalf("orphan runtime lock leaked on normal close: %s", lockFile)
	}

	// Simulate a crashed ephemeral directory + lock left behind; next startup must remove both.
	crashedDir := filepath.Join(filepath.Dir(runtimeDir), workspaceID())
	crashedLock := crashedDir + ".lock"
	if err := os.MkdirAll(crashedDir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(crashedDir, ".ephemeral-os"), []byte("aieyra-os-ephemeral/1\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(crashedLock, nil, 0600); err != nil {
		t.Fatal(err)
	}
	next := modeWorkspace(t, m.config, dir, HostOS)
	defer next.Close()
	if _, err := os.Lstat(crashedDir); !os.IsNotExist(err) {
		t.Fatalf("crashed runtime dir not cleaned: %v", err)
	}
	if _, err := os.Lstat(crashedLock); !os.IsNotExist(err) {
		t.Fatalf("crashed runtime lock leaked after recovery: %v", err)
	}
}
