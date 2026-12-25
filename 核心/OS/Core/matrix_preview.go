package CORE

// A single user-published snapshot is shared across the preview tab and the
// assigned members. No file traversal, project mount or host-wide file server.
import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

type matrixPreview struct {
	server  *http.Server
	URL     string
	SHA     string
	expires time.Time
	lock    sync.Mutex
	timer   *time.Timer
	closed  bool
}

func (v *matrixPreview) close() {
	if v == nil {
		return
	}
	v.lock.Lock()
	defer v.lock.Unlock()
	if v.closed {
		return
	}
	v.closed = true
	v.timer.Stop()
	_ = v.server.Close()
}
func (v *matrixPreview) info() map[string]any {
	if v == nil {
		return nil
	}
	v.lock.Lock()
	defer v.lock.Unlock()
	if v.closed || time.Now().After(v.expires) {
		return nil
	}
	return map[string]any{"url": v.URL, "sha256": v.SHA, "expires": v.expires.UTC().Format(time.RFC3339Nano)}
}
func (m *matrixComputer) sharePreview(ctx context.Context, p *matrixProject) (any, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	file := filepath.Join(m.projectPath(p), "output", "index.html")
	real, err := filepath.EvalSymlinks(file)
	if err != nil || !sameMatrixDir(file, real) {
		return nil, errors.New("请先把独立的 index.html 保存到项目输出目录，不能使用链接")
	}
	f, err := os.Open(file)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() || info.Size() > 2<<20 {
		return nil, errors.New("预览仅支持 2 MiB 以内的 HTML 文件")
	}
	b, err := io.ReadAll(io.LimitReader(f, (2<<20)+1))
	if err != nil || int64(len(b)) != info.Size() {
		return nil, errors.New("文件已改变，请重试")
	}
	ln, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		return nil, fmt.Errorf("本机预览端口不可用。%w", err)
	}
	path := "/" + matrixToken() + "/index.html"
	addr := ln.Addr().String()
	ttl := 5 * time.Minute
	v := &matrixPreview{URL: "http://" + addr + path, SHA: matrixSHA(b), expires: time.Now().Add(ttl)}
	v.server = &http.Server{ReadHeaderTimeout: 4 * time.Second, WriteTimeout: 12 * time.Second, IdleTimeout: 10 * time.Second, MaxHeaderBytes: 8192, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr || r.URL.Path != path || r.Method != http.MethodGet || time.Now().After(v.expires) {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "private, no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Security-Policy", "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
		_, _ = w.Write(b)
	})}
	if m.previews == nil {
		m.previews = map[string]*matrixPreview{}
	}
	m.previews[p.Owner].close()
	m.previews[p.Owner] = v
	v.timer = time.AfterFunc(ttl, v.close)
	go func() { _ = v.server.Serve(ln) }()
	return v.info(), nil
}
