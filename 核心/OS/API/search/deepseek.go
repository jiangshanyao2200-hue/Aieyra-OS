package search

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/api/codec"
	contract "github.com/aieyra/aieyra-os/contracts/search"
)

// Explicit operations have different billing and data boundaries. Never
// silently replay a failed request through a second service.
func (w Client) DeepSeekWeb(ctx context.Context, op, query string) (WebSearchResult, error) {
	r := WebSearchResult{Provider: "deepseek", Operation: op, Query: query}
	key := strings.TrimSpace(w.Key)
	if w.Kind != "deepseek" || w.Endpoint != DefaultBaseURL+"/anthropic/v1/messages" || key == "" || hasControlChar(key) || w.Client == nil {
		return r, errors.New("需要 DeepSeek 官方连接")
	}
	if err := ctx.Err(); err != nil {
		return r, err
	}
	if strings.TrimSpace(query) == "" || !utf8.ValidString(query) {
		return r, errors.New("搜索内容为空或编码无效")
	}
	if op == "fetch" || op == "read_url" {
		if !contract.SafeURL(query) {
			return r, errors.New("请传入完整的公共 HTTP 或 HTTPS 网页网址，不能带登录凭据")
		}
	}
	var body map[string]any
	switch op {
	case "search":
		if utf8.RuneCountInString(query) > 128 {
			return r, errors.New("DeepSeek 直接搜索最多接受 128 个字符")
		}
		r.Endpoint = DefaultBaseURL + "/v1/tools/search"
		body = map[string]any{"query": query, "count": webSearchPerRound}
	case "fetch":
		r.Endpoint = DefaultBaseURL + "/v1/tools/fetch"
		body = map[string]any{"url": query}
	case "quick", "deep", "read_url", "pro_search":
		if utf8.RuneCountInString(query) > 400 && op != "read_url" {
			return r, errors.New("搜索关键词过长")
		}
		r.Model = w.Model
		r.Endpoint = DefaultBaseURL + "/responses"
		tool, effort, input := "deepseek_web_search", "none", "Search the web for the following query and cite your sources.\n"+query
		if op == "pro_search" {
			if w.Model != "deepseek-v4-pro" {
				return r, errors.New("该搜索方式需要 DeepSeek Pro")
			}
			tool = "web_search"
			input = "Use the web_search tool once to search the following query. Return only a concise answer and the URLs of the sources.\n" + query
		} else if w.Model != ModelFlash {
			return r, errors.New("该联网方式需要 DeepSeek Flash")
		}
		if op == "deep" {
			effort = "high"
		}
		if op == "read_url" {
			tool = "deepseek_read_url"
			input = "Read this exact web page and summarize it with a source reference.\n" + query
		}
		body = map[string]any{"model": r.Model, "input": input, "tools": []any{map[string]string{"type": tool}}, "reasoning": map[string]string{"effort": effort}, "max_output_tokens": 2048, "stream": false}
	default:
		return r, errors.New("未知的联网操作")
	}
	data, err := json.Marshal(body)
	if err != nil {
		return r, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, r.Endpoint, bytes.NewReader(data))
	if err != nil {
		return r, err
	}
	req.Header.Set("Authorization", "Bearer "+key)
	req.Header.Set("Content-Type", "application/json")
	client := *w.Client
	client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	resp, err := client.Do(req)
	if err != nil {
		if ctx.Err() != nil {
			return r, ctx.Err()
		}
		return r, errors.New("DeepSeek 联网请求未完成")
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return r, fmt.Errorf("DeepSeek %s 返回 HTTP %d", op, resp.StatusCode)
	}
	if op == "search" || op == "fetch" {
		r.ServiceRequests = 1
	}
	data, err = io.ReadAll(io.LimitReader(resp.Body, webSearchMaxResponse+1))
	if ctx.Err() != nil {
		return r, ctx.Err()
	}
	if err != nil || len(data) > webSearchMaxResponse {
		return r, errors.New("联网结果过大或读取失败")
	}
	switch op {
	case "search":
		var p struct{ Results *[]deepSeekSource }
		if json.Unmarshal(data, &p) != nil || p.Results == nil {
			return r, errors.New("缺少搜索结果数组")
		}
		hits := sourceHits(*p.Results)
		if len(*p.Results) > 0 && len(hits) == 0 {
			return r, errors.New("没有可用的来源网址")
		}
		addSearchHits(&r, hits)
	case "fetch":
		var p struct{ Title, Content string }
		if json.Unmarshal(data, &p) != nil || strings.TrimSpace(p.Content) == "" {
			return r, errors.New("未取得指定网页正文")
		}
		r.Answer = utf8Prefix(p.Content, 32000)
		r.Truncated = len(r.Answer) != len(p.Content)
		addSearchHits(&r, []WebSearchHit{{URL: query, Title: utf8Prefix(p.Title, 300)}})
	default:
		err = parseDeepSeekWeb(data, &r)
	}
	return r, err
}

type deepSeekSource struct {
	Title, URL, Summary, Snippet, Date string
	Published                          string `json:"published_at"`
}

func sourceHits(sources []deepSeekSource) []WebSearchHit {
	seen := map[string]bool{}
	hits := []WebSearchHit{}
	for _, s := range sources {
		if !contract.SafeURL(s.URL) || seen[s.URL] {
			continue
		}
		seen[s.URL] = true
		if s.Summary != "" {
			s.Snippet = s.Summary
		}
		if s.Published != "" {
			s.Date = s.Published
		}
		hits = append(hits, WebSearchHit{URL: s.URL, Title: utf8Prefix(s.Title, 300), Snippet: utf8Prefix(s.Snippet, 2400), PageAge: utf8Prefix(s.Date, 64)})
		if len(hits) >= webSearchPerRound {
			break
		}
	}
	return hits
}

// Server-side calls are observations, never local executable tools. Only
// forward bounded text and public source metadata, not reasoning or signatures.
func parseDeepSeekWeb(data []byte, r *WebSearchResult) error {
	var env codec.ResponseEnvelope
	if json.Unmarshal(data, &env) != nil {
		return errors.New("联网响应格式无效")
	}
	r.Usage = env.UsageValue()
	if env.Status != "completed" {
		return errors.New("DeepSeek 联网回答未完成")
	}
	var sources []deepSeekSource
	var text strings.Builder
	var offset int
	executed := false
	for _, raw := range env.Output {
		var item struct {
			Type, Kind, Status, Signature string
			Action                        struct {
				Type, URL string
				Sources   []deepSeekSource
			}
			Page    *deepSeekSource
			Content []struct {
				Type, Text  string
				Annotations []contract.Citation
			}
		}
		if json.Unmarshal(raw, &item) != nil {
			return errors.New("联网结果项损坏")
		}
		switch item.Type {
		case "web_search_call":
			if item.Status != "completed" {
				r.FailedCalls++
				continue
			}
			if r.Operation == "read_url" {
				if item.Kind != "read_link" || item.Page == nil || item.Page.URL != r.Query || item.Signature == "" {
					continue
				}
			} else if item.Action.Type != "search" && item.Action.Type != "open_page" && item.Action.Type != "find_in_page" {
				continue
			}
			executed = true
			sources = append(sources, item.Action.Sources...)
			if item.Action.Type == "open_page" || item.Action.Type == "find_in_page" {
				sources = append(sources, deepSeekSource{URL: item.Action.URL})
			}
			if item.Page != nil {
				sources = append(sources, *item.Page)
			}
		case "message":
			for _, part := range item.Content {
				if part.Type != "output_text" {
					continue
				}
				n := utf8.RuneCountInString(part.Text)
				for _, c := range part.Annotations {
					if c.Type != "url_citation" || !contract.SafeURL(c.URL) || c.Start < 0 || c.End < c.Start || c.End > n {
						continue
					}
					c.Start += offset
					c.End += offset
					c.Title = utf8Prefix(c.Title, 300)
					sources = append(sources, deepSeekSource{URL: c.URL, Title: c.Title})
					if len(r.Citations) < 40 {
						r.Citations = append(r.Citations, c)
					}
				}
				text.WriteString(part.Text)
				offset += n
			}
		}
	}
	hits := sourceHits(sources)
	if !executed || len(hits) == 0 || strings.TrimSpace(text.String()) == "" {
		r.Citations = nil
		return fmt.Errorf("联网结果不完整（实际调用 %t，可用来源 %d，回答字符 %d，失败调用 %d）", executed, len(hits), offset, r.FailedCalls)
	}
	r.Answer = utf8Prefix(text.String(), 32000)
	r.Truncated = len(r.Answer) != text.Len()
	if r.Truncated {
		limit := utf8.RuneCountInString(r.Answer)
		valid := r.Citations[:0]
		for _, c := range r.Citations {
			if c.End <= limit {
				valid = append(valid, c)
			}
		}
		r.Citations = valid
	}
	addSearchHits(r, hits)
	return nil
}
