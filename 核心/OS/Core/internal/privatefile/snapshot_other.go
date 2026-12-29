// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/internal/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: OpenSnapshot
// Impact: python -B scripts/code-atlas.py show Core/internal/privatefile/snapshot_other.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

//go:build !windows

package privatefile

import (
	"fmt"
	"os"

	"golang.org/x/sys/unix"
)

// A reader retains the previous complete snapshot across atomic replacement.
// O_NOFOLLOW + IsRegular ensures symlinks, FIFOs and directories are refused.
func OpenSnapshot(path string) (*os.File, error) {
	f, err := os.OpenFile(path, os.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK, 0)
	if err != nil {
		return nil, err
	}
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() {
		_ = f.Close()
		if err != nil {
			return nil, err
		}
		return nil, fmt.Errorf("snapshot path must be a regular file: %s", path)
	}
	_ = unix.SetNonblock(int(f.Fd()), false)
	return f, nil
}
