# 功能 · 角色与协作

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## brain-gateway.mjs

`中枢/Agent/brain-gateway.mjs`

产品与共享层 · 符号清单 · 直接引用 coding-session.mjs、foundation.cjs、cli.mjs、ecosystem.mjs、program-driver.mjs 等 6 处

```text
23.1　导出 ADVERTISED_MODELS
42.1　导出 validateUpstreamUrl　raw, { origin = null, port = null } = {}
159.1　导出 defaultGatewayStateFile
249.1　导出 BrainGateway
960.1　导出 BrainGatewayClient
```

## cli.mjs

`中枢/Agent/cli.mjs`

产品与共享层 · 符号清单

```text
35.1　导出 BOOLEAN_FLAGS
40.1　导出 parseFlags　argv
```

## config-sanitizer.mjs

`中枢/Agent/config-sanitizer.mjs`

产品与共享层 · 符号清单 · 直接引用 sandbox-runner.mjs

```text
303.1　导出 sanitizeConfigObject　rawConfig, {gatewayOrigin='…'}={}
415.1　导出 assertNoSecretLeaks　serializedOrObj, needles=[], {caseInsensitiveNeedles=null,obj=null}={}
495.1　导出 cloneSanitizedConfig　liveConfigPath, {gatewayOrigin='…',outPath=null}={}
```

## ecosystem.mjs

`中枢/Agent/ecosystem.mjs`

产品与共享层 · 符号清单 · 直接引用 cli.mjs、mcp-server.mjs

```text
35.1　导出 DEFAULT_GATEWAY_STATE
39.1　导出 ecosystemManifest
127.1　导出 projectTurnUsageSummary　bill
228.1　导出 ecosystemDoctor　{ profileDir=resolveResearchProfileDir(), gatewayStateFile=DEFAULT_GATEWAY_STATE, graph, recentDays, now, }={}
239.1　导出 ecosystemStatus　{ profileDir=resolveResearchProfileDir(), gatewayStateFile=DEFAULT_GATEWAY_STATE, now, }={}
435.1　导出 ecosystemVerify　targets=[], {run=false,stage='unit',exe=path.join(REPO_ROOT,'Aieyra OS.exe'),timeoutMs=120000}={}
476.1　导出 ecosystemVerifyAsync　targets=[], {run=false,stage='unit',exe=path.join(REPO_ROOT,'Aieyra OS.exe'),timeoutMs=120000}={}
520.1　导出 ecosystemPulse　{ profileDir=resolveResearchProfileDir(), gatewayStateFile=DEFAULT_GATEWAY_STATE, now, }={}
587.1　导出 ecosystemEvidencePlan　{ profileDir=resolveResearchProfileDir(), exe=path.join(REPO_ROOT,'Aieyra OS.exe'), limit=12, withRisk=true, now, }={}
605.1　导出 ecosystemReviewDigest　{ profileDir=resolveResearchProfileDir(), exe=path.join(REPO_ROOT,'Aieyra OS.exe'), now, }={}
617.1　导出 ecosystemHealPlan　{ profileDir=resolveResearchProfileDir(), gatewayStateFile=DEFAULT_GATEWAY_STATE, exe=path.join(REPO_ROOT,'Aieyra OS.exe'), lim…
660.1　导出 ecosystemGrowthStatus　{ profileDir=resolveResearchProfileDir(), exe=path.join(REPO_ROOT,'Aieyra OS.exe'), withLocal=true, now, }={}
```

## eyra-live.mjs

`中枢/Agent/eyra-live.mjs`

产品与共享层 · 符号清单

```text
21.1　导出 observeDailyChain
35.1　导出 verifyOrigin　c, d, descriptor, identity, snap
47.1　导出 inspectVersion　identity, disk, resourceDigest
57.1　导出 inspectWindow　dom, surfaces
69.1　导出 newRequest　previous, rows
78.1　导出 observedUsage　start, end
98.1　导出 readyToSend　version, window, state
104.1　导出 verifyReply　row, expected
191.1　导出 daily　mode='inspect', message='', log=emit
```

## eyra-observer.mjs

`中枢/Agent/eyra-observer.mjs`

产品与共享层 · 符号清单

```text
16.1　导出 verifyObservedFrames　dir, observation, binary, assets
47.1　导出 checkAction　tool, offered, filename
61.1　导出 measure　turn
75.1　导出 stepPacket　previous, current
91.1　导出 awaitDecision　dir, turn, readyAt, signal, {limit=120000,poll=65}={}
121.1　导出 summarize　{events,requests,frames}
```

## mcp-server.mjs

`中枢/Agent/mcp-server.mjs`

产品与共享层 · 符号清单 · 直接引用 cli.mjs

```text
25.1　导出 MCP_PROTOCOL_VERSION
26.1　导出 MCP_SERVER_INFO
368.1　导出 createCenterMcpServer　{ enableSandbox = false, allowLinkRelay = false, profileDir = resolveResearchProfileDir(), repoRoot = REPO_ROOT, onNotification…
752.1　导出 runStdioMcpServer　{ enableSandbox = false, allowLinkRelay = false, profileDir = resolveResearchProfileDir(), input = process.stdin, output = proc…
```

## private-desktop.py

`中枢/Agent/private-desktop.py`

产品与共享层 · 符号清单

```text
25.1　实现 main　():
72.1　实现 watch_stdin　():
```

## program-driver.mjs

`中枢/Agent/program-driver.mjs`

产品与共享层 · 符号清单 · 直接引用 agent-office.mjs、code-map-driver.mjs、code-proposal-driver.mjs、coding-session.mjs、eyra-observer.mjs

```text
12.1　导出 until　get, label, ms=25000
23.1　导出 verifyReceipt　turn, callId
33.1　导出 matchesReply　s, id, generation, marker, reply, requestId, origin='user'
50.1　导出 assignmentInput　text, role, message
74.1　导出 turnOwnsMarker　turn, marker, program, assigned
97.1　导出 matchesHomeInput　turn, text
101.1　导出 openProgramDriver　{exe,timeoutSeconds=900,visible=false,homeOnly=false}={}
```

## protocol-codec.mjs

`中枢/Agent/protocol-codec.mjs`

产品与共享层 · 符号清单 · 直接引用 brain-gateway.mjs

```text
7.1　导出 PROTOCOLS
45.1　导出 sha256　value
54.1　导出 sanitizeUrl　rawUrl
73.1　导出 sanitizeHeaders　headers = {}
87.1　导出 detectRoute　method, rawUrl
187.1　导出 parseWireRequest　{ method, url, headers = {}, body: rawBody = {} } = {}
517.1　导出 announcedCallDigest　text, call
538.1　导出 auditWireRequest　parsed, rawBody, previousTurn = null
818.1　导出 writeWireResponse　res, parsed, audit, replySpec = {}
```

## sandbox-runner.mjs

`中枢/Agent/sandbox-runner.mjs`

产品与共享层 · 符号清单 · 直接引用 coding-session.mjs、cli.mjs、program-driver.mjs

```text
39.1　导出 launchIsolatedShell　{ exe = DEFAULT_EXE, gateway = null, gatewayOptions = {}, protocols = ['responses', 'google_generate', 'chat_completions', 'ant…
```

## shell-client.mjs

`中枢/Agent/shell-client.mjs`

产品与共享层 · 符号清单 · 直接引用 hub.mjs、cli.mjs、config-sanitizer.mjs、ecosystem.mjs、eyra-live.mjs 等 7 处

```text
13.1　导出 REPO_ROOT
14.1　导出 OS_ROOT
23.1　导出 EXTERNAL_BRAIN_CONNECTION_ID
24.1　导出 EXTERNAL_BRAIN_SPECS
107.1　导出 isReadOnlyRpc　action, args = {}
139.1　导出 resolveResearchProfileDir
246.1　导出 isLiveResearchProfile　targetPath
288.1　导出 CoreClient
392.1　导出 discoverCore　profileDir = resolveResearchProfileDir(), { allowLiveWrite = false } = {}
493.1　导出 connectDesktop　profileDir = resolveResearchProfileDir(), { allowCapture = false } = {}
527.1　导出 inspectShell　profileDir = resolveResearchProfileDir()
634.1　导出 resolveConfigPath　profileDir
646.1　导出 bindExternalBrain　{ configPath, gatewayOrigin, protocols = ['responses', 'google_generate', 'chat_completions', 'anthropic_messages'], activatePr…
756.1　导出 unbindExternalBrain　{ configPath, allowLiveWrite = false }
```

## explore.go

`核心/OS/Agent/coding/explore.go`

产品与共享层 · 符号清单

```text
18.1　实现 ExploreRequest　struct
26.1　实现 ExploreResult　struct
36.1　实现 ExploreCompleteFunc　func(ctx context.Context, messages []protocol.Message, tools []protocol.ToolDefinition) (protocol.Message, er
39.1　实现 ExploreToolDefinitions　() []protocol.ToolDefinition
57.1　实现 RunExplore　(ctx context.Context, req ExploreRequest, complete ExploreCompleteFunc) ExploreResult
```

## guard_hooks.go

`核心/OS/Agent/coding/guard_hooks.go`

产品与共享层 · 符号清单

```text
16.1　实现 PermissionMode　string
24.1　实现 RiskLevel　string
32.1　实现 GuardDecision　struct
42.1　实现 PrefixRuleStore　struct
47.1　实现 NewPrefixRuleStore　() *PrefixRuleStore
51.1　实现 isDisallowedPrefixRule　(norm string) bool
58.2　协议分支 sh
67.1　实现 Allow　(prefix string)
80.1　实现 Matches　(cmd string) bool
98.1　实现 normalizePrefix　(cmd string) string
107.1　实现 isShellGroupBoundary　(b byte) bool
111.1　实现 unescapeBacktickInner　(s string) string
135.1　实现 SplitShellChain　(cmd string) []string
141.1　实现 splitShellChainBounded　(cmd string, depth int, budget *int) ([]string, bool)
290.1　实现 isSubstWordDelim　(c byte) bool
294.1　实现 findMatchingSubstParen　(s string, start int) int
297.1　实现 caseFrame　struct
391.1　实现 findMatchingBacktick　(s string, start int) int
413.1　实现 EvaluateCommand　(cmd string, mode PermissionMode, protectedPaths []string, rules *PrefixRuleStore) GuardDecision
473.1　实现 normalizeProtectedPath　(p string) string
482.1　实现 isLeadingPathBoundary　(b byte) bool
490.1　实现 isTrailingPathBoundary　(b byte) bool
492.2　协议分支 /
498.1　实现 shellNormalizedTokens　(cmd string) []string
545.1　实现 unescapePosixBackslash　(s string) string
557.1　实现 containsProtectedTarget　(lowCmd, lowProtected string) bool
617.1　实现 unwrapCommandFields　(fields []string) []string
775.1　实现 gitSubcommandAndArgs　(fields []string) (string, []string)
783.3　协议分支 -c
792.1　实现 splitShellWords　(cmd string) ([]string, bool)
872.1　实现 commandBaseName　(word string) string
886.1　实现 isPosixShellShortCmdFlag　(tok string) bool
902.1　实现 joinQuotedWords　(words []string) string
929.1　实现 extractPowerShellEncodedScript　(raw string) string
953.1　实现 isRiskySubcommand　(raw string) bool
957.1　实现 isRiskySubcommandDepth　(raw string, depth int) bool
1006.2　协议分支 sh
1038.2　协议分支 pwsh
1059.2　协议分支 wsl
1066.2　协议分支 rm
1086.2　协议分支 remove-item
1092.2　协议分支 rd
1098.2　协议分支 del
1108.2　协议分支 git
1111.3　协议分支 push
1120.3　协议分支 clean
1135.3　协议分支 reset
1141.3　协议分支 checkout
1152.1　实现 isShellSepAfterFD　(b byte) bool
1160.1　实现 hasFileRedirectionOrSubst　(cmd string) bool
1198.1　实现 isReadOnlyGitBranch　(args []string) bool
1209.3　协议分支 -a
1213.3　协议分支 --points-at
1231.1　实现 isReadOnlySubcommand　(low string) bool
1243.2　协议分支 rg
1253.2　协议分支 ls
1255.2　协议分支 git
1258.4　协议分支 status
1260.4　协议分支 diff
1267.4　协议分支 branch
1275.1　实现 isCodingPowerShellCommandFlag　(tok string) bool
1283.1　实现 isCodingPowerShellEncodedFlag　(tok string) bool
1291.1　实现 decodeCodingPowerShellEncoded　(raw string) (string, bool)
1316.1　实现 suggestedPrefix　(sub string) string
1334.1　实现 HookEvent　string
1342.1　实现 HookContext　struct
1351.1　实现 HookResult　struct
1357.1　实现 HookFunc　func(HookContext) HookResult
1359.1　实现 HookPipeline　struct
1363.1　实现 NewHookPipeline　() *HookPipeline
1367.1　实现 Register　(ev HookEvent, fn HookFunc)
1374.1　实现 Run　(hc HookContext) HookResult
1393.1　实现 VerificationReminderHook　(hc HookContext) HookResult
```

## helpers.go

`核心/OS/Agent/coding/helpers.go`

产品与共享层 · 符号清单

```text
8.1　实现 marshalCompactJSON　(v any) string
16.1　实现 sanitizeUntrustedSource　(source string) string
35.1　实现 asciiHasPrefixFold　(s, lowerPrefix string) bool
51.1　实现 neutralizeUntrustedTags　(text string) string
98.1　实现 WrapExternalContext　(source, text string) string
```

## micro_compact.go

`核心/OS/Agent/coding/micro_compact.go`

产品与共享层 · 符号清单

```text
20.1　实现 MicroCompactOptions　struct
26.1　实现 MicroCompactStats　struct
44.1　实现 NextMicroCompactCutoff　(prevCutoff, msgCount, keepRecent, step int) int
67.1　实现 isToolErrorReceipt　(content string) bool
124.1　实现 findJSONKeyColon　(s, quotedKey string) int
143.1　实现 stripUnquotedJSONWhitespace　(s string) string
179.1　实现 MicroCompact　(messages []protocol.Message, opts MicroCompactOptions) ([]protocol.Message, MicroCompactStats)
```

## prompt.go

`核心/OS/Agent/coding/prompt.go`

产品与共享层 · 符号清单

```text
20.1　实现 ModelFamily　string
29.1　实现 DetectFamily　(model string) ModelFamily
44.1　实现 familyTuning　(family ModelFamily) string
67.1　实现 PromptOptions　struct
77.1　实现 BuildSystemPrompt　(model, workdir string) string
81.1　实现 BuildSystemPromptWithOptions　(opts PromptOptions) string
101.1　实现 isUnsafeWorkspacePath　(p string) bool
123.1　实现 LoadWorkspaceAgentsMD　(workdir string, maxBytes int) string
168.1　实现 truncateUTF8Bytes　(s string, maxBytes int) string
184.1　实现 WrapUntrusted　(source, content string) string
```

## budget.go

`核心/OS/Agent/context/budget.go`

产品与共享层 · 符号清单

```text
21.1　实现 rawJSON　(v any) json.RawMessage
23.1　实现 Budget　struct
29.1　实现 InputLimit　() int
36.1　实现 WorkingLimit　() int
42.1　实现 Threshold　() int
54.1　实现 CompactionReady　(source, required, retryAfter, estimate int) bool
58.1　实现 CompactionRetryAfter　(source int) int
64.1　实现 AccommodateRequiredInput　(required int) Budget
79.1　实现 scrubOpaqueWireValue　(v any) any
87.4　协议分支 encrypted_content
89.4　协议分支 data
108.1　实现 scrubOpaqueWireJSON　(raw json.RawMessage) json.RawMessage
120.1　实现 EstimateMessages　(messages []protocol.Message) int
171.1　实现 TokenMeter　struct
178.1　实现 Estimate　(messages []protocol.Message) int
195.1　实现 ObserveRequest　(messages []protocol.Message, actual int)
203.1　实现 Observe　(estimated, actual int)
```

## provider.go

`核心/OS/Agent/context/contract/provider.go`

产品与共享层 · 符号清单

```text
27.1　实现 Description　struct
35.1　实现 Input　struct
44.1　实现 Candidate　struct
49.1　实现 Assessment　struct
56.1　实现 Provider　interface
70.1　实现 Common　struct
72.1　实现 Describe　() Description
73.1　实现 Assemble　(prefix, messages []protocol.Message) []protocol.Message
77.1　实现 Evaluate　(b budget.Budget, messages []protocol.Message, meter *budget.TokenMeter) Assessment
86.1　实现 Cut　(m []protocol.Message, keep int, emergency bool, recall string) int
89.1　实现 Recall　(m []protocol.Message, covered int, query string, tokens int, recall string) string
92.1　实现 Export　(state port.State) ([]byte, error)
102.1　实现 Import　(data []byte, session string) (port.State, error)
123.1　实现 Migrate　(state port.State, session string) (port.State, error)
```

## policy.go

`核心/OS/Agent/context/history/policy.go`

产品与共享层 · 符号清单

```text
26.1　实现 Originals　struct
32.1　实现 isRecall　(text, prefix string) bool
34.1　实现 IsUserOriginal　(m protocol.Message, supplementPrefix string) bool
40.1　实现 CompactCut　(messages []protocol.Message, keepTurns int, recallPrefix string) int
68.1　实现 CompactWorkCut　(messages []protocol.Message, keepTurns int, emergency bool, recallPrefix string) int
96.1　实现 KeepUserOriginals　(previous *Originals, messages []protocol.Message, recallPrefix, supplementPrefix string) Originals
134.1　实现 Recall　(original []protocol.Message, covered int, query string, tokenBudget int, recallPrefix string) string
183.1　实现 candidate　struct
```

## provider.go

`核心/OS/Agent/context/packaged/provider.go`

产品与共享层 · 符号清单

```text
31.1　实现 Definition　struct
53.1　实现 validateStrictDefinitionJSON　(data []byte) error
85.1　实现 Decode　(data []byte) (Definition, error)
111.1　实现 Provider　struct
116.1　实现 New　(d Definition, digest string) (Provider, error)
132.1　实现 Cut　(messages []protocol.Message, keep int, emergency bool, recall string) int
149.1　实现 Compact　(ctx context.Context, in contract.Input, complete summary.CompletionFunc) (contract.Candidate, error)
```

## provider.go

`核心/OS/Agent/context/structured/provider.go`

产品与共享层 · 符号清单

```text
22.1　实现 Provider　struct
24.1　实现 New　() Provider
27.1　实现 Compact　(ctx context.Context, in contract.Input, complete summary.CompletionFunc) (contract.Candidate, error)
```

## summary.go

`核心/OS/Agent/context/summary/summary.go`

产品与共享层 · 符号清单

```text
25.1　实现 CompletionFunc　func(context.Context, []protocol.Message) (protocol.Message, string, error)
28.1　实现 Summary　struct
40.1　实现 Compact　(ctx context.Context, previous json.RawMessage, messages []protocol.Message, instruction string, complete Comp
```

## definition.go

`核心/OS/Agent/contract/definition.go`

产品与共享层 · 符号清单

```text
29.1　实现 Definition　struct
41.1　实现 TeamMember　struct
47.1　实现 Team　struct
60.1　实现 structJSONFields　(t reflect.Type) map[string]reflect.Type
94.1　实现 validateStrictJSONObject　(raw []byte, out any) error
112.1　实现 validateStrictJSONObjectBody　(dec *json.Decoder, target reflect.Type, depth int) error
167.1　实现 validateStrictJSONValue　(dec *json.Decoder, target reflect.Type, depth int) error
208.1　实现 decode　(data []byte, out any) error
226.1　实现 validNames　(names []string) bool
239.1　实现 validPrompt　(ref string) bool
260.1　实现 hasAgentControlChar　(s string) bool
269.1　实现 ParseDefinition　(data []byte) (Definition, error)
308.1　实现 ParseTeam　(data []byte, definitions map[string]Definition) (Team, error)
327.1　实现 Clone　() Definition
344.1　实现 Clone　() Team
```

## delivery.go

`核心/OS/Agent/contract/delivery.go`

产品与共享层 · 符号清单

```text
21.1　实现 AgentContract　struct
26.1　实现 AgentArtifact　struct
32.1　实现 AgentDelivery　struct
37.1　实现 AgentReceiptRef　struct
42.1　实现 AgentCriterionCheck　struct
48.1　实现 AgentReview　struct
56.1　实现 AgentOutcome　struct
70.1　实现 CloneContract　(contract *AgentContract) (*AgentContract, error)
133.1　实现 hasDeliverableControlChar　(s string) bool
142.1　实现 hasMultilineContractControlChar　(s string) bool
151.1　实现 isReservedDeliverableSegment　(seg string) bool
158.2　协议分支 CON
```

## instance.go

`核心/OS/Agent/contract/instance.go`

产品与共享层 · 符号清单

```text
14.1　实现 InstanceDefinition　struct
24.1　实现 Instance　struct
41.1　实现 WorkflowBinding　struct
```

## package.go

`核心/OS/Agent/contract/package.go`

产品与共享层 · 符号清单

```text
21.1　实现 PackageRuntime　struct
34.1　实现 ModelRequirements　struct
40.1　实现 AgentBudget　struct
45.1　实现 AgentPolicy　struct
50.1　实现 AgentView　struct
56.1　实现 Package　struct
65.1　实现 Validate　(d Definition) error
102.1　实现 validPackageFile　(name, suffix string) bool
108.1　实现 packagePrompt　(files map[string][]byte, ref string) (string, error)
138.1　实现 DecodePackage　(files map[string][]byte, definition, manual, desktop, cli string) (Package, error)
```

## task.go

`核心/OS/Agent/contract/task.go`

产品与共享层 · 符号清单

```text
18.1　实现 AgentSpec　struct
```

## time.go

`核心/OS/Agent/contract/time.go`

产品与共享层 · 符号清单

```text
14.1　实现 AgentRunInterval　struct
19.1　实现 AgentRunTime　struct
```

## manifest.json

`核心/OS/Agent/official/Cota/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## compaction.go

`核心/OS/Agent/official/Eyra/context/compaction.go`

产品与共享层 · 符号清单

```text
10.1　实现 SegmentText　(answer protocol.Message) (string, error)
25.1　实现 CompactRequest　(prefix []protocol.Message, instruction string) []protocol.Message
```

## memory.go

`核心/OS/Agent/official/Eyra/context/memory.go`

产品与共享层 · 符号清单

```text
12.1　实现 rawJSON　(v any) json.RawMessage
13.1　实现 utf8Prefix　(s string, n int) string
23.1　实现 Packet　struct
34.1　实现 RenderPackets　(packets []Packet, hasMore bool, budget int, header string) string
69.1　实现 RenderProfile　(profile []json.RawMessage, hasMore bool, prefix string, limits ...int) string
94.1　实现 CompleteRange　(messages []protocol.Message) bool
```

## policy.go

`核心/OS/Agent/official/Eyra/context/policy.go`

产品与共享层 · 符号清单

```text
11.1　实现 Originals　= history.Originals
13.1　实现 IsUserOriginal　(m protocol.Message, prefix string) bool
14.1　实现 CompactCut　(m []protocol.Message, n int, prefix string) int
17.1　实现 CompactWorkCut　(m []protocol.Message, n int, emergency bool, prefix string) int
20.1　实现 KeepUserOriginals　(p *Originals, m []protocol.Message, r, s string) Originals
23.1　实现 Recall　(m []protocol.Message, n int, q string, b int, p string) string
```

## provider.go

`核心/OS/Agent/official/Eyra/context/provider.go`

产品与共享层 · 符号清单

```text
12.1　实现 Provider　struct
14.1　实现 New　() Provider
17.1　实现 Compact　(ctx context.Context, in contract.Input, complete summary.CompletionFunc) (contract.Candidate, error)
```

## manifest.json

`核心/OS/Agent/official/Eyra/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## manifest.json

`核心/OS/Agent/official/Vaya/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## definitions.cjs

`核心/OS/Agent/official/definitions.cjs`

产品与共享层 · 符号清单 · 直接引用 model-setup.cjs

```text
25.17　公共接口 toolChoices
25.29　公共接口 promptReferences
```

## definitions.go

`核心/OS/Agent/official/definitions.go`

产品与共享层 · 符号清单

```text
29.1　实现 load　() (map[string]contract.Definition, contract.Team)
70.1　实现 PackageFiles　(id string) (map[string][]byte, error)
89.1　实现 PackageIDs　() []string
91.1　实现 Team　() contract.Team
93.1　实现 Role　(role string) (contract.Definition, bool)
105.1　实现 Name　(role string) string
110.1　实现 Names　() map[string]string
118.1　实现 Prompt　(role, key string) string
```

## catalog.go

`核心/OS/Agent/program/catalog.go`

产品与共享层 · 符号清单

```text
22.1　实现 Definition　struct
48.1　实现 Catalog　() []Definition
61.1　实现 Find　(id string) (Definition, bool)
75.1　实现 Owner　(page string) string
90.1　实现 envFields　(key string) []string
100.1　实现 activeEditionEnv　() ([]string, []string, string)
104.1　实现 supportsModule　(module, rowEdition string, modules []string, edition string) bool
111.1　实现 moduleForProgram　(program string) (string, bool)
123.1　实现 AllowsProgram　(program string) bool
140.1　实现 supportsActiveEdition　(modules, caps []string, edition string) bool
```

## catalog.json

`核心/OS/Agent/program/catalog.json`

产品与共享层 · 符号清单

```text
1.1　模块 catalog.json
```
