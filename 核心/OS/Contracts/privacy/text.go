// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Contracts/privacy/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: RedactSecretEncodings
// Impact: python -B scripts/code-atlas.py show Contracts/privacy/text.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package privacy

import (
	"bytes"
	"encoding/json"
	"net/url"
	"sort"
	"strings"
)

func jsonStringNoEscapeHTML(s string) string {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(s); err != nil {
		return ""
	}
	raw := strings.TrimSuffix(buf.String(), "\n")
	if len(raw) < 2 {
		return ""
	}
	return raw[1 : len(raw)-1]
}

func isUpperHex(b byte) bool { return b >= 'A' && b <= 'F' }
func isHex(b byte) bool {
	return (b >= '0' && b <= '9') || (b >= 'a' && b <= 'f') || (b >= 'A' && b <= 'F')
}

func lowercasePercentEscapes(s string) string {
	if !strings.ContainsRune(s, '%') {
		return s
	}
	var out []byte
	for i := 0; i < len(s); i++ {
		if s[i] == '%' && i+2 < len(s) && isHex(s[i+1]) && isHex(s[i+2]) && (isUpperHex(s[i+1]) || isUpperHex(s[i+2])) {
			if out == nil {
				out = []byte(s)
			}
			if isUpperHex(out[i+1]) {
				out[i+1] += 'a' - 'A'
			}
			if isUpperHex(out[i+2]) {
				out[i+2] += 'a' - 'A'
			}
			i += 2
		}
	}
	if out == nil {
		return s
	}
	return string(out)
}

// SecretVariants returns plain, URL/path-escaped, slash-escaped, and multi-layer
// JSON-escaped variants of keys ordered longest-first for reuse across readers.
func SecretVariants(keys []string) []string {
	seen := map[string]bool{}
	for _, key := range keys {
		if key == "" {
			continue
		}
		var frontier []string
		addSeed := func(v string) {
			if v != "" && !seen[v] {
				seen[v] = true
				frontier = append(frontier, v)
			}
		}
		qEsc := url.QueryEscape(key)
		pEsc := url.PathEscape(key)
		addSeed(key)
		addSeed(qEsc)
		addSeed(lowercasePercentEscapes(qEsc))
		addSeed(pEsc)
		addSeed(lowercasePercentEscapes(pEsc))
		addSeed(strings.ReplaceAll(key, "/", `\/`))
		for i := 0; i < 4; i++ {
			next := make([]string, 0, len(frontier)*2)
			for _, cur := range frontier {
				if b, err := json.Marshal(cur); err == nil && len(b) >= 2 {
					v := string(b[1 : len(b)-1])
					if !seen[v] {
						seen[v] = true
						next = append(next, v)
					}
				}
				if v := jsonStringNoEscapeHTML(cur); v != "" && !seen[v] {
					seen[v] = true
					next = append(next, v)
				}
			}
			if len(next) == 0 {
				break
			}
			frontier = next
		}
	}
	variants := make([]string, 0, len(seen))
	for key := range seen {
		variants = append(variants, key)
	}
	sort.Slice(variants, func(i, j int) bool { return len(variants[i]) > len(variants[j]) })
	return variants
}

// RedactWithVariants replaces precompiled SecretVariants in text.
func RedactWithVariants(text string, variants []string) string {
	if text == "" || len(variants) == 0 {
		return text
	}
	for _, key := range variants {
		text = strings.ReplaceAll(text, key, "[redacted]")
	}
	return text
}

// Payloads can contain JSON strings containing tool arguments, URLs, or
// slash-escaped JSON. Replace URL-encoded and JSON-escaped representations
// as well as plain keys, longest first, without decoding originals.
func RedactSecretEncodings(text string, keys []string) string {
	return RedactWithVariants(text, SecretVariants(keys))
}
