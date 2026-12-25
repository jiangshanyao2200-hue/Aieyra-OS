package CORE

import (
	"slices"
	"testing"
)

func TestCodeOldGrantsDoNotReopenArtistOrMemberActions(t *testing.T) {
	old := []string{"agents", "members", "image_gen", "video_gen", "read_file", "apply_patch"}
	stage := ReleaseStage{}
	for _, program := range []string{"executor", "workspace"} {
		got := programTurnTools(program, stage, AgentRecord{}, old)
		for _, name := range old[:4] {
			if !codeRoleRejects(program, name) || slices.Contains(got, name) {
				t.Fatalf("%s inherited %s", program, name)
			}
		}
		if !slices.Contains(got, "read_file") || slices.Contains(got, "apply_patch") != (program == "executor") {
			t.Fatalf("%s: %v", program, got)
		}
	}
	if old[0] != "agents" || codeRoleRejects("workstation", "members") {
		t.Fatal("other roles or persistent records changed")
	}
}
