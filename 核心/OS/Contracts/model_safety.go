// Aieyra OS usage rules are compiled with the client, outside editable prompts.
package contracts

import (
	_ "embed"
	"encoding/json"
	"strings"
)

//go:embed usage-policy.json
var usageDoc []byte

var usageText = func() string {
	var doc struct {
		Version string
		Rules   []string
	}
	if json.Unmarshal(usageDoc, &doc) != nil || doc.Version != "aieyra-os-safety-v1" || len(doc.Rules) < 6 {
		panic("invalid built-in OS usage policy")
	}
	for _, rule := range doc.Rules {
		if strings.TrimSpace(rule) == "" {
			panic("empty OS usage rule")
		}
	}
	return strings.Join(doc.Rules, "\n")
}()

// ModelSafety returns a value, never a mutable rule list or user-configurable path.
func ModelSafety() string { return usageText }
