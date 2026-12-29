package transport

import (
	"bufio"
	"bytes"
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestStage129UnsafeLocalPathAndNilGuards(t *testing.T) {
	bad := []string{
		"",
		`\\server\share\ca.pem`,
		`//server/share/ca.pem`,
		`\/server\share\ca.pem`,
		`/\server\share\ca.pem`,
		`\??\C:\certs\ca.pem`,
		`/??/C:/certs/ca.pem`,
		`\??/C:/certs/ca.pem`,
		`/??\C:\certs\ca.pem`,
		`\??`,
		`/??`,
		"C:\\ca\x00.pem",
		"C:\\ca\x1b.pem",
		"C:\\ca\x7f.pem",
	}
	for _, p := range bad {
		if !isUnsafeLocalPath(p) {
			t.Fatalf("expected isUnsafeLocalPath(%q) == true", p)
		}
	}
	for _, good := range []string{`C:\certs\ca.pem`, `/etc/ssl/certs/ca.pem`} {
		if isUnsafeLocalPath(good) {
			t.Fatalf("expected isUnsafeLocalPath(%q) == false", good)
		}
	}

	// Nil guards must not panic.
	FinishEventStream(nil)
	FinishEventStream(&http.Response{ProtoMajor: 1, Body: nil})
	ProviderHeaders(nil, "secret")

	rt := activityTransport{roundTripFunc(func(req *http.Request) (*http.Response, error) {
		return &http.Response{
			StatusCode: http.StatusOK,
			Body:       io.NopCloser(strings.NewReader("ok")),
		}, nil
	})}
	req, err := http.NewRequestWithContext(WithStreamActivity(context.Background(), nil), http.MethodGet, "https://example.invalid", nil)
	if err != nil {
		t.Fatal(err)
	}
	resp, err := rt.RoundTrip(req)
	if err != nil {
		t.Fatalf("unexpected RoundTrip error: %v", err)
	}
	data, err := io.ReadAll(resp.Body)
	_ = resp.Body.Close()
	if err != nil || string(data) != "ok" {
		t.Fatalf("unexpected body read: %q err=%v", string(data), err)
	}
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(req *http.Request) (*http.Response, error) { return f(req) }

func TestStage129WSHandshakeValidationAndHopByHopStrip(t *testing.T) {
	if err := validateWSHandshakeRequest("/v1/responses\x0b", "example.com", nil); err == nil {
		t.Fatal("expected control char in path to be rejected")
	}
	if err := validateWSHandshakeRequest("/v1/responses", "example.com\t", nil); err == nil {
		t.Fatal("expected tab in host to be rejected")
	}
	if err := validateWSHandshakeRequest("/v1/responses", "example.com", http.Header{"X-Test": {"bad\x1bval"}}); err == nil {
		t.Fatal("expected ESC control char in header value to be rejected")
	}
	if err := validateWSHandshakeRequest("/v1/responses", "example.com", http.Header{"X-Test": {"bad\x7fval"}}); err == nil {
		t.Fatal("expected DEL control char in header value to be rejected")
	}
	// RFC 9110 allows HTAB inside header values.
	if err := validateWSHandshakeRequest("/v1/responses", "example.com", http.Header{"X-Test": {"ok\tval"}}); err != nil {
		t.Fatalf("expected HTAB in header value to be allowed: %v", err)
	}

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()

	gotHeaders := make(chan http.Header, 1)
	go func() {
		conn, err := ln.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		req, err := http.ReadRequest(bufio.NewReader(conn))
		if err != nil {
			return
		}
		gotHeaders <- req.Header.Clone()
		accept := computeWSAccept(req.Header.Get("Sec-WebSocket-Key"))
		_, _ = io.WriteString(conn, "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: "+accept+"\r\n\r\n")
		time.Sleep(100 * time.Millisecond)
	}()

	hdrs := http.Header{
		"X-Allowed":            {"yes"},
		"Transfer-Encoding":    {"chunked"},
		"Sec-WebSocket-Accept": {"spoof"},
		"TE":                   {"trailers"},
		"Trailer":              {"X-Check"},
		"Keep-Alive":           {"timeout=5"},
		"Proxy-Connection":     {"keep-alive"},
	}
	ws, _, err := DialResponsesWS(context.Background(), "http://"+ln.Addr().String()+"/v1/responses", hdrs)
	if err != nil {
		t.Fatalf("expected handshake to succeed: %v", err)
	}
	_ = ws.Close()

	seen := <-gotHeaders
	if seen.Get("X-Allowed") != "yes" {
		t.Fatalf("expected X-Allowed header to be forwarded, got %q", seen.Get("X-Allowed"))
	}
	for _, stripped := range []string{"Transfer-Encoding", "Sec-WebSocket-Accept", "Te", "Trailer", "Keep-Alive", "Proxy-Connection"} {
		if seen.Get(stripped) != "" {
			t.Fatalf("expected hop-by-hop/smuggling header %s to be stripped, got %q", stripped, seen.Get(stripped))
		}
	}
}

func TestStage129WSRandReadFailureIsPropagated(t *testing.T) {
	orig := wsRandRead
	t.Cleanup(func() { wsRandRead = orig })

	boom := errors.New("entropy unavailable")
	wsRandRead = func(b []byte) (int, error) { return 0, boom }

	c1, c2 := net.Pipe()
	defer c1.Close()
	defer c2.Close()

	ws := &WSConn{conn: c1, br: bufio.NewReader(c1)}
	if err := ws.WriteText([]byte("hello")); !errors.Is(err, boom) {
		t.Fatalf("expected WriteText to fail with entropy error, got %v", err)
	}

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	go func() {
		if c, err := ln.Accept(); err == nil {
			_ = c.Close()
		}
	}()
	if _, _, err := DialResponsesWS(context.Background(), "http://"+ln.Addr().String()+"/v1/responses", nil); !errors.Is(err, ErrWSFallback) {
		t.Fatalf("expected DialResponsesWS to return wrapped ErrWSFallback on rand failure, got %v", err)
	}
}

func TestStage129WSReadTextContextBoundsNonProgressFrames(t *testing.T) {
	t.Run("excessive pong frames rejected", func(t *testing.T) {
		var wire bytes.Buffer
		for i := 0; i < 6; i++ {
			wire.Write([]byte{0x8A, 0x00}) // FIN=1, Pong, len=0
		}
		wire.Write([]byte{0x81, 0x02, 'o', 'k'}) // FIN=1, Text "ok"

		c1, c2 := net.Pipe()
		defer c1.Close()
		defer c2.Close()
		go func() {
			_, _ = c2.Write(wire.Bytes())
		}()

		ws := &WSConn{conn: c1, br: bufio.NewReader(c1), maxNonProgressFrames: 4}
		_, err := ws.ReadTextContext(context.Background())
		if err == nil || !strings.Contains(err.Error(), "non-progress") {
			t.Fatalf("expected non-progress frame error, got %v", err)
		}
	})

	t.Run("excessive empty continuation frames rejected", func(t *testing.T) {
		var wire bytes.Buffer
		wire.Write([]byte{0x01, 0x00}) // FIN=0, Text, len=0
		for i := 0; i < 5; i++ {
			wire.Write([]byte{0x00, 0x00}) // FIN=0, Continuation, len=0
		}
		wire.Write([]byte{0x80, 0x02, 'o', 'k'}) // FIN=1, Continuation "ok"

		c1, c2 := net.Pipe()
		defer c1.Close()
		defer c2.Close()
		go func() {
			_, _ = c2.Write(wire.Bytes())
		}()

		ws := &WSConn{conn: c1, br: bufio.NewReader(c1), maxNonProgressFrames: 4}
		_, err := ws.ReadTextContext(context.Background())
		if err == nil || !strings.Contains(err.Error(), "non-progress") {
			t.Fatalf("expected empty continuation non-progress error, got %v", err)
		}
	})

	t.Run("valid fragmented message with pings within limit succeeds", func(t *testing.T) {
		var wire bytes.Buffer
		wire.Write([]byte{0x8A, 0x00})           // Pong
		wire.Write([]byte{0x01, 0x03, 'h', 'e', 'l'}) // FIN=0, Text "hel"
		wire.Write([]byte{0x8A, 0x00})           // Pong mid-message
		wire.Write([]byte{0x80, 0x02, 'l', 'o'}) // FIN=1, Continuation "lo"

		c1, c2 := net.Pipe()
		defer c1.Close()
		defer c2.Close()
		go func() {
			_, _ = c2.Write(wire.Bytes())
		}()

		ws := &WSConn{conn: c1, br: bufio.NewReader(c1), maxNonProgressFrames: 4}
		msg, err := ws.ReadTextContext(context.Background())
		if err != nil {
			t.Fatalf("expected valid message to succeed, got %v", err)
		}
		if string(msg) != "hello" {
			t.Fatalf("expected 'hello', got %q", string(msg))
		}
	})
}
