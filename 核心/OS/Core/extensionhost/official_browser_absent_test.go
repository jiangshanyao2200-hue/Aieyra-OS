//go:build aieyra_no_official_programs

package extensionhost

import (
	program "github.com/aieyra/aieyra-os/program/official"
	"testing"
)

func TestLightweightBrowserAbsent(t *testing.T) {
	if len(program.Folders()) != 0 || !assertRetiredProgramUnavailable(t, "aieyra.browser") {
		t.Fatal("unexpected native content in a lightweight edition")
	}
	if _, err := program.PackageFiles("browser"); err == nil {
		t.Fatal("lightweight host exposed browser payload")
	}
}
