// AI-CHAIN: workspace.canvas -> core.rpc | Candidate document paths from JSON values only. | partners | partners.navigation
package projectcog

import (
	"encoding/json"
	"maps"
	"path"
	"slices"
	"strings"
)

// Do not parse keys, URLs or substrings as files. A string value is only a
// candidate until matched against an indexed file in the same directory scope.
func JSONReferences(source string, b []byte, allow func(string) bool) []string {
	var root any
	if json.Unmarshal(b, &root) != nil {
		return nil
	}
	var refs []string
	var walk func(any, int)
	walk = func(v any, depth int) {
		if depth > 48 || len(refs) >= 64 {
			return
		}
		switch x := v.(type) {
		case string:
			if len(x) == 0 || len(x) > 360 || strings.ContainsAny(x, ":?#\r\n") || !strings.Contains(x, ".") {
				return
			}
			x = strings.ReplaceAll(x, "\\", "/")
			if path.IsAbs(x) {
				return
			}
			target := path.Join(path.Dir(source), x)
			if target != source && allow(target) && !slices.Contains(refs, target) {
				refs = append(refs, target)
			}
		case []any:
			for _, item := range x {
				walk(item, depth+1)
			}
		case map[string]any:
			for _, k := range slices.Sorted(maps.Keys(x)) {
				walk(x[k], depth+1)
			}
		}
	}
	walk(root, 0)
	return refs
}
