package CORE

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/jpeg"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func createWave119RedirectedDir(t *testing.T, linkPath, targetDir string) {
	t.Helper()
	if runtime.GOOS == "windows" {
		cmd := exec.Command("cmd.exe", "/c", "mklink", "/J", linkPath, targetDir)
		if out, err := cmd.CombinedOutput(); err != nil {
			t.Skipf("mklink /J unavailable: %v (%s)", err, strings.TrimSpace(string(out)))
		}
		return
	}
	if err := os.Symlink(targetDir, linkPath); err != nil {
		t.Skipf("symlink unavailable: %v", err)
	}
}

func makeWave119TinyJPEG(t *testing.T) []byte {
	t.Helper()
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, image.NewRGBA(image.Rect(0, 0, 4, 4)), nil); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func TestWave119DrawingRegistrationRejectsRedirectedDirAndOversizedFile(t *testing.T) {
	realDir := t.TempDir()
	linkParent := t.TempDir()
	redirectDir := filepath.Join(linkParent, "proj-link")
	createWave119RedirectedDir(t, redirectDir, realDir)

	args := portableArgs{Action: "create", Request: "req-wave119-01", Domain: "image", Name: "Iris"}
	if _, err := registerDrawingMember(redirectDir, "proj-wave119", true, args); err == nil {
		t.Fatal("expected redirected directory to be rejected by registerDrawingMember")
	}
	if _, err := os.Stat(filepath.Join(realDir, artistFile)); !os.IsNotExist(err) {
		t.Fatalf("redirected target should not have been written, stat err=%v", err)
	}

	// Valid registration in a normal directory succeeds and is readable.
	normalDir := t.TempDir()
	if _, err := registerDrawingMember(normalDir, "proj-wave119", true, args); err != nil {
		t.Fatalf("expected valid drawing registration to succeed: %v", err)
	}
	row, err := readDrawingRegistration(normalDir, "proj-wave119")
	if err != nil || row.Name != "Iris" {
		t.Fatalf("readDrawingRegistration failed: row=%+v err=%v", row, err)
	}

	// Reading through a redirected directory pointing at a valid registration must fail closed.
	redirectValid := filepath.Join(t.TempDir(), "proj-valid-link")
	createWave119RedirectedDir(t, redirectValid, normalDir)
	if _, err := readDrawingRegistration(redirectValid, "proj-wave119"); err == nil {
		t.Fatal("expected readDrawingRegistration to reject redirected directory")
	}

	// Oversized artist profile file must be rejected.
	bigDir := t.TempDir()
	if err := os.WriteFile(filepath.Join(bigDir, artistFile), bytes.Repeat([]byte("a"), artistFileLimit+32), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := readDrawingRegistration(bigDir, "proj-wave119"); err == nil {
		t.Fatal("expected oversized artist-profile.json to be rejected")
	}
}

func TestWave119IrisDecisionValueLimitTrailingAndPreviewDir(t *testing.T) {
	// Value exceeding schema maxLength (24000 runes) must be rejected.
	overVal, err := json.Marshal(map[string]any{
		"operation": "comment",
		"targets":   []string{"A-001"},
		"value":     strings.Repeat("x", 24001),
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := irisDecision(irisCall("iris_canvas", string(overVal)), false, 2); err == nil {
		t.Fatal("expected iris_canvas value > 24000 runes to be rejected")
	}

	// Exact 24000 runes is accepted.
	okVal, err := json.Marshal(map[string]any{
		"operation": "comment",
		"targets":   []string{"A-001"},
		"value":     strings.Repeat("画", 24000),
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := irisDecision(irisCall("iris_canvas", string(okVal)), false, 2); err != nil {
		t.Fatalf("expected 24000-rune value to be accepted: %v", err)
	}

	// NaN / Inf display dimensions in irisSheet must be rejected cleanly.
	jpg := makeWave119TinyJPEG(t)
	if _, err := irisSheet([][]byte{jpg, jpg}, []irisPicture{
		{Address: "A-001", DisplayWidth: math.NaN(), DisplayHeight: 100},
		{Address: "A-002", DisplayWidth: 100, DisplayHeight: 100},
	}, true); err == nil {
		t.Fatal("expected NaN DisplayWidth to be rejected")
	}
	if _, err := irisSheet([][]byte{jpg, jpg}, []irisPicture{
		{Address: "A-001", DisplayWidth: 100, DisplayHeight: math.Inf(1)},
		{Address: "A-002", DisplayWidth: 100, DisplayHeight: 100},
	}, true); err == nil {
		t.Fatal("expected +Inf DisplayHeight to be rejected")
	}

	// Redirected preview directory must fail closed before writing temp file.
	realOut := t.TempDir()
	linkOut := filepath.Join(t.TempDir(), "iris-tmp-link")
	createWave119RedirectedDir(t, linkOut, realOut)
	if _, release, err := irisPreviewInDir(linkOut, jpg); err == nil {
		if release != nil {
			release()
		}
		t.Fatal("expected redirected preview dir to be rejected")
	}
	entries, err := os.ReadDir(realOut)
	if err != nil || len(entries) != 0 {
		t.Fatalf("redirected preview target should remain empty, entries=%d err=%v", len(entries), err)
	}
}

func TestWave119GroupAndLinkRejectRedirectedGroupDir(t *testing.T) {
	realTarget := t.TempDir()
	mgrDir := t.TempDir()
	groupsLink := filepath.Join(mgrDir, "groups")
	createWave119RedirectedDir(t, groupsLink, realTarget)

	// Place a valid-looking group JSON and JSONL inside realTarget to prove ancestor
	// redirection is caught even when the leaf file itself is a regular file.
	g := &conversationGroup{
		ID:        "grp-wave119",
		Name:      "RedirectTest",
		Created:   "2026-12-27T00:00:00Z",
		LinkScope: "session-wave119",
		Host:      groupMember{Contact: groupHost, Session: "session-wave119"},
		Chains:    map[string]int{},
	}
	raw, err := json.Marshal(g)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(realTarget, g.ID+".json"), raw, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(realTarget, g.ID+".jsonl"), []byte(`{"seq":1,"from":"user","name":"u","text":"hi","kind":"user","at":"2026-12-27T00:00:00Z"}`+"\n"), 0600); err != nil {
		t.Fatal(err)
	}

	m := &AgentManager{dir: mgrDir}
	if _, err := readGroupSnapshot(filepath.Join(m.groupDir(), g.ID+".json")); err == nil {
		t.Fatal("expected readGroupSnapshot to reject redirected groups dir")
	}
	if err := m.writeGroup(g); err == nil {
		t.Fatal("expected writeGroup to reject redirected groups dir")
	}
	if _, err := m.groupIndex(g); err == nil {
		t.Fatal("expected groupIndex to reject redirected groups dir")
	}
	if _, err := m.listGroups(); err == nil {
		t.Fatal("expected listGroups to reject redirected groups dir")
	}

	// stageGroupAvatar must reject redirected groups dir before writing avatar slot.
	pngB64 := "data:image/png;base64," + base64.StdEncoding.EncodeToString(imageGenTestPNG(t))
	if err := m.stageGroupAvatar(g, pngB64); err == nil {
		t.Fatal("expected stageGroupAvatar to reject redirected groups dir")
	}

	// linkRoom, conversationLinkDisplay, and cleanupLinkRoom must reject redirected groups dir.
	rec := AgentRecord{ID: "session-wave119", Spec: AgentSpec{Kind: "conversation"}}
	linkID := linkLogID(rec.ID)
	sentinel := filepath.Join(realTarget, linkID+".json")
	if err := os.WriteFile(sentinel, raw, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := m.linkRoom(rec); err == nil {
		t.Fatal("expected linkRoom to reject redirected groups dir")
	}
	if _, err := m.conversationLinkDisplay(rec, false); err == nil {
		t.Fatal("expected conversationLinkDisplay to reject redirected groups dir")
	}
	if err := m.cleanupLinkRoom(context.Background(), rec.ID); err == nil {
		t.Fatal("expected cleanupLinkRoom to reject redirected groups dir")
	}
	if _, err := os.Stat(sentinel); err != nil {
		t.Fatalf("cleanupLinkRoom must not delete sentinel inside redirected target: %v", err)
	}
}

func TestWave119GroupIndexInvalidatesOnReplacedLogAndBoundsCache(t *testing.T) {
	mgrDir := t.TempDir()
	m := &AgentManager{dir: mgrDir}
	g := &conversationGroup{
		ID:      "grp-wave119-replace",
		Name:    "ReplaceCacheTest",
		Created: "2026-12-27T00:00:00Z",
		Host:    groupMember{Contact: groupHost, Session: "session-wave119-r"},
		Chains:  map[string]int{},
	}

	conversationGroupsMu.Lock()
	defer conversationGroupsMu.Unlock()

	if _, err := m.appendGroupMessage(g, groupMessage{From: "user", Name: "u", Kind: "user", Text: "first", Request: "req-1"}); err != nil {
		t.Fatalf("append 1 failed: %v", err)
	}
	logPath := m.groupLogPath(g.ID)
	origBytes, err := os.ReadFile(logPath)
	if err != nil {
		t.Fatal(err)
	}

	// Simulate an out-of-band backup restore / file replacement with a brand-new inode
	// that has a DIFFERENT seq=1..2 payload strictly LARGER than the cached ix.size.
	line1 := `{"seq":1,"from":"user","name":"u","text":"restored-one-longer-payload","kind":"user","at":"2026-12-27T00:00:01Z","request":"req-restored-1"}` + "\n"
	line2 := `{"seq":2,"from":"user","name":"u","text":"restored-two-longer-payload","kind":"user","at":"2026-12-27T00:00:02Z","request":"req-restored-2"}` + "\n"
	replacement := []byte(line1 + line2)
	if len(replacement) <= len(origBytes) {
		t.Fatalf("replacement must be larger than original (%d <= %d)", len(replacement), len(origBytes))
	}
	tmpPath := logPath + ".restore"
	if err := os.WriteFile(tmpPath, replacement, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(tmpPath, logPath); err != nil {
		t.Fatal(err)
	}

	// Next append MUST re-index the replaced file (seeing seq 1 & 2 and writing seq 3)
	// instead of truncating at the stale cached offset and corrupting the replaced file.
	msg3, err := m.appendGroupMessage(g, groupMessage{From: "user", Name: "u", Kind: "user", Text: "third", Request: "req-3"})
	if err != nil {
		t.Fatalf("append after replace failed: %v", err)
	}
	if msg3.Seq != 3 {
		t.Fatalf("expected seq=3 after re-indexing replaced log, got %d", msg3.Seq)
	}
	msgs, err := m.groupRange(g, 0, -1)
	if err != nil {
		t.Fatalf("groupRange failed: %v", err)
	}
	if len(msgs) != 3 || msgs[0].Text != "restored-one-longer-payload" || msgs[1].Text != "restored-two-longer-payload" || msgs[2].Text != "third" {
		t.Fatalf("replaced log corrupted or not re-indexed: %+v", msgs)
	}

	// Verify groupLogs cache stays bounded at <= maxGroupLogCacheEntries.
	for i := 0; i < maxGroupLogCacheEntries+40; i++ {
		storeGroupLogLocked(filepath.Join(mgrDir, "groups", "synthetic-"+string(rune('a'+(i%26)))+strings.Repeat("x", i%7)+"-"+strings.Repeat("0", 1)+filepath.Base(t.TempDir())+".jsonl"), &groupLog{requests: map[string]int64{}})
	}
	if len(groupLogs) > maxGroupLogCacheEntries {
		t.Fatalf("groupLogs exceeded cap: %d > %d", len(groupLogs), maxGroupLogCacheEntries)
	}
	clear(groupLogs)
}
