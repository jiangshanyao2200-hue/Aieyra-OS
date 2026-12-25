package storage

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// CheckProfilePath validates existing components from the volume down. Do
// this before admission or creation: querying a descendant first could already
// traverse a junction. A missing suffix is normal for fresh installations.
// This check is not a lock. Keep the owner, SameFile and open-root checks at
// their original read/write boundaries.
func CheckProfilePath(file string) error {
	if strings.TrimSpace(file) == "" {
		return fmt.Errorf("profile path required")
	}
	abs, err := filepath.Abs(file)
	if err != nil {
		return err
	}
	var parts []string
	for p := abs; ; p = filepath.Dir(p) {
		parts = append(parts, p)
		if filepath.Dir(p) == p {
			break
		}
	}
	deepest := ""
	for i := len(parts) - 1; i >= 0; i-- {
		p := parts[i]
		st, err := os.Lstat(p)
		if os.IsNotExist(err) {
			break
		}
		if err != nil {
			return err
		}
		if IsRedirectedEntry(p, st) {
			return fmt.Errorf("user-data path is redirected: %s", p)
		}
		deepest = p
	}
	if deepest != "" {
		real, err := filepath.EvalSymlinks(deepest)
		if err != nil || pathKey(real) != pathKey(deepest) {
			return fmt.Errorf("user-data path is redirected: %s", deepest)
		}
	}
	return nil
}

// IsRedirectedEntry checks one entry from Lstat or WalkDir. It does not
// follow it. A walker must independently validate its starting directory.
func IsRedirectedEntry(path string, info os.FileInfo) bool {
	return info == nil || info.Mode()&os.ModeSymlink != 0 || redirected(path, info)
}
