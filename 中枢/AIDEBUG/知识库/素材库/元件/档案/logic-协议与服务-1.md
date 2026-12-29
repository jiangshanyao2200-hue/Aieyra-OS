# 功能 · 协议与服务

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## impact.mjs

`中枢/impact.mjs`

产品与共享层 · 符号清单

```text
1.1　模块 impact.mjs
```

## builtin.go

`核心/OS/API/adapter/builtin.go`

产品与共享层 · 符号清单

```text
15.1　实现 Features　struct
27.1　实现 Route　struct
32.1　实现 builtinRule　struct
53.1　实现 validateRoutes　(rules []builtinRule) bool
88.1　实现 ResolveRoute　(wire, base, model, kind, path string, external *Selection) Route
140.1　实现 ResolveBuiltins　(wire, base, model, kind, path string, external *Selection) protocol.AdapterStamp
```

## definition.go

`核心/OS/API/adapter/definition.go`

产品与共享层 · 符号清单

```text
29.1　实现 Selection　struct
34.1　实现 Field　struct
39.1　实现 Definition　struct
54.1　实现 Validate　() error
61.1　实现 hasASCIIControl　(s string) bool
70.1　实现 validModelIdentifier　(v string) bool
82.1　实现 rejectDuplicateAdapterKeys　(raw []byte) error
94.1　实现 checkAdapterJSONNoDup　(dec *json.Decoder, depth int) error
153.1　实现 Decode　(raw []byte) (Definition, error)
175.1　实现 validRoute　(value string) bool
194.1　实现 Validate　() error
214.3　协议分支 x-api-key
249.1　实现 Prepare　(base, kind, model string, stream bool, body any) (string, []byte, http.Header, error)
```

## endpoints.go

`核心/OS/API/catalog/endpoints.go`

产品与共享层 · 符号清单

```text
20.1　实现 Provider　(p Profile) string
36.1　实现 GatewayGPTResponses　(base, model string) bool
40.1　实现 hasUnsafeURLChars　(raw string) bool
52.1　实现 VerifiedGateway　(raw string) bool
67.1　实现 VerifiedBailianEndpoint　(raw string) bool
```

## image.go

`核心/OS/API/catalog/image.go`

产品与共享层 · 符号清单

```text
8.1　实现 ImageRoute　struct
14.1　实现 ResolveImageRoute　(base, model, protocolModel string) ImageRoute
32.1　实现 IsCanvasImageName　(name string) bool
42.1　实现 NativeImageOutput　(name string) bool
44.2　协议分支 nano-banana-3
50.1　实现 CanvasNativeSize　(name string) bool
```

## muse.go

`核心/OS/API/catalog/muse.go`

产品与共享层 · 符号清单

```text
15.1　实现 MuseKind　(base, model string) string
20.2　协议分支 muse-spark
22.2　协议分支 muse-image
24.2　协议分支 muse-video
```

## query.go

`核心/OS/API/catalog/query.go`

产品与共享层 · 符号清单

```text
21.1　实现 Entries　(provider, baseURL string) []Entry
43.1　实现 rule　(p Profile) (parameters.Rule, bool)
58.1　实现 ReviewedSpec　(f parameters.Spec) bool
71.1　实现 nativeModel　(id string) (Entry, bool)
95.1　实现 capacity　(p Profile) (Entry, bool)
117.1　实现 lookup　(p Profile) (Entry, bool)
```

## types.go

`核心/OS/API/catalog/types.go`

产品与共享层 · 符号清单

```text
19.1　实现 Entry　struct
44.1　实现 ReasoningOption　struct
51.1　实现 Profile　struct
53.1　实现 Catalog　struct
59.1　实现 Parse　(data []byte) (Catalog, error)
79.1　实现 Count　() int
80.1　实现 rawJSON　(v any) json.RawMessage
84.1　实现 detached　[T any](value T) T
85.1　实现 NativeModel　(id string) (Entry, bool)
89.1　实现 LookupProfile　(p Profile) (Entry, bool)
93.1　实现 Capacity　(p Profile) (Entry, bool)
97.1　实现 Rule　(p Profile) (parameters.Rule, bool)
```

## chat.go

`核心/OS/API/codec/chat.go`

产品与共享层 · 符号清单

```text
26.1　实现 ChatToolDefinition　struct
33.1　实现 InvalidToolResponseError　struct
37.1　实现 Error　() string
41.1　实现 MarshalJSON　() ([]byte, error)
53.1　实现 isNormalChatFinish　(reason string) bool
62.1　实现 ChatIdentity　(m *Message) error
105.3　协议分支 stop
114.1　实现 ReadChatTools　(reader io.Reader, send func(Event) error) error
118.1　实现 readChatTools　(reader io.Reader, send func(Event) error, deepSeek bool) error
550.1　实现 streamProviderError　(code, status, message string) error
579.1　实现 parseNonSSEJSONError　(raw []byte) error
630.1　实现 inspectNonSSEPayload　(raw string) error
650.1　实现 utf8Prefix　(s string, n int) string
```

## chat_text.go

`核心/OS/API/codec/chat_text.go`

产品与共享层 · 符号清单

```text
22.1　实现 ChatChunk　struct
40.1　实现 ReadChat　(input io.Reader, send func(Event) bool) error
```

## deepseek_chat.go

`核心/OS/API/codec/deepseek_chat.go`

产品与共享层 · 符号清单

```text
13.1　实现 ReadDeepSeekChatTools　(reader io.Reader, send func(Event) error) error
20.1　实现 DeepSeekChatIdentity　(m *Message) error
22.2　协议分支 length
26.2　协议分支 aborted
30.2　协议分支 stop
34.2　协议分支 tool_calls
```

## dialect.go

`核心/OS/API/codec/dialect.go`

产品与共享层 · 符号清单

```text
25.1　实现 DialectCompat　struct
36.1　实现 DefaultRelayDialect　() DialectCompat
50.1　实现 ProtocolDialectError　struct
57.1　实现 Error　() string
67.1　实现 Unwrap　() error
```

## native.go

`核心/OS/API/codec/native.go`

产品与共享层 · 符号清单

```text
25.1　实现 unmarshalPreserveNumbers　(data []byte, dst any) error
43.1　实现 compatResponseID　(prefix string) (string, error)
51.1　实现 EmptyGoogleTextPart　(p map[string]any) bool
54.3　协议分支 text
58.3　协议分支 thought
59.3　协议分支 thoughtSignature
70.1　实现 nativeEvents　(parts []map[string]any, google bool, send func(Event) error) error
92.4　协议分支 text
94.4　协议分支 thinking
96.4　协议分支 tool_use
108.1　实现 StringValue　(v any) string
109.1　实现 parseNativeFloat　(v any) (float64, bool)
120.1　实现 nativeIndex　(v any) (int, bool)
129.1　实现 Numeric　(v any) int
142.1　实现 nativeTokenCount　(v any) (int, bool)
158.1　实现 NativeMessage　(id, finish string, parts []map[string]any, google bool) (Message, error)
216.4　协议分支 text
218.4　协议分支 thinking
220.4　协议分支 tool_use
281.1　实现 anthropicAPIError　(raw json.RawMessage) error
307.1　实现 ParseAnthropic　(data []byte, send func(Event) error) (Message, *Usage, error)
330.1　实现 AnthropicUsage　(u map[string]any) *Usage
355.1　实现 ReadSSE　(reader io.Reader, dispatch func([]byte) error) error
415.1　实现 ReadAnthropic　(reader io.Reader, send func(Event) error) (Message, *Usage, error)
474.3　协议分支 message_start
490.3　协议分支 content_block_start
504.3　协议分支 content_block_delta
516.4　协议分支 text_delta
525.4　协议分支 thinking_delta
534.4　协议分支 signature_delta
542.4　协议分支 input_json_delta
558.4　协议分支 citations_delta
564.3　协议分支 content_block_stop
601.3　协议分支 message_delta
634.3　协议分支 message_stop
639.3　协议分支 error
668.1　实现 googleEnvelope　struct
681.1　实现 GoogleUsage　(u map[string]any) *Usage
707.1　实现 googleAPIError　(raw json.RawMessage) error
733.1　实现 isPlainGoogleTextPart　(p map[string]any) (text string, thought bool, ok bool)
751.1　实现 appendGooglePart　(parts []map[string]any, p map[string]any) []map[string]any
768.1　实现 ParseGoogle　(data []byte, send func(Event) error) (Message, *Usage, error)
788.1　实现 ReadGoogle　(reader io.Reader, send func(Event) error) (Message, *Usage, error)
```

## responses.go

`核心/OS/API/codec/responses.go`

产品与共享层 · 符号清单

```text
27.1　实现 NewResponseDecoder　(send func(Event) error) *ResponseDecoder
39.1　实现 responsePart　struct
43.1　实现 responseItem　struct
58.1　实现 UnmarshalJSON　(data []byte) error
59.1　实现 plain　responseItem
70.2　协议分支 function_call
74.2　协议分支 custom_tool_call
78.2　协议分支 tool_search_call
84.1　实现 ResponseFeatures　struct
91.1　实现 ResponseError　struct
97.1　实现 UnmarshalJSON　(data []byte) error
129.1　实现 ResponseEnvelope　struct
152.1　实现 UsageValue　() *Usage
188.1　实现 Message　() (Message, error)
191.1　实现 hasResponseControlByte　(s string) bool
200.1　实现 MessageWithFeatures　(features ResponseFeatures) (Message, error)
243.3　协议分支 message
246.5　协议分支 output_text
250.5　协议分支 reasoning_text
254.5　协议分支 refusal
267.3　协议分支 function_call
292.3　协议分支 tool_search_output
294.3　协议分支 tool_search_call
300.3　协议分支 custom_tool_call
350.1　实现 responseSSE　struct
370.1　实现 ReasoningEvents　() []Event
403.1　实现 responseTextBuffer　struct
414.1　实现 responseSlot　struct
426.1　实现 argsString　() string
427.1　实现 setArgs　(v string)
437.1　实现 ResponseDecoder　struct
452.1　实现 accountTextDelta　(delta int) error
464.1　实现 slot　(index int, id string) (*responseSlot, error)
497.1　实现 drain　() error
574.1　实现 emitText　(p *responseTextBuffer) error
597.1　实现 bodyActivity　(index int, text string) error
606.1　实现 reasoningActivity　(s *responseSlot, index int) error
614.1　实现 textKind　(kind EventKind) error
633.1　实现 decodeJSONPreserveNumbers　(raw string) (any, bool)
647.1　实现 toolArgumentsAgree　(streamed, full string, done bool) bool
664.1　实现 settleText　(p *responseTextBuffer, full string) error
691.1　实现 Item　(index int, raw json.RawMessage, done bool) error
723.1　实现 indexedPart　struct
838.1　实现 Feed　(payload, eventType string) (bool, error)
917.2　协议分支 response.output_item.added
919.2　协议分支 response.output_text.delta
1011.2　协议分支 response.custom_tool_call_input.delta
1035.2　协议分支 response.function_call_arguments.delta
1067.2　协议分支 response.completed
1116.2　协议分支 error
1155.1　实现 readBoundedLine　(r *bufio.Reader, limit int) (line string, tooLong bool, err error)
1163.1　实现 readBoundedLineWithState　(r *bufio.Reader, limit int) (line string, tooLong, endedLine bool, err error)
1184.1　实现 ReadResponseStream　(reader io.Reader, send func(Event) error) error
1187.1　实现 ReadResponseStreamWithFeatures　(reader io.Reader, send func(Event) error, features ResponseFeatures) error
```

## tool_query.go

`核心/OS/API/codec/tool_query.go`

产品与共享层 · 符号清单

```text
12.1　实现 ToolSearchCall　struct
23.1　实现 Valid　() bool
31.1　实现 ReadToolSearchCall　(raw json.RawMessage) (item ToolSearchCall, ok bool)
```

## types.go

`核心/OS/API/codec/types.go`

产品与共享层 · 符号清单

```text
23.1　实现 Message　= protocol.Message
24.1　实现 ToolCall　= protocol.ToolCall
25.1　实现 FunctionCall　= protocol.FunctionCall
26.1　实现 Usage　= protocol.Usage
27.1　实现 ToolDefinition　= protocol.ToolDefinition
28.1　实现 Event　= protocol.Event
29.1　实现 EventKind　= protocol.EventKind
54.1　实现 ReadCompletionBody　(body io.Reader) ([]byte, error)
66.1　实现 inspectRawProviderPayload　(data []byte) error
77.1　实现 DecodeCompletion　(body io.Reader, target any) error
88.1　实现 rawJSON　(v any) json.RawMessage
```

## generator.go

`核心/OS/API/images/generator.go`

产品与共享层 · 符号清单

```text
30.1　实现 Hooks　struct
36.1　实现 Generator　func(context.Context, protocol.ImageRequest, Hooks) ([]byte, error)
52.1　实现 isLoopbackImageHost　(host string) bool
61.1　实现 hasHeaderControlChars　(v string) bool
70.1　实现 NewGenerator　(baseURL, apiKey string, client *http.Client, inspect func([]byte) (string, error)) (Generator, error)
```

## recovery.go

`核心/OS/API/images/recovery.go`

产品与共享层 · 符号清单

```text
31.1　实现 paidResponse　struct
41.1　实现 Recovery　struct
50.1　实现 readPaidResponse　(data []byte) (paidResponse, error)
58.1　实现 receiptUsage　(raw json.RawMessage, baseURL, model, protocolModel string) *protocol.ImageUsage
68.1　实现 ReceiptUsage　(data []byte, baseURL, model string) *protocol.ImageUsage
99.1　实现 isDisallowedImageIP　(ip netip.Addr) bool
115.1　实现 guardedImageRoundTripper　struct
120.1　实现 RoundTrip　(req *http.Request) (*http.Response, error)
131.1　实现 unwrapImageHTTPTransport　(rt http.RoundTripper) (*http.Transport, bool)
146.1　实现 isBlockedImageHost　(linkHost, hostname, allowedHost string) bool
160.1　实现 isExplicitLocalOriginHost　(allowedHost string) bool
178.1　实现 safeImageTransport　(base http.RoundTripper, allowedHost string) http.RoundTripper
248.1　实现 Recover　(ctx context.Context, data []byte, options Recovery) ([]byte, error)
```

## request.go

`核心/OS/API/images/request.go`

产品与共享层 · 符号清单

```text
27.1　实现 sanitizeMultipartToken　(s string) string
42.1　实现 imagePartMeta　(rawPath string, data []byte) (string, string)
47.3　协议分支 image/png
49.3　协议分支 image/jpeg
51.3　协议分支 image/webp
62.3　协议分支 .png
64.3　协议分支 .jpg
66.3　协议分支 .webp
80.1　实现 requestBody　(input protocol.ImageRequest) ([]byte, string, error)
```

## usage.go

`核心/OS/API/images/usage.go`

产品与共享层 · 符号清单

```text
19.1　实现 ParseUsage　(raw json.RawMessage) *protocol.ImageUsage
```

## catalog.go

`核心/OS/API/parameters/catalog.go`

产品与共享层 · 符号清单

```text
12.1　实现 setCatalogPath　(body map[string]any, path []string, value any)
27.1　实现 detachOptionValue　(value any) any
46.1　实现 ApplyCatalog　(s Profile, body map[string]any, stream bool) bool
79.3　协议分支 reasoning_enabled
81.3　协议分支 reasoning_effort
85.3　协议分支 thinking_mode
131.1　实现 slicesHas　(values []string, target string) bool
```

## generic.go

`核心/OS/API/parameters/generic.go`

产品与共享层 · 符号清单

```text
17.1　实现 validReasoningEffort　(value any) (string, bool)
24.2　协议分支 NONE
31.1　实现 validReasoningBudget　(value any) (float64, bool)
49.1　实现 validServiceTier　(value any) (string, bool)
56.2　协议分支 auto
63.1　实现 validReasoningSummary　(value any) (string, bool)
70.2　协议分支 auto
77.1　实现 Sampling　(key string) bool
79.2　协议分支 temperature
86.1　实现 stripSamplingOptions　(body map[string]any)
100.1　实现 ApplyGeneric　(s Profile, body map[string]any, stream bool)
149.4　协议分支 NONE
152.4　协议分支 XHIGH
232.1　实现 upperASCII　(value string) string
```

## learned.go

`核心/OS/API/parameters/learned.go`

产品与共享层 · 符号清单

```text
17.1　实现 validLearnedSpec　(f Spec) bool
29.1　实现 Learned　(s Profile) map[string]any
```

## paths.go

`核心/OS/API/parameters/paths.go`

产品与共享层 · 符号清单

```text
23.1　实现 isReservedWireSegment　(segment string) bool
27.1　实现 safeWirePath　(wirePath []string) bool
47.1　实现 ValidPath　(f Spec) bool
```

## profile.go

`核心/OS/API/parameters/profile.go`

产品与共享层 · 符号清单

```text
16.1　实现 Spec　struct
26.1　实现 Rule　struct
38.1　实现 Profile　struct
```

## values.go

`核心/OS/API/parameters/values.go`

产品与共享层 · 符号清单

```text
20.1　实现 CloneOptions　(o map[string]any) map[string]any
41.1　实现 snapshotValue　(v any, depth int) (any, bool)
88.1　实现 ValidValue　(f Spec, value any) bool
90.2　协议分支 boolean
93.2　协议分支 enum
104.2　协议分支 strings
130.2　协议分支 number
136.1　实现 Number　(value any) (float64, bool)
```

## chat.go

`核心/OS/API/request/chat.go`

产品与共享层 · 符号清单

```text
15.1　实现 Thinking　struct
22.1　实现 ResponseFormat　struct
27.1　实现 StreamOptions　struct
34.1　实现 ChatRequest　struct
75.1　实现 BuildChat　(s Profile, messages []Message, stream bool, resolve ResolveImages) *ChatRequest
161.1　实现 requestUser　() string
168.1　实现 TextOnly　() bool
172.1　实现 UseDeepSeekChat　()
176.1　实现 SetPromptCacheKey　(key string)
188.1　实现 PromptCacheKey　() string
197.1　实现 SetPromptCacheRetention　(retention string)
209.1　实现 PromptCacheRetention　() string
218.1　实现 SetParallelToolCalls　(enabled bool)
232.1　实现 withoutExtraContent　(calls []ToolCall) []ToolCall
249.1　实现 runtimeSystemAsUser　(messages []Message) []Message
276.1　实现 mergeLeadingSystem　(messages []Message) []Message
```

## discovery.go

`核心/OS/API/request/discovery.go`

产品与共享层 · 符号清单

```text
15.1　实现 deferableTools　(tools []ToolDefinition) map[string]bool
22.3　协议分支 glob_files
32.1　实现 EnableDiscovery　()
37.1　实现 Features　() codec.ResponseFeatures
40.1　实现 discoverySchema　() any
50.1　实现 toolQueries　struct
56.1　实现 queries　(deferred map[string]bool) toolQueries
62.1　实现 lookup　(raw json.RawMessage) (codec.ToolSearchCall, string, bool)
79.1　实现 DiscoveryDeclarations　(provider string, generic bool, messages []Message, defs []ToolDefinition) ([]ToolDefinition, bool)
102.1　实现 discoveryInput　() []json.RawMessage
```

## images.go

`核心/OS/API/request/images.go`

产品与共享层 · 符号清单

```text
20.1　实现 Image　struct
25.1　实现 ResolveImages　func(Message) []Image
29.1　实现 chatImages　(messages []Message, resolve ResolveImages, detail bool) []any
69.1　实现 messagesImageBlocks　(m Message, resolve ResolveImages) []any
90.1　实现 googleImageParts　(m Message, resolve ResolveImages) []any
113.1　实现 responseImageContent　(m Message, resolve ResolveImages, detail bool) []any
```

## marshal.go

`核心/OS/API/request/marshal.go`

产品与共享层 · 符号清单

```text
19.1　实现 cloneOptions　(options map[string]any) map[string]any
30.1　实现 cloneValue　(value any) any
63.1　实现 mergeRequestOptions　(base any, extra map[string]any) ([]byte, error)
105.1　实现 MarshalJSON　() ([]byte, error)
127.1　实现 request　ChatRequest
169.1　实现 MarshalJSON　() ([]byte, error)
170.1　实现 request　ResponsesRequest
199.1　实现 MergeParameterMaps　(body, extra map[string]any)
```

## native.go

`核心/OS/API/request/native.go`

产品与共享层 · 符号清单

```text
19.1　实现 BuildNative　(s Profile, messages []Message, stream bool, tools []ToolDefinition) map[string]any
23.1　实现 nativePartsMatchProtocol　(parts []any, google bool) bool
48.1　实现 unmarshalUseNumber　(data []byte, dst any) error
54.1　实现 BuildNativeWithImages　(s Profile, messages []Message, stream bool, tools []ToolDefinition, resolve ResolveImages) map[string]any
229.3　协议分支 text
232.3　协议分支 tool_result
```

## profile.go

`核心/OS/API/request/profile.go`

产品与共享层 · 符号清单

```text
19.1　实现 Message　= protocol.Message
20.1　实现 ToolCall　= protocol.ToolCall
21.1　实现 ToolDefinition　= protocol.ToolDefinition
22.1　实现 ChatToolDefinition　= codec.ChatToolDefinition
37.1　实现 Profile　struct
```

## responses.go

`核心/OS/API/request/responses.go`

产品与共享层 · 符号清单

```text
17.1　实现 ResponseReasoning　struct
23.1　实现 ResponsesRequest　struct
50.1　实现 EnableNativePatch　()
65.1　实现 NativePatch　() bool
67.1　实现 rawJSON　(v any) json.RawMessage
68.1　实现 BuildResponses　(s Profile, messages []Message, stream bool, tools []ToolDefinition, resolveImages ResolveImages) *ResponsesRe
188.1　实现 appendUnsupportedImageText　(content string, s Profile) string
197.1　实现 SetPromptCacheKey　(key string)
209.1　实现 PromptCacheKey　() string
216.1　实现 SetPromptCacheRetention　(retention string)
228.1　实现 PromptCacheRetention　() string
```

## runtime_context.go

`核心/OS/API/request/runtime_context.go`

产品与共享层 · 符号清单

```text
16.1　实现 labelRuntimeObservations　(messages []Message) []Message
```

## sanitizer.go

`核心/OS/API/request/sanitizer.go`

产品与共享层 · 符号清单

```text
26.1　实现 sameOrigin　(msgProvider, targetProvider string, targetGeneric bool) bool
35.1　实现 normalizeToolCallID　(id string, targetProtocol string) string
82.1　实现 sanitizeCrossProtocolToolIDs　(messages []Message, s Profile) []Message
```

## schema.go

`核心/OS/API/request/schema.go`

产品与共享层 · 符号清单

```text
22.1　实现 IsGPTFamilyModel　(model string) bool
42.1　实现 IsGPTReasoningModel　(model string) bool
58.1　实现 IsGeminiFamilyModel　(model string) bool
73.1　实现 decodeSchemaNode　(v any) any
93.1　实现 hasRegexLookaround　(pattern string) bool
102.1　实现 orderedTools　(tools []ToolDefinition) []ToolDefinition
111.1　实现 schemaFormat　uint8
120.1　实现 SanitizeOpenAIToolSchema　(v any) any
121.1　实现 sanitizeGoogleSchema　(v any) any
123.1　实现 root　(v any) map[string]any
135.1　实现 value　(v any) any
155.1　实现 named　(v any) any
167.1　实现 unionType　(v any) (primary string, nullable bool)
190.1　实现 nullRequired　(v any) bool
201.1　实现 object　(node map[string]any) map[string]any
206.3　协议分支 properties
209.3　协议分支 patternProperties
214.3　协议分支 additionalProperties
218.3　协议分支 required
222.3　协议分支 pattern
226.3　协议分支 type
234.3　协议分支 const
243.3　协议分支 examples
261.1　实现 PrepareChatTools　(tools []ToolDefinition) []ChatToolDefinition
```

## deepseek.go

`核心/OS/API/search/deepseek.go`

产品与共享层 · 符号清单

```text
20.1　实现 DeepSeekWeb　(ctx context.Context, op, query string) (WebSearchResult, error)
39.2　协议分支 search
45.2　协议分支 fetch
48.2　协议分支 quick
109.2　协议分支 search
119.2　协议分支 fetch
133.1　实现 deepSeekSource　struct
138.1　实现 sourceHits　(sources []deepSeekSource) []WebSearchHit
162.1　实现 parseDeepSeekWeb　(data []byte, r *WebSearchResult) error
192.3　协议分支 web_search_call
212.3　协议分支 message
```

## search.go

`核心/OS/API/search/search.go`

产品与共享层 · 符号清单

```text
34.1　实现 WebSearchHit　= contract.WebSearchHit
35.1　实现 WebSearchRound　= contract.WebSearchRound
36.1　实现 WebSearchResult　= contract.WebSearchResult
47.1　实现 Config　struct
51.1　实现 Client　struct
58.1　实现 utf8Prefix　(s string, n int) string
60.1　实现 hasControlChar　(s string) bool
71.1　实现 Kind　(s Config) string
100.1　实现 validGeminiSearchModel　(raw string) bool
129.1　实现 New　(s Config) Client
148.2　协议分支 deepseek
150.2　协议分支 openai
152.2　协议分支 anthropic
154.2　协议分支 gemini
158.2　协议分支 qwen
174.1　实现 searchModel　() string
180.1　实现 Search　(ctx context.Context, query string) (WebSearchResult, error)
212.2　协议分支 gemini
214.2　协议分支 openai
269.2　协议分支 openai
271.2　协议分支 gemini
273.2　协议分支 qwen
315.1　实现 Body　(query string) map[string]any
318.2　协议分支 openai
320.2　协议分支 gemini
322.2　协议分支 qwen
348.1　实现 searchErrorCode　string
350.1　实现 UnmarshalJSON　(data []byte) error
375.1　实现 nativeSearchUnsupported　(status int, data []byte) bool
407.1　实现 unsupportedSearchCode　(code string) bool
411.1　实现 SafeURL　(raw string) bool
413.1　实现 addSearchHits　(r *WebSearchResult, hits []WebSearchHit)
417.1　实现 ParseOpenAI　(data []byte, r *WebSearchResult) error
498.1　实现 ParseGemini　(data []byte, r *WebSearchResult) error
581.1　实现 ParseQwen　(data []byte, r *WebSearchResult) error
582.1　实现 info　struct
585.1　实现 choice　struct
660.1　实现 qwenResponsesSearch　(ctx context.Context, query string, r *WebSearchResult) error
695.1　实现 webSearchItem　struct
703.1　实现 searchToolFailure　struct
705.1　实现 Error　() string
710.1　实现 ParseAnthropic　(data []byte, r *WebSearchResult) error
785.3　协议分支 server_tool_use
791.3　协议分支 web_search_tool_result
820.3　协议分支 text
```

## client.go

`核心/OS/API/transport/client.go`

产品与共享层 · 符号清单

```text
32.1　实现 hasControlChar　(s string) bool
41.1　实现 isUnsafeLocalPath　(p string) bool
56.1　实现 NewClient　(timeout time.Duration) *http.Client
80.1　实现 customCATLSConfig　() *tls.Config
120.1　实现 FinishEventStream　(resp *http.Response)
136.1　实现 streamActivityKey　struct
140.1　实现 WithStreamActivity　(ctx context.Context, onRead func()) context.Context
144.1　实现 activityTransport　struct
146.1　实现 Unwrap　() http.RoundTripper
148.1　实现 RoundTrip　(req *http.Request) (*http.Response, error)
156.1　实现 CloseIdleConnections　()
162.1　实现 activityBody　struct
167.1　实现 Read　(p []byte) (int, error)
175.1　实现 sessionKey　struct
178.1　实现 WithSession　(ctx context.Context, id string) context.Context
182.1　实现 SessionID　(ctx context.Context) string
190.1　实现 TurnState　struct
195.1　实现 NewTurnState　(initial string) *TurnState
203.1　实现 Get　() string
212.1　实现 Observe　(v string)
227.1　实现 turnStateKey　struct
229.1　实现 WithTurnState　(ctx context.Context, state *TurnState) context.Context
236.1　实现 TurnStateFromContext　(ctx context.Context) *TurnState
241.1　实现 ProviderHeaders　(req *http.Request, apiKey string)
261.1　实现 PromptCacheKey　(ctx context.Context) string
```

## diagnostic.go

`核心/OS/API/transport/diagnostic.go`

产品与共享层 · 符号清单

```text
22.1　实现 DiagnosticJSON　(ctx context.Context, client *http.Client, connection Connection, body json.RawMessage) (json.RawMessage, erro
```

## errors.go

`核心/OS/API/transport/errors.go`

产品与共享层 · 符号清单

```text
32.1　实现 jsonErrorCode　string
34.1　实现 UnmarshalJSON　(data []byte) error
60.1　实现 APIError　struct
71.1　实现 Error　() string
86.1　实现 Hint　() string
119.1　实现 parseAPIErrorBody　(raw []byte, apiErr *APIError) bool
165.1　实现 ParseAPIError　(resp *http.Response) error
220.1　实现 gatewayStatusText　(statusCode int) string
245.1　实现 summarizeHTMLError　(body, contentType string, statusCode int) (string, bool)
251.1　实现 SummarizeHTMLError　(body, contentType string, statusCode int) (string, bool)
298.1　实现 RetryAfter　(value string, now time.Time) time.Duration
315.1　实现 TransientRequestError　(err error) string
```

## request.go

`核心/OS/API/transport/request.go`

产品与共享层 · 符号清单

```text
31.1　实现 NormalizeBaseURL　(raw string) string
43.1　实现 Connection　struct
52.1　实现 isForbiddenAdapterHeader　(canon string) bool
54.2　协议分支 Host
60.1　实现 Endpoint　(stream bool) (string, error)
120.1　实现 Endpoint　(base, kind, model string, stream bool) string
129.3　协议分支 …
154.1　实现 NewRequest　(ctx context.Context, c Connection, body any, stream bool) (*http.Request, error)
```

## responses_ws.go

`核心/OS/API/transport/responses_ws.go`

产品与共享层 · 符号清单

```text
49.1　实现 ResponsesWSTracker　struct
58.1　实现 NewResponsesWSTracker　() *ResponsesWSTracker
60.1　实现 Disabled　() bool
69.1　实现 Disable　()
82.1　实现 hashWSInputPrefix　(items []json.RawMessage) [32]byte
97.1　实现 Record　(responseID string, inputCount int)
112.1　实现 RecordInput　(responseID string, fullInput []json.RawMessage)
127.1　实现 IncrementalDelta　(fullInput []json.RawMessage) (string, []json.RawMessage)
145.1　实现 ResponsesWSURL　(httpEndpoint string) (string, error)
151.2　协议分支 https
153.2　协议分支 http
155.2　协议分支 ws
163.1　实现 WSConn　struct
171.1　实现 wsDialAddress　(u *url.URL) (string, error)
189.1　实现 DialResponsesWS　(ctx context.Context, httpEndpoint string, headers http.Header) (*WSConn, http.Header, error)
286.3　协议分支 host
348.1　实现 hasWSHeaderValueControlChar　(v string) bool
358.1　实现 validateWSHandshakeRequest　(reqPath, host string, headers http.Header) error
378.1　实现 validWSHeaderName　(k string) bool
391.1　实现 computeWSAccept　(secKey string) string
399.1　实现 WriteText　(payload []byte) error
404.1　实现 WriteTextContext　(ctx context.Context, payload []byte) error
411.1　实现 writeFrame　(opcode byte, payload []byte) error
415.1　实现 writeFrameContext　(ctx context.Context, opcode byte, payload []byte, fallbackTimeout time.Duration) error
492.1　实现 ReadText　() ([]byte, error)
496.1　实现 wrapWSReadErr　(ctx context.Context, err error) error
511.1　实现 ReadTextContext　(ctx context.Context) ([]byte, error)
660.1　实现 Close　() error
671.1　实现 BuildResponsesWSCreateFrame　(reqJSON []byte, prevID string, deltaInput []json.RawMessage) ([]byte, error)
```

## trace.go

`核心/OS/API/transport/trace.go`

产品与共享层 · 符号清单

```text
27.1　实现 Trace　(base http.RoundTripper) http.RoundTripper
35.1　实现 traceTransport　struct
43.1　实现 Unwrap　() http.RoundTripper
47.1　实现 CloseIdleConnections　()
53.1　实现 RoundTrip　(req *http.Request) (*http.Response, error)
74.1　实现 traceBody　struct
82.1　实现 Read　(p []byte) (int, error)
96.1　实现 Close　() error
```

## client.go

`核心/OS/API/videos/client.go`

产品与共享层 · 符号清单

```text
47.1　实现 Hooks　struct
53.1　实现 Client　struct
58.1　实现 hasHeaderControlChars　(v string) bool
67.1　实现 NewClient　(base, key string, client *http.Client) (*Client, error)
96.1　实现 Create　(ctx context.Context, input protocol.VideoRequest, hooks Hooks) (protocol.VideoTask, error)
123.1　实现 Status　(ctx context.Context, id string, preserve func([]byte) error) (protocol.VideoTask, error)
130.1　实现 request　(ctx context.Context, method, endpoint string, body []byte, expected string, hooks Hooks) (protocol.VideoTask,
184.1　实现 DecodeTask　(raw []byte, expected string) (protocol.VideoTask, error)
206.2　协议分支 queued
252.1　实现 isDisallowedMediaIP　(ip netip.Addr) bool
268.1　实现 isBlockedMediaHost　(hostname string) bool
279.1　实现 safeMediaURL　(raw string) bool
287.1　实现 guardedMediaRoundTripper　struct
291.1　实现 RoundTrip　(req *http.Request) (*http.Response, error)
298.1　实现 unwrapHTTPTransport　(rt http.RoundTripper) (*http.Transport, bool)
313.1　实现 safeMediaTransport　(base http.RoundTripper) http.RoundTripper
374.1　实现 Download　(ctx context.Context, task protocol.VideoTask, dst io.Writer) (int64, error)
```

## media.go

`核心/OS/API/videos/media.go`

产品与共享层 · 符号清单

```text
21.1　实现 Media　struct
29.1　实现 isMP4Brand　(brand string) bool
31.2　协议分支 isom
40.1　实现 InspectMP4　(source io.ReaderAt, size int64) (Media, error)
55.1　实现 trackMeta　struct
194.5　协议分支 avc1
```

## provider.go

`核心/OS/Contracts/context/provider.go`

产品与共享层 · 符号清单

```text
23.1　实现 Reference　struct
34.1　实现 Validate　() error
44.1　实现 Namespace　struct
51.1　实现 State　struct
58.1　实现 Validate　() error
73.1　实现 Digest　(value any) string
```

## layout.go

`核心/OS/Contracts/layout.go`

产品与共享层 · 符号清单

```text
49.1　实现 ModuleSource　(name string) bool
64.1　实现 LegacyUpdateFile　(name string) bool
75.1　实现 DevelopmentDocument　(name string) bool
```

## official-services.mjs

`核心/OS/Contracts/official-services.mjs`

产品与共享层 · 符号清单

```text
12.1　导出 default
```

## official_services.go

`核心/OS/Contracts/official_services.go`

产品与共享层 · 符号清单

```text
22.1　实现 OfficialServices　struct
42.1　实现 Official　() OfficialServices
47.1　实现 OfficialGatewayHostPath　() (string, string)
```

## text.go

`核心/OS/Contracts/privacy/text.go`

产品与共享层 · 符号清单

```text
20.1　实现 jsonStringNoEscapeHTML　(s string) string
34.1　实现 isUpperHex　(b byte) bool
35.1　实现 isHex　(b byte) bool
39.1　实现 lowercasePercentEscapes　(s string) string
66.1　实现 SecretVariants　(keys []string) []string
117.1　实现 RedactWithVariants　(text string, variants []string) string
130.1　实现 RedactSecretEncodings　(text string, keys []string) string
```

## program-partners.cjs

`核心/OS/Contracts/program-partners.cjs`

产品与共享层 · 符号清单 · 直接引用 program-agent-overlay.cjs

```text
50.3　公共接口 PARTNER_PAIRS
51.3　公共接口 normalizeProgram
52.3　公共接口 partnerFor
53.3　公共接口 ownedPrograms
54.3　公共接口 isPartnerOwner
```

## accounting.go

`核心/OS/Contracts/protocol/accounting.go`

产品与共享层 · 符号清单

```text
13.1　实现 AdapterStamp　struct
21.1　实现 ServerToolUse　struct
29.1　实现 AgentUsage　struct
61.1　实现 CachePrefixTrace　struct
70.1　实现 AgentRequestTiming　struct
```

## attachment.go

`核心/OS/Contracts/protocol/attachment.go`

产品与共享层 · 符号清单

```text
16.1　实现 ComposerAttachment　struct
```

## image.go

`核心/OS/Contracts/protocol/image.go`

产品与共享层 · 符号清单

```text
20.1　实现 ImageEditInput　struct
31.1　实现 ImageRequest　struct
48.1　实现 ImageProviderError　struct
53.1　实现 Error　() string
55.1　实现 Validate　() error
117.1　实现 ImageUsage　struct
```

## model.go

`核心/OS/Contracts/protocol/model.go`

产品与共享层 · 符号清单

```text
21.1　实现 RetryInfo　struct
32.1　实现 EventKind　int
55.1　实现 Event　struct
```

## schema.go

`核心/OS/Contracts/protocol/schema.go`

产品与共享层 · 符号清单

```text
12.1　实现 SchemaObject　(props map[string]any, required ...string) map[string]any
15.1　实现 SchemaString　() map[string]any
16.1　实现 SchemaStrings　() map[string]any
17.1　实现 SchemaEnum　(values ...string) map[string]any
```

## snapshot.go

`核心/OS/Contracts/protocol/snapshot.go`

产品与共享层 · 符号清单

```text
19.1　实现 CloneMessages　(messages []Message) []Message
38.1　实现 cloneCalls　(calls []ToolCall) []ToolCall
```

## terminal.go

`核心/OS/Contracts/protocol/terminal.go`

产品与共享层 · 符号清单

```text
20.1　实现 TerminalSession　struct
25.1　实现 TerminalOptions　struct
42.1　实现 TerminalSettingsRequest　struct
48.1　实现 TerminalSettingsResponse　struct
54.1　实现 TerminalAPIRequest　struct
59.1　实现 TerminalAPIConnection　struct
63.1　实现 TerminalAPIModel　struct
68.1　实现 TerminalAPIState　struct
78.1　实现 TerminalRunner　func(context.Context, TerminalOptions) (handled bool, err error)
```

## text.go

`核心/OS/Contracts/protocol/text.go`

产品与共享层 · 符号清单

```text
19.1　实现 ValidSingleLineText　(s string, limit int) bool
```

## types.go

`核心/OS/Contracts/protocol/types.go`

产品与共享层 · 符号清单

```text
28.1　实现 Message　struct
59.1　实现 ReasoningPart　struct
68.1　实现 PublicReasoning　() []ReasoningPart
116.1　实现 ToolCall　struct
126.1　实现 FunctionCall　struct
134.1　实现 Usage　struct
153.1　实现 usageWire　struct
169.1　实现 UnmarshalJSON　(data []byte) error
211.1　实现 MarshalJSON　() ([]byte, error)
237.1　实现 CachedTokens　() (int, bool)
246.1　实现 ImageAttachment　struct
260.1　实现 ToolDefinition　struct
269.1　实现 WorkspaceEvent　struct
277.1　实现 WorkspaceCursor　struct
283.1　实现 WorkspaceGreeting　struct
296.1　实现 WorkspaceDocument　struct
314.1　实现 ToolPresentation　struct
320.1　实现 ToolPresentationColumn　struct
325.1　实现 WorkspaceLive　struct
351.1　实现 WorkspaceStreamPart　struct
359.1　实现 WorkspaceReasoning　struct
365.1　实现 String　() string
379.1　实现 RPCRequest　struct
```

## video.go

`核心/OS/Contracts/protocol/video.go`

产品与共享层 · 符号清单

```text
21.1　实现 VideoRequest　struct
28.1　实现 Validate　() error
39.1　实现 VideoTask　struct
47.1　实现 VideoProviderError　struct
52.1　实现 Error　() string
```

## prompts.cjs

`核心/OS/Contracts/resources/prompts.cjs`

产品与共享层 · 符号清单 · 直接引用 managed-update-files.cjs、resources.cjs、check.cjs

```text
44.17　公共接口 relative
44.26　公共接口 logical
44.34　公共接口 agentPrompt
44.46　公共接口 toolManual
44.57　公共接口 toolManualSidecar
44.75　公共接口 parse
```

## prompts.go

`核心/OS/Contracts/resources/prompts.go`

产品与共享层 · 符号清单

```text
22.1　实现 PromptLocation　struct
29.1　实现 PromptIndex　struct
33.1　实现 Relative　(name string) bool
45.1　实现 logical　(name string) (string, error)
53.1　实现 AgentPrompt　(name string) bool
67.1　实现 ToolManual　(name string) bool
69.1　实现 ParsePromptIndex　(data []byte) (*PromptIndex, error)
109.1　实现 Lookup　(name string) (PromptLocation, error)
122.1　实现 Files　() []string
```

## result.go

`核心/OS/Contracts/search/result.go`

产品与共享层 · 符号清单

```text
14.1　实现 WebSearchRequest　struct
20.1　实现 WebSearchHit　struct
27.1　实现 WebSearchRound　struct
35.1　实现 Citation　struct
42.1　实现 WebSearchResult　struct
63.1　实现 Error　struct
```

## text.go

`核心/OS/Contracts/search/text.go`

产品与共享层 · 符号清单

```text
39.1　实现 isNumericOrHexLabel　(label string) bool
59.1　实现 isBlockedSearchHost　(host string) bool
94.1　实现 SafeURL　(raw string) bool
113.1　实现 PrefixBytes　(s string, n int) string
```

## migration.cjs

`核心/OS/Contracts/storage/migration.cjs`

产品与共享层 · 符号清单 · 直接引用 first-run.cjs、profile.cjs

```text
67.17　公共接口 resolve
67.25　公共接口 receivedProfile
```

## migration.go

`核心/OS/Contracts/storage/migration.go`

产品与共享层 · 符号清单

```text
30.1　实现 Migration　struct
41.1　实现 ReadMigration　(root, name string) (*Migration, error)
88.1　实现 ResolveConfig　(config string) (string, error)
```

## origins.cjs

`核心/OS/Contracts/storage/origins.cjs`

产品与共享层 · 符号清单 · 直接引用 migration.cjs、profile.cjs

```text
84.17　公共接口 file
84.22　公共接口 read
84.27　公共接口 relocate
```

## origins.go

`核心/OS/Contracts/storage/origins.go`

产品与共享层 · 符号清单

```text
30.1　实现 Origin　struct
36.1　实现 OriginDocument　struct
42.1　实现 originSet　struct
47.1　实现 cleanOriginPath　(value string, windows, foldCase bool) string
63.1　实现 originKey　(value string, windows bool) string
67.1　实现 hasASCIIControl　(s string) bool
76.1　实现 isNTObjectPrefix　(s string) bool
80.1　实现 ValidateOrigins　(d OriginDocument, id string) error
112.1　实现 readOrigins　(root, id string) (*originSet, error)
163.1　实现 Relocate　(config, value string) string
165.1　实现 Relocate　(value string) string
200.1　实现 Origins　() []Origin
211.1　实现 PreviousPaths　(value string) []string
215.1　实现 previousPaths　(value string, windows bool) []string
258.1　实现 IdentityConfig　() string
```

## ownership.cjs

`核心/OS/Contracts/storage/ownership.cjs`

产品与共享层 · 符号清单 · 直接引用 health-trends.mjs、center-revisions.cjs、first-run.cjs、growth-device.cjs、image-library.cjs 等 24 处

```text
52.17　公共接口 barrier
52.25　公共接口 directory
52.35　公共接口 available
52.45　公共接口 enter
52.51　公共接口 checkPath
```

## ownership.go

`核心/OS/Contracts/storage/ownership.go`

产品与共享层 · 符号清单

```text
27.1　实现 Owner　struct
33.1　实现 ownerLease　struct
44.1　实现 CheckAvailable　(root string) error
62.1　实现 Enter　(config string) (func(), error)
70.1　实现 enterProfile　(p Profile) (func(), error)
140.1　实现 Owners　(root string) ([]Owner, error)
```

## paths.cjs

`核心/OS/Contracts/storage/paths.cjs`

产品与共享层 · 符号清单 · 直接引用 agent-canvas-fixture.mjs、health-trends.mjs、hub.mjs、mod-packages.cjs、registry.cjs 等 10 处

```text
24.17　公共接口 root
24.22　公共接口 describe
```

## paths.go

`核心/OS/Contracts/storage/paths.go`

产品与共享层 · 符号清单

```text
25.1　实现 Area　struct
33.1　实现 Mount　struct
70.1　实现 Root　(data, area string) (string, error)
75.1　实现 RootInLayout　(data, area string, unified bool) (string, error)
86.1　实现 Describe　(data string) []Mount
95.1　实现 Paths　struct
100.1　实现 Resolve　(data string) Paths
```

## process_other.go

`核心/OS/Contracts/storage/process_other.go`

产品与共享层 · 符号清单

```text
19.1　实现 ProcessAbsent　(pid int) bool
```

## process_windows.go

`核心/OS/Contracts/storage/process_windows.go`

产品与共享层 · 符号清单

```text
16.1　实现 ProcessAbsent　(pid int) bool
```

## products.go

`核心/OS/Contracts/storage/products.go`

产品与共享层 · 符号清单

```text
12.1　实现 GeneratedRoot　(config string) (string, error)
```

## profile.cjs

`核心/OS/Contracts/storage/profile.cjs`

产品与共享层 · 符号清单 · 直接引用 cultivation-store.mjs、desktop-status.mjs、foundation.cjs、health-trends.mjs、hub.mjs 等 20 处

```text
64.17　公共接口 marker
64.24　公共接口 schema
64.31　公共接口 bind
64.36　公共接口 previousRoots
64.50　公共接口 identityConfig
64.157　公共接口 resolve
64.227　公共接口 relocate
64.353　公共接口 enter
64.397　公共接口 readMarker
64.408　公共接口 use
64.412　公共接口 active
64.429　公共接口 rootBound
```

## profile.go

`核心/OS/Contracts/storage/profile.go`

产品与共享层 · 符号清单

```text
29.1　实现 Marker　struct
36.1　实现 Profile　struct
52.1　实现 pathKey　(p string) string
61.1　实现 ParseMarker　(data []byte) (Marker, error)
76.1　实现 ReadMarker　(root string) (*Marker, error)
116.1　实现 legacyProfile　(config string) Profile
129.1　实现 Bind　(config string) (Profile, error)
171.1　实现 Inspect　(config string) (Profile, error)
218.1　实现 Bound　(config string) Profile
228.1　实现 profileRootBound　(root string) bool
```

## profile_path.go

`核心/OS/Contracts/storage/profile_path.go`

产品与共享层 · 符号清单

```text
12.1　实现 IsUnsafeLocalPath　(raw string) bool
30.1　实现 isUncOrDevicePath　(raw string) bool
34.1　实现 hasDotDotSegment　(raw string) bool
49.1　实现 CheckProfilePath　(file string) error
103.1　实现 IsRedirectedEntry　(path string, info os.FileInfo) bool
```

## redirect_other.go

`核心/OS/Contracts/storage/redirect_other.go`

产品与共享层 · 符号清单

```text
7.1　实现 redirected　(string, os.FileInfo) bool
```

## redirect_windows.go

`核心/OS/Contracts/storage/redirect_windows.go`

产品与共享层 · 符号清单

```text
14.1　实现 redirectTag　(tag uint32) bool
19.1　实现 windowsLookupPath　(target string) string
39.1　实现 redirected　(path string, info os.FileInfo) bool
```

## scope.go

`核心/OS/Contracts/storage/scope.go`

产品与共享层 · 符号清单

```text
25.1　实现 Use　(config string) (func(), error)
55.1　实现 Active　() (Profile, bool)
```

## link.go

`核心/OS/InternalLink/link.go`

产品与共享层 · 符号清单

```text
20.1　实现 Binding　struct
25.1　实现 Origin　struct
35.1　实现 Mailbox　struct
46.1　实现 Call　struct
54.1　实现 LogID　(scope string) string
59.1　实现 MessageRequest　(sender, request string) string
66.1　实现 hasControlChars　(s string) bool
75.1　实现 ValidateMessage　(request, text string, hops, textLimit int) error
88.1　实现 Valid　(validID func(string) bool, generation int) bool
95.1　实现 Stopped　(o Origin) bool
```

## 维护索引.mjs

`核心/OS/docs/维护索引.mjs`

产品与共享层 · 符号清单

```text
1.1　模块 维护索引.mjs
```
