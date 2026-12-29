//go:build windows

package viewimage

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"
	"unicode/utf16"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

//go:embed ocr.ps1
var ocrScript string

func ocrExecutable() string {
	for _, rawRoot := range []string{os.Getenv("SystemRoot"), `C:\Windows`} {
		root := strings.TrimSpace(rawRoot)
		if len(root) < 3 || root[1] != ':' || (root[2] != '\\' && root[2] != '/') {
			continue
		}
		drive := root[0]
		if !((drive >= 'A' && drive <= 'Z') || (drive >= 'a' && drive <= 'z')) {
			continue
		}
		if isUnsafeImagePath(root) {
			continue
		}
		candidate := filepath.Join(filepath.Clean(root), "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
		st, err := os.Lstat(candidate)
		if err != nil || !st.Mode().IsRegular() || st.Mode()&os.ModeSymlink != 0 || storage.IsRedirectedEntry(candidate, st) {
			continue
		}
		return candidate
	}
	return ""
}

// Availability advertises the local adapter, not the presence of an OCR language.
// Missing Windows components/languages are reported by the actual operation.
func OCRAvailable() bool {
	return ocrExecutable() != ""
}

type OCRResult struct {
	Text      string `json:"text"`
	Language  string `json:"language"`
	Truncated bool   `json:"truncated"`
}

type ocrOutput struct{ bytes.Buffer }

func (b *ocrOutput) Write(p []byte) (int, error) {
	if b.Len()+len(p) > 256<<10 {
		return 0, fmt.Errorf("OCR output exceeds limit")
	}
	return b.Buffer.Write(p)
}

func ocrCommandEnv(exe string) []string {
	allow := []string{"SystemRoot", "WINDIR", "TEMP", "TMP", "LOCALAPPDATA", "USERPROFILE", "APPDATA", "ComSpec"}
	env := make([]string, 0, len(allow))
	hasSystemRoot := false
	for _, key := range allow {
		if val := strings.TrimSpace(os.Getenv(key)); val != "" {
			if strings.EqualFold(key, "SystemRoot") {
				hasSystemRoot = true
			}
			env = append(env, key+"="+val)
		}
	}
	if !hasSystemRoot && exe != "" {
		// Derive Windows root from <SystemRoot>\System32\WindowsPowerShell\v1.0\powershell.exe
		root := filepath.Dir(filepath.Dir(filepath.Dir(filepath.Dir(exe))))
		if root != "" && root != "." {
			env = append(env, "SystemRoot="+root)
		}
	}
	return env
}

// OCR consumes the already validated immutable pixels. No user paths or text
// are interpolated into executable code, and the OS engine makes no API call.
func OCR(ctx context.Context, data []byte) (OCRResult, error) {
	var result OCRResult
	if len(data) == 0 || len(data) > ByteLimit {
		return result, fmt.Errorf("OCR image byte limit exceeded")
	}
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	units := utf16.Encode([]rune(ocrScript))
	encoded := make([]byte, len(units)*2)
	for i, u := range units {
		binary.LittleEndian.PutUint16(encoded[i*2:], u)
	}
	exe := ocrExecutable()
	if exe == "" {
		return result, fmt.Errorf("本机OCR不可用：未找到受信任的 Windows PowerShell")
	}
	cmd := exec.CommandContext(ctx, exe, "-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", base64.StdEncoding.EncodeToString(encoded))
	cmd.Dir = filepath.Dir(exe)
	cmd.Env = ocrCommandEnv(exe)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	cmd.Stdin = bytes.NewBufferString(base64.StdEncoding.EncodeToString(data))
	var output, stderr ocrOutput
	cmd.Stdout, cmd.Stderr = &output, &stderr
	if err := cmd.Run(); err != nil {
		if ctx.Err() != nil {
			return result, ctx.Err()
		}
		return result, fmt.Errorf("本机OCR不可用：请检查Windows OCR组件及识别语言（%w）", err)
	}
	if err := json.Unmarshal(bytes.TrimPrefix(output.Bytes(), []byte{0xef, 0xbb, 0xbf}), &result); err != nil || result.Language == "" || len(result.Text) > 96<<10 {
		return OCRResult{}, fmt.Errorf("本机OCR返回无效结果")
	}
	return result, nil
}
