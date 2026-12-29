package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

func shellLifecycleFixture(t *testing.T) (*AgentManager, *agentJob, AgentRecord) {
	t.Helper()
	dir := t.TempDir()
	ctx, cancel := context.WithCancel(context.Background())
	r := AgentRecord{ID: strings.Repeat("a", 32), State: "running", Generation: 2, Spec: AgentSpec{Kind: "conversation", Workdir: dir}}
	job := &agentJob{record: r}
	m := &AgentManager{ctx: ctx, cancel: cancel, dir: dir, config: filepath.Join(dir, "config.json"), jobs: map[string]*agentJob{r.ID: job}}
	t.Cleanup(m.Close)
	return m, job, r
}

func TestShellLifecycleRejectsDetachedOrStaleRun(t *testing.T) {
	for _, mode := range []string{"replaced", "generation", "deleting", "stopping", "cancelled", "closed"} {
		t.Run(mode, func(t *testing.T) {
			m, job, record := shellLifecycleFixture(t)
			shell := &ShellManager{generation: 1}
			job.shell = shell
			switch mode {
			case "replaced":
				m.jobs[record.ID] = &agentJob{record: record}
			case "generation":
				job.record.Generation++
				shell.generation = job.record.Generation
			case "deleting":
				job.record.DeletionPending = true
			case "stopping":
				job.record.State = "cancelling"
			case "cancelled":
				job.record.State = "cancelled"
			case "closed":
				m.Close()
			}
			before := shell.generation
			if got, err := m.shellForRun(job, record); err == nil || got != nil || shell.generation != before {
				t.Fatalf("stale shell admitted: usable=%t generation=%d err=%v", got != nil, shell.generation, err)
			}
		})
	}
}

func TestShellLifecycleImageReadNeverInitializesRuntime(t *testing.T) {
	m, job, record := shellLifecycleFixture(t)
	dir := filepath.Join(m.dir, record.ID+".shell")
	if _, err := m.conversationToolImage(record, strings.Repeat("b", 64)); err == nil {
		t.Fatal("missing snapshot unexpectedly read")
	}
	if _, err := os.Stat(dir); !os.IsNotExist(err) || job.shell != nil {
		t.Error("missing snapshot created a shell directory or started a runtime")
	}
	if err := os.MkdirAll(filepath.Join(dir, "images"), 0700); err != nil {
		t.Fatal(err)
	}
	data := []byte("private-fixture-image")
	id := fmt.Sprintf("%x", sha256.Sum256(data))
	file := filepath.Join(dir, "images", id+".png")
	if err := os.WriteFile(file, data, 0600); err != nil {
		t.Fatal(err)
	}
	// A valid archived snapshot does not depend on replaying terminal journals.
	if err := os.WriteFile(filepath.Join(dir, "broken.json"), []byte("{"), 0600); err != nil {
		t.Fatal(err)
	}
	got, err := m.conversationToolImage(record, id)
	if err != nil || got.(map[string]any)["data"] != base64.StdEncoding.EncodeToString(data) || job.shell != nil {
		t.Errorf("archived image did not stay read-only: shell=%t err=%v", job.shell != nil, err)
	}
	job.record.Generation++
	if _, err := m.conversationToolImage(record, id); err == nil {
		t.Error("stale generation returned image")
	}
	record = job.record
	job.record.DeletionPending = true
	if _, err := m.conversationToolImage(record, id); err == nil {
		t.Error("deleting session returned image")
	}
	job.record.DeletionPending = false
	job.record.State = "completed"
	if _, err := m.conversationToolImage(job.record, id); err != nil {
		t.Error("completed session lost archived image", err)
	}
	if err := os.WriteFile(file, []byte("replaced"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := m.conversationToolImage(job.record, id); err == nil || !strings.Contains(err.Error(), "hash mismatch") {
		t.Errorf("image validation lost: %v", err)
	}
}

func TestShellLifecycleCurrentGenerationKeepsSingleOwner(t *testing.T) {
	m, job, record := shellLifecycleFixture(t)
	const n = 8
	var wg sync.WaitGroup
	start := make(chan struct{})
	results := make(chan *ShellManager, n)
	for range n {
		wg.Go(func() {
			<-start
			shell, err := m.shellForRun(job, record)
			if err != nil {
				t.Errorf("current shell unavailable: %v", err)
				return
			}
			results <- shell
		})
	}
	close(start)
	wg.Wait()
	close(results)
	if job.shell == nil {
		t.Fatal("no shell registered")
	}
	for shell := range results {
		if shell != job.shell {
			shell.Close()
			t.Error("same run returned a displaced shell")
		}
	}
	record.Generation++
	job.record = record
	next, err := m.shellForRun(job, record)
	if err != nil || next != job.shell || next.generation != record.Generation {
		t.Fatal("new turn did not keep shell ownership", err)
	}
}

func TestShellLifecycleDeletionCannotRecreateStorage(t *testing.T) {
	m, job, record := shellLifecycleFixture(t)
	job.record.DeletionPending = true
	if shell, err := m.shellForRun(job, record); err == nil || shell != nil || job.shell != nil {
		t.Errorf("deleted session attached a new shell: %v", err)
	}
	if _, err := os.Stat(filepath.Join(m.dir, record.ID+".shell")); !os.IsNotExist(err) {
		t.Error("deleted runtime directory was recreated")
	}
}
