package transport

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

func TestResponsesWSClientHandshakeAndIncrementalFrame(t *testing.T) {
	// Spin up a minimal RFC 6455 WebSocket server using httptest + Hijacker.
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("OpenAI-Beta") != ResponsesWSBetaHeader {
			http.Error(w, "missing beta header", http.StatusBadRequest)
			return
		}
		secKey := r.Header.Get("Sec-WebSocket-Key")
		hj, ok := w.(http.Hijacker)
		if !ok {
			t.Error("hijack unsupported")
			return
		}
		conn, rw, err := hj.Hijack()
		if err != nil {
			t.Error(err)
			return
		}
		defer conn.Close()
		accept := computeWSAccept(secKey)
		_, _ = rw.WriteString("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\nx-codex-turn-state: ts-ws-1\r\n\r\n")
		_ = rw.Flush()

		// Read one masked client frame
		sc := &WSConn{conn: conn, br: bufio.NewReader(rw)}
		data, err := sc.ReadText()
		if err != nil {
			t.Errorf("server read failed: %v", err)
			return
		}
		var req map[string]any
		if err := json.Unmarshal(data, &req); err != nil || req["type"] != "response.create" || req["previous_response_id"] != "resp_prev_1" {
			t.Errorf("unexpected client frame: %s", string(data))
			return
		}
		// Send unmasked server text frame back
		reply := []byte(`{"type":"response.completed","response":{"id":"resp_ws_2","status":"completed"}}`)
		hdr := []byte{0x81, byte(len(reply))}
		_, _ = conn.Write(append(hdr, reply...))
	}))
	defer srv.Close()

	h := http.Header{}
	h.Set("Authorization", "Bearer test")
	ws, respHdr, err := DialResponsesWS(context.Background(), srv.URL+"/v1/responses", h)
	if err != nil {
		t.Fatalf("DialResponsesWS failed: %v", err)
	}
	defer ws.Close()
	if respHdr.Get("x-codex-turn-state") != "ts-ws-1" {
		t.Fatalf("expected x-codex-turn-state header from WS upgrade")
	}

	tracker := NewResponsesWSTracker()
	fullInput := []json.RawMessage{
		json.RawMessage(`{"type":"message","role":"user","content":"first"}`),
		json.RawMessage(`{"type":"function_call_output","call_id":"c1","output":"ok"}`),
	}
	tracker.RecordInput("resp_prev_1", fullInput[:1])
	prevID, delta := tracker.IncrementalDelta(fullInput)
	if prevID != "resp_prev_1" || len(delta) != 1 {
		t.Fatalf("unexpected incremental delta: prev=%q len=%d", prevID, len(delta))
	}
	frame, err := BuildResponsesWSCreateFrame([]byte(`{"model":"gpt-6.2-sol","stream":true,"input":[]}`), prevID, delta)
	if err != nil {
		t.Fatal(err)
	}
	if err := ws.WriteText(frame); err != nil {
		t.Fatal(err)
	}
	got, err := ws.ReadText()
	if err != nil && !errors.Is(err, io.EOF) {
		t.Fatal(err)
	}
	if !strings.Contains(string(got), "resp_ws_2") {
		t.Fatalf("unexpected server reply: %s", string(got))
	}
}

func TestResponsesWSFallbackOnNonUpgradeHTTP(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Error(w, "not websocket", http.StatusNotFound)
	}))
	defer srv.Close()
	_, _, err := DialResponsesWS(context.Background(), srv.URL+"/v1/responses", http.Header{})
	if !errors.Is(err, ErrWSFallback) {
		t.Fatalf("expected ErrWSFallback on 404, got %v", err)
	}
	_ = net.IPv4zero
}

func TestResponsesWSHardeningPrefixIPv6ContinuationAndCancel(t *testing.T) {
	// 1. Prefix digest check: mutated/compacted prefix MUST NOT reuse previous_response_id.
	tracker := NewResponsesWSTracker()
	origPrefix := []json.RawMessage{
		json.RawMessage(`{"type":"message","role":"user","content":"first"}`),
		json.RawMessage(`{"type":"message","role":"assistant","content":"reply"}`),
	}
	tracker.RecordInput("resp_prev_2", origPrefix)
	// Counterexample: untouched prefix + new item uses incremental delta.
	extended := append(append([]json.RawMessage{}, origPrefix...), json.RawMessage(`{"type":"function_call_output","call_id":"c1","output":"ok"}`))
	if prevID, delta := tracker.IncrementalDelta(extended); prevID != "resp_prev_2" || len(delta) != 1 {
		t.Fatalf("valid prefix extension failed: prev=%q len=%d", prevID, len(delta))
	}
	// Mutated prefix with len > sentInputCount must fall back to full input.
	rewritten := []json.RawMessage{
		json.RawMessage(`{"type":"message","role":"user","content":"compacted-summary"}`),
		json.RawMessage(`{"type":"message","role":"assistant","content":"reply"}`),
		json.RawMessage(`{"type":"function_call_output","call_id":"c1","output":"ok"}`),
	}
	if prevID, delta := tracker.IncrementalDelta(rewritten); prevID != "" || len(delta) != len(rewritten) {
		t.Fatalf("mutated prefix reused stale previous_response_id: prev=%q len=%d", prevID, len(delta))
	}

	// 2. Bare IPv6 literals resolve proper [host]:port dial addresses.
	for _, tc := range []struct {
		raw  string
		want string
	}{
		{"ws://[::1]/v1/responses", "[::1]:80"},
		{"wss://[::1]/v1/responses", "[::1]:443"},
		{"ws://[::1]:8080/v1/responses", "[::1]:8080"},
		{"wss://api.example.com/v1/responses", "api.example.com:443"},
	} {
		u, err := url.Parse(tc.raw)
		if err != nil {
			t.Fatal(err)
		}
		got, err := wsDialAddress(u)
		if err != nil || got != tc.want {
			t.Fatalf("wsDialAddress(%q) = (%q, %v), want %q", tc.raw, got, err, tc.want)
		}
	}
	ctxShort, cancelShort := context.WithTimeout(context.Background(), 200*time.Millisecond)
	defer cancelShort()
	if _, _, err := DialResponsesWS(ctxShort, "http://[::1]/v1/responses", http.Header{}); err != nil && strings.Contains(err.Error(), "missing port in address") {
		t.Fatalf("IPv6 literal failed with missing port: %v", err)
	}

	// 3. Cumulative continuation limit rejects fragmented overflow before unbounded allocation,
	// while valid fragmented text messages within the cap succeed.
	writeRawFrame := func(w io.Writer, fin bool, opcode byte, payload []byte) error {
		b0 := opcode & 0x0F
		if fin {
			b0 |= 0x80
		}
		var hdr []byte
		n := uint64(len(payload))
		switch {
		case n < 126:
			hdr = []byte{b0, byte(n)}
		case n <= 0xFFFF:
			hdr = []byte{b0, 126, byte(n >> 8), byte(n)}
		default:
			hdr = []byte{b0, 127, byte(n >> 56), byte(n >> 48), byte(n >> 40), byte(n >> 32), byte(n >> 24), byte(n >> 16), byte(n >> 8), byte(n)}
		}
		if _, err := w.Write(hdr); err != nil {
			return err
		}
		if len(payload) > 0 {
			_, err := w.Write(payload)
			return err
		}
		return nil
	}

	// Valid multi-frame text within cap.
	{
		c1, c2 := net.Pipe()
		go func() {
			defer c2.Close()
			_ = writeRawFrame(c2, false, 0x1, []byte("hello "))
			_ = writeRawFrame(c2, true, 0x0, []byte("world"))
		}()
		ws := &WSConn{conn: c1, br: bufio.NewReader(c1), maxMessageBytes: 64}
		msg, err := ws.ReadTextContext(context.Background())
		_ = c1.Close()
		if err != nil || string(msg) != "hello world" {
			t.Fatalf("valid fragmented text failed: msg=%q err=%v", string(msg), err)
		}
	}

	// Fragmented overflow across 3 continuation frames exceeding maxMessageBytes.
	{
		c1, c2 := net.Pipe()
		go func() {
			defer c2.Close()
			chunk := make([]byte, 30)
			_ = writeRawFrame(c2, false, 0x1, chunk)
			_ = writeRawFrame(c2, false, 0x0, chunk)
			_ = writeRawFrame(c2, true, 0x0, chunk) // 90 > 64
		}()
		ws := &WSConn{conn: c1, br: bufio.NewReader(c1), maxMessageBytes: 64}
		msg, err := ws.ReadTextContext(context.Background())
		_ = c1.Close()
		if err == nil || !strings.Contains(err.Error(), "too large") {
			t.Fatalf("expected cumulative overflow error, got msg=%d err=%v", len(msg), err)
		}
	}

	// Unexpected continuation frame without initial text frame.
	{
		c1, c2 := net.Pipe()
		go func() {
			defer c2.Close()
			_ = writeRawFrame(c2, true, 0x0, []byte("orphan"))
		}()
		ws := &WSConn{conn: c1, br: bufio.NewReader(c1), maxMessageBytes: 64}
		_, err := ws.ReadTextContext(context.Background())
		_ = c1.Close()
		if err == nil || !strings.Contains(err.Error(), "unexpected continuation") {
			t.Fatalf("expected unexpected continuation error, got %v", err)
		}
	}

	// 4. ReadTextContext returns promptly when ctx is canceled on a stalled peer.
	{
		c1, c2 := net.Pipe()
		defer c1.Close()
		defer c2.Close()
		ws := &WSConn{conn: c1, br: bufio.NewReader(c1)}
		ctx, cancel := context.WithTimeout(context.Background(), 60*time.Millisecond)
		defer cancel()
		started := time.Now()
		_, err := ws.ReadTextContext(ctx)
		if !errors.Is(err, context.DeadlineExceeded) {
			t.Fatalf("expected DeadlineExceeded on stalled peer, got %v", err)
		}
		if time.Since(started) > time.Second {
			t.Fatalf("ReadTextContext took too long to unblock: %v", time.Since(started))
		}
	}
}

func TestResponsesWSDialCancelDoesNotBlockOrMisclassifyFallback(t *testing.T) {
	// Loopback server accepts TCP and holds the HTTP 101 upgrade open until test teardown.
	hold := make(chan struct{})
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		<-hold
	}))
	defer func() {
		close(hold)
		srv.Close()
	}()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(30 * time.Millisecond)
		cancel()
	}()
	started := time.Now()
	_, _, err := DialResponsesWS(ctx, srv.URL+"/v1/responses", http.Header{})
	elapsed := time.Since(started)
	if err == nil {
		t.Fatal("expected cancellation error during held handshake")
	}
	if elapsed >= 300*time.Millisecond {
		t.Fatalf("canceled DialResponsesWS blocked for %v (want <300ms)", elapsed)
	}
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("expected context.Canceled, got %v", err)
	}
	if errors.Is(err, ErrWSFallback) {
		t.Fatalf("canceled DialResponsesWS must NOT return ErrWSFallback (would switch protocol): %v", err)
	}
}

func TestResponsesWSStreamContinuityChineseUTF8CancelAndOverflowNoResubmit(t *testing.T) {
	writeRawFrame := func(w io.Writer, fin bool, opcode byte, payload []byte) error {
		b0 := opcode & 0x0F
		if fin {
			b0 |= 0x80
		}
		var hdr []byte
		n := uint64(len(payload))
		switch {
		case n < 126:
			hdr = []byte{b0, byte(n)}
		case n <= 0xFFFF:
			hdr = []byte{b0, 126, byte(n >> 8), byte(n)}
		default:
			hdr = []byte{b0, 127, byte(n >> 56), byte(n >> 48), byte(n >> 40), byte(n >> 32), byte(n >> 24), byte(n >> 16), byte(n >> 8), byte(n)}
		}
		if _, err := w.Write(hdr); err != nil {
			return err
		}
		if len(payload) > 0 {
			_, err := w.Write(payload)
			return err
		}
		return nil
	}

	// 1. Long stream + multi-byte Chinese UTF-8 split mid-rune across continuation frames stays intact.
	{
		want := strings.Repeat("艾拉系统流式对话回执校验-中文分段不截断·", 1500) // >70 KiB UTF-8
		raw := []byte(want)
		c1, c2 := net.Pipe()
		go func() {
			defer c2.Close()
			// Deliberately cut at prime byte stride (997 bytes) so 3-byte Chinese UTF-8 runes split mid-character across frames!
			const stride = 997
			for off, idx := 0, 0; off < len(raw); off, idx = off+stride, idx+1 {
				end := off + stride
				if end > len(raw) {
					end = len(raw)
				}
				op := byte(0x0)
				if idx == 0 {
					op = 0x1
				}
				if err := writeRawFrame(c2, end == len(raw), op, raw[off:end]); err != nil {
					return
				}
			}
		}()
		ws := &WSConn{conn: c1, br: bufio.NewReader(c1)}
		got, err := ws.ReadTextContext(context.Background())
		_ = c1.Close()
		if err != nil {
			t.Fatalf("long Chinese fragmented stream failed: %v", err)
		}
		if string(got) != want {
			t.Fatalf("Chinese fragmented stream truncated or corrupted: got %d bytes, want %d bytes", len(got), len(want))
		}
	}

	// 2. Explicit mid-stream cancel() unblocks ReadTextContext immediately with context.Canceled (no lingering wait).
	{
		c1, c2 := net.Pipe()
		defer c1.Close()
		defer c2.Close()
		go func() {
			// Send first non-final fragment then stall forever.
			_ = writeRawFrame(c2, false, 0x1, []byte("部分中文"))
		}()
		ws := &WSConn{conn: c1, br: bufio.NewReader(c1)}
		ctx, cancel := context.WithCancel(context.Background())
		go func() {
			time.Sleep(30 * time.Millisecond)
			cancel()
		}()
		started := time.Now()
		_, err := ws.ReadTextContext(ctx)
		elapsed := time.Since(started)
		if !errors.Is(err, context.Canceled) {
			t.Fatalf("expected context.Canceled on mid-stream cancel, got %v", err)
		}
		if elapsed >= 300*time.Millisecond {
			t.Fatalf("mid-stream cancel waited %v (want <300ms)", elapsed)
		}
	}

	// 3. Oversized cumulative stream terminates explicitly before accepting receipt; tracker stays untouched (no duplicate submission).
	{
		tracker := NewResponsesWSTracker()
		initial := []json.RawMessage{json.RawMessage(`{"type":"message","role":"user","content":"初始请求"}`)}
		tracker.RecordInput("resp_keep_1", initial)

		c1, c2 := net.Pipe()
		go func() {
			defer c2.Close()
			_ = writeRawFrame(c2, false, 0x1, make([]byte, 40))
			_ = writeRawFrame(c2, true, 0x0, make([]byte, 40)) // 80 > 64
		}()
		ws := &WSConn{conn: c1, br: bufio.NewReader(c1), maxMessageBytes: 64}
		got, err := ws.ReadTextContext(context.Background())
		_ = c1.Close()
		if err == nil || got != nil || !strings.Contains(err.Error(), "too large") {
			t.Fatalf("expected explicit overflow error with nil payload, got len=%d err=%v", len(got), err)
		}
		// Tracker retains previous confirmed response without fabricating a new receipt.
		rewritten := []json.RawMessage{
			json.RawMessage(`{"type":"message","role":"user","content":"改写后的首条请求"}`),
			json.RawMessage(`{"type":"message","role":"user","content":"追加问题"}`),
		}
		if prevID, delta := tracker.IncrementalDelta(rewritten); prevID != "" || len(delta) != 2 {
			t.Fatalf("rewritten prefix after overflow must send full input, got prev=%q len=%d", prevID, len(delta))
		}
	}
}

func TestResponsesWSPingPongBlockedWriteCancelAndLegacyRecordFallback(t *testing.T) {
	// 1. Ping -> Pong write blocked by a peer that stopped reading MUST unblock promptly on ctx cancel with context.Canceled.
	{
		c1, c2 := net.Pipe()
		defer c1.Close()
		defer c2.Close()
		go func() {
			// Write a Ping frame (opcode 0x9, fin=1, payload="ping") then NEVER read from c2 so c1's Pong Write blocks!
			_, _ = c2.Write([]byte{0x89, 0x04, 'p', 'i', 'n', 'g'})
		}()
		ws := &WSConn{conn: c1, br: bufio.NewReader(c1)}
		ctx, cancel := context.WithCancel(context.Background())
		go func() {
			time.Sleep(30 * time.Millisecond)
			cancel()
		}()
		started := time.Now()
		_, err := ws.ReadTextContext(ctx)
		elapsed := time.Since(started)
		if !errors.Is(err, context.Canceled) {
			t.Fatalf("expected context.Canceled when Pong write blocks, got %v", err)
		}
		if elapsed >= 300*time.Millisecond {
			t.Fatalf("Ping/Pong cancel blocked for %v (want <300ms)", elapsed)
		}
	}

	// 2. Legacy Record(responseID, count) without prefix digest MUST fall back to full input instead of sending unverified delta.
	{
		tracker := NewResponsesWSTracker()
		tracker.Record("resp_unverified", 1)
		mutated := []json.RawMessage{
			json.RawMessage(`{"type":"message","role":"user","content":"rewritten"}`),
			json.RawMessage(`{"type":"function_call_output","call_id":"c1","output":"ok"}`),
		}
		if prevID, delta := tracker.IncrementalDelta(mutated); prevID != "" || len(delta) != len(mutated) {
			t.Fatalf("unverified Record(id,count) sent unsafe incremental delta: prev=%q len=%d", prevID, len(delta))
		}
	}
}

func TestResponsesWSNon101SlowBodyDoesNotStallOrMisclassifyCancel(t *testing.T) {
	// Start a raw TCP server that replies with HTTP 404 + Content-Length: 4 and NEVER sends the body bytes.
	startStalled404 := func(t *testing.T) (string, func()) {
		t.Helper()
		ln, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			t.Fatal(err)
		}
		done := make(chan struct{})
		go func() {
			for {
				conn, err := ln.Accept()
				if err != nil {
					return
				}
				go func(c net.Conn) {
					defer c.Close()
					br := bufio.NewReader(c)
					for {
						line, err := br.ReadString('\n')
						if err != nil || line == "\r\n" {
							break
						}
					}
					_, _ = io.WriteString(c, "HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: 4\r\n\r\n")
					<-done
				}(conn)
			}
		}()
		return "http://" + ln.Addr().String() + "/v1/responses", func() {
			close(done)
			_ = ln.Close()
		}
	}

	t.Run("stalled_404_body_returns_promptly_without_draining", func(t *testing.T) {
		endpoint, stop := startStalled404(t)
		defer stop()
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		started := time.Now()
		_, _, err := DialResponsesWS(ctx, endpoint, http.Header{})
		elapsed := time.Since(started)
		if !errors.Is(err, ErrWSFallback) {
			t.Fatalf("expected ErrWSFallback on 404 headers, got %v", err)
		}
		if elapsed >= 300*time.Millisecond {
			t.Fatalf("DialResponsesWS stalled %v waiting for non-101 Content-Length body (want <300ms)", elapsed)
		}
	})

	t.Run("stalled_404_with_cancel_never_blocks_or_misclassifies", func(t *testing.T) {
		endpoint, stop := startStalled404(t)
		defer stop()
		ctx, cancel := context.WithCancel(context.Background())
		timer := time.AfterFunc(40*time.Millisecond, cancel)
		defer timer.Stop()
		started := time.Now()
		_, _, err := DialResponsesWS(ctx, endpoint, http.Header{})
		elapsed := time.Since(started)
		if elapsed >= 300*time.Millisecond {
			t.Fatalf("DialResponsesWS blocked %v on stalled 404 body", elapsed)
		}
		if ctx.Err() != nil && errors.Is(err, ErrWSFallback) {
			t.Fatalf("canceled DialResponsesWS must NOT return ErrWSFallback after ctx canceled: err=%v ctxErr=%v elapsed=%v", err, ctx.Err(), elapsed)
		}
	})

	t.Run("normal_404_still_falls_back", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusNotFound)
			_, _ = io.WriteString(w, "nope")
		}))
		defer srv.Close()
		_, _, err := DialResponsesWS(context.Background(), srv.URL+"/v1/responses", http.Header{})
		if !errors.Is(err, ErrWSFallback) {
			t.Fatalf("normal 404 must still return ErrWSFallback, got %v", err)
		}
	})
}

func TestResponsesWSHandshakeRejectsCRLFAndDeduplicatesBeta(t *testing.T) {
	// 1. CRLF in header value or invalid header name must fail BEFORE dialing (not ErrWSFallback).
	for _, h := range []http.Header{
		{"Authorization": []string{"Bearer sk-x\r\nX-Injected: 1"}},
		{"Bad Name": []string{"ok"}},
		{"X-Test": []string{"bad\nline"}},
	} {
		_, _, err := DialResponsesWS(context.Background(), "http://127.0.0.1:1/v1/responses", h)
		if err == nil || errors.Is(err, ErrWSFallback) {
			t.Fatalf("expected non-fallback header validation error for %v, got %v", h, err)
		}
	}

	// 2. Caller-supplied OpenAI-Beta header must not produce duplicate OpenAI-Beta headers on wire.
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	gotBetaCount := make(chan int, 1)
	go func() {
		conn, err := ln.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		br := bufio.NewReader(conn)
		count := 0
		for {
			line, err := br.ReadString('\n')
			if err != nil || line == "\r\n" {
				break
			}
			if strings.HasPrefix(strings.ToLower(line), "openai-beta:") {
				count++
			}
		}
		gotBetaCount <- count
		_, _ = io.WriteString(conn, "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n")
	}()
	_, _, _ = DialResponsesWS(context.Background(), "http://"+ln.Addr().String()+"/v1/responses", http.Header{
		"OpenAI-Beta": []string{"stale-beta"},
		"X-Trace":     []string{"ok"},
	})
	if n := <-gotBetaCount; n != 1 {
		t.Fatalf("expected exactly 1 OpenAI-Beta header, got %d", n)
	}
}

func TestBuildResponsesWSCreateFrameRejectsNullAndPreservesInt64(t *testing.T) {
	if _, err := BuildResponsesWSCreateFrame([]byte("null"), "", nil); err == nil {
		t.Fatal("expected error for null payload instead of panic")
	}
	req := []byte(`{"model":"gpt-5.4","stream":true,"input":[{"type":"function_call_output","id":9007199254740993}]}`)
	frame, err := BuildResponsesWSCreateFrame(req, "", nil)
	if err != nil {
		t.Fatalf("BuildResponsesWSCreateFrame failed: %v", err)
	}
	text := string(frame)
	if !strings.Contains(text, "9007199254740993") || strings.Contains(text, "9007199254740992") {
		t.Fatalf("64-bit integer corrupted in WS create frame: %s", text)
	}
	if strings.Contains(text, `"stream"`) || !strings.Contains(text, `"type":"response.create"`) {
		t.Fatalf("frame missing response.create or retained stream: %s", text)
	}
}

func TestResponsesWSCloseDeadlineControlFramesAndCancelSafety(t *testing.T) {
	// 1. Close() on a stalled peer must not deadlock indefinitely.
	{
		c1, c2 := net.Pipe()
		defer c2.Close()
		ws := &WSConn{conn: c1, br: bufio.NewReader(c1)}
		started := time.Now()
		_ = ws.Close()
		if elapsed := time.Since(started); elapsed > 800*time.Millisecond {
			t.Fatalf("WSConn.Close() blocked %v on stalled peer", elapsed)
		}
	}
	// 2. Fragmented Ping or Ping > 125 bytes must be rejected per RFC 6455.
	for name, frame := range map[string][]byte{
		"fragmented_ping": {0x09, 0x02, 'h', 'i'},
		"oversized_ping":  append([]byte{0x89, 126, 0, 126}, make([]byte, 126)...),
	} {
		t.Run(name, func(t *testing.T) {
			c1, c2 := net.Pipe()
			defer c1.Close()
			defer c2.Close()
			go func() { _, _ = c2.Write(frame) }()
			ws := &WSConn{conn: c1, br: bufio.NewReader(c1)}
			if _, err := ws.ReadTextContext(context.Background()); err == nil || !strings.Contains(err.Error(), "control frame") {
				t.Fatalf("expected control frame error for %s, got %v", name, err)
			}
		})
	}
	// 3. Counterexample: valid <=125-byte Ping followed by Text frame succeeds.
	{
		c1, c2 := net.Pipe()
		defer c1.Close()
		defer c2.Close()
		go func() {
			_, _ = c2.Write([]byte{0x89, 0x02, 'o', 'k'})
			// Drain client's masked Pong (2 header + 4 mask + 2 payload = 8 bytes).
			var pong [8]byte
			_, _ = io.ReadFull(c2, pong[:])
			_, _ = c2.Write([]byte{0x81, 0x05, 'h', 'e', 'l', 'l', 'o'})
		}()
		ws := &WSConn{conn: c1, br: bufio.NewReader(c1)}
		got, err := ws.ReadTextContext(context.Background())
		if err != nil || string(got) != "hello" {
			t.Fatalf("valid ping+text failed: got=%q err=%v", got, err)
		}
	}
}
