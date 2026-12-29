// AI-CHAIN: os.matrix -> core.rpc | Keep the private guest alive only while it owns a running desktop container. | workspace | workspace.computer
package CORE

import (
	"context"
	"errors"
	"io"
	"os"
	"os/exec"
	"time"
)

// An engine started by systemd does not by itself keep this WSL session
// attached. The only lifetime signal is an open stdin pipe. No heartbeat,
// hidden terminal, credentials, user shell or global WSL setting is needed.
type matrixLifetime struct {
	input io.WriteCloser
	done  chan struct{}
	kill  func()
	grace time.Duration
}

func (l *matrixLifetime) alive() bool {
	if l == nil {
		return false
	}
	select {
	case <-l.done:
		return false
	default:
		return true
	}
}
func (m *matrixComputer) releaseGuest() {
	l := m.guest
	if l == nil {
		return
	}
	m.guest = nil
	if l.input != nil {
		_ = l.input.Close()
	}
	grace := l.grace
	if grace <= 0 {
		grace = 3 * time.Second
	}
	select {
	case <-l.done:
		return
	case <-time.After(grace):
	}
	if l.kill != nil {
		l.kill()
		select {
		case <-l.done:
		case <-time.After(2 * time.Second):
		}
	}
}
func (m *matrixComputer) needsGuest() bool {
	if m.closed {
		return false
	}
	for _, p := range m.state.Projects {
		if p.Backend == "debian" && p.Container != "" && p.Status == "运行中" {
			return true
		}
	}
	return false
}
func (m *matrixComputer) retainGuest(ctx context.Context) error {
	if !m.needsGuest() {
		m.releaseGuest()
		return nil
	}
	if m.guest.alive() {
		return nil
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	m.releaseGuest()
	if err := matrixRegistered(m.wslName(), m.distroDir()); err != nil {
		return err
	}
	args := m.wslCommand("/bin/sh", "-ec", `test "$(cat /etc/aieyra-matrix-owner)" = "$1"; printf 'ready'; exec /bin/cat >/dev/null`, "hold", m.state.ID)
	cmd := exec.Command(args[0], args[1:]...)
	hideModelWorker(cmd)
	pipe, err := cmd.StdinPipe()
	if err != nil {
		return err
	}
	outR, outW, err := os.Pipe()
	if err != nil {
		pipe.Close()
		return err
	}
	cmd.Stdout = outW
	if err = cmd.Start(); err != nil {
		pipe.Close()
		_ = outW.Close()
		_ = outR.Close()
		return err
	}
	_ = outW.Close()
	lease := &matrixLifetime{
		input: pipe,
		done:  make(chan struct{}),
		kill: func() {
			if cmd.Process != nil {
				_ = cmd.Process.Kill()
			}
			_ = outR.Close()
		},
	}
	m.guest = lease
	ready := make(chan bool, 1)
	go func() {
		defer close(lease.done)
		defer outR.Close()
		var buf [5]byte
		_, err := io.ReadFull(outR, buf[:])
		ready <- err == nil && string(buf[:]) == "ready"
		_, _ = io.Copy(io.Discard, outR)
		_ = cmd.Wait()
	}()
	select {
	case ok := <-ready:
		if ok && lease.alive() {
			return nil
		}
	case <-ctx.Done():
	case <-time.After(15 * time.Second):
	}
	m.releaseGuest()
	return errors.New("未能维持专用 Debian 的运行会话，请重新核验。成果已保留")
}
func (m *matrixComputer) saveProjectState(ctx context.Context) error {
	err := m.retainGuest(ctx)
	if saveErr := m.save(); saveErr != nil {
		return saveErr
	}
	return err
}
