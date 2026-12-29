// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: profileImagePatch; profileImage
// Impact: python -B scripts/code-atlas.py show Core/settings_profile_image.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"github.com/aieyra/aieyra-os/contracts/storage"
	viewtool "github.com/aieyra/aieyra-os/tool/base/official/view_image"
	"image"
	"image/png"
	"io"
	"math"
	"os"
	"path/filepath"
	"runtime"
	"strings"
)

func isUNCOrDevicePath(p string) bool {
	return p != "" && storage.IsUnsafeLocalPath(p)
}

func checkOrdinaryLocalAncestors(target string) error {
	if isUNCOrDevicePath(target) {
		return fmt.Errorf("不支持网络共享或设备路径")
	}
	for _, seg := range strings.FieldsFunc(target, func(r rune) bool { return r == '/' || r == '\\' }) {
		if seg == ".." {
			return fmt.Errorf("不允许访问包含上级跳出的路径")
		}
	}
	abs, err := filepath.Abs(target)
	if err != nil {
		return err
	}
	if isUNCOrDevicePath(abs) {
		return fmt.Errorf("不支持网络共享或设备路径")
	}
	clean := filepath.Clean(abs)
	vol := filepath.VolumeName(clean)
	if strings.HasPrefix(vol, `\\`) || strings.HasPrefix(vol, "//") {
		return fmt.Errorf("不支持网络共享或设备路径")
	}
	rest := strings.TrimPrefix(clean, vol)
	current := vol + string(filepath.Separator)
	if info, e := os.Lstat(current); e == nil && storage.IsRedirectedEntry(current, info) {
		return fmt.Errorf("不允许访问重定向路径")
	}
	for _, part := range strings.Split(strings.TrimLeft(rest, `/\`), string(filepath.Separator)) {
		if part == "" || part == "." {
			continue
		}
		current = filepath.Join(current, part)
		info, e := os.Lstat(current)
		if e != nil {
			return e
		}
		if storage.IsRedirectedEntry(current, info) {
			return fmt.Errorf("不允许访问符号链接或重定向路径")
		}
	}
	return nil
}

func samePathCaseAware(a, b string) bool {
	ca, cb := filepath.Clean(a), filepath.Clean(b)
	if runtime.GOOS == "windows" {
		return strings.EqualFold(ca, cb)
	}
	return ca == cb
}

func relCaseAware(base, target string) (string, error) {
	cb, ct := filepath.Clean(base), filepath.Clean(target)
	if runtime.GOOS != "windows" {
		return filepath.Rel(cb, ct)
	}
	vb, vt := filepath.VolumeName(cb), filepath.VolumeName(ct)
	if !strings.EqualFold(vb, vt) {
		return "", fmt.Errorf("different volumes")
	}
	// Preserve original casing of the relative suffix while matching the prefix case-insensitively.
	if strings.EqualFold(cb, ct) {
		return ".", nil
	}
	lb, lt := strings.ToLower(cb), strings.ToLower(ct)
	prefix := lb
	if !strings.HasSuffix(prefix, string(filepath.Separator)) {
		prefix += string(filepath.Separator)
	}
	if strings.HasPrefix(lt, prefix) {
		lowerBytes := 0
		for byteIdx, r := range ct {
			if lowerBytes == len(prefix) {
				return ct[byteIdx:], nil
			}
			lowerBytes += len(strings.ToLower(string(r)))
			if lowerBytes > len(prefix) {
				break
			}
		}
		if lowerBytes == len(prefix) {
			return "", nil
		}
	}
	return filepath.Rel(lb, lt)
}

// Decode the actual local image once and pass the same small PNG representation
// as the profile editor. The model never needs to generate or echo base64.
func profileImagePatch(args json.RawMessage, profiles ...string) (map[string]any, string, error) {
	if _, err := decodeStrictJSONObject(args); err != nil {
		return nil, "", fmt.Errorf("头像参数无效: %w", err)
	}
	var p struct {
		Path     string `json:"path"`
		Field    string `json:"field"`
		Expected string `json:"expected_version"`
	}
	d := json.NewDecoder(bytes.NewReader(args))
	d.DisallowUnknownFields()
	if err := d.Decode(&p); err != nil {
		return nil, "", err
	}
	if err := d.Decode(new(any)); err != io.EOF {
		return nil, "", fmt.Errorf("头像参数包含多余内容")
	}
	if !filepath.IsAbs(p.Path) || isUNCOrDevicePath(p.Path) || p.Expected == "" {
		return nil, "", fmt.Errorf("头像需要绝对图片路径和 expected_version")
	}
	if p.Field == "" {
		p.Field = "eyraAvatar"
	}
	allowed := map[string]bool{"eyraAvatar": true, "avatar": true, "roles.matrix.avatar": true, "roles.project.avatar": true, "roles.execution.avatar": true, "roles.subconscious.avatar": true}
	if !allowed[p.Field] {
		return nil, "", fmt.Errorf("头像字段无效")
	}
	sourcePath := p.Path
	if len(profiles) > 0 {
		sourcePath = storage.Relocate(profiles[0], sourcePath)
	}
	if !filepath.IsAbs(sourcePath) || isUNCOrDevicePath(sourcePath) {
		return nil, "", fmt.Errorf("头像源图片须为本机普通文件")
	}
	if err := checkOrdinaryLocalAncestors(sourcePath); err != nil {
		return nil, "", fmt.Errorf("头像源图片须为最多 20 MiB 的普通文件")
	}
	lst, err := os.Lstat(sourcePath)
	if err != nil {
		return nil, "", err
	}
	if !lst.Mode().IsRegular() || lst.Mode()&os.ModeSymlink != 0 || storage.IsRedirectedEntry(sourcePath, lst) || lst.Size() > 20<<20 {
		return nil, "", fmt.Errorf("头像源图片须为最多 20 MiB 的普通文件")
	}
	f, err := os.Open(sourcePath)
	if err != nil {
		return nil, "", err
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		return nil, "", err
	}
	if !st.Mode().IsRegular() || st.Size() > 20<<20 || !os.SameFile(lst, st) {
		return nil, "", fmt.Errorf("头像源图片须为最多 20 MiB 的普通文件")
	}
	data, err := io.ReadAll(io.LimitReader(f, (20<<20)+1))
	if err != nil {
		return nil, "", err
	}
	if len(data) > 20<<20 {
		return nil, "", fmt.Errorf("头像源图片须为最多 20 MiB 的普通文件")
	}
	config, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		return nil, "", fmt.Errorf("图片格式无法读取: %w", err)
	}
	if config.Width < 1 || config.Height < 1 || config.Width > 16384 || config.Height > 16384 || int64(config.Width)*int64(config.Height) > 40_000_000 {
		return nil, "", fmt.Errorf("图片尺寸超出范围")
	}
	source, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, "", err
	}
	ratio := math.Min(1, 160/float64(max(config.Width, config.Height)))
	small := viewtool.Downscale(source, max(1, int(math.Round(float64(config.Width)*ratio))), max(1, int(math.Round(float64(config.Height)*ratio))))
	var out bytes.Buffer
	if err = png.Encode(&out, small); err != nil {
		return nil, "", err
	}
	uri := "data:image/png;base64," + base64.StdEncoding.EncodeToString(out.Bytes())
	if len(uri) > 180000 {
		return nil, "", fmt.Errorf("缩放后的头像仍超过存储大小")
	}
	patch := map[string]any{p.Field: uri}
	if strings.HasPrefix(p.Field, "roles.") {
		role := strings.Split(p.Field, ".")[1]
		patch = map[string]any{"roles": map[string]any{role: map[string]any{"avatar": uri}}}
	}
	return patch, p.Expected, nil
}

func (s *SettingsService) profileImage(ctx context.Context, session string, args json.RawMessage) (json.RawMessage, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	patch, expected, err := profileImagePatch(args, s.config)
	if err != nil {
		return nil, err
	}
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	return s.callMethod(ctx, "system:settings", session, "apply", rawJSON(map[string]any{"scope": "profile", "expected_version": expected, "patch": patch}))
}
