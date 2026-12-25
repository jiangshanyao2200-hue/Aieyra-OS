package catalog

import "testing"

func TestImageRouteKeepsEndpointAndNativeTemplateBoundaries(t *testing.T) {
	for _, tc := range []struct {
		base, model, native string
		want                ImageRoute
	}{
		{"https://fast.aieyra.cn/v1", "muse-image", "", ImageRoute{Muse: true}},
		{"https://fast.aieyra.cn/v1", "alias", "muse-image", ImageRoute{Muse: true}},
		{"https://fast.aieyra.cn/v1", "muse-video", "", ImageRoute{Unavailable: true}},
		{"https://fast.aieyra.cn/v1", "muse-spark", "muse-image", ImageRoute{Unavailable: true}},
		{"https://relay.invalid/v1", "muse-image", "", ImageRoute{AcceptsEdits: true}},
		{"https://relay.invalid/v1", "image", "DALL-E-3", ImageRoute{AcceptsEdits: true}},
		{"https://relay.invalid/v1", "text-to-image", "", ImageRoute{AcceptsEdits: true}},
		{"https://relay.invalid/v1", "image", "", ImageRoute{AcceptsEdits: true}},
	} {
		if got := ResolveImageRoute(tc.base, tc.model, tc.native); got != tc.want {
			t.Errorf("%s %s %s got %+v", tc.base, tc.model, tc.native, got)
		}
	}
}
