// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: composerLabel; composerSendRejection; Error; Unwrap; attachmentMessageHash; attachmentContent; prepareComposerAttachments
// Impact: python -B scripts/code-atlas.py show Core/workspace_attachments.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"github.com/aieyra/aieyra-os/contracts/storage"
	"image"
	"io"
	"os"
	"path/filepath"
	"strings"
	"unicode"
)

// composerLabel reports whether a label is well formed for its kind.
func composerLabel(a ComposerAttachment) bool {
	prefix := "文件"
	if a.Kind == "image" {
		prefix = "图"
	}
	n, ok := strings.CutPrefix(a.Label, prefix)
	return ok && len(n) >= 1 && len(n) <= 2 && n[0] >= '1' && n[0] <= '9' && strings.Trim(n, "0123456789") == ""
}

// This receipt is emitted only after request deduplication, while the owning
// task lock is held, and before a new message has been accepted.
type composerSendRejection struct {
	TaskID    string
	RequestID string
	Code      string
	Cause     error
}

func (e *composerSendRejection) Error() string { return e.Cause.Error() }
func (e *composerSendRejection) Unwrap() error { return e.Cause }

func attachmentMessageHash(text string, attachments []ComposerAttachment) string {
	if len(attachments) == 0 {
		return taskMessageHash(text)
	}
	data, _ := json.Marshal(struct {
		Text        string               `json:"text"`
		Attachments []ComposerAttachment `json:"attachments"`
	}{text, attachments})
	return fmt.Sprintf("%x", sha256.Sum256(data))
}

func attachmentContent(text string, attachments []ComposerAttachment) string {
	if len(attachments) == 0 {
		return text
	}
	manifest, _ := json.Marshal(attachments)
	return text + runtimePrompt("Matrix/辅助指令/用户附件清单.txt") + string(manifest)
}

func decodeStrictJSONValue(dec *json.Decoder, depth int) (any, error) {
	if depth > 32 {
		return nil, fmt.Errorf("json nesting too deep")
	}
	tok, err := dec.Token()
	if err != nil {
		return nil, err
	}
	delim, ok := tok.(json.Delim)
	if !ok {
		return tok, nil
	}
	switch delim {
	case '{':
		obj := map[string]any{}
		for dec.More() {
			keyTok, err := dec.Token()
			if err != nil {
				return nil, err
			}
			key, ok := keyTok.(string)
			if !ok {
				return nil, fmt.Errorf("expected string key")
			}
			if _, dup := obj[key]; dup {
				return nil, fmt.Errorf("duplicate json key")
			}
			val, err := decodeStrictJSONValue(dec, depth+1)
			if err != nil {
				return nil, err
			}
			obj[key] = val
		}
		end, err := dec.Token()
		if err != nil || end != json.Delim('}') {
			return nil, fmt.Errorf("expected object end")
		}
		return obj, nil
	case '[':
		arr := []any{}
		for dec.More() {
			val, err := decodeStrictJSONValue(dec, depth+1)
			if err != nil {
				return nil, err
			}
			arr = append(arr, val)
		}
		end, err := dec.Token()
		if err != nil || end != json.Delim(']') {
			return nil, fmt.Errorf("expected array end")
		}
		return arr, nil
	default:
		return nil, fmt.Errorf("unexpected delimiter")
	}
}

func decodeStrictWebRefObject(raw []byte) (map[string]any, error) {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	val, err := decodeStrictJSONValue(dec, 0)
	if err != nil {
		return nil, err
	}
	obj, ok := val.(map[string]any)
	if !ok || obj == nil {
		return nil, fmt.Errorf("expected json object")
	}
	if _, err := dec.Token(); err != io.EOF {
		return nil, fmt.Errorf("trailing json data")
	}
	return obj, nil
}

func prepareComposerAttachments(config string, attachments []ComposerAttachment, settings *Settings) ([]ImageAttachment, error) {
	if err := ValidatePrivateProfile(config); err != nil {
		return nil, err
	}
	if len(attachments) > 10 {
		return nil, fmt.Errorf("每条消息最多添加 10 个附件")
	}
	root, err := filepath.Abs(PrivatePaths(config).Attachments)
	if err != nil {
		return nil, err
	}
	var images []ImageAttachment
	total, imageBytes := 0, 0
	labels := map[string]bool{}
	for i := range attachments {
		a := attachments[i]
		if a.Label != "" {
			if !composerLabel(a) || labels[a.Label] {
				return nil, fmt.Errorf("附件记录无效")
			}
			labels[a.Label] = true
		}
		hash, e := hex.DecodeString(a.SHA256)
		if e != nil || len(hash) != 32 || strings.ToLower(a.SHA256) != a.SHA256 || a.Name == "" || len(a.Name) > 1024 || strings.ContainsAny(a.Name, "/\\") || strings.IndexFunc(a.Name, unicode.IsControl) >= 0 || a.Bytes < 0 || a.Bytes > 32<<20 || (a.Kind != "file" && a.Kind != "image") {
			return nil, fmt.Errorf("附件记录无效")
		}
		asset := storage.Relocate(config, a.Asset)
		assetRoot := root
		if filepath.Clean(asset) == filepath.Join(root, "v2", a.SHA256) {
			assetRoot = filepath.Join(root, "v2")
		}
		if !filepath.IsAbs(asset) || filepath.Clean(asset) != filepath.Join(assetRoot, a.SHA256) {
			return nil, fmt.Errorf("附件不属于当前配置")
		}
		total += a.Bytes
		if total > 64<<20 {
			return nil, fmt.Errorf("附件合计超过 64 MiB")
		}
		dirs := []string{PrivatePaths(config).Runtime, root}
		if assetRoot != root {
			dirs = append(dirs, assetRoot)
		}
		for _, dir := range dirs {
			if !ordinaryRuntimeDirectory(dir) {
				return nil, fmt.Errorf("附件目录不可用")
			}
		}
		dirRoot, e := os.OpenRoot(assetRoot)
		if e != nil {
			return nil, fmt.Errorf("附件目录不可用")
		}
		stat, e := dirRoot.Lstat(a.SHA256)
		if e != nil || !stat.Mode().IsRegular() || stat.Mode()&(os.ModeSymlink|os.ModeIrregular) != 0 || stat.Size() != int64(a.Bytes) {
			_ = dirRoot.Close()
			return nil, fmt.Errorf("附件快照缺失或大小已变化")
		}
		f, e := dirRoot.Open(a.SHA256)
		if e != nil {
			_ = dirRoot.Close()
			return nil, fmt.Errorf("附件快照不可读")
		}
		openedStat, statErr := f.Stat()
		if statErr != nil || !openedStat.Mode().IsRegular() || !os.SameFile(stat, openedStat) {
			_ = f.Close()
			_ = dirRoot.Close()
			return nil, fmt.Errorf("附件快照路径已变化")
		}
		data, e := io.ReadAll(io.LimitReader(f, int64(a.Bytes)+1))
		_ = f.Close()
		_ = dirRoot.Close()
		if e != nil || len(data) != a.Bytes || fmt.Sprintf("%x", sha256.Sum256(data)) != a.SHA256 {
			return nil, fmt.Errorf("附件快照摘要不匹配，待发送消息已保留")
		}
		if len(a.WebReference) > 0 {
			if a.Kind != "file" || len(a.WebReference) > 60000 || len(data) > 60000 {
				return nil, fmt.Errorf("网页引用快照无效")
			}
			claimed, errClaimed := decodeStrictWebRefObject(a.WebReference)
			stored, errStored := decodeStrictWebRefObject(data)
			if errClaimed != nil || errStored != nil {
				return nil, fmt.Errorf("网页引用快照无效")
			}
			left, errL := json.Marshal(claimed)
			right, errR := json.Marshal(stored)
			if errL != nil || errR != nil || !bytes.Equal(left, right) {
				return nil, fmt.Errorf("网页引用与保存的快照不一致")
			}
			// Replace caller-supplied raw JSON with verified canonical snapshot bytes.
			attachments[i].WebReference = json.RawMessage(right)
		}
		cfg, format, imageErr := image.DecodeConfig(bytes.NewReader(data))
		if a.Kind == "file" {
			if imageErr == nil || a.MIME != "application/octet-stream" {
				return nil, fmt.Errorf("图片必须作为图片附件发送")
			}
			continue
		}
		imageBytes += a.Bytes
		if imageErr != nil || (format != "png" && format != "jpeg" && format != "gif") || a.MIME != "image/"+format || a.Bytes > imageByteLimit || imageBytes > imageRequestByteLimit || cfg.Width < 1 || cfg.Height < 1 || cfg.Width > 8192 || cfg.Height > 8192 || int64(cfg.Width)*int64(cfg.Height) > 32000000 {
			return nil, fmt.Errorf("图片格式、尺寸或大小超过限制")
		}
		if _, _, err := image.Decode(bytes.NewReader(data)); err != nil {
			return nil, fmt.Errorf("图片内容不完整或损坏，请重新添加")
		}
		if SupportsToolImages(settings) || settings.probeVisionRoute() != (visionRouteKey{}) {
			images = append(images, ImageAttachment{Name: a.Name, Label: a.Label, Asset: asset, SHA256: a.SHA256, MIME: a.MIME, Detail: "auto", Bytes: a.Bytes, Width: cfg.Width, Height: cfg.Height})
		}
	}
	return images, nil
}
