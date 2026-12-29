# 功能 · 核心与启动 · 1

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## main.go

`中枢/Core/cmd/aidebug-home/main.go`

产品与共享层 · 符号清单

```text
17.1　实现 parseDismissIDs　(raw string) []string
33.1　实现 homeInstallation　(cwd string) string
45.1　实现 locateHome　(layout editions.ProfileLayout, cwd, local string) (string, string, error)
63.1　实现 inspect　(id string, apply bool, dismiss string) (core.HomeTestStatus, error)
98.1　实现 main　()
```

## entry_windows.go

`中枢/Core/cmd/aieyra-link/entry_windows.go`

产品与共享层 · 符号清单

```text
10.1　实现 main　()
```

## main.go

`中枢/Core/cmd/aieyra-link/main.go`

产品与共享层 · 符号清单

```text
23.1　实现 isUnsafeHostPath　(p string) bool
27.1　实现 isValidLinkRuntimeID　(raw string) bool
40.1　实现 readBoundedRegularFile　(file string, maxBytes int64) ([]byte, error)
76.1　实现 installation　struct
80.1　实现 locate　(project, local string) (installation, error)
103.1　实现 prepareProfile　() error
110.1　实现 openProfile　() (storage.Profile, error)
121.1　实现 validRuntime　(dir, version string) bool
142.1　实现 acquireRuntimeLock　(lockPath string, timeout time.Duration) (func(), error)
164.1　实现 copyVerifiedRuntimeDir　(srcDir, dstDir string) error
213.1　实现 runtime　() (string, error)
290.1　实现 environment　() []string
304.1　实现 launchEnvironment　() []string
317.1　实现 launchModuleHost　() error
340.1　实现 run　(args []string) error
```

## home_fixture.go

`中枢/Core/cmd/aieyra-os/home_fixture.go`

产品与共享层 · 符号清单

```text
18.1　实现 seedHomeFixture　(config, workdir, scene string) error
```

## main.go

`中枢/Core/cmd/aieyra-os/main.go`

产品与共享层 · 符号清单

```text
19.1　实现 isUnsafeHostPath　(p string) bool
25.1　实现 runnerOwnsDemoProfile　(dir string) bool
30.1　实现 validateDemoProfileDir　(dir string) error
47.1　实现 checkDesktopEntry　(entry string) error
64.1　实现 readBoundedRegularFile　(file string, maxBytes int64) ([]byte, error)
101.1　实现 run　() error
105.1　实现 runArgs　(args []string) error
152.1　实现 runInstalledDesktop　(exe string, resolved editions.Resolved, module *string, restart, demo *bool) error
305.1　实现 awaitAgentBinding　(dir string, timeout time.Duration) error
323.1　实现 main　()
```

## module_runtime.go

`中枢/Core/desktop/module_runtime.go`

产品与共享层 · 符号清单

```text
35.1　实现 isUNCPath　(p string) bool
39.1　实现 readBoundedRegularFile　(path string, maxBytes int64) ([]byte, error)
83.1　实现 moduleDeniedError　struct
87.1　实现 Error　() string
88.1　实现 Unwrap　() error
90.1　实现 isTransientDiscoveryReadErr　(err error) bool
103.1　实现 LaunchOptions　struct
111.1　实现 ReuseModuleRuntime　(config, module string) (bool, error)
116.1　实现 reuseModuleRuntime　(config, module string) (bool, error)
122.1　实现 ReuseModuleRuntimeWithOptions　(config string, opts LaunchOptions) (reused bool, handedOff bool, err error)
130.1　实现 reuseModuleRuntimeAt　(runtime string, opts LaunchOptions) (bool, bool, error)
153.1　实现 reuseModuleAtOptions　(runtime string, opts LaunchOptions) (bool, bool, error)
264.1　实现 acquireModuleRuntime　(config string, opts LaunchOptions) (func(), bool, error)
269.1　实现 tryAcquireRuntimeLock　(dir string) (unlock func(), busy bool, err error)
314.1　实现 acquireRuntimeLockOptions　(dir, runtime string, opts LaunchOptions) (func(), bool, error)
374.1　实现 handoffMainHidden　(config string) bool
396.1　实现 ValidateDesktopModule　(root, id string) error
```

## module_runtime_other.go

`中枢/Core/desktop/module_runtime_other.go`

产品与共享层 · 符号清单

```text
19.1　实现 lockModuleRuntime　(f *os.File) error
```

## module_runtime_windows.go

`中枢/Core/desktop/module_runtime_windows.go`

产品与共享层 · 符号清单

```text
19.1　实现 lockModuleRuntime　(f *os.File) error
```

## shadow_publish_other.go

`中枢/Core/desktop/shadow_publish_other.go`

产品与共享层 · 符号清单

```text
8.1　实现 publishShadowImage　(stage, target string) error
13.1　实现 holdShadowName　(target string, pruning bool) (func(), error)
```

## shadow_publish_windows.go

`中枢/Core/desktop/shadow_publish_windows.go`

产品与共享层 · 符号清单

```text
37.1　实现 publishShadowImage　(stage, target string) error
52.1　实现 holdShadowName　(target string, pruning bool) (func(), error)
```

## shadow_runtime.go

`中枢/Core/desktop/shadow_runtime.go`

产品与共享层 · 符号清单

```text
32.1　实现 sameCleanPath　(a, b string) bool
40.1　实现 fileDigest　(file string) (int64, string, error)
68.1　实现 sameFileDigest　(file string, wantSize int64, wantHash string) bool
90.1　实现 ShouldShadowLaunch　() bool
96.1　实现 ResolveInstalledExecutable　(currentExe string) (string, bool, error)
143.1　实现 PrepareShadowExecutable　(sourceExe, cacheDir, tag string) (string, error)
149.1　实现 StartShadow　(installExe, cacheDir, tag string, args []string, extraEnv ...string) error
156.1　实现 prepareShadowExecutable　(sourceExe, cacheDir, tag string, start func(string) error) (string, error)
256.1　实现 pruneShadowImages　(cacheDir, keepName, ext string)
288.1　实现 buildShadowEnv　(baseEnv []string, installExe string, extraEnv ...string) []string
324.1　实现 LaunchShadow　(shadowExe, installExe string, args []string, extraEnv ...string) error
```

## workspace.go

`中枢/Core/desktop/workspace.go`

产品与共享层 · 符号清单

```text
35.1　实现 RunWorkspace　(s *agent.Settings, resume, workdir string, headless bool) error
168.1　实现 validateWorkspaceRuntimePaths　(root string) (string, string, error)
189.1　实现 buildWorkspaceEnv　(base []string, root, bridge string) []string
194.3　协议分支 ELECTRON_RUN_AS_NODE
```

## workspace_lease.go

`中枢/Core/desktop/workspace_lease.go`

产品与共享层 · 符号清单

```text
14.1　实现 workspaceParentLease　() (int, string, func(), error)
```

## workspace_other.go

`中枢/Core/desktop/workspace_other.go`

产品与共享层 · 符号清单

```text
16.1　实现 hideWorkspaceProcess　(command *exec.Cmd)
18.1　实现 ownWorkspaceLifetime　() (func(), error)
```

## workspace_windows.go

`中枢/Core/desktop/workspace_windows.go`

产品与共享层 · 符号清单

```text
22.1　实现 hideWorkspaceProcess　(command *exec.Cmd)
42.1　实现 ownWorkspaceLifetime　() (func(), error)
```

## editions.go

`中枢/Core/editions/editions.go`

产品与共享层 · 符号清单

```text
15.1　实现 DockEntry　struct
25.1　实现 Module　struct
37.1　实现 Registry　struct
43.1　实现 ProfileLayout　struct
50.1　实现 Recipe　struct
64.1　实现 Resolved　struct
72.1　实现 LoadRegistry　() (Registry, error)
84.1　实现 NormalizeID　(id string) string
92.1　实现 LoadRecipe　(id string) (Recipe, error)
111.1　实现 Resolve　(id string) (Resolved, error)
166.1　实现 HasModule　(id string) bool
170.1　实现 HasCapability　(capability string) bool
174.1　实现 ModuleCSV　() string
178.1　实现 CapabilityCSV　() string
182.1　实现 validateDependencyGraph　(mods []Module, byID map[string]Module) error
```

## modules.json

`中枢/Core/editions/modules.json`

产品与共享层 · 符号清单

```text
1.1　模块 modules.json
```

## profile.go

`中枢/Core/editions/profile.go`

产品与共享层 · 符号清单

```text
19.1　实现 isUnsafeEditionPath　(p string) bool
23.1　实现 isReservedSegmentName　(seg string) bool
30.2　协议分支 CON
38.1　实现 safeSingleSegment　(name string) bool
56.1　实现 decodeStrictProfileLocator　(raw []byte, expectedDiagnostics string) (schema int, installation, profile string, err error)
77.3　协议分支 schema
81.3　协议分支 installation
85.3　协议分支 diagnostics
91.3　协议分支 profile
111.1　实现 Locate　(installDir, local string) (string, error)
168.1　实现 OpenProfile　(root string) (storage.Profile, error)
```

## check-development.mjs

`中枢/Core/tools/check-development.mjs`

工程工具 · 符号清单

```text
1.1　模块 check-development.mjs
```

## growth-center.mjs

`中枢/Core/tools/growth-center.mjs`

工程工具 · 符号清单 · 直接引用 start-growth-sandbox.mjs

```text
3.1　导出 assessPlan　draft, dependencies=[]
14.1　导出 approvePlan　binding, draft, review, key, issued=Date.now()
22.1　导出 propose　client, draft, reviewer
```

## module-check.mjs

`中枢/Core/tools/module-check.mjs`

工程工具 · 符号清单

```text
27.1　导出 plan　changes
75.1　导出 candidate　id, base=root
109.1　导出 emit　bundle, out
```

## os-growth-sync.mjs

`中枢/Core/tools/os-growth-sync.mjs`

工程工具 · 符号清单

```text
176.1　导出 exportSanitizedBaseline　options = {}
```

## program-icons.cjs

`中枢/Core/tools/program-icons.cjs`

工程工具 · 符号清单

```text
132.17　公共接口 sizes
132.23　公共接口 vector
132.30　公共接口 marks
132.36　公共接口 pack
```

## stage-edition.mjs

`中枢/Core/tools/stage-edition.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs、project-atlas.mjs、module-check.mjs

```text
22.1　导出 linkWeb
23.1　导出 linkAssetFile
130.1　导出 transformIndexHtml　raw, resolved, { stripMarkers = true } = {}
236.1　导出 resolveModuleCandidate　to, hasFile
246.1　导出 resolveStaticReference　from, { raw, kind }, { linkRoutes, hasFile, hasDirectory }
283.1　导出 collectFileStaticRefs　relPath, code, { includeDynamic = false, includeConditional = false, includePreloads = false, onSyntaxError } = {}
335.1　导出 scanStaticImports　treeRoot, listedFiles, { virtualFiles = null } = {}
420.1　导出 verifyStagedTree　destination, resolved
479.1　导出 verifyOfficialPayloads　baseRoot = root
587.1　导出 verifyEditionIntegrity　baseRoot = root, targetEditions = null
684.1　导出 syncInplace　editionId = 'research', baseRoot = root
707.1　导出 computeDigest　destination
738.1　导出 stageEdition　editionId, destination
```

## start-growth-sandbox.mjs

`中枢/Core/tools/start-growth-sandbox.mjs`

工程工具 · 符号清单

```text
15.1　导出 startGrowthSandbox　{ port = 0, seed = true, serverModule = process.env.AIEYRA_GROWTH_SERVER_MODULE, } = {}
```

## windows-resources.mjs

`中枢/Core/tools/windows-resources.mjs`

工程工具 · 符号清单

```text
28.1　导出 makeResources　icon, name, exe, version
```

## agent_budget.go

`核心/OS/Core/agent_budget.go`

产品与共享层 · 符号清单

```text
16.1　实现 tokenBudgetReached　(afterResponse bool) bool
27.1　实现 requestBudgetError　() error
37.1　实现 repairBudgetError　(after bool) error
```

## agent_contracts.go

`核心/OS/Core/agent_contracts.go`

产品与共享层 · 符号清单

```text
15.1　实现 AgentSpec　= contract.AgentSpec
16.1　实现 AgentContract　= contract.AgentContract
17.1　实现 AgentArtifact　= contract.AgentArtifact
18.1　实现 AgentDelivery　= contract.AgentDelivery
19.1　实现 AgentReceiptRef　= contract.AgentReceiptRef
20.1　实现 AgentCriterionCheck　= contract.AgentCriterionCheck
21.1　实现 AgentReview　= contract.AgentReview
22.1　实现 AgentOutcome　= contract.AgentOutcome
23.1　实现 AgentRunInterval　= contract.AgentRunInterval
24.1　实现 AgentRunTime　= contract.AgentRunTime
```

## agent_delivery_recovery.go

`核心/OS/Core/agent_delivery_recovery.go`

产品与共享层 · 符号清单

```text
19.1　实现 pendingDeliveryBoundary　(ctx context.Context, shell *ShellManager) (string, error)
```

## agent_failure.go

`核心/OS/Core/agent_failure.go`

产品与共享层 · 符号清单

```text
22.1　实现 AgentFailure　struct
38.1　实现 classifyAgentFailure　(err error, baseURL string) *AgentFailure
97.3　协议分支 content_policy_violation
104.3　协议分支 accounts_cooling_down
106.3　协议分支 insufficient_quota
108.3　协议分支 gateway_html_error
148.4　协议分支 server_error
174.1　实现 extractHTMLTitle　(raw string) string
186.1　实现 sanitizeFailureCredentials　(text string) string
192.1　实现 localErrorText　(err error) string
201.1　实现 failureHeading　(r AgentRecord) string
215.1　实现 modelAvailabilityFailure　(api *APIError) *AgentFailure
234.1　实现 upstreamErrorText　(api *APIError) string
```

## agent_package_export.go

`核心/OS/Core/agent_package_export.go`

产品与共享层 · 符号清单

```text
29.1　实现 agentTemplateExport　struct
36.1　实现 exportAgentTemplate　(ctx context.Context, actor string, p agentPackageCommand) (agentTemplateExport, error)
80.1　实现 archiveAgentTemplate　(ctx context.Context, source *modules.Package) ([]byte, error)
```

## agent_package_host.go

`核心/OS/Core/agent_package_host.go`

产品与共享层 · 符号清单

```text
23.1　实现 ensurePackageAgentHost　(required bool) (*AgentManager, error)
```

## agent_package_instance.go

`核心/OS/Core/agent_package_instance.go`

产品与共享层 · 符号清单

```text
24.1　实现 packageAgentKey　struct
26.1　实现 validatePackageInstance　(r AgentRecord) error
70.1　实现 packageAgentCreation　(ctx context.Context, spec AgentSpec) (*agent.Instance, error)
92.1　实现 createPackageAgent　(ctx context.Context, identity, request, model, workdir, title string) (AgentRecord, error)
96.1　实现 createSupervisedPackageAgent　(ctx context.Context, identity, request, model, workdir, title, supervisor, role string) (AgentRecord, error)
```

## agent_package_management.go

`核心/OS/Core/agent_package_management.go`

产品与共享层 · 符号清单

```text
22.1　实现 packageManagementActorLocked　(actor string) error
33.1　实现 packageManagementPermission　(ctx context.Context, actor string) error
44.1　实现 packageFixedRoleEnabled　(identity string) error
```

## agent_package_memory.go

`核心/OS/Core/agent_package_memory.go`

产品与共享层 · 符号清单

```text
19.1　实现 packageMemoryWorkspace　(r AgentRecord) *Workspace
25.1　实现 instanceMemoryWorkspace　(r AgentRecord) *Workspace
```

## agent_package_messages.go

`核心/OS/Core/agent_package_messages.go`

产品与共享层 · 符号清单

```text
17.1　实现 queuePackageMessageLocked　(j *agentJob, request, message, hash string, attachments []ComposerAttachment) (AgentRecord, error)
21.1　实现 queueAgentMessageLocked　(j *agentJob, request, message, hash string, attachments []ComposerAttachment, origin conversationLinkOrigin,
49.1　实现 hasPackageMessages　(id string) bool
55.1　实现 hasPackageMessagesLocked　(id string) bool
69.1　实现 sealPackageTurn　(id string) bool
87.1　实现 packageNoticeTargetLocked　(j *agentJob) string
103.1　实现 drainPackageMessages　(id string, archive *SessionArchive, history []Message) ([]Message, error)
109.1　实现 drainPackageMessagesBefore　(id string, archive *SessionArchive, history []Message, generation int) ([]Message, error)
```

## agent_package_program.go

`核心/OS/Core/agent_package_program.go`

产品与共享层 · 符号清单

```text
23.1　实现 packageRuntimeKey　struct
24.1　实现 packageRuntimeContext　struct
32.1　实现 program　(ctx context.Context, raw json.RawMessage) (json.RawMessage, error)
```

## agent_package_service.go

`核心/OS/Core/agent_package_service.go`

产品与共享层 · 符号清单

```text
26.1　实现 agentPackageCommand　struct
47.1　实现 agentPackageSources　(ctx context.Context) (any, error)
55.3　协议分支 aieyra.eyra
57.3　协议分支 aieyra.vaya
59.3　协议分支 aieyra.cota
76.1　实现 packageAgentsCall　(ctx context.Context, raw json.RawMessage) (any, error)
114.1　实现 packageAgentCommand　(ctx context.Context, actor string, p agentPackageCommand) (any, error)
124.2　协议分支 export
126.2　协议分支 list
136.2　协议分支 describe
138.2　协议分支 create
155.2　协议分支 status
157.2　协议分支 send
159.2　协议分支 cancel
161.2　协议分支 configure
173.1　实现 changePackageAgent　(ctx context.Context, p agentPackageCommand) (AgentRecord, error)
177.1　实现 changePackageAgentFor　(ctx context.Context, actor string, p agentPackageCommand) (AgentRecord, error)
231.2　协议分支 configure
269.2　协议分支 switch
348.2　协议分支 team
```

## agent_package_source.go

`核心/OS/Core/agent_package_source.go`

产品与共享层 · 符号清单

```text
30.1　实现 compiledAgentPackages　() (map[string]*modules.Package, error)
32.1　实现 loadCompiledAgentPackages　() (map[string]*modules.Package, error)
53.1　实现 admitFixedRole　(ctx context.Context, role string) error
76.1　实现 fixedRolePackageError　(name string, err error) error
86.1　实现 checkAgentModel　(d agent.Definition, model string) error
115.1　实现 resolveAgentPackage　(ctx context.Context, identity string) (agent.InstanceDefinition, error)
211.1　实现 admitPackageAgent　(ctx context.Context, r AgentRecord) error
243.1　实现 admitPackageSteering　(ctx context.Context, r AgentRecord) error
```

## agent_package_team.go

`核心/OS/Core/agent_package_team.go`

产品与共享层 · 符号清单

```text
21.1　实现 validatePackageTeamLocked　(id, supervisor, role string) error
25.1　实现 validatePackageTeamIdentityLocked　(id, identity, supervisor, role string) error
```

## agent_package_tool.go

`核心/OS/Core/agent_package_tool.go`

产品与共享层 · 符号清单

```text
20.1　实现 packageAgentTool　(ctx context.Context, actor string, raw json.RawMessage) (any, error)
```

## agent_package_workflow.go

`核心/OS/Core/agent_package_workflow.go`

产品与共享层 · 符号清单

```text
23.1　实现 packageWorkflowBindingKey　struct
24.1　实现 packageWorkflowRunnerKey　struct
25.1　实现 packageWorkflowRunner　struct
30.1　实现 validateWorkflowBinding　(i *agent.Instance) error
43.1　实现 admitBoundWorkflowTurn　(r AgentRecord) error
67.1　实现 createWorkflowPackageAgent　(ctx context.Context, d *workboxDocument, model string) (AgentRecord, error)
106.1　实现 workflow　(ctx context.Context, operation string, raw json.RawMessage) (json.RawMessage, error)
169.1　实现 register　(ctx context.Context, key string, stop context.CancelFunc) error
180.1　实现 cancelWorkflowSpecialist　(i workbox.Instance) error
```

## agent_tool.go

`核心/OS/Core/agent_tool.go`

产品与共享层 · 符号清单

```text
19.1　实现 AgentToolDefinition　() ToolDefinition
40.1　实现 executeAgents　(ctx context.Context, call ToolCall) ToolboxResult
```

## agent_vision.go

`核心/OS/Core/agent_vision.go`

产品与共享层 · 符号清单

```text
22.1　实现 visionImageGrant　struct
30.1　实现 agentVisionTurn　struct
37.1　实现 toolVisionAdmissionKey　struct
38.1　实现 toolVisionAdmission　func(context.Context, ImageAttachment) (bool, error)
40.1　实现 visionToolAllowed　(ctx context.Context, fromTool bool) bool
45.1　实现 admit　(ctx context.Context, m *AgentManager, job *agentJob, s *Settings, images []ImageAttachment, fromTool bool) (b
76.1　实现 bind　(ctx context.Context, m *AgentManager, s *Settings) error
94.1　实现 recordNativeToolImages　(messages []Message)
110.1　实现 project　(s *Settings, messages []Message) []Message
153.1　实现 workerVisionBinding　(req *modelWorkerRequest, key visionRouteKey) string
176.1　实现 restoreWorkerVision　() error
```

## api.go

`核心/OS/Core/api.go`

产品与共享层 · 符号清单

```text
26.1　实现 Thinking　= request.Thinking
27.1　实现 ResponseFormat　= request.ResponseFormat
28.1　实现 StreamOptions　= request.StreamOptions
29.1　实现 ChatRequest　= request.ChatRequest
31.1　实现 BuildRequest　(s *Settings, messages []Message, stream bool) *ChatRequest
35.1　实现 buildChatRequest　(s *Settings, messages []Message, stream bool, profile request.Profile) *ChatRequest
40.1　实现 APIError　= transport.APIError
42.1　实现 EventKind　= protocol.EventKind
43.1　实现 Event　= protocol.Event
63.1　实现 Client　struct
79.1　实现 New　(s *Settings) *Client
85.1　实现 newModelClient　(s *Settings, pool *http.Client) *Client
126.1　实现 NormalizeBaseURL　(raw string) string
129.1　实现 Endpoint　() string
131.1　实现 newRequest　(ctx context.Context, req *ChatRequest) (*http.Request, error)
143.1　实现 Stream　(ctx context.Context, s *Settings, messages []Message) <-chan Event
175.1　实现 Complete　(ctx context.Context, s *Settings, messages []Message) (Message, *Usage, error)
189.1　实现 doComplete　(ctx context.Context, req *ChatRequest) (Message, *Usage, error)
233.1　实现 completeEvents　(ctx context.Context, req *ChatRequest, out chan<- Event) error
259.1　实现 Ping　(ctx context.Context, model string) (string, error)
286.1　实现 parseAPIError　(resp *http.Response) error
289.1　实现 isContextErr　(err error) bool
296.1　实现 streamChunk　= codec.ChatChunk
298.1　实现 doStream　(ctx context.Context, req *ChatRequest, out chan<- Event) error
```

## api_adapter.go

`核心/OS/Core/api_adapter.go`

产品与共享层 · 符号清单

```text
24.1　实现 apiAdapterSelection　() *adapter.Selection
32.1　实现 sameAdapter　(a, b *adapter.Selection) bool
38.1　实现 resolveAPIAdapter　(ctx context.Context, config string, choice *adapter.Selection) (*adapter.Definition, error)
75.1　实现 modelRequest　(ctx context.Context, kind, model string, body any, stream bool) (*http.Request, error)
```

## attachment_contract.go

`核心/OS/Core/attachment_contract.go`

产品与共享层 · 符号清单

```text
15.1　实现 ComposerAttachment　= protocol.ComposerAttachment
```

## attachment_gc.go

`核心/OS/Core/attachment_gc.go`

产品与共享层 · 符号清单

```text
41.1　实现 isOpaqueMediaFile　(path string) (bool, error)
44.2　协议分支 .png
74.2　协议分支 .png
76.2　协议分支 .jpg
78.2　协议分支 .webp
80.2　协议分支 .gif
82.2　协议分支 .bmp
84.2　协议分支 .ico
86.2　协议分支 .tif
88.2　协议分支 .mp4
90.2　协议分支 .webm
92.2　协议分支 .avi
94.2　协议分支 .wav
96.2　协议分支 .ogg
98.2　协议分支 .flac
100.2　协议分支 .mp3
102.2　协议分支 .aac
109.1　实现 attachmentGCResult　struct
116.1　实现 readBoundedGCFile　(path string, maxBytes int64) ([]byte, error)
149.1　实现 attachmentUsagePath　(config string) (string, error)
169.1　实现 attachmentLease　(config string) (func(), error)
189.1　实现 collectAttachments　(config string) (result attachmentGCResult)
399.1　实现 candidate　struct
477.1　实现 scanAttachmentReferences　(path string, remember func(string)) error
675.1　实现 rememberAttachmentJSON　(v any, remember func(string))
```

## attachment_lock_other.go

`核心/OS/Core/attachment_lock_other.go`

产品与共享层 · 符号清单

```text
21.1　实现 lockAttachmentUsage　(path string, exclusive bool) (func(), error)
60.1　实现 attachmentProcessAbsent　(pid int) bool
```

## attachment_lock_windows.go

`核心/OS/Core/attachment_lock_windows.go`

产品与共享层 · 符号清单

```text
19.1　实现 lockAttachmentUsage　(path string, exclusive bool) (func(), error)
49.1　实现 attachmentProcessAbsent　(pid int) bool
```

## base_tools.go

`核心/OS/Core/base_tools.go`

产品与共享层 · 符号清单

```text
31.1　实现 baseToolPermissions　(permissions []string) []string
48.1　实现 toolboxAvailable　(ctx context.Context) bool
69.1　实现 workflowAvailable　(ctx context.Context) bool
72.1　实现 baseToolsSentence　() string
74.1　实现 baseContractTail　() string
76.1　实现 baseMatrixContract　() string
79.1　实现 baseTerminalContract　() string
```

## canvas_authority.go

`核心/OS/Core/canvas_authority.go`

产品与共享层 · 符号清单

```text
22.1　实现 canvasGrant　struct
31.1　实现 canvasDirectory　(config, project string) (string, error)
52.1　实现 canvasGrantFor　(config, project string) (canvasGrant, error)
70.1　实现 canvasSetAccess　(raw json.RawMessage) (canvasGrant, error)
115.1　实现 allowed　(config string) error
128.1　实现 canvasAccounting　(ctx context.Context, config, id string, b *canvasImageBinding) context.Context
```

## canvas_clipboard.go

`核心/OS/Core/canvas_clipboard.go`

产品与共享层 · 符号清单

```text
17.1　实现 canvasClipboardRequest　struct
23.1　实现 canvasClipboardResult　struct
28.1　实现 canvasClipboard　(raw json.RawMessage) (any, error)
37.2　协议分支 copy
59.4　协议分支 .png
76.2　协议分支 paste
88.1　实现 canvasDropFiles　(paths []string) []byte
```

## canvas_clipboard_other.go

`核心/OS/Core/canvas_clipboard_other.go`

产品与共享层 · 符号清单

```text
7.1　实现 platformCanvasClipboard　(q canvasClipboardRequest) (canvasClipboardResult, error)
```

## canvas_clipboard_windows.go

`核心/OS/Core/canvas_clipboard_windows.go`

产品与共享层 · 符号清单

```text
20.1　实现 platformCanvasClipboard　(q canvasClipboardRequest) (out canvasClipboardResult, err error)
70.1　实现 canvasAllocateDrop　(paths []string) (mem uintptr, err error)
86.1　实现 canvasReadDrop　(drop uintptr) (out canvasClipboardResult, err error)
```

## canvas_expert.go

`核心/OS/Core/canvas_expert.go`

产品与共享层 · 符号清单

```text
26.1　实现 drawingProfile　struct
32.1　实现 drawingRegistration　struct
43.1　实现 drawingIntent　(a portableArgs) drawingProfile
47.1　实现 digest　() string
51.1　实现 valid　() bool
69.1　实现 displayName　() string
76.1　实现 accepts　(a drawingProfile) bool
84.1　实现 readDrawingRegistration　(dir, project string) (drawingRegistration, error)
142.1　实现 artistIntentDigest　(v string) bool
154.1　实现 drawingExpertView　(config, project string) (*drawingProfile, string)
170.1　实现 drawingMember　(a portableArgs) (any, error)
185.1　实现 registerDrawingMember　(dir, project string, enabled bool, a portableArgs) (any, error)
```

## canvas_iris.go

`核心/OS/Core/canvas_iris.go`

产品与共享层 · 符号清单

```text
32.1　实现 irisChatParameters　struct
38.1　实现 irisTurn　struct
60.1　实现 chatModelProfile　(s *Settings, id string) bool
80.1　实现 irisModelHint　(s *Settings, visual bool) string
105.1　实现 irisBinding　(s *Settings, c conversationContact, override string) (string, json.RawMessage)
126.1　实现 irisTurnScope　(defs []ToolDefinition) string
142.1　实现 irisPermissions　(workflow string, readOnly, draw bool, count int) (bool, int)
152.1　实现 irisTools　(draw bool, cards int) []ToolDefinition
175.1　实现 irisDecision　(m Message, draw bool, cards int) (map[string]any, error)
280.1　实现 irisCharacterOption　struct
284.1　实现 irisCharacterTools　(options []irisCharacterOption, readOnly bool) []ToolDefinition
296.1　实现 irisModelDecision　(m Message, slots int) (map[string]any, error)
315.1　实现 irisCharacterDecision　(m Message, options []irisCharacterOption, readOnly bool) (map[string]any, error)
333.1　实现 irisPicture　struct
340.1　实现 irisSheet　(parts [][]byte, pics []irisPicture, layout bool) ([]byte, error)
346.1　实现 irisPreviewSheet　(parts [][]byte, pics []irisPicture, layout, compare bool) ([]byte, error)
415.1　实现 irisPreview　(body []byte) (ImageAttachment, func(), error)
419.1　实现 irisPreviewInDir　(dir string, body []byte) (ImageAttachment, func(), error)
464.1　实现 irisZoomSources　(q *irisTurn, pictures []irisPicture) ([]string, error)
479.1　实现 irisZoomIndex　(answer Message, codes []string) (int, error)
497.1　实现 irisChat　(ctx context.Context, raw json.RawMessage) (any, error)
```

## canvas_offers.go

`核心/OS/Core/canvas_offers.go`

产品与共享层 · 符号清单

```text
16.1　实现 canvasOffer　struct
26.1　实现 canvasCloud　struct
31.1　实现 canvasCloudKey　struct
33.1　实现 canvasOffers　(ctx context.Context, project string, refresh bool) *canvasCloud
62.1　实现 profile　() string
67.1　实现 choice　(s *Settings, cloud *canvasCloud) imageGenChoice
100.1　实现 resolveCanvasChoice　(ctx context.Context, config, profile string) imageGenChoice
127.1　实现 canvasRouteSizes　(c imageGenChoice) []string
137.1　实现 joinCanvasOffers　(rows []canvasImageOption, s *Settings, cloud *canvasCloud) []canvasImageOption
```

## canvas_snapshot.go

`核心/OS/Core/canvas_snapshot.go`

产品与共享层 · 符号清单

```text
21.1　实现 canvasLocation　struct
29.1　实现 parseCanvasLocation　(raw string) (canvasLocation, error)
41.1　实现 canvasSnapshot　struct
52.1　实现 readCanvasSnapshot　(root *os.Root, id string) (*canvasSnapshot, error)
96.1　实现 placementNumber　(i int) int64
108.1　实现 lookup　(raw string) (canvasLocation, int64, map[int64]int, error)
138.1　实现 selectWork　(root *os.Root, a portableArgs) (any, error)
```

## canvas_view.go

`核心/OS/Core/canvas_view.go`

产品与共享层 · 符号清单

```text
26.1　实现 canvasReadArtifact　struct
34.1　实现 canvasViewTicket　struct
40.1　实现 canvasViewAllowed　(ctx context.Context) bool
44.1　实现 readCanvasPixels　(root *os.Root, project string, item canvasReadArtifact, coord string, a portableArgs) (*canvasViewTicket, err
97.1　实现 attach　(ctx context.Context, shell *ShellManager, call ToolCall, result *ToolboxResult) []ImageAttachment
```

## canvas_workbench.go

`核心/OS/Core/canvas_workbench.go`

产品与共享层 · 符号清单

```text
23.1　实现 canvasWorkbench　struct
28.1　实现 defaultSize　() string
40.1　实现 canvasUpload　(data []byte, limit int) (string, error)
73.1　实现 payload　(input imageGenRequest) (map[string]any, error)
118.1　实现 generate　(ctx context.Context, input imageGenRequest) ([]byte, error)
```

## center_tools.go

`核心/OS/Core/center_tools.go`

产品与共享层 · 符号清单

```text
22.1　实现 centerProgram　(id string) bool
26.1　实现 centerToolDefinitions　(program string, granted []string) []ToolDefinition
43.1　实现 centerToolTitle　(name, action string) string
45.2　协议分支 center_doctor
47.2　协议分支 center_observe_live
49.2　协议分支 center_map_query
60.2　协议分支 center_board_view
62.2　协议分支 center_knowledge
64.2　协议分支 center_plan_verify
66.2　协议分支 center_link_report
74.2　协议分支 center_delegate
82.2　协议分支 sandbox_lifecycle
90.2　协议分支 sandbox_interact
92.2　协议分支 center_run_verify
94.2　协议分支 wire_gateway_audit
96.2　协议分支 center_diff_evidence
98.2　协议分支 knowledge_propose
105.1　实现 centerActivityPreview　(v *AgentActivity, a map[string]json.RawMessage)
147.1　实现 centerActionableFailure　(title string, ae *centertool.ActionableError) ToolboxResult
158.1　实现 executeCenterTool　(ctx context.Context, call ToolCall) ToolboxResult
251.1　实现 decodeCenterReceipt　(title string, raw json.RawMessage) ToolboxResult
288.1　实现 firstNonEmpty　(values ...string) string
```

## chat_retry.go

`核心/OS/Core/chat_retry.go`

产品与共享层 · 符号清单

```text
21.1　实现 chatRetryRequest　struct
28.1　实现 retryChat　(raw json.RawMessage) (any, error)
65.1　实现 chatRetryRequestID　(r AgentRecord) string
89.1　实现 chatRetryReadOnlyTool　(name string) bool
91.2　协议分支 read_file
98.1　实现 retryChat　(owner, id string, p chatRetryRequest, archive *SessionArchive) (map[string]any, error)
```

## chat_tools.go

`核心/OS/Core/chat_tools.go`

产品与共享层 · 符号清单

```text
21.1　实现 ChatToolDefinition　= codec.ChatToolDefinition
22.1　实现 InvalidToolResponseError　= codec.InvalidToolResponseError
26.1　实现 singleFunctionKey　struct
28.1　实现 requiresSingleFunction　(ctx context.Context, tools []ToolDefinition) bool
33.1　实现 StreamChatTools　(ctx context.Context, s *Settings, messages []Message, tools []ToolDefinition) <-chan Event
```

## child_prompts.go

`核心/OS/Core/child_prompts.go`

产品与共享层 · 符号清单

```text
24.1　实现 childPromptFile　(config, id string) (string, error)
36.1　实现 loadChildPrompt　(config, id, original string) (string, error)
```

## codex_sub2_fidelity.go

`核心/OS/Core/codex_sub2_fidelity.go`

产品与共享层 · 符号清单

```text
22.1　实现 isSub2APIKeyFormat　(apiKey string) bool
29.1　实现 isSub2GatewayTarget　(baseURL, apiKey string) bool
51.1　实现 isSub2GPTRoute　(baseURL, apiKey, model string, generic bool) bool
59.1　实现 isOfficialOpenAIEndpoint　(baseURL string) bool
73.1　实现 gptSupportsCacheRetention24h　(baseURL, model string) bool
```

## coding_dispatch.go

`核心/OS/Core/coding_dispatch.go`

产品与共享层 · 符号清单

```text
15.1　实现 codingDispatchKey　struct
17.1　实现 codingProjectInfo　struct
29.1　实现 codingProjects　(ctx context.Context, current string) ([]codingProjectInfo, error)
84.1　实现 codingDispatch　(ctx context.Context, raw json.RawMessage) (any, error)
128.2　协议分支 dispatch
136.2　协议分支 task_result
186.2　协议分支 dispatch
193.2　协议分支 task_cancel
199.2　协议分支 task_result
241.1　实现 workerProgressSummary　(id string, generation int) map[string]any
306.3　协议分支 executor
308.3　协议分支 center_lab
310.3　协议分支 workstation
```

## coding_receipts.go

`核心/OS/Core/coding_receipts.go`

产品与共享层 · 符号清单

```text
16.1　实现 codingEditLog　struct
25.1　实现 codingSource　struct
31.1　实现 valid　() bool
39.1　实现 codingEdit　struct
49.1　实现 valid　() bool
59.1　实现 codingEditTask　(g navigationGrant, r AgentRecord) (string, string)
84.1　实现 recordCodingStep　(log *mapLog, g navigationGrant, r AgentRecord, step mapStep, digest string)
89.2　协议分支 edit_file
161.1　实现 codingResultEvidence　(ctx context.Context, r AgentRecord, request string, out map[string]any)
```

## compaction_recovery.go

`核心/OS/Core/compaction_recovery.go`

产品与共享层 · 符号清单

```text
22.1　实现 compactionMustStop　(ctx context.Context, err error, estimate, inputLimit int) bool
```

## compaction_window.go

`核心/OS/Core/compaction_window.go`

产品与共享层 · 符号清单

```text
13.1　实现 fitCompactionCut　(ctx context.Context, provider contextprovider.Provider, history []Message, cut, keep int, fits func(int) bool
47.1　实现 pacSummaryPrefix　(dialogue []Message) []Message
51.1　实现 pacInputCost　(req []Message, definitions string) int
58.1　实现 summaryWindow　struct
66.1　实现 fit　(ctx context.Context, fits func(int) bool) int
82.1　实现 pac　(ctx context.Context, limit int, request []Message, start int, definitions string) (int, bool)
98.1　实现 structured　(ctx context.Context, limit int, previous *Checkpoint) int
```

## context.go

`核心/OS/Core/context.go`

产品与共享层 · 符号清单

```text
29.1　实现 ContextBudget　= contextbudget.Budget
31.1　实现 TokenMeter　= contextbudget.TokenMeter
33.1　实现 ContextBudget　() ContextBudget
78.1　实现 EstimateMessages　(messages []Message) int
80.1　实现 CompactCut　(messages []Message, keepTurns int) int
84.1　实现 CompactWorkCut　(messages []Message, keepTurns int, emergency bool) int
88.1　实现 CompactSummary　= contextsummary.Summary
91.1　实现 ContextCompression　struct
96.1　实现 Checkpoint　struct
114.1　实现 compactSourceTokens　(previous *Checkpoint, messages []Message) int
124.1　实现 keepUserOriginals　(previous *Checkpoint, messages []Message)
135.1　实现 compactRequiredTokens　(previous *Checkpoint, messages []Message, plan *PlanState) int
141.1　实现 Message　() Message
171.1　实现 CompletionFunc　= contextsummary.CompletionFunc
173.1　实现 compactionSettings　(settings *Settings) *Settings
210.1　实现 compactInstruction　() string
216.1　实现 summaryProjection　() *Checkpoint
225.1　实现 Compact　(ctx context.Context, previous *Checkpoint, messages []Message, complete CompletionFunc) (*Checkpoint, error)
228.1　实现 compactWithProvider　(ctx context.Context, provider contextprovider.Provider, previous *Checkpoint, messages []Message, complete Co
255.1　实现 SessionArchive　struct
268.1　实现 NewSessionArchive　(configPath string) (*SessionArchive, error)
287.1　实现 Append　(kind string, value any) error
309.1　实现 appendLocked　(kind string, value any) error
332.1　实现 RecallPrefix　() string
335.1　实现 Recall　(original []Message, covered int, query string, tokenBudget int) string
```

## context_compaction.go

`核心/OS/Core/context_compaction.go`

产品与共享层 · 符号清单

```text
25.1　实现 CompactionState　struct
38.1　实现 contextCompactionKey　struct
39.1　实现 compactBoundaryKey　struct
40.1　实现 memoryEditHistoryKey　struct
41.1　实现 contextCompaction　struct
48.1　实现 cloneCompaction　(v *CompactionState) *CompactionState
59.1　实现 snapshot　() *CompactionState
64.1　实现 set　(v *CompactionState)
69.1　实现 compactionPending　(v *CompactionState) bool
73.1　实现 validateCompaction　(v *CompactionState, messages int, checkpoint bool) error
81.2　协议分支 manual
86.2　协议分支 scheduled
90.2　协议分支 completed
103.1　实现 requestContextCompaction　(ctx context.Context, args map[string]any, callID string) (any, error)
149.1　实现 scheduledCompaction　(turn ToolTurn) *CompactionState
194.1　实现 record　(a *SessionArchive, state, code string) error
207.1　实现 begin　(a *SessionArchive, first, end int) error
217.1　实现 completed　(cp *Checkpoint, trigger string) *CompactionState
233.1　实现 commitContextCheckpoint　(ctx context.Context, job *agentJob, a *SessionArchive, cp *Checkpoint, c *contextCompaction, trigger string)
253.1　实现 allowMemoryEdit　()
261.1　实现 consumeMemoryEdit　(ctx context.Context) error
288.1　实现 memoryMutation　(action string) bool
292.1　实现 editMemory　(ctx context.Context, a map[string]any) (any, error)
315.1　实现 takeMemoryChange　() bool
323.1　实现 compactionOutcomeMessage　(v *CompactionState) Message
```

## context_compaction_view.go

`核心/OS/Core/context_compaction_view.go`

产品与共享层 · 符号清单

```text
22.1　实现 checkpointText　(cp *Checkpoint) string
61.1　实现 compactionMessageText　(m Message, index int) string
74.1　实现 compactionTextPage　struct
81.1　实现 compactionSourcePage　(ref historyRef, first, end, offset, limit int, redact func(string) string) (compactionTextPage, error)
120.4　协议分支 runtime_context
126.4　协议分支 message
132.4　协议分支 tool_turn
171.1　实现 compactionKey　(id string) string
173.1　实现 compactionPhaseText　(v *CompactionState) string
```

## context_package.go

`核心/OS/Core/context_package.go`

产品与共享层 · 符号清单

```text
24.1　实现 contextPackageRegistry　(config string) *modules.Manager
29.1　实现 resolveContextPackage　(ctx context.Context, config string, ref port.Reference) (contract.Provider, error)
66.1　实现 availableContextProviders　(config string) ([]contract.Provider, error)
```

## context_provider.go

`核心/OS/Core/context_provider.go`

产品与共享层 · 符号清单

```text
29.1　实现 contextProviders　() []contextprovider.Provider
32.1　实现 resolveContextProvider　(ref contextport.Reference, config ...string) (contextprovider.Provider, error)
46.1　实现 legacyContextProvider　(memory bool) contextport.Reference
58.1　实现 contextProviderMigration　struct
64.1　实现 validateSessionContextProvider　(session string, r *RestoredSession, config ...string) error
86.1　实现 contextProviderSource　(messages []Message, cp *Checkpoint) string
90.1　实现 contextProviderView　(r *RestoredSession) (any, error)
115.1　实现 hydrateContextCheckpoint　(ctx context.Context, cp *Checkpoint) (*Checkpoint, error)
154.1　实现 switchContextProvider　(ctx context.Context, source string, ref contextport.Reference) (any, error)
```

## contracts.go

`核心/OS/Core/contracts.go`

产品与共享层 · 符号清单

```text
15.1　实现 Message　= protocol.Message
16.1　实现 ToolCall　= protocol.ToolCall
17.1　实现 FunctionCall　= protocol.FunctionCall
18.1　实现 Usage　= protocol.Usage
19.1　实现 ImageAttachment　= protocol.ImageAttachment
20.1　实现 ToolDefinition　= protocol.ToolDefinition
21.1　实现 WorkspaceEvent　= protocol.WorkspaceEvent
22.1　实现 WorkspaceCursor　= protocol.WorkspaceCursor
23.1　实现 WorkspaceGreeting　= protocol.WorkspaceGreeting
24.1　实现 WorkspaceDocument　= protocol.WorkspaceDocument
25.1　实现 ToolPresentation　= protocol.ToolPresentation
26.1　实现 ToolPresentationColumn　= protocol.ToolPresentationColumn
27.1　实现 WorkspaceLive　= protocol.WorkspaceLive
29.1　实现 AgentUsage　= protocol.AgentUsage
30.1　实现 AgentRequestTiming　= protocol.AgentRequestTiming
```

## control_registration.go

`核心/OS/Core/control_registration.go`

产品与共享层 · 符号清单

```text
27.1　实现 hasControlDotDot　(raw string) bool
37.1　实现 validateControlPath　(raw string) error
45.1　实现 controlTools　() []string
66.1　实现 registerControl　(created, exe string) error
81.1　实现 writeControlRegistration　(dir, created, exe string) error
146.1　实现 controlRegistrationDirectory　(exe string) (string, error)
```

## conversation_agents.go

`核心/OS/Core/conversation_agents.go`

产品与共享层 · 符号清单

```text
34.1　实现 conversationManager　() (*AgentManager, error)
69.1　实现 conversationCall　(ctx context.Context, raw json.RawMessage) (any, error)
131.2　协议分支 contacts
133.2　协议分支 groups
186.3　协议分支 send
191.2　协议分支 send
200.2　协议分支 status
202.2　协议分支 snapshot
204.2　协议分支 document_read
206.2　协议分支 member_avatar
220.2　协议分支 greet
222.2　协议分支 settings
237.2　协议分支 session_model
242.2　协议分支 configure
261.2　协议分支 human_reply
270.2　协议分支 send
275.2　协议分支 retry_chat
284.2　协议分支 cancel
286.2　协议分支 compact
303.2　协议分支 image
310.1　实现 conversationToolImage　(r AgentRecord, imageID string) (any, error)
335.1　实现 conversationCreate　(ctx context.Context, m *AgentManager, raw json.RawMessage) (AgentRecord, error)
378.1　实现 conversationPromptHash　(text string) string
385.1　实现 conversationTextProjection　(messages []Message) []Message
398.1　实现 loadConversationPrompt　(config, id, original string) (string, error)
477.1　实现 configureConversation　(id string, revision int, model, title string, prompt *string, expectedHash string) (any, error)
556.1　实现 conversationSearchSettings　(selected *Settings) *Settings
560.1　实现 conversationImageSettings　(selected *Settings) *Settings
566.1　实现 conversationHelper　(selected *Settings, supports func(*Settings) bool, fallback *Settings) *Settings
594.1　实现 conversationTools　(ctx context.Context, job *agentJob, selected *Settings) context.Context
602.1　实现 conversationSnapshot　(r AgentRecord, since int64, before int) (any, error)
665.1　实现 conversationMessages　(r AgentRecord, before int) ([]map[string]any, int, error)
```

## conversation_avatar.go

`核心/OS/Core/conversation_avatar.go`

产品与共享层 · 符号清单

```text
32.1　实现 cleanContactAvatarRotation　(raw json.RawMessage) (json.RawMessage, error)
59.2　协议分支 custom
78.1　实现 contactAvatarRevision　(c conversationContact) int
83.1　实现 occupiedAvatarIDs　(self string) []string
84.1　实现 preference　struct
121.1　实现 initializeContactAvatar　(c *conversationContact) (bool, error)
128.1　实现 initializeAvatarInBatch　(c *conversationContact, used *[]string) (bool, error)
```

## conversation_builtin.go

`核心/OS/Core/conversation_builtin.go`

产品与共享层 · 符号清单

```text
33.1　实现 builtinContactID　(name string) string
40.1　实现 ensureBuiltinContacts　() error
83.1　实现 builtinProfile　struct
90.1　实现 builtinProfile　(c conversationContact) builtinProfile
143.1　实现 defaultMotherModel　() string
150.1　实现 builtinModel　(c conversationContact, overrides ...string) (string, error)
177.1　实现 builtinTools　(c conversationContact) []string
202.1　实现 checkConversationAuthority　(r AgentRecord) error
242.1　实现 currentConversationToolAllowed　(admitted AgentRecord, name string) bool
288.1　实现 conversationPrompt　(r AgentRecord) (string, error)
294.2　协议分支 eyra
305.2　协议分支 cota
307.2　协议分支 vaya
313.1　实现 resolveConversationSpec　(r AgentRecord) (AgentSpec, error)
401.1　实现 newBuiltinSession　(ctx context.Context, c conversationContact, request string) (map[string]any, error)
420.1　实现 contactSessionTemplate　(c conversationContact, sessions []AgentRecord) (AgentRecord, error)
```

## conversation_chat_page.go

`核心/OS/Core/conversation_chat_page.go`

产品与共享层 · 符号清单

```text
20.1　实现 chatPageCursor　struct
27.1　实现 addRound　(seq int64, from string)
38.1　实现 conversationChatPage　(raw json.RawMessage) (any, error)
```

## conversation_compaction.go

`核心/OS/Core/conversation_compaction.go`

产品与共享层 · 符号清单

```text
24.1　实现 conversationCompaction　struct
35.1　实现 cloneConversationCompaction　(v *conversationCompaction) *conversationCompaction
44.1　实现 conversationCompactionPending　(v *conversationCompaction) bool
48.1　实现 validateConversationCompactions　(r AgentRecord) error
57.3　协议分支 scheduled
74.1　实现 conversationCompactionStatus　(id, request string) (any, error)
87.1　实现 requestConversationCompaction　(ctx context.Context, id, request, reason, operator string, generation int) (any, error)
164.1　实现 adoptConversationCompaction　(j *agentJob, a *SessionArchive, c *contextCompaction) error
192.1　实现 settleConversationCompaction　(j *agentJob, c *contextCompaction, runErr error, ended bool) error
231.1　实现 conversationMaintenanceDone　(j *agentJob) bool
239.1　实现 finishConversationMaintenance　(j *agentJob, runErr error) bool
276.1　实现 recoverConversationCompaction　(j *agentJob) (bool, error)
```

## conversation_contacts.go

`核心/OS/Core/conversation_contacts.go`

产品与共享层 · 符号清单

```text
43.1　实现 conversationCallerKey　struct
44.1　实现 contactProfileCreateKey　struct
48.1　实现 contactEffects　struct
57.1　实现 conversationContact　struct
85.1　实现 builtinConversationRole　(builtin string) string
87.2　协议分支 eyra
89.2　协议分支 cota
91.2　协议分支 vaya
103.1　实现 conversationPromptID　(r AgentRecord) string
110.1　实现 contactDir　() string
112.1　实现 readBoundedContactSnapshot　(file string, limit int64) ([]byte, error)
142.1　实现 readContact　(id string) (conversationContact, error)
168.1　实现 writeAvatar　(id string, data []byte) error
176.1　实现 writeContact　(c conversationContact) error
193.1　实现 decodeContactAvatar　(raw string) ([]byte, string, error)
227.1　实现 validContactText　(name, description string) error
234.1　实现 contactPatch　struct
266.1　实现 cleanModelParameters　(raw json.RawMessage) (json.RawMessage, error)
325.1　实现 mergeModelParameters　(base, patch json.RawMessage) (json.RawMessage, error)
365.1　实现 validContactWorkdir　(dir string) error
380.1　实现 contactSessionsLocked　() map[string][]AgentRecord
400.1　实现 clipRunes　(text string, limit int) string
410.1　实现 conversationPreview　(from, text, at string) map[string]any
433.1　实现 sessionLast　(r AgentRecord) map[string]any
447.1　实现 inboxPresence　(r AgentRecord) map[string]any
489.1　实现 sessionActivity　(r AgentRecord) string
504.1　实现 activityInstant　(stamp string) time.Time
512.1　实现 contactView　(c conversationContact, sessions []AgentRecord) map[string]any
516.1　实现 contactProjection　(c conversationContact, sessions []AgentRecord, inbox bool) map[string]any
631.1　实现 listContacts　() ([]map[string]any, error)
635.1　实现 contactList　(inbox, includeArchived bool) ([]map[string]any, error)
716.1　实现 conversationListLess　(a, b map[string]any) bool
739.1　实现 liveContact　(id string) (conversationContact, []AgentRecord, error)
766.1　实现 contactOf　(r AgentRecord) (conversationContact, error)
774.1　实现 conversationCaller　(ctx context.Context) string
781.1　实现 contactCall　(ctx context.Context, m *AgentManager, action string, raw json.RawMessage) (any, error)
795.2　协议分支 contacts
797.2　协议分支 contact
820.2　协议分支 contact_avatar
837.2　协议分支 contact_create
839.2　协议分支 contact_update
841.2　协议分支 contact_delete
872.2　协议分支 session_create
906.2　协议分支 session_delete
908.2　协议分支 eyra_session
917.1　实现 newContactSession　(ctx context.Context, c conversationContact, sessions []AgentRecord, request string) (map[string]any, error)
964.1　实现 deleteContactSession　(ctx context.Context, id, request string) (any, error)
1093.1　实现 finishContactCleanup　(ctx context.Context, id string, replacement map[string]any) (any, error)
1147.1　实现 quiesceLinkChild　(ctx context.Context, id string) error
1184.1　实现 eyraSession　(ctx context.Context, m *AgentManager, p contactPatch) (any, error)
1201.1　实现 validContactRing　(value string) bool
1205.1　实现 cleanContactEffects　(raw json.RawMessage) (*contactEffects, bool, error)
1243.3　协议分支 status_animation
1245.3　协议分支 thinking_animation
1247.3　协议分支 spread_animation
1249.3　协议分支 work_animation
1251.3　协议分支 name_animation
1253.3　协议分支 inner_animation
1263.1　实现 createContact　(ctx context.Context, m *AgentManager, p contactPatch) (any, error)
1383.1　实现 updateContact　(p contactPatch) (any, error)
1674.1　实现 contactSessionProjection　struct
1684.1　实现 captureContactSessionProjection　(j *agentJob) contactSessionProjection
1697.1　实现 restoreContactSessionProjection　(x contactSessionProjection)
1711.1　实现 conversationCapabilities　() []string
1718.1　实现 conversationToolList　(requested []string, group bool) ([]string, error)
1751.1　实现 conversationPermissions　(ctx context.Context) context.Context
1755.1　实现 conversationWorks　(tools []string) bool
1765.1　实现 conversationToolDefinitions　(ctx context.Context, settings *Settings, tools []string) []ToolDefinition
1838.1　实现 conversationDefaults　(spec AgentSpec) *AgentSpec
```

## conversation_greeting.go

`核心/OS/Core/conversation_greeting.go`

产品与共享层 · 符号清单

```text
26.1　实现 conversationGreeting　struct
34.1　实现 greetConversation　(ctx context.Context, id string) (any, error)
```

## conversation_groups.go

`核心/OS/Core/conversation_groups.go`

产品与共享层 · 符号清单

```text
55.1　实现 groupMember　struct
72.1　实现 conversationGroup　struct
94.1　实现 groupMessage　struct
112.1　实现 groupDir　() string
117.1　实现 readGroupSnapshot　(path string) ([]byte, error)
148.1　实现 readGroup　(id string) (*conversationGroup, error)
186.1　实现 coordinatorKey　() string
193.1　实现 coordinatorContact　() string
202.1　实现 groupChangeCoordinator　(g *conversationGroup, contact string, expected *string) error
248.1　实现 writeGroup　(g *conversationGroup) error
274.1　实现 groupLog　struct
287.1　实现 storeGroupLogLocked　(path string, ix *groupLog)
294.1　实现 groupLogPath　(id string) string
298.1　实现 groupIndex　(g *conversationGroup) (*groupLog, error)
394.1　实现 appendGroupMessage　(g *conversationGroup, msg groupMessage) (groupMessage, error)
469.1　实现 groupMessages　(g *conversationGroup, after int64) ([]groupMessage, error)
474.1　实现 groupRange　(g *conversationGroup, after, upto int64) ([]groupMessage, error)
532.1　实现 groupFindRequest　(g *conversationGroup, request string) (groupMessage, bool, error)
552.1　实现 groupNote　(g *conversationGroup, text, request string) error
560.1　实现 member　(key string) *groupMember
573.1　实现 groupNames　(g *conversationGroup) map[string]string
601.1　实现 groupMentions　(text string, names map[string]string, self string, coordinator ...string) []string
602.1　实现 entry　struct
629.1　实现 groupTimestamp　(at string) string
640.1　实现 groupContactTemplate　(c conversationContact, sessions []AgentRecord, scope ...string) (AgentRecord, error)
671.1　实现 groupAvatarSlot　(id string, rev int) string
675.1　实现 stageGroupAvatar　(g *conversationGroup, raw string) error
709.1　实现 createGroup　(ctx context.Context, name string, contacts []string, requestID, hostContact, avatar string) (*conversationGro
843.1　实现 groupPermissions　(ctx context.Context) context.Context
847.1　实现 groupMemberPermissions　(ctx context.Context, scope string, c conversationContact) context.Context
858.1　实现 groupPost　(g *conversationGroup, from, text, kind, chain string, depth int, request string) (groupMessage, error)
862.1　实现 groupPostAttachments　(g *conversationGroup, from, text, kind, chain string, depth int, request string, attachments []ComposerAttach
870.1　实现 groupCommitMessage　(g *conversationGroup, from, text, kind, request string, attachments []ComposerAttachment) (groupMessage, erro
897.2　协议分支 user
899.2　协议分支 eyra
911.1　实现 groupDispatch　(g *conversationGroup, msg groupMessage, chain string, depth int) error
944.1　实现 groupDeliver　(g *conversationGroup, key string, trigger groupMessage, chain string, depth int) error
1061.1　实现 groupAccepted　(g *conversationGroup, key string, generation int) error
1078.1　实现 startGroupWatch　(group, key, session string, generation int)
1094.1　实现 groupResume　(g *conversationGroup, key string) error
1112.1　实现 groupWatch　(group, key, session string, generation int)
1132.1　实现 groupSettle　(g *conversationGroup, key string) error
1215.1　实现 groupFit　(text, name string) string
1228.1　实现 groupTurnWorked　(r AgentRecord) bool
1230.1　实现 groupReconcile　(g *conversationGroup)
1237.1　实现 groupMemberKeys　(g *conversationGroup) []string
1245.1　实现 groupLive　(member groupMember, name string, task bool) map[string]any
1305.1　实现 redactGroupMessages　(messages []groupMessage) []groupMessage
1315.1　实现 groupView　(g *conversationGroup, after, before int64) (map[string]any, error)
1363.1　实现 listGroups　() ([]map[string]any, error)
1367.1　实现 groupList　(inbox bool) ([]map[string]any, error)
1424.1　实现 groupPatch　struct
1445.1　实现 groupCall　(ctx context.Context, m *AgentManager, action string, raw json.RawMessage) (any, error)
1484.2　协议分支 group_avatar
1494.2　协议分支 group
1496.2　协议分支 group_member_retry
1505.2　协议分支 coding_member_retry
1507.2　协议分支 group_post
1523.2　协议分支 group_stop
1542.2　协议分支 group_update
1580.2　协议分支 group_delete
1594.1　实现 groupSetMembers　(ctx context.Context, g *conversationGroup, contacts []string) error
1598.1　实现 resolvedMember　struct
1678.1　实现 groupToolKey　struct
1679.1　实现 groupToolContext　struct
1685.1　实现 GroupToolDefinition　(groups ...string) ToolDefinition
1700.1　实现 executeGroupTool　(ctx context.Context, call ToolCall) ToolboxResult
1770.2　协议分支 post
1784.2　协议分支 read
1807.2　协议分支 members
1824.1　实现 groupTurnDisplay　(text string) string
```

## conversation_history.go

`核心/OS/Core/conversation_history.go`

产品与共享层 · 符号清单

```text
21.1　实现 conversationHistory　(raw json.RawMessage) (any, error)
```

## conversation_link.go

`核心/OS/Core/conversation_link.go`

产品与共享层 · 符号清单

```text
28.1　实现 conversationLinkBinding　= internallink.Binding
29.1　实现 conversationLinkOrigin　= internallink.Origin
30.1　实现 conversationLinkCreateKey　struct
31.1　实现 conversationLinkOriginKey　struct
32.1　实现 conversationLinkCallerKey　struct
33.1　实现 conversationLinkRecoveryKey　struct
34.1　实现 conversationLinkCaller　struct
39.1　实现 linkLogID　(scope string) string
43.1　实现 CoreLinkToolDefinition　() ToolDefinition
47.1　实现 coreLinkDefinition　(mother bool) ToolDefinition
67.1　实现 CoreCollaborationToolDefinition　(mother bool) ToolDefinition
73.1　实现 coreLinkCapable　(r AgentRecord) bool
79.1　实现 linkScope　(r AgentRecord) (scope, lead string, err error)
98.1　实现 linkRoom　(r AgentRecord) (*conversationGroup, error)
130.1　实现 linkMembers　(g *conversationGroup, includeReleased ...bool) []AgentRecord
160.1　实现 linkMember　(g *conversationGroup, id string, includeReleased ...bool) (AgentRecord, error)
169.1　实现 linkDirectory　(g *conversationGroup) (map[string]any, error)
196.1　实现 linkCatalog　(r AgentRecord) string
260.1　实现 conversationLinkView　(r AgentRecord) (map[string]any, error)
264.1　实现 conversationLinkDisplay　(r AgentRecord, includeActivity bool) (map[string]any, error)
369.1　实现 coreLinkCall　(ctx context.Context, caller string, raw json.RawMessage) (any, error)
449.2　协议分支 link_directory
451.2　协议分支 link_invite
497.2　协议分支 link_send
512.2　协议分支 link_read
571.2　协议分支 link_result
584.2　协议分支 link_stop
629.1　实现 linkMessageRequest　(sender, request string) string
633.1　实现 linkPost　(ctx context.Context, g *conversationGroup, from, to AgentRecord, generation int, request, text, brief, kind s
676.1　实现 deliverLinkMessage　(ctx context.Context, g *conversationGroup, msg groupMessage) (any, error)
680.1　实现 deliverLinkMessageAt　(ctx context.Context, g *conversationGroup, msg groupMessage, genOverride int) (any, error)
720.1　实现 validateConversationLinkRecord　(r AgentRecord) error
733.1　实现 linkDescendantLocked　(parent, id string) bool
749.1　实现 conversationOrigin　(ctx context.Context) (conversationLinkOrigin, bool)
756.1　实现 rememberLinkOrigin　(r *AgentRecord, request string, o conversationLinkOrigin)
765.1　实现 settleLink　(r AgentRecord)
776.1　实现 recoverLinkReceipts　()
782.1　实现 settleLinkWithDelivery　(r AgentRecord, deliver bool)
842.1　实现 cleanupLinkRoom　(ctx context.Context, scope string) error
867.1　实现 resumeLinkInbox　(r AgentRecord)
888.1　实现 flushLinkInbox　(g *conversationGroup, id string)
```

## conversation_model.go

`核心/OS/Core/conversation_model.go`

产品与共享层 · 符号清单

```text
16.1　实现 configureSessionModel　(id string, revision int, model string) (any, error)
```

## conversation_project.go

`核心/OS/Core/conversation_project.go`

产品与共享层 · 符号清单

```text
22.1　实现 isConversationToolContext　(ctx context.Context) bool
33.1　实现 conversationProject　(ctx context.Context, id string, raw json.RawMessage) (any, error)
```

## conversation_receipts.go

`核心/OS/Core/conversation_receipts.go`

产品与共享层 · 符号清单

```text
18.1　实现 conversationReceiptRequest　struct
30.1　实现 page　() toolReceiptRequest
37.1　实现 conversationReceipt　(raw json.RawMessage) (any, error)
78.1　实现 conversationReceiptTarget　struct
83.1　实现 receiptRecord　(id string) (AgentRecord, *agentJob, error)
96.1　实现 privateReceiptTarget　(p conversationReceiptRequest) (conversationReceiptTarget, error)
137.1　实现 groupReceiptTarget　(p conversationReceiptRequest) (conversationReceiptTarget, error)
167.1　实现 groupReceipt　(p conversationReceiptRequest) (any, error)
191.1　实现 readSessionReceipt　(id string, p toolReceiptRequest, requireSource bool) (any, error)
254.1　实现 homeReceiptMember　(p toolReceiptRequest, view workspaceReceiptView) (*AgentManager, AgentRecord, error)
272.1　实现 linkMemberReceipt　(p toolReceiptRequest, view workspaceReceiptView) (any, error)
```

## conversation_reports.go

`核心/OS/Core/conversation_reports.go`

产品与共享层 · 符号清单

```text
23.1　实现 conversationReportScope　(id string) (*Workspace, error)
49.1　实现 conversationReports　(id string) ([]WorkspaceDocument, error)
69.1　实现 conversationDocument　(id string, raw json.RawMessage) (any, error)
```

## conversation_results.go

`核心/OS/Core/conversation_results.go`

产品与共享层 · 符号清单

```text
25.1　实现 saveConversationResult　(id string, generation int, text string) error
38.1　实现 conversationResult　(id string, generation int, fallback string) (string, error)
```

## conversation_terminal.go

`核心/OS/Core/conversation_terminal.go`

产品与共享层 · 符号清单

```text
21.1　实现 conversationTerminal　(raw json.RawMessage) (any, error)
70.2　协议分支 terminal
```

## conversation_usage.go

`核心/OS/Core/conversation_usage.go`

产品与共享层 · 符号清单

```text
19.1　实现 conversationUsageScope　(r AgentRecord) string
30.1　实现 conversationUsage　(id string, all bool) map[string]any
34.1　实现 conversationUsageSince　(id string, all bool, since time.Time) map[string]any
```

## dynamic_prompt.go

`核心/OS/Core/dynamic_prompt.go`

产品与共享层 · 符号清单

```text
30.1　实现 dynamicPromptEntry　struct
43.1　实现 dynamicPromptSnapshot　struct
52.1　实现 dynamicPromptFileState　struct
58.1　实现 legacyDynamicPromptPath　() string
65.1　实现 validateDynamicPromptEntry　(e dynamicPromptEntry) error
90.1　实现 cloneDynamicEntries　(in []dynamicPromptEntry) []dynamicPromptEntry
96.1　实现 normalizeDynamicState　(state *dynamicPromptFileState) error
140.1　实现 readDynamicPrompts　(path string) (dynamicPromptFileState, error)
163.1　实现 saveDynamicPrompts　(state *dynamicPromptFileState) error
193.1　实现 dynamicPromptView　(state dynamicPromptFileState) map[string]any
203.1　实现 dynamicPromptVersion　(args map[string]any, key string) (int64, error)
224.1　实现 dynamicPromptCall　(args map[string]any) (map[string]any, error)
301.2　协议分支 upsert
356.2　协议分支 remove
374.2　协议分支 restore
422.1　实现 dynamicPromptContext　() (Message, bool)
```

## dynamic_prompt_profile.go

`核心/OS/Core/dynamic_prompt_profile.go`

产品与共享层 · 符号清单

```text
15.1　实现 sharedDynamicPrompts　() bool
19.1　实现 dynamicPromptPath　() string
26.1　实现 dynamicProfileKey　() string
43.1　实现 lockDynamicPrompts　() (func(), error)
64.1　实现 dynamicVisibleState　(state dynamicPromptFileState, session string) dynamicPromptFileState
81.1　实现 loadDynamicPromptContextState　() (dynamicPromptFileState, error)
102.1　实现 loadDynamicPrompts　() (dynamicPromptFileState, error)
125.1　实现 prior　struct
207.1　实现 migratedDynamicPromptCandidates　() []string
```

## agent.go

`核心/OS/Core/extensionhost/agent.go`

产品与共享层 · 符号清单

```text
21.1　实现 Agent　(p *modules.Package) (agent.Package, error)
```

## desktop.go

`核心/OS/Core/extensionhost/desktop.go`

产品与共享层 · 符号清单

```text
30.1　实现 Desktop　() modules.Host
36.1　实现 New　(root string, host modules.Host) *modules.Manager
46.3　协议分支 context
49.3　协议分支 api
55.3　协议分支 agent
58.3　协议分支 workbox
61.3　协议分支 tool
64.3　协议分支 halo
70.3　协议分支 theme
79.3　协议分支 program
122.1　实现 Context　(p *modules.Package) (packaged.Definition, error)
139.1　实现 Tool　(p *modules.Package) (tool.PackageTool, error)
177.1　实现 nativeTool　(p *modules.Package) (tool.PackageTool, error)
```

## legacy.go

`核心/OS/Core/extensionhost/legacy.go`

产品与共享层 · 符号清单

```text
25.1　实现 isUNCSource　(source string) bool
40.1　实现 hasDotSegment　(raw string) bool
49.1　实现 validateOrdinaryLegacySource　(source string) (string, os.FileInfo, error)
85.1　实现 loadSource　(ctx context.Context, source string) (*modules.Package, error)
```

## official.go

`核心/OS/Core/extensionhost/official.go`

产品与共享层 · 符号清单

```text
26.1　实现 OfficialPackages　() ([]*modules.Package, error)
168.1　实现 officialDigests　() (map[string][]string, error)
```

## workbox.go

`核心/OS/Core/extensionhost/workbox.go`

产品与共享层 · 符号清单

```text
20.1　实现 Workbox　(p *modules.Package) (workbox.Package, error)
```

## eyra_context.go

`核心/OS/Core/eyra_context.go`

产品与共享层 · 符号清单

```text
15.1　实现 eyraHistoryView　struct
21.1　实现 archiveCut　(n int) int
34.1　实现 eyraExecutionNames　(reply *Message)
49.1　实现 eyraEphemeral　(name string) bool
51.2　协议分支 aieyra_situation
57.1　实现 forArchive　(home bool) runtimeContextUpdate
64.1　实现 eyraHistory　(history []Message, home bool, provider string) eyraHistoryView
70.1　实现 eyraSnapshotRead　(args map[string]json.RawMessage) bool
72.2　协议分支 list
74.2　协议分支 call
80.3　协议分支 programs.catalog
89.1　实现 eyraDialogueHistory　(history []Message, home bool, provider string, retainObservations bool) eyraHistoryView
115.5　协议分支 use_toolbox
155.1　实现 eyraNativeNames　(m Message, names map[string]string)
190.1　实现 eyraResultText　(name, action, content, receiptKey string) string
203.2　协议分支 use_toolbox
213.2　协议分支 edit_dynamic_prompt
215.2　协议分支 use_center
230.1　实现 eyraInstruction　(text string) string
243.1　实现 eyraContextUpdate　(home, appendOnly bool, history, observations []Message) runtimeContextUpdate
251.3　协议分支 aieyra_dynamic_prompt
253.3　协议分支 aieyra_toolbox_catalogue
255.3　协议分支 aieyra_toolbox_open
257.3　协议分支 aieyra_background_sessions
259.3　协议分支 aieyra_clock
261.3　协议分支 aieyra_situation
270.1　实现 deepSeekAppendOnly　(settings *Settings) bool
280.1　实现 prefixAppendOnly　(settings *Settings) bool
306.1　实现 eyraSplitFrozenObservations　(observations []Message) (frozen, tail []Message)
309.3　协议分支 aieyra_shell_runtime
318.3　协议分支 aieyra_shell_runtime
320.3　协议分支 user_display_profile
322.3　协议分支 pac_memory
324.3　协议分支 station_reference
326.3　协议分支 capability_reference
328.3　协议分支 matrix_home_navigation
330.3　协议分支 core_link_catalog
```

## eyra_journal.go

`核心/OS/Core/eyra_journal.go`

产品与共享层 · 符号清单

```text
13.1　实现 eyraJournal　(ctx context.Context, raw json.RawMessage) (any, error)
38.2　协议分支 status
44.2　协议分支 surface
46.2　协议分支 calendar
48.2　协议分支 packet
50.2　协议分支 roots
66.2　协议分支 lookup
71.2　协议分支 read
73.2　协议分支 prepare
75.2　协议分支 update
97.3　协议分支 preference
113.2　协议分支 record
130.3　协议分支 preference
131.3　协议分支 diary
146.1　实现 exclusivePACCall　(calls []ToolCall) bool
165.1　实现 pacMaintenanceHint　(ctx context.Context, snap pacSnapshot) string
189.1　实现 journalPreparationOnly　(messages []Message) bool
```

## eyra_office.go

`核心/OS/Core/eyra_office.go`

产品与共享层 · 符号清单

```text
15.1　实现 eyraOfficeTools　() []string
19.1　实现 matchesTool　(query string, fields ...string) bool
32.1　实现 matrixProgram　struct
42.1　实现 matrixPrograms　(routes []string, query string) []matrixProgram
47.3　协议分支 iris
52.3　协议分支 workstation
54.3　协议分支 executor
56.3　协议分支 link
75.1　实现 matrixService　(ctx context.Context, name string, raw json.RawMessage) (any, error)
85.2　协议分支 members
87.2　协议分支 journal
89.2　协议分支 programs
95.1　实现 eyraPrograms　(ctx context.Context, raw json.RawMessage) (any, error)
106.2　协议分支 catalog
108.2　协议分支 modules
109.2　协议分支 open
142.1　实现 eyraContactIntentKey　struct
144.1　实现 eyraMembers　(ctx context.Context, raw json.RawMessage) (any, error)
157.2　协议分支 contacts
158.2　协议分支 contact_create
171.4　协议分支 none
176.4　协议分支 custom
```

## eyra_tools.go

`核心/OS/Core/eyra_tools.go`

产品与共享层 · 符号清单

```text
20.1　实现 eyraInternalName　(name string) string
29.1　实现 eyraGrantNames　(args map[string]json.RawMessage)
50.1　实现 eyraPublicName　(call ToolCall) string
64.1　实现 eyraToolDefinitions　(definitions []ToolDefinition, specialist bool)
68.3　协议分支 apply_patch
70.3　协议分支 terminal
72.3　协议分支 view_image
74.3　协议分支 agents
92.3　协议分支 core_link
102.3　协议分支 memory
107.3　协议分支 toolbox
109.3　协议分支 update_plan
111.3　协议分支 community
113.3　协议分支 report
124.1　实现 eyraDelegatedWork　(ctx context.Context, m agentManagerContext, args map[string]json.RawMessage, action string) (any, error)
```

## feature_stage.go

`核心/OS/Core/feature_stage.go`

产品与共享层 · 符号清单

```text
20.1　实现 ReleaseStage　struct
31.1　实现 CurrentReleaseStage　() ReleaseStage
49.1　实现 FirstRingOnly　() bool
53.1　实现 firstRingWorkTools　() []string
61.1　实现 IsFirstRingCoreTool　(name string) bool
63.2　协议分支 work_computer
71.1　实现 stageToolAllowed　(name string) bool
107.1　实现 toolboxCapabilityEnabled　(name string) bool
```

## goal_completion.go

`核心/OS/Core/goal_completion.go`

产品与共享层 · 符号清单

```text
15.1　实现 goalCompletionBoundary　(plan *PlanEngine) string
```

## handover_minimum.go

`核心/OS/Core/handover_minimum.go`

产品与共享层 · 符号清单

```text
22.1　实现 constraintExcerpts　(text string, limit, span int) []string
48.1　实现 handoverRef　struct
60.1　实现 canvasExcerpt　(text string) (string, []handoverRef)
92.1　实现 handoverText　(value any) string
100.1　实现 typedHistoryFact　(row Message) (string, []map[string]any)
117.1　实现 minimumSize　struct
125.1　实现 switchMinimum　(history []Message) []Message
127.1　实现 minimumDialogue　(history []Message, size minimumSize) []Message
206.4　协议分支 completed
248.1　实现 fitHandover　(history []Message, limit int, assemble func([]Message) []Message, measure func([]Message) int) ([]Message, in
264.1　实现 insertSealedReceipt　(request []Message, dynamicCount int, receipt Message) []Message
```

## history_display.go

`核心/OS/Core/history_display.go`

产品与共享层 · 符号清单

```text
29.1　实现 historyAttachmentManifest　(text string) (int, []ComposerAttachment, bool)
65.1　实现 historyImageAttachments　(text string) []ComposerAttachment
84.1　实现 historyUserDisplay　(text string) (string, bool)
93.1　实现 attachmentDisplay　(text string) (string, bool)
116.1　实现 historyAssistantDisplay　(text string) (string, bool)
126.1　实现 changesDisplay　(m workspaceMessage) (string, bool)
166.1　实现 artifactNoteRow　(session string, pos int, m workspaceMessage) transcriptRow
179.1　实现 artifactNoteFiles　(role, name, content string) ([]WorkspaceArtifact, bool)
```

## app.go

`核心/OS/Core/host/app.go`

产品与共享层 · 符号清单

```text
41.1　实现 BuildProvenance　() map[string]string
55.1　实现 LoadSettings　(explicit string) (*agent.Settings, error)
76.1　实现 DefaultConfigPath　() (string, error)
92.1　实现 LoadChatSettings　(explicit string) (*agent.Settings, error)
112.1　实现 ConfigCandidates　() []string
127.1　实现 ApplyModelOverride　(s *agent.Settings, model string) error
142.1　实现 PrintModels　()
162.1　实现 LoadPrompts　(s *agent.Settings) (agent.PromptStatus, error)
181.1　实现 ShowPrompt　(s *agent.Settings)
206.1　实现 PrintPrompts　(s *agent.Settings) error
239.1　实现 RunOnce　(s *agent.Settings, prompt string, reasoningToStderr bool) error
323.1　实现 loadResolvedSettings　(file string) (*agent.Settings, error)
```

## browser_secret_other.go

`核心/OS/Core/host/browser_secret_other.go`

产品与共享层 · 符号清单

```text
19.1　实现 runBrowserSecretWorker　(bool, io.Reader, io.Writer) error
```

## browser_secret_windows.go

`核心/OS/Core/host/browser_secret_windows.go`

产品与共享层 · 符号清单

```text
20.1　实现 runBrowserSecretWorker　(seal bool, in io.Reader, out io.Writer) error
```

## control_other.go

`核心/OS/Core/host/control_other.go`

产品与共享层 · 符号清单

```text
17.1　实现 LaunchControlGUI　() error
```

## control_windows.go

`核心/OS/Core/host/control_windows.go`

产品与共享层 · 符号清单

```text
17.1　实现 LaunchControlGUI　() error
```

## desktop_bootstrap.go

`核心/OS/Core/host/desktop_bootstrap.go`

产品与共享层 · 符号清单

```text
23.1　实现 RunDesktopMaintenance　(args []string) (bool, error)
60.1　实现 RunDesktopWorker　(args []string, in io.Reader, out io.Writer) (bool, error)
69.2　协议分支 -browser-secret-seal
71.2　协议分支 -browser-secret-open
80.1　实现 OpenDesktopSettings　(config, promptDir string) (*agent.Settings, func(), error)
```

## install_windows.go

`核心/OS/Core/host/install_windows.go`

产品与共享层 · 符号清单

```text
38.1　实现 isUNCInstallPath　(p string) bool
42.1　实现 validateArchivePath　(value string) (string, error)
67.1　实现 writeSyncedFile　(path string, data []byte, perm os.FileMode) error
86.1　实现 installerManifest　struct
94.1　实现 InstallProgress　struct
105.1　实现 installerManifestFrom　(archive *zip.ReadCloser, public []byte, version string, sequence int) (installerManifest, []byte, error)
145.1　实现 installDirectory　(value string) (string, error)
183.1　实现 emptyInstallRoot　(root string) error
197.1　实现 containsInstallPath　(root, name string) bool
203.1　实现 installStageParent　(parent string) (string, error)
215.1　实现 installerEntries　(archive *zip.ReadCloser, manifest installerManifest) (int64, error)
243.1　实现 extractInstallFile　(entry *zip.File, target string, want updateFile, buffer []byte, account func(int) error) error
298.1　实现 InstallWindows　(ctx context.Context, archivePath string, public []byte, version string, sequence int, root, data string, shor
445.1　实现 installShortcuts　(root, desktop string) error
```

## managed_update.go

`核心/OS/Core/host/managed_update.go`

产品与共享层 · 符号清单

```text
40.1　实现 updateFile　struct
44.1　实现 updatePlan　struct
68.1　实现 hasUpdateControlChar　(s string) bool
77.1　实现 isUnsafeUpdatePath　(p string) bool
83.1　实现 isReservedUpdateDeviceName　(segment string) bool
101.1　实现 isReparseOrLink　(info os.FileInfo) bool
105.1　实现 readUpdateJSONFile　(file string, maxBytes int64, tooLargeMsg string) ([]byte, error)
138.1　实现 updatePath　(root, name string) (string, error)
155.3　协议分支 data
159.3　协议分支 config.json
193.1　实现 updateDigest　(file string) (updateFile, error)
198.1　实现 inspectUpdateFile　(file string) (updateFile, os.FileInfo, error)
229.1　实现 checkUpdateFiles　(root string, files map[string]updateFile) error
232.1　实现 inspectUpdateFiles　(root string, files map[string]updateFile, seen map[string]os.FileInfo) error
251.1　实现 checkUpdateTarget　(target string, before os.FileInfo) error
263.1　实现 updateSnapshot　struct
270.1　实现 verifyUpdateTarget　(target string, before updateSnapshot) error
280.1　实现 removeUpdateFile　(target string, before updateSnapshot) error
286.1　实现 writeUpdateJSON　(file string, value any) error
341.1　实现 copyUpdateFile　(source, target string, want updateFile, before updateSnapshot) error
402.1　实现 loadUpdatePlan　(file string) (updatePlan, error)
449.1　实现 updateNames　(p updatePlan) []string
465.1　实现 previousChangedFiles　(p updatePlan) map[string]updateFile
475.1　实现 checkUpdateHandoff　(p updatePlan) error
485.1　实现 prepareUpdateBackup　(p *updatePlan, planFile string) error
545.1　实现 updateBackupDir　(p *updatePlan, planFile string) string
551.1　实现 applyUpdateFiles　(p *updatePlan, planFile string) error
620.1　实现 rollbackUpdate　(p *updatePlan, planFile string) error
688.1　实现 updateReceipt　(p updatePlan) error
695.1　实现 finishUpdate　(p updatePlan, marker string) error
704.1　实现 recoverTerminalUpdate　(p updatePlan, planFile, marker string) error
738.1　实现 cleanUpdateEnv　(root string) []string
742.1　实现 filterUpdateEnv　(environ []string, root string) []string
772.1　实现 assertRegularUpdateExecutable　(path string) error
785.1　实现 launchUpdated　(p updatePlan, health string) (*exec.Cmd, error)
800.1　实现 RunManagedUpdate　(planFile string, parent int) error
868.1　实现 waitUpdatedHealth　(p updatePlan) error
921.1　实现 ProbeManagedUpdate　(root string) error
970.1　实现 RecoverManagedUpdate　(root string) (bool, error)
1006.1　实现 startUpdateRecovery　(command *exec.Cmd, timeout time.Duration) error
1048.1　实现 recoverPendingUpdate　(marker string) (string, error)
1096.1　实现 RecoverUpdatePlan　(file string, parent int) error
```

## managed_update_other.go

`核心/OS/Core/host/managed_update_other.go`

产品与共享层 · 符号清单

```text
22.1　实现 hideUpdateProcess　(command *exec.Cmd)
23.1　实现 rejectUpdateHardlink　(file string) error
42.1　实现 claimUpdateStore　(store string) (func(), error)
43.1　实现 waitUpdateParent　(pid int, planFile string) (func(time.Duration) error, func(), error)
```

## managed_update_windows.go

`核心/OS/Core/host/managed_update_windows.go`

产品与共享层 · 符号清单

```text
32.1　实现 hideUpdateProcess　(command *exec.Cmd)
35.1　实现 rejectUpdateHardlink　(file string) error
61.1　实现 claimUpdateStore　(store string) (func(), error)
98.1　实现 waitUpdateParent　(pid int, planFile string) (func(time.Duration) error, func(), error)
```

## win.go

`核心/OS/Core/host/win.go`

产品与共享层 · 符号清单

```text
43.1　实现 ElectronDir　() (string, error)
62.1　实现 readBoundedSmallRegularFile　(path string, maxBytes int64) ([]byte, error)
83.1　实现 findElectron　(cfgDir string) (string, error)
115.1　实现 isSafeElectronName　(name string) bool
137.1　实现 LaunchConfigGUI　(configPath string) error
193.1　实现 EnsureConsoleUTF8　()
207.1　实现 AttachParentConsole　()
235.1　实现 EnsureChatConsole　() error
250.1　实现 filterConfigGUIEnv　(environ []string) []string
262.1　实现 filterStartupErrorEnv　(environ []string, message string) []string
278.1　实现 ReportStartupError　(err error)
306.1　实现 handleUsable　(f *os.File) bool
315.1　实现 PrepareTerminalConsole　() (func(), error)
```

## win_other.go

`核心/OS/Core/host/win_other.go`

产品与共享层 · 符号清单

```text
27.1　实现 ElectronDir　() (string, error)
32.1　实现 LaunchConfigGUI　(string) error
37.1　实现 AttachParentConsole　()
40.1　实现 EnsureConsoleUTF8　()
42.1　实现 EnsureChatConsole　() error
44.1　实现 ReportStartupError　(err error)
46.1　实现 PrepareTerminalConsole　() (func(), error)
```

## host_plugins.go

`核心/OS/Core/host_plugins.go`

产品与共享层 · 符号清单

```text
20.1　实现 LinkToolDefinition　() ToolDefinition
27.1　实现 hostPluginTool　(ctx context.Context, name string, raw json.RawMessage) (json.RawMessage, error)
84.1　实现 capabilityRow　struct
92.1　实现 capabilityReference　() string
```

## image_batch_actions.go

`核心/OS/Core/image_batch_actions.go`

产品与共享层 · 符号清单

```text
25.1　实现 listImageBatches　(dir string, offset, limit int) (imageGenResult, error)
31.1　实现 file　struct
64.1　实现 imageRecoveryOrigin　(config string, b *imageBatch, input imageBatchInput) string
80.1　实现 recoverImageBatch　(ctx context.Context, config, dir, file string, b *imageBatch, offset, limit int) (imageGenResult, error)
```

## image_batch_lock_unix.go

`核心/OS/Core/image_batch_lock_unix.go`

产品与共享层 · 符号清单

```text
19.1　实现 lockImageBatch　(file *os.File) error
```

## image_batch_lock_windows.go

`核心/OS/Core/image_batch_lock_windows.go`

产品与共享层 · 符号清单

```text
18.1　实现 lockImageBatch　(file *os.File) error
```

## image_batches.go

`核心/OS/Core/image_batches.go`

产品与共享层 · 符号清单

```text
34.1　实现 imageBatchArgs　struct
46.1　实现 imageBatch　struct
63.1　实现 imageRequestIdentityKey　struct
64.1　实现 imagePaidResponseKey　struct
65.1　实现 imageExpectedRouteKey　struct
67.1　实现 imageChoiceFingerprint　(choice imageGenChoice) string
76.1　实现 imageBatchToken　() string
83.1　实现 saveImageBatch　(file string, batch *imageBatch) error
94.1　实现 readBoundedSnapshotFile　(file string, maxBytes int64) ([]byte, error)
116.1　实现 loadImageBatch　(file string) (*imageBatch, error)
135.1　实现 normalizeImageBatchInput　(config string, in imageBatchInput, choice imageGenChoice) (imageBatchInput, map[string]string, string, error)
207.1　实现 runImageGen　(ctx context.Context, config string, raw json.RawMessage) (imageGenResult, error)
623.1　实现 summarizeImageBatch　(b *imageBatch, offset, limit int) imageGenResult
```

## image_catalog.go

`核心/OS/Core/image_catalog.go`

产品与共享层 · 符号清单

```text
23.1　实现 readGeneratedIndex　(dir string) (generatedIndex, error)
```

## image_contracts.go

`核心/OS/Core/image_contracts.go`

产品与共享层 · 符号清单

```text
18.1　实现 imageGenRequest　= protocol.ImageRequest
19.1　实现 imageEditInput　= protocol.ImageEditInput
20.1　实现 imageGenError　= protocol.ImageProviderError
21.1　实现 imageGenFunc　func(context.Context, imageGenRequest) ([]byte, error)
26.1　实现 generatedImage　= imagecontract.Image
27.1　实现 imageGenFailure　= imagecontract.Failure
28.1　实现 imageGenResult　= imagecontract.Result
29.1　实现 imageBatchInput　= imagecontract.BatchInput
30.1　实现 imageBatchItem　= imagecontract.BatchItem
31.1　实现 imageBatchSummary　= imagecontract.BatchSummary
```

## image_generation.go

`核心/OS/Core/image_generation.go`

产品与共享层 · 符号清单

```text
31.1　实现 imageGenTaskKey　struct
33.1　实现 ImageGenToolDefinition　() ToolDefinition
34.1　实现 readEditInput　(path string) (imageEditInput, error)
50.1　实现 inspectGeneratedImage　(data []byte) (string, error)
52.1　实现 generatedIndex　struct
59.1　实现 imageIndexLock　(dir string) *sync.Mutex
67.1　实现 readLegacyGeneratedIndex　(dir string) (generatedIndex, error)
82.1　实现 saveGeneratedImage　(dir string, data []byte, item generatedImage) (generatedImage, error)
134.1　实现 runImageGenImmediate　(ctx context.Context, config string, input imageBatchInput) (imageGenResult, error)
```

## image_tool.go

`核心/OS/Core/image_tool.go`

产品与共享层 · 符号清单

```text
35.1　实现 ImageRequest　= viewcontract.Request
36.1　实现 ImageResult　viewcontract.Result
38.1　实现 toolImageInterpreterKey　struct
39.1　实现 toolImageObservation　struct
43.1　实现 toolImageInterpreter　func(context.Context, ImageAttachment, string) (toolImageObservation, error)
45.1　实现 SupportsToolImages　(s *Settings) bool
49.1　实现 toolImagesKey　struct
51.1　实现 WithToolImages　(ctx context.Context, enabled bool) context.Context
55.1　实现 ImageToolDefinition　() ToolDefinition
61.1　实现 viewImage　(ctx context.Context, call ToolCall) (ImageResult, []ImageAttachment)
184.1　实现 imageTools　(ctx context.Context, job *agentJob, selected *Settings, turn *agentVisionTurn) context.Context
212.1　实现 imageToolAvailable　(selected *Settings) bool
219.1　实现 localImageObservation　(ctx context.Context, image ImageAttachment, _ string) (toolImageObservation, error)
243.1　实现 imageLabel　(i int, a ImageAttachment) string
253.1　实现 readRequestImage　(a ImageAttachment, remaining *int) request.Image
292.1　实现 toolImage　(id string) (map[string]any, error)
315.1　实现 imageResultFromCall　(call ToolCall) ImageResult
```

## image_usage.go

`核心/OS/Core/image_usage.go`

产品与共享层 · 符号清单

```text
20.1　实现 imageUsageObserverKey　struct
21.1　实现 imageUsageWriterKey　struct
22.1　实现 imageUsageOwnerKey　struct
23.1　实现 imageUsageRecoveryKey　struct
25.1　实现 parseImageUsage　(raw json.RawMessage) *AgentUsage
33.1　实现 observeImageUsage　(ctx context.Context, usage *AgentUsage) error
43.1　实现 recordImageUsage　(job *agentJob, generation int, usage AgentUsage) error
82.1　实现 recoverImageUsage　(owner string, usage AgentUsage) error
124.1　实现 recoverImageUsage　(ctx context.Context, batch *imageBatch, originalOwner string, usage AgentUsage, previousError string) string
151.1　实现 imageUsageRows　(rows []AgentUsage) []AgentUsage
```

## inline_thinking.go

`核心/OS/Core/inline_thinking.go`

产品与共享层 · 符号清单

```text
20.1　实现 inlineThinking　struct
27.1　实现 asciiLower　(text string) string
37.1　实现 feed　(text string, final bool, emit func(Event) error) error
104.1　实现 normalizeInlineThinking　(m *Message) *Message
129.1　实现 inlineThinkingEvents　(send func(Event) error) func(Event) error
203.1　实现 inlineThinkingStream　(ctx context.Context, input <-chan Event) <-chan Event
```

## lease.go

`核心/OS/Core/internal/osowner/lease.go`

产品与共享层 · 符号清单

```text
30.1　实现 Open　() (int, string, func(), error)
88.1　实现 Environment　(base []string, port int, token string) []string
```

## file.go

`核心/OS/Core/internal/privatefile/file.go`

产品与共享层 · 符号清单

```text
20.1　实现 Write　(path string, data []byte) error
24.1　实现 CreateExclusive　(path string, mode fs.FileMode) (*os.File, error)
29.1　实现 RenameExclusive　(src, dst string) error
35.1　实现 WriteExclusive　(path string, data []byte) error
39.1　实现 write　(path string, data []byte, replace func(string, string) error) error
```

## file_unix.go

`核心/OS/Core/internal/privatefile/file_unix.go`

产品与共享层 · 符号清单

```text
20.1　实现 winExtendedPath　(p string) string
22.1　实现 createTemp　(dir string) (*os.File, error)
27.1　实现 createExclusive　(name string, mode fs.FileMode) (*os.File, error)
35.1　实现 renameExclusive　(src, dst string) error
```

## file_windows.go

`核心/OS/Core/internal/privatefile/file_windows.go`

产品与共享层 · 符号清单

```text
26.1　实现 winExtendedPath　(p string) string
37.1　实现 privateDescriptor　() (*windows.SECURITY_DESCRIPTOR, error)
65.1　实现 createTemp　(dir string) (*os.File, error)
101.1　实现 createExclusive　(name string, _ fs.FileMode) (*os.File, error)
137.1　实现 renameExclusive　(src, dst string) error
```

## snapshot.go

`核心/OS/Core/internal/privatefile/snapshot.go`

产品与共享层 · 符号清单

```text
22.1　实现 WriteSnapshot　(path string, data []byte) error
```

## snapshot_other.go

`核心/OS/Core/internal/privatefile/snapshot_other.go`

产品与共享层 · 符号清单

```text
23.1　实现 OpenSnapshot　(path string) (*os.File, error)
```

## snapshot_windows.go

`核心/OS/Core/internal/privatefile/snapshot_windows.go`

产品与共享层 · 符号清单

```text
26.1　实现 OpenSnapshot　(path string) (*os.File, error)
```

## temporary.go

`核心/OS/Core/internal/privatefile/temporary.go`

产品与共享层 · 符号清单

```text
16.1　实现 CreateTemporary　(dir string) (*os.File, error)
```

## iris_vision.go

`核心/OS/Core/iris_vision.go`

产品与共享层 · 符号清单

```text
33.1　实现 visionRouteKey　[sha256.Size]byte
34.1　实现 visionResult　struct
40.1　实现 astraModel　() bool
45.2　协议分支 gpt-6-astra
51.1　实现 probeVisionRoute　() visionRouteKey
70.1　实现 visionAuthorized　() bool
76.1　实现 irisCanView　(ctx context.Context, manager *AgentManager, s *Settings, q *irisTurn, requested bool) (bool, error)
131.1　实现 verifySelectedVision　(ctx context.Context, s *Settings, key visionRouteKey, session string, job *agentJob) (bool, error)
154.1　实现 visionCheck　(ctx context.Context, key visionRouteKey, check func() bool) bool
194.1　实现 visionChallenge　() ([]byte, string, error)
214.1　实现 visionProbe　(parent context.Context, selected *Settings, key visionRouteKey, session string, job *agentJob) bool
```

## known_models.go

`核心/OS/Core/known_models.go`

产品与共享层 · 符号清单

```text
18.1　实现 upgradeKnownProfile　(p *APIProfile)
49.2　协议分支 gpt-6.3-astra
62.2　协议分支 gpt-6-astra
64.2　协议分支 gpt-6-sol
102.1　实现 enrichNativeThinking　(p *APIProfile, model ModelCatalogEntry)
124.3　协议分支 effort
128.3　协议分支 toggle
132.3　协议分支 budget_tokens
```

## legacy_file_history.go

`核心/OS/Core/legacy_file_history.go`

产品与共享层 · 符号清单

```text
19.1　实现 legacyFileRequest　struct
28.1　实现 legacyFileLine　struct
34.1　实现 legacyFileMatch　struct
42.1　实现 LegacyFileResult　struct
70.1　实现 IsLegacyFileTool　(name string) bool
74.1　实现 LegacyFilePreview　(call ToolCall) LegacyFileResult
83.2　协议分支 read_file
85.2　协议分支 search_text
95.1　实现 Display　() ShellResult
133.1　实现 legacyFileDefault　(n, fallback int) int
```

## link_public.go

`核心/OS/Core/link_public.go`

产品与共享层 · 符号清单

```text
12.1　实现 publicSeatText　(value string, secrets []string) string
19.1　实现 publicSeatBrief　(msg groupMessage, secrets []string) string
```

## lino_development.go

`核心/OS/Core/lino_development.go`

产品与共享层 · 符号清单

```text
20.1　实现 linoRunKey　struct
24.1　实现 withLinoTask　(ctx context.Context) (context.Context, func())
51.1　实现 linoOfficeGrants　(c conversationContact) []string
63.1　实现 linoAccess　(ctx context.Context) (conversationContact, *linoTask)
84.1　实现 linoSelected　(c conversationContact, name string) bool
88.1　实现 linoAllowed　(ctx context.Context, name string) bool
93.1　实现 linoSchema　(name, desc string, props map[string]any, required ...string) ToolDefinition
101.1　实现 linoTools　() []ToolDefinition
122.3　协议分支 grep_search
124.3　协议分支 read_file
139.1　实现 linoRequest　(ctx context.Context, prefix, obs []Message, defs []ToolDefinition) ([]Message, []Message, []ToolDefinition)
146.3　协议分支 core_link_catalog
181.1　实现 linoQuery　(raw string) (json.RawMessage, error)
191.2　协议分支 pulse
195.2　协议分支 review
199.2　协议分支 recall
210.1　实现 linoReceipt　(ctx context.Context, shell *ShellManager, call ToolCall, key string) ToolReceipt
267.1　实现 linoBadInput　(name string) error
273.1　实现 linoStepEvent　(ctx context.Context, name, id, phase string)
```

## lino_terminal.go

`核心/OS/Core/lino_terminal.go`

产品与共享层 · 符号清单

```text
19.1　实现 linoTerminal　struct
26.1　实现 reap　() error
45.1　实现 close　()
54.1　实现 linoEngine　(ctx context.Context, pc *matrixComputer, backend string) (matrixEngine, error)
68.1　实现 start　(ctx context.Context, pc *matrixComputer, root string, req ShellCommand) (r ShellResult)
170.1　实现 run　(ctx context.Context, p *portableRun, t *linoTask, c ToolCall) (any, error)
186.1　实现 invoke　(ctx context.Context, pc *matrixComputer, root string, c ToolCall) (ShellResult, error)
```

## lino_workspace.go

`核心/OS/Core/lino_workspace.go`

产品与共享层 · 符号清单

```text
27.1　实现 linoTask　struct
39.1　实现 linoReport　struct
52.1　实现 close　()
64.1　实现 available　() bool
94.1　实现 linoFixtureFiles　() []string
97.1　实现 linoFixturePresent　(root string) bool
110.1　实现 linoRead　(dir, name string) ([]byte, error)
126.1　实现 linoBaseline　() ([]byte, string, error)
141.1　实现 prepare　(config string) error
171.1　实现 linoPatch　(raw string) (string, error)
190.1　实现 linoFile　(ctx context.Context, dir string, call ToolCall) (any, error)
229.1　实现 execute　(ctx context.Context, p *portableRun, shell *ShellManager, call ToolCall, r *ToolReceipt) (any, error)
248.2　协议分支 read_file
250.2　协议分支 apply_patch
279.2　协议分支 terminal
281.2　协议分支 verify
283.2　协议分支 view_image
289.1　实现 viewEvidence　(ctx context.Context, shell *ShellManager, call ToolCall, r *ToolReceipt) (any, error)
306.1　实现 verify　(ctx context.Context, p *portableRun, shell *ShellManager, raw string) (any, error)
364.1　实现 observation　struct
```

## matrix_activity.go

`核心/OS/Core/matrix_activity.go`

产品与共享层 · 符号清单

```text
32.1　实现 AgentActivity　struct
65.1　实现 mergeShellPreview　(previous, delta json.RawMessage) json.RawMessage
100.1　实现 ActivityPatch　struct
107.1　实现 activityPatch　(r PatchResult) *ActivityPatch
149.1　实现 shellSnapshotKey　struct
170.1　实现 makeShellSnapshotKey　(activityKey string, activityRev int64, r ShellResult) shellSnapshotKey
198.1　实现 agentActivityCache　struct
212.1　实现 newAgentActivityCache　() *agentActivityCache
216.1　实现 put　(v AgentActivity)
239.1　实现 activityBatchIDs　(invocation string, calls []ToolCall) []string
253.1　实现 activityArgs　(call ToolCall) map[string]json.RawMessage
259.1　实现 activityText　(args map[string]json.RawMessage, name string) string
276.1　实现 activityBriefText　(args map[string]json.RawMessage) string
287.1　实现 linkActionTitle　(action, brief string) string
290.2　协议分支 dispatch
295.2　协议分支 task_result
297.2　协议分支 task_cancel
299.2　协议分支 projects
301.2　协议分支 inbox
303.2　协议分支 send
308.2　协议分支 plan
310.2　协议分支 status
312.2　协议分支 registry
314.2　协议分支 knowledge
316.2　协议分支 post
318.2　协议分支 join
320.2　协议分支 begin
322.2　协议分支 finish
324.2　协议分支 list
330.1　实现 activityPreview　(call ToolCall, id, parent string) AgentActivity
587.1　实现 result　(id string, call ToolCall, output string)
758.1　实现 scan　(path string, visit func([]byte) error) (bool, error)
807.1　实现 Activity　(owner, id string, since, before int64, limit int) (any, error)
849.3　协议分支 compaction_state
899.3　协议分支 meta
908.3　协议分支 tool_intent
929.3　协议分支 tool_progress
941.3　协议分支 tool_turn
1206.1　实现 activityPlanOutput　(output string, state *PlanState) string
```

## matrix_agent_runtime.go

`核心/OS/Core/matrix_agent_runtime.go`

产品与共享层 · 符号清单

```text
39.1　实现 turnSettings　(identity *motherIdentity, frozenSettings *Settings, record AgentRecord, spec AgentSpec) (*Settings, error)
59.1　实现 programTurnTools　(program string, stage ReleaseStage, record AgentRecord, tools []string) []string
64.5　协议分支 read_file
86.1　实现 historyAfterCheckpoint　(history []Message, checkpoint *Checkpoint) []Message
96.1　实现 homeToolboxPosition　struct
101.1　实现 place　(request []Message)
138.1　实现 run　(ctx context.Context, job *agentJob, message string, resume bool, attachments ...ComposerAttachment) (_ string
901.5　协议分支 center
906.5　协议分支 center_lab
908.5　协议分支 browser
913.5　协议分支 link
917.5　协议分支 workstation
921.5　协议分支 executor
925.5　协议分支 workspace
1046.5　协议分支 workspace_role_contract
1921.1　实现 toolDoomTracker　struct
1927.1　实现 isDoomToolError　(content string) bool
1963.1　实现 observe　(calls []ToolCall, turnMessages []Message) (int, string)
2005.1　实现 restoredCompletedTask　(plan *PlanState, restored *RestoredSession, agent string, generation int) bool
2011.1　实现 publishTaskPlan　(job *agentJob, generation int, plan *PlanState)
2021.1　实现 bindProvider　(ctx context.Context, settings *Settings, kind string) context.Context
2045.1　实现 agentRequest　(ctx context.Context, job *agentJob, settings *Settings, messages []Message, definitions []ToolDefinition, kin
2306.1　实现 agentRequestClock　struct
2312.1　实现 mark　(phase string)
2317.2　协议分支 connection
2319.2　协议分支 first_byte
2321.2　协议分支 first_event
2323.2　协议分支 reasoning
2325.2　协议分支 text
2335.1　实现 snapshot　() *AgentRequestTiming
2341.1　实现 reset　(at time.Time)
2350.1　实现 appendUsageLedger　(job *agentJob, u AgentUsage)
2371.1　实现 appendUsageRow　(scope, task, parent, role string, u AgentUsage)
2392.1　实现 appendBackgroundUsage　(scope, role string, settings *Settings, u AgentUsage) AgentUsage
2405.1　实现 usageHost　(base string) string
2413.1　实现 retryHTTPStatus　(category string) int
2425.1　实现 classifyRequestOutcome　(ctx context.Context, err error, partial bool) (outcome, category string, httpStatus int)
2484.1　实现 agentUsage　(request int, kind string, duration time.Duration, usage *Usage) AgentUsage
2509.1　实现 estimateUsage　(u AgentUsage, input []Message, output Message) AgentUsage
2520.1　实现 modelRequestTrace　struct
2527.1　实现 startModelRequestTrace　(ctx context.Context, started time.Time) (context.Context, *modelRequestTrace)
2539.1　实现 observe　(event Event)
2574.1　实现 snapshot　() *AgentRequestTiming
2581.1　实现 attempt　() int
2593.1　实现 sawPartial　() bool
2604.1　实现 finalizeModelUsage　(ctx context.Context, u AgentUsage, settings *Settings, timing *AgentRequestTiming, attempt int, requestErr er
2649.1　实现 completeAgent　(ctx context.Context, client *Client, settings *Settings, messages []Message, tools []ToolDefinition) (Message
2653.1　实现 completeAgentObserved　(ctx context.Context, client *Client, settings *Settings, messages []Message, tools []ToolDefinition, observe
```

## matrix_agents.go

`核心/OS/Core/matrix_agents.go`

产品与共享层 · 符号清单

```text
42.1　实现 MatrixAgentManual　() string
44.1　实现 AgentContext　struct
56.1　实现 AgentRecord　struct
120.1　实现 agentJob　struct
144.1　实现 AgentManager　struct
191.1　实现 NewAgentManager　(config, owner string, service *SettingsService) (*AgentManager, error)
198.1　实现 newAgentManager　(config, owner string, service *SettingsService, dir string) (*AgentManager, error)
271.1　实现 activeAgent　(state string) bool
274.1　实现 Close　()
323.1　实现 saveLocked　(j *agentJob) error
342.1　实现 validateAgentSessionRecord　(id string, r AgentRecord) error
369.1　实现 typeHasRefs　(t reflect.Type) bool
378.1　实现 computeTypeHasRefs　(t reflect.Type, seen map[reflect.Type]bool) bool
401.1　实现 deepCloneValue　(v reflect.Value) reflect.Value
474.1　实现 copyRecord　(r AgentRecord) AgentRecord
480.1　实现 ownsLocked　(owner, id string) bool
502.1　实现 List　(owner string) []AgentRecord
527.1　实现 Status　(owner, id string) (AgentRecord, error)
540.1　实现 agentSummary　(r AgentRecord) map[string]any
546.1　实现 knownAgentCapability　(name string) bool
551.2　协议分支 toolbox
556.1　实现 settings　(id string) (*Settings, error)
559.1　实现 specSettings　(spec AgentSpec) (*Settings, error)
563.1　实现 settingsWith　(id string, patch json.RawMessage) (*Settings, error)
590.1　实现 Create　(ctx context.Context, owner string, spec AgentSpec) (AgentRecord, error)
881.1　实现 launchLocked　(j *agentJob, message string, resume bool, attachments ...ComposerAttachment)
976.1　实现 finish　(j *agentJob, state, result string, err error) (string, error)
1049.1　实现 cachedSnapshotConfig　struct
1060.1　实现 boundedSnapshotCache　struct
1066.1　实现 Load　(key any) (any, bool)
1077.1　实现 Store　(key, value any)
1107.1　实现 Delete　(key any)
1117.1　实现 Len　() int
1125.1　实现 snapshotSettingsEnvFingerprint　() [32]byte
1143.1　实现 isTrivialPlaceholderSecret　(key string) bool
1149.2　协议分支 none
1155.1　实现 settingsRedactionSecrets　(s *Settings) []string
1188.1　实现 readExtraConfigSecrets　(config string) []string
1257.1　实现 loadSnapshotSettings　(config string) (*Settings, []string, error)
1306.1　实现 redact　(text string) string
1317.1　实现 redactionSecrets　() ([]string, error)
1325.1　实现 Redact　(text string) string
1327.1　实现 agentRequestKey　struct
1331.1　实现 WithAgentRequest　(ctx context.Context, id string) context.Context
1336.1　实现 CancelRequest　(request string)
1348.1　实现 Send　(owner, id, request, message string) (AgentRecord, error)
1354.1　实现 SendGeneration　(owner, id, request, message string, generation int) (AgentRecord, error)
1358.1　实现 sendGeneration　(owner, id, request, message, messageHash string, generation int) (AgentRecord, error)
1361.1　实现 sendGenerationAttachments　(owner, id, request, message, messageHash string, generation int, attachments []ComposerAttachment) (AgentReco
1365.1　实现 syncFixedRoleTools　(id string, tools []string)
1383.1　实现 sendGenerationScoped　(ctx context.Context, owner, id, request, message, messageHash string, generation int, attachments []ComposerA
1697.1　实现 Cancel　(owner, id string) error
1701.1　实现 CancelGeneration　(owner, id string, generation int) error
1754.1　实现 Review　(owner, id, verdict, evidence string) (AgentRecord, error)
1757.1　实现 Wait　(ctx context.Context, owner, id string, ms int) (AgentRecord, error)
1785.1　实现 WaitUntil　(ctx context.Context, owner, id string, maxWait time.Duration) (AgentRecord, error)
1824.1　实现 agentManagerKey　struct
1825.1　实现 agentManagerContext　struct
1831.1　实现 WithAgentManager　(ctx context.Context, m *AgentManager, owner string, shell *ShellManager) context.Context
1834.1　实现 Call　(ctx context.Context, owner string, data json.RawMessage) (any, error)
1883.2　协议分支 programs
1893.2　协议分支 models
1902.2　协议分支 create
1920.2　协议分支 list
1926.2　协议分支 events
1931.2　协议分支 activity
1933.2　协议分支 status
1935.2　协议分支 wait
1937.2　协议分支 send
1939.2　协议分支 cancel
1941.2　协议分支 review
1943.2　协议分支 hide_window
1960.2　协议分支 open_window
1985.1　实现 isIDScopedAgentAction　(action string) bool
1987.2　协议分支 events
1996.1　实现 conversationModelChoices　(s *Settings) []map[string]any
```

## matrix_computer.go

`核心/OS/Core/matrix_computer.go`

产品与共享层 · 符号清单

```text
22.1　实现 matrixProject　struct
40.1　实现 matrixRecord　struct
47.1　实现 matrixComputer　struct
64.1　实现 pcRequest　struct
88.1　实现 matrixToken　() string
89.1　实现 newMatrixComputer　(config, root string) (*matrixComputer, error)
122.1　实现 save　() error
128.1　实现 computer　() (*matrixComputer, error)
155.1　实现 interrupt　(id string) bool
171.1　实现 close　()
206.1　实现 reaper　(ctx context.Context)
236.1　实现 remove　(ctx context.Context, e matrixEngine, p *matrixProject) error
250.1　实现 prepare　(ctx context.Context, e matrixEngine, p *matrixProject) error
310.1　实现 sampleUsage　(ctx context.Context, e matrixEngine)
321.1　实现 probe　(ctx context.Context, e matrixEngine, p *matrixProject) error
381.1　实现 matrixSelection　struct
385.1　实现 toolTarget　(p *matrixProject) string
391.1　实现 manage　(ctx context.Context, r pcRequest) (any, error)
397.2　协议分支 list
399.2　协议分支 new
405.2　协议分支 install
410.2　协议分支 uninstall
412.2　协议分支 sleep
414.2　协议分支 profiles
416.2　协议分支 complete
423.2　协议分支 catalog
426.2　协议分支 terminals
428.2　协议分支 keep
434.2　协议分支 publish
436.2　协议分支 unpublish
446.2　协议分支 folder
455.2　协议分支 probe
570.1　实现 desktopDirectory　() string
578.1　实现 computerCall　(ctx context.Context, args json.RawMessage) (any, error)
701.1　实现 baseImage　(ctx context.Context, e matrixEngine, backend string) (string, error)
```

## matrix_contract.go

`核心/OS/Core/matrix_contract.go`

产品与共享层 · 符号清单

```text
27.1　实现 collectDelivery　(spec AgentSpec, generation int) *AgentDelivery
32.1　实现 containedArtifact　(root, relative string) (string, error)
48.1　实现 collectAgentDelivery　(spec AgentSpec, generation int) *AgentDelivery
95.1　实现 reviewReceipt　(owner, target string, ref AgentReceiptRef, delivered time.Time) error
128.1　实现 ReviewWithChecks　(owner, id string, review AgentReview) (AgentRecord, error)
```

## matrix_control.go

`核心/OS/Core/matrix_control.go`

产品与共享层 · 符号清单

```text
39.1　实现 MatrixCommand　struct
45.1　实现 MatrixCommandResult　struct
49.1　实现 MatrixControl　struct
59.1　实现 agentActivityRequest　struct
67.1　实现 NewMatrixControl　(manager *AgentManager) (*MatrixControl, error)
112.1　实现 WriteMatrixJSON　(path string, value any) error
119.1　实现 Close　()
133.1　实现 matrixControlActionTimeout　(action string) time.Duration
135.2　协议分支 workspace.updates
145.1　实现 redactMatrixReply　(raw []byte, load func() ([]string, error)) ([]byte, error)
159.1　实现 redactMatrixResponseJSON　(raw []byte, redact func(string) string) []byte
209.1　实现 serve　(w http.ResponseWriter, r *http.Request)
274.1　实现 Call　(ctx context.Context, action string, args json.RawMessage) (any, error)
372.1　实现 SetWindowOpener　(open func(...string) error, hide ...func() error)
```

## matrix_control_scope.go

`核心/OS/Core/matrix_control_scope.go`

产品与共享层 · 符号清单

```text
17.1　实现 taskManager　(task string) (*AgentManager, error)
34.1　实现 scopedHuman　(action string, raw json.RawMessage) (any, error)
58.2　协议分支 humans.list
76.2　协议分支 humans.reply
```

## matrix_engine.go

`核心/OS/Core/matrix_engine.go`

产品与共享层 · 符号清单

```text
30.1　实现 engineScope　(backend string) string
40.1　实现 matrixEngine　interface
45.1　实现 matrixCLI　struct
50.1　实现 binding　() string
52.1　实现 argv　(args ...string) []string
55.1　实现 run　(ctx context.Context, timeout time.Duration, args ...string) (string, error)
59.1　实现 matrixBuffer　struct
64.1　实现 Write　(p []byte) (int, error)
73.1　实现 matrixCommand　(ctx context.Context, timeout time.Duration, input io.Reader, args ...string) (string, error)
105.1　实现 matrixLocalEngine　(ctx context.Context, profile string) (matrixEngine, error)
123.1　实现 matrixBaseFile　() string
126.1　实现 verifyMatrixBase　(file string) error
127.1　实现 verifyMatrixFile　(file string, size int64, digest string) error
148.1　实现 countingHashReader　struct
154.1　实现 Read　(p []byte) (int, error)
163.1　实现 matrixImport　(ctx context.Context, engine matrixEngine, file string) (string, error)
167.1　实现 matrixImportVerified　(ctx context.Context, engine matrixEngine, file string, expectedSize int64, expectedSHA string) (string, error
197.1　实现 matrixInstance　struct
208.1　实现 inspect　(ctx context.Context, e matrixEngine) (matrixInstance, error)
228.1　实现 matrixImageIdentity　(ctx context.Context, e matrixEngine, id string) (owned bool, err error)
245.1　实现 containerName　() string
246.1　实现 limits　() []string
250.1　实现 matrixAwaitCapacity　(ctx context.Context, available func() uint64) error
```

## matrix_events.go

`核心/OS/Core/matrix_events.go`

产品与共享层 · 符号清单

```text
22.1　实现 events　(path string, cursor int64, limit int) (any, error)
```

## matrix_human.go

`核心/OS/Core/matrix_human.go`

产品与共享层 · 符号清单

```text
28.1　实现 HumanManual　() string
33.1　实现 HumanOption　struct
38.1　实现 HumanInput　struct
41.1　实现 HumanQuestion　struct
54.1　实现 HumanDecision　struct
58.1　实现 HumanReply　struct
71.1　实现 HumanRequest　struct
89.1　实现 humanBoundaryKey　struct
91.1　实现 humanHash　(v any) string
96.1　实现 decodeHuman　(data json.RawMessage, value any) error
104.1　实现 cloneHuman　(h HumanRequest) HumanRequest
110.1　实现 humanOpen　(state string) bool
112.2　协议分支 preparing
117.1　实现 humanState　(h *HumanRequest, state, reason string)
121.1　实现 requestHuman　(ctx context.Context, owner string, data json.RawMessage) (HumanRequest, error)
216.1　实现 hasPreparedHuman　(j *agentJob) bool
226.1　实现 pauseHumanLocked　(j *agentJob) error
236.1　实现 advanceHumanLocked　(j *agentJob, from, to string)
244.1　实现 finishHumansLocked　(j *agentJob, state string)
263.1　实现 expireHumanLocked　(j *agentJob) error
286.1　实现 cancelJobLocked　(j *agentJob) error
304.1　实现 Humans　(owner string) ([]HumanRequest, error)
322.1　实现 HumanStatus　(owner, id string) (HumanRequest, error)
334.1　实现 ReplyHuman　(owner string, p HumanReply) (HumanRequest, error)
414.1　实现 callHuman　(action string, data json.RawMessage) (any, error)
416.2　协议分支 humans.list
422.2　协议分支 humans.status
430.2　协议分支 humans.reply
```

## matrix_install.go

`核心/OS/Core/matrix_install.go`

产品与共享层 · 符号清单

```text
22.1　实现 matrixInstallation　struct
34.1　实现 matrixBoundDirectory　(expected, actual string) bool
52.1　实现 distroDir　() string
53.1　实现 installation　() matrixInstallation
86.1　实现 check　(stage string) error
109.1　实现 validMatrixStage　(stage string) bool
116.1　实现 checkpoint　(stage string) error
```

## matrix_ledger.go

`核心/OS/Core/matrix_ledger.go`

产品与共享层 · 符号清单

```text
28.1　实现 matrixArchive　struct
33.1　实现 matrixLedgerRow　struct
37.1　实现 matrixLedgerPage　struct
44.1　实现 verifyMatrixArtifact　(dir string, receipt matrixReceipt) error
52.1　实现 archivePath　(owner string) string
58.1　实现 matrixTask　(ctx context.Context, actor string) (string, int)
74.1　实现 record　(ctx context.Context, s *matrixShelf, p *matrixProject, r matrixReceipt) error
121.1　实现 matrixEnsureDir　(dir string) error
137.1　实现 matrixOptionalFile　(dir, name string, limit int64) ([]byte, error)
150.1　实现 matrixReadFile　(dir, name string, limit int64) ([]byte, error)
186.1　实现 ledgerBlock　(s *matrixShelf, p *matrixProject, pos int) ([]matrixReceipt, error)
210.1　实现 ledger　(ctx context.Context, s *matrixShelf, p *matrixProject, pos int, query string) (matrixLedgerPage, error)
244.1　实现 artifact　(s *matrixShelf, p *matrixProject, position int, name string) (string, error)
```

## matrix_library.go

`核心/OS/Core/matrix_library.go`

产品与共享层 · 符号清单

```text
24.1　实现 matrixDraft　struct
32.1　实现 matrixAsset　struct
43.1　实现 matrixGrant　struct
49.1　实现 matrixReceipt　struct
67.1　实现 matrixShelf　struct
77.1　实现 matrixToolArgs　struct
94.1　实现 matrixSHA　(data []byte) string
95.1　实现 shelfRoot　() string
96.1　实现 shelf　() (*matrixShelf, error)
128.1　实现 saveShelf　(s *matrixShelf) error
146.1　实现 validateMatrixDraft　(d matrixDraft) error
155.1　实现 propose　(ctx context.Context, s *matrixShelf, p *matrixProject, d matrixDraft, actor, operation string) (string, error
200.1　实现 asset　(s *matrixShelf, id, version string) (matrixAsset, error)
212.1　实现 grant　(p *matrixProject, id string) *matrixGrant
221.1　实现 catalog　(s *matrixShelf, p *matrixProject, actor string, listOnly bool) any
249.1　实现 library　(ctx context.Context, p *matrixProject, actor, action string, r matrixToolArgs) (any, error)
261.2　协议分支 ledger
263.2　协议分支 artifact
265.2　协议分支 catalog
267.2　协议分支 propose
289.2　协议分支 rollback
294.2　协议分支 run
328.2　协议分支 activate
341.2　协议分支 verify
```

## matrix_lifetime.go

`核心/OS/Core/matrix_lifetime.go`

产品与共享层 · 符号清单

```text
16.1　实现 matrixLifetime　struct
23.1　实现 alive　() bool
34.1　实现 releaseGuest　()
60.1　实现 needsGuest　() bool
71.1　实现 retainGuest　(ctx context.Context) error
138.1　实现 saveProjectState　(ctx context.Context) error
```

## matrix_pressure_other.go

`核心/OS/Core/matrix_pressure_other.go`

产品与共享层 · 符号清单

```text
5.1　实现 matrixAvailableMemory　() uint64
```

## matrix_pressure_windows.go

`核心/OS/Core/matrix_pressure_windows.go`

产品与共享层 · 符号清单

```text
12.1　实现 matrixAvailableMemory　() uint64
```

## matrix_preview.go

`核心/OS/Core/matrix_preview.go`

产品与共享层 · 符号清单

```text
16.1　实现 matrixPreview　struct
26.1　实现 close　()
41.1　实现 info　() map[string]any
52.1　实现 sharePreview　(ctx context.Context, p *matrixProject) (any, error)
```

## matrix_run_time.go

`核心/OS/Core/matrix_run_time.go`

产品与共享层 · 符号清单

```text
18.1　实现 cloneRunTime　(r *AgentRunTime) *AgentRunTime
29.1　实现 checkpointRunTime　(j *agentJob, now int64, terminal bool)
54.1　实现 recoverRunTime　(j *agentJob, now int64)
71.1　实现 startsExecution　(call ToolCall) bool
73.2　协议分支 update_plan
75.2　协议分支 toolbox
86.1　实现 nestedExecutionObserverKey　struct
90.1　实现 observeNestedExecution　(ctx context.Context, call ToolCall)
98.1　实现 startExecution　()
102.1　实现 toolStartObserver　(invocation string, calls []ToolCall) func(string)
```

## matrix_shell.go

`核心/OS/Core/matrix_shell.go`

产品与共享层 · 符号清单

```text
19.1　实现 newPrivateShellManager　(config, root, dir string) (*ShellManager, error)
31.1　实现 shellOwnerLocked　(job *agentJob, record AgentRecord) error
44.1　实现 shellForRun　(job *agentJob, record AgentRecord) (*ShellManager, error)
```

## matrix_storage_other.go

`核心/OS/Core/matrix_storage_other.go`

产品与共享层 · 符号清单

```text
7.1　实现 matrixFreeSpace　(string) (uint64, bool)
8.1　实现 matrixRegistered　(string, string) error
```

## matrix_storage_windows.go

`核心/OS/Core/matrix_storage_windows.go`

产品与共享层 · 符号清单

```text
13.1　实现 matrixFreeSpace　(dirname string) (uint64, bool)
29.1　实现 matrixRegistered　(name, dir string) error
```

## matrix_system.go

`核心/OS/Core/matrix_system.go`

产品与共享层 · 符号清单

```text
14.1　实现 installStep　(n int)
19.1　实现 bundled　() error
31.1　实现 mayCollect　(p *matrixProject, now time.Time) bool
45.1　实现 idleGuest　(ctx context.Context, e matrixEngine) bool
69.1　实现 hibernate　(ctx context.Context, e matrixEngine, p *matrixProject) error
```

## matrix_terminal.go

`核心/OS/Core/matrix_terminal.go`

产品与共享层 · 符号清单

```text
20.1　实现 projectPath　(p *matrixProject) string
26.1　实现 desktopTerminal　struct
34.1　实现 activeTerminals　() ([]desktopTerminal, bool)
73.1　实现 hasTerminal　(p *matrixProject, target string) bool
86.1　实现 waitTerminal　(ctx context.Context, r pcRequest)
105.1　实现 mounts　(ctx context.Context, p *matrixProject) ([]string, error)
128.1　实现 sameMatrixDir　(a, b string) bool
143.1　实现 terminalProfile　struct
156.1　实现 findNamedShell　(kind string) (string, string, error)
193.3　协议分支 pwsh
195.3　协议分支 cmd
200.2　协议分支 pwsh
205.2　协议分支 powershell
210.2　协议分支 cmd
215.2　协议分支 wsl
227.1　实现 discoverWSLDistros　(ctx context.Context) []string
263.1　实现 terminalProfiles　(ctx context.Context, p *matrixProject) map[string]any
313.1　实现 terminalCompletionItem　struct
320.1　实现 terminalComplete　(p *matrixProject, workdir, query string) map[string]any
418.1　实现 lastShellToken　(s string) string
427.1　实现 splitCompletionPath　(baseDir, token string) (string, string)
443.1　实现 readLocalGitBranches　(dir string) []string
471.1　实现 pkgScript　struct
473.1　实现 readPackageScripts　(dir string) []pkgScript
506.1　实现 psInteractiveInit　(shellLabel string) string
526.1　实现 terminal　(ctx context.Context, p *matrixProject, r pcRequest) (any, error)
553.2　协议分支 terminals
559.2　协议分支 open
631.4　协议分支 pwsh
637.4　协议分支 cmd
640.4　协议分支 wsl
678.3　协议分支 read
680.3　协议分支 input
683.3　协议分支 resize
698.1　实现 cleanMatrixSession　(r ShellResult) ShellResult
```

## matrix_tool_factory.go

`核心/OS/Core/matrix_tool_factory.go`

产品与共享层 · 符号清单

```text
23.1　实现 ToolFactoryManual　() string
25.1　实现 toolPath　(id string) (string, error)
31.1　实现 customTool　(id string) (CustomTool, error)
60.1　实现 toolFactory　(ctx context.Context, data json.RawMessage) (any, error)
70.2　协议分支 list
84.2　协议分支 register
138.2　协议分支 remove
```

## matrix_tool_runner.go

`核心/OS/Core/matrix_tool_runner.go`

产品与共享层 · 符号清单

```text
18.1　实现 runAsset　(ctx context.Context, p *matrixProject, a matrixAsset, input string, timeout time.Duration, receipt *matrixRec
43.1　实现 runToolContainer　(ctx context.Context, e matrixEngine, runner matrixProject, code, input string, timeout time.Duration, receipt
107.1　实现 journal　() string
108.1　实现 recoverRunner　(ctx context.Context, e matrixEngine, backend string) error
```

## matrix_window.go

`核心/OS/Core/matrix_window.go`

产品与共享层 · 符号清单

```text
37.1　实现 readMatrixWindowLine　(reader *bufio.Reader) (string, error)
45.1　实现 acceptMatrixWindowBridge　(listener net.Listener, token string, deadline time.Time) (net.Conn, *bufio.Reader, error)
47.1　实现 authedBridge　struct
124.1　实现 MatrixWindow　struct
137.1　实现 TaskWindow　() *MatrixWindow
140.1　实现 Open　(presentation ...string) error
300.1　实现 Hide　() error
311.1　实现 commandLocked　(action, mode string) error
345.1　实现 Close　()
```

## matrix_work.go

`核心/OS/Core/matrix_work.go`

产品与共享层 · 符号清单

```text
13.1　实现 matrixWorkDefinition　() ToolDefinition
23.1　实现 veraDispatchReady　(ctx context.Context) bool
36.1　实现 computerProgram　(id string) bool
43.1　实现 matrixWorkCaller　(ctx context.Context) (*Workspace, string, error)
70.1　实现 workEpoch　(project string) uint64
75.1　实现 waitWork　(ctx context.Context, project string, epoch uint64) error
93.1　实现 executeMatrixWork　(ctx context.Context, call ToolCall) any
```

## matrix_worker.go

`核心/OS/Core/matrix_worker.go`

产品与共享层 · 符号清单

```text
32.1　实现 modelWorkerRequest　struct
44.1　实现 modelWorkerFrame　struct
61.1　实现 modelWorkerProtocolDialectError　struct
69.1　实现 modelWorkerUsageState　struct
75.1　实现 observe　(f modelWorkerFrame)
77.2　协议分支 event
87.2　协议分支 attempt
93.2　协议分支 retry
100.1　实现 modelWorkerAPIError　struct
108.1　实现 setError　(err error)
153.1　实现 modelWorkerTransportedError　struct
158.1　实现 Error　() string
159.1　实现 Unwrap　() error
161.1　实现 decodedError　() error
182.2　协议分支 cancelled
184.2　协议分支 deadline_exceeded
210.1　实现 RunMatrixModelWorker　(in io.Reader, out io.Writer) error
306.1　实现 completeAgentProcess　(ctx context.Context, settings *Settings, messages []Message, definitions []ToolDefinition, observe func(Event
382.3　协议分支 event
394.3　协议分支 attempt
420.3　协议分支 result
435.1　实现 drainModelWorkerProcess　(command *exec.Cmd, input io.WriteCloser, output io.ReadCloser) (bool, error)
496.1　实现 modelWorkerSettings　(settings *Settings) *Settings
517.1　实现 modelWorkerEnvironment　(environment []string) []string
522.3　协议分支 PATH
```

## matrix_worker_other.go

`核心/OS/Core/matrix_worker_other.go`

产品与共享层 · 符号清单

```text
16.1　实现 hideModelWorker　(c *exec.Cmd)
```

## matrix_worker_windows.go

`核心/OS/Core/matrix_worker_windows.go`

产品与共享层 · 符号清单

```text
17.1　实现 hideModelWorker　(c *exec.Cmd)
```

## matrix_wsl.go

`核心/OS/Core/matrix_wsl.go`

产品与共享层 · 符号清单

```text
17.1　实现 wslName　() string
18.1　实现 wslCommand　(command ...string) []string
21.1　实现 ownsDistro　(ctx context.Context) error
34.1　实现 engine　(ctx context.Context, backend string) (matrixEngine, error)
36.2　协议分支 local
38.2　协议分支 debian
61.1　实现 awaitMatrixEngine　(ctx context.Context, e matrixEngine, interval time.Duration) error
86.1　实现 importDistro　(ctx context.Context) error
134.1　实现 beginInstall　(ctx context.Context) error
150.1　实现 bootstrap　(ctx context.Context) error
206.1　实现 sleepDistro　(ctx context.Context) error
235.1　实现 matrixQuote　(s string) string
241.1　实现 matrixShell　(args ...string) string
252.1　实现 uninstall　(ctx context.Context, confirm string) error
```

## media_parameters.go

`核心/OS/Core/media_parameters.go`

产品与共享层 · 符号清单

```text
9.1　实现 mediaValues　struct
15.1　实现 mediaTemplate　struct
22.1　实现 mediaParameterSettings　struct
27.1　实现 mediaProtocol　(kind, base string) string
```

## memory.go

`核心/OS/Core/memory.go`

产品与共享层 · 符号清单

```text
14.1　实现 memoryStore　= memoryservice.Store
15.1　实现 memoryRow　= memoryservice.Row
17.1　实现 openMemoryStore　(file string, now func() int64, startedAt int64) (*memoryStore, error)
20.1　实现 memString　(v any) string
21.1　实现 memInt　(v any) int64
22.1　实现 memoryTerms　(s string) []string
```

## continuity.go

`核心/OS/Core/memoryservice/continuity.go`

产品与共享层 · 符号清单

```text
18.1　实现 continuity　(ctx context.Context, db memorySQL, a memoryRow, project, session string) (any, error)
```

## dream.go

`核心/OS/Core/memoryservice/dream.go`

产品与共享层 · 符号清单

```text
26.1　实现 memoryDreamWords　(recent []memoryRow, old []string) []string
67.1　实现 dream　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
```

## fast.go

`核心/OS/Core/memoryservice/fast.go`

产品与共享层 · 符号清单

```text
29.1　实现 transcriptRole　(role string) bool
33.1　实现 transcriptAppend　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
111.1　实现 readableContinuity　(raw string) string
137.1　实现 fastMigrate　(ctx context.Context, db memorySQL, scope string) error
172.1　实现 fastSnapshot　(ctx context.Context, db memorySQL, scope string) (any, error)
195.1　实现 fastAppend　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
258.1　实现 transcriptCover　(ctx context.Context, db memorySQL, key string, covered, now int64) error
263.1　实现 transcriptPending　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
304.1　实现 transcriptBacklog　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
319.1　实现 transcriptSkip　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
```

## history.go

`核心/OS/Core/memoryservice/history.go`

产品与共享层 · 符号清单

```text
20.1　实现 transcriptHistoryCursorClause　(before string) (string, []any)
48.1　实现 transcriptHistory　(ctx context.Context, db memorySQL, a memoryRow, project string) (any, error)
85.1　实现 transcriptHistoryOriginal　(ctx context.Context, db memorySQL, a memoryRow, project string) (any, error)
120.1　实现 payloadOriginalText　(payload string) (string, bool)
```

## journal.go

`核心/OS/Core/memoryservice/journal.go`

产品与共享层 · 符号清单

```text
13.1　实现 journalCalendar　(ctx context.Context, db memorySQL, a memoryRow, project string) (memoryRow, error)
```

## lookup.go

`核心/OS/Core/memoryservice/lookup.go`

产品与共享层 · 符号清单

```text
26.1　实现 lookupCursor　struct
32.1　实现 lookup　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
83.3　协议分支 records
86.3　协议分支 packets
88.3　协议分支 transcripts
102.4　协议分支 records
104.4　协议分支 packets
106.4　协议分支 transcripts
127.1　实现 memoryMatchExcerpt　(row memoryRow, field, body, query string, limit int)
```

## pac.go

`核心/OS/Core/memoryservice/pac.go`

产品与共享层 · 符号清单

```text
24.1　实现 pacIDs　(v any) ([]string, error)
40.1　实现 pacVisible　(r memoryRow, scope string) bool
42.1　实现 pacView　(r memoryRow, limit int) memoryRow
58.1　实现 pacInsert　(ctx context.Context, db memorySQL, r memoryRow) error
76.1　实现 pacMigrate　(ctx context.Context, db memorySQL) error
161.1　实现 pacCall　(ctx context.Context, db memorySQL, a memoryRow, scope, session string) (any, error)
166.2　协议分支 pac_recovery
189.2　协议分支 pac_history
191.2　协议分支 pac_message
208.2　协议分支 pac_seal
210.2　协议分支 pac_snapshot
212.2　协议分支 pac_profile
214.2　协议分支 pac_search
216.2　协议分支 pac_read
249.1　实现 pacCommit　(ctx context.Context, db memorySQL, a memoryRow, scope, session string) (any, error)
364.1　实现 pacSnapshot　(ctx context.Context, db memorySQL, scope string) (any, error)
389.1　实现 pacProfile　(ctx context.Context, db memorySQL, scope string) (memoryRow, error)
404.1　实现 pacSearch　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
449.1　实现 pacOriginal　(ctx context.Context, db memorySQL, a, packet memoryRow) (any, error)
```

## pac_history.go

`核心/OS/Core/memoryservice/pac_history.go`

产品与共享层 · 符号清单

```text
24.1　实现 historyCursor　struct
31.1　实现 memorySourceRole　(a memoryRow) (string, error)
42.1　实现 memoryHistoryQueryKey　(scope, query, role string) string
54.1　实现 pacHistory　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
134.1　实现 memSource　(role any) string
136.2　协议分支 user
138.2　协议分支 assistant
140.2　协议分支 tool
142.2　协议分支 system
```

## projects.go

`核心/OS/Core/memoryservice/projects.go`

产品与共享层 · 符号清单

```text
22.1　实现 ExistingProjects　(ctx context.Context, projects []string) ([]string, error)
```

## store.go

`核心/OS/Core/memoryservice/store.go`

产品与共享层 · 符号清单

```text
41.1　实现 Store　struct
51.1　实现 memorySQL　interface
55.1　实现 Row　map[string]any
56.1　实现 memoryRow　= Row
59.1　实现 Options　struct
66.1　实现 memorySQLiteDSN　(file string) string
80.1　实现 Open　(file string, options Options) (*Store, error)
188.1　实现 Close　() error
189.1　实现 memoryRows　(ctx context.Context, db memorySQL, query string, args ...any) ([]memoryRow, error)
217.1　实现 memoryOne　(ctx context.Context, db memorySQL, q string, args ...any) (memoryRow, error)
224.1　实现 memoryExec　(ctx context.Context, db memorySQL, q string, args ...any) error
228.1　实现 String　(v any) string
229.1　实现 Int　(v any) int64
245.1　实现 memStrictInt　(v any) (int64, bool)
267.1　实现 memClamp　(v any, lo, hi, defaultValue int) int
274.1　实现 memHash　(v string) string
275.1　实现 memSlice　(v string, n int) string
285.1　实现 memClean　(v any, n int, name string, required bool) (string, error)
295.1　实现 memValue　(a memoryRow, old memoryRow, key string, fallback any) any
304.1　实现 memVisible　(r memoryRow, scope string) bool
307.1　实现 memISO　(ms int64) string
308.1　实现 memView　(r memoryRow, full bool) memoryRow
332.1　实现 Terms　(text string) []string
373.1　实现 memoryUnindex　(ctx context.Context, db memorySQL, id any) error
388.1　实现 memoryIndex　(ctx context.Context, db memorySQL, r memoryRow) error
399.1　实现 memoryPut　(ctx context.Context, db memorySQL, r memoryRow) error
407.1　实现 isReadOnlyCall　(ctx context.Context, conn *sql.Conn, action string) bool
409.2　协议分支 status
414.2　协议分支 lookup
425.2　协议分支 fast_snapshot
439.1　实现 Call　(ctx context.Context, a memoryRow, project, session string) (any, error)
485.1　实现 call　(ctx context.Context, db memorySQL, a memoryRow, project, session string) (any, error)
495.2　协议分支 search
507.2　协议分支 lookup
509.2　协议分支 journal_calendar
511.2　协议分支 surface
513.2　协议分支 dream
515.2　协议分支 continuity_snapshot
527.2　协议分支 continuity_commit
529.2　协议分支 status
535.2　协议分支 read
548.2　协议分支 record
550.2　协议分支 forget
583.2　协议分支 transcript_append
585.2　协议分支 transcript_pending
587.2　协议分支 transcript_skip
589.2　协议分支 transcript_backlog
591.2　协议分支 fast_snapshot
593.2　协议分支 fast_append
595.2　协议分支 fast_organize
597.2　协议分支 transcript_range
599.2　协议分支 transcript_history
601.2　协议分支 transcript_history_original
603.2　协议分支 diary_list
605.2　协议分支 diary_read
607.2　协议分支 diary_mark
609.2　协议分支 dream_write
611.2　协议分支 dream_state
613.2　协议分支 deep_search
620.1　实现 write　(ctx context.Context, db memorySQL, a memoryRow, project, session string) (any, error)
751.1　实现 search　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
849.1　实现 surface　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
```

## subconscious.go

`核心/OS/Core/memoryservice/subconscious.go`

产品与共享层 · 符号清单

```text
32.1　实现 memIDs　(raw any) []int64
43.1　实现 memPlaceholders　(n int) string
48.1　实现 fastOrganize　(ctx context.Context, db memorySQL, a memoryRow, scope string) (any, error)
130.1　实现 dreamWrite　(ctx context.Context, db memorySQL, scope, content string) error
142.1　实现 dreamState　(ctx context.Context, db memorySQL, scope string) (any, error)
153.1　实现 diaryView　(r memoryRow, full bool) memoryRow
167.1　实现 diaryList　(ctx context.Context, db memorySQL, a memoryRow) (any, error)
170.2　协议分支 shareable
172.2　协议分支 waiting
186.1　实现 diaryRead　(ctx context.Context, db memorySQL, a memoryRow) (any, error)
198.1　实现 diaryMark　(ctx context.Context, db memorySQL, a memoryRow) (any, error)
209.2　协议分支 shared
214.2　协议分支 read
227.1　实现 lowerByteOffsetToRuneIndex　(content string, lowerByteOffset int) int
247.1　实现 deepSnippet　(content string, terms []string) string
275.1　实现 deepScore　(content string, terms []string) int
286.1　实现 deepSearch　(ctx context.Context, db memorySQL, a memoryRow, project string) (any, error)
311.1　实现 scored　struct
363.1　实现 doubleArgs　(args []any) []any
372.1　实现 transcriptRange　(ctx context.Context, db memorySQL, a memoryRow, project string) (any, error)
```

## transcript.go

`核心/OS/Core/memoryservice/transcript.go`

产品与共享层 · 符号清单

```text
22.1　实现 TranscriptRow　struct
33.1　实现 redactJSONValue　(v any, redact func(string) string) any
52.1　实现 redactJSONStringValues　(raw []byte, redact func(string) string) string
70.1　实现 TranscriptRows　(key string, pos int, messages []protocol.Message, redact func(string) string) []TranscriptRow
113.1　实现 utf8Prefix　(s string, n int) string
```

## values.go

`核心/OS/Core/memoryservice/values.go`

产品与共享层 · 符号清单

```text
25.1　实现 rawJSON　(v any) json.RawMessage
26.1　实现 newID　() string
27.1　实现 memString　(v any) string
28.1　实现 memInt　(v any) int64
29.1　实现 memoryTerms　(text string) []string
```
