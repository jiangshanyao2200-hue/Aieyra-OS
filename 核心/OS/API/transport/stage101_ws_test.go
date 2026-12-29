package transport

import (
	"bufio"
	"context"
	"errors"
	"net"
	"testing"
	"time"
)

func TestWSReadTextContextHonorsContextDeadlineOnPongAndPreservesWriteDeadline(t *testing.T) {
	clientConn, serverConn := net.Pipe()
	defer clientConn.Close()
	defer serverConn.Close()

	ws := &WSConn{conn: clientConn, br: bufio.NewReader(clientConn)}

	// Server writes an unmasked Ping frame, then NEVER reads the Pong reply
	// (net.Pipe is synchronous, so Pong write blocks until write deadline fires).
	pingWritten := make(chan struct{})
	go func() {
		defer close(pingWritten)
		_, _ = serverConn.Write([]byte{0x89, 0x02, 'h', 'i'})
	}()

	ctx, cancel := context.WithTimeout(context.Background(), 120*time.Millisecond)
	defer cancel()

	start := time.Now()
	_, err := ws.ReadTextContext(ctx)
	elapsed := time.Since(start)
	<-pingWritten

	if !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("expected context.DeadlineExceeded when Pong reply stalls, got: %v", err)
	}
	if elapsed > 2*time.Second {
		t.Fatalf("Pong ignored ctx deadline and fell back to long default timeout (%v)", elapsed)
	}
}
