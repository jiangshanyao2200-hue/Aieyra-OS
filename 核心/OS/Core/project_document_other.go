//go:build !windows

// AI-CHAIN: code.canvas -> core.rpc | Reject shared files and bind the editor revision to the open inode. | partners | partners.navigation
package CORE

import (
	"fmt"
	"os"
	"syscall"
)

func codeDocumentIdentity(file *os.File) (string, bool) {
	st, err := file.Stat()
	if err != nil {
		return "", false
	}
	info, ok := st.Sys().(*syscall.Stat_t)
	if !ok || info.Nlink != 1 {
		return "", false
	}
	return fmt.Sprintf("%x/%x", info.Dev, info.Ino), true
}
