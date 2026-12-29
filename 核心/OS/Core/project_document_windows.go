// AI-CHAIN: code.canvas -> core.rpc | Bind an editor revision to the open Windows file, not a user-supplied path. | partners | partners.navigation
package CORE

import (
	"fmt"
	"os"

	"golang.org/x/sys/windows"
)

func codeDocumentIdentity(file *os.File) (string, bool) {
	var info windows.ByHandleFileInformation
	if windows.GetFileInformationByHandle(windows.Handle(file.Fd()), &info) != nil ||
		info.NumberOfLinks != 1 || info.FileAttributes&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0 {
		return "", false
	}
	return fmt.Sprintf("%x/%x/%x", info.VolumeSerialNumber, info.FileIndexHigh, info.FileIndexLow), true
}
