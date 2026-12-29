// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/internal/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: createTemp
// Impact: python -B scripts/code-atlas.py show Core/internal/privatefile/file_unix.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

//go:build !windows

package privatefile

import (
	"io/fs"
	"os"
	"syscall"
)

func winExtendedPath(p string) string { return p }

func createTemp(dir string) (*os.File, error) {
	// CreateTemp creates with 0600; no broader permission window is introduced.
	return os.CreateTemp(dir, ".aieyra-private-*.tmp")
}

func createExclusive(name string, mode fs.FileMode) (*os.File, error) {
	perm := mode & 0700
	if perm == 0 {
		perm = 0600
	}
	return os.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY|syscall.O_NOFOLLOW, perm)
}

func renameExclusive(src, dst string) error {
	if err := os.Link(src, dst); err != nil {
		return err
	}
	_ = os.Remove(src)
	return nil
}
