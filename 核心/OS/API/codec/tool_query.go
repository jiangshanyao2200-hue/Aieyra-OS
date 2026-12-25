// AI-CHAIN: core.provider -> core.sanitizer | A model may request a local lookup but it cannot supply the result. | models | models.binding
package codec

import (
	"encoding/json"
	"strings"
	"unicode"
)

// ToolSearchCall contains just the portable call fields. In particular, an
// untrusted historical record may never reintroduce a schema or a tool result.
type ToolSearchCall struct {
	Type      string `json:"type"`
	ID        string `json:"id,omitempty"`
	CallID    string `json:"call_id"`
	Execution string `json:"execution"`
	Status    string `json:"status,omitempty"`
	Arguments struct {
		Query string `json:"query"`
	} `json:"arguments"`
}

func (item ToolSearchCall) Valid() bool {
	return item.Type == "tool_search_call" && item.Execution == "client" &&
		(item.Status == "" || item.Status == "completed") &&
		item.CallID != "" && len(item.CallID) <= 512 && strings.TrimSpace(item.CallID) == item.CallID && strings.IndexFunc(item.CallID, unicode.IsControl) < 0 &&
		len(item.ID) <= 512 && strings.IndexFunc(item.ID, unicode.IsControl) < 0 &&
		strings.TrimSpace(item.Arguments.Query) != "" && len(item.Arguments.Query) <= 256 && strings.IndexFunc(item.Arguments.Query, unicode.IsControl) < 0
}

func ReadToolSearchCall(raw json.RawMessage) (item ToolSearchCall, ok bool) {
	if len(raw) > 16<<10 || json.Unmarshal(raw, &item) != nil {
		return item, false
	}
	return item, item.Valid()
}
