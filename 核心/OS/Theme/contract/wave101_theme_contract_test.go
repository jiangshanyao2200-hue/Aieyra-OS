package contract

import (
	"encoding/binary"
	"os"
	"path/filepath"
	"testing"
)

func TestWave101ThemeDecodeStrictJSONAndCSSGuards(t *testing.T) {
	badPayloads := map[string][]byte{
		"duplicate top-level key": []byte(`{"schema":"aieyra.theme/1","schema":"aieyra.theme/1","elements":"1.0.0"}`),
		"duplicate token key":     []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"#000","--ui-a":"#fff"}}`),
		"invalid utf8":            []byte("{\"schema\":\"aieyra.theme/1\",\"elements\":\"1.0.0\",\"tokens\":{\"--ui-a\":\"\xff\"}}"),
		"css DEL char":            []byte("{\"schema\":\"aieyra.theme/1\",\"elements\":\"1.0.0\",\"tokens\":{\"--ui-a\":\"red\x7f\"}}"),
		"css data scheme":         []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"data:image/svg+xml,abc"}}`),
		"css blob scheme":         []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"blob:https://example.invalid/1"}}`),
		"css file scheme":         []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"file:///etc/passwd"}}`),
		"css vbscript scheme":     []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"vbscript:msgbox(1)"}}`),
		"css webkit-image-set":    []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"-webkit-image-set(a 1x)"}}`),
		"css cross-fade":          []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"cross-fade(a, b)"}}`),
		"css element()":           []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"element(#x)"}}`),
		"css paint()":             []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-a":"paint(worklet)"}}`),
		"label control char":      []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","renderers":{"aieyra.content.quote/1":{"tag":"div","label":"bad\nlabel","children":[{"slot":"content"}]}}}`),
		"preset name DEL char":    []byte("{\"schema\":\"aieyra.theme/1\",\"elements\":\"1.0.0\",\"presets\":{\"p1\":{\"name\":\"Bad\x7f\",\"values\":{}}}}"),
	}
	for name, raw := range badPayloads {
		t.Run(name, func(t *testing.T) {
			if _, err := Decode(raw); err == nil {
				t.Fatalf("Decode accepted invalid %s payload", name)
			}
		})
	}
	// Counterexample: valid clean theme still decodes cleanly.
	good := []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-accent":"linear-gradient(135deg, #112233, #445566)"},"renderers":{"aieyra.content.quote/1":{"tag":"div","label":"Clean Quote","children":[{"slot":"content"}]}},"presets":{"p1":{"name":"Clean Preset","values":{"tokens":{"--ui-accent":"#223344"}}}}}`)
	if _, err := Decode(good); err != nil {
		t.Fatalf("Decode rejected valid theme: %v", err)
	}
}

func TestWave101WOFF2HeaderBoundsAndFlavorValidation(t *testing.T) {
	root := filepath.Join("..", "..", "Theme", "examples", "theme-assets")
	baseFont, err := os.ReadFile(filepath.Join(root, "assets", "inter.woff2"))
	if err != nil {
		t.Fatal(err)
	}
	def := Definition{
		Schema:   "aieyra.theme/1",
		Elements: "1.0.0",
		Assets:   map[string]Asset{"f": {Path: "assets/inter.woff2", MIME: "font/woff2"}},
	}
	if err := def.ValidateFiles(map[string][]byte{"assets/inter.woff2": baseFont}); err != nil {
		t.Fatalf("valid official WOFF2 rejected: %v", err)
	}

	mutate := func(fn func([]byte)) []byte {
		buf := append([]byte(nil), baseFont...)
		fn(buf)
		return buf
	}
	cases := map[string][]byte{
		"bad flavor": mutate(func(b []byte) {
			binary.BigEndian.PutUint32(b[4:8], 0xDEADBEEF)
		}),
		"dangling meta offset without len": mutate(func(b []byte) {
			binary.BigEndian.PutUint32(b[28:32], 48)
		}),
		"meta decompression bomb": mutate(func(b []byte) {
			// Append 16-byte fake metadata block and update total file length.
			metaOff := uint32(len(b))
			b = append(b, make([]byte, 16)...)
			binary.BigEndian.PutUint32(b[8:12], uint32(len(b)))
			binary.BigEndian.PutUint32(b[28:32], metaOff)
			binary.BigEndian.PutUint32(b[32:36], 16)
			binary.BigEndian.PutUint32(b[36:40], 20*1024*1024) // > 1 MiB cap
		}),
		"meta out of bounds": mutate(func(b []byte) {
			binary.BigEndian.PutUint32(b[28:32], uint32(len(b))-4)
			binary.BigEndian.PutUint32(b[32:36], 16)
			binary.BigEndian.PutUint32(b[36:40], 32)
		}),
		"priv out of bounds": mutate(func(b []byte) {
			binary.BigEndian.PutUint32(b[40:44], uint32(len(b))-2)
			binary.BigEndian.PutUint32(b[44:48], 8)
		}),
	}
	// Note: for "meta decompression bomb" slice append inside mutate doesn't rebind return slice; build explicitly.
	bomb := append([]byte(nil), baseFont...)
	metaOff := uint32(len(bomb))
	bomb = append(bomb, make([]byte, 16)...)
	binary.BigEndian.PutUint32(bomb[8:12], uint32(len(bomb)))
	binary.BigEndian.PutUint32(bomb[28:32], metaOff)
	binary.BigEndian.PutUint32(bomb[32:36], 16)
	binary.BigEndian.PutUint32(bomb[36:40], 20*1024*1024)
	cases["meta decompression bomb"] = bomb

	for name, fontBytes := range cases {
		t.Run(name, func(t *testing.T) {
			if err := def.ValidateFiles(map[string][]byte{"assets/inter.woff2": fontBytes}); err == nil {
				t.Fatalf("ValidateFiles accepted invalid WOFF2 (%s)", name)
			}
		})
	}
}
