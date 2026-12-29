// AI-CHAIN: workspace.canvas -> core.rpc | Send copies in the Windows file-list format. Never publish project originals.
package CORE

import (
	"encoding/binary"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"unicode/utf16"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

type canvasClipboardRequest struct {
	Action    string   `json:"action"`
	Owner     string   `json:"owner"`
	ProjectID string   `json:"project_id"`
	Paths     []string `json:"paths"`
}
type canvasClipboardResult struct {
	Sequence uint32   `json:"sequence"`
	Paths    []string `json:"paths,omitempty"`
}

func (h *WorkspaceHost) canvasClipboard(raw json.RawMessage) (any, error) {
	if h.mode != HostOS || h.terminal {
		return nil, fmt.Errorf("请在画布中使用剪贴板")
	}
	var q canvasClipboardRequest
	if json.Unmarshal(raw, &q) != nil || !canvasProjectID.MatchString(q.ProjectID) {
		return nil, fmt.Errorf("项目无效")
	}
	switch q.Action {
	case "copy":
		if len(q.Paths) < 1 || len(q.Paths) > 100 {
			return nil, fmt.Errorf("请选择 1 至 100 件作品")
		}
		dir := filepath.Clean(filepath.Join(PrivatePaths(h.config).Programs, "workspace", "projects", q.ProjectID, "clipboard"))
		if storage.CheckProfilePath(dir) != nil {
			return nil, fmt.Errorf("图片副本已不可用")
		}
		for _, file := range q.Paths {
			if storage.IsUnsafeLocalPath(file) {
				return nil, fmt.Errorf("只能复制当前画布的导出副本")
			}
			parent := filepath.Dir(file)
			grandParent := filepath.Dir(parent)
			sameDir := grandParent == dir
			if runtime.GOOS == "windows" {
				sameDir = strings.EqualFold(grandParent, dir)
			}
			if !filepath.IsAbs(file) || file != filepath.Clean(file) || !sameDir || strings.ContainsAny(filepath.Base(file), ":\x00") || strings.ContainsAny(filepath.Base(parent), ":\x00") {
				return nil, fmt.Errorf("只能复制当前画布的导出副本")
			}
			switch strings.ToLower(filepath.Ext(file)) {
			case ".png", ".jpg", ".webp":
			default:
				return nil, fmt.Errorf("仅支持图片副本")
			}
			if storage.CheckProfilePath(file) != nil {
				return nil, fmt.Errorf("图片副本已不可用")
			}
			resolved, e := filepath.EvalSymlinks(file)
			sameResolved := resolved == file
			if runtime.GOOS == "windows" {
				sameResolved = strings.EqualFold(resolved, file)
			}
			info, err := os.Lstat(file)
			if e != nil || !sameResolved || err != nil || !info.Mode().IsRegular() || storage.IsRedirectedEntry(file, info) {
				return nil, fmt.Errorf("图片副本已不可用")
			}
		}
	case "paste", "sequence":
		if len(q.Paths) != 0 {
			return nil, fmt.Errorf("剪贴板参数无效")
		}
	default:
		return nil, fmt.Errorf("未知剪贴板操作")
	}
	return platformCanvasClipboard(q)
}

// DROPFILES is 20 bytes on both Windows architectures. fWide selects UTF-16.
// End each path with a NUL and the whole list with one more NUL.
func canvasDropFiles(paths []string) []byte {
	data := make([]byte, 20)
	binary.LittleEndian.PutUint32(data, 20)
	binary.LittleEndian.PutUint32(data[16:], 1)
	for _, file := range paths {
		for _, ch := range utf16.Encode([]rune(file)) {
			data = binary.LittleEndian.AppendUint16(data, ch)
		}
		data = binary.LittleEndian.AppendUint16(data, 0)
	}
	return binary.LittleEndian.AppendUint16(data, 0)
}
