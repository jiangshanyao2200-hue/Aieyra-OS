// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/videos/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: taskID; Hooks; Client; NewClient; Create; Status; request; DecodeTask; safeMediaURL; Download
// Impact: python -B scripts/code-atlas.py show API/videos/client.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Package videos implements the verified Muse JSON job protocol. Persistence,
// ownership, model selection and recovery belong to the calling host.
package videos

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/api/catalog"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

var (
	taskID                = regexp.MustCompile(`^task_[A-Za-z0-9_-]{1,155}$`)
	defaultVideoTransport = &http.Transport{
		Proxy:                 http.ProxyFromEnvironment,
		DialContext:           (&net.Dialer{Timeout: 30 * time.Second, KeepAlive: 30 * time.Second}).DialContext,
		ForceAttemptHTTP2:     true,
		MaxIdleConns:          32,
		MaxIdleConnsPerHost:   8,
		IdleConnTimeout:       90 * time.Second,
		TLSHandshakeTimeout:   15 * time.Second,
		ExpectContinueTimeout: 1 * time.Second,
	}
)

type Hooks struct {
	ProtocolModel    string
	BeforeSubmit     func() error
	PreserveResponse func([]byte) error
}

type Client struct {
	base, key string
	http      http.Client
}

func hasHeaderControlChars(v string) bool {
	for _, r := range v {
		if r < 0x20 || r == 0x7f {
			return true
		}
	}
	return false
}

func NewClient(base, key string, client *http.Client) (*Client, error) {
	if hasHeaderControlChars(key) {
		return nil, fmt.Errorf("视频接口密钥包含非法控制字符")
	}
	key = strings.TrimSpace(key)
	base = strings.TrimRight(strings.TrimSpace(base), "/")
	u, err := url.Parse(base)
	if err != nil || u.Hostname() == "" || (u.Scheme != "http" && u.Scheme != "https") || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Opaque != "" {
		return nil, fmt.Errorf("视频连接地址无效")
	}
	if catalog.MuseKind(base, "muse-video") != "video" {
		return nil, fmt.Errorf("当前连接尚无已验证的Muse视频协议")
	}
	c := &Client{base: base, key: key, http: http.Client{
		Timeout:   60 * time.Second,
		Transport: defaultVideoTransport,
	}}
	if client != nil {
		c.http = *client
	}
	if c.http.Timeout == 0 {
		c.http.Timeout = 60 * time.Second
	}
	c.http.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	return c, nil
}

// Create makes exactly one HTTP attempt. BeforeSubmit must durably record an
// unknown paid submission; the upstream does not deduplicate request IDs.
func (c *Client) Create(ctx context.Context, input protocol.VideoRequest, hooks Hooks) (protocol.VideoTask, error) {
	if err := input.Validate(); err != nil {
		return protocol.VideoTask{}, err
	}
	kind := catalog.MuseKind(c.base, input.Model)
	if kind == "" {
		kind = catalog.MuseKind(c.base, hooks.ProtocolModel)
	}
	if kind != "video" || hooks.BeforeSubmit == nil || hooks.PreserveResponse == nil {
		return protocol.VideoTask{}, fmt.Errorf("视频提交缺少已验证模型或持久回执边界")
	}
	body, err := json.Marshal(struct {
		protocol.VideoRequest
		Seconds string `json:"seconds"`
	}{input, strconv.Itoa(input.Duration)})
	if err != nil {
		return protocol.VideoTask{}, err
	}
	task, err := c.request(ctx, http.MethodPost, c.base+"/videos", body, "", hooks)
	if err == nil && task.Model != "" && task.Model != input.Model {
		return protocol.VideoTask{}, &protocol.VideoProviderError{Message: "视频回执模型不匹配，保留原回执，禁止重投", Unknown: true}
	}
	return task, err
}

// Status always uses the original base and public ID. It never substitutes an
// upstream ID, adds administrator channel headers, or creates another job.
func (c *Client) Status(ctx context.Context, id string, preserve func([]byte) error) (protocol.VideoTask, error) {
	if !taskID.MatchString(id) {
		return protocol.VideoTask{}, fmt.Errorf("视频任务ID无效")
	}
	return c.request(ctx, http.MethodGet, c.base+"/videos/"+id, nil, id, Hooks{PreserveResponse: preserve})
}

func (c *Client) request(ctx context.Context, method, endpoint string, body []byte, expected string, hooks Hooks) (protocol.VideoTask, error) {
	if hasHeaderControlChars(c.key) {
		return protocol.VideoTask{}, fmt.Errorf("视频接口密钥包含非法控制字符")
	}
	req, err := http.NewRequestWithContext(ctx, method, endpoint, bytes.NewReader(body))
	if err != nil {
		return protocol.VideoTask{}, err
	}
	if c.key != "" {
		req.Header.Set("Authorization", "Bearer "+c.key)
	}
	if method == http.MethodPost {
		req.Header.Set("Content-Type", "application/json")
	}
	if err = ctx.Err(); err != nil {
		return protocol.VideoTask{}, err
	}
	if hooks.BeforeSubmit != nil {
		if err = hooks.BeforeSubmit(); err != nil {
			return protocol.VideoTask{}, err
		}
	}
	unknown := method == http.MethodPost
	failure := func(message string) (protocol.VideoTask, error) {
		return protocol.VideoTask{}, &protocol.VideoProviderError{Message: message, Unknown: unknown}
	}
	response, err := c.http.Do(req)
	if err != nil {
		return failure("视频请求未取得完整回执；保留原任务，不能重新提交")
	}
	defer response.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(response.Body, (1<<20)+1))
	if err != nil || len(raw) > 1<<20 {
		return failure("视频响应未完整接收；不能重新提交")
	}
	if hooks.PreserveResponse != nil {
		if err = hooks.PreserveResponse(raw); err != nil {
			return failure("视频回执保存失败；不能重新提交")
		}
	}
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		// Even a failed response is preserved before classification. A 5xx
		// may follow upstream acceptance; its body can be useful for recovery.
		unknown = unknown && (response.StatusCode >= 500 || response.StatusCode == 408 || response.StatusCode >= 300 && response.StatusCode < 400)
		return failure(fmt.Sprintf("视频接口返回HTTP %d；原任务ID保留", response.StatusCode))
	}
	task, err := DecodeTask(raw, expected)
	if err != nil {
		return failure(err.Error())
	}
	return task, nil
}

// DecodeTask can recover a captured paid response without any network request.
func DecodeTask(raw []byte, expected string) (protocol.VideoTask, error) {
	var wire struct {
		ID, Model, Status, URL  string
		TaskID                  string `json:"task_id"`
		Progress                *int
		Video, Result, Metadata struct{ URL string }
	}
	// task_id needs its wire spelling; fields such as signed URLs stay private
	// in the caller's receipt and must be omitted from model-facing summaries.
	if len(raw) > 1<<20 || json.Unmarshal(raw, &wire) != nil {
		return protocol.VideoTask{}, fmt.Errorf("视频回执格式无效，保留原回执")
	}
	if wire.ID == "" {
		wire.ID = wire.TaskID
	}
	if !taskID.MatchString(wire.ID) || wire.TaskID != "" && wire.TaskID != wire.ID || expected != "" && wire.ID != expected {
		return protocol.VideoTask{}, fmt.Errorf("视频回执任务身份不匹配，保留原回执")
	}
	if wire.Status == "in_progress" {
		wire.Status = "processing"
	}
	switch wire.Status {
	case "queued", "processing", "completed", "failed":
	default:
		return protocol.VideoTask{}, fmt.Errorf("视频任务状态尚未识别，保留原回执")
	}
	if wire.Progress != nil && (*wire.Progress < 0 || *wire.Progress > 100) {
		wire.Progress = nil
	}
	media := wire.URL
	if media == "" {
		media = wire.Video.URL
	}
	if media == "" {
		media = wire.Result.URL
	}
	if media == "" {
		media = wire.Metadata.URL
	}
	if media != "" && !safeMediaURL(media) {
		return protocol.VideoTask{}, fmt.Errorf("视频下载地址无效，保留原回执")
	}
	return protocol.VideoTask{ID: wire.ID, Model: wire.Model, State: wire.Status, Progress: wire.Progress, URL: media}, nil
}

var disallowedMediaPrefixes = []netip.Prefix{
	netip.MustParsePrefix("0.0.0.0/8"),
	netip.MustParsePrefix("100.64.0.0/10"),
	netip.MustParsePrefix("192.0.0.0/24"),
	netip.MustParsePrefix("192.0.2.0/24"),
	netip.MustParsePrefix("192.88.99.0/24"),
	netip.MustParsePrefix("198.18.0.0/15"),
	netip.MustParsePrefix("198.51.100.0/24"),
	netip.MustParsePrefix("203.0.113.0/24"),
	netip.MustParsePrefix("240.0.0.0/4"),
	netip.MustParsePrefix("255.255.255.255/32"),
	netip.MustParsePrefix("100::/64"),
	netip.MustParsePrefix("2001::/32"),
	netip.MustParsePrefix("2001:2::/48"),
	netip.MustParsePrefix("2001:10::/28"),
	netip.MustParsePrefix("2001:20::/28"),
	netip.MustParsePrefix("2001:db8::/32"),
	netip.MustParsePrefix("2002::/16"),
	netip.MustParsePrefix("64:ff9b::/96"),
	netip.MustParsePrefix("64:ff9b:1::/48"),
	netip.MustParsePrefix("::ffff:0:0:0/96"),
}

func isDisallowedMediaIP(ip netip.Addr) bool {
	if !ip.IsValid() || ip.Zone() != "" {
		return true
	}
	ip = ip.Unmap()
	if !ip.IsGlobalUnicast() || ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsMulticast() || ip.IsUnspecified() {
		return true
	}
	for _, prefix := range disallowedMediaPrefixes {
		if prefix.Contains(ip) {
			return true
		}
	}
	return false
}

func isBlockedMediaHost(hostname string) bool {
	h := strings.TrimSuffix(strings.ToLower(strings.TrimSpace(hostname)), ".")
	if h == "" || h == "localhost" || strings.HasSuffix(h, ".localhost") || strings.HasSuffix(h, ".local") || strings.HasSuffix(h, ".internal") {
		return true
	}
	if ip, err := netip.ParseAddr(h); err == nil {
		return isDisallowedMediaIP(ip)
	}
	return false
}

func safeMediaURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil || u.Opaque != "" || u.Fragment != "" || len(raw) > 16384 {
		return false
	}
	return !isBlockedMediaHost(u.Hostname())
}

type guardedMediaRoundTripper struct {
	base http.RoundTripper
}

func (g guardedMediaRoundTripper) RoundTrip(req *http.Request) (*http.Response, error) {
	if g.base == nil || req == nil || req.URL == nil || !safeMediaURL(req.URL.String()) {
		return nil, fmt.Errorf("拒绝访问内网或本机媒体地址")
	}
	return g.base.RoundTrip(req)
}

func unwrapHTTPTransport(rt http.RoundTripper) (*http.Transport, bool) {
	cur := rt
	for i := 0; i < 8 && cur != nil; i++ {
		if tr, ok := cur.(*http.Transport); ok {
			return tr, true
		}
		u, ok := cur.(interface{ Unwrap() http.RoundTripper })
		if !ok {
			return nil, false
		}
		cur = u.Unwrap()
	}
	return nil, false
}

func safeMediaTransport(base http.RoundTripper) http.RoundTripper {
	var tr *http.Transport
	if base != nil {
		if unwrapped, ok := unwrapHTTPTransport(base); ok {
			tr = unwrapped.Clone()
		} else {
			return guardedMediaRoundTripper{base: base}
		}
	} else if def, ok := http.DefaultTransport.(*http.Transport); ok {
		tr = def.Clone()
	} else {
		tr = &http.Transport{}
	}
	// Clear any caller-supplied direct/TLS dialers and env proxies so downloads
	// cannot bypass the SSRF-guarded DialContext below, and disable keep-alives
	// so per-download transports do not leak idle sockets.
	tr.Proxy = nil
	tr.DisableKeepAlives = true
	tr.Dial = nil
	tr.DialTLS = nil
	tr.DialTLSContext = nil
	dialer := &net.Dialer{Timeout: 30 * time.Second, KeepAlive: 30 * time.Second}
	tr.DialContext = func(ctx context.Context, network, addr string) (net.Conn, error) {
		host, port, err := net.SplitHostPort(addr)
		if err != nil {
			return nil, fmt.Errorf("视频下载地址主机无效")
		}
		if isBlockedMediaHost(host) {
			return nil, fmt.Errorf("拒绝访问内网或本机媒体地址")
		}
		if ip, parseErr := netip.ParseAddr(host); parseErr == nil {
			if isDisallowedMediaIP(ip) {
				return nil, fmt.Errorf("拒绝访问内网或本机媒体地址")
			}
			return dialer.DialContext(ctx, network, net.JoinHostPort(ip.Unmap().String(), port))
		}
		ips, err := net.DefaultResolver.LookupNetIP(ctx, "ip", host)
		if err != nil || len(ips) == 0 {
			return nil, fmt.Errorf("视频媒体地址解析失败")
		}
		for _, ip := range ips {
			if isDisallowedMediaIP(ip) {
				return nil, fmt.Errorf("拒绝访问解析到内网或本机的媒体地址")
			}
		}
		var lastErr error
		for _, ip := range ips {
			conn, dialErr := dialer.DialContext(ctx, network, net.JoinHostPort(ip.Unmap().String(), port))
			if dialErr == nil {
				return conn, nil
			}
			lastErr = dialErr
		}
		return nil, lastErr
	}
	return tr
}

// Download uses only a completed job's URL. No bearer, cookie jar or provider
// headers follow the media URL or redirects. No unimplemented /content route
// or cancellation request is synthesized.
func (c *Client) Download(ctx context.Context, task protocol.VideoTask, dst io.Writer) (int64, error) {
	if task.State != "completed" || !taskID.MatchString(task.ID) || !safeMediaURL(task.URL) || dst == nil {
		return 0, fmt.Errorf("视频尚无可下载的完成回执")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, task.URL, nil)
	if err != nil {
		return 0, err
	}
	download := c.http
	download.Jar = nil
	download.Timeout = 3 * time.Minute
	download.Transport = safeMediaTransport(download.Transport)
	if closer, ok := download.Transport.(interface{ CloseIdleConnections() }); ok {
		defer closer.CloseIdleConnections()
	}
	download.CheckRedirect = func(next *http.Request, via []*http.Request) error {
		if len(via) >= 5 || !safeMediaURL(next.URL.String()) {
			return fmt.Errorf("视频下载重定向无效")
		}
		next.Header = http.Header{}
		return nil
	}
	response, err := download.Do(req)
	if err != nil {
		return 0, fmt.Errorf("视频下载未完成，仍可查询和下载原任务")
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK || response.ContentLength > protocol.GeneratedVideoByteLimit {
		return 0, fmt.Errorf("视频下载HTTP状态或大小无效，原任务保留")
	}
	n, err := io.Copy(dst, io.LimitReader(response.Body, protocol.GeneratedVideoByteLimit+1))
	if err != nil || n > protocol.GeneratedVideoByteLimit || n == 0 || (response.ContentLength > 0 && n != response.ContentLength) {
		return n, fmt.Errorf("视频下载不完整或超过256MiB，原任务保留")
	}
	return n, nil
}
