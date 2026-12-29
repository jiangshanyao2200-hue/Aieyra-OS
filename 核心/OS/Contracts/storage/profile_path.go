package storage

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// IsUnsafeLocalPath rejects empty strings, ASCII control characters, UNC prefixes
// (including Windows mixed-slash \/ and /\) and NT root-device prefixes (\??\ / /??/).
func IsUnsafeLocalPath(raw string) bool {
	if raw == "" {
		return true
	}
	for i := 0; i < len(raw); i++ {
		if raw[i] < 0x20 || raw[i] == 0x7f {
			return true
		}
	}
	if len(raw) >= 2 && (raw[0] == '\\' || raw[0] == '/') && (raw[1] == '\\' || raw[1] == '/') {
		return true
	}
	if len(raw) >= 3 && (raw[0] == '\\' || raw[0] == '/') && raw[1] == '?' && raw[2] == '?' && (len(raw) == 3 || raw[3] == '\\' || raw[3] == '/') {
		return true
	}
	return false
}

func isUncOrDevicePath(raw string) bool {
	return IsUnsafeLocalPath(raw)
}

func hasDotDotSegment(raw string) bool {
	norm := strings.ReplaceAll(raw, "\\", "/")
	for _, seg := range strings.Split(norm, "/") {
		if seg == ".." {
			return true
		}
	}
	return false
}

// CheckProfilePath validates existing components from the volume down. Do
// this before admission or creation: querying a descendant first could already
// traverse a junction. A missing suffix is normal for fresh installations.
// This check is not a lock. Keep the owner, SameFile and open-root checks at
// their original read/write boundaries.
func CheckProfilePath(file string) error {
	if isUncOrDevicePath(file) {
		return fmt.Errorf("UNC or device path is not allowed for user-data")
	}
	trimmed := strings.TrimSpace(file)
	if trimmed == "" {
		return fmt.Errorf("profile path required")
	}
	if isUncOrDevicePath(trimmed) {
		return fmt.Errorf("UNC or device path is not allowed for user-data")
	}
	if hasDotDotSegment(trimmed) {
		return fmt.Errorf("dot-dot traversal segment is not allowed in user-data path")
	}
	abs, err := filepath.Abs(trimmed)
	if err != nil {
		return err
	}
	if isUncOrDevicePath(abs) {
		return fmt.Errorf("UNC or device path is not allowed for user-data")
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
