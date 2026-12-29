package contract

import "testing"

func TestStage118DecodeRejectsDuplicateKeysAndSpaceKeys(t *testing.T) {
	// Duplicate exact or case-folded JSON keys must be rejected.
	for _, raw := range []string{
		`{"schema":"bad","schema":"aieyra.halo/1","preset":"classic"}`,
		`{"Schema":"bad","schema":"aieyra.halo/1","preset":"classic"}`,
		`{"schema":"aieyra.halo/1","layers":[{"id":"a","ID":"b","shape":"ellipse","cx":50,"cy":50,"rx":10,"ry":10}]}`,
	} {
		if _, err := Decode([]byte(raw)); err == nil {
			t.Fatalf("Decode accepted duplicate JSON keys: %s", raw)
		}
	}

	// Keys containing spaces matching adjacent allowed names must be rejected by exactKeys.
	if exactKeys(map[string]any{"schema preset": "classic"}, rootKeys) {
		t.Fatal("exactKeys accepted space-joined key 'schema preset'")
	}

	// Valid classic definition still decodes cleanly.
	if _, err := Decode([]byte(`{"schema":"aieyra.halo/1","preset":"classic"}`)); err != nil {
		t.Fatalf("valid classic halo rejected: %v", err)
	}
}
