package CORE

import (
	"context"
	"os"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"
)

type blockingWriteProcess struct {
	entered chan struct{}
	release chan struct{}
	wrote   atomic.Bool
	stopped chan struct{}
}

func (p *blockingWriteProcess) Write(b []byte) (int, error) {
	select {
	case p.entered <- struct{}{}:
	default:
	}
	<-p.release
	p.wrote.Store(true)
	return len(b), nil
}
func (p *blockingWriteProcess) Wait() (int, error) { <-p.stopped; return 0, nil }
func (p *blockingWriteProcess) Stop() error {
	select {
	case <-p.stopped:
	default:
		close(p.stopped)
	}
	return nil
}
func (p *blockingWriteProcess) Close() {}

func TestShellManagerCloseWaitsForInFlightUserInput(t *testing.T) {
	dir := t.TempDir()
	sm := &ShellManager{root: dir, dir: dir, jobs: map[int]*shellJob{}}
	proc := &blockingWriteProcess{
		entered: make(chan struct{}, 1),
		release: make(chan struct{}),
		stopped: make(chan struct{}),
	}
	done := make(chan struct{})
	close(done)
	j := &shellJob{
		result:  ShellResult{OK: true, SessionID: 1, State: "running", TTY: false},
		process: proc,
		done:    done,
		changed: make(chan struct{}, 1),
		manager: sm,
	}
	sm.jobs[1] = j

	res := j.userInput(context.Background(), workspaceTerminalRequest{
		RequestID: "req-close-wait-1",
		Chars:     "hello\n",
	})
	if res.InputState != "pending" {
		t.Fatalf("expected pending input state, got %+v", res)
	}
	<-proc.entered
	go func() {
		time.Sleep(60 * time.Millisecond)
		close(proc.release)
	}()

	sm.Close()
	if !proc.wrote.Load() {
		t.Fatalf("ShellManager.Close returned before in-flight userInput goroutine finished")
	}
	j.mu.Lock()
	finalState := j.result.InputState
	j.mu.Unlock()
	if finalState != "written" {
		t.Fatalf("expected userInput goroutine to finish persisting state=written before Close returned, got %q", finalState)
	}
}

func TestNewExecutionRuntimeClosesOpenedLogsOnSubsequentError(t *testing.T) {
	dir := t.TempDir()
	cellsDir := filepath.Join(dir, "cells")
	if err := os.MkdirAll(cellsDir, 0700); err != nil {
		t.Fatal(err)
	}
	goodPath := filepath.Join(cellsDir, "a-good.jsonl")
	if err := os.WriteFile(goodPath, []byte(`{"type":"start","key":"k1","description":"ok"}`+"\n"+`{"type":"finish","state":"completed"}`+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	// A directory matching *.jsonl triggers a scanner read error after a-good.jsonl's append handle was opened.
	badDir := filepath.Join(cellsDir, "z-bad.jsonl")
	if err := os.MkdirAll(badDir, 0700); err != nil {
		t.Fatal(err)
	}
	sm := &ShellManager{root: dir, dir: dir, jobs: map[int]*shellJob{}}
	if _, err := newExecutionRuntime(sm); err == nil {
		t.Fatalf("expected newExecutionRuntime to fail on directory z-bad.jsonl")
	}
	// On Windows, a leaked open c.log handle on a-good.jsonl prevents removing the file.
	if err := os.Remove(goodPath); err != nil {
		t.Fatalf("newExecutionRuntime leaked open log FD on earlier cell %s: %v", goodPath, err)
	}
}

func TestTranscriptOutboxReleasesConsumedQueueBacking(t *testing.T) {
	m, dir := matrixTestManager(t, nil)
	w := modeWorkspace(t, m.config, dir, HostOS)
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.MemoryEnabled = true
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}
	outboxRoot := t.TempDir()
	w.privateAgentScope = true
	w.service = &SettingsService{memoryDirectory: outboxRoot}
	// Pre-seed a larger capacity slice so slicing without nil reset would keep cap > 0.
	w.fast.mu.Lock()
	w.fast.queue = make([]transcriptRow, 0, 8)
	w.fast.running = true // Keep drainTranscript from running against stub service; test queue flush only.
	w.fast.drained = make(chan struct{})
	close(w.fast.drained)
	w.fast.mu.Unlock()
	rows := []transcriptRow{
		{Key: "sess-1", Pos: 0, At: time.Now().UnixMilli(), Role: RoleUser, Content: "payload to release 1"},
		{Key: "sess-1", Pos: 1, At: time.Now().UnixMilli() + 1, Role: RoleAssistant, Content: "payload to release 2"},
	}
	w.transcribeAt("sess-1", dir, rows)
	w.fast.mu.Lock()
	qLen, qCap, outboxCount := len(w.fast.queue), cap(w.fast.queue), len(w.fast.outbox)
	w.fast.mu.Unlock()
	if outboxCount != 1 {
		t.Fatalf("expected 1 durable outbox file to be written, got %d", outboxCount)
	}
	if qLen != 0 || qCap != 0 {
		t.Fatalf("transcript outbox retained consumed queue backing array: len=%d cap=%d", qLen, qCap)
	}
}
