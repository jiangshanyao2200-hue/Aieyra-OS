//go:build !windows

package CORE

import "errors"

func matrixFreeSpace(string) (uint64, bool) { return 0, false }
func matrixRegistered(string, string) error { return errors.New("专用系统需要 Windows WSL 2") }
