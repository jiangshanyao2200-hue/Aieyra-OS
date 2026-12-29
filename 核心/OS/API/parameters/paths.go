// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/parameters/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: parameterIdentifier; ValidPath
// Impact: python -B scripts/code-atlas.py show API/parameters/paths.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package parameters

import (
	"math"
	"regexp"
	"strings"
	"unicode/utf8"
)

var parameterIdentifier = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]{0,63}$`)

const reservedWireSegments = "|system|contents|systeminstruction|include|provider|metadata|model|messages|input|instructions|tools|tool_choice|tool_config|toolconfig|functions|function_call|parallel_tool_calls|stream|stream_options|store|previous_response_id|api_key|authorization|headers|url|base_url|__proto__|prototype|constructor|n|user|user_id|prompt_cache_key|prompt_cache_retention|extra_body|modalities|audio|prediction|web_search_options|max_tokens|max_completion_tokens|max_output_tokens|temperature|top_p|top_k|min_p|frequency_penalty|presence_penalty|repetition_penalty|seed|stop|stop_sequences|logprobs|top_logprobs|response_format|safetysettings|cachedcontent|"

func isReservedWireSegment(segment string) bool {
	return strings.Contains(reservedWireSegments, "|"+strings.ToLower(segment)+"|")
}

func safeWirePath(wirePath []string) bool {
	if len(wirePath) < 1 || len(wirePath) > 3 {
		return false
	}
	for _, k := range wirePath {
		if !parameterIdentifier.MatchString(k) || isReservedWireSegment(k) {
			return false
		}
	}
	path := strings.ToLower(strings.Join(wirePath, "."))
	for _, k := range strings.Split("reasoning.effort|reasoning.enabled|reasoning.max_tokens|reasoning.summary|thinking.type|thinking.reasoning_effort|thinking.budget_tokens|generationconfig.maxoutputtokens|generationconfig.candidatecount|generationconfig.responseschema|generationconfig.responsejsonschema|generationconfig.temperature|generationconfig.topp|generationconfig.topk|generationconfig.seed|generationconfig.stopsequences|generationconfig.responsemimetype|generationconfig.thinkingconfig|output_config.effort", "|") {
		if path == k || strings.HasPrefix(path, k+".") {
			return false
		}
	}
	root := strings.ToLower(wirePath[0])
	nested := strings.Contains("|reasoning|thinking|generationconfig|output_config|text|", "|"+root+"|")
	return !(len(wirePath) == 1 && nested || len(wirePath) > 1 && !nested || root == "text" && len(wirePath) > 1 && strings.ToLower(wirePath[1]) == "format")
}

func ValidPath(f Spec) bool {
	if utf8.RuneCountInString(f.Source) < 3 || utf8.RuneCountInString(f.Source) > 500 {
		return false
	}
	if !parameterIdentifier.MatchString(f.Key) || isReservedWireSegment(f.Key) || !safeWirePath(f.WirePath) {
		return false
	}
	if f.Type != "boolean" && f.Type != "enum" && f.Type != "strings" && f.Type != "number" && f.Type != "integer" {
		return false
	}
	if f.Type == "number" || f.Type == "integer" {
		if math.IsNaN(f.Min) || math.IsNaN(f.Max) || math.IsInf(f.Min, 0) || math.IsInf(f.Max, 0) || f.Min > f.Max || math.Abs(f.Min) > 1e9 || math.Abs(f.Max) > 1e9 {
			return false
		}
	}
	if f.Type == "enum" {
		if len(f.Values) == 0 || len(f.Values) > 32 {
			return false
		}
		for _, v := range f.Values {
			if utf8.RuneCountInString(v) > 100 {
				return false
			}
		}
	}
	return true
}
