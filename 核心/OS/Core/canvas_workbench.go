// AI-CHAIN: workspace.canvas -> core.image-service | Account-owned dispatch, project-owned receipts, no retry after submission. | studio | studio.orders
package CORE

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"math"
	"slices"
	"strings"

	"github.com/aieyra/aieyra-os/api/images"
	"github.com/aieyra/aieyra-os/contracts"
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"golang.org/x/image/draw"
)

type canvasWorkbench struct {
	offer         canvasOffer
	pipe, project string
}

func (w *canvasWorkbench) defaultSize() string {
	if slices.Contains(w.offer.Sizes, "1536x1024") {
		return "1536x1024"
	}
	if slices.Contains(w.offer.Sizes, "1024x1024") {
		return "1024x1024"
	}
	return "auto"
}

// The portal accepts at most four inline references in a 2 MiB JSON body.
// Keep small originals. Only resample upload copies, never project files.
func canvasUpload(data []byte, limit int) (string, error) {
	cfg, kind, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || cfg.Width <= 0 || cfg.Height <= 0 || int64(cfg.Width)*int64(cfg.Height) > 40000000 {
		return "", fmt.Errorf("无法安全读取参考图")
	}
	encode := func(k string, p []byte) string {
		return "data:image/" + k + ";base64," + base64.StdEncoding.EncodeToString(p)
	}
	if (kind == "png" || kind == "jpeg") && len(data) <= limit && max(cfg.Width, cfg.Height) <= 3072 && cfg.Width*cfg.Height <= 5000000 {
		return encode(kind, data), nil
	}
	src, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return "", fmt.Errorf("工作台无法转换参考图")
	}
	scale := min(1.0, 2048/float64(max(cfg.Width, cfg.Height)))
	for attempt := 0; attempt < 6; attempt++ {
		b := image.Rect(0, 0, max(1, int(math.Round(float64(cfg.Width)*scale))), max(1, int(math.Round(float64(cfg.Height)*scale))))
		dst := image.NewRGBA(b)
		draw.Draw(dst, b, image.NewUniform(color.White), image.Point{}, draw.Src)
		draw.ApproxBiLinear.Scale(dst, b, src, src.Bounds(), draw.Over, nil)
		var buf bytes.Buffer
		if err := jpeg.Encode(&buf, dst, &jpeg.Options{Quality: 90}); err != nil {
			return "", err
		}
		if buf.Len() <= limit {
			return encode("jpeg", buf.Bytes()), nil
		}
		scale *= 0.75
	}
	return "", fmt.Errorf("参考图超过工作台上传限制，未提交")
}

func (w *canvasWorkbench) payload(input imageGenRequest) (map[string]any, error) {
	if err := input.Validate(); err != nil {
		return nil, err
	}
	if input.Model != w.offer.Model || len(input.Images) > 4 || input.Mask != nil || input.Operation == "edit" && (!w.offer.Edit || len(input.Images) == 0) || len(input.Images) > 0 && input.Operation != "edit" {
		return nil, fmt.Errorf("当前工作台模型不支持这组参考图，未提交")
	}
	p := map[string]any{"prompt": input.Prompt}
	if size := input.Size; size != "" && size != "auto" {
		if slices.Contains(w.offer.Sizes, size) {
			p["size"] = size
		} else if slices.Contains(w.offer.Sizes, "auto") {
			p["prompt"] = input.Prompt + "\nRequested framing: " + size + "."
		} else {
			return nil, fmt.Errorf("此型号没有开放 %s，请选择支持该尺寸的模型", size)
		}
	}
	if strings.HasPrefix(strings.TrimPrefix(strings.ToLower(input.Model), "o-"), "gpt-image-") {
		for k, v := range map[string]string{"quality": input.Quality, "format": input.OutputFormat, "background": input.Background, "input_fidelity": input.InputFidelity, "moderation": input.Moderation} {
			if v != "" {
				p[k] = v
			}
		}
	}
	var more []string
	for i, img := range input.Images {
		url, err := canvasUpload(img.Data, 1350000/len(input.Images))
		if err != nil {
			return nil, err
		}
		if i == 0 {
			p["picture"] = url
		} else {
			more = append(more, url)
		}
	}
	if len(more) > 0 {
		p["morePictures"] = more
	}
	if data, err := json.Marshal(p); err != nil || len(data) > (2<<20)-1024 || len(p["prompt"].(string)) > 64000 {
		return nil, fmt.Errorf("画面描述或参考图超出工作台限制，未提交")
	}
	return p, nil
}

func (w *canvasWorkbench) generate(ctx context.Context, input imageGenRequest) ([]byte, error) {
	p, err := w.payload(input)
	if err != nil {
		return nil, err
	}
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	if err = observeImageUsage(ctx, nil); err != nil {
		return nil, err
	}
	raw, err := postDesktop(ctx, w.pipe, map[string]any{"channel": "canvas-image", "owner": w.project,
		"arguments": map[string]any{"action": "draw", "ref": w.offer.Ref, "model": input.Model, "payload": p}})
	var reply struct {
		Paid     []byte `json:"paid"`
		Rejected bool   `json:"rejected"`
		Status   int    `json:"status"`
	}
	if err == nil && json.Unmarshal(raw, &reply) == nil && reply.Rejected {
		reason := "工作台授权或报价已变化，请刷新后重选"
		if reply.Status > 0 {
			reason = fmt.Sprintf("工作台未接受请求（HTTP %d），请核对当前账号、模型和参考图", reply.Status)
		}
		return nil, &protocol.ImageProviderError{Message: reason}
	}
	unknown := func(msg string) error { return &protocol.ImageProviderError{Message: msg, Unknown: true} }
	if len(reply.Paid) == 0 || len(reply.Paid) > images.PaidResponseByteLimit {
		return nil, unknown("工作台回执不完整，请先核对订单，勿重复提交")
	}
	if preserve, _ := ctx.Value(imagePaidResponseKey{}).(func([]byte) error); preserve != nil {
		if err = preserve(reply.Paid); err != nil {
			return nil, unknown("工作台已返回图片，原回执保存失败，勿重发")
		}
	}
	return images.Recover(ctx, reply.Paid, images.Recovery{BaseURL: contracts.Official().Account, Model: input.Model, Inspect: inspectGeneratedImage, BeforeDownload: ctx.Err,
		Usage: func(u protocol.ImageUsage) {
			_ = observeImageUsage(ctx, &AgentUsage{Kind: "image_gen", Reported: true, Input: u.Input, Output: u.Output})
		}})
}
