package CORE

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/aieyra/aieyra-os/api/codec"
)

func TestCoreReliabilityWave3MatrixWorkerProtocolDialectAndEnv(t *testing.T) {
	t.Run("preserves ProtocolDialectError across JSON worker frame", func(t *testing.T) {
		orig := fmt.Errorf("stream failed: %w", &codec.ProtocolDialectError{
			Protocol: "responses",
			Code:     "missing_completed_event",
			Message:  "upstream closed stream without response.completed",
		})
		var frame modelWorkerFrame
		frame.Kind = "result"
		frame.setError(orig)

		raw, err := json.Marshal(frame)
		if err != nil {
			t.Fatal(err)
		}
		var wire modelWorkerFrame
		if err := json.Unmarshal(raw, &wire); err != nil {
			t.Fatal(err)
		}
		decoded := wire.decodedError()
		if decoded == nil {
			t.Fatal("decoded error is nil")
		}
		var dialectErr *codec.ProtocolDialectError
		if !errors.As(decoded, &dialectErr) {
			t.Fatalf("expected *codec.ProtocolDialectError across worker pipe, got %T (%v)", decoded, decoded)
		}
		if dialectErr.Protocol != "responses" || dialectErr.Code != "missing_completed_event" || !strings.Contains(dialectErr.Message, "response.completed") {
			t.Fatalf("unexpected decoded dialect fields: %+v", dialectErr)
		}
		failure := classifyAgentFailure(decoded, "https://relay.example.com/v1")
		if failure == nil || failure.Code != "protocol_dialect_error" {
			t.Fatalf("expected protocol_dialect_error classification, got %+v", failure)
		}
	})

	t.Run("preserves ProtocolDialectError combined with context.Canceled and LongThinkingError", func(t *testing.T) {
		combined := &LongThinkingError{
			Seconds: 42,
			Err: errors.Join(
				&codec.ProtocolDialectError{Protocol: "responses", Code: "bad_seq", Message: "sequence regressed"},
				context.Canceled,
			),
		}
		var frame modelWorkerFrame
		frame.Kind = "result"
		frame.setError(combined)
		raw, err := json.Marshal(frame)
		if err != nil {
			t.Fatal(err)
		}
		var wire modelWorkerFrame
		if err := json.Unmarshal(raw, &wire); err != nil {
			t.Fatal(err)
		}
		decoded := wire.decodedError()
		var dialectErr *codec.ProtocolDialectError
		var thinkingErr *LongThinkingError
		if !errors.As(decoded, &dialectErr) || dialectErr.Code != "bad_seq" {
			t.Fatalf("lost ProtocolDialectError in combined error: %v", decoded)
		}
		if !errors.As(decoded, &thinkingErr) || thinkingErr.Seconds != 42 {
			t.Fatalf("lost LongThinkingError in combined error: %v", decoded)
		}
		if !errors.Is(decoded, context.Canceled) {
			t.Fatalf("lost context.Canceled in combined error: %v", decoded)
		}
	})

	t.Run("counterexample plain text does not fabricate ProtocolDialectError", func(t *testing.T) {
		wire := modelWorkerFrame{
			Kind:  "result",
			Error: "protocol_dialect_error: responses missing_completed_event",
		}
		decoded := wire.decodedError()
		var dialectErr *codec.ProtocolDialectError
		if errors.As(decoded, &dialectErr) {
			t.Fatalf("plain text error falsely fabricated ProtocolDialectError: %+v", dialectErr)
		}
	})

	t.Run("modelWorkerEnvironment forwards CODEX_CA_CERTIFICATE and AIEYRA_PROVIDER_TRACE while stripping secrets", func(t *testing.T) {
		in := []string{
			"PATH=/usr/bin",
			"CODEX_CA_CERTIFICATE=/certs/corp.pem",
			"AIEYRA_PROVIDER_TRACE=1",
			"OPENAI_API_KEY=sk-secret-must-not-leak",
			"ANTHROPIC_API_KEY=sk-ant-secret",
			"SSL_CERT_FILE=/etc/ssl/cert.pem",
		}
		got := modelWorkerEnvironment(in)
		gotMap := map[string]string{}
		for _, pair := range got {
			k, v, _ := strings.Cut(pair, "=")
			gotMap[k] = v
		}
		if gotMap["CODEX_CA_CERTIFICATE"] != "/certs/corp.pem" {
			t.Fatalf("CODEX_CA_CERTIFICATE missing from worker env: %v", got)
		}
		if gotMap["AIEYRA_PROVIDER_TRACE"] != "1" {
			t.Fatalf("AIEYRA_PROVIDER_TRACE missing from worker env: %v", got)
		}
		if _, leaked := gotMap["OPENAI_API_KEY"]; leaked {
			t.Fatalf("OPENAI_API_KEY leaked into worker env: %v", got)
		}
		if _, leaked := gotMap["ANTHROPIC_API_KEY"]; leaked {
			t.Fatalf("ANTHROPIC_API_KEY leaked into worker env: %v", got)
		}
	})
}

func TestCoreReliabilityWave3AttachmentGCOpaqueMedia(t *testing.T) {
	origLimit := attachmentReferenceCensusLimit
	attachmentReferenceCensusLimit = 1024
	t.Cleanup(func() { attachmentReferenceCensusLimit = origLimit })

	pngPayload := append([]byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}, bytes.Repeat([]byte{0x42}, 4096)...)
	mp4Payload := append([]byte{0x00, 0x00, 0x00, 0x18, 'f', 't', 'y', 'p', 'i', 's', 'o', 'm'}, bytes.Repeat([]byte{0x33}, 4096)...)

	t.Run("verified binary media bypasses text census cap while retaining hashed media filename", func(t *testing.T) {
		config, base := gcFixture(t)
		retainedByName := gcAsset(t, base, "retained via png filename")
		retainedByJSON := gcAsset(t, base, "retained via gallery json")
		orphan := gcAsset(t, base, "orphan to remove")

		galleryAssets := filepath.Join(base, "gallery", "assets")
		if err := os.MkdirAll(galleryAssets, 0700); err != nil {
			t.Fatal(err)
		}
		// 8 KiB of valid PNG + MP4 exceeds the 1024-byte text census limit.
		if err := os.WriteFile(filepath.Join(galleryAssets, retainedByName+".png"), pngPayload, 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(base, "generated-images", "clip.mp4"), mp4Payload, 0600); err != nil {
			if err := os.MkdirAll(filepath.Join(base, "generated-images"), 0700); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(base, "generated-images", "clip.mp4"), mp4Payload, 0600); err != nil {
				t.Fatal(err)
			}
		}
		gcWrite(t, filepath.Join(base, "gallery", "library.json"), map[string]any{"items": []string{retainedByJSON}})

		got := collectAttachments(config)
		if got.Skipped != "" || got.Removed != 1 {
			t.Fatalf("expected GC to succeed past binary media and remove 1 orphan, got %+v", got)
		}
		if !gcExists(t, base, retainedByName) {
			t.Fatalf("hashed binary media filename reference was not retained")
		}
		if !gcExists(t, base, retainedByJSON) {
			t.Fatalf("gallery JSON reference was not retained")
		}
		if gcExists(t, base, orphan) {
			t.Fatalf("orphan asset was not collected")
		}
	})

	t.Run("counterexample spoofed text file with .png extension is still scanned and retains hash", func(t *testing.T) {
		config, base := gcFixture(t)
		referenced := gcAsset(t, base, "referenced inside spoofed png text")
		orphan := gcAsset(t, base, "orphan")

		dir := filepath.Join(base, "reports")
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
		// Plain text pretending to be .png fails PNG magic check -> scanned as text -> retains hash.
		if err := os.WriteFile(filepath.Join(dir, "spoofed.png"), []byte("plain text ref: "+referenced), 0600); err != nil {
			t.Fatal(err)
		}
		got := collectAttachments(config)
		if got.Skipped != "" || got.Removed != 1 {
			t.Fatalf("unexpected GC result: %+v", got)
		}
		if !gcExists(t, base, referenced) {
			t.Fatalf("hash inside spoofed .png text file was lost")
		}
		if gcExists(t, base, orphan) {
			t.Fatalf("orphan not collected")
		}
	})

	t.Run("counterexample oversized spoofed .png and oversized text still trip census limit conservatively", func(t *testing.T) {
		config, base := gcFixture(t)
		asset := gcAsset(t, base, "must be retained on census limit")
		dir := filepath.Join(base, "reports")
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, "not-really-png.png"), bytes.Repeat([]byte("A"), 2048), 0600); err != nil {
			t.Fatal(err)
		}
		got := collectAttachments(config)
		if got.Skipped != "references_or_legacy_lock" || got.Removed != 0 || !gcExists(t, base, asset) {
			t.Fatalf("oversized spoofed .png bypassed conservative census limit: %+v", got)
		}
	})

	t.Run("counterexample PNG placed in references-v2 is never skipped", func(t *testing.T) {
		config, base := gcFixture(t)
		asset := gcAsset(t, base, "must be retained")
		refDir := filepath.Join(base, "runtime", "attachments", "references-v2")
		if err := os.MkdirAll(refDir, 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(refDir, "unexpected.png"), pngPayload, 0600); err != nil {
			t.Fatal(err)
		}
		got := collectAttachments(config)
		if got.Skipped != "references_or_legacy_lock" || got.Removed != 0 || !gcExists(t, base, asset) {
			t.Fatalf("references-v2 skipped non-json png instead of counting against limit: %+v", got)
		}
	})
}

func TestCoreReliabilityWave3TranscriptOutboxPreservesSessionRouteAcrossRetry(t *testing.T) {
	m, dirA := matrixTestManager(t, nil)
	dirB := t.TempDir()
	w := modeWorkspace(t, m.config, dirA, HostOS)
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.MemoryEnabled = true
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}

	outboxRoot := t.TempDir()
	blocker := filepath.Join(outboxRoot, "transcript-outbox")
	// Obstruct the outbox directory with a regular file to force transient failure on Session A.
	if err := os.WriteFile(blocker, []byte("transient-file-blocker"), 0600); err != nil {
		t.Fatal(err)
	}
	w.privateAgentScope = true
	w.service = &SettingsService{memoryDirectory: outboxRoot}
	w.fast.mu.Lock()
	w.fast.running = true // Keep drainTranscript paused so we can inspect written outbox envelopes directly.
	w.fast.drained = make(chan struct{})
	close(w.fast.drained)
	w.fast.mu.Unlock()

	now := time.Now().UnixMilli()
	rowsA := []transcriptRow{
		{Key: "sess-A/matrix", Pos: 0, At: now, Role: RoleUser, Content: "session A private message 1"},
		{Key: "sess-A/matrix", Pos: 1, At: now + 1, Role: RoleAssistant, Content: "session A private message 2"},
	}
	w.transcribeAt("sess-A", dirA, rowsA)

	w.fast.mu.Lock()
	pendingAfterFail := len(w.fast.queue)
	routesAfterFail := len(w.fast.queueRoutes)
	writeErrAfterFail := w.fast.writeError
	w.fast.mu.Unlock()
	if pendingAfterFail != 2 || routesAfterFail != 2 || writeErrAfterFail == "" {
		t.Fatalf("expected 2 queued rows with routes and writeError during obstruction, got queue=%d routes=%d err=%q", pendingAfterFail, routesAfterFail, writeErrAfterFail)
	}

	// Clear the transient obstruction, then transcribe Session B from a different workdir.
	if err := os.Remove(blocker); err != nil {
		t.Fatal(err)
	}
	rowsB := []transcriptRow{
		{Key: "sess-B/matrix", Pos: 0, At: now + 10, Role: RoleUser, Content: "session B private message"},
	}
	w.transcribeAt("sess-B", dirB, rowsB)

	w.fast.mu.Lock()
	qLen, qCap := len(w.fast.queue), cap(w.fast.queue)
	rLen, rCap := len(w.fast.queueRoutes), cap(w.fast.queueRoutes)
	files := append([]string(nil), w.fast.outbox...)
	w.fast.mu.Unlock()

	if qLen != 0 || qCap != 0 || rLen != 0 || rCap != 0 {
		t.Fatalf("expected queue and queueRoutes to release backing arrays after drain, got q=%d/%d r=%d/%d", qLen, qCap, rLen, rCap)
	}
	if len(files) != 2 {
		t.Fatalf("expected 2 separate session envelopes (zero cross-session bleed), got %d: %v", len(files), files)
	}

	expectedProjA := w.memoryProject(dirA)
	expectedProjB := w.memoryProject(dirB)
	if expectedProjA == expectedProjB {
		t.Fatalf("test setup error: distinct temp dirs hashed to same project %q", expectedProjA)
	}

	seen := map[string]transcriptEnvelope{}
	for _, f := range files {
		data, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		var env transcriptEnvelope
		if err := json.Unmarshal(data, &env); err != nil {
			t.Fatal(err)
		}
		seen[env.Session] = env
	}
	envA, okA := seen["sess-A"]
	envB, okB := seen["sess-B"]
	if !okA || !okB {
		t.Fatalf("missing expected session envelopes: %+v", seen)
	}
	if envA.Project != expectedProjA || len(envA.Rows) != 2 || envA.Rows[0].Key != "sess-A/matrix" {
		t.Fatalf("session A envelope misrouted or corrupted: %+v (want project %q)", envA, expectedProjA)
	}
	if envB.Project != expectedProjB || len(envB.Rows) != 1 || envB.Rows[0].Key != "sess-B/matrix" {
		t.Fatalf("session B envelope misrouted or corrupted: %+v (want project %q)", envB, expectedProjB)
	}
}
