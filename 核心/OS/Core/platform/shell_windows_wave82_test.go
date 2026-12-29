//go:build windows

package platform

import (
	"bytes"
	"sync"
	"testing"
)

type syncBuffer struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (s *syncBuffer) Write(p []byte) (int, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.buf.Write(p)
}

func TestWave82WindowsShellConcurrentWaitAndCloseNoInvalidHandle(t *testing.T) {
	for i := 0; i < 6; i++ {
		var out syncBuffer
		proc, err := StartShellProcess(ProcessRequest{
			Shell:   "cmd.exe",
			Args:    []string{"/c", "echo ok"},
			Workdir: t.TempDir(),
		}, &out)
		if err != nil {
			t.Fatalf("StartShellProcess failed: %v", err)
		}
		var wg sync.WaitGroup
		wg.Add(2)
		go func() {
			defer wg.Done()
			_, _ = proc.Wait()
		}()
		go func() {
			defer wg.Done()
			proc.Close()
		}()
		wg.Wait()
	}
}
