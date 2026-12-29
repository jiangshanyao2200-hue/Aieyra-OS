# 功能 · 程序框架

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## definition.go

`核心/OS/Program/contract/definition.go`

产品与共享层 · 符号清单

```text
24.1　实现 Operation　struct
28.1　实现 Desktop　struct
33.1　实现 Navigation　struct
39.1　实现 Definition　struct
46.1　实现 Decode　(raw []byte, files map[string]bool) (Definition, error)
101.1　实现 hasDisallowedControl　(s string) bool
110.1　实现 validProgramEntry　(entry, suffix string) bool
130.1　实现 rejectDuplicateJSONKeys　(raw []byte) error
142.1　实现 checkJSONValueNoDup　(dec *json.Decoder, depth int) error
```

## legacy.go

`核心/OS/Program/contract/legacy.go`

产品与共享层 · 符号清单

```text
43.1　实现 isPublicLegacyAddr　(addr netip.Addr) bool
62.1　实现 validLegacyHTTPSOrigin　(origin string) bool
97.1　实现 ConvertLegacy　(metadata, archive []byte) (map[string][]byte, error)
```

## reference-context.cjs

`核心/OS/Program/contract/reference-context.cjs`

产品与共享层 · 符号清单 · 直接引用 composer-draft.cjs、project-references.cjs

```text
25.17　公共接口 validateProgramContext
```

## advisory.go

`核心/OS/Program/development/center/situation/advisory.go`

产品与共享层 · 符号清单

```text
12.1　实现 ReadStatus　uint8
23.1　实现 Sample　struct
28.1　实现 advisory　(now time.Time) map[string]any
103.1　实现 centerBody　(raw json.RawMessage, observedAt float64) map[string]any
```

## situation.go

`核心/OS/Program/development/center/situation/situation.go`

产品与共享层 · 符号清单

```text
17.1　实现 ShellModule　struct
26.1　实现 Shell　struct
34.1　实现 Sources　struct
41.1　实现 CodingProject　struct
47.1　实现 Observations　struct
60.1　实现 SystemErrors　struct
66.1　实现 needsAttention　(row map[string]any) bool
68.2　协议分支 queued
78.1　实现 Assemble　(o Observations, now time.Time) string
```

## catalog.cjs

`核心/OS/Program/official/catalog.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、module-catalog.cjs、native-program-verification.cjs、plugins.cjs、style-reload.cjs 等 6 处

```text
80.17　公共接口 programs
80.26　公共接口 find
80.31　公共接口 verify
80.38　公共接口 navigationSource
```

## catalog.json

`核心/OS/Program/official/catalog.json`

产品与共享层 · 符号清单 · 直接引用 catalog.cjs

```text
1.1　模块 catalog.json
```

## navigation.mjs

`核心/OS/Program/official/navigation.mjs`

产品与共享层 · 符号清单 · 直接引用 app-pages.mjs

```text
2.1　导出 programPages
```

## packages.go

`核心/OS/Program/official/packages.go`

产品与共享层 · 符号清单

```text
19.1　实现 Folders　() []string
27.1　实现 PackageFiles　(folder string) (map[string][]byte, error)
51.1　实现 CompatibleDigests　() map[string][]string
```

## payload.go

`核心/OS/Program/official/payload.go`

产品与共享层 · 符号清单

```text
1.1　模块 payload.go
```

## payload_disabled.go

`核心/OS/Program/official/payload_disabled.go`

产品与共享层 · 符号清单

```text
1.1　模块 payload_disabled.go
```

## desktop.cjs

`核心/OS/Program/runtime/desktop.cjs`

产品与共享层 · 符号清单 · 直接引用 mod-packages.cjs

```text
144.4　消息链路 protocol.handle　'aieyra-resource'
207.17　公共接口 createProgramRuntime
207.38　公共接口 descriptor
207.49　公共接口 filename
```

## native.cjs

`核心/OS/Program/runtime/native.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
123.22　消息链路 adapter.invoke　p.operation
148.17　公共接口 createNativePrograms
```
