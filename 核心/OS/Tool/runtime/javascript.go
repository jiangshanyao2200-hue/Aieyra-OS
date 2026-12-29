// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Tool/runtime/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: JavaScript
// Impact: python -B scripts/code-atlas.py show Tool/runtime/javascript.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Package runtime prepares tool implementations for the host's existing execution service.
// It owns no permissions, processes, persistence, or client state.
package runtime

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/tool/contract"
)

const maxJavaScriptInputBytes = 1 << 20

func validateUniqueJSONInput(raw []byte) error {
	if len(raw) == 0 || len(raw) > maxJavaScriptInputBytes || !utf8.Valid(raw) {
		return fmt.Errorf("arguments must be bounded valid UTF-8 JSON")
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	if err := walkUniqueJSONValue(dec, 0); err != nil {
		return err
	}
	if _, err := dec.Token(); err != io.EOF {
		return fmt.Errorf("arguments must contain a single JSON value")
	}
	return nil
}

func walkUniqueJSONValue(dec *json.Decoder, depth int) error {
	if depth > 64 {
		return fmt.Errorf("arguments exceed maximum JSON nesting depth")
	}
	tok, err := dec.Token()
	if err != nil {
		return err
	}
	delim, ok := tok.(json.Delim)
	if !ok {
		return nil
	}
	switch delim {
	case '{':
		seen := map[string]bool{}
		for dec.More() {
			kTok, err := dec.Token()
			if err != nil {
				return err
			}
			key, ok := kTok.(string)
			if !ok {
				return fmt.Errorf("JSON object key must be a string")
			}
			if seen[key] {
				return fmt.Errorf("duplicate argument key: %s", key)
			}
			seen[key] = true
			if err := walkUniqueJSONValue(dec, depth+1); err != nil {
				return err
			}
		}
		end, err := dec.Token()
		if err != nil || end != json.Delim('}') {
			return fmt.Errorf("unterminated JSON object")
		}
		return nil
	case '[':
		for dec.More() {
			if err := walkUniqueJSONValue(dec, depth+1); err != nil {
				return err
			}
		}
		end, err := dec.Token()
		if err != nil || end != json.Delim(']') {
			return fmt.Errorf("unterminated JSON array")
		}
		return nil
	default:
		return fmt.Errorf("unexpected JSON delimiter")
	}
}

func JavaScript(tool contract.CustomTool, input json.RawMessage) (string, error) {
	if err := validateUniqueJSONInput(input); err != nil {
		return "", fmt.Errorf("arguments must be JSON: %w", err)
	}
	var args any
	if err := json.Unmarshal(input, &args); err != nil {
		return "", fmt.Errorf("arguments must be JSON: %w", err)
	}
	if err := contract.ValidateArguments(tool.Schema, args); err != nil {
		return "", err
	}
	data, err := json.Marshal(args)
	if err != nil {
		return "", err
	}
	return "const args=" + string(data) + ";\nconst __aieyra_result=await(async()=>{\n" + tool.Code + "\n})();\nif(__aieyra_result!==undefined)text(__aieyra_result);", nil
}
