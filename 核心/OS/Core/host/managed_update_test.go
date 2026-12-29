// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/host/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: testUpdatePlan; TestManagedUpdateTransactionAndRollback; TestManagedUpdateRecoveryPreservesLaterEdit; TestManagedUpdateRejectsConcurrentEdit; TestManagedUpdateRejectsCandidateTamper; TestManagedUpdatePartialJournalRecovery; TestManagedUpdateProtectsPersonalPaths; TestManagedUpdatePreservesFileAddedAfterBackup; TestManagedUpdateRejectsHardLink; TestManagedUpdatePublicDocumentsAndModulePaths
// Impact: python -B scripts/code-atlas.py show Core/host/managed_update_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package host

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func testUpdatePlan(t *testing.T) (updatePlan, string) {
	t.Helper()
	root, err := filepath.Abs(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	candidate := filepath.Join(root, ".aieyra-updates", "test", "candidate")
	p := updatePlan{Schema: 1, Root: root, Candidate: candidate, Release: "test", Version: "0.2.12", Sequence: 2, Config: filepath.Join(root, "personal", "config.json"), Workdir: root, Phase: "ready", Files: map[string]updateFile{}, Previous: map[string]updateFile{}}
	write := func(base, name, text string, files map[string]updateFile) {
		f := filepath.Join(base, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(f), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(f, []byte(text), 0600); err != nil {
			t.Fatal(err)
		}
		meta, err := updateDigest(f)
		if err != nil {
			t.Fatal(err)
		}
		files[name] = meta
	}
	write(root, "Client/Desktop/a.cjs", "old", p.Previous)
	write(root, "Core/deleted.txt", "previous", p.Previous)
	write(root, "Core/growth.txt", "personal growth", p.Previous)
	write(candidate, "Client/Desktop/a.cjs", "new", p.Files)
	write(candidate, "Core/added.txt", "added", p.Files)
	write(candidate, "Core/growth.txt", "personal growth", p.Files)
	planFile := filepath.Join(filepath.Dir(candidate), "apply.json")
	if err := writeUpdateJSON(planFile, p); err != nil {
		t.Fatal(err)
	}
	return p, planFile
}
func TestManagedUpdateTransactionAndRollback(t *testing.T) {
	p, file := testUpdatePlan(t)
	// Real replacement and rollback may never touch unified private data.
	private := []string{"Data/Config/config.json", "Data/Memory/precious.bin", "Data/Sessions/context/history.json", "Data/Overrides/Prompt/Matrix/private.txt", "Data/Workspace/drawing.svg"}
	for _, name := range private {
		target := filepath.Join(p.Root, filepath.FromSlash(name))
		_ = os.MkdirAll(filepath.Dir(target), 0700)
		if err := os.WriteFile(target, []byte("user-owned:"+name), 0600); err != nil {
			t.Fatal(err)
		}
		if _, err := updatePath(p.Root, name); err == nil {
			t.Fatal("private path allowed", name)
		}
	}
	assertPrivate := func() {
		for _, name := range private {
			data, err := os.ReadFile(filepath.Join(p.Root, filepath.FromSlash(name)))
			if err != nil || string(data) != "user-owned:"+name {
				t.Fatal("update changed private bytes", name, err)
			}
		}
	}
	if err := prepareUpdateBackup(&p, file); err != nil {
		t.Fatal(err)
	}
	if err := applyUpdateFiles(&p, file); err != nil {
		t.Fatal(err)
	}
	assertPrivate()
	if err := checkUpdateFiles(p.Root, p.Files); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(p.Root, "Core/deleted.txt")); !os.IsNotExist(err) {
		t.Fatal("deleted file remains")
	}
	if err := rollbackUpdate(&p, file); err != nil {
		t.Fatal(err)
	}
	assertPrivate()
	if err := checkUpdateFiles(p.Root, p.Previous); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(p.Root, "Core/added.txt")); !os.IsNotExist(err) {
		t.Fatal("new file remains after rollback")
	}
	if p.Phase != "rolled_back" {
		t.Fatal(p.Phase)
	}
}
func TestManagedUpdateRecoveryPreservesLaterEdit(t *testing.T) {
	p, file := testUpdatePlan(t)
	if err := prepareUpdateBackup(&p, file); err != nil {
		t.Fatal(err)
	}
	if err := applyUpdateFiles(&p, file); err != nil {
		t.Fatal(err)
	}
	target := filepath.Join(p.Root, "Client/Desktop/a.cjs")
	if err := os.WriteFile(target, []byte("growth after interruption"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := rollbackUpdate(&p, file); err == nil {
		t.Fatal("overwrote later local edit")
	}
	data, _ := os.ReadFile(target)
	if string(data) != "growth after interruption" {
		t.Fatal("lost growth")
	}
}
func TestManagedUpdateRejectsConcurrentEdit(t *testing.T) {
	p, file := testUpdatePlan(t)
	if err := prepareUpdateBackup(&p, file); err != nil {
		t.Fatal(err)
	}
	_ = os.WriteFile(filepath.Join(p.Root, "Core/growth.txt"), []byte("later growth"), 0600)
	if err := applyUpdateFiles(&p, file); err == nil {
		t.Fatal("accepted stale inventory")
	}
	b, _ := os.ReadFile(filepath.Join(p.Root, "Core/growth.txt"))
	if string(b) != "later growth" {
		t.Fatal("overwrote concurrent edit")
	}
}
func TestManagedUpdateRejectsCandidateTamper(t *testing.T) {
	p, file := testUpdatePlan(t)
	_ = os.WriteFile(filepath.Join(p.Candidate, "Client/Desktop/a.cjs"), []byte("tampered"), 0600)
	if err := prepareUpdateBackup(&p, file); err == nil {
		t.Fatal("accepted tampered candidate")
	}
}
func TestManagedUpdatePartialJournalRecovery(t *testing.T) {
	p, file := testUpdatePlan(t)
	if err := prepareUpdateBackup(&p, file); err != nil {
		t.Fatal(err)
	}
	p.Applied = []string{"Client/Desktop/a.cjs", "Core/added.txt"}
	p.Phase = "applying"
	if err := writeUpdateJSON(file, p); err != nil {
		t.Fatal(err)
	}
	// 一个文件已原子替换，下一条意图尚未执行时断电。
	_ = os.WriteFile(filepath.Join(p.Root, "Client/Desktop/a.cjs"), []byte("new"), 0600)
	p, err := loadUpdatePlan(file)
	if err != nil {
		t.Fatal(err)
	}
	if err = rollbackUpdate(&p, file); err != nil {
		t.Fatal(err)
	}
	if err = checkUpdateFiles(p.Root, p.Previous); err != nil {
		t.Fatal(err)
	}
}
func TestManagedUpdateProtectsPersonalPaths(t *testing.T) {
	root := t.TempDir()
	for _, name := range []string{"Agent/official/Vaya/prompts/提示词.txt.write-lock", "Agent/official/Vaya/prompts/提示词.txt.backup." + strings.Repeat("a", 64), "API/third-party/private/adapter.go", "API/config.json", "Program/third-party/private/main.js", "Program/local/private/main.js", "../x", "Client/Desktop/config.json", "Prompt/自我.txt", "Client/Desktop/auth.json", "Client/Desktop/.env.local", "Core/history/a", "Client/Desktop/a:stream", "Core/NUL.txt", "Core/COM1", "Core/a\n.go", "Core/memory/export.txt", "Client/Desktop/Memory/nested/data", "Core/eyra.sqlite", "Core/eyra.sqlite-wal", "Client/Desktop/eyra.SQLITE3-SHM", "Client/Desktop/data.db-journal", "Core/data.db"} {
		if _, err := updatePath(root, name); err == nil {
			t.Fatalf("accepted %q", name)
		}
	}
	for _, name := range []string{"scripts/build-provenance.py", "scripts/development-docs.py", "Agent/official/Eyra/prompts/contracts/团队主控.txt", "Agent/official/Eyra/context/prompts/整理.txt", "API/transport/client.go", "API/go.mod", "Program/runtime/desktop.cjs", "Program/go.mod", "Contracts/product-layout.json", "SDK/examples/program-notebook/manifest.json", "Core/memoryservice/schema.sql", "Core/memoryservice/store.go", "Client/Desktop/test/fixtures/legacy-memory-store.cjs", "Aieyra Browser.exe", "Control/app/service/main.py", "Control/app/runtime/python/python.exe", "Link/app/runtime/link/aieyra-link.exe", "Prompt/Matrix/默认/边界.txt", "Config/运行参数.json"} {
		if _, err := updatePath(root, name); err != nil {
			t.Fatalf("rejected source %q: %v", name, err)
		}
	}
}

func TestManagedUpdatePreservesFileAddedAfterBackup(t *testing.T) {
	p, file := testUpdatePlan(t)
	if err := prepareUpdateBackup(&p, file); err != nil {
		t.Fatal(err)
	}
	target := filepath.Join(p.Root, "Core/added.txt")
	if err := os.WriteFile(target, []byte("later local creation"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := applyUpdateFiles(&p, file); err == nil {
		t.Fatal("accepted a newly occupied target")
	}
	if len(p.Applied) != 0 {
		t.Fatal("changed files before rechecking new targets")
	}
	data, _ := os.ReadFile(target)
	if string(data) != "later local creation" {
		t.Fatal("lost new file")
	}
}
func TestManagedUpdateRejectsHardLink(t *testing.T) {
	p, file := testUpdatePlan(t)
	source := filepath.Join(p.Root, "Core/growth.txt")
	if err := os.Link(source, filepath.Join(p.Root, "personal-link.txt")); err != nil {
		t.Skip(err)
	}
	if err := prepareUpdateBackup(&p, file); err == nil {
		t.Fatal("accepted hard link")
	}
}

// The helper must accept every exact document selected by the package builder,
// while similarly named private files remain protected.
func TestManagedUpdatePublicDocumentsAndModulePaths(t *testing.T) {
	root := t.TempDir()
	data, err := os.ReadFile("../../Contracts/development-documents.json")
	if err != nil {
		t.Fatal(err)
	}
	var layout struct {
		Documents []string          `json:"documents"`
		Templates map[string]string `json:"templates"`
	}
	if err := json.Unmarshal(data, &layout); err != nil {
		t.Fatal(err)
	}
	allowed := append(layout.Documents, "scripts/winres.py", "Agent/context/history/policy.go", "Link/cloud/client/remote-link.mjs", "Link/cloud/desktop_owner.py", "Link/cloud/protocol.py", "Aieyra Together.exe", "Program/official/workspace/node_modules/exceljs/lib/doc/data/theme1.json")
	for name := range layout.Templates {
		allowed = append(allowed, name)
	}
	for _, name := range allowed {
		if _, err := updatePath(root, name); err != nil {
			t.Errorf("rejected %s: %v", name, err)
		}
	}
	for _, name := range []string{"docs/private.md", "docs/CURRENT.md", "AIDEBUG/evidence/AGENTS.md", "AIDEBUG/AGENTS.md/extra", "Core/docs/AGENTS.md", "Control/app/cloud/private.py", "Link/cloud/private.py", "Link/cloud/client/private.mjs", "Core/cloud/client.go", "Agent/context/history/history/private.go", "Agent/context/history/Data/private.go", "Agent/context/History/policy.go", "Core/history/policy.go", "scripts/PUBLIC-AGENTS.md"} {
		if _, err := updatePath(root, name); err == nil {
			t.Errorf("accepted private path %s", name)
		}
	}
}

func BenchmarkUpdatePath(b *testing.B) {
	root := b.TempDir()
	files := []string{"Core/api.go", "Client/Desktop/host/main.cjs", "Aieyra OS.exe", "Config/默认设置.json", "Prompt/Nova/任务.txt"}
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		if _, err := updatePath(root, files[i%len(files)]); err != nil {
			b.Fatal(err)
		}
	}
}

func TestManagedUpdateCleanEnvCaseInsensitive(t *testing.T) {
	env := []string{
		"PATH=C:\\Windows\\System32",
		"electron_run_as_node=1",
		"Aieyra_Update_Health=http://127.0.0.1:9999/tok",
		"aieyra_root=C:\\OldRoot",
		"Aieyra_Workspace_Bridge=1",
		"USERPROFILE=C:\\Users\\demo",
	}
	got := filterUpdateEnv(env, `C:\NewRoot`)
	joined := strings.Join(got, "\n")
	for _, forbidden := range []string{"electron_run_as_node=", "Aieyra_Update_Health=", "aieyra_root=", "Aieyra_Workspace_Bridge="} {
		if strings.Contains(joined, forbidden) {
			t.Fatalf("leaked case-variant env %q in %v", forbidden, got)
		}
	}
	if !strings.Contains(joined, "PATH=C:\\Windows\\System32") || !strings.Contains(joined, "USERPROFILE=C:\\Users\\demo") {
		t.Fatalf("unrelated env vars were dropped: %v", got)
	}
	if got[len(got)-1] != `AIEYRA_ROOT=C:\NewRoot` {
		t.Fatalf("expected fresh AIEYRA_ROOT at tail, got %v", got)
	}
}

func TestManagedUpdateRejectsInvalidPendingMarkers(t *testing.T) {
	p, planFile := testUpdatePlan(t)
	marker := filepath.Join(p.Root, ".aieyra-updates", "pending.json")

	// Empty plan must not fall back to cwd via filepath.Abs("").
	if err := os.WriteFile(marker, []byte(`{"plan":""}`), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := recoverPendingUpdate(marker); err == nil {
		t.Fatal("accepted empty plan in recovery marker")
	}

	// Non-apply.json target inside release directory must be rejected.
	other := filepath.Join(filepath.Dir(planFile), "other.json")
	if err := os.WriteFile(other, []byte(`{}`), 0600); err != nil {
		t.Fatal(err)
	}
	raw, _ := json.Marshal(map[string]string{"plan": other})
	if err := os.WriteFile(marker, raw, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := recoverPendingUpdate(marker); err == nil {
		t.Fatal("accepted non-apply.json recovery marker")
	}

	// Oversized marker (>64 KiB) must be rejected before JSON decode.
	if err := os.WriteFile(marker, []byte(`{"plan":"`+strings.Repeat("a", 70<<10)+`"}`), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := recoverPendingUpdate(marker); err == nil || !strings.Contains(err.Error(), "too large") {
		t.Fatalf("expected oversized marker error, got %v", err)
	}

	// Counterexample: valid pending marker pointing at apply.json succeeds.
	raw, _ = json.Marshal(map[string]string{"plan": planFile})
	if err := os.WriteFile(marker, raw, 0600); err != nil {
		t.Fatal(err)
	}
	got, err := recoverPendingUpdate(marker)
	if err != nil || got != planFile {
		t.Fatalf("expected valid plan %q, got %q err=%v", planFile, got, err)
	}
}

func TestManagedUpdateWriteJSONRejectsHardlinksAndCleansStaleTemp(t *testing.T) {
	dir := t.TempDir()
	target := filepath.Join(dir, "state.json")
	// Stale regular .next file from an interrupted write is safely replaced via O_EXCL.
	if err := os.WriteFile(target+".next", []byte("partial"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := writeUpdateJSON(target, map[string]string{"ok": "yes"}); err != nil {
		t.Fatalf("writeUpdateJSON failed to replace stale regular .next: %v", err)
	}
	// Pre-existing hardlink at .next must be rejected rather than unlinked/overwritten.
	victim := filepath.Join(dir, "victim.txt")
	if err := os.WriteFile(victim, []byte("precious"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Link(victim, target+".next"); err != nil {
		t.Skip(err)
	}
	if err := writeUpdateJSON(target, map[string]string{"ok": "no"}); err == nil {
		t.Fatal("writeUpdateJSON accepted hardlinked .next staging file")
	}
	_ = os.Remove(target + ".next")
	if got, _ := os.ReadFile(victim); string(got) != "precious" {
		t.Fatalf("victim file altered: %q", got)
	}
	// Destination hardlink must be rejected rather than clobbered silently.
	linked := filepath.Join(dir, "alias.json")
	if err := os.Link(target, linked); err != nil {
		t.Skip(err)
	}
	if err := writeUpdateJSON(target, map[string]string{"ok": "no"}); err == nil {
		t.Fatal("writeUpdateJSON accepted hardlinked target")
	}
}

func TestManagedUpdateRecoveryChildHelper(t *testing.T) {
	mode := os.Getenv("AIEYRA_TEST_RECOVERY_MODE")
	if mode == "" {
		return
	}
	switch mode {
	case "ack":
		_, _ = os.Stdout.Write([]byte{1})
		os.Exit(0)
	case "hang":
		time.Sleep(10 * time.Second)
		os.Exit(0)
	}
}

func TestStartUpdateRecoveryTimeoutDoesNotRaceOrLeak(t *testing.T) {
	// 1) Valid 0x01 acknowledgement returns nil cleanly.
	ackCmd := exec.Command(os.Args[0], "-test.run=^TestManagedUpdateRecoveryChildHelper$")
	ackCmd.Env = append(os.Environ(), "AIEYRA_TEST_RECOVERY_MODE=ack")
	if err := startUpdateRecovery(ackCmd, 5*time.Second); err != nil {
		t.Fatalf("expected ack recovery child to succeed: %v", err)
	}

	// 2) Silent hanging child times out, kills child, unblocks reader, and waits without pipe/Wait race.
	hangCmd := exec.Command(os.Args[0], "-test.run=^TestManagedUpdateRecoveryChildHelper$")
	hangCmd.Env = append(os.Environ(), "AIEYRA_TEST_RECOVERY_MODE=hang")
	started := time.Now()
	err := startUpdateRecovery(hangCmd, 150*time.Millisecond)
	elapsed := time.Since(started)
	if err == nil || !strings.Contains(err.Error(), "timeout") {
		t.Fatalf("expected recovery timeout error, got err=%v", err)
	}
	if elapsed > 4*time.Second {
		t.Fatalf("startUpdateRecovery hung too long after timeout: %v", elapsed)
	}
}
