//go:build windows

package host

import (
	"os"
	"os/exec"
	"testing"
	"time"
)

func TestManagedUpdateRecoveryReady(t *testing.T) {
	if mode := os.Getenv("AIEYRA_RECOVERY_TEST_CHILD"); mode != "" {
		switch mode {
		case "ready":
			_, _ = os.Stdout.Write([]byte{1})
		case "wrong":
			_, _ = os.Stdout.Write([]byte{0})
		case "silent":
			time.Sleep(15 * time.Second)
		}
		os.Exit(0)
	}
	for _, mode := range []string{"ready", "wrong", "early-exit", "silent"} {
		t.Run(mode, func(t *testing.T) {
			child := exec.Command(os.Args[0], "-test.run=^TestManagedUpdateRecoveryReady$")
			child.Env = append(os.Environ(), "AIEYRA_RECOVERY_TEST_CHILD="+mode)
			hideUpdateProcess(child)
			timeout := 5 * time.Second
			if mode == "silent" {
				timeout = 400 * time.Millisecond
			}
			err := startUpdateRecovery(child, timeout)
			if (err == nil) != (mode == "ready") {
				t.Fatalf("unexpected recovery acknowledgement: %v", err)
			}
			if err != nil && child.ProcessState == nil {
				t.Fatal("unconfirmed recovery helper was not reaped")
			}
		})
	}
}
