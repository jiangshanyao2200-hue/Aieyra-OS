package contract

import "testing"

func TestStage112SchemaRejectsPrototypePropertyKeys(t *testing.T) {
	for _, badKey := range []string{"__proto__", "constructor", "prototype"} {
		schema := map[string]any{
			"type":                 "object",
			"additionalProperties": false,
			"properties": map[string]any{
				badKey: map[string]any{"type": "string"},
			},
		}
		if err := ValidateSchema(schema); err == nil {
			t.Fatalf("ValidateSchema accepted prototype-polluting property key %q", badKey)
		}
	}
}
