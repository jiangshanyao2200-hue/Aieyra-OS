package adapter

import "testing"

func TestStage112AdapterRejectsTraversalAndQueryCharsInModelAliasesAndRoutes(t *testing.T) {
	for _, bad := range []string{
		"vendor/../admin",
		"../secret",
		"model?key=evil",
		"model#frag",
		`vendor\model`,
		"model%2f..%2fadmin",
	} {
		d := Definition{
			Schema:       "aieyra.api/1",
			Protocol:     "google_generate",
			Path:         "/models/{model}:generateContent",
			ModelAliases: map[string]string{"logical": bad},
		}
		if err := d.Validate(); err == nil {
			t.Fatalf("Validate accepted dangerous ModelAlias %q", bad)
		}
		clean := Definition{
			Schema:   "aieyra.api/1",
			Protocol: "google_generate",
			Path:     "/models/{model}:generateContent",
		}
		if _, _, _, err := clean.Prepare("https://example.test/v1", "google_generate", bad, false, map[string]any{}); err == nil {
			t.Fatalf("Prepare accepted dangerous wire model %q", bad)
		}
	}
}
