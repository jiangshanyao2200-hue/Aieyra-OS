// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/images/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: requestBody
// Impact: python -B scripts/code-atlas.py show API/images/request.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package images

import (
	"bytes"
	"encoding/json"
	"fmt"
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"path"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
)

func sanitizeMultipartToken(s string) string {
	var b strings.Builder
	b.Grow(len(s))
	for _, r := range s {
		if r < 0x20 || r == 0x7f {
			continue
		}
		if r == '\\' || r == '"' {
			b.WriteByte('\\')
		}
		b.WriteRune(r)
	}
	return b.String()
}

func imagePartMeta(rawPath string, data []byte) (string, string) {
	mimeType := ""
	ext := ""
	if len(data) > 0 {
		switch http.DetectContentType(data) {
		case "image/png":
			mimeType, ext = "image/png", ".png"
		case "image/jpeg":
			mimeType, ext = "image/jpeg", ".jpg"
		case "image/webp":
			mimeType, ext = "image/webp", ".webp"
		}
	}
	normPath := strings.ReplaceAll(strings.TrimSpace(rawPath), "\\", "/")
	base := path.Base(normPath)
	if base == "" || base == "." || base == ".." || base == "/" {
		base = ""
	}
	if mimeType == "" {
		switch strings.ToLower(filepath.Ext(base)) {
		case ".png":
			mimeType, ext = "image/png", ".png"
		case ".jpg", ".jpeg":
			mimeType, ext = "image/jpeg", ".jpg"
		case ".webp":
			mimeType, ext = "image/webp", ".webp"
		default:
			mimeType, ext = "application/octet-stream", ".png"
		}
	}
	if base == "" {
		base = "image" + ext
	} else if filepath.Ext(base) == "" {
		base += ext
	}
	return base, mimeType
}

func requestBody(input protocol.ImageRequest) ([]byte, string, error) {
	if input.Operation != "edit" {
		body, err := json.Marshal(struct {
			protocol.ImageRequest
			N int `json:"n"`
		}{input, 1})
		return body, "application/json", err
	}
	var body bytes.Buffer
	w := multipart.NewWriter(&body)
	fields := map[string]string{"model": input.Model, "prompt": input.Prompt, "n": "1", "size": input.Size, "quality": input.Quality, "output_format": input.OutputFormat}
	fields["background"], fields["moderation"], fields["input_fidelity"] = input.Background, input.Moderation, input.InputFidelity
	if input.OutputCompression != nil {
		fields["output_compression"] = strconv.Itoa(*input.OutputCompression)
	}
	keys := make([]string, 0, len(fields))
	for k := range fields {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		v := fields[k]
		if v != "" {
			if err := w.WriteField(k, v); err != nil {
				return nil, "", err
			}
		}
	}
	add := func(field string, ref protocol.ImageEditInput) error {
		filename, contentType := imagePartMeta(ref.Path, ref.Data)
		hdr := textproto.MIMEHeader{}
		hdr.Set("Content-Disposition", fmt.Sprintf(`form-data; name="%s"; filename="%s"`, sanitizeMultipartToken(field), sanitizeMultipartToken(filename)))
		hdr.Set("Content-Type", contentType)
		p, err := w.CreatePart(hdr)
		if err == nil {
			_, err = p.Write(ref.Data)
		}
		return err
	}
	field := "image"
	if len(input.Images) > 1 {
		field = "image[]"
	}
	for _, ref := range input.Images {
		if err := add(field, ref); err != nil {
			return nil, "", err
		}
	}
	if input.Mask != nil {
		if err := add("mask", *input.Mask); err != nil {
			return nil, "", err
		}
	}
	if err := w.Close(); err != nil {
		return nil, "", err
	}
	return body.Bytes(), w.FormDataContentType(), nil
}
