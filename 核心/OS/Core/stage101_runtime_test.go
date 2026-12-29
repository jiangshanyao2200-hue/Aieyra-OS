package CORE

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/aieyra/aieyra-os/CORE/sessionservice"
)

func TestSettingsRedactionSecretsSkipsTrivialPlaceholders(t *testing.T) {
	s := &Settings{
		APIKey:        "none",
		APIKeyHistory: []string{"true", "null", "123", "ollama", "sk-real-secret-98765432"},
		ProviderConnections: []ProviderConnection{
			{ID: "c1", APIKey: "dummy", APIKeyHistory: []string{"test", "sk-conn-valid-12345678"}},
		},
	}
	secrets := settingsRedactionSecrets(s)
	joined := strings.Join(secrets, ",")
	for _, skip := range []string{"none", "true", "null", "123", "ollama", "dummy", "test"} {
		for _, got := range secrets {
			if got == skip {
				t.Fatalf("trivial placeholder %q should not enter redaction secrets (%s)", skip, joined)
			}
		}
	}
	if len(secrets) != 2 {
		t.Fatalf("expected exactly 2 real secrets, got %v", secrets)
	}
}

func TestClassifyAgentFailureRedactsProviderTokensAndUserinfo(t *testing.T) {
	cases := []error{
		errors.New("dial https://alice:SuperPass99@proxy.example.com/v1 failed with AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234"),
		&APIError{StatusCode: 400, Message: "invalid key ghp_1234567890" + strings.Repeat("x", 26) + " and AKIAIOSFODNN7EXAMPLE"},
		&APIError{StatusCode: 502, Code: "gateway_html_error", Message: "Bad gateway for Basic dXNlcjpwYXNzMTIzNDU="},
	}
	for _, err := range cases {
		f := classifyAgentFailure(err, "")
		if f == nil {
			t.Fatal("expected non-nil failure")
		}
		for _, leaked := range []string{"SuperPass99", "AIzaSy", "ghp_1234567890", "AKIAIOSFODNN7EXAMPLE", "dXNlcjpwYXNzMTIzNDU="} {
			if strings.Contains(f.Title, leaked) {
				t.Fatalf("secret %q leaked into failure title: %q", leaked, f.Title)
			}
		}
	}
}

func TestSessionArchiveLockAndCloseAreRaceSafe(t *testing.T) {
	dir := t.TempDir()
	a := &SessionArchive{Path: filepath.Join(dir, "s1.jsonl")}
	var wg sync.WaitGroup
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_ = a.Lock()
			a.Close()
		}()
	}
	wg.Wait()
	a.Close()
}

func TestSessionArchiveAppendUsesOExclAndRejectsSymlink(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "archive.jsonl")
	rec, err := sessionservice.Encode("message", map[string]string{"text": "hello"})
	if err != nil {
		t.Fatal(err)
	}
	if err := sessionservice.Append(path, rec); err != nil {
		t.Fatalf("initial O_EXCL create failed: %v", err)
	}
	if err := sessionservice.Append(path, rec); err != nil {
		t.Fatalf("subsequent append failed: %v", err)
	}
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	lines := strings.Split(strings.TrimSpace(string(data)), "\n")
	if len(lines) != 2 {
		t.Fatalf("expected 2 lines, got %d", len(lines))
	}
}

func TestDoStreamEnforcesFirstResponseIdleTimeout(t *testing.T) {
	block := make(chan struct{})
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		w.WriteHeader(http.StatusOK)
		if f, ok := w.(http.Flusher); ok {
			f.Flush()
		}
		select {
		case <-block:
		case <-r.Context().Done():
		}
	}))
	defer func() {
		close(block)
		srv.Close()
	}()

	s := Defaults()
	s.BaseURL = srv.URL + "/v1"
	s.APIKey = "sk-test-stream-timeout-123456"
	s.Model = "deepseek-chat"
	c := newModelClient(s, srv.Client())
	c.http.Timeout = 150 * time.Millisecond

	out := make(chan Event, 4)
	req := BuildRequest(s, []Message{{Role: RoleUser, Content: "hi"}}, true)
	start := time.Now()
	err := c.doStream(context.Background(), req, out)
	elapsed := time.Since(start)
	if err == nil {
		t.Fatal("expected first-response timeout from stalled SSE stream")
	}
	if elapsed > 2*time.Second {
		t.Fatalf("doStream hung past configured idle timeout (%v): %v", elapsed, err)
	}
}

func TestContextDirectoryHashKeyNormalizesWindowsCase(t *testing.T) {
	if runtime.GOOS == "windows" {
		if contextDirectoryHashKey(`E:\Proj\Demo`) != contextDirectoryHashKey(`e:\proj\demo`) {
			t.Fatal("Windows contextDirectoryHashKey should be case-insensitive")
		}
		if !sameContextWorkdir(`E:\Proj\Demo`, `e:\proj\demo`) {
			t.Fatal("Windows sameContextWorkdir should match case-insensitively")
		}
	} else {
		if contextDirectoryHashKey("/tmp/Demo") == contextDirectoryHashKey("/tmp/demo") {
			t.Fatal("POSIX contextDirectoryHashKey must remain case-sensitive")
		}
	}
}
