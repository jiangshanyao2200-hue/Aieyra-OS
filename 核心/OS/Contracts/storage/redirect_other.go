//go:build !windows

package storage

import "os"

func redirected(string, os.FileInfo) bool { return false }
