//go:build !windows

package CORE

func matrixAvailableMemory() uint64 { return 0 }
