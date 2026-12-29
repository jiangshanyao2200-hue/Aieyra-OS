// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Program/contract/AGENTS.md | ring 1
// Chains: program
// Regions: Operation; Desktop; Navigation; Definition; Decode
// Impact: python -B scripts/code-atlas.py show Program/contract/definition.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Package contract describes programs independently of a client or installer.
package contract

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"path"
	"regexp"
	"strings"
	"unicode/utf8"
)

type Operation struct {
	ID          string `json:"id"`
	Description string `json:"description"`
}
type Desktop struct {
	Entry      string      `json:"entry"`
	Native     string      `json:"native,omitempty"`
	Navigation *Navigation `json:"navigation,omitempty"`
}
type Navigation struct {
	Order      int    `json:"order"`
	Tab        string `json:"tab"`
	Host       string `json:"host"`
	Background string `json:"background,omitempty"`
}
type Definition struct {
	Schema     string      `json:"schema"`
	Mode       string      `json:"mode"`
	Desktop    Desktop     `json:"desktop"`
	Operations []Operation `json:"operations"`
}

func Decode(raw []byte, files map[string]bool) (Definition, error) {
	var p Definition
	if len(raw) > 65536 {
		return p, fmt.Errorf("program definition exceeds 64 KiB")
	}
	if !utf8.Valid(raw) {
		return p, fmt.Errorf("program definition must be valid UTF-8")
	}
	if err := rejectDuplicateJSONKeys(raw); err != nil {
		return p, err
	}
	d := json.NewDecoder(bytes.NewReader(raw))
	d.DisallowUnknownFields()
	if err := d.Decode(&p); err != nil {
		return p, err
	}
	if d.Decode(new(any)) != io.EOF {
		return p, fmt.Errorf("program definition has trailing content")
	}
	if p.Schema != "aieyra.program/1" || p.Mode != "observed" && p.Mode != "collaborative" && p.Mode != "human" {
		return p, fmt.Errorf("program schema or use mode is unsupported")
	}
	process := p.Desktop.Native != "" && p.Desktop.Navigation != nil && p.Desktop.Navigation.Host == "process"
	suffix := ".html"
	if process {
		suffix = ".mjs"
	}
	if !validProgramEntry(p.Desktop.Entry, suffix) || !files[p.Desktop.Entry] {
		return p, fmt.Errorf("program desktop entry is missing or unsupported")
	}
	if p.Desktop.Native != "" {
		if !regexp.MustCompile(`^[a-z][a-z0-9_-]{0,47}$`).MatchString(p.Desktop.Native) || p.Desktop.Navigation == nil {
			return p, fmt.Errorf("native program requires a host adapter and navigation")
		}
		n := p.Desktop.Navigation
		if n.Order < 0 || n.Order > 64 || !regexp.MustCompile(`^[a-z][a-z0-9_-]{0,63}$`).MatchString(n.Tab) || n.Host != "surface" && n.Host != "browser" && n.Host != "process" || n.Background != "" && n.Background != "sleep" {
			return p, fmt.Errorf("invalid native program navigation")
		}
	} else if p.Desktop.Navigation != nil {
		return p, fmt.Errorf("native navigation requires a host adapter")
	}
	if len(p.Operations) > 64 || p.Mode == "human" && len(p.Operations) > 0 || p.Mode != "human" && len(p.Operations) == 0 {
		return p, fmt.Errorf("program operation list does not match its use mode")
	}
	seen := map[string]bool{}
	pattern := regexp.MustCompile(`^[a-z][a-z0-9_.-]{0,63}$`)
	for _, op := range p.Operations {
		if !pattern.MatchString(op.ID) || op.ID == "snapshot" || seen[op.ID] || strings.TrimSpace(op.Description) == "" || len(op.Description) > 2048 || hasDisallowedControl(op.Description) {
			return p, fmt.Errorf("program operation is invalid or duplicated")
		}
		seen[op.ID] = true
	}
	return p, nil
}

func hasDisallowedControl(s string) bool {
	for _, r := range s {
		if (r < 0x20 && r != '\n' && r != '\t') || r == 0x7f {
			return true
		}
	}
	return false
}

func validProgramEntry(entry, suffix string) bool {
	if entry == "" || len(entry) > 240 || !utf8.ValidString(entry) || !strings.HasSuffix(entry, suffix) {
		return false
	}
	if strings.HasPrefix(entry, "/") || strings.ContainsAny(entry, "\\:") || path.Clean(entry) != entry {
		return false
	}
	for _, r := range entry {
		if r < 0x20 || r == 0x7f {
			return false
		}
	}
	for _, seg := range strings.Split(entry, "/") {
		if seg == "" || seg == "." || seg == ".." {
			return false
		}
	}
	return true
}

func rejectDuplicateJSONKeys(raw []byte) error {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	if err := checkJSONValueNoDup(dec, 0); err != nil {
		return err
	}
	if _, err := dec.Token(); err != io.EOF {
		return fmt.Errorf("program JSON has trailing content")
	}
	return nil
}

func checkJSONValueNoDup(dec *json.Decoder, depth int) error {
	if depth > 64 {
		return fmt.Errorf("program JSON exceeds maximum nesting depth")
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
				return fmt.Errorf("program JSON key must be a string")
			}
			if seen[key] {
				return fmt.Errorf("duplicate program JSON key: %s", key)
			}
			seen[key] = true
			if err := checkJSONValueNoDup(dec, depth+1); err != nil {
				return err
			}
		}
		end, err := dec.Token()
		if err != nil {
			return err
		}
		if end != json.Delim('}') {
			return fmt.Errorf("unterminated program JSON object")
		}
		return nil
	case '[':
		for dec.More() {
			if err := checkJSONValueNoDup(dec, depth+1); err != nil {
				return err
			}
		}
		end, err := dec.Token()
		if err != nil {
			return err
		}
		if end != json.Delim(']') {
			return fmt.Errorf("unterminated program JSON array")
		}
		return nil
	default:
		return fmt.Errorf("unexpected JSON delimiter")
	}
}
