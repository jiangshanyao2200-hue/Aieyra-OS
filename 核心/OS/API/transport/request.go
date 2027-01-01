// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/transport/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: DeepSeekBaseURL; NormalizeBaseURL; Connection; Endpoint; NewRequest
// Impact: python -B scripts/code-atlas.py show API/transport/request.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package transport

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/textproto"
	"net/url"
	"regexp"
	"strings"

	"github.com/aieyra/aieyra-os/api/adapter"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

const DeepSeekBaseURL = "https://api.deepseek.com"

// NormalizeBaseURL accepts a complete OpenAI-compatible route pasted in the
// base field. Only DeepSeek's official /v1 alias can lose its version prefix.
func NormalizeBaseURL(raw string) string {
	base := strings.TrimRight(strings.TrimSpace(raw), "/")
	base = strings.TrimSuffix(base, "/chat/completions")
	base = strings.TrimSuffix(base, "/responses")
	if base == DeepSeekBaseURL+"/v1" {
		base = strings.TrimSuffix(base, "/v1")
	}
	return strings.TrimRight(base, "/")
}

// Connection is supplied by the host for one validated model profile.
// No configuration or credential files are read by transport.
type Connection struct {
	BaseURL, Protocol, Model, APIKey string
	Adapter                          *adapter.Definition
	EndpointPath                     string
}

var routePath = regexp.MustCompile(`^/?[a-zA-Z0-9_./:~-]+$`)
var httpHeaderToken = regexp.MustCompile(`^[!#$%&'*+\-.^_` + "`" + `|~0-9A-Za-z]+$`)

func isForbiddenAdapterHeader(canon string) bool {
	switch canon {
	case "Host", "Content-Length", "Transfer-Encoding", "Authorization", "X-Api-Key", "X-Goog-Api-Key":
		return true
	}
	return false
}

func (c Connection) Endpoint(stream bool) (string, error) {
	if hasControlChar(c.BaseURL) {
		return "", fmt.Errorf("模型基础地址无效")
	}
	trimmedBase := strings.TrimSpace(c.BaseURL)
	u, err := url.Parse(trimmedBase)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" || u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" || u.Opaque != "" {
		return "", fmt.Errorf("模型基础地址无效")
	}
	if c.EndpointPath == "" {
		if c.Protocol == protocol.ProtocolGoogle {
			cleanModel := strings.TrimPrefix(strings.TrimSpace(c.Model), "models/")
			if strings.EqualFold(u.Hostname(), "generativelanguage.googleapis.com") {
				cleanModel = strings.TrimPrefix(cleanModel, "google/")
			}
			if cleanModel == "" || cleanModel == "." || cleanModel == ".." || hasControlChar(cleanModel) || strings.ContainsAny(cleanModel, "\\?#") {
				return "", fmt.Errorf("模型标识无效")
			}
		}
		return Endpoint(trimmedBase, c.Protocol, c.Model, stream), nil
	}
	path := c.EndpointPath
	plain := strings.NewReplacer("{model}", "m", "{action}", "a").Replace(path)
	if len(path) > 512 || !routePath.MatchString(plain) || strings.HasPrefix(path, "//") || strings.Contains(path, "://") {
		return "", fmt.Errorf("模型请求路径无效")
	}
	for _, part := range strings.Split(plain, "/") {
		if part == "." || part == ".." {
			return "", fmt.Errorf("模型请求路径无效")
		}
	}
	model := c.Model
	if c.Protocol == protocol.ProtocolGoogle {
		model = strings.TrimPrefix(model, "models/")
	}
	if strings.Contains(path, "{model}") {
		if model == "" || model == "." || model == ".." || hasControlChar(model) {
			return "", fmt.Errorf("模型标识无效")
		}
	}
	action := "generateContent"
	if stream {
		action = "streamGenerateContent"
	}
	path = strings.NewReplacer("{model}", url.PathEscape(model), "{action}", action).Replace(path)
	for _, part := range strings.Split(strings.SplitN(path, "?", 2)[0], "/") {
		if part == "." || part == ".." {
			return "", fmt.Errorf("模型请求路径无效")
		}
	}
	base := strings.TrimRight(trimmedBase, "/") + "/"
	if strings.HasPrefix(path, "/") {
		base = u.Scheme + "://" + u.Host
	}
	if stream && c.Protocol == protocol.ProtocolGoogle && strings.HasSuffix(path, ":streamGenerateContent") {
		path += "?alt=sse"
	}
	return base + path, nil
}

func Endpoint(base, kind, model string, stream bool) string {
	switch kind {
	case protocol.ProtocolChat:
		return base + "/chat/completions"
	case protocol.ProtocolResponses:
		return base + "/responses"
	case protocol.ProtocolMessages:
		// An explicit endpoint path and a package's own route take precedence.
		switch base {
		case "https://api.deepseek.com", "https://api.deepseek.com/v1", "https://api.deepseek.com/anthropic":
			return "https://api.deepseek.com/anthropic/v1/messages"
		}
		return base + "/messages"
	case protocol.ProtocolGoogle:
		trimmedBase := strings.TrimRight(strings.TrimSpace(base), "/")
		cleanModel := strings.TrimPrefix(strings.TrimSpace(model), "models/")
		if u, err := url.Parse(trimmedBase); err == nil && strings.EqualFold(u.Hostname(), "generativelanguage.googleapis.com") {
			if strings.TrimRight(u.Path, "/") == "" {
				trimmedBase += "/v1beta"
			}
			cleanModel = strings.TrimPrefix(cleanModel, "google/")
		}
		endpoint := trimmedBase + "/models/" + url.PathEscape(cleanModel)
		if stream {
			return endpoint + ":streamGenerateContent?alt=sse"
		}
		return endpoint + ":generateContent"
	default:
		return ""
	}
}

// NewRequest serializes an already prepared body, adds protocol headers and
// keeps the caller's context. It performs no I/O and never retries a task.
func NewRequest(ctx context.Context, c Connection, body any, stream bool) (*http.Request, error) {
	endpoint, err := c.Endpoint(stream)
	if err != nil {
		return nil, err
	}
	if endpoint == "" {
		return nil, fmt.Errorf("unsupported model protocol: %s", c.Protocol)
	}
	var data []byte
	var headers http.Header
	if c.Adapter != nil {
		baseU, parseErr := url.Parse(strings.TrimSpace(c.BaseURL))
		if parseErr != nil || (baseU.Scheme != "http" && baseU.Scheme != "https") || baseU.Host == "" || baseU.User != nil {
			return nil, fmt.Errorf("模型基础地址无效")
		}
		endpoint, data, headers, err = c.Adapter.Prepare(strings.TrimSpace(c.BaseURL), c.Protocol, c.Model, stream, body)
		if err == nil {
			epU, epErr := url.Parse(endpoint)
			if epErr != nil || epU.Scheme != baseU.Scheme || !strings.EqualFold(epU.Host, baseU.Host) || epU.User != nil {
				return nil, fmt.Errorf("适配器不得更改模型请求源地址")
			}
		}
	} else {
		data, err = json.Marshal(body)
	}
	if err != nil {
		return nil, fmt.Errorf("encode model request: %w", err)
	}
	if err := checkModelDestination(endpoint); err != nil {
		return nil, err
	}
	data, err = protectModelBody(c.Protocol, data)
	if err != nil {
		return nil, err
	}
	apiKey := strings.TrimSpace(c.APIKey)
	if hasControlChar(apiKey) {
		return nil, fmt.Errorf("API 密钥包含无效控制字符")
	}
	r, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(data))
	if err != nil {
		return nil, err
	}
	r.Header.Set("Content-Type", "application/json")
	ProviderHeaders(r, apiKey)
	switch c.Protocol {
	case protocol.ProtocolMessages:
		if apiKey != "" {
			r.Header.Set("x-api-key", apiKey)
		}
		r.Header.Set("anthropic-version", "2023-06-01")
	case protocol.ProtocolGoogle:
		if apiKey != "" {
			r.Header.Set("x-goog-api-key", apiKey)
		}
		// Google AI Studio treats any Authorization: Bearer header as OAuth2 and
		// rejects AIza... API keys with HTTP 401 UNAUTHENTICATED. Third-party
		// Gemini relays keep both x-goog-api-key and Bearer for maximum compatibility.
		if strings.EqualFold(r.URL.Hostname(), "generativelanguage.googleapis.com") && !strings.HasPrefix(apiKey, "ya29.") {
			r.Header.Del("Authorization")
		}
	}
	for key, values := range headers {
		trimmedKey := strings.TrimSpace(key)
		if trimmedKey == "" || hasControlChar(trimmedKey) || !httpHeaderToken.MatchString(trimmedKey) {
			return nil, fmt.Errorf("模型请求头名称无效")
		}
		canon := textproto.CanonicalMIMEHeaderKey(trimmedKey)
		if isForbiddenAdapterHeader(canon) {
			return nil, fmt.Errorf("适配器不得覆盖受保护请求头：%s", canon)
		}
		cleanValues := make([]string, 0, len(values))
		for _, v := range values {
			if hasControlChar(v) {
				return nil, fmt.Errorf("模型请求头值包含无效控制字符")
			}
			cleanValues = append(cleanValues, v)
		}
		r.Header[canon] = cleanValues
	}
	if stream {
		r.Header.Set("Accept", "text/event-stream")
	}
	return r, nil
}
