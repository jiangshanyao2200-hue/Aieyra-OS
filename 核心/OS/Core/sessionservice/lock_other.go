// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/sessionservice/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: InUse; Lock; OpenLocked
// Impact: python -B scripts/code-atlas.py show Core/sessionservice/lock_other.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

//go:build !windows

package sessionservice

import (
	"errors"
	"fmt"
	"golang.org/x/sys/unix"
	"os"
)

func InUse(err error) bool {
	return errors.Is(err, unix.EWOULDBLOCK) || errors.Is(err, unix.EAGAIN)
}

func Lock(path string) (func(), error) {
	f, err := OpenLocked(path)
	if err != nil {
		return nil, err
	}
	return func() { _ = f.Close() }, nil
}

// OpenLocked returns the exclusive owner and a readable snapshot handle.
// It refuses symlink targets (O_NOFOLLOW) and verifies the locked inode still
// matches path after Flock so an unlink race cannot grant two concurrent locks.
func OpenLocked(path string) (*os.File, error) {
	for attempt := 0; attempt < 8; attempt++ {
		f, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR|unix.O_NOFOLLOW, 0600)
		if err != nil {
			return nil, err
		}
		if err = unix.Flock(int(f.Fd()), unix.LOCK_EX|unix.LOCK_NB); err != nil {
			_ = f.Close()
			return nil, err
		}
		opened, err := f.Stat()
		if err != nil || !opened.Mode().IsRegular() {
			_ = f.Close()
			if err != nil {
				return nil, err
			}
			return nil, fmt.Errorf("lock path must be a regular file: %s", path)
		}
		current, err := os.Lstat(path)
		if err == nil && current.Mode().IsRegular() && os.SameFile(opened, current) {
			return f, nil
		}
		_ = f.Close()
		if err != nil && !os.IsNotExist(err) {
			return nil, err
		}
		if err == nil && !current.Mode().IsRegular() {
			return nil, fmt.Errorf("lock path must be a regular file: %s", path)
		}
	}
	return nil, fmt.Errorf("lock path changed concurrently: %s", path)
}
