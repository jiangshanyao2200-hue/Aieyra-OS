package coding

import (
	"encoding/json"
	"strings"
)

func marshalCompactJSON(v any) string {
	b, err := json.Marshal(v)
	if err != nil {
		return `{"ok":false,"error":"marshal failed"}`
	}
	return string(b)
}

func sanitizeUntrustedSource(source string) string {
	var b strings.Builder
	for _, r := range strings.TrimSpace(source) {
		switch {
		case r < 0x20 || r == 0x7f || r == '<' || r == '>':
			continue
		case r == '"':
			b.WriteByte('\'')
		default:
			b.WriteRune(r)
		}
	}
	src := strings.TrimSpace(b.String())
	if src == "" {
		return "external"
	}
	return src
}

func asciiHasPrefixFold(s, lowerPrefix string) bool {
	if len(s) < len(lowerPrefix) {
		return false
	}
	for i := 0; i < len(lowerPrefix); i++ {
		c := s[i]
		if c >= 'A' && c <= 'Z' {
			c += 'a' - 'A'
		}
		if c != lowerPrefix[i] {
			return false
		}
	}
	return true
}

func neutralizeUntrustedTags(text string) string {
	if text == "" {
		return ""
	}
	const openTag = "<untrusted_context"
	const closeTag = "</untrusted_context"
	var out strings.Builder
	matched := false
	for i := 0; i < len(text); {
		if text[i] == '<' {
			if asciiHasPrefixFold(text[i:], closeTag) {
				if !matched {
					out.Grow(len(text) + 16)
					out.WriteString(text[:i])
					matched = true
				}
				out.WriteString("&lt;")
				out.WriteString(text[i+1 : i+len(closeTag)])
				i += len(closeTag)
				continue
			}
			if asciiHasPrefixFold(text[i:], openTag) {
				if !matched {
					out.Grow(len(text) + 16)
					out.WriteString(text[:i])
					matched = true
				}
				out.WriteString("&lt;")
				out.WriteString(text[i+1 : i+len(openTag)])
				i += len(openTag)
				continue
			}
		}
		if matched {
			out.WriteByte(text[i])
		}
		i++
	}
	if !matched {
		return text
	}
	return out.String()
}

// WrapExternalContext wraps untrusted external text (web search snippets, remote
// logs, third-party pages) in <untrusted_context> tags so models cleanly separate
// reference data from the user's own instructions.
func WrapExternalContext(source, text string) string {
	src := sanitizeUntrustedSource(source)
	safeText := neutralizeUntrustedTags(text)
	return "<untrusted_context source=\"" + src + "\">\n" + safeText + "\n</untrusted_context>"
}
