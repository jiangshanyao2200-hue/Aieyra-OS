package main

import (
	"reflect"
	"testing"
)

func TestStage132ParseDismissIDs(t *testing.T) {
	if got := parseDismissIDs(""); got != nil {
		t.Fatalf("expected nil for empty dismiss string, got %#v", got)
	}
	if got := parseDismissIDs(" , , "); got != nil {
		t.Fatalf("expected nil for whitespace-only dismiss string, got %#v", got)
	}
	want := []string{"err-1", "err-2"}
	if got := parseDismissIDs(" err-1 , , err-2 "); !reflect.DeepEqual(got, want) {
		t.Fatalf("expected %#v, got %#v", want, got)
	}
}

func TestStage132InspectRejectsUnsafeLocalAppData(t *testing.T) {
	for _, bad := range []string{`\\attacker\share\Local`, `\/attacker\share\Local`, `/\attacker\share\Local`, `\??\C:\Users\demo`} {
		t.Setenv("LOCALAPPDATA", bad)
		if _, err := inspect("research", false, ""); err == nil {
			t.Fatalf("expected inspect to reject unsafe LOCALAPPDATA %q", bad)
		}
	}
}
