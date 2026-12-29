//go:build !windows

package fstools

import "os/exec"

func configureHiddenCmd(cmd *exec.Cmd) {}
