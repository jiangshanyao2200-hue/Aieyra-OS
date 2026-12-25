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
	"strings"
	"testing"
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
	tracker.Record("resp_prev_1", 1)
	fullInput := []json.RawMessage{
		json.RawMessage(`{"type":"message","role":"user","content":"first"}`),
		json.RawMessage(`{"type":"function_call_output","call_id":"c1","output":"ok"}`),
	}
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
