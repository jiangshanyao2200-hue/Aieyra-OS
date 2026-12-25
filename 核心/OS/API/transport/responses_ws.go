package transport

import (
	"bufio"
	"context"
	"crypto/rand"
	"crypto/sha1"
	"crypto/tls"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
)

// ResponsesWSClient implements Codex CLI's Responses WebSocket v2 transport
// (`wss://.../responses`, header `OpenAI-Beta: responses_websockets=2026-02-06`).
// It sends incremental `response.create` frames with `previous_response_id` on
// a warm persistent socket and transparently signals ErrWSFallback when a relay
// does not support WebSockets (e.g. HTTP 404/426/501) so callers fall back to
// HTTP SSE seamlessly without losing a turn.
//
// Implemented in pure Go stdlib (RFC 6455 client frames + TLS) to keep API/go.mod
// zero-dependency.
var ErrWSFallback = errors.New("responses websocket unavailable; fallback to http sse")

const (
	ResponsesWSBetaHeader = "responses_websockets=2026-02-06"
	wsGUID                = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
)

// ResponsesWSTracker tracks the latest response ID and cached input prefix length
// per turn/session so subsequent tool-loop rounds can send only incremental
// `input` items paired with `previous_response_id`.
type ResponsesWSTracker struct {
	mu                 sync.Mutex
	previousResponseID string
	sentInputCount     int
	disabled           bool
}

func NewResponsesWSTracker() *ResponsesWSTracker { return &ResponsesWSTracker{} }

func (t *ResponsesWSTracker) Disabled() bool {
	if t == nil {
		return true
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.disabled
}

func (t *ResponsesWSTracker) Disable() {
	if t == nil {
		return
	}
	t.mu.Lock()
	t.disabled = true
	t.previousResponseID = ""
	t.sentInputCount = 0
	t.mu.Unlock()
}

func (t *ResponsesWSTracker) Record(responseID string, inputCount int) {
	if t == nil || responseID == "" {
		return
	}
	t.mu.Lock()
	t.previousResponseID = responseID
	t.sentInputCount = inputCount
	t.mu.Unlock()
}

// IncrementalDelta returns (previousResponseID, deltaInput) when the new full
// input slice strictly extends the previously sent input slice.
func (t *ResponsesWSTracker) IncrementalDelta(fullInput []json.RawMessage) (string, []json.RawMessage) {
	if t == nil {
		return "", fullInput
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.disabled || t.previousResponseID == "" || t.sentInputCount <= 0 || len(fullInput) <= t.sentInputCount {
		return "", fullInput
	}
	return t.previousResponseID, fullInput[t.sentInputCount:]
}

// ResponsesWSURL converts an HTTP(S) Responses endpoint URL into ws(s)://...
func ResponsesWSURL(httpEndpoint string) (string, error) {
	u, err := url.Parse(strings.TrimSpace(httpEndpoint))
	if err != nil {
		return "", err
	}
	switch strings.ToLower(u.Scheme) {
	case "https":
		u.Scheme = "wss"
	case "http":
		u.Scheme = "ws"
	case "ws", "wss":
	default:
		return "", fmt.Errorf("unsupported scheme %q", u.Scheme)
	}
	return u.String(), nil
}

// WSConn is a minimal RFC 6455 text/control WebSocket client connection.
type WSConn struct {
	conn net.Conn
	br   *bufio.Reader
	mu   sync.Mutex
}

// DialResponsesWS opens an RFC 6455 WebSocket to the Responses endpoint with
// Codex v2 beta headers. Non-101 HTTP responses return ErrWSFallback wrapped.
func DialResponsesWS(ctx context.Context, httpEndpoint string, headers http.Header) (*WSConn, http.Header, error) {
	wsURL, err := ResponsesWSURL(httpEndpoint)
	if err != nil {
		return nil, nil, fmt.Errorf("%w: %v", ErrWSFallback, err)
	}
	u, err := url.Parse(wsURL)
	if err != nil {
		return nil, nil, fmt.Errorf("%w: %v", ErrWSFallback, err)
	}
	host := u.Host
	if !strings.Contains(host, ":") {
		if u.Scheme == "wss" {
			host += ":443"
		} else {
			host += ":80"
		}
	}
	dialer := &net.Dialer{Timeout: 10 * time.Second}
	rawConn, err := dialer.DialContext(ctx, "tcp", host)
	if err != nil {
		return nil, nil, fmt.Errorf("%w: dial: %v", ErrWSFallback, err)
	}
	var conn net.Conn = rawConn
	if u.Scheme == "wss" {
		tlsConn := tls.Client(rawConn, &tls.Config{ServerName: u.Hostname(), MinVersion: tls.VersionTLS12})
		if err := tlsConn.HandshakeContext(ctx); err != nil {
			_ = rawConn.Close()
			return nil, nil, fmt.Errorf("%w: tls: %v", ErrWSFallback, err)
		}
		conn = tlsConn
	}
	if deadline, ok := ctx.Deadline(); ok {
		_ = conn.SetDeadline(deadline)
	} else {
		_ = conn.SetDeadline(time.Now().Add(15 * time.Second))
	}

	var keyBytes [16]byte
	_, _ = rand.Read(keyBytes[:])
	secKey := base64.StdEncoding.EncodeToString(keyBytes[:])

	path := u.RequestURI()
	if path == "" {
		path = "/"
	}
	var req strings.Builder
	fmt.Fprintf(&req, "GET %s HTTP/1.1\r\n", path)
	fmt.Fprintf(&req, "Host: %s\r\n", u.Host)
	req.WriteString("Upgrade: websocket\r\n")
	req.WriteString("Connection: Upgrade\r\n")
	fmt.Fprintf(&req, "Sec-WebSocket-Key: %s\r\n", secKey)
	req.WriteString("Sec-WebSocket-Version: 13\r\n")
	req.WriteString("OpenAI-Beta: " + ResponsesWSBetaHeader + "\r\n")
	for k, vals := range headers {
		lk := strings.ToLower(k)
		if lk == "host" || lk == "upgrade" || lk == "connection" || lk == "sec-websocket-key" || lk == "sec-websocket-version" || lk == "content-length" || lk == "content-type" {
			continue
		}
		for _, v := range vals {
			fmt.Fprintf(&req, "%s: %s\r\n", k, v)
		}
	}
	req.WriteString("\r\n")

	if _, err := io.WriteString(conn, req.String()); err != nil {
		_ = conn.Close()
		return nil, nil, fmt.Errorf("%w: handshake write: %v", ErrWSFallback, err)
	}
	br := bufio.NewReaderSize(conn, 64<<10)
	resp, err := http.ReadResponse(br, &http.Request{Method: http.MethodGet})
	if err != nil {
		_ = conn.Close()
		return nil, nil, fmt.Errorf("%w: handshake read: %v", ErrWSFallback, err)
	}
	if resp.StatusCode != http.StatusSwitchingProtocols {
		_ = resp.Body.Close()
		_ = conn.Close()
		return nil, resp.Header, fmt.Errorf("%w: HTTP %d", ErrWSFallback, resp.StatusCode)
	}
	expected := computeWSAccept(secKey)
	if strings.TrimSpace(resp.Header.Get("Sec-WebSocket-Accept")) != expected {
		_ = conn.Close()
		return nil, resp.Header, fmt.Errorf("%w: invalid Sec-WebSocket-Accept", ErrWSFallback)
	}
	_ = conn.SetDeadline(time.Time{})
	return &WSConn{conn: conn, br: br}, resp.Header, nil
}

func computeWSAccept(secKey string) string {
	h := sha1.Sum([]byte(secKey + wsGUID))
	return base64.StdEncoding.EncodeToString(h[:])
}

// WriteText sends a masked RFC 6455 text frame (opcode 0x1).
func (w *WSConn) WriteText(payload []byte) error {
	return w.writeFrame(0x1, payload)
}

func (w *WSConn) writeFrame(opcode byte, payload []byte) error {
	w.mu.Lock()
	defer w.mu.Unlock()
	var mask [4]byte
	_, _ = rand.Read(mask[:])
	n := len(payload)
	header := make([]byte, 0, 14)
	header = append(header, 0x80|opcode)
	switch {
	case n < 126:
		header = append(header, 0x80|byte(n))
	case n <= 0xFFFF:
		header = append(header, 0x80|126, byte(n>>8), byte(n))
	default:
		var lenBuf [8]byte
		binary.BigEndian.PutUint64(lenBuf[:], uint64(n))
		header = append(header, 0x80|127)
		header = append(header, lenBuf[:]...)
	}
	header = append(header, mask[:]...)
	masked := make([]byte, n)
	for i := 0; i < n; i++ {
		masked[i] = payload[i] ^ mask[i&3]
	}
	if _, err := w.conn.Write(header); err != nil {
		return err
	}
	if n > 0 {
		if _, err := w.conn.Write(masked); err != nil {
			return err
		}
	}
	return nil
}

// ReadText reads the next complete text message, answering pings automatically.
func (w *WSConn) ReadText() ([]byte, error) {
	var msg []byte
	for {
		var hdr [2]byte
		if _, err := io.ReadFull(w.br, hdr[:]); err != nil {
			return nil, err
		}
		fin := (hdr[0] & 0x80) != 0
		opcode := hdr[0] & 0x0F
		masked := (hdr[1] & 0x80) != 0
		length := uint64(hdr[1] & 0x7F)
		switch length {
		case 126:
			var ext [2]byte
			if _, err := io.ReadFull(w.br, ext[:]); err != nil {
				return nil, err
			}
			length = uint64(binary.BigEndian.Uint16(ext[:]))
		case 127:
			var ext [8]byte
			if _, err := io.ReadFull(w.br, ext[:]); err != nil {
				return nil, err
			}
			length = binary.BigEndian.Uint64(ext[:])
		}
		if length > 32<<20 {
			return nil, fmt.Errorf("websocket frame too large: %d", length)
		}
		var maskKey [4]byte
		if masked {
			if _, err := io.ReadFull(w.br, maskKey[:]); err != nil {
				return nil, err
			}
		}
		buf := make([]byte, length)
		if length > 0 {
			if _, err := io.ReadFull(w.br, buf); err != nil {
				return nil, err
			}
			if masked {
				for i := range buf {
					buf[i] ^= maskKey[i&3]
				}
			}
		}
		switch opcode {
		case 0x8: // Close
			return nil, io.EOF
		case 0x9: // Ping -> reply Pong
			_ = w.writeFrame(0xA, buf)
			continue
		case 0xA: // Pong
			continue
		case 0x1, 0x0: // Text or continuation
			msg = append(msg, buf...)
			if fin {
				return msg, nil
			}
		default:
			continue
		}
	}
}

func (w *WSConn) Close() error {
	_ = w.writeFrame(0x8, nil)
	return w.conn.Close()
}

// BuildResponsesWSCreateFrame wraps a standard ResponsesRequest JSON payload
// into a Codex Responses WS v2 `response.create` event frame, optionally
// substituting incremental `previous_response_id` + delta `input`.
func BuildResponsesWSCreateFrame(reqJSON []byte, prevID string, deltaInput []json.RawMessage) ([]byte, error) {
	var m map[string]any
	if err := json.Unmarshal(reqJSON, &m); err != nil {
		return nil, err
	}
	m["type"] = "response.create"
	delete(m, "stream") // WebSocket transport streams natively
	if prevID != "" && len(deltaInput) > 0 {
		m["previous_response_id"] = prevID
		m["input"] = deltaInput
	}
	return json.Marshal(m)
}
