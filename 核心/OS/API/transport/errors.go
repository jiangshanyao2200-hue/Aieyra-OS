// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/transport/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: APIError; Error; Hint; ParseAPIError; RetryAfter; TransientRequestError
// Impact: python -B scripts/code-atlas.py show API/transport/errors.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package transport

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"net"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unicode/utf8"
)

// jsonErrorCode accepts both string and numeric JSON error codes (e.g. Google
// Gemini / OpenRouter {"error":{"code":429,...}}) without failing the whole
// error envelope unmarshal.
type jsonErrorCode string

func (c *jsonErrorCode) UnmarshalJSON(data []byte) error {
	trimmed := strings.TrimSpace(string(data))
	if trimmed == "" || trimmed == "null" {
		*c = ""
		return nil
	}
	if strings.HasPrefix(trimmed, `"`) {
		var s string
		if err := json.Unmarshal(data, &s); err != nil {
			return err
		}
		*c = jsonErrorCode(s)
		return nil
	}
	if trimmed[0] == '-' || (trimmed[0] >= '0' && trimmed[0] <= '9') {
		var num json.Number
		if err := json.Unmarshal(data, &num); err == nil {
			*c = jsonErrorCode(num.String())
			return nil
		}
	}
	*c = ""
	return nil
}

// APIError 承载服务端返回的结构化错误。
type APIError struct {
	RetryAfter time.Duration
	// Transient：状态码本身不算临时，但这个型号上确实是偶发的（见 markGeminiTransient）。
	Transient  bool
	StatusCode int
	Type       string
	Code       string
	Message    string
	Raw        string
}

func (e *APIError) Error() string {
	switch {
	case e.Message != "" && e.Code != "":
		return fmt.Sprintf("HTTP %d [%s] %s", e.StatusCode, e.Code, e.Message)
	case e.Message != "":
		return fmt.Sprintf("HTTP %d %s", e.StatusCode, e.Message)
	case e.Raw != "":
		return fmt.Sprintf("HTTP %d %s", e.StatusCode, e.Raw)
	default:
		return fmt.Sprintf("HTTP %d %s", e.StatusCode, gatewayStatusText(e.StatusCode))
	}
}

// Hint 针对常见错误码给出可操作的修复建议。
// 官方错误码见 /zh-cn/quick_start/error_codes。
func (e *APIError) Hint() string {
	msg := strings.ToLower(e.Message)
	switch {
	case e.Code == "gateway_html_error":
		return "中转网关返回了网页错页（非 JSON 接口）：请检查服务商节点状态、订阅或套餐是否有效。"
	case e.StatusCode == 401:
		return "鉴权失败：请检查「API配置」标签页中的 Key 是否完整、是否已被撤销。"
	case e.StatusCode == 402:
		return "余额不足：请检查当前服务商的余额或订阅，必要时充值。"
	case e.StatusCode == 403 && (strings.Contains(msg, "country") || strings.Contains(msg, "region") || strings.Contains(msg, "territory")):
		return "当前出口地区被服务商限制，请确认代理已开启并重试；必要时重新打开应用。"
	case e.StatusCode == 403 && strings.Contains(msg, "free tier can only be used from within opencode"):
		return "OpenCode 免费层限制为其官方客户端使用；此免费模型目前无法从 Aieyra 调用。"
	case e.StatusCode == 403:
		return "服务商拒绝访问，请检查当前模型的使用权限。"
	case e.StatusCode == 422:
		return "参数非法：通常是 max_tokens 超出上限，或 temperature/top_p 越界。"
	case e.StatusCode == 429:
		return "触发限速：请降低并发或稍后重试。"
	case e.StatusCode == 400 && strings.Contains(msg, "reasoning_content"):
		return "缺少 reasoning_content：携带 tools 的请求必须完整回传历史思考内容。"
	case e.StatusCode == 400 && strings.Contains(msg, "thinking"):
		return "thinking 参数不被接受：请核对当前模型的思考参数与接口协议。"
	case e.StatusCode == 400 && (strings.Contains(msg, "model") || strings.Contains(msg, "模型")):
		return "模型请求被拒绝：请核对服务商目录中的模型标识、当前可用性与参数。"
	case e.StatusCode == 404:
		return "路径不存在：请核对当前服务商的 Base URL 与接口协议。"
	case e.StatusCode >= 500:
		return "服务端错误：官方建议稍后重试。"
	}
	return ""
}

func parseAPIErrorBody(raw []byte, apiErr *APIError) bool {
	// 形态 1：标准 {error:{message,type,code,status}}（兼容数字 code）。
	var envelope struct {
		Error struct {
			Message string        `json:"message"`
			Type    string        `json:"type"`
			Status  string        `json:"status"`
			Code    jsonErrorCode `json:"code"`
		} `json:"error"`
	}
	if json.Unmarshal(raw, &envelope) == nil && (envelope.Error.Message != "" || envelope.Error.Type != "" || envelope.Error.Status != "" || envelope.Error.Code != "") {
		apiErr.Message = envelope.Error.Message
		apiErr.Type = envelope.Error.Type
		if apiErr.Type == "" {
			apiErr.Type = envelope.Error.Status
		}
		apiErr.Code = string(envelope.Error.Code)
		return true
	}
	// 形态 2：网关常见的 {"error":"string"}。
	var strForm struct {
		Error string `json:"error"`
	}
	if json.Unmarshal(raw, &strForm) == nil && strForm.Error != "" {
		apiErr.Message = strForm.Error
		return true
	}
	// 形态 3：扁平 {message/code/type/status}（兼容数字 code）。
	var flat struct {
		Message string        `json:"message"`
		Code    jsonErrorCode `json:"code"`
		Type    string        `json:"type"`
		Status  string        `json:"status"`
	}
	if json.Unmarshal(raw, &flat) == nil && (flat.Message != "" || flat.Type != "" || flat.Status != "" || flat.Code != "") {
		apiErr.Message = flat.Message
		apiErr.Code = string(flat.Code)
		apiErr.Type = flat.Type
		if apiErr.Type == "" {
			apiErr.Type = flat.Status
		}
		return true
	}
	return false
}

func ParseAPIError(resp *http.Response) error {
	// Raw 只保留前 8K 用于展示；Message 的判定用完整（限 1M）正文，
	// 否则长 message 被截断后 Hint()（依赖 reasoning_content/thinking/model
	// 关键字）直接失效，只剩一句空话。
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	full := strings.TrimSpace(string(raw))
	short := full
	if len(short) > 8192 {
		cut := 8192
		for cut > 0 && !utf8.RuneStart(short[cut]) {
			cut--
		}
		short = short[:cut]
	}
	apiErr := &APIError{StatusCode: resp.StatusCode, Raw: short, RetryAfter: RetryAfter(resp.Header.Get("Retry-After"), time.Now())}

	if parseAPIErrorBody(raw, apiErr) {
		return apiErr
	}
	// Gemini :streamGenerateContent?alt=sse 等接口常返回顶层数组错包 [{"error":{...}}]。
	if strings.HasPrefix(full, "[") {
		var arr []json.RawMessage
		if json.Unmarshal(raw, &arr) == nil && len(arr) > 0 && parseAPIErrorBody(arr[0], apiErr) {
			return apiErr
		}
	}
	// 形态 4：CDN / 反向代理 / 中转网关返回 HTML 错页（如 HTTP 512 套餐到期、502 Bad Gateway 等）。
	// 严禁把整段几千字节 HTML 源码直接污染错误消息与系统通知。
	if summary, ok := SummarizeHTMLError(full, resp.Header.Get("Content-Type"), resp.StatusCode); ok {
		apiErr.Code = "gateway_html_error"
		apiErr.Type = "gateway_html"
		apiErr.Message = summary
		apiErr.Raw = summary
		return apiErr
	}
	// 形态 5：空包、空 JSON 对象或 null 错包，补齐可读摘要避免悬空状态码。
	if full == "" || full == "{}" || full == "null" {
		summary := fmt.Sprintf("网关返回空错误响应（%s）", gatewayStatusText(resp.StatusCode))
		apiErr.Message = summary
		if apiErr.Raw == "" {
			apiErr.Raw = summary
		}
		return apiErr
	}
	return apiErr
}

var (
	htmlScriptStyleRe = regexp.MustCompile(`(?is)<(script|style)[^>]*>.*?</(script|style)>`)
	htmlTitleRe       = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
	htmlHeadingRe     = regexp.MustCompile(`(?is)<h1[^>]*>(.*?)</h1>`)
	htmlSubHeadingRe  = regexp.MustCompile(`(?is)<h2[^>]*>(.*?)</h2>`)
	htmlTagStripRe    = regexp.MustCompile(`(?s)<[^>]+>`)
)

func gatewayStatusText(statusCode int) string {
	if text := http.StatusText(statusCode); text != "" {
		return text
	}
	switch statusCode {
	case 512:
		return "HTTP 512 网关配额或上游套餐异常"
	case 520:
		return "HTTP 520 源站返回未知错误"
	case 521:
		return "HTTP 521 源站服务未就绪"
	case 522, 524:
		return fmt.Sprintf("HTTP %d 网关等待源站超时", statusCode)
	case 523:
		return "HTTP 523 源站不可达"
	case 525, 526:
		return fmt.Sprintf("HTTP %d 网关 TLS 握手异常", statusCode)
	default:
		if statusCode > 0 {
			return fmt.Sprintf("HTTP %d", statusCode)
		}
		return "未知状态"
	}
}

func summarizeHTMLError(body, contentType string, statusCode int) (string, bool) {
	return SummarizeHTMLError(body, contentType, statusCode)
}

// SummarizeHTMLError detects full or fragment gateway HTML error pages and
// distills them into a single clean, tag-free diagnostic line.
func SummarizeHTMLError(body, contentType string, statusCode int) (string, bool) {
	trimmed := strings.TrimSpace(body)
	lower := strings.ToLower(trimmed)
	ct := strings.ToLower(contentType)
	looksJSON := strings.HasPrefix(trimmed, "{") || strings.HasPrefix(trimmed, "[")
	isHTML := strings.Contains(ct, "text/html") ||
		(!looksJSON && (strings.HasPrefix(lower, "<!doctype html") ||
			strings.HasPrefix(lower, "<html") ||
			strings.HasPrefix(lower, "<head") ||
			strings.HasPrefix(lower, "<body") ||
			(strings.Contains(lower, "<html") && strings.Contains(lower, "</html>")) ||
			(strings.Contains(lower, "<center>") && strings.Contains(lower, "</center>")) ||
			(strings.Contains(lower, "<h1") && strings.Contains(lower, "</h1>")) ||
			(strings.Contains(lower, "<title") && strings.Contains(lower, "</title>"))))
	if !isHTML {
		return "", false
	}
	cleaned := htmlScriptStyleRe.ReplaceAllString(trimmed, " ")
	cleanText := func(raw string) string {
		plain := htmlTagStripRe.ReplaceAllString(raw, " ")
		plain = html.UnescapeString(plain)
		plain = strings.Join(strings.Fields(strings.TrimSpace(plain)), " ")
		if r := []rune(plain); len(r) > 60 {
			plain = string(r[:60]) + "…"
		}
		return plain
	}
	extract := func(re *regexp.Regexp) string {
		m := re.FindStringSubmatch(cleaned)
		if len(m) < 2 {
			return ""
		}
		return cleanText(m[1])
	}
	title := extract(htmlTitleRe)
	if title == "" {
		title = extract(htmlHeadingRe)
	}
	if title == "" {
		title = extract(htmlSubHeadingRe)
	}
	if title != "" {
		return fmt.Sprintf("网关返回网页异常（%s）", title), true
	}
	return fmt.Sprintf("网关返回网页异常（%s）", gatewayStatusText(statusCode)), true
}

func RetryAfter(value string, now time.Time) time.Duration {
	value = strings.TrimSpace(value)
	if value == "" {
		return 0
	}
	if seconds, err := strconv.ParseInt(value, 10, 64); err == nil && seconds >= 0 {
		if seconds > 30 {
			return 31 * time.Second
		}
		return time.Duration(seconds) * time.Second
	}
	if until, err := http.ParseTime(value); err == nil && until.After(now) {
		return until.Sub(now)
	}
	return 0
}

func TransientRequestError(err error) string {
	var api *APIError
	if errors.As(err, &api) {
		// 额度不足和订阅限制不能靠重试恢复，即使中转将其标成 429/5xx。
		detail := strings.ToLower(api.Code + " " + api.Type + " " + api.Message)
		if strings.EqualFold(api.Code, "accounts_cooling_down") {
			return ""
		}
		for _, marker := range []string{"insufficient_quota", "quota_exhausted", "insufficient balance", "credit balance", "billing", "limit_reached", "quota exceeded", "额度不足", "余额不足"} {
			if strings.Contains(detail, marker) {
				return ""
			}
		}
		if api.Transient {
			return "http_" + strconv.Itoa(api.StatusCode)
		}
		switch api.StatusCode {
		case 408, 429, 500, 502, 503, 504, 520, 521, 522, 523, 524, 529:
			return "http_" + strconv.Itoa(api.StatusCode)
		}
		return ""
	}
	if errors.Is(err, context.Canceled) {
		return ""
	}
	if errors.Is(err, io.EOF) || errors.Is(err, io.ErrUnexpectedEOF) {
		return "unexpected_eof"
	}
	if errors.Is(err, context.DeadlineExceeded) {
		return "timeout"
	}
	if errors.Is(err, syscall.ECONNRESET) || errors.Is(err, syscall.ECONNABORTED) || errors.Is(err, syscall.EPIPE) {
		return "connection_reset"
	}
	// Go's HTTP/2 GOAWAY error is not exported as a net.Error. Only classify
	// the transport's exact diagnostic, never an arbitrary provider body.
	if strings.Contains(err.Error(), "http2: server sent GOAWAY and closed the connection") {
		return "connection_goaway"
	}
	var network net.Error
	if errors.As(err, &network) && (network.Timeout() || network.Temporary()) {
		return "temporary_network"
	}
	return ""
}
