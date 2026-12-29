package program

import "testing"

func TestAllowsProgramEnforcesRowEditionConsistentWithCatalog(t *testing.T) {
	t.Setenv("AIEYRA_EDITION_MODULES", "")
	t.Setenv("AIEYRA_EDITION_CAPABILITIES", "")
	t.Setenv("AIEYRA_PRODUCT_EDITION", "nonexistent-edition-test")

	for _, row := range definitions {
		if row.Edition == "" {
			continue
		}
		if AllowsProgram(row.ID) {
			t.Fatalf("AllowsProgram(%q) bypassed Edition=%q gate under edition=nonexistent-edition-test", row.ID, row.Edition)
		}
		if _, found := Find(row.ID); found {
			t.Fatalf("Find(%q) unexpectedly matched under wrong edition", row.ID)
		}
	}
}
