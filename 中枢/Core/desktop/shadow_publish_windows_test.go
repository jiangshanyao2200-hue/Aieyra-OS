//go:build windows

package desktop

import (
	"errors"
	"path/filepath"
	"strings"
	"testing"

	"golang.org/x/sys/windows"
)

func TestShadowNameRequiresSharedGuard(t *testing.T) {
	for _, pruning := range []bool{false, true} {
		name := "launcher-holds-image"
		if pruning {
			name = "cleaner-holds-image"
		}
		t.Run(name, func(t *testing.T) {
			target := filepath.Join(t.TempDir(), "sample.exe")
			release, err := holdShadowName(target, pruning)
			if err != nil {
				t.Fatal(err)
			}
			defer release()
			orig := createShadowEventFn
			t.Cleanup(func() { createShadowEventFn = orig })
			var tried []string
			createShadowEventFn = func(reset, signal uint32, name string) (windows.Handle, error) {
				tried = append(tried, name)
				if strings.HasPrefix(name, "Global\\") {
					return 0, windows.ERROR_ACCESS_DENIED
				}
				return orig(reset, signal, name)
			}
			other, err := holdShadowName(target, !pruning)
			if other != nil {
				other()
				t.Fatal("launcher and cleaner overlapped under different guards")
			}
			if !errors.Is(err, windows.ERROR_ACCESS_DENIED) || len(tried) != 1 || !strings.HasPrefix(tried[0], "Global\\AieyraShadow-") {
				t.Fatalf("expected a single failed shared claim, got %v, %v", tried, err)
			}
		})
	}
}

func TestShadowNameScopesEventToUserSID(t *testing.T) {
	origSID := currentUserSIDFn
	origCreate := createShadowEventFn
	t.Cleanup(func() {
		currentUserSIDFn = origSID
		createShadowEventFn = origCreate
	})
	var names []string
	createShadowEventFn = func(reset, signal uint32, name string) (windows.Handle, error) {
		names = append(names, name)
		return 0, windows.ERROR_ACCESS_DENIED
	}
	target := filepath.Join(t.TempDir(), "sample.exe")
	currentUserSIDFn = func() string { return "S-1-5-21-1001" }
	_, _ = holdShadowName(target, false)
	currentUserSIDFn = func() string { return "S-1-5-21-1002" }
	_, _ = holdShadowName(target, false)
	if len(names) != 2 || names[0] == names[1] || !strings.HasPrefix(names[0], "Global\\AieyraShadow-") || !strings.HasPrefix(names[1], "Global\\AieyraShadow-") {
		t.Fatalf("expected distinct SID-scoped Global\\AieyraShadow-* names, got %v", names)
	}
}
