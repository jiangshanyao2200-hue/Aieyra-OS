// AI-CHAIN: workspace.canvas -> core.rpc | Local transport limits only. A route is not proof of a successful image edit.
package catalog

import "strings"

// ImageRoute describes requests the local adapter may submit. A provider's
// model listing, template or alias alone cannot certify a paid edit.
type ImageRoute struct {
	Muse         bool
	Unavailable  bool
	AcceptsEdits bool
}

func ResolveImageRoute(base, model, protocolModel string) ImageRoute {
	kind := MuseKind(base, model)
	if kind == "" {
		kind = MuseKind(base, protocolModel)
	}
	if kind != "" {
		return ImageRoute{Muse: kind == "image", Unavailable: kind != "image"}
	}
	native := strings.ToLower(strings.TrimSpace(protocolModel))
	if native == "" {
		native = strings.ToLower(strings.TrimSpace(model))
	}
	// A relay's deployment name is not a capability declaration. Let its
	// response decide whether an explicit edit succeeds.
	return ImageRoute{AcceptsEdits: native != "" && !(VerifiedGateway(base) && (NativeImageOutput(model) || NativeImageOutput(native) || native == "dall-e-3"))}
}

// Classification is a hint for grouping; custom endpoints remain selectable.
func IsCanvasImageName(name string) bool {
	id := strings.TrimPrefix(strings.ToLower(strings.TrimSpace(name)), "o-")
	for _, prefix := range []string{"gpt-image-", "nano-banana", "seedream", "flux-", "imagen-", "dall-e-"} {
		if strings.HasPrefix(id, prefix) {
			return true
		}
	}
	return strings.Contains(id, "gemini") && strings.Contains(id, "image")
}

func NativeImageOutput(name string) bool {
	switch strings.TrimPrefix(strings.ToLower(name), "o-") {
	case "nano-banana-3", "seedream-5.5":
		return true
	}
	return false
}

func CanvasNativeSize(name string) bool {
	id := strings.ToLower(name)
	return NativeImageOutput(id) || id == "gpt-image-2.6-sunburst" || strings.HasPrefix(id, "gpt-image-") && strings.Contains(id, "-360")
}
