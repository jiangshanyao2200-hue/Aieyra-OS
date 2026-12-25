//go:build !windows

package CORE

import "fmt"

func platformCanvasClipboard(q canvasClipboardRequest) (canvasClipboardResult, error) {
	return canvasClipboardResult{}, fmt.Errorf("系统文件剪贴板仅适用于 Windows")
}
