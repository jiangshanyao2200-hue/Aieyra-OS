//go:build live

package CORE

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"sort"
	"strings"
	"testing"
	"time"
)

func TestLiveDeepSeekModes(t *testing.T) {
	for _, model := range []string{ModelFlash, ModelV4Pro} {
		t.Run(model, func(t *testing.T) {
			s := syntheticDeepSeek(t)
			s.Model = model
			stream := false
			s.Stream = &stream
			s.ResponseFormat = "json_object"
			ctx, cancel := context.WithTimeout(context.Background(), 40*time.Second)
			defer cancel()
			m, usage, err := completeAgent(ctx, New(s), s, []Message{{Role: RoleUser, Content: "Respond with the JSON object {\"token\":\"T184\"}."}}, nil)
			var result struct{ Token string }
			if err != nil || usage == nil || json.Unmarshal([]byte(m.Content), &result) != nil || result.Token != "T184" {
				t.Fatalf("invalid nonstreaming JSON response, err=%T", err)
			}
			if SupportsToolImages(s) != (model == ModelFlash) {
				t.Fatal("wrong vision capability")
			}
			t.Logf("nonstreaming JSON passed input=%d output=%d", usage.PromptTokens, usage.CompletionTokens)
		})
	}
}

func TestLiveDeepSeekProSearch(t *testing.T) {
	s := syntheticDeepSeek(t)
	s.Model = ModelV4Pro
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Second)
	defer cancel()
	// Keep the Pro diagnostic separate from the tools advertised to Eyra.
	backend := newWebSearcher(s).adapter()
	backend.Client.Transport = catalogRoundTripper(func(r *http.Request) (*http.Response, error) {
		res, err := http.DefaultTransport.RoundTrip(r)
		if err != nil {
			return nil, err
		}
		defer res.Body.Close()
		data, err := io.ReadAll(io.LimitReader(res.Body, 8<<20+1))
		if err != nil {
			return nil, err
		}
		var raw struct {
			Output []struct {
				Type   string
				Action map[string]json.RawMessage
			}
		}
		if json.Unmarshal(data, &raw) == nil {
			for _, item := range raw.Output {
				if item.Type != "web_search_call" {
					continue
				}
				var keys []string
				for k := range item.Action {
					keys = append(keys, k)
				}
				sort.Strings(keys)
				var sources []json.RawMessage
				_ = json.Unmarshal(item.Action["sources"], &sources)
				var fields []string
				if len(sources) > 0 {
					var src map[string]any
					_ = json.Unmarshal(sources[0], &src)
					for k := range src {
						fields = append(fields, k)
					}
					sort.Strings(fields)
				}
				t.Logf("action fields=%v source count=%d first source fields=%v", keys, len(sources), fields)
			}
		}
		res.Body = io.NopCloser(bytes.NewReader(data))
		return res, nil
	})
	result, err := backend.DeepSeekWeb(ctx, "pro_search", "Python official website site:python.org")
	if result.Usage != nil {
		t.Logf("input=%d output=%d hosted=%+v", result.Usage.PromptTokens, result.Usage.CompletionTokens, result.Usage.ServerTools)
	}
	if err != nil || len(result.Searches) != 1 || result.Usage == nil {
		if err != nil {
			t.Log(redactSecretEncodings(err.Error(), []string{s.APIKey}))
		}
		t.Fatal("missing official Pro search receipt")
	}
	for _, h := range result.Searches[0].Results {
		if strings.HasPrefix(h.URL, "https://www.python.org/") || strings.HasPrefix(h.URL, "https://python.org/") {
			t.Logf("verified official source, input=%d output=%d citations=%d", result.Usage.PromptTokens, result.Usage.CompletionTokens, len(result.Citations))
			return
		}
	}
	t.Fatal("no matching official source")
}
