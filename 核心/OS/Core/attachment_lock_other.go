// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: lockAttachmentUsage; attachmentProcessAbsent
// Impact: python -B scripts/code-atlas.py show Core/attachment_lock_other.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

//go:build !windows

package CORE

import (
	"errors"
	"fmt"
	"golang.org/x/sys/unix"
	"os"
)

func lockAttachmentUsage(path string, exclusive bool) (func(), error) {
	flags := unix.LOCK_SH
	if exclusive {
		flags = unix.LOCK_EX | unix.LOCK_NB
	}
	for attempt := 0; attempt < 8; attempt++ {
		f, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR|unix.O_NOFOLLOW, 0600)
		if err != nil {
			return nil, err
		}
		if err = unix.Flock(int(f.Fd()), flags); err != nil {
			_ = f.Close()
			return nil, err
		}
		opened, err := f.Stat()
		if err != nil || !opened.Mode().IsRegular() {
			_ = unix.Flock(int(f.Fd()), unix.LOCK_UN)
			_ = f.Close()
			if err != nil {
				return nil, err
			}
			return nil, fmt.Errorf("attachment lock must be a regular file: %s", path)
		}
		current, err := os.Lstat(path)
		if err == nil && current.Mode().IsRegular() && os.SameFile(opened, current) {
			return func() { _ = unix.Flock(int(f.Fd()), unix.LOCK_UN); _ = f.Close() }, nil
		}
		_ = unix.Flock(int(f.Fd()), unix.LOCK_UN)
		_ = f.Close()
		if err != nil && !os.IsNotExist(err) {
			return nil, err
		}
		if err == nil && !current.Mode().IsRegular() {
			return nil, fmt.Errorf("attachment lock must be a regular file: %s", path)
		}
	}
	return nil, fmt.Errorf("attachment lock path changed concurrently: %s", path)
}

func attachmentProcessAbsent(pid int) bool {
	return pid > 0 && errors.Is(unix.Kill(pid, 0), unix.ESRCH)
}
