//go:build !windows

package desktop

import "os"

// Linking is exclusive. The caller removes the staging name on return.
func publishShadowImage(stage, target string) error {
	return os.Link(stage, target)
}

// Only Windows uses the detached shadow launcher.
func holdShadowName(target string, pruning bool) (func(), error) {
	return func() {}, nil
}
