package images

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"testing"

	"github.com/aieyra/aieyra-os/contracts"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

type canvasTestTransport func(*http.Request) (*http.Response, error)

func (f canvasTestTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestAieyraCanvasParameters(t *testing.T) {
	for _, tc := range []struct {
		model         string
		size, quality bool
	}{
		{"gpt-image-2.6", true, true}, {"gpt-image-2.5-flare", true, true}, {"gpt-image-2.6-sunburst", false, true},
		{"gpt-image-2.5-360-flare", false, true}, {"nano-banana-3", false, false}, {"seedream-5.5", false, false},
	} {
		t.Run(tc.model, func(t *testing.T) {
			calls := 0
			c := &http.Client{Transport: canvasTestTransport(func(r *http.Request) (*http.Response, error) {
				calls++
				var p map[string]any
				if err := json.NewDecoder(r.Body).Decode(&p); err != nil {
					t.Fatal(err)
				}
				if p["model"] != tc.model || p["n"] != float64(1) || (p["size"] != nil) != tc.size || (p["quality"] != nil) != tc.quality || (p["output_format"] != nil) != tc.quality {
					t.Errorf("incompatible image payload: %+v", p)
				}
				return nil, errors.New("fixture stops before network")
			})}
			generate, err := NewGenerator(contracts.Official().Gateway, "", c, func([]byte) (string, error) { return "png", nil })
			if err != nil {
				t.Fatal(err)
			}
			_, err = generate(context.Background(), protocol.ImageRequest{Operation: "generate", Prompt: "A poster", Model: tc.model, Size: "1024x1024", Quality: "high", OutputFormat: "png"}, Hooks{})
			if err == nil || calls != 1 {
				t.Fatal(calls, err)
			}
		})
	}
}
