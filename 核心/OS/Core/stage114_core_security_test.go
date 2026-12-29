package CORE

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/CORE/platform"
	"github.com/aieyra/aieyra-os/CORE/sessionservice"
	agentcontract "github.com/aieyra/aieyra-os/agent/contract"
)

func TestStage114PackageWorkflowRejectsDisabledDeletingAndCancellingAgent(t *testing.T) {
	mgr := &AgentManager{
		ctx:  context.Background(),
		jobs: map[string]*agentJob{},
	}
	baseInst := &agentcontract.Instance{
		Workflow: &agentcontract.WorkflowBinding{
			ID:      "wf-1",
			Owner:   "owner-1",
			Package: "acme.wf@" + strings.Repeat("a", 64),
		},
	}
	for _, tc := range []struct {
		name  string
		setup func(*agentJob)
	}{
		{"disabled", func(j *agentJob) {
			cp := *baseInst
			cp.Disabled = true
			j.record.Instance = &cp
		}},
		{"deleting", func(j *agentJob) { j.record.DeletionPending = true }},
		{"link_cancelled", func(j *agentJob) { j.record.LinkCancelled = true }},
		{"cancelling", func(j *agentJob) { j.record.State = "cancelling" }},
		{"finishing", func(j *agentJob) { j.finishing = true }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			cp := *baseInst
			rec := AgentRecord{ID: "spec-1", State: "running", Instance: &cp}
			job := &agentJob{record: rec}
			tc.setup(job)
			mgr.jobs["spec-1"] = job

			// Even with a stale pre-disable snapshot inside packageRuntimeContext,
			// workflow() and register() must inspect live job state and reject.
			staleRec := AgentRecord{ID: "spec-1", State: "running", Instance: baseInst}
			rc := packageRuntimeContext{manager: mgr, record: staleRec}
			if _, err := rc.workflow(context.Background(), "status", json.RawMessage(`{}`)); err == nil {
				t.Fatalf("expected workflow() to reject %s specialist", tc.name)
			}
			runner := packageWorkflowRunner{manager: mgr, actor: "spec-1"}
			if err := runner.register(context.Background(), "run-1", func() {}); err == nil {
				t.Fatalf("expected runner.register() to reject %s specialist", tc.name)
			}
		})
	}
}

func TestStage114ShellEnvCaseCollisionAndUppercaseEXEShellClassification(t *testing.T) {
	if got := platform.ShellWordName(`C:\Windows\System32\CMD.EXE`); got != "cmd" {
		t.Fatalf("ShellWordName(CMD.EXE) = %q, want cmd", got)
	}
	if got := platform.ShellWordName(`C:\Program Files\PowerShell\7\PWSH.EXE`); got != "pwsh" {
		t.Fatalf("ShellWordName(PWSH.EXE) = %q, want pwsh", got)
	}
	cmdArgs := shellArgsWithScript(ShellCommand{Shell: `C:\Windows\System32\CMD.EXE`, Cmd: "echo hi"}, "")
	if len(cmdArgs) < 4 || cmdArgs[0] != "/d" || cmdArgs[2] != "/c" {
		t.Fatalf("unexpected CMD.EXE args: %v", cmdArgs)
	}
	pwshArgs := shellArgsWithScript(ShellCommand{Shell: `C:\Windows\System32\WindowsPowerShell\v1.0\POWERSHELL.EXE`, Cmd: "Write-Output 1"}, "")
	if len(pwshArgs) < 4 || pwshArgs[0] != "-NoLogo" || pwshArgs[2] != "-Command" {
		t.Fatalf("unexpected POWERSHELL.EXE args: %v", pwshArgs)
	}

	root := t.TempDir()
	sm, err := NewShellManager(root, root)
	if err != nil {
		t.Fatal(err)
	}
	defer sm.Close()
	res := sm.start(context.Background(), ShellCommand{
		Cmd: "echo test",
		Env: map[string]string{
			"DIR": "/",
			"dir": root,
		},
	})
	if res.Error == nil || res.Error.Code != "invalid_environment" {
		t.Fatalf("expected invalid_environment for case-colliding env keys, got %+v", res)
	}
}

func TestStage114DecodeContactAvatarBoundsFormatAndBody(t *testing.T) {
	// Valid 2x2 PNG succeeds.
	img := image.NewRGBA(image.Rect(0, 0, 2, 2))
	img.Set(0, 0, color.RGBA{R: 255, G: 0, B: 0, A: 255})
	var pngBuf, jpgBuf bytes.Buffer
	if err := png.Encode(&pngBuf, img); err != nil {
		t.Fatal(err)
	}
	if err := jpeg.Encode(&jpgBuf, img, nil); err != nil {
		t.Fatal(err)
	}

	validPNG := "data:image/png;base64," + base64.StdEncoding.EncodeToString(pngBuf.Bytes())
	data, mime, err := decodeContactAvatar(validPNG)
	if err != nil || mime != "image/png" || len(data) == 0 {
		t.Fatalf("valid PNG rejected: mime=%q err=%v", mime, err)
	}

	// Oversized base64 string rejected prior to decoding.
	huge := "data:image/png;base64," + strings.Repeat("A", base64.StdEncoding.EncodedLen(contactAvatarLimit)+16)
	if _, _, err := decodeContactAvatar(huge); err == nil {
		t.Fatal("expected oversized base64 avatar to be rejected")
	}

	// JPEG bytes disguised as PNG MIME rejected.
	mismatched := "data:image/png;base64," + base64.StdEncoding.EncodeToString(jpgBuf.Bytes())
	if _, _, err := decodeContactAvatar(mismatched); err == nil {
		t.Fatal("expected JPEG bytes with image/png prefix to be rejected")
	}

	// Truncated PNG body rejected by image.Decode.
	trunc := pngBuf.Bytes()[:len(pngBuf.Bytes())/2]
	if _, _, err := decodeContactAvatar("data:image/png;base64," + base64.StdEncoding.EncodeToString(trunc)); err == nil {
		t.Fatal("expected truncated PNG body to be rejected")
	}
}

func TestStage114AttachmentLockAndRemoveEmptyRuntimeLock(t *testing.T) {
	dir := t.TempDir()
	// Directory passed as lock path must be rejected.
	if unlock, err := lockAttachmentUsage(dir, true); err == nil {
		unlock()
		t.Fatal("expected lockAttachmentUsage to reject directory path")
	}
	lockFile := filepath.Join(dir, "usage.lock")
	unlock, err := lockAttachmentUsage(lockFile, true)
	if err != nil {
		t.Fatalf("lockAttachmentUsage regular file failed: %v", err)
	}
	unlock()

	// Active locked empty runtime lock must NOT be removed by removeEmptyRuntimeLock.
	rtDir := filepath.Join(dir, "rt-abc")
	rtLock := rtDir + ".lock"
	f, err := sessionservice.OpenLocked(rtLock)
	if err != nil {
		t.Fatalf("OpenLocked failed: %v", err)
	}
	removeEmptyRuntimeLock(rtLock, rtDir)
	if _, statErr := os.Lstat(rtLock); statErr != nil {
		_ = f.Close()
		t.Fatalf("removeEmptyRuntimeLock removed an actively locked file: %v", statErr)
	}
	_ = f.Close()
	// Once released and companion dir absent, removeEmptyRuntimeLock cleans it up.
	removeEmptyRuntimeLock(rtLock, rtDir)
	if _, statErr := os.Lstat(rtLock); !os.IsNotExist(statErr) {
		t.Fatalf("expected released empty runtime lock to be removed, statErr=%v", statErr)
	}
}
