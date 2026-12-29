package imagegen

import (
	"bytes"
	"fmt"
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"github.com/aieyra/aieyra-os/contracts/storage"
	_ "golang.org/x/image/webp"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

var reservedEditDevice = regexp.MustCompile(`(?i)^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9]|lpt[0-9])$`)

func isUNCImagePath(p string) bool {
	if len(p) >= 2 && (p[0] == '\\' || p[0] == '/') && (p[1] == '\\' || p[1] == '/') {
		return true
	}
	if strings.HasPrefix(p, `\??\`) || strings.HasPrefix(p, `/??/`) {
		return true
	}
	for _, r := range p {
		if r < 0x20 || r == 0x7f {
			return true
		}
	}
	for _, seg := range strings.FieldsFunc(p, func(r rune) bool { return r == '/' || r == '\\' }) {
		if seg == "" {
			continue
		}
		stem := seg
		if dot := strings.IndexByte(stem, '.'); dot >= 0 {
			stem = stem[:dot]
		}
		if reservedEditDevice.MatchString(strings.TrimRight(stem, " ")) {
			return true
		}
	}
	return false
}

func Inspect(data []byte) (string, error) {
	if len(data) == 0 || len(data) > protocol.GeneratedImageByteLimit {
		return "", fmt.Errorf("image must contain at most 32 MiB")
	}
	cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || (format != "png" && format != "jpeg" && format != "gif" && format != "webp") {
		return "", fmt.Errorf("image must be a complete PNG, JPEG, GIF or WebP")
	}
	if cfg.Width < 1 || cfg.Height < 1 || cfg.Width > 8192 || cfg.Height > 8192 || int64(cfg.Width)*int64(cfg.Height) > 32000000 {
		return "", fmt.Errorf("image dimensions exceed the limit")
	}
	if _, _, err := image.Decode(bytes.NewReader(data)); err != nil {
		return "", fmt.Errorf("image data is incomplete")
	}
	return format, nil
}

func ReadEditInput(path string) (protocol.ImageEditInput, error) {
	ref := protocol.ImageEditInput{Path: path}
	if path == "" || len(path) > 4096 || strings.ContainsAny(path, "\x00\r\n") || !filepath.IsAbs(path) || isUNCImagePath(path) {
		return ref, fmt.Errorf("编辑参考图须为完整本地路径")
	}
	if err := storage.CheckProfilePath(path); err != nil {
		return ref, fmt.Errorf("编辑参考图路径不能经过符号链接或重解析点：%s", filepath.Base(path))
	}
	linfo, err := os.Lstat(path)
	if err != nil {
		return ref, fmt.Errorf("编辑参考图无法读取：%s", filepath.Base(path))
	}
	if !linfo.Mode().IsRegular() || storage.IsRedirectedEntry(path, linfo) || linfo.Size() > protocol.GeneratedImageByteLimit {
		return ref, fmt.Errorf("编辑参考图必须是 32 MiB 以内普通文件")
	}
	f, err := os.Open(path)
	if err != nil {
		return ref, fmt.Errorf("编辑参考图无法读取：%s", filepath.Base(path))
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || !st.Mode().IsRegular() || !os.SameFile(linfo, st) || st.Size() > protocol.GeneratedImageByteLimit {
		return ref, fmt.Errorf("编辑参考图必须是 32 MiB 以内普通文件")
	}
	data, err := io.ReadAll(io.LimitReader(f, protocol.GeneratedImageByteLimit+1))
	if err != nil {
		return ref, err
	}
	if _, err = Inspect(data); err != nil {
		return ref, err
	}
	cfg, _, _ := image.DecodeConfig(bytes.NewReader(data))
	ref.Data, ref.Width, ref.Height = data, cfg.Width, cfg.Height
	return ref, nil
}
