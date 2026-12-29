package CORE

import (
	"bytes"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWave106ProfileImageRejectsNTDeviceControlDotDotAndDuplicateKeys(t *testing.T) {
	dir := t.TempDir()
	imgPath := filepath.Join(dir, "avatar.png")
	img := image.NewRGBA(image.Rect(0, 0, 16, 16))
	img.Set(0, 0, color.RGBA{R: 120, G: 180, B: 240, A: 255})
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(imgPath, buf.Bytes(), 0600); err != nil {
		t.Fatal(err)
	}

	for _, badPath := range []string{
		`\??\C:\Windows\avatar.png`,
		`/??/C:/Windows/avatar.png`,
		filepath.Join(dir, "bad\x7f.png"),
		dir + string(filepath.Separator) + "sub" + string(filepath.Separator) + ".." + string(filepath.Separator) + "avatar.png",
	} {
		raw, _ := json.Marshal(map[string]any{"path": badPath, "expected_version": "v1"})
		if _, _, err := profileImagePatch(raw); err == nil {
			t.Fatalf("profileImagePatch accepted unsafe path %q", badPath)
		}
	}
	dupArgs := []byte(`{"path":"` + strings.ReplaceAll(imgPath, `\`, `\\`) + `","path":"` + strings.ReplaceAll(imgPath, `\`, `\\`) + `","expected_version":"v1"}`)
	if _, _, err := profileImagePatch(dupArgs); err == nil {
		t.Fatal("profileImagePatch accepted duplicate JSON keys")
	}

	// Counterexample: clean local PNG succeeds
	good, _ := json.Marshal(map[string]any{"path": imgPath, "expected_version": "v1"})
	patch, expected, err := profileImagePatch(good)
	if err != nil || expected != "v1" || !strings.HasPrefix(patch["eyraAvatar"].(string), "data:image/png;base64,") {
		t.Fatalf("profileImagePatch rejected valid PNG: patch=%v expected=%q err=%v", patch, expected, err)
	}
}

func TestWave106ToolboxCredentialsRedactsTokensSecretsCookiesAndNestedMaps(t *testing.T) {
	args, _ := json.Marshal(map[string]any{
		"name": "settings",
		"arguments": map[string]any{
			"access_token":  "tok-access-wave106-secret",
			"client_secret": "sec-client-wave106-secret",
			"authorization": "Bearer auth-wave106-secret",
			"cookie":        "sid=cookie-wave106-secret",
			"x-api-key":     "xkey-wave106-secret",
			"api_key_history": []any{
				map[string]any{"api_key": "sk-nested-map-wave106-secret"},
				"sk-direct-wave106-secret",
			},
			"model": "gpt-test",
		},
	})
	call := ToolCall{Function: FunctionCall{Name: "toolbox", Arguments: string(args)}}
	archived := archiveToolCall(call)
	for _, secret := range []string{
		"tok-access-wave106-secret",
		"sec-client-wave106-secret",
		"auth-wave106-secret",
		"cookie-wave106-secret",
		"xkey-wave106-secret",
		"sk-nested-map-wave106-secret",
		"sk-direct-wave106-secret",
	} {
		if strings.Contains(archived.Function.Arguments, secret) {
			t.Fatalf("archiveToolCall leaked %q in %s", secret, archived.Function.Arguments)
		}
	}
	if !strings.Contains(archived.Function.Arguments, `"model":"gpt-test"`) {
		t.Fatalf("archiveToolCall altered non-secret model field: %s", archived.Function.Arguments)
	}
}

func TestWave106CleanContactAvatarRotationRejectsDuplicateKeys(t *testing.T) {
	if _, err := cleanContactAvatarRotation(json.RawMessage(`{"mode":"custom","mode":"off"}`)); err == nil {
		t.Fatal("cleanContactAvatarRotation accepted duplicate JSON key")
	}
	if _, err := cleanContactAvatarRotation(json.RawMessage(`{"mode":"custom","Mode":"off"}`)); err == nil {
		t.Fatal("cleanContactAvatarRotation accepted case-folded duplicate JSON key")
	}
	out, err := cleanContactAvatarRotation(json.RawMessage(`{"mode":"custom","intervalSeconds":900}`))
	if err != nil || !strings.Contains(string(out), `"mode":"custom"`) {
		t.Fatalf("cleanContactAvatarRotation rejected valid rotation: out=%s err=%v", out, err)
	}
}
