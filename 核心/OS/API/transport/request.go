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

func (c Connection) Endpoint(stream bool) (string, error) {
	if c.EndpointPath == "" {
		return Endpoint(c.BaseURL, c.Protocol, c.Model, stream), nil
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
	action := "generateContent"
	if stream {
		action = "streamGenerateContent"
	}
	path = strings.NewReplacer("{model}", url.PathEscape(c.Model), "{action}", action).Replace(path)
	base := c.BaseURL + "/"
	if strings.HasPrefix(path, "/") {
		u, err := url.Parse(c.BaseURL)
		if err != nil {
			return "", err
		}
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
	data, err := json.Marshal(body)
	var headers http.Header
	if c.Adapter != nil {
		endpoint, data, headers, err = c.Adapter.Prepare(c.BaseURL, c.Protocol, c.Model, stream, body)
	}
	if err != nil {
		return nil, fmt.Errorf("encode model request: %w", err)
	}
	r, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(data))
	if err != nil {
		return nil, err
	}
	r.Header.Set("Content-Type", "application/json")
	ProviderHeaders(r, c.APIKey)
	switch c.Protocol {
	case protocol.ProtocolMessages:
		r.Header.Set("x-api-key", c.APIKey)
		r.Header.Set("anthropic-version", "2023-06-01")
	case protocol.ProtocolGoogle:
		r.Header.Set("x-goog-api-key", c.APIKey)
		// Google AI Studio treats any Authorization: Bearer header as OAuth2 and
		// rejects AIza... API keys with HTTP 401 UNAUTHENTICATED. Third-party
		// Gemini relays keep both x-goog-api-key and Bearer for maximum compatibility.
		if strings.EqualFold(r.URL.Hostname(), "generativelanguage.googleapis.com") && !strings.HasPrefix(strings.TrimSpace(c.APIKey), "ya29.") {
			r.Header.Del("Authorization")
		}
	}
	for key, values := range headers {
		r.Header[key] = append([]string(nil), values...)
	}
	if stream {
		r.Header.Set("Accept", "text/event-stream")
	}
	return r, nil
}
