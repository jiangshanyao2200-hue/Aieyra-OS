package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"testing"
)

func TestRoleMediaSources(t *testing.T) {
	d := mediaDefaults{Images: []string{"eye"}, Video: "film", Roles: map[string]map[string]mediaSelection{
		"one": {"image": {Mode: "custom", Profile: "draw"}, "video": {Mode: "follow"}},
		"two": {"image": {Mode: "off"}, "video": {Mode: "custom", Profile: "other"}},
	}}
	for _, row := range []struct {
		who          mediaOwner
		image, video string
	}{
		{mediaOwner{}, "eye", "film"}, {mediaOwner{"one", false}, "draw", "film"}, {mediaOwner{"two", true}, "", "other"},
		{mediaOwner{"three", false}, "", ""}, {mediaOwner{"four", true}, "eye", "film"},
	} {
		i, _ := d.resolve(row.who, "image")
		v, _ := d.resolve(row.who, "video")
		if i != row.image || v != row.video {
			t.Fatal(row, i, v)
		}
	}
	d.Video = "new"
	if v, _ := d.resolve(mediaOwner{"one", false}, "video"); v != "new" {
		t.Fatal(v)
	}
	if v, _ := d.resolve(mediaOwner{"two", true}, "video"); v != "other" {
		t.Fatal(v)
	}
}
func TestRoleMediaArtistWithNoEyraDefault(t *testing.T) {
	config := imageGenTestConfig(t, "https://provider.invalid/v1", true)
	data, _ := os.ReadFile(config)
	var raw map[string]any
	if e := json.Unmarshal(data, &raw); e != nil {
		t.Fatal(e)
	}
	id := raw["api_profiles"].([]any)[0].(map[string]any)["id"].(string)
	raw["image_profiles"] = []string{}
	write := func(choice string) {
		raw["role_media"] = map[string]any{canvasArtist: map[string]any{"image": map[string]any{"mode": "custom", "profile_id": choice}}}
		if e := os.WriteFile(config, rawJSON(raw), 0600); e != nil {
			t.Fatal(e)
		}
	}
	write(id)
	ctx := context.WithValue(context.Background(), canvasImageKey{}, &canvasImageBinding{})
	actor, e := mediaCaller(ctx)
	if e != nil {
		t.Fatal(e)
	}
	if c := mediaImageChoice(config, actor, ""); !c.Ready || c.ProfileID != id {
		t.Fatal(c.Reason)
	}
	if c := mediaImageChoice(config, mediaOwner{}, ""); c.Ready {
		t.Fatal("Eyra inherited artist")
	}
	raw["image_profiles"] = []string{id}
	write("removed")
	if c := mediaImageChoice(config, actor, ""); c.Ready || c.ProfileID != "removed" {
		t.Fatal("silent fallback to Eyra")
	}
	if c := boundImageChoice(config, id); !c.Ready {
		t.Fatal("lost original batch choice")
	}
}
func TestRoleMediaVideoExplicitAndFollow(t *testing.T) {
	config, ctx := videoTestFixture(t, func(r *http.Request) (*http.Response, error) {
		t.Fatal("no provider request expected")
		return nil, nil
	})
	data, _ := os.ReadFile(config)
	var raw map[string]any
	if e := json.Unmarshal(data, &raw); e != nil {
		t.Fatal(e)
	}
	ctx = context.WithValue(ctx, canvasImageKey{}, &canvasImageBinding{})
	raw["video_profile"] = "missing"
	raw["role_media"] = map[string]any{canvasArtist: map[string]any{"video": map[string]any{"mode": "custom", "profile_id": "image-model"}}}
	if e := os.WriteFile(config, rawJSON(raw), 0600); e != nil {
		t.Fatal(e)
	}
	args := rawJSON(map[string]any{"action": "create", "request_id": "role-video", "prompt": "test", "duration": 6})
	v, e := runVideoGen(ctx, config, args)
	if e != nil || v.Model != "muse-video" {
		t.Fatal(e, v.Model)
	}
	delete(raw, "role_media")
	if e := os.WriteFile(config, rawJSON(raw), 0600); e != nil {
		t.Fatal(e)
	}
	if _, e = runVideoGen(ctx, config, args); e != nil {
		t.Fatal("original binding changed", e)
	}
	if _, e = runVideoGen(ctx, config, rawJSON(map[string]any{"action": "create", "request_id": "role-new", "prompt": "test", "duration": 6})); e == nil {
		t.Fatal("new request must not borrow an earlier binding")
	}
}
