// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: decodeStrictJSONObject; strictCanonicalString; strictCanonicalBool
// Impact: python -B scripts/code-atlas.py show Core/strict_json.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"strings"
)

// decodeStrictJSONObject parses a single JSON object while rejecting duplicate
// keys (including case-folded duplicates like "action" + "Action") and trailing
// tokens. Re-marshaling the parsed map guarantees Go policy gates and
// case-sensitive downstream receivers (Node JSON.parse or Go maps) agree on
// the exact key/value set.
func decodeStrictJSONObject(raw json.RawMessage) (map[string]json.RawMessage, error) {
	dec := json.NewDecoder(bytes.NewReader(raw))
	tok, err := dec.Token()
	if err != nil {
		return nil, err
	}
	delim, ok := tok.(json.Delim)
	if !ok || delim != '{' {
		return nil, fmt.Errorf("arguments 必须为对象")
	}
	obj := make(map[string]json.RawMessage)
	seenFolded := make(map[string]struct{})
	for dec.More() {
		keyTok, err := dec.Token()
		if err != nil {
			return nil, err
		}
		key, ok := keyTok.(string)
		if !ok {
			return nil, fmt.Errorf("arguments 键名无效")
		}
		folded := strings.ToLower(key)
		if _, dup := seenFolded[folded]; dup {
			return nil, fmt.Errorf("arguments 包含重复键: %s", key)
		}
		seenFolded[folded] = struct{}{}
		var val json.RawMessage
		if err := dec.Decode(&val); err != nil {
			return nil, err
		}
		obj[key] = val
	}
	endTok, err := dec.Token()
	if err != nil {
		return nil, err
	}
	if endDelim, ok := endTok.(json.Delim); !ok || endDelim != '}' {
		return nil, fmt.Errorf("arguments 格式无效")
	}
	if err := dec.Decode(&struct{}{}); err != io.EOF {
		return nil, fmt.Errorf("arguments 包含多余内容")
	}
	return obj, nil
}

// strictCanonicalString reads an exact lowercase string key from obj and
// rejects any case-folded alias (such as "Action" for "action").
func strictCanonicalString(obj map[string]json.RawMessage, key string) (string, bool, error) {
	for k := range obj {
		if k != key && strings.EqualFold(k, key) {
			return "", false, fmt.Errorf("参数键名大小写不规范: %s", k)
		}
	}
	raw, exists := obj[key]
	if !exists {
		return "", false, nil
	}
	var value string
	if err := json.Unmarshal(raw, &value); err != nil {
		return "", true, err
	}
	return value, true, nil
}

// strictCanonicalBool reads an exact lowercase bool key from obj and rejects
// any case-folded alias (such as "Confirmed" for "confirmed").
func strictCanonicalBool(obj map[string]json.RawMessage, key string) (bool, bool, error) {
	for k := range obj {
		if k != key && strings.EqualFold(k, key) {
			return false, false, fmt.Errorf("参数键名大小写不规范: %s", k)
		}
	}
	raw, exists := obj[key]
	if !exists {
		return false, false, nil
	}
	var value bool
	if err := json.Unmarshal(raw, &value); err != nil {
		return false, true, err
	}
	return value, true, nil
}
