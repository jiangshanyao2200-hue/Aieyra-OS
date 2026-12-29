// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Tool/contract/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: ValidateSchema; ValidateArguments; validateSchema; validateValue
// Impact: python -B scripts/code-atlas.py show Tool/contract/schema.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package contract

import (
	"encoding/json"
	"fmt"
	"math"
	"unicode/utf8"
)

func ValidateSchema(schema map[string]any) error { return validateSchema(schema, 0) }

// Arguments can arrive from a different client; reject a malformed schema before
// descending into it instead of panicking or treating an unknown type as valid.
func ValidateArguments(schema map[string]any, value any) error {
	if err := ValidateSchema(schema); err != nil {
		return err
	}
	return validateValue(schema, value, 0)
}

func validateSchema(schema map[string]any, depth int) error {
	if depth > 6 {
		return fmt.Errorf("schema nesting exceeds six levels")
	}
	for key := range schema {
		if key != "type" && key != "properties" && key != "required" && key != "additionalProperties" && key != "items" && key != "enum" && key != "description" {
			return fmt.Errorf("unsupported schema field %s", key)
		}
	}
	if desc, hasDesc := schema["description"]; hasDesc {
		s, ok := desc.(string)
		if !ok || len(s) > 2000 || !utf8.ValidString(s) {
			return fmt.Errorf("schema description must be a bounded UTF-8 string")
		}
	}
	switch schema["type"] {
	case "object":
		if _, hasEnum := schema["enum"]; hasEnum {
			return fmt.Errorf("enum must be a nonempty bounded array of primitive values")
		}
		if schema["additionalProperties"] != false {
			return fmt.Errorf("object schema requires additionalProperties:false")
		}
		props, ok := schema["properties"].(map[string]any)
		if !ok || len(props) > 32 {
			return fmt.Errorf("object properties invalid")
		}
		for key, v := range props {
			if key == "" || len(key) > 128 || key == "__proto__" || key == "constructor" || key == "prototype" || !utf8.ValidString(key) || hasControlChar(key) {
				return fmt.Errorf("property name invalid: %s", key)
			}
			child, ok := v.(map[string]any)
			if !ok {
				return fmt.Errorf("property schema invalid")
			}
			if err := validateSchema(child, depth+1); err != nil {
				return err
			}
		}
		if req, has := schema["required"]; has {
			items, ok := req.([]any)
			if !ok || len(items) > len(props) {
				return fmt.Errorf("required must be a bounded array")
			}
			seen := map[string]bool{}
			for _, v := range items {
				k, ok := v.(string)
				if !ok || props[k] == nil || seen[k] {
					return fmt.Errorf("required property is not defined or duplicated")
				}
				seen[k] = true
			}
		}
	case "array":
		if _, hasEnum := schema["enum"]; hasEnum {
			return fmt.Errorf("enum must be a nonempty bounded array of primitive values")
		}
		child, ok := schema["items"].(map[string]any)
		if !ok {
			return fmt.Errorf("array items invalid")
		}
		return validateSchema(child, depth+1)
	case "string", "number", "integer", "boolean":
		if values, present := schema["enum"]; present {
			items, ok := values.([]any)
			if !ok || len(items) == 0 || len(items) > 128 {
				return fmt.Errorf("enum must be a nonempty bounded array of primitive values")
			}
			base := map[string]any{"type": schema["type"]}
			for _, item := range items {
				if err := validateValue(base, item, depth); err != nil {
					return fmt.Errorf("enum value has the wrong type: %w", err)
				}
			}
		}
	default:
		return fmt.Errorf("unsupported schema type")
	}
	return nil
}
func validateValue(schema map[string]any, value any, depth int) error {
	if depth > 6 {
		return fmt.Errorf("argument nesting exceeds schema")
	}
	if values, ok := schema["enum"].([]any); ok {
		normalized := value
		if f, isFloat := normalized.(float64); isFloat && f == 0 {
			normalized = 0.0
		}
		b, err := json.Marshal(normalized)
		if err != nil {
			return fmt.Errorf("argument not in enum")
		}
		found := false
		for _, v := range values {
			candidate := v
			if f, isFloat := candidate.(float64); isFloat && f == 0 {
				candidate = 0.0
			}
			other, err := json.Marshal(candidate)
			if err == nil && string(b) == string(other) {
				found = true
				break
			}
		}
		if !found {
			return fmt.Errorf("argument not in enum")
		}
	}
	switch schema["type"] {
	case "object":
		v, ok := value.(map[string]any)
		if !ok {
			return fmt.Errorf("expected object")
		}
		props := schema["properties"].(map[string]any)
		if req, ok := schema["required"].([]any); ok {
			for _, key := range req {
				if _, ok = v[key.(string)]; !ok {
					return fmt.Errorf("missing required argument %s", key)
				}
			}
		}
		for key, value := range v {
			child, ok := props[key].(map[string]any)
			if !ok {
				return fmt.Errorf("unknown argument %s", key)
			}
			if e := validateValue(child, value, depth+1); e != nil {
				return fmt.Errorf("%s: %w", key, e)
			}
		}
	case "array":
		v, ok := value.([]any)
		if !ok || len(v) > 4096 {
			return fmt.Errorf("expected bounded array")
		}
		for _, item := range v {
			if e := validateValue(schema["items"].(map[string]any), item, depth+1); e != nil {
				return e
			}
		}
	case "string":
		s, ok := value.(string)
		if !ok || !utf8.ValidString(s) {
			return fmt.Errorf("expected valid UTF-8 string")
		}
	case "boolean":
		if _, ok := value.(bool); !ok {
			return fmt.Errorf("expected boolean")
		}
	case "number", "integer":
		v, ok := value.(float64)
		if !ok || math.IsNaN(v) || math.IsInf(v, 0) || schema["type"] == "integer" && math.Trunc(v) != v {
			return fmt.Errorf("expected number/integer")
		}
		if schema["type"] == "integer" && math.Abs(v) > 9007199254740991 {
			return fmt.Errorf("integer exceeds JavaScript safe range; use a decimal string schema for exact large values")
		}
	}
	return nil
}

func hasControlChar(s string) bool {
	for _, r := range s {
		if r < 0x20 || r == 0x7f {
			return true
		}
	}
	return false
}
