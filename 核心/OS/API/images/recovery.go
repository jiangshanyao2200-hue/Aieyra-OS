// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/images/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: PaidResponseByteLimit; paidResponse; Recovery; readPaidResponse; receiptUsage; ReceiptUsage; Recover
// Impact: python -B scripts/code-atlas.py show API/images/recovery.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package images

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/api/catalog"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

const PaidResponseByteLimit = ((protocol.GeneratedImageByteLimit+2)/3)*4 + 65536

type paidResponse struct {
	Usage json.RawMessage `json:"usage"`
	Data  []struct {
		Base64 string `json:"b64_json"`
		URL    string `json:"url"`
	} `json:"data"`
}

// Recovery only reads a paid response and, when explicitly admitted, downloads
// its existing image. It never submits an image generation/edit request.
type Recovery struct {
	BaseURL, Model string
	ProtocolModel  string
	Client         *http.Client
	Inspect        func([]byte) (string, error)
	BeforeDownload func() error
	Usage          func(protocol.ImageUsage)
}

func readPaidResponse(data []byte) (paidResponse, error) {
	var reply paidResponse
	if len(data) > PaidResponseByteLimit || json.Unmarshal(data, &reply) != nil {
		return reply, &protocol.ImageProviderError{Message: "图片接口响应异常，原回执保留，结果待核对", Unknown: true}
	}
	return reply, nil
}

func receiptUsage(raw json.RawMessage, baseURL, model, protocolModel string) *protocol.ImageUsage {
	u, err := url.Parse(baseURL)
	if err != nil || u.Hostname() == "" || (u.Scheme != "http" && u.Scheme != "https") || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Opaque != "" || strings.TrimSpace(model) == "" || catalog.MuseKind(baseURL, model) != "" || catalog.MuseKind(baseURL, protocolModel) == "image" {
		return nil
	}
	return ParseUsage(raw)
}

// ReceiptUsage allows accounting-only recovery after the original image has
// already been saved. Unknown origins and Muse gateway estimates stay unknown.
func ReceiptUsage(data []byte, baseURL, model string) *protocol.ImageUsage {
	reply, err := readPaidResponse(data)
	if err != nil {
		return nil
	}
	return receiptUsage(reply.Usage, baseURL, model, "")
}

var disallowedImagePrefixes = []netip.Prefix{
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

func isDisallowedImageIP(ip netip.Addr) bool {
	if !ip.IsValid() || ip.Zone() != "" {
		return true
	}
	ip = ip.Unmap()
	if !ip.IsGlobalUnicast() || ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsMulticast() || ip.IsUnspecified() {
		return true
	}
	for _, prefix := range disallowedImagePrefixes {
		if prefix.Contains(ip) {
			return true
		}
	}
	return false
}

type guardedImageRoundTripper struct {
	base        http.RoundTripper
	allowedHost string
}

func (g guardedImageRoundTripper) RoundTrip(req *http.Request) (*http.Response, error) {
	if g.base == nil || req == nil || req.URL == nil || req.URL.User != nil || req.URL.Opaque != "" || req.URL.Fragment != "" {
		return nil, fmt.Errorf("拒绝访问内网或本机图片地址")
	}
	sameOriginHTTP := req.URL.Scheme == "http" && g.allowedHost != "" && strings.EqualFold(req.URL.Host, g.allowedHost)
	if (req.URL.Scheme != "https" && !sameOriginHTTP) || isBlockedImageHost(req.URL.Host, req.URL.Hostname(), g.allowedHost) {
		return nil, fmt.Errorf("拒绝访问内网或本机图片地址")
	}
	return g.base.RoundTrip(req)
}

func unwrapImageHTTPTransport(rt http.RoundTripper) (*http.Transport, bool) {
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

func isBlockedImageHost(linkHost, hostname, allowedHost string) bool {
	if allowedHost != "" && strings.EqualFold(linkHost, allowedHost) {
		return false
	}
	h := strings.TrimSuffix(strings.ToLower(strings.TrimSpace(hostname)), ".")
	if h == "" || h == "localhost" || strings.HasSuffix(h, ".localhost") || strings.HasSuffix(h, ".local") || strings.HasSuffix(h, ".internal") {
		return true
	}
	if ip, err := netip.ParseAddr(h); err == nil {
		return isDisallowedImageIP(ip)
	}
	return false
}

func isExplicitLocalOriginHost(allowedHost string) bool {
	if allowedHost == "" {
		return false
	}
	h := allowedHost
	if host, _, err := net.SplitHostPort(allowedHost); err == nil {
		h = host
	}
	h = strings.TrimSuffix(strings.ToLower(strings.TrimSpace(strings.Trim(h, "[]"))), ".")
	if h == "localhost" || strings.HasSuffix(h, ".localhost") {
		return true
	}
	if ip, err := netip.ParseAddr(h); err == nil {
		return isDisallowedImageIP(ip)
	}
	return false
}

func safeImageTransport(base http.RoundTripper, allowedHost string) http.RoundTripper {
	var tr *http.Transport
	if base != nil {
		if unwrapped, ok := unwrapImageHTTPTransport(base); ok {
			tr = unwrapped.Clone()
		} else {
			return guardedImageRoundTripper{base: base, allowedHost: allowedHost}
		}
	} else if def, ok := http.DefaultTransport.(*http.Transport); ok {
		tr = def.Clone()
	} else {
		tr = &http.Transport{}
	}
	tr.Proxy = nil
	tr.DisableKeepAlives = true
	tr.Dial = nil
	tr.DialTLS = nil
	tr.DialTLSContext = nil
	dialer := &net.Dialer{Timeout: 30 * time.Second, KeepAlive: 30 * time.Second}
	allowLocalOrigin := isExplicitLocalOriginHost(allowedHost)
	tr.DialContext = func(ctx context.Context, network, addr string) (net.Conn, error) {
		host, port, err := net.SplitHostPort(addr)
		if err != nil {
			return nil, fmt.Errorf("图片下载地址主机无效")
		}
		// Only bypass private/loopback IP checks when the caller explicitly
		// configured a local/IP origin (e.g., local test server). Public domain
		// origins must still pass DNS resolution checks to prevent DNS rebinding.
		if allowLocalOrigin {
			if strings.EqualFold(addr, allowedHost) {
				return dialer.DialContext(ctx, network, addr)
			}
			if _, _, splitErr := net.SplitHostPort(allowedHost); splitErr != nil {
				normAllowed := strings.Trim(allowedHost, "[]")
				if strings.EqualFold(host, normAllowed) && (port == "443" || port == "80") {
					return dialer.DialContext(ctx, network, addr)
				}
			}
		}
		if isBlockedImageHost(addr, host, "") {
			return nil, fmt.Errorf("拒绝访问内网或本机图片地址")
		}
		if ip, parseErr := netip.ParseAddr(host); parseErr == nil {
			if isDisallowedImageIP(ip) {
				return nil, fmt.Errorf("拒绝访问内网或本机图片地址")
			}
			return dialer.DialContext(ctx, network, net.JoinHostPort(ip.Unmap().String(), port))
		}
		ips, err := net.DefaultResolver.LookupNetIP(ctx, "ip", host)
		if err != nil || len(ips) == 0 {
			return nil, fmt.Errorf("图片地址解析失败")
		}
		for _, ip := range ips {
			if isDisallowedImageIP(ip) {
				return nil, fmt.Errorf("拒绝访问解析到内网或本机的图片地址")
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

func Recover(ctx context.Context, data []byte, options Recovery) ([]byte, error) {
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if options.Inspect == nil {
		return nil, fmt.Errorf("image output validator is required")
	}
	reply, err := readPaidResponse(data)
	if err != nil {
		return nil, err
	}
	if usage := receiptUsage(reply.Usage, options.BaseURL, options.Model, options.ProtocolModel); usage != nil && options.Usage != nil {
		options.Usage(*usage)
	}
	unknown := func(message string) ([]byte, error) {
		return nil, &protocol.ImageProviderError{Message: message, Unknown: true}
	}
	if len(reply.Data) != 1 {
		return unknown("图片接口响应异常，结果待核对")
	}
	var decoded []byte
	if reply.Data[0].Base64 != "" {
		decoded, err = base64.StdEncoding.Strict().DecodeString(reply.Data[0].Base64)
	} else if reply.Data[0].URL != "" {
		origin, e := url.Parse(options.BaseURL)
		if e != nil || origin.Hostname() == "" || origin.User != nil || origin.Opaque != "" || origin.RawQuery != "" || origin.Fragment != "" || (origin.Scheme != "http" && origin.Scheme != "https") {
			return unknown("无法确认原图片连接，未下载；原回执保留")
		}
		link, e := url.Parse(reply.Data[0].URL)
		sameOriginHTTP := origin.Scheme == "http" && link != nil && link.Scheme == "http" && strings.EqualFold(link.Host, origin.Host)
		if e != nil || link.User != nil || link.Opaque != "" || link.Fragment != "" || link.Hostname() == "" || (link.Scheme != "https" && !sameOriginHTTP) || isBlockedImageHost(link.Host, link.Hostname(), origin.Host) {
			return unknown("图片下载地址无效，结果待核对")
		}
		if options.BeforeDownload == nil {
			return unknown("原图片下载尚未授权，原回执保留")
		}
		if err := options.BeforeDownload(); err != nil {
			return nil, err
		}
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		download, e := http.NewRequestWithContext(ctx, http.MethodGet, link.String(), nil)
		if e != nil {
			return unknown("图片下载地址无效")
		}
		client := http.Client{Timeout: 5 * time.Minute}
		if options.Client != nil {
			client = *options.Client
		}
		if client.Timeout == 0 {
			client.Timeout = 5 * time.Minute
		}
		client.Jar = nil
		client.Transport = safeImageTransport(client.Transport, origin.Host)
		if closer, ok := client.Transport.(interface{ CloseIdleConnections() }); ok {
			defer closer.CloseIdleConnections()
		}
		client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
		response, e := client.Do(download)
		if e != nil {
			return unknown("图片已生成但下载中断，请勿重复生成")
		}
		defer response.Body.Close()
		if response.StatusCode != http.StatusOK {
			return unknown("图片已生成但下载失败，请勿重复生成")
		}
		decoded, err = io.ReadAll(io.LimitReader(response.Body, protocol.GeneratedImageByteLimit+1))
	} else {
		return unknown("图片接口未返回图片，结果待核对")
	}
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if err != nil || len(decoded) > protocol.GeneratedImageByteLimit {
		return unknown("返回图片未完整接收或超过 32 MiB，结果待核对")
	}
	if _, err := options.Inspect(decoded); err != nil {
		return unknown("返回图片损坏，结果待核对")
	}
	return decoded, nil
}
