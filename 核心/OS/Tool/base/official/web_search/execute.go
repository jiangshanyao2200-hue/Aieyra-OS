package websearch

import (
	"context"
	"fmt"
	"github.com/aieyra/aieyra-os/tool/base/official/web_search/contract"
	"strings"
	"time"
	"unicode/utf8"
)

const Timeout = 60 * time.Second

type Search func(context.Context, string) (contract.Result, error)

func hasUnsafeSearchControl(s string, allowMultiline bool) bool {
	for _, r := range s {
		if r == 0x7f {
			return true
		}
		if r < 0x20 {
			if allowMultiline && (r == '\n' || r == '\r' || r == '\t') {
				continue
			}
			return true
		}
	}
	return false
}

// Execute owns request validation and result lifecycle. The host supplies an
// already authorized backend, never a settings file or conversation history.
func Execute(ctx context.Context, req contract.Request, search Search) (r contract.Result) {
	req.Query = strings.TrimSpace(req.Query)
	r = contract.Result{State: "rejected", Query: req.Query, Description: req.Description}
	fail := func(state, code, message string) contract.Result {
		r.OK = false
		r.State = state
		r.Answer = ""
		r.Citations = nil
		r.Searches = nil
		r.Error = &contract.Error{Code: code, Message: message}
		return r
	}
	limit := 400
	switch req.Operation {
	case "search":
		limit = 128
	case "fetch", "read_url":
		limit = 2000
	case "", "answer", "quick", "deep":
	default:
		return fail("rejected", "invalid_arguments", "未知的联网操作")
	}
	if req.Query == "" || !utf8.ValidString(req.Query) || !utf8.ValidString(req.Description) || hasUnsafeSearchControl(req.Query, true) || hasUnsafeSearchControl(req.Description, false) || utf8.RuneCountInString(req.Query) > limit || utf8.RuneCountInString(req.Description) > 120 {
		return fail("rejected", "invalid_arguments", fmt.Sprintf("请提供 %d 字以内的查询和简短用途", limit))
	}
	if search == nil {
		return fail("rejected", "search_unavailable", "当前模型未提供已支持的搜索接口，且本地搜索组件不可用")
	}
	ctx, cancel := context.WithTimeout(ctx, Timeout)
	defer cancel()
	if ctx.Err() != nil {
		return fail("cancelled", "cancelled", "搜索已取消或超时")
	}
	result, err := search(ctx, req.Query)
	result.Query, result.Description = req.Query, req.Description
	r = result
	if ctx.Err() != nil {
		return fail("cancelled", "cancelled", "搜索已取消或超时")
	}
	if err != nil {
		return fail("failed", "search_failed", err.Error())
	}
	if len(r.Searches) == 0 && r.Answer == "" {
		r.Searches = []contract.Round{{Query: req.Query}}
	}
	for i := range r.Searches {
		round := &r.Searches[i]
		if round.Results == nil {
			round.Results = []contract.Hit{}
		}
		round.Total = max(round.Total, len(round.Results))
	}
	r.OK, r.State, r.RetrievedAt = true, "completed", time.Now().UTC().Format(time.RFC3339)
	return r
}
