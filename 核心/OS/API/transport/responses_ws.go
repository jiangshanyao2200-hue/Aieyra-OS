package transport

import (
	"bufio"
	"context"
	"crypto/rand"
	"crypto/sha1"
	"crypto/sha256"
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
	"os"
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
	ResponsesWSBetaHeader  = "responses_websockets=2026-02-06"
	wsGUID                 = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
	maxWSMessageBytes      = 32 << 20
	maxWSNonProgressFrames = 1024
)

var wsRandRead = rand.Read

// ResponsesWSTracker tracks the latest response ID and cached input prefix
// (length + SHA-256 prefix digest when supplied via RecordInput) per turn/session
// so subsequent tool-loop rounds send incremental `input` items only when the
// existing prefix is byte-for-byte unchanged.
type ResponsesWSTracker struct {
	mu                 sync.Mutex
	previousResponseID string
	sentInputCount     int
	sentPrefixDigest   [32]byte
	hasPrefixDigest    bool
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
	t.sentPrefixDigest = [32]byte{}
	t.hasPrefixDigest = false
	t.mu.Unlock()
}

func hashWSInputPrefix(items []json.RawMessage) [32]byte {
	h := sha256.New()
	var lenBuf [8]byte
	binary.BigEndian.PutUint64(lenBuf[:], uint64(len(items)))
	h.Write(lenBuf[:])
	for _, item := range items {
		binary.BigEndian.PutUint64(lenBuf[:], uint64(len(item)))
		h.Write(lenBuf[:])
		h.Write(item)
	}
	var sum [32]byte
	h.Sum(sum[:0])
	return sum
}

func (t *ResponsesWSTracker) Record(responseID string, inputCount int) {
	if t == nil || responseID == "" {
		return
	}
	t.mu.Lock()
	t.previousResponseID = responseID
	t.sentInputCount = inputCount
	t.sentPrefixDigest = [32]byte{}
	t.hasPrefixDigest = false
	t.mu.Unlock()
}

// RecordInput records both the response ID and a SHA-256 digest of the exact
// sent input prefix so compaction or message edits cannot splice onto a stale
// previous_response_id.
func (t *ResponsesWSTracker) RecordInput(responseID string, fullInput []json.RawMessage) {
	if t == nil || responseID == "" {
		return
	}
	digest := hashWSInputPrefix(fullInput)
	t.mu.Lock()
	t.previousResponseID = responseID
	t.sentInputCount = len(fullInput)
	t.sentPrefixDigest = digest
	t.hasPrefixDigest = true
	t.mu.Unlock()
}

// IncrementalDelta returns (previousResponseID, deltaInput) when the new full
// input slice strictly extends the previously sent input prefix.
func (t *ResponsesWSTracker) IncrementalDelta(fullInput []json.RawMessage) (string, []json.RawMessage) {
	if t == nil {
		return "", fullInput
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	// Require a verified prefix digest (from RecordInput). Legacy Record(id, count)
	// cannot prove prefix identity across compaction/rewrites and safely falls back to full input.
	if t.disabled || t.previousResponseID == "" || t.sentInputCount <= 0 || !t.hasPrefixDigest || len(fullInput) <= t.sentInputCount {
		return "", fullInput
	}
	if hashWSInputPrefix(fullInput[:t.sentInputCount]) != t.sentPrefixDigest {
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
	conn                 net.Conn
	br                   *bufio.Reader
	mu                   sync.Mutex
	maxMessageBytes      uint64
	maxNonProgressFrames int
}

func wsDialAddress(u *url.URL) (string, error) {
	hostName := u.Hostname()
	if hostName == "" {
		return "", fmt.Errorf("missing host")
	}
	port := u.Port()
	if port == "" {
		if u.Scheme == "wss" {
			port = "443"
		} else {
			port = "80"
		}
	}
	return net.JoinHostPort(hostName, port), nil
}

// DialResponsesWS opens an RFC 6455 WebSocket to the Responses endpoint with
// Codex v2 beta headers. Non-101 HTTP responses return ErrWSFallback wrapped.
func DialResponsesWS(ctx context.Context, httpEndpoint string, headers http.Header) (*WSConn, http.Header, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return nil, nil, err
	}
	if err := checkModelDestination(httpEndpoint); err != nil {
		return nil, nil, err
	}
	wsURL, err := ResponsesWSURL(httpEndpoint)
	if err != nil {
		return nil, nil, fmt.Errorf("%w: %v", ErrWSFallback, err)
	}
	u, err := url.Parse(wsURL)
	if err != nil {
		return nil, nil, fmt.Errorf("%w: %v", ErrWSFallback, err)
	}
	host, err := wsDialAddress(u)
	if err != nil {
		return nil, nil, fmt.Errorf("%w: dial: %v", ErrWSFallback, err)
	}
	path := u.RequestURI()
	if path == "" {
		path = "/"
	}
	if err := validateWSHandshakeRequest(path, u.Host, headers); err != nil {
		return nil, nil, err
	}
	dialer := &net.Dialer{Timeout: 10 * time.Second}
	rawConn, err := dialer.DialContext(ctx, "tcp", host)
	if err != nil {
		if cerr := ctx.Err(); cerr != nil {
			return nil, nil, cerr
		}
		return nil, nil, fmt.Errorf("%w: dial: %v", ErrWSFallback, err)
	}
	var conn net.Conn = rawConn
	if u.Scheme == "wss" {
		tlsCfg := customCATLSConfig()
		if tlsCfg != nil {
			tlsCfg = tlsCfg.Clone()
			tlsCfg.ServerName = u.Hostname()
		} else {
			tlsCfg = &tls.Config{ServerName: u.Hostname(), MinVersion: tls.VersionTLS12}
		}
		tlsConn := tls.Client(rawConn, tlsCfg)
		if err := tlsConn.HandshakeContext(ctx); err != nil {
			_ = rawConn.Close()
			if cerr := ctx.Err(); cerr != nil {
				return nil, nil, cerr
			}
			return nil, nil, fmt.Errorf("%w: tls: %v", ErrWSFallback, err)
		}
		conn = tlsConn
	}
	if deadline, ok := ctx.Deadline(); ok {
		_ = conn.SetDeadline(deadline)
	} else {
		_ = conn.SetDeadline(time.Now().Add(15 * time.Second))
	}
	var stopCancel func() bool
	if ctx.Done() != nil {
		stopCancel = context.AfterFunc(ctx, func() {
			_ = conn.SetDeadline(time.Now())
			_ = conn.Close()
		})
	}
	cleanupCancel := func() bool {
		if stopCancel == nil {
			return ctx.Err() == nil
		}
		stopped := stopCancel()
		stopCancel = nil
		return stopped && ctx.Err() == nil
	}
	defer func() {
		if stopCancel != nil {
			stopCancel()
		}
	}()

	var keyBytes [16]byte
	if _, err := wsRandRead(keyBytes[:]); err != nil {
		_ = conn.Close()
		return nil, nil, fmt.Errorf("%w: random key: %v", ErrWSFallback, err)
	}
	secKey := base64.StdEncoding.EncodeToString(keyBytes[:])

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
		switch lk {
		case "host", "upgrade", "connection", "sec-websocket-key", "sec-websocket-version",
			"sec-websocket-accept", "content-length", "content-type", "transfer-encoding",
			"te", "trailer", "keep-alive", "proxy-connection", "openai-beta":
			continue
		}
		for _, v := range vals {
			fmt.Fprintf(&req, "%s: %s\r\n", k, v)
		}
	}
	req.WriteString("\r\n")

	if _, err := io.WriteString(conn, req.String()); err != nil {
		_ = conn.Close()
		if cerr := wrapWSReadErr(ctx, err); errors.Is(cerr, context.Canceled) || errors.Is(cerr, context.DeadlineExceeded) {
			return nil, nil, cerr
		}
		return nil, nil, fmt.Errorf("%w: handshake write: %v", ErrWSFallback, err)
	}
	br := bufio.NewReaderSize(conn, 64<<10)
	resp, err := http.ReadResponse(br, &http.Request{Method: http.MethodGet})
	if err != nil {
		_ = conn.Close()
		if cerr := wrapWSReadErr(ctx, err); errors.Is(cerr, context.Canceled) || errors.Is(cerr, context.DeadlineExceeded) {
			return nil, nil, cerr
		}
		return nil, nil, fmt.Errorf("%w: handshake read: %v", ErrWSFallback, err)
	}
	if resp.StatusCode != http.StatusSwitchingProtocols {
		// Never call resp.Body.Close() before closing the raw socket: Go's net/http
		// body.Close() drains remaining Content-Length bytes and can stall until timeout
		// or context cancellation on a slow non-101 error body.
		_ = conn.Close()
		if !cleanupCancel() {
			if cerr := ctx.Err(); cerr != nil {
				return nil, nil, cerr
			}
			return nil, nil, context.Canceled
		}
		return nil, resp.Header, fmt.Errorf("%w: HTTP %d", ErrWSFallback, resp.StatusCode)
	}
	expected := computeWSAccept(secKey)
	if strings.TrimSpace(resp.Header.Get("Sec-WebSocket-Accept")) != expected {
		_ = conn.Close()
		if !cleanupCancel() {
			if cerr := ctx.Err(); cerr != nil {
				return nil, nil, cerr
			}
			return nil, nil, context.Canceled
		}
		return nil, resp.Header, fmt.Errorf("%w: invalid Sec-WebSocket-Accept", ErrWSFallback)
	}
	if !cleanupCancel() {
		_ = conn.Close()
		if cerr := ctx.Err(); cerr != nil {
			return nil, nil, cerr
		}
		return nil, nil, context.Canceled
	}
	_ = conn.SetDeadline(time.Time{})
	return &WSConn{conn: conn, br: br}, resp.Header, nil
}

func hasWSHeaderValueControlChar(v string) bool {
	for i := 0; i < len(v); i++ {
		c := v[i]
		if (c < 0x20 && c != '\t') || c == 0x7f {
			return true
		}
	}
	return false
}

func validateWSHandshakeRequest(reqPath, host string, headers http.Header) error {
	if reqPath == "" || hasControlChar(reqPath) || strings.ContainsRune(reqPath, ' ') {
		return errors.New("invalid websocket request path")
	}
	if host == "" || hasControlChar(host) || strings.ContainsRune(host, ' ') {
		return errors.New("invalid websocket host header")
	}
	for k, vals := range headers {
		if !validWSHeaderName(k) {
			return fmt.Errorf("invalid websocket header name %q", k)
		}
		for _, v := range vals {
			if hasWSHeaderValueControlChar(v) {
				return fmt.Errorf("invalid websocket header value for %q", k)
			}
		}
	}
	return nil
}

func validWSHeaderName(k string) bool {
	if k == "" {
		return false
	}
	for i := 0; i < len(k); i++ {
		c := k[i]
		if c <= 0x20 || c >= 0x7f || strings.IndexByte("()<>@,;:\\\"/[]?={}", c) >= 0 {
			return false
		}
	}
	return true
}

func computeWSAccept(secKey string) string {
	h := sha1.Sum([]byte(secKey + wsGUID))
	return base64.StdEncoding.EncodeToString(h[:])
}

const defaultWSWriteTimeout = 30 * time.Second

// WriteText sends a masked RFC 6455 text frame (opcode 0x1) with a bounded default deadline.
func (w *WSConn) WriteText(payload []byte) error {
	return w.writeFrameContext(context.Background(), 0x1, payload, defaultWSWriteTimeout)
}

// WriteTextContext sends a masked RFC 6455 text frame honoring ctx cancellation and deadline.
func (w *WSConn) WriteTextContext(ctx context.Context, payload []byte) error {
	if ctx == nil {
		ctx = context.Background()
	}
	return w.writeFrameContext(ctx, 0x1, payload, defaultWSWriteTimeout)
}

func (w *WSConn) writeFrame(opcode byte, payload []byte) error {
	return w.writeFrameContext(context.Background(), opcode, payload, defaultWSWriteTimeout)
}

func (w *WSConn) writeFrameContext(ctx context.Context, opcode byte, payload []byte, fallbackTimeout time.Duration) error {
	if w == nil || w.conn == nil {
		return errors.New("websocket connection is closed")
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return err
	}
	hadCtxDeadline := false
	if deadline, ok := ctx.Deadline(); ok {
		hadCtxDeadline = true
		_ = w.conn.SetWriteDeadline(deadline)
	} else if fallbackTimeout > 0 {
		_ = w.conn.SetWriteDeadline(time.Now().Add(fallbackTimeout))
	}
	defer func() { _ = w.conn.SetWriteDeadline(time.Time{}) }()
	if ctx.Done() != nil {
		cancelDone := make(chan struct{})
		stopCancel := context.AfterFunc(ctx, func() {
			defer close(cancelDone)
			_ = w.conn.SetWriteDeadline(time.Now())
		})
		defer func() {
			if !stopCancel() {
				<-cancelDone
			}
			_ = w.conn.SetWriteDeadline(time.Time{})
		}()
	}
	var mask [4]byte
	if _, err := wsRandRead(mask[:]); err != nil {
		return fmt.Errorf("websocket random mask: %w", err)
	}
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
	wrapWriteErr := func(err error) error {
		if cerr := ctx.Err(); cerr != nil {
			return cerr
		}
		if hadCtxDeadline && errors.Is(err, os.ErrDeadlineExceeded) {
			return context.DeadlineExceeded
		}
		return err
	}
	if _, err := w.conn.Write(header); err != nil {
		return wrapWriteErr(err)
	}
	if n > 0 {
		if _, err := w.conn.Write(masked); err != nil {
			return wrapWriteErr(err)
		}
	}
	return nil
}

// ReadText reads the next complete text message, answering pings automatically.
func (w *WSConn) ReadText() ([]byte, error) {
	return w.ReadTextContext(context.Background())
}

func wrapWSReadErr(ctx context.Context, err error) error {
	if cerr := ctx.Err(); cerr != nil {
		return cerr
	}
	if ne, ok := err.(net.Error); ok && ne.Timeout() {
		if deadline, has := ctx.Deadline(); has && !time.Now().Before(deadline) {
			return context.DeadlineExceeded
		}
	}
	return err
}

// ReadTextContext reads the next complete text message while respecting ctx
// cancellation/deadlines and enforcing a cumulative message size limit across
// fragmented continuation frames.
func (w *WSConn) ReadTextContext(ctx context.Context) ([]byte, error) {
	if w == nil || w.conn == nil || w.br == nil {
		return nil, errors.New("websocket connection is closed")
	}
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if deadline, ok := ctx.Deadline(); ok {
		_ = w.conn.SetReadDeadline(deadline)
		defer func() { _ = w.conn.SetReadDeadline(time.Time{}) }()
	}
	if ctx.Done() != nil {
		cancelDone := make(chan struct{})
		stopCancel := context.AfterFunc(ctx, func() {
			defer close(cancelDone)
			_ = w.conn.SetReadDeadline(time.Now())
		})
		defer func() {
			if !stopCancel() {
				<-cancelDone
			}
			_ = w.conn.SetReadDeadline(time.Time{})
		}()
	}

	limit := w.maxMessageBytes
	if limit == 0 {
		limit = maxWSMessageBytes
	}
	nonProgressLimit := w.maxNonProgressFrames
	if nonProgressLimit <= 0 {
		nonProgressLimit = maxWSNonProgressFrames
	}
	nonProgress := 0
	var msg []byte
	inFragment := false
	for {
		var hdr [2]byte
		if _, err := io.ReadFull(w.br, hdr[:]); err != nil {
			return nil, wrapWSReadErr(ctx, err)
		}
		if (hdr[0] & 0x70) != 0 {
			return nil, fmt.Errorf("websocket non-zero reserved bits: 0x%02x", hdr[0]&0x70)
		}
		fin := (hdr[0] & 0x80) != 0
		opcode := hdr[0] & 0x0F
		masked := (hdr[1] & 0x80) != 0
		length := uint64(hdr[1] & 0x7F)
		switch length {
		case 126:
			var ext [2]byte
			if _, err := io.ReadFull(w.br, ext[:]); err != nil {
				return nil, wrapWSReadErr(ctx, err)
			}
			length = uint64(binary.BigEndian.Uint16(ext[:]))
		case 127:
			var ext [8]byte
			if _, err := io.ReadFull(w.br, ext[:]); err != nil {
				return nil, wrapWSReadErr(ctx, err)
			}
			length = binary.BigEndian.Uint64(ext[:])
		}
		if opcode >= 0x8 {
			if !fin {
				return nil, fmt.Errorf("websocket control frame must not be fragmented")
			}
			if length > 125 {
				return nil, fmt.Errorf("websocket control frame too large: %d", length)
			}
		}
		if length > limit {
			return nil, fmt.Errorf("websocket frame too large: %d", length)
		}
		if (opcode == 0x1 || opcode == 0x0) && length > limit-uint64(len(msg)) {
			return nil, fmt.Errorf("websocket message too large: %d + %d > %d", len(msg), length, limit)
		}
		var maskKey [4]byte
		if masked {
			if _, err := io.ReadFull(w.br, maskKey[:]); err != nil {
				return nil, wrapWSReadErr(ctx, err)
			}
		}
		buf := make([]byte, length)
		if length > 0 {
			if _, err := io.ReadFull(w.br, buf); err != nil {
				return nil, wrapWSReadErr(ctx, err)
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
			nonProgress++
			if nonProgress > nonProgressLimit {
				return nil, fmt.Errorf("websocket excessive non-progress frames: %d", nonProgress)
			}
			if err := w.writeFrameContext(ctx, 0xA, buf, defaultWSWriteTimeout); err != nil {
				return nil, wrapWSReadErr(ctx, err)
			}
			continue
		case 0xA: // Pong
			nonProgress++
			if nonProgress > nonProgressLimit {
				return nil, fmt.Errorf("websocket excessive non-progress frames: %d", nonProgress)
			}
			continue
		case 0x1: // Text frame
			if inFragment {
				return nil, fmt.Errorf("websocket unexpected text frame during continuation")
			}
			msg = append(msg, buf...)
			if fin {
				return msg, nil
			}
			if len(buf) == 0 {
				nonProgress++
				if nonProgress > nonProgressLimit {
					return nil, fmt.Errorf("websocket excessive non-progress frames: %d", nonProgress)
				}
			}
			inFragment = true
		case 0x0: // Continuation frame
			if !inFragment {
				return nil, fmt.Errorf("websocket unexpected continuation frame")
			}
			msg = append(msg, buf...)
			if fin {
				return msg, nil
			}
			if len(buf) == 0 {
				nonProgress++
				if nonProgress > nonProgressLimit {
					return nil, fmt.Errorf("websocket excessive non-progress frames: %d", nonProgress)
				}
			}
		default:
			return nil, fmt.Errorf("websocket unsupported opcode: 0x%x", opcode)
		}
	}
}

func (w *WSConn) Close() error {
	if w == nil || w.conn == nil {
		return nil
	}
	_ = w.writeFrameContext(context.Background(), 0x8, nil, 200*time.Millisecond)
	return w.conn.Close()
}

// BuildResponsesWSCreateFrame wraps a standard ResponsesRequest JSON payload
// into a Codex Responses WS v2 `response.create` event frame, optionally
// substituting incremental `previous_response_id` + delta `input`.
func BuildResponsesWSCreateFrame(reqJSON []byte, prevID string, deltaInput []json.RawMessage) ([]byte, error) {
	var m map[string]json.RawMessage
	if err := json.Unmarshal(reqJSON, &m); err != nil {
		return nil, err
	}
	if m == nil {
		return nil, errors.New("responses websocket request payload must be a JSON object")
	}
	if err := secureResponses(m); err != nil {
		return nil, err
	}
	m["type"] = json.RawMessage(`"response.create"`)
	delete(m, "stream") // WebSocket transport streams natively
	if prevID != "" && len(deltaInput) > 0 {
		prevRaw, err := json.Marshal(prevID)
		if err != nil {
			return nil, err
		}
		inputRaw, err := json.Marshal(deltaInput)
		if err != nil {
			return nil, err
		}
		m["previous_response_id"] = prevRaw
		m["input"] = inputRaw
	}
	return json.Marshal(m)
}
