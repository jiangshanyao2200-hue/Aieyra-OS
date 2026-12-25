package CORE

import (
	"encoding/hex"
	"encoding/json"
	"fmt"
)

// Only the desktop shell can authorize a preview. An incoming draft is
// inert JSON. The host validates its exact schema and limits before use.
func validateNaviCandidate(action, value string) error {
	switch action {
	case "plugin_create", "source_patch":
		var obj map[string]json.RawMessage
		if len(value) > 8192 || json.Unmarshal([]byte(value), &obj) != nil || len(obj) == 0 {
			return fmt.Errorf("需要不超过 8192 字节的 JSON 对象")
		}
	case "plugin_read", "plugin_load", "plugin_test", "plugin_trial", "plugin_run", "plugin_rollback", "plugin_discard",
		"plugin_wait", "source_wait", "source_test", "source_preview", "source_undo":
		if _, err := hex.DecodeString(value); len(value) != 64 || err != nil {
			return fmt.Errorf("请使用当前版本的 SHA-256 摘要")
		}
	}
	return nil
}
