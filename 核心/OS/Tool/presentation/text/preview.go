// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Tool/presentation/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: Preview
// Impact: python -B scripts/code-atlas.py show Tool/presentation/text/preview.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Package text projects package tool receipts without losing output pages or errors.
package text

import (
	"bytes"
	"encoding/json"
	"io"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/tool/contract"
)

const maxPreviewBytes = 4 << 20

// The package's aieyra.tool-text/1 format=json contract preserves the entire
// receipt, including state, cell identity, output, errors and has_more.
func Preview(raw json.RawMessage) (string, bool) {
	if len(raw) == 0 || len(raw) > maxPreviewBytes || !utf8.Valid(raw) {
		return "", false
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	tok, err := dec.Token()
	if err != nil || tok != json.Delim('{') {
		return "", false
	}
	seen := map[string]bool{}
	var pkg string
	for dec.More() {
		kTok, kErr := dec.Token()
		if kErr != nil {
			return "", false
		}
		key, ok := kTok.(string)
		if !ok || seen[key] {
			return "", false
		}
		seen[key] = true
		if key == "package" {
			if err := dec.Decode(&pkg); err != nil {
				return "", false
			}
			continue
		}
		var skip json.RawMessage
		if err := dec.Decode(&skip); err != nil {
			return "", false
		}
	}
	end, err := dec.Token()
	if err != nil || end != json.Delim('}') {
		return "", false
	}
	if _, err := dec.Token(); err != io.EOF {
		return "", false
	}
	if !contract.ValidPackageID(pkg) {
		return "", false
	}
	var pretty bytes.Buffer
	if json.Indent(&pretty, raw, "", "  ") != nil {
		return "", false
	}
	return pretty.String(), true
}
