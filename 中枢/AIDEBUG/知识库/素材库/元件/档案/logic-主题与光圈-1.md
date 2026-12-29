# 功能 · 主题与光圈

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## definition.go

`核心/OS/Halo/contract/definition.go`

产品与共享层 · 符号清单

```text
29.1　实现 Definition　struct
34.1　实现 Layer　struct
49.1　实现 Motion　struct
54.1　实现 Frame　struct
63.1　实现 bounded　(v *float64, min, max float64, required bool) bool
72.1　实现 noNull　(v any) bool
99.1　实现 exactKeys　(value any, allowed map[string]bool) bool
111.1　实现 exactDefinition　(value any) bool
137.1　实现 validateUniqueJSONKeys　(dec *json.Decoder, depth int) error
183.1　实现 Decode　(raw []byte) (Definition, error)
212.1　实现 Validate　() error
233.3　协议分支 ellipse
237.3　协议分支 polygon
```

## definition.mjs

`核心/OS/Halo/contract/definition.mjs`

产品与共享层 · 符号清单 · 直接引用 eyra-presence.cjs、mod-packages.cjs、desktop.mjs、settings.cjs

```text
11.1　导出 STATES
16.1　导出 validateHalo　value
52.1　导出 validateSelection　value
```

## manifest.json

`核心/OS/Halo/official/classic/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## effects.mjs

`核心/OS/Halo/official/effects.mjs`

产品与共享层 · 符号清单 · 直接引用 role-identity.mjs、eyra-presence.cjs、profile.cjs、self-settings.cjs、presence.mjs 等 7 处

```text
11.1　导出 EFFECTS
12.1　导出 effectIDs
13.1　导出 effect
14.1　导出 presenceCode　now, reduced=false
16.1　导出 presenceLabels
18.1　导出 signalText　effect
19.1　导出 PresenceWait
34.1　导出 haloState　value
```

## instrument.mjs

`核心/OS/Halo/official/instrument.mjs`

产品与共享层 · 符号清单 · 直接引用 role-identity.mjs、eyra-instrument.mjs、presence.mjs、role-settings.mjs、work-surface.mjs 等 7 处

```text
27.1　导出 halo
35.1　导出 mountHaloInstrument　node, rest=false
52.1　导出 paintHaloState　node, state='idle', effect='generic', {now=performance.now(),reduced=false,recent}={}
```

## package.go

`核心/OS/Halo/official/package.go`

产品与共享层 · 符号清单

```text
22.1　实现 ClassicPackage　() map[string][]byte
```

## pulsar-burst.mjs

`核心/OS/Halo/official/pulsar-burst.mjs`

产品与共享层 · 符号清单 · 直接引用 transition.mjs

```text
14.1　导出 pulsarBurst　doc, from, to, { reduced = false, duration = 640, ringDuration, animateUI, motionAllowed, motionDuration } = {}
```

## desktop.mjs

`核心/OS/Halo/runtime/desktop.mjs`

产品与共享层 · 符号清单 · 直接引用 entry.mjs、conversation.mjs、eyra-presence.mjs、folded-overlay.mjs

```text
43.1　导出 haloRuntime　doc=document
121.1　导出 connectHalo　api, {doc=document}={}
```

## idle.mjs

`核心/OS/Halo/runtime/idle.mjs`

产品与共享层 · 符号清单 · 直接引用 desktop.mjs

```text
4.1　导出 createHaloRest　doc, delay=7200
```

## settings.cjs

`核心/OS/Halo/runtime/settings.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、program-agent-overlay.cjs

```text
88.17　公共接口 createHaloStore
```

## transition.mjs

`核心/OS/Halo/runtime/transition.mjs`

产品与共享层 · 符号清单 · 直接引用 desktop-shell.mjs、layered-chat.mjs

```text
15.1　导出 relocateHalo　surface, from, to, {motion,obstructed=false,quiet=false,duration:requestedDuration,ringDuration,anchor}={}
```

## assets.go

`核心/OS/Theme/contract/assets.go`

产品与共享层 · 符号清单

```text
25.1　实现 Asset　struct
36.1　实现 validateAssets　(assets map[string]Asset) error
52.1　实现 assetProperty　(property, value string, assets map[string]Asset) bool
69.1　实现 ValidateFiles　(files map[string][]byte) error
109.1　实现 validateWOFF2Header　(raw []byte) bool
```

## assets.mjs

`核心/OS/Theme/contract/assets.mjs`

产品与共享层 · 符号清单 · 直接引用 definition.mjs、theme-catalog.cjs、layout.mjs、sounds.mjs

```text
12.1　导出 validateAssets　assets={}
21.1　导出 assetReference　value
22.1　导出 assetProperty　property, value, assets={}
27.1　导出 assetURL　selection, id
32.1　导出 assetFamily
33.1　导出 assetCSS　property, value, selection
38.1　导出 fontFaces　selection
41.1　导出 soundEvents
42.1　导出 validateSounds　sounds={}, assets={}
```

## definition.go

`核心/OS/Theme/contract/definition.go`

产品与共享层 · 符号清单

```text
27.1　实现 Node　struct
34.1　实现 Rule　struct
39.1　实现 Definition　struct
51.1　实现 LayoutSpec　struct
74.1　实现 hasControlChar　(s string) bool
83.1　实现 rejectDuplicateJSONKeys　(raw []byte) error
95.1　实现 checkJSONValueNoDup　(dec *json.Decoder, depth int) error
154.1　实现 balancedQuotes　(v string) bool
169.1　实现 css　(v string) bool
173.1　实现 exactKeys　(m map[string]any, allowed []string, label string) error
185.1　实现 validateRawRule　(raw any) error
212.1　实现 validateRawNode　(raw any, depth int) error
258.1　实现 validateRawThemeShape　(raw []byte) error
341.5　协议分支 styles
354.5　协议分支 tokens
366.5　协议分支 layouts
386.1　实现 properties　(v map[string]string, assets map[string]Asset) error
395.1　实现 Decode　(raw []byte) (Definition, error)
474.1　实现 validateTrees　(trees map[string]Node, specs map[string]LayoutSpec, assets map[string]Asset) error
```

## definition.mjs

`核心/OS/Theme/contract/definition.mjs`

产品与共享层 · 符号清单 · 直接引用 mod-packages.cjs、appearance.mjs、assets.cjs、layout.mjs、overrides.cjs 等 7 处

```text
12.1　导出 catalog
20.1　导出 validateTheme　value
53.1　导出 applyThemeValues　base, values
73.1　导出 resolveThemePreset　definition, id
```

## elements.mjs

`核心/OS/Theme/contract/elements.mjs`

产品与共享层 · 符号清单 · 直接引用 definition.mjs

```text
2.1　导出 default
```

## presets.go

`核心/OS/Theme/contract/presets.go`

产品与共享层 · 符号清单

```text
19.1　实现 Preset　struct
27.1　实现 validatePresets　(p Definition) error
48.1　实现 resolvePreset　(p Definition, id string, seen map[string]bool) (Definition, error)
```

## sounds.go

`核心/OS/Theme/contract/sounds.go`

产品与共享层 · 符号清单

```text
17.1　实现 validateSounds　(sounds map[string]string, assets map[string]Asset) error
31.1　实现 validateSoundWAV　(raw []byte) error
55.3　协议分支 data
```

## theme-catalog.cjs

`核心/OS/Theme/contract/theme-catalog.cjs`

产品与共享层 · 符号清单 · 直接引用 check.cjs

```text
28.17　公共接口 sync
```

## manifest.json

`核心/OS/Theme/examples/theme-assets/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## manifest.json

`核心/OS/Theme/examples/theme-blank/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## manifest.json

`核心/OS/Theme/examples/theme-columns/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## manifest.json

`核心/OS/Theme/examples/theme-components/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## manifest.json

`核心/OS/Theme/examples/theme-sounds/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## chat-layout-schema.mjs

`核心/OS/Theme/official/default/chat-layout-schema.mjs`

产品与共享层 · 符号清单 · 直接引用 chat-layout-schema.mjs

```text
11.1　导出 default
```

## media.go

`核心/OS/Theme/official/media.go`

产品与共享层 · 符号清单

```text
29.1　实现 Avatar　struct
35.1　实现 RandomAvatar　() (Avatar, error)
39.1　实现 RandomAvatarAvoiding　(occupied ...string) (Avatar, error)
```

## appearance.mjs

`核心/OS/Theme/runtime/appearance.mjs`

产品与共享层 · 符号清单 · 直接引用 appearance.mjs

```text
14.1　导出 THINKING_STYLE
18.1　导出 regionStyle　value, fields
29.1　导出 applyResourceTheme　doc, css
33.24　消息链路 doc.dispatchEvent　new Event('workspace-theme-change')
35.1　导出 applyTextOverrides　doc, settings
51.1　导出 UI_SCALE_PRESETS
56.1　导出 OPTIMAL_INTERFACE_STYLE
58.1　导出 applyAppearance　root, settings, fields
81.3　消息链路 doc.dispatchEvent　new Event('os-scale')
82.3　消息链路 win?.dispatchEvent　new Event('os-scale')
273.1　导出 applyAppearanceFrame　root, value
```

## assets.cjs

`核心/OS/Theme/runtime/assets.cjs`

产品与共享层 · 符号清单 · 直接引用 mod-packages.cjs

```text
44.17　公共接口 createThemeAssets
```

## control-geometry.mjs

`核心/OS/Theme/runtime/control-geometry.mjs`

产品与共享层 · 符号清单 · 直接引用 motion.mjs、browser-shell.html

```text
13.1　导出 setupControlGeometry　doc=globalThis.document
```

## copy-feedback.mjs

`核心/OS/Theme/runtime/copy-feedback.mjs`

产品与共享层 · 符号清单

```text
12.1　导出 copyFeedback　button, label='已复制'
```

## layout.mjs

`核心/OS/Theme/runtime/layout.mjs`

产品与共享层 · 符号清单 · 直接引用 attachments.mjs、chat-column.mjs、image-viewer.mjs、stage.mjs、tool-digest.mjs 等 11 处

```text
42.1　导出 projectLayoutSlots　tree, slots
115.1　导出 bindThemeComponent　root, surface, slots, doc=root?.ownerDocument
119.1　导出 bindThemeGreeting　root, slots
120.1　导出 bindThemeRenderer　root, schema, slots, onChange
127.1　导出 withThemeBatch　doc, update
133.1　导出 disposeThemeTree　root
138.1　导出 applyLayoutTheme　doc, selection
158.2　消息链路 doc.dispatchEvent　new CustomEvent('workspace-theme-change',{detail:{error}})
```

## library-builtins.mjs

`核心/OS/Theme/runtime/library-builtins.mjs`

产品与共享层 · 符号清单 · 直接引用 official-library.cjs

```text
14.1　导出 BUILTIN_THEMES
```

## markdown.mjs

`核心/OS/Theme/runtime/markdown.mjs`

产品与共享层 · 符号清单 · 直接引用 map.mjs、markdown.mjs

```text
16.1　导出 safeLink　value
189.1　导出 renderMarkdown　root, text, reference=null
219.1　导出 chatMessages　messages
```

## media-preferences.cjs

`核心/OS/Theme/runtime/media-preferences.cjs`

产品与共享层 · 符号清单 · 直接引用 community.cjs、profile.cjs、role-profile.cjs、official-library.cjs、wallpaper-motion.cjs

```text
37.17　公共接口 TARGETS
37.25　公共接口 ROLE_TARGETS
37.38　公共接口 mediaValue
37.49　公共接口 mediaPatch
37.60　公共接口 MIN_SECONDS
37.72　公共接口 MAX_SECONDS
37.84　公共接口 DEFAULT_SECONDS
37.100　公共接口 ID
37.103　公共接口 DIGEST
37.110　公共接口 interval
37.119　公共接口 selection
37.129　公共接口 preferences
```

## media.mjs

`核心/OS/Theme/runtime/media.mjs`

产品与共享层 · 符号清单 · 直接引用 attachments.mjs、chat-attachment-viewer.mjs、conversation.mjs、app.mjs

```text
14.1　导出 canPreviewMedia
15.1　导出 setupMediaViewer　{read,subscribeVisibility,document:doc=document}
```

## official-library.cjs

`核心/OS/Theme/runtime/official-library.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、theme-image-decoder.cjs

```text
615.17　公共接口 createOfficialLibrary
615.39　公共接口 imageDecoder
615.52　公共接口 backgroundJPEG
615.67　公共接口 describe
615.76　公共接口 bytesOf
615.84　公共接口 preDecodeImageDimensions
```

## overrides.cjs

`核心/OS/Theme/runtime/overrides.cjs`

产品与共享层 · 符号清单 · 直接引用 presets.cjs、settings.cjs

```text
117.17　公共接口 validateProfiles
117.34　公共接口 materialize
117.46　公共接口 selectTheme
117.58　公共接口 editTheme
117.68　公共接口 themeValues
```

## presets.cjs

`核心/OS/Theme/runtime/presets.cjs`

产品与共享层 · 符号清单 · 直接引用 theme-preset-files.cjs、settings.cjs

```text
78.17　公共接口 parsePreset
78.29　公共接口 validatePresets
78.45　公共接口 savePreset
78.56　公共接口 applyPreset
78.68　公共接口 applyAuthorPreset
78.86　公共接口 exportPreset
78.99　公共接口 assertPresetID
78.114　公共接口 MAX
```

## preview.cjs

`核心/OS/Theme/runtime/preview.cjs`

产品与共享层 · 符号清单 · 直接引用 mod-packages.cjs

```text
55.17　公共接口 createThemePreviews
```

## program-toolbar.mjs

`核心/OS/Theme/runtime/program-toolbar.mjs`

产品与共享层 · 符号清单

```text
12.1　导出 mountProgramToolbar　bar, { row = bar, title = ':scope > strong, :scope > h1, :scope > h2', actions = 'button', groups = '', onInset, loadStyles = true, …
```

## projection.cjs

`核心/OS/Theme/runtime/projection.cjs`

产品与共享层 · 符号清单 · 直接引用 extension-settings.cjs、extensions.cjs、eyra-presence.cjs、folded-overlay.cjs、shell-window.cjs 等 8 处

```text
12.17　公共接口 publicAppearance
```

## recovery.cjs

`核心/OS/Theme/runtime/recovery.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
38.17　公共接口 installThemeRecovery
```

## settings.cjs

`核心/OS/Theme/runtime/settings.cjs`

产品与共享层 · 符号清单 · 直接引用 os-appearance.cjs

```text
277.17　公共接口 createAppearanceStore
277.39　公共接口 defaults
277.48　公共接口 merge
277.54　公共接口 fonts
277.60　公共接口 fields
277.67　公共接口 regions
277.75　公共接口 themeCssSafe
```

## sounds.mjs

`核心/OS/Theme/runtime/sounds.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
17.1　导出 createThemeSounds　{createAudio=()=>new Audio(),now=()=>performance.now()}={}
69.1　导出 setupThemeSounds　{document:doc=document,subscribeVisibility}={}
```

## thinking.mjs

`核心/OS/Theme/runtime/thinking.mjs`

产品与共享层 · 符号清单 · 直接引用 thought-view.mjs

```text
22.1　导出 thoughtSections　text
32.1　导出 clean　text
38.1　导出 thoughtFrame　text
50.1　导出 createThoughtView　{doc=document,reduced=()=>false,motion={allowed:()=>false,duration:()=>0}}={}
```

## wallpaper-motion.cjs

`核心/OS/Theme/runtime/wallpaper-motion.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
278.17　公共接口 createWallpaperMotion
278.39　公共接口 selection
278.49　公共接口 validateSet
```
