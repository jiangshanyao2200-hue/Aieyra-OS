// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Theme/contract/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: elements; Node; Rule; Definition; LayoutSpec; catalog; init; token; unsafeValue; css; properties; Decode; validateTrees
// Impact: python -B scripts/code-atlas.py show Theme/contract/definition.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Package contract describes theme layouts independently of a renderer.
package contract

import (
	"bytes"
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"regexp"
	"slices"
	"unicode/utf8"
)

//go:embed elements.json
var elements []byte

type Node struct {
	Slot     string            `json:"slot,omitempty"`
	Tag      string            `json:"tag,omitempty"`
	Label    string            `json:"label,omitempty"`
	Style    map[string]string `json:"style,omitempty"`
	Children []Node            `json:"children,omitempty"`
}
type Rule struct {
	Element    string            `json:"element"`
	State      string            `json:"state,omitempty"`
	Properties map[string]string `json:"properties"`
}
type Definition struct {
	Schema    string            `json:"schema"`
	Elements  string            `json:"elements"`
	Tokens    map[string]string `json:"tokens,omitempty"`
	Styles    []Rule            `json:"styles,omitempty"`
	Layouts   map[string]Node   `json:"layouts,omitempty"`
	Renderers map[string]Node   `json:"renderers,omitempty"`
	Assets    map[string]Asset  `json:"assets,omitempty"`
	Sounds    map[string]string `json:"sounds,omitempty"`
	Presets   map[string]Preset `json:"presets,omitempty"`
}

type LayoutSpec struct {
	Slots  map[string]string `json:"slots"`
	Inline bool              `json:"inline"`
}

var catalog struct {
	Version    string                `json:"version"`
	Surfaces   map[string]LayoutSpec `json:"surfaces"`
	Renderers  map[string]LayoutSpec `json:"renderers"`
	Elements   map[string]string     `json:"elements"`
	States     map[string]string     `json:"states"`
	Properties []string              `json:"properties"`
}

func init() {
	if err := json.Unmarshal(elements, &catalog); err != nil {
		panic(err)
	}
}

var token = regexp.MustCompile(`^--ui-[a-z0-9-]{1,64}$`)
var unsafeValue = regexp.MustCompile(`(?i)[\\;{}<>@\x00-\x1f\x7f]|/\*|\*/|(?:url|-webkit-image-set|image-set|image|cross-fade|element|paint|expression|attr|src)\s*\(|(?:javascript|vbscript|data|blob|file):|https?:`)

func hasControlChar(s string) bool {
	for _, r := range s {
		if r < 0x20 || r == 0x7f {
			return true
		}
	}
	return false
}

func rejectDuplicateJSONKeys(raw []byte) error {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	if err := checkJSONValueNoDup(dec, 0); err != nil {
		return err
	}
	if _, err := dec.Token(); err != io.EOF {
		return fmt.Errorf("theme definition has trailing content")
	}
	return nil
}

func checkJSONValueNoDup(dec *json.Decoder, depth int) error {
	if depth > 64 {
		return fmt.Errorf("theme definition exceeds maximum nesting depth")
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
				return fmt.Errorf("theme JSON key must be a string")
			}
			if seen[key] {
				return fmt.Errorf("duplicate theme JSON key: %s", key)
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
			return fmt.Errorf("unterminated theme JSON object")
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
			return fmt.Errorf("unterminated theme JSON array")
		}
		return nil
	default:
		return fmt.Errorf("unexpected JSON delimiter")
	}
}

func balancedQuotes(v string) bool {
	var quote byte
	for i := 0; i < len(v); i++ {
		c := v[i]
		if quote != 0 {
			if c == quote {
				quote = 0
			}
		} else if c == '"' || c == '\'' {
			quote = c
		}
	}
	return quote == 0
}

func css(v string) bool {
	return len(v) <= 512 && !unsafeValue.MatchString(v) && balancedQuotes(v)
}

func exactKeys(m map[string]any, allowed []string, label string) error {
	for k, v := range m {
		if !slices.Contains(allowed, k) {
			return fmt.Errorf("%s: unknown or wrong-case field %s", label, k)
		}
		if v == nil {
			return fmt.Errorf("%s.%s must not be null", label, k)
		}
	}
	return nil
}

func validateRawRule(raw any) error {
	m, ok := raw.(map[string]any)
	if !ok {
		return fmt.Errorf("style rule must be an object")
	}
	if err := exactKeys(m, []string{"element", "state", "properties"}, "style"); err != nil {
		return err
	}
	if state, exists := m["state"]; exists {
		if s, ok := state.(string); !ok || s == "" {
			return fmt.Errorf("style.state must be a non-empty string")
		}
	}
	if props, exists := m["properties"]; exists {
		pm, ok := props.(map[string]any)
		if !ok {
			return fmt.Errorf("style.properties must be an object")
		}
		for k, v := range pm {
			if _, ok := v.(string); !ok {
				return fmt.Errorf("style.properties.%s must be a string", k)
			}
		}
	}
	return nil
}

func validateRawNode(raw any, depth int) error {
	if depth > 13 {
		return fmt.Errorf("theme layout is too complex")
	}
	m, ok := raw.(map[string]any)
	if !ok {
		return fmt.Errorf("layout node must be an object")
	}
	if err := exactKeys(m, []string{"slot", "tag", "label", "style", "children"}, "layout node"); err != nil {
		return err
	}
	if slot, exists := m["slot"]; exists {
		if s, ok := slot.(string); !ok || s == "" {
			return fmt.Errorf("layout node slot must be a non-empty string")
		}
	}
	if tag, exists := m["tag"]; exists {
		if s, ok := tag.(string); !ok || s == "" {
			return fmt.Errorf("layout node tag must be a non-empty string")
		}
	}
	if style, exists := m["style"]; exists {
		sm, ok := style.(map[string]any)
		if !ok {
			return fmt.Errorf("layout node style must be an object")
		}
		for k, v := range sm {
			if _, ok := v.(string); !ok {
				return fmt.Errorf("layout node style.%s must be a string", k)
			}
		}
	}
	if children, exists := m["children"]; exists {
		list, ok := children.([]any)
		if !ok {
			return fmt.Errorf("layout node children must be an array")
		}
		for _, child := range list {
			if err := validateRawNode(child, depth+1); err != nil {
				return err
			}
		}
	}
	return nil
}

func validateRawThemeShape(raw []byte) error {
	var doc any
	if err := json.Unmarshal(raw, &doc); err != nil {
		return err
	}
	root, ok := doc.(map[string]any)
	if !ok {
		return fmt.Errorf("theme must be a JSON object")
	}
	if err := exactKeys(root, []string{"schema", "elements", "tokens", "styles", "layouts", "renderers", "assets", "presets", "sounds"}, "theme"); err != nil {
		return err
	}
	for _, mapField := range []string{"tokens", "sounds"} {
		if rawMap, exists := root[mapField]; exists {
			m, ok := rawMap.(map[string]any)
			if !ok {
				return fmt.Errorf("theme %s must be an object", mapField)
			}
			for k, v := range m {
				if _, ok := v.(string); !ok {
					return fmt.Errorf("theme %s.%s must be a string", mapField, k)
				}
			}
		}
	}
	if rawStyles, exists := root["styles"]; exists {
		list, ok := rawStyles.([]any)
		if !ok {
			return fmt.Errorf("theme styles must be an array")
		}
		for _, item := range list {
			if err := validateRawRule(item); err != nil {
				return err
			}
		}
	}
	for _, treeField := range []string{"layouts", "renderers"} {
		if rawTrees, exists := root[treeField]; exists {
			m, ok := rawTrees.(map[string]any)
			if !ok {
				return fmt.Errorf("theme %s must be an object", treeField)
			}
			for _, tree := range m {
				if err := validateRawNode(tree, 0); err != nil {
					return err
				}
			}
		}
	}
	if rawAssets, exists := root["assets"]; exists {
		m, ok := rawAssets.(map[string]any)
		if !ok {
			return fmt.Errorf("theme assets must be an object")
		}
		for _, asset := range m {
			am, ok := asset.(map[string]any)
			if !ok {
				return fmt.Errorf("theme asset must be an object")
			}
			if err := exactKeys(am, []string{"path", "mime", "fallback"}, "asset"); err != nil {
				return err
			}
		}
	}
	if rawPresets, exists := root["presets"]; exists {
		pm, ok := rawPresets.(map[string]any)
		if !ok {
			return fmt.Errorf("theme presets must be an object")
		}
		for _, preset := range pm {
			entry, ok := preset.(map[string]any)
			if !ok {
				return fmt.Errorf("theme preset must be an object")
			}
			if err := exactKeys(entry, []string{"name", "extends", "values"}, "preset"); err != nil {
				return err
			}
			vals, ok := entry["values"].(map[string]any)
			if !ok {
				return fmt.Errorf("preset values must be an object")
			}
			for group, patch := range vals {
				switch group {
				case "styles":
					if patch == nil {
						continue
					}
					list, ok := patch.([]any)
					if !ok {
						return fmt.Errorf("preset styles must be an array or null")
					}
					for _, item := range list {
						if err := validateRawRule(item); err != nil {
							return err
						}
					}
				case "tokens":
					tm, ok := patch.(map[string]any)
					if !ok {
						return fmt.Errorf("preset tokens must be an object")
					}
					for k, v := range tm {
						if v != nil {
							if _, ok := v.(string); !ok {
								return fmt.Errorf("preset token %s must be a string or null", k)
							}
						}
					}
				case "layouts", "renderers":
					tm, ok := patch.(map[string]any)
					if !ok {
						return fmt.Errorf("preset %s must be an object", group)
					}
					for _, v := range tm {
						if v != nil {
							if err := validateRawNode(v, 0); err != nil {
								return err
							}
						}
					}
				default:
					return fmt.Errorf("preset values: unknown or wrong-case field %s", group)
				}
			}
		}
	}
	return nil
}
func properties(v map[string]string, assets map[string]Asset) error {
	for k, value := range v {
		if !slices.Contains(catalog.Properties, k) || !css(value) || !assetProperty(k, value, assets) {
			return fmt.Errorf("unsupported theme property: %s", k)
		}
	}
	return nil
}

func Decode(raw []byte) (Definition, error) {
	var p Definition
	if len(raw) > 65536 {
		return p, fmt.Errorf("theme definition exceeds 64 KiB")
	}
	if !utf8.Valid(raw) {
		return p, fmt.Errorf("theme definition must be valid UTF-8")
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
		return p, fmt.Errorf("theme definition has trailing content")
	}
	if err := validateRawThemeShape(raw); err != nil {
		return p, err
	}
	var envelope struct {
		Presets json.RawMessage `json:"presets"`
		Sounds  json.RawMessage `json:"sounds"`
	}
	if err := json.Unmarshal(raw, &envelope); err != nil {
		return p, err
	}
	if bytes.Equal(bytes.TrimSpace(envelope.Presets), []byte("null")) {
		return p, fmt.Errorf("theme presets must be an object")
	}
	if bytes.Equal(bytes.TrimSpace(envelope.Sounds), []byte("null")) {
		return p, fmt.Errorf("theme sounds must be an object")
	}
	if err := validateSounds(p.Sounds, p.Assets); err != nil {
		return p, err
	}
	if p.Schema != "aieyra.theme/1" || p.Elements != catalog.Version {
		return p, fmt.Errorf("unsupported theme or element contract")
	}
	if err := validateAssets(p.Assets); err != nil {
		return p, err
	}
	for k, v := range p.Tokens {
		if !token.MatchString(k) || !css(v) || assetCall.MatchString(v) {
			return p, fmt.Errorf("invalid theme token: %s", k)
		}
	}
	if len(p.Styles) > 256 {
		return p, fmt.Errorf("too many theme styles")
	}
	for _, r := range p.Styles {
		if _, ok := catalog.Elements[r.Element]; !ok {
			return p, fmt.Errorf("unknown theme element: %s", r.Element)
		}
		state := r.State
		if state == "" {
			state = "default"
		}
		if _, ok := catalog.States[state]; !ok {
			return p, fmt.Errorf("unknown theme state: %s", state)
		}
		if err := properties(r.Properties, p.Assets); err != nil {
			return p, err
		}
	}
	if err := validateTrees(p.Layouts, catalog.Surfaces, p.Assets); err != nil {
		return p, err
	}
	if err := validateTrees(p.Renderers, catalog.Renderers, p.Assets); err != nil {
		return p, err
	}
	if err := validatePresets(p); err != nil {
		return p, err
	}
	return p, nil
}

func validateTrees(trees map[string]Node, specs map[string]LayoutSpec, assets map[string]Asset) error {
	for surface, tree := range trees {
		spec, ok := specs[surface]
		if !ok {
			return fmt.Errorf("unknown theme surface or content schema: %s", surface)
		}
		seen, count := map[string]bool{}, 0
		var walk func(Node, int) error
		walk = func(n Node, depth int) error {
			count++
			if count > 128 || depth > 12 {
				return fmt.Errorf("theme layout is too complex")
			}
			if err := properties(n.Style, assets); err != nil {
				return err
			}
			if n.Slot != "" {
				if _, ok := spec.Slots[n.Slot]; !ok || seen[n.Slot] || n.Children != nil || n.Tag != "" || n.Label != "" {
					return fmt.Errorf("invalid or duplicate theme slot: %s", n.Slot)
				}
				seen[n.Slot] = true
				return nil
			}
			if !slices.Contains([]string{"", "div", "section", "article", "header", "footer", "nav", "aside", "main", "span"}, n.Tag) || len(n.Label) > 160 || !utf8.ValidString(n.Label) || hasControlChar(n.Label) {
				return fmt.Errorf("unsupported theme container")
			}
			if spec.Inline && n.Tag != "span" {
				return fmt.Errorf("theme attachment containers must be spans")
			}
			if len(n.Children) == 0 {
				return fmt.Errorf("theme container needs children")
			}
			for _, child := range n.Children {
				if err := walk(child, depth+1); err != nil {
					return err
				}
			}
			return nil
		}
		if err := walk(tree, 0); err != nil {
			return err
		}
		for slot := range spec.Slots {
			if !seen[slot] {
				return fmt.Errorf("theme omits required slot: %s.%s", surface, slot)
			}
		}
	}
	return nil
}
