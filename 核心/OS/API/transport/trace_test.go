// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/transport/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestProviderTraceKeepsBodiesButNotHeaders
// Impact: python -B scripts/code-atlas.py show API/transport/trace_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package transport

import (
	"bufio"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestProviderTraceKeepsBodiesButNotHeaders(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("AIEYRA_PROVIDER_TRACE", dir)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.WriteString(w, `data: {"ok":true}

`)
	}))
	defer server.Close()
	client := &http.Client{Transport: Trace(http.DefaultTransport)}
	req, _ := http.NewRequest(http.MethodPost, server.URL, strings.NewReader(`{"model":"m"}`))
	req.Header.Set("Authorization", "Bearer secret-key-123456")
	resp, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	if body, _ := io.ReadAll(resp.Body); !strings.Contains(string(body), "ok") {
		t.Fatalf("body = %q", body)
	}
	resp.Body.Close()
	files, _ := filepath.Glob(filepath.Join(dir, "*"))
	var all string
	for _, f := range files {
		data, _ := os.ReadFile(f)
		all += filepath.Base(f) + "=" + string(data) + ";"
	}
	if len(files) != 2 || !strings.Contains(all, `{"model":"m"}`) || !strings.Contains(all, `"ok":true`) || strings.Contains(all, "secret-key") {
		t.Fatalf("trace files: %s", all)
	}
}

func TestTraceBodyFinishEventStreamNoRace(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("AIEYRA_PROVIDER_TRACE", dir)
	stopServer := make(chan struct{})
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		flusher, _ := w.(http.Flusher)
		_, _ = io.WriteString(w, "data: [DONE]\n\n")
		if flusher != nil {
			flusher.Flush()
		}
		ticker := time.NewTicker(10 * time.Millisecond)
		defer ticker.Stop()
		deadline := time.After(450 * time.Millisecond)
		for {
			select {
			case <-r.Context().Done():
				return
			case <-stopServer:
				return
			case <-deadline:
				return
			case <-ticker.C:
				if _, err := io.WriteString(w, ": keepalive trailer\n"); err != nil {
					return
				}
				if flusher != nil {
					flusher.Flush()
				}
			}
		}
	}))
	defer func() {
		close(stopServer)
		server.Close()
	}()

	tr := Trace(&http.Transport{})
	client := &http.Client{Transport: tr}
	req, _ := http.NewRequest(http.MethodPost, server.URL, strings.NewReader(`{"stream":true}`))
	resp, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	br := bufio.NewReader(resp.Body)
	line, err := br.ReadString('\n')
	if err != nil || !strings.Contains(line, "[DONE]") {
		t.Fatalf("expected [DONE], got %q err=%v", line, err)
	}
	// FinishEventStream races a 200ms Close timer against io.CopyN Read on traceBody.
	FinishEventStream(resp)
	// Repeated Close calls (such as defer resp.Body.Close()) must be idempotent and race-free.
	var wg sync.WaitGroup
	for i := 0; i < 4; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_ = resp.Body.Close()
		}()
	}
	wg.Wait()

	files, _ := filepath.Glob(filepath.Join(dir, "*.response-200.txt"))
	if len(files) != 1 {
		t.Fatalf("expected 1 response trace file, got %v", files)
	}
	raw, err := os.ReadFile(files[0])
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(raw), "data: [DONE]") {
		t.Fatalf("trace file missing [DONE] payload: %q", string(raw))
	}
}

type orderCheckReadCloser struct {
	onClose func()
}

func (o *orderCheckReadCloser) Read(p []byte) (int, error) { return 0, io.EOF }
func (o *orderCheckReadCloser) Close() error {
	if o.onClose != nil {
		o.onClose()
	}
	return nil
}

func TestTraceBodyClosesUnderlyingBeforeTraceFileAndIsIdempotent(t *testing.T) {
	f, err := os.CreateTemp(t.TempDir(), "trace-*.txt")
	if err != nil {
		t.Fatal(err)
	}
	fileClosedBeforeBodyClose := false
	tb := &traceBody{
		ReadCloser: &orderCheckReadCloser{
			onClose: func() {
				// Before closing the underlying HTTP stream, the trace file must still be open
				// so any in-flight Read unblocked by ReadCloser.Close() does not race a closed fd.
				if _, werr := f.Write([]byte("ok")); werr != nil {
					fileClosedBeforeBodyClose = true
				}
			},
		},
		file: f,
		left: traceFileLimit,
	}
	if err := tb.Close(); err != nil {
		t.Fatalf("first Close failed: %v", err)
	}
	if fileClosedBeforeBodyClose {
		t.Fatal("traceBody.Close closed trace file BEFORE closing underlying ReadCloser")
	}
	// After Close(), the trace file must be closed and repeated Close() must remain safe.
	if _, werr := f.Write([]byte("after")); werr == nil {
		t.Fatal("trace file remained open after traceBody.Close")
	}
	if err := tb.Close(); err != nil {
		t.Fatalf("second Close failed: %v", err)
	}
}
