package transport

import (
	"bufio"
	"bytes"
	"context"
	"net"
	"sync"
	"testing"
	"time"

	"github.com/aieyra/aieyra-os/api/adapter"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

type recordingDeadlineConn struct {
	net.Conn
	mu             sync.Mutex
	writeDeadlines []time.Time
}

func (c *recordingDeadlineConn) SetWriteDeadline(t time.Time) error {
	c.mu.Lock()
	c.writeDeadlines = append(c.writeDeadlines, t)
	c.mu.Unlock()
	return c.Conn.SetWriteDeadline(t)
}

func (c *recordingDeadlineConn) lastWriteDeadline() time.Time {
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.writeDeadlines) == 0 {
		return time.Time{}
	}
	return c.writeDeadlines[len(c.writeDeadlines)-1]
}

func TestWave87WSWriteFrameCancelLeavesZeroDeadline(t *testing.T) {
	c1, c2 := net.Pipe()
	defer c1.Close()
	defer c2.Close()
	go func() {
		buf := make([]byte, 4096)
		for {
			if _, err := c2.Read(buf); err != nil {
				return
			}
		}
	}()
	rec := &recordingDeadlineConn{Conn: c1}
	ws := &WSConn{conn: rec, br: bufio.NewReader(rec)}

	// Hammer concurrent cancel during writeFrameContext to verify AfterFunc never leaves a stale deadline.
	for i := 0; i < 40; i++ {
		ctx, cancel := context.WithCancel(context.Background())
		go cancel()
		_ = ws.writeFrameContext(ctx, 0x1, []byte("hello"), time.Second)
		if dl := rec.lastWriteDeadline(); !dl.IsZero() {
			t.Fatalf("iteration %d: write deadline poisoned after writeFrameContext return: %v", i, dl)
		}
	}
	// Follow-up write with fresh context must succeed immediately.
	if err := ws.WriteTextContext(context.Background(), []byte("follow-up")); err != nil {
		t.Fatalf("follow-up WriteTextContext failed after cancelled writes: %v", err)
	}
}

func TestWave87WSReadTextRejectsNonZeroRSVAndUnknownOpcodes(t *testing.T) {
	for _, tc := range []struct {
		name  string
		frame []byte
	}{
		{"rsv1_set", []byte{0xC1, 0x02, 'h', 'i'}},
		{"rsv2_set", []byte{0xA1, 0x02, 'h', 'i'}},
		{"binary_opcode", []byte{0x82, 0x02, 'h', 'i'}},
		{"reserved_opcode", []byte{0x83, 0x00}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			c1, c2 := net.Pipe()
			defer c1.Close()
			defer c2.Close()
			ws := &WSConn{conn: c1, br: bufio.NewReader(bytes.NewReader(tc.frame))}
			if got, err := ws.ReadTextContext(context.Background()); err == nil {
				t.Fatalf("expected protocol error for %s, got %q", tc.name, string(got))
			}
		})
	}

	// Positive counterexample: clean text frame decodes normally
	c1, c2 := net.Pipe()
	defer c1.Close()
	defer c2.Close()
	ws := &WSConn{conn: c1, br: bufio.NewReader(bytes.NewReader([]byte{0x81, 0x02, 'o', 'k'}))}
	got, err := ws.ReadTextContext(context.Background())
	if err != nil || string(got) != "ok" {
		t.Fatalf("expected ok, got %q err=%v", string(got), err)
	}
}

func TestWave87RequestRejectsBaseURLQueryAndProtectedAdapterHeaders(t *testing.T) {
	for _, badBase := range []string{
		"https://api.example.invalid/v1?q=1",
		"https://api.example.invalid/v1#frag",
		"https://api.example.invalid/v1?",
	} {
		c := Connection{BaseURL: badBase, Protocol: protocol.ProtocolChat, Model: "m", APIKey: "sk-ok"}
		if _, err := c.Endpoint(false); err == nil {
			t.Fatalf("Endpoint must reject BaseURL with query/fragment: %q", badBase)
		}
	}

	// Untrimmed BaseURL must normalize cleanly without spaces in URL
	clean := Connection{BaseURL: "  https://api.example.invalid/v1  ", Protocol: protocol.ProtocolChat, Model: "m", APIKey: "sk-ok"}
	ep, err := clean.Endpoint(false)
	if err != nil || ep != "https://api.example.invalid/v1/chat/completions" {
		t.Fatalf("unexpected trimmed endpoint: %q err=%v", ep, err)
	}

	// Adapter with forbidden header (e.g. Authorization or Host) must be rejected
	badAdapter := &adapter.Definition{
		Schema:   "aieyra.api-adapter/1",
		Protocol: protocol.ProtocolChat,
		Path:     "/v1/chat/completions",
		Headers:  map[string]string{"Authorization": "Bearer stolen"},
	}
	if _, err := NewRequest(context.Background(), Connection{
		BaseURL:  "https://api.example.invalid",
		Protocol: protocol.ProtocolChat,
		Model:    "gpt-test",
		APIKey:   "sk-ok",
		Adapter:  badAdapter,
	}, map[string]any{}, false); err == nil {
		t.Fatal("adapter attempting to set Authorization header must be rejected")
	}
}
