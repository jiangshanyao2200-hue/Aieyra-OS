package editions

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/CORE/sessionservice"
	"github.com/aieyra/aieyra-os/CORE/userdata"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

func isUnsafeEditionPath(p string) bool {
	return storage.IsUnsafeLocalPath(p)
}

func isReservedSegmentName(seg string) bool {
	base := seg
	if dot := strings.IndexByte(base, '.'); dot >= 0 {
		base = base[:dot]
	}
	base = strings.TrimRight(base, " .")
	switch strings.ToUpper(base) {
	case "CON", "PRN", "AUX", "NUL",
		"COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
		"LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9":
		return true
	}
	return false
}

func safeSingleSegment(name string) bool {
	if name == "" || name == "." || name == ".." || !utf8.ValidString(name) {
		return false
	}
	if strings.ContainsAny(name, `/\:`) || strings.HasSuffix(name, ".") || strings.HasSuffix(name, " ") {
		return false
	}
	for _, r := range name {
		if r < 0x20 || r == 0x7f {
			return false
		}
	}
	if isReservedSegmentName(name) {
		return false
	}
	return filepath.Clean(name) == name
}

func decodeStrictProfileLocator(raw []byte, expectedDiagnostics string) (schema int, installation, profile string, err error) {
	if len(raw) == 0 || !utf8.Valid(raw) {
		return 0, "", "", fmt.Errorf("资料定位文件不是有效 UTF-8 JSON")
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	tok, err := dec.Token()
	if err != nil || tok != json.Delim('{') {
		return 0, "", "", fmt.Errorf("资料定位文件必须是 JSON 对象")
	}
	seen := map[string]bool{}
	for dec.More() {
		kTok, kErr := dec.Token()
		if kErr != nil {
			return 0, "", "", kErr
		}
		key, ok := kTok.(string)
		if !ok || seen[key] {
			return 0, "", "", fmt.Errorf("资料定位文件存在非法或重复字段")
		}
		seen[key] = true
		switch key {
		case "schema":
			if err := dec.Decode(&schema); err != nil {
				return 0, "", "", err
			}
		case "installation":
			if err := dec.Decode(&installation); err != nil {
				return 0, "", "", err
			}
		case "diagnostics":
			// Legacy locators omit this optional field. When present it must match the recipe.
			var diagnostics string
			if err := dec.Decode(&diagnostics); err != nil || !safeSingleSegment(diagnostics) || diagnostics != expectedDiagnostics {
				return 0, "", "", fmt.Errorf("诊断目录与产品配方不一致")
			}
		case "profile":
			if err := dec.Decode(&profile); err != nil {
				return 0, "", "", err
			}
		default:
			return 0, "", "", fmt.Errorf("资料定位文件包含未声明字段：%s", key)
		}
	}
	end, err := dec.Token()
	if err != nil || end != json.Delim('}') {
		return 0, "", "", fmt.Errorf("资料定位文件 JSON 结构不完整")
	}
	if _, err := dec.Token(); err != io.EOF {
		return 0, "", "", fmt.Errorf("资料定位文件包含多余内容")
	}
	return schema, installation, profile, nil
}

// Locate verifies the installed profile against the compiled product recipe.
// Both launchers must refuse an implicit change of owner.
func (expected ProfileLayout) Locate(installDir, local string) (string, error) {
	if !safeSingleSegment(expected.Locator) || !safeSingleSegment(expected.Installation) || !safeSingleSegment(expected.CoreData) {
		return "", fmt.Errorf("资料定位配置无效")
	}
	if strings.TrimSpace(installDir) == "" || strings.TrimSpace(local) == "" ||
		!filepath.IsAbs(installDir) || !filepath.IsAbs(local) ||
		isUnsafeEditionPath(installDir) || isUnsafeEditionPath(local) {
		return "", fmt.Errorf("安装目录或本机资料目录无效")
	}
	const maxLocatorBytes = 64 << 10
	layoutFile := filepath.Join(installDir, "中枢", "Core", expected.Locator)
	if err := storage.CheckProfilePath(layoutFile); err != nil {
		return "", fmt.Errorf("资料定位文件路径存在重定向：%w", err)
	}
	linfo, err := os.Lstat(layoutFile)
	if err != nil {
		return "", err
	}
	if !linfo.Mode().IsRegular() || storage.IsRedirectedEntry(layoutFile, linfo) || linfo.Size() <= 0 || linfo.Size() > maxLocatorBytes {
		return "", fmt.Errorf("资料定位文件不是有效常规文件")
	}
	f, err := os.Open(layoutFile)
	if err != nil {
		return "", err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return "", err
	}
	if !os.SameFile(linfo, info) || !info.Mode().IsRegular() || info.Size() > maxLocatorBytes {
		return "", fmt.Errorf("资料定位文件已被替换或超出限制")
	}
	raw, err := io.ReadAll(io.LimitReader(f, maxLocatorBytes+1))
	if err != nil {
		return "", err
	}
	if len(raw) > maxLocatorBytes {
		return "", fmt.Errorf("资料定位文件超出大小限制")
	}
	schema, installation, profile, err := decodeStrictProfileLocator(raw, expected.Diagnostics)
	if err != nil {
		return "", err
	}
	// A changed locator must not initialize an empty profile over an existing installation.
	if schema != 1 || installation != expected.Installation || profile != expected.CoreData {
		return "", fmt.Errorf("资料定位发生变化；请先执行有归属校验的迁移")
	}
	out := filepath.Join(local, installation, profile)
	if err := storage.CheckProfilePath(out); err != nil {
		return "", fmt.Errorf("本机资料目录存在重定向：%w", err)
	}
	return out, nil
}

// Both launchers can arrive at a new installation together. Wait only for the
// short initialization lock. Ownership and migration failures must propagate.
func OpenProfile(root string) (storage.Profile, error) {
	for attempt := 0; ; attempt++ {
		profile, err := userdata.Init(root)
		if err == nil || !sessionservice.InUse(err) || attempt >= 40 {
			return profile, err
		}
		time.Sleep(50 * time.Millisecond)
	}
}
