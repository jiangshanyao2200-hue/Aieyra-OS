// Opt-in paid acceptance. Never registered as an automatic replay.
// Material is fixed here, including the source for both edits. The renderer
// cannot choose a file, gateway, credential, order count or prompt.
package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

type oneShotImageTransport struct {
	mu     sync.Mutex
	dir    string
	index  int
	sent   bool
	status int
}

func (guard *oneShotImageTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	guard.mu.Lock()
	defer guard.mu.Unlock()
	route := "/v1/images/generations"
	if guard.index > 0 {
		route = "/v1/images/edits"
	}
	if guard.sent || guard.index < 0 || guard.index > 2 || r.Method != "POST" || r.URL.Scheme != "https" || r.URL.Host != "fast.aieyra.cn" || r.URL.Path != route || r.URL.RawQuery != "" {
		return nil, fmt.Errorf("本轮只允许一条特定的图像请求")
	}
	guard.sent = true
	mark := filepath.Join(guard.dir, fmt.Sprintf("order-%d.sent", guard.index+1))
	f, err := os.OpenFile(mark, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return nil, fmt.Errorf("订单已占用或无法持久化，未提交")
	}
	_, err = f.WriteString(time.Now().UTC().Format(time.RFC3339) + " " + route + "\n")
	if err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err != nil || closeErr != nil {
		return nil, fmt.Errorf("无法保护原订单，未提交")
	}
	// No transparent connection retry and no redirect to another origin.
	tr := http.DefaultTransport.(*http.Transport).Clone()
	tr.DisableKeepAlives = true
	response, err := tr.RoundTrip(r)
	if response != nil {
		guard.status = response.StatusCode
	}
	return response, err
}

func TestCanvasAuthorizedGateway(t *testing.T) {
	mode := os.Getenv("AIEYRA_IMAGE_ACCEPTANCE")
	if mode != "preflight" && mode != "synthetic-1-plus-2" {
		t.Skip("real image acceptance is opt-in")
	}
	source := os.Getenv("AIEYRA_IMAGE_SETTINGS")
	if !filepath.IsAbs(source) {
		t.Fatal("需要本地配置路径")
	}
	read := func() imageGenChoice {
		// Do not bind, upgrade, persist or log the original profile.
		data, err := os.ReadFile(source)
		var flags struct {
			Enabled bool     `json:"image_generation_enabled"`
			Images  []string `json:"image_profiles"`
		}
		s := Defaults()
		if err != nil || json.Unmarshal(data, &flags) != nil || !flags.Enabled || len(flags.Images) != 1 || json.Unmarshal(data, s) != nil {
			t.Fatal("生图档暂不可用")
		}
		choice := resolveImageGenSettings(s, flags.Images, true)
		if !choice.Ready || choice.Model != "gpt-image-2.5-sunburst" || strings.TrimRight(choice.baseURL, "/") != "https://fast.aieyra.cn/v1" || !canvasSupportsEdit(choice) {
			t.Fatal("连接不匹配或不可用，未提交")
		}
		return choice
	}
	live := read()
	out := os.Getenv("AIEYRA_IMAGE_EVIDENCE")
	if !filepath.IsAbs(out) || !strings.EqualFold(filepath.Base(out), "r1-images-20261213") {
		t.Fatal("需要独立证据目录")
	}
	fake := imageGenTestConfig(t, live.baseURL, true)
	data, _ := os.ReadFile(fake)
	config := filepath.Join(out, "isolated", "config.json")
	if mode == "preflight" {
		config = fake
	}
	data = []byte(strings.ReplaceAll(string(data), "img-model", live.Model))
	if mode != "preflight" {
		if err := os.MkdirAll(out, 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.Mkdir(filepath.Dir(config), 0700); err != nil {
			t.Fatal("已经有测试目录。核对现有回执，禁止重新发单")
		}
	}
	if err := os.WriteFile(config, data, 0600); err != nil {
		t.Fatal("独立配置写入失败")
	}
	choice := resolveImageGenChoice(config)
	if !choice.Ready || choice.Model != live.Model || choice.apiKey == live.apiKey || choice.imageProtocol != live.imageProtocol {
		t.Fatal("隔离模型的接口与当前配置不一致")
	}
	const project = "proj-os-r1-live"
	h := openCanvasHost(t, config)
	options, e := h.programImages(context.Background(), rawJSON(map[string]string{"action": "models", "project_id": project}))
	if e != nil || !strings.Contains(string(rawJSON(options)), choice.Model) {
		t.Fatal("工作区图像模型不可用")
	}
	t.Log("已验证所选图像档、独立配置、接口与编辑能力声明", choice.Model)
	if mode == "preflight" {
		return
	}
	factory := imageGenFactory
	defer func() { imageGenFactory = factory }()
	const art = "art-blue"
	var previous string
	prompts := []string{
		"A single matte cobalt blue ceramic sphere centered on warm ivory paper, simple soft daylight shadow, square composition, no lettering, no people.",
		"Keep the blue sphere, light and background. Add one small matte orange cube to the right of the sphere. No text.",
		"Keep both shapes and their positions. Change the blue sphere to emerald green, leave the orange cube untouched. No text.",
	}
	for i, prompt := range prompts {
		guard := &oneShotImageTransport{dir: out, index: i}
		imageGenFactory = func(s imageGenChoice) (imageGenFunc, error) {
			if s.Model != live.Model || s.baseURL != choice.baseURL || programImageConfiguration(read()) != programImageConfiguration(live) {
				return nil, fmt.Errorf("配置已切换")
			}
			return newImageGenerator(live.baseURL, live.apiKey, &http.Client{Transport: guard, Timeout: 270 * time.Second})
		}
		id := fmt.Sprintf("canvas-r1-gateway-%d", i+1)
		create := canvasTestCommand(t, h, project, "create", id)
		create["prompt"] = prompt
		create["size"] = "1024x1024"
		if i > 0 {
			create["operation"] = "edit"
			create["source_artifact_id"] = art
			create["source_version_id"] = fmt.Sprintf("v%d", i)
			create["images"] = []string{previous}
		}
		if _, err := h.programImages(context.Background(), rawJSON(create)); err != nil {
			t.Fatalf("v%d 未受理，%s", i+1, err)
		}
		t.Logf("v%d 仅提交一次", i+1)
		ctx, cancel := context.WithTimeout(context.Background(), 280*time.Second)
		v, err := h.programImages(ctx, rawJSON(canvasTestCommand(t, h, project, "run", id)))
		cancel()
		result, ok := v.(canvasImageReply)
		if !ok || err != nil || result.Completed != 1 || len(result.Images) != 1 || result.Unknown || guard.status != 200 {
			t.Fatalf("v%d 未得到可确认的图片。HTTP=%d state=%s sent=%t unknown=%t。已停止，不重试", i+1, guard.status, result.State, guard.sent, result.Unknown)
		}
		im := result.Images[0]
		body, err := os.ReadFile(im.Path)
		if err != nil {
			t.Fatal("未读取到原件")
		}
		if _, err = inspectGeneratedImage(body); err != nil {
			t.Fatal("无法验证图像")
		}
		sum := fmt.Sprintf("%x", sha256.Sum256(body))
		dir := filepath.Join(PrivatePaths(config).Programs, "workspace", "projects", project, "assets")
		if e = os.MkdirAll(dir, 0700); e != nil {
			t.Fatal("无法持久化素材")
		}
		file := filepath.Join(dir, sum+filepath.Ext(im.Path))
		if previous == file {
			t.Fatal("重绘与原图相同")
		}
		if os.WriteFile(file, body, 0600) != nil {
			t.Fatal("无法保存合成参考图")
		}
		previous = file
		again := canvasTestCall(t, h, canvasTestCommand(t, h, project, "status", id))
		if again.Completed != 1 || again.Images[0].ID != im.ID {
			t.Fatal("重读回执不一致")
		}
		info := map[string]any{"version": i + 1, "http": guard.status, "sha256": sum, "model": im.Model, "size": []int{im.Width, im.Height}, "usageRows": len(result.Usage), "receipt": im.ID, "state": result.State, "operation": im.Operation}
		if os.WriteFile(filepath.Join(out, fmt.Sprintf("receipt-%d.json", i+1)), rawJSON(info), 0600) != nil {
			t.Fatal("无法保存测试回执")
		}
		t.Log(string(rawJSON(info)))
	}
}
