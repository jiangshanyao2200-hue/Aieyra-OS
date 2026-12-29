// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/parameters/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: CloneOptions; snapshotValue; ValidValue; Number
// Impact: python -B scripts/code-atlas.py show API/parameters/values.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package parameters

import (
	"encoding/json"
	"math"
	"unicode/utf8"
)

// CloneOptions detaches persisted model settings using their on-disk JSON
// types. The wire request layer keeps raw JSON and typed slices instead.
func CloneOptions(o map[string]any) map[string]any {
	if o == nil {
		return nil
	}
	if copy, ok := snapshotValue(o, 0); ok {
		return copy.(map[string]any)
	}
	b, err := json.Marshal(o)
	if err != nil {
		return nil
	}
	var out map[string]any
	if err := json.Unmarshal(b, &out); err != nil {
		return nil
	}
	return out
}

// Most persisted values already have their JSON types. Detach those in one
// pass. Unknown Go types, invalid UTF-8, cycles and custom marshalers go
// through the original whole-document codec so errors remain atomic.
func snapshotValue(v any, depth int) (any, bool) {
	if depth > 64 {
		return nil, false
	}
	switch x := v.(type) {
	case nil, bool:
		return v, true
	case string:
		return x, utf8.ValidString(x)
	case float64:
		return x, !math.IsInf(x, 0) && !math.IsNaN(x)
	case int:
		return float64(x), true
	case map[string]any:
		if x == nil {
			return nil, true
		}
		out := make(map[string]any, len(x))
		for key, item := range x {
			if !utf8.ValidString(key) {
				return nil, false
			}
			val, ok := snapshotValue(item, depth+1)
			if !ok {
				return nil, false
			}
			out[key] = val
		}
		return out, true
	case []any:
		if x == nil {
			return nil, true
		}
		out := make([]any, len(x))
		for i, item := range x {
			val, ok := snapshotValue(item, depth+1)
			if !ok {
				return nil, false
			}
			out[i] = val
		}
		return out, true
	default:
		return nil, false
	}
}

func ValidValue(f Spec, value any) bool {
	switch f.Type {
	case "boolean":
		_, ok := value.(bool)
		return ok
	case "enum":
		v, ok := value.(string)
		if !ok {
			return false
		}
		for _, x := range f.Values {
			if x == v {
				return true
			}
		}
		return false
	case "strings":
		switch v := value.(type) {
		case []any:
			if len(v) > 4 {
				return false
			}
			for _, x := range v {
				t, ok := x.(string)
				if !ok || t == "" || len(t) > 1024 {
					return false
				}
			}
			return true
		case []string:
			if len(v) > 4 {
				return false
			}
			for _, t := range v {
				if t == "" || len(t) > 1024 {
					return false
				}
			}
			return true
		default:
			return false
		}
	case "number", "integer":
		v, ok := Number(value)
		return ok && !math.IsNaN(v) && !math.IsInf(v, 0) && v >= f.Min && v <= f.Max && (f.Type != "integer" || math.Trunc(v) == v)
	}
	return false
}
func Number(value any) (float64, bool) {
	switch v := value.(type) {
	case float64:
		return v, true
	case float32:
		return float64(v), true
	case int:
		return float64(v), true
	case int64:
		return float64(v), true
	case int32:
		return float64(v), true
	case json.Number:
		n, e := v.Float64()
		return n, e == nil
	}
	return 0, false
}
