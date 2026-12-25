package osowner

import (
	"bufio"
	"fmt"
	"net"
	"strings"
	"testing"
	"time"
)

func TestEnvironmentStripsCaseInsensitiveOwnerVars(t *testing.T) {
	base := []string{
		"PATH=C:\\Windows\\System32",
		"AIEYRA_OS_OWNER_PORT=1111",
		"aieyra_os_owner_port=2222",
		"Aieyra_OS_Owner_Token=stale-mixed-case",
		"OTHER_VAR=keep",
	}
	got := Environment(base, 54321, "fresh-token")
	ownerCount := 0
	for _, entry := range got {
		key, _, _ := strings.Cut(entry, "=")
		if strings.HasPrefix(strings.ToUpper(key), "AIEYRA_OS_OWNER_") {
			ownerCount++
			if entry != "AIEYRA_OS_OWNER_PORT=54321" && entry != "AIEYRA_OS_OWNER_TOKEN=fresh-token" {
				t.Fatalf("stale case-variant owner env leaked: %q (all=%v)", entry, got)
			}
		}
	}
	if ownerCount != 2 {
		t.Fatalf("expected exactly 2 AIEYRA_OS_OWNER_* vars, got %d: %v", ownerCount, got)
	}
}

func TestOpenLeaseHandshakeRejectAndCloseLifecycle(t *testing.T) {
	port, token, closeLease, err := Open()
	if err != nil {
		t.Fatal(err)
	}
	defer closeLease()
	addr := fmt.Sprintf("127.0.0.1:%d", port)

	// Invalid token must be rejected without Ack.
	badConn, err := net.DialTimeout("tcp", addr, time.Second)
	if err != nil {
		t.Fatal(err)
	}
	_ = badConn.SetDeadline(time.Now().Add(time.Second))
	_, _ = badConn.Write([]byte("wrong-token\n"))
	line, readErr := bufio.NewReader(badConn).ReadString('\n')
	_ = badConn.Close()
	if readErr == nil || line == Ack {
		t.Fatalf("invalid token unexpectedly received Ack: line=%q err=%v", line, readErr)
	}

	// Valid token receives Ack and stays connected until lease closes.
	goodConn, err := net.DialTimeout("tcp", addr, time.Second)
	if err != nil {
		t.Fatal(err)
	}
	defer goodConn.Close()
	_ = goodConn.SetDeadline(time.Now().Add(time.Second))
	if _, err := goodConn.Write([]byte(token + "\n")); err != nil {
		t.Fatal(err)
	}
	ack, err := bufio.NewReader(goodConn).ReadString('\n')
	if err != nil || ack != Ack {
		t.Fatalf("valid token did not receive Ack: ack=%q err=%v", ack, err)
	}

	// Closing lease must terminate live peers immediately and be idempotent.
	closeLease()
	closeLease()
	_ = goodConn.SetReadDeadline(time.Now().Add(time.Second))
	buf := make([]byte, 16)
	if n, err := goodConn.Read(buf); err == nil {
		t.Fatalf("live peer remained open after lease closed (read %d bytes)", n)
	}
}
