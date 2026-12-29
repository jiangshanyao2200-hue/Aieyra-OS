// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Tool/contract/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: PackageTool; packageID; ParsePackageID; ValidPackageID; VersionedID; BaseCapability; strictJSON; DecodePackage
// Impact: python -B scripts/code-atlas.py show Tool/contract/package.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package contract

import (
	"bytes"
	"encoding/json"
	"fmt"
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"io"
	"path"
	"reflect"
	"regexp"
	"strings"
	"unicode/utf8"
)

// PackageTool is an immutable implementation resolved from a verified Mod.
// Host permissions, storage and execution remain outside this contract.
type PackageTool struct {
	CustomTool
	Manual string
	Kind   string
	Native string
}

var packageID = regexp.MustCompile(`^mod:([a-z][a-z0-9_-]{0,47}(?:\.[a-z][a-z0-9_-]{0,63})+)@([a-f0-9]{64})$`)

func ParsePackageID(id string) (string, string, bool) {
	p := packageID.FindStringSubmatch(id)
	if p == nil {
		return "", "", false
	}
	return p[1], p[2], true
}
func ValidPackageID(id string) bool { _, _, ok := ParsePackageID(id); return ok }
func VersionedID(id string) bool    { return ValidCustomID(id) || ValidPackageID(id) }

func BaseCapability(name string) bool {
	switch name {
	case "terminal", "exec_command", "write_stdin", "read_shell_output", "apply_patch", "view_image":
		return true
	}
	return false
}

var rawMessageType = reflect.TypeOf(json.RawMessage(nil))

func structJSONFields(t reflect.Type) map[string]reflect.Type {
	fields := map[string]reflect.Type{}
	var collect func(reflect.Type)
	collect = func(cur reflect.Type) {
		for cur != nil && cur.Kind() == reflect.Pointer {
			cur = cur.Elem()
		}
		if cur == nil || cur.Kind() != reflect.Struct {
			return
		}
		for i := 0; i < cur.NumField(); i++ {
			f := cur.Field(i)
			if !f.IsExported() {
				continue
			}
			tag := f.Tag.Get("json")
			if tag == "-" {
				continue
			}
			name := strings.Split(tag, ",")[0]
			if f.Anonymous && name == "" {
				collect(f.Type)
				continue
			}
			if name == "" {
				name = f.Name
			}
			fields[name] = f.Type
		}
	}
	collect(t)
	return fields
}

func validateStrictJSONObject(raw []byte, out any) error {
	dec := json.NewDecoder(bytes.NewReader(raw))
	tok, err := dec.Token()
	if err != nil {
		return err
	}
	if tok != json.Delim('{') {
		return fmt.Errorf("tool definition must be a JSON object")
	}
	if err := validateStrictJSONObjectBody(dec, reflect.TypeOf(out), 0); err != nil {
		return err
	}
	if _, err := dec.Token(); err != io.EOF {
		return fmt.Errorf("trailing tool definition data")
	}
	return nil
}

func validateStrictJSONObjectBody(dec *json.Decoder, target reflect.Type, depth int) error {
	if depth > 64 {
		return fmt.Errorf("tool definition exceeds maximum nesting depth")
	}
	for target != nil && target.Kind() == reflect.Pointer {
		target = target.Elem()
	}
	var fields map[string]reflect.Type
	var mapElem reflect.Type
	if target != nil && target != rawMessageType {
		switch target.Kind() {
		case reflect.Struct:
			fields = structJSONFields(target)
		case reflect.Map:
			mapElem = target.Elem()
		}
	}
	seen := map[string]bool{}
	for dec.More() {
		kTok, err := dec.Token()
		if err != nil {
			return err
		}
		key, ok := kTok.(string)
		if !ok {
			return fmt.Errorf("tool JSON key must be a string")
		}
		if seen[key] {
			return fmt.Errorf("duplicate tool JSON key: %s", key)
		}
		seen[key] = true
		var childType reflect.Type
		if fields != nil {
			ft, exists := fields[key]
			if !exists {
				return fmt.Errorf("unknown or invalid tool JSON field: %s", key)
			}
			childType = ft
		} else if mapElem != nil {
			childType = mapElem
		}
		if err := validateStrictJSONValue(dec, childType, depth+1); err != nil {
			return err
		}
	}
	end, err := dec.Token()
	if err != nil {
		return err
	}
	if end != json.Delim('}') {
		return fmt.Errorf("unterminated tool JSON object")
	}
	return nil
}

func validateStrictJSONValue(dec *json.Decoder, target reflect.Type, depth int) error {
	if depth > 64 {
		return fmt.Errorf("tool definition exceeds maximum nesting depth")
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
		return validateStrictJSONObjectBody(dec, target, depth)
	case '[':
		for target != nil && target.Kind() == reflect.Pointer {
			target = target.Elem()
		}
		var elemType reflect.Type
		if target != nil && target != rawMessageType && (target.Kind() == reflect.Slice || target.Kind() == reflect.Array) {
			elemType = target.Elem()
		}
		for dec.More() {
			if err := validateStrictJSONValue(dec, elemType, depth+1); err != nil {
				return err
			}
		}
		end, err := dec.Token()
		if err != nil {
			return err
		}
		if end != json.Delim(']') {
			return fmt.Errorf("unterminated tool JSON array")
		}
		return nil
	default:
		return fmt.Errorf("unexpected JSON delimiter")
	}
}

func strictJSON(raw []byte, value any) error {
	if len(raw) == 0 || len(raw) > 128<<10 || !utf8.Valid(raw) {
		return fmt.Errorf("invalid or oversized tool definition")
	}
	if err := validateStrictJSONObject(raw, value); err != nil {
		return err
	}
	d := json.NewDecoder(bytes.NewReader(raw))
	d.DisallowUnknownFields()
	if err := d.Decode(value); err != nil {
		return err
	}
	if d.Decode(new(any)) != io.EOF {
		return fmt.Errorf("trailing tool definition data")
	}
	return nil
}

func validToolEntryPath(entry string) bool {
	if entry == "" || len(entry) > 240 || !utf8.ValidString(entry) || strings.ContainsAny(entry, "\\:") || hasControlChar(entry) {
		return false
	}
	if strings.HasPrefix(entry, "/") || path.Clean(entry) != entry || entry == ".." || strings.HasPrefix(entry, "../") {
		return false
	}
	if !strings.HasSuffix(entry, ".js") && !strings.HasSuffix(entry, ".mjs") {
		return false
	}
	base := path.Base(entry)
	return base != ".js" && base != ".mjs" && !strings.HasPrefix(base, ".")
}

// DecodePackage binds both client presentations to the same execution output.
// Arbitrary renderer code is not a supported view contract.
func DecodePackage(files map[string][]byte, entry, manual, desktop, text string) (PackageTool, error) {
	var definition struct {
		Schema       string         `json:"schema"`
		Executor     string         `json:"executor"`
		Name         string         `json:"name"`
		Description  string         `json:"description"`
		Entry        string         `json:"entry"`
		Input        map[string]any `json:"input"`
		Capabilities []string       `json:"capabilities"`
	}
	var result PackageTool
	if err := strictJSON(files[entry], &definition); err != nil {
		return result, err
	}
	if definition.Schema != "aieyra.tool/1" || definition.Executor != "javascript/1" {
		return result, fmt.Errorf("unsupported tool execution contract")
	}
	if !validToolEntryPath(definition.Entry) {
		return result, fmt.Errorf("invalid tool entry path")
	}
	code, ok := files[definition.Entry]
	if !ok || len(code) == 0 || len(code) > 64<<10 || !utf8.Valid(code) {
		return result, fmt.Errorf("tool implementation missing, oversized or not UTF-8")
	}
	manualBytes, ok := files[manual]
	if !ok || len(manualBytes) > 32<<10 || !utf8.Valid(manualBytes) || strings.TrimSpace(string(manualBytes)) == "" {
		return result, fmt.Errorf("bounded tool manual is required")
	}
	var view struct {
		Schema string                     `json:"schema"`
		Result string                     `json:"result"`
		View   *protocol.ToolPresentation `json:"view"`
	}
	if err := strictJSON(files[desktop], &view); err != nil {
		return result, err
	}
	if view.Schema != "aieyra.tool-view/1" || view.Result != "output" || view.View == nil || view.View.Kind != "cards" && view.View.Kind != "table" || view.View.Kind == "table" && len(view.View.Columns) == 0 {
		return result, fmt.Errorf("unsupported desktop result binding")
	}
	var fallback struct {
		Schema string `json:"schema"`
		Result string `json:"result"`
		Format string `json:"format"`
	}
	if err := strictJSON(files[text], &fallback); err != nil {
		return result, err
	}
	if fallback.Schema != "aieyra.tool-text/1" || fallback.Result != "output" || fallback.Format != "json" {
		return result, fmt.Errorf("unsupported CLI result binding")
	}
	seen := map[string]bool{}
	for _, cap := range definition.Capabilities {
		if !BaseCapability(cap) || seen[cap] {
			return result, fmt.Errorf("unsupported or duplicate tool capability: %s", cap)
		}
		seen[cap] = true
	}
	result.CustomTool = CustomTool{Name: definition.Name, Description: definition.Description, Code: string(code), Schema: definition.Input, Capabilities: definition.Capabilities, Presentation: view.View}
	result.Manual = string(manualBytes)
	return result, ValidateCustom(result.CustomTool, true)
}
