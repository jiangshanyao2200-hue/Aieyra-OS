// AI-CHAIN: workspace.canvas -> core.rpc | Opt-in compound and identifier matching. | partners | partners.navigation
package projectcog

import (
	"slices"
	"strings"
	"unicode"
)

// Terms keeps English identifier boundaries (orderID, folder_name) and Han
// bigrams. Avoid splitting non-ASCII text into bytes.
func Terms(s string) []string {
	var result []string
	var buf strings.Builder
	var last, han rune
	emit := func() {
		if buf.Len() > 0 {
			result = append(result, strings.ToLower(buf.String()))
			buf.Reset()
		}
	}
	for _, r := range s {
		switch {
		case unicode.Is(unicode.Han, r):
			emit()
			if han != 0 {
				result = append(result, string([]rune{han, r}))
			}
			han = r
		case unicode.IsLetter(r) || unicode.IsDigit(r):
			if unicode.IsUpper(r) && unicode.IsLower(last) {
				emit()
			}
			buf.WriteRune(r)
			han = 0
		default:
			emit()
			han = 0
		}
		last = r
	}
	emit()
	return result
}

// Preserve the exact form first; expand only phrases with separators.
// A bare identifier stays exact unless the caller supplied other spellings.
func Variants(terms []string) []string {
	out := slices.Clone(terms)
	for _, term := range terms {
		if !strings.ContainsAny(term, " -_/") {
			continue
		}
		for _, w := range Terms(term) {
			if len(out) >= 12 {
				return out
			}
			if len(w) >= 2 && !slices.Contains(out, w) {
				out = append(out, w)
			}
		}
	}
	return out
}
