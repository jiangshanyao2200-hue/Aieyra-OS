package CORE

import (
	"encoding/json"
	"net"
	"testing"
	"time"
)

func TestStage134AcceptMatrixWindowBridgeResistsPreAuthSlowloris(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()

	token := "secret-stage134-token"
	type result struct {
		conn net.Conn
		err  error
	}
	resCh := make(chan result, 1)
	go func() {
		conn, _, err := acceptMatrixWindowBridge(ln, token, time.Now().Add(4*time.Second))
		resCh <- result{conn: conn, err: err}
	}()

	// Attacker opens 3 silent connections that never send a newline.
	var stalled []net.Conn
	for i := 0; i < 3; i++ {
		c, err := net.Dial("tcp", ln.Addr().String())
		if err != nil {
			t.Fatal(err)
		}
		stalled = append(stalled, c)
	}
	defer func() {
		for _, c := range stalled {
			_ = c.Close()
		}
	}()

	// Legitimate child connects and sends valid hello while stalled peers stay open.
	start := time.Now()
	legit, err := net.Dial("tcp", ln.Addr().String())
	if err != nil {
		t.Fatal(err)
	}
	defer legit.Close()
	if err := json.NewEncoder(legit).Encode(map[string]string{"token": token}); err != nil {
		t.Fatal(err)
	}

	select {
	case res := <-resCh:
		if res.err != nil {
			t.Fatalf("legitimate bridge blocked by slowloris peers: %v", res.err)
		}
		_ = res.conn.Close()
		if elapsed := time.Since(start); elapsed > 1500*time.Millisecond {
			t.Fatalf("bridge auth took too long under slowloris peers: %v", elapsed)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("acceptMatrixWindowBridge hung on slowloris peer")
	}
}
