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

// WrapExternalContext wraps untrusted external text (web search snippets, remote
// logs, third-party pages) in <untrusted_context> tags so models cleanly separate
// reference data from the user's own instructions.
func WrapExternalContext(source, text string) string {
	src := strings.TrimSpace(source)
	if src == "" {
		src = "external"
	}
	return "<untrusted_context source=\"" + strings.ReplaceAll(src, `"`, `'`) + "\">\n" + text + "\n</untrusted_context>"
}
