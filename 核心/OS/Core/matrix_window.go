// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: MatrixWindow; TaskWindow; Open; Hide; commandLocked; Close
// Impact: python -B scripts/code-atlas.py show Core/matrix_window.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bufio"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/aieyra/aieyra-os/CORE/platform"
)

const (
	matrixWindowLineLimit    = 4096
	matrixWindowHelloTimeout = 500 * time.Millisecond
	matrixWindowMaxPending   = 8
)

func readMatrixWindowLine(reader *bufio.Reader) (string, error) {
	raw, err := reader.ReadSlice('\n')
	if err != nil {
		return "", err
	}
	return string(raw), nil
}

func acceptMatrixWindowBridge(listener net.Listener, token string, deadline time.Time) (net.Conn, *bufio.Reader, error) {
	tcp, _ := listener.(*net.TCPListener)
	type authedBridge struct {
		conn   net.Conn
		reader *bufio.Reader
	}
	authed := make(chan authedBridge, 1)
	stop := make(chan struct{})
	defer close(stop)
	slots := make(chan struct{}, matrixWindowMaxPending)
	var sawPeer atomic.Bool

	go func() {
		for {
			if time.Now().After(deadline) {
				return
			}
			if tcp != nil {
				_ = tcp.SetDeadline(deadline)
			}
			connection, err := listener.Accept()
			if err != nil {
				return
			}
			sawPeer.Store(true)
			select {
			case <-stop:
				_ = connection.Close()
				return
			case slots <- struct{}{}:
			default:
				_ = connection.Close()
				continue
			}
			go func(c net.Conn) {
				defer func() { <-slots }()
				peerDeadline := time.Now().Add(matrixWindowHelloTimeout)
				if peerDeadline.After(deadline) {
					peerDeadline = deadline
				}
				_ = c.SetDeadline(peerDeadline)
				reader := bufio.NewReaderSize(c, matrixWindowLineLimit)
				line, err := readMatrixWindowLine(reader)
				var hello struct {
					Token string `json:"token"`
				}
				if err != nil || json.Unmarshal([]byte(line), &hello) != nil || subtle.ConstantTimeCompare([]byte(hello.Token), []byte(token)) != 1 {
					_ = c.Close()
					return
				}
				select {
				case authed <- authedBridge{conn: c, reader: reader}:
				case <-stop:
					_ = c.Close()
				}
			}(connection)
		}
	}()

	wait := time.Until(deadline)
	if wait < 0 {
		wait = 0
	}
	timer := time.NewTimer(wait)
	defer timer.Stop()
	select {
	case res := <-authed:
		return res.conn, res.reader, nil
	case <-timer.C:
		if tcp != nil {
			_ = tcp.SetDeadline(time.Now())
		}
		if sawPeer.Load() {
			return nil, nil, fmt.Errorf("task window bridge identity mismatch")
		}
		return nil, nil, fmt.Errorf("task window bridge did not connect")
	}
}

type MatrixWindow struct {
	mu            sync.Mutex
	config, file  string
	task, session string
	cmd           *exec.Cmd
	connection    net.Conn
	reader        *bufio.Reader
	opening       bool
	openDone      chan struct{}
	closed        bool
	done          chan struct{}
}

func (c *MatrixControl) TaskWindow() *MatrixWindow {
	return &MatrixWindow{config: c.manager.config, file: c.file}
}
func (w *MatrixWindow) Open(presentation ...string) error {
	mode := "display"
	if len(presentation) > 0 {
		mode = presentation[0]
	}
	if mode != "display" && mode != "interactive" {
		return fmt.Errorf("presentation must be display or interactive")
	}
	var configPath, discoveryFile, taskID, sessionID string
	var openDone chan struct{}
	for {
		w.mu.Lock()
		if w.closed {
			w.mu.Unlock()
			return fmt.Errorf("task window service is closed")
		}
		if w.cmd != nil {
			if len(presentation) == 0 {
				mode = ""
			}
			err := w.commandLocked("show", mode)
			w.mu.Unlock()
			return err
		}
		if w.opening {
			waitCh := w.openDone
			w.mu.Unlock()
			<-waitCh
			continue
		}
		w.opening = true
		openDone = make(chan struct{})
		w.openDone = openDone
		configPath, discoveryFile, taskID, sessionID = w.config, w.file, w.task, w.session
		w.mu.Unlock()
		break
	}
	finishedOpening := false
	finishOpen := func() {
		if !finishedOpening {
			finishedOpening = true
			w.mu.Lock()
			w.opening = false
			if w.openDone == openDone {
				w.openDone = nil
			}
			w.mu.Unlock()
			close(openDone)
		}
	}
	defer finishOpen()

	root := os.Getenv("AIEYRA_ROOT")
	if root == "" {
		exe, _ := os.Executable()
		root = filepath.Dir(exe)
	}
	script := filepath.Join(root, "Client/Desktop", "src", "matrix-window.cjs")
	if _, err := os.Stat(script); err != nil {
		return fmt.Errorf("task window runtime is unavailable")
	}
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return err
	}
	defer listener.Close()
	var secret [32]byte
	if _, err = rand.Read(secret[:]); err != nil {
		return err
	}
	token := hex.EncodeToString(secret[:])
	// Chromium opens its data directory before the socket can deliver a first
	// line. Pass the owner in the child environment, then bind it again on the
	// private connection. Do not put a path or bridge secret on the command line.
	bridge, err := json.Marshal(map[string]any{
		"port": listener.Addr().(*net.TCPAddr).Port, "token": token,
		"config": configPath, "task_id": taskID, "session_id": sessionID,
	})
	if err != nil {
		return fmt.Errorf("task window configuration unavailable")
	}
	cmd := exec.Command(platform.ElectronPath(root), script)
	for _, v := range os.Environ() {
		key, _, _ := strings.Cut(v, "=")
		if !strings.EqualFold(key, "ELECTRON_RUN_AS_NODE") && !strings.EqualFold(key, "AIEYRA_MATRIX_WINDOW_BRIDGE") {
			cmd.Env = append(cmd.Env, v)
		}
	}
	cmd.Env = append(cmd.Env, "AIEYRA_MATRIX_WINDOW_BRIDGE="+string(bridge))
	// Electron GUI 的 stdin/stdout 在此环境不可靠；只用带随机身份的回环握手。
	if err = cmd.Start(); err != nil {
		return fmt.Errorf("task window failed to start")
	}
	failed := true
	defer func() {
		if failed {
			_ = cmd.Process.Kill()
			_ = cmd.Wait()
		}
	}()
	deadline := time.Now().Add(12 * time.Second)
	connection, reader, err := acceptMatrixWindowBridge(listener, token, deadline)
	if err != nil {
		return err
	}
	defer func() {
		if failed {
			connection.Close()
		}
	}()
	_ = connection.SetDeadline(time.Now().Add(12 * time.Second))
	if err = json.NewEncoder(connection).Encode(map[string]string{"discovery": discoveryFile, "config": configPath, "presentation": mode, "task_id": taskID, "session_id": sessionID}); err != nil {
		return fmt.Errorf("task window bridge failed")
	}
	line, err := readMatrixWindowLine(reader)
	var reply struct {
		Ready bool `json:"ready"`
	}
	if err != nil || json.Unmarshal([]byte(line), &reply) != nil || !reply.Ready {
		return fmt.Errorf("task window did not become ready; check the Desktop runtime")
	}
	_ = connection.SetDeadline(time.Time{})
	w.mu.Lock()
	if w.closed {
		w.opening = false
		if w.openDone == openDone {
			w.openDone = nil
		}
		w.mu.Unlock()
		finishedOpening = true
		close(openDone)
		return fmt.Errorf("task window service is closed")
	}
	w.cmd, w.connection = cmd, connection
	w.reader = reader
	done := make(chan struct{})
	w.done = done
	w.opening = false
	if w.openDone == openDone {
		w.openDone = nil
	}
	w.mu.Unlock()
	finishedOpening = true
	close(openDone)
	failed = false
	go func() {
		defer close(done)
		_ = cmd.Wait()
		_ = connection.Close()
		w.mu.Lock()
		if w.cmd == cmd {
			w.cmd = nil
			w.connection = nil
		}
		w.mu.Unlock()
	}()
	return nil
}

// Hide保留任务与宿主；再次Open恢复展示，Close仅供整个会话退出。
func (w *MatrixWindow) Hide() error {
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.closed {
		return fmt.Errorf("task window service is closed")
	}
	if w.cmd == nil {
		return nil
	}
	return w.commandLocked("hide", "")
}
func (w *MatrixWindow) commandLocked(action, mode string) error {
	connection := w.connection
	if connection == nil || w.reader == nil {
		return fmt.Errorf("task window bridge unavailable")
	}
	_ = connection.SetDeadline(time.Now().Add(5 * time.Second))
	defer connection.SetDeadline(time.Time{})
	request := map[string]string{"action": action}
	if mode != "" {
		request["presentation"] = mode
	}
	err := json.NewEncoder(connection).Encode(request)
	var ack struct {
		Action       string `json:"action"`
		Presentation string `json:"presentation"`
	}
	if err == nil {
		var line string
		line, err = readMatrixWindowLine(w.reader)
		if err == nil && (json.Unmarshal([]byte(line), &ack) != nil || ack.Action != action || (mode != "" && ack.Presentation != mode)) {
			err = fmt.Errorf("unexpected window acknowledgement")
		}
	}
	if err != nil {
		// 超时后不复用流，避免迟到的ack被下一次调用误认。
		_ = connection.Close()
		if w.cmd != nil {
			_ = w.cmd.Process.Kill()
		}
		w.cmd, w.connection, w.reader = nil, nil, nil
		return fmt.Errorf("task window command was not acknowledged")
	}
	return nil
}
func (w *MatrixWindow) Close() {
	if w == nil {
		return
	}
	w.mu.Lock()
	w.closed = true
	done := w.done
	cmd := w.cmd
	if w.connection != nil {
		_ = w.connection.Close()
	}
	w.mu.Unlock()
	if done != nil {
		// 先让 Electron 经断开的父连接正常退出，释放 renderer 与 profile 锁。
		select {
		case <-done:
		case <-time.After(5 * time.Second):
			if cmd != nil {
				_ = cmd.Process.Kill()
			}
			<-done
		}
	}
}
