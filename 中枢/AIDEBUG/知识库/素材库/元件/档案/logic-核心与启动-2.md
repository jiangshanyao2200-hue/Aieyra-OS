# 功能 · 核心与启动 · 2

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## model_catalog.go

`核心/OS/Core/model_catalog.go`

产品与共享层 · 符号清单

```text
19.1　实现 ModelCatalogEntry　= catalog.Entry
20.1　实现 ModelReasoningOption　= catalog.ReasoningOption
21.1　实现 ModelCatalogRule　= parameters.Rule
23.1　实现 catalogProfile　(p *APIProfile) catalog.Profile
26.1　实现 ModelCatalog　(provider, baseURL string) []ModelCatalogEntry
29.1　实现 catalogRule　(p *APIProfile) (ModelCatalogRule, bool)
52.1　实现 reviewedParameterSpec　(f ParameterSpec) bool
53.1　实现 nativeModelReference　(id string) (ModelCatalogEntry, bool)
56.1　实现 profileCapacityReference　(p *APIProfile) (ModelCatalogEntry, bool)
59.1　实现 lookupCatalogProfile　(p *APIProfile) (ModelCatalogEntry, bool)
62.1　实现 verifiedCatalogGateway　(raw string) bool
63.1　实现 verifiedBailianEndpoint　(raw string) bool
66.1　实现 enrichCatalogProfile　(p *APIProfile)
122.1　实现 profileContextLimit　(p *APIProfile) int
142.1　实现 upgradeCatalogProfile　(p *APIProfile)
```

## model_catalog_context.go

`核心/OS/Core/model_catalog_context.go`

产品与共享层 · 符号清单

```text
17.1　实现 fmtCatalogParameter　(key string) error
22.1　实现 RecommendedCompactAtTokens　(window, output int) int
30.1　实现 profileOutputReservation　(p *APIProfile, explicit int) int
44.1　实现 profileConfiguredOutput　(p *APIProfile) int
52.1　实现 migrateProfileCompact　(s *Settings, p *APIProfile)
69.1　实现 validateCatalogContext　(s *Settings, p *APIProfile) error
```

## model_catalog_maintenance.go

`核心/OS/Core/model_catalog_maintenance.go`

产品与共享层 · 符号清单

```text
21.1　实现 applyCatalogMaintenanceSettings　(snapshot *Settings)
47.3　协议分支 reasoning_enabled
50.3　协议分支 thinking_mode
```

## model_catalog_options.go

`核心/OS/Core/model_catalog_options.go`

产品与共享层 · 符号清单

```text
14.1　实现 validateCatalogThinking　(s *Settings, p *APIProfile) error
```

## model_catalog_subconscious.go

`核心/OS/Core/model_catalog_subconscious.go`

产品与共享层 · 符号清单

```text
12.1　实现 subconsciousPoolProfile　() *APIProfile
25.1　实现 clearInvalidSubconsciousProfile　()
33.1　实现 SubconsciousSettings　() (*Settings, bool)
```

## model_diagnostic_worker.go

`核心/OS/Core/model_diagnostic_worker.go`

产品与共享层 · 符号清单

```text
30.1　实现 modelDiagnosticRequest　struct
40.1　实现 modelDiagnosticReply　struct
48.1　实现 diagnosticSecretVariants　(secret string) []string
66.1　实现 redactDiagnosticReplyJSON　(raw json.RawMessage, secret string) json.RawMessage
121.1　实现 modelDiagnostic　(ctx context.Context, request modelDiagnosticRequest) (reply modelDiagnosticReply)
226.1　实现 RunModelDiagnosticWorker　(in io.Reader, out io.Writer) error
```

## model_discovery.go

`核心/OS/Core/model_discovery.go`

产品与共享层 · 符号清单

```text
21.1　实现 ModelsToolDefinition　() ToolDefinition
26.1　实现 discoverModels　(config string, raw json.RawMessage) (any, error)
29.1　实现 discoverRoleModels　(ctx context.Context, config string, raw json.RawMessage) (any, error)
116.1　实现 containsImageProfile　(profiles []string, id string) bool
126.1　实现 modelConfigurationReady　(s *Settings, p APIProfile) (bool, string, bool)
```

## model_handover.go

`核心/OS/Core/model_handover.go`

产品与共享层 · 符号清单

```text
13.1　实现 switchHistory　(history []Message, target string) ([]Message, bool)
60.1　实现 switchRefs　(text string) string
111.1　实现 modelBoundary　struct
116.1　实现 switchLabel　(g int) string
130.1　实现 noteModel　(job *agentJob, g int, s *Settings)
```

## model_options.go

`核心/OS/Core/model_options.go`

产品与共享层 · 符号清单

```text
14.1　实现 samplingParameter　(key string) bool
17.1　实现 genericOptions　(s *Settings, body map[string]any, streaming ...bool)
```

## model_pool.go

`核心/OS/Core/model_pool.go`

产品与共享层 · 符号清单

```text
20.1　实现 ProviderConnection　struct
31.1　实现 ParameterSpec　= parameters.Spec
35.1　实现 validateRequestSettings　(s *Settings) error
59.1　实现 rejectedModelStream　(err error) <-chan Event
66.1　实现 activePoolProfile　() *APIProfile
74.1　实现 ValidatePoolRequest　() error
76.2　协议分支 image
78.2　协议分支 chat
169.1　实现 validModelOption　(f ParameterSpec, value any) bool
170.1　实现 numberOption　(value any) (float64, bool)
173.1　实现 applyPoolProfile　()
```

## model_runtime_capabilities.go

`核心/OS/Core/model_runtime_capabilities.go`

产品与共享层 · 符号清单

```text
15.1　实现 modelRuntimePrefix　(settings *Settings, prefix []Message, tools []ToolDefinition) ([]Message, []ToolDefinition)
22.1　实现 textOnlyRuntimePrefix　(prefix []Message, remoteEnvironment string) []Message
31.1　实现 textOnlyObservations　(prefix []Message) []Message
35.3　协议分支 aieyra_shell_runtime
```

## defaults.go

`核心/OS/Core/modules/defaults.go`

产品与共享层 · 符号清单

```text
29.1　实现 lockRegistry　() (*os.File, error)
79.1　实现 waitForRegistry　(ctx context.Context, maxWait time.Duration) (*os.File, error)
108.1　实现 storeObject　(ctx context.Context, pkg *Package) error
144.1　实现 ensureDefaults　(ctx context.Context) error
350.1　实现 defaultUpdate　(item Installed, pkg *Package) bool
```

## files_unix.go

`核心/OS/Core/modules/files_unix.go`

产品与共享层 · 符号清单

```text
20.1　实现 linked　(info os.FileInfo) bool
22.1　实现 singleFile　(file *os.File) error
```

## files_windows.go

`核心/OS/Core/modules/files_windows.go`

产品与共享层 · 符号清单

```text
21.1　实现 isNameSurrogateReparseTag　(tag uint32) bool
26.1　实现 linked　(info os.FileInfo) bool
37.1　实现 singleFile　(file *os.File) error
```

## host.go

`核心/OS/Core/modules/host.go`

产品与共享层 · 符号清单

```text
24.1　实现 isRestrictedOriginAddr　(addr netip.Addr) bool
37.1　实现 validHTTPSOrigin　(raw string) bool
69.1　实现 validScope　(p Permission) bool
```

## lock_unix.go

`核心/OS/Core/modules/lock_unix.go`

产品与共享层 · 符号清单

```text
21.1　实现 openRegistryLockFile　(name string) (*os.File, error)
25.1　实现 lockFile　(file *os.File) error
27.1　实现 lockContended　(err error) bool
```

## lock_windows.go

`核心/OS/Core/modules/lock_windows.go`

产品与共享层 · 符号清单

```text
20.1　实现 openRegistryLockFile　(name string) (*os.File, error)
53.1　实现 lockFile　(file *os.File) error
57.1　实现 lockContended　(err error) bool
```

## manager.go

`核心/OS/Core/modules/manager.go`

产品与共享层 · 符号清单

```text
25.1　实现 Release　struct
31.1　实现 Installed　struct
40.1　实现 receipt　struct
48.1　实现 registry　struct
55.1　实现 Snapshot　struct
59.1　实现 Request　struct
69.1　实现 Result　struct
82.1　实现 Manager　struct
99.1　实现 New　(root string, host Host) *Manager
101.1　实现 read　() (registry, error)
157.1　实现 write　(s registry) error
172.1　实现 directory　(digest string) string
173.1　实现 installedManifests　(s registry) map[string]Manifest
181.1　实现 check　(pkg *Package, s registry) Report
235.1　实现 Inspect　(ctx context.Context, source string) (Result, error)
255.1　实现 OfficialCatalogError　struct
257.1　实现 Error　() string
261.1　实现 officialIdentity　(pkg *Package) error
268.1　实现 Call　(ctx context.Context, p Request) (Result, error)
404.3　协议分支 enable
428.3　协议分支 disable
430.3　协议分支 remove
435.3　协议分支 rollback
483.1　实现 pruneGrants　(want, prior []Permission) []Permission
496.1　实现 granted　(m Manifest, grants []Permission) error
523.1　实现 healthyEnabled　(s registry) error
```

## manifest.go

`核心/OS/Core/modules/manifest.go`

产品与共享层 · 符号清单

```text
39.1　实现 isWindowsReservedBase　(segment string) bool
48.1　实现 File　struct
52.1　实现 Dependency　struct
57.1　实现 Permission　struct
62.1　实现 View　struct
67.1　实现 DataContract　struct
71.1　实现 Signature　struct
75.1　实现 Manifest　struct
97.1　实现 FileName　(s string) error
114.1　实现 hasASCIIControl　(s string, allowMultiline bool) bool
123.1　实现 validateStrictJSONValue　(dec *json.Decoder, depth int, requireLowercaseKeys bool) error
190.1　实现 validateStrictManifestObject　(raw []byte) error
205.1　实现 DecodeManifest　(raw []byte) (Manifest, error)
224.1　实现 Validate　() error
359.1　实现 contains　(values []string, value string) bool
367.1　实现 sum　(raw []byte) string
368.1　实现 signingBytes　() []byte
378.1　实现 PublisherKey　() (string, error)
393.1　实现 Host　struct
400.1　实现 Issue　struct
405.1　实现 Report　struct
412.1　实现 Check　(m Manifest, host Host, installed map[string]Manifest) Report
```

## object.go

`核心/OS/Core/modules/object.go`

产品与共享层 · 符号清单

```text
20.1　实现 LoadObject　(ctx context.Context, id, digest string) (*Package, error)
```

## package.go

`核心/OS/Core/modules/package.go`

产品与共享层 · 符号清单

```text
29.1　实现 Package　struct
35.1　实现 loadSource　(ctx context.Context, source string) (*Package, error)
42.1　实现 isUNCSource　(source string) bool
59.1　实现 ReadSourceFile　(ctx context.Context, source string, limit int64) ([]byte, error)
102.1　实现 ordinaryPath　(name string) error
138.1　实现 boundedRead　(reader io.Reader, limit int64) ([]byte, error)
146.1　实现 newPackageCollector　(ctx context.Context) (map[string][]byte, func(string, io.Reader, int64) error)
191.1　实现 readZipArchive　(ctx context.Context, archive *zip.Reader, add func(string, io.Reader, int64) error) error
226.1　实现 LoadZipBytes　(ctx context.Context, raw []byte) (*Package, error)
244.1　实现 Load　(ctx context.Context, source string) (*Package, error)
350.1　实现 FromFiles　(files map[string][]byte) (*Package, error)
383.1　实现 write　(directory string) error
```

## snapshot.go

`核心/OS/Core/modules/snapshot.go`

产品与共享层 · 符号清单

```text
23.1　实现 Resolution　struct
28.1　实现 ResolveSnapshot　(ctx context.Context, ids []string) (map[string]Resolution, error)
57.1　实现 validateRelease　(r Release) error
79.1　实现 relock　(s registry) error
100.1　实现 resolve　(ctx context.Context, s registry, id string) (Result, error)
```

## version.go

`核心/OS/Core/modules/version.go`

产品与共享层 · 符号清单

```text
20.1　实现 version　[3]uint64
22.1　实现 parseVersion　(s string) (version, error)
46.1　实现 compare　(a, b version) int
60.1　实现 Satisfies　(release, constraint string) (bool, error)
```

## native_protocols.go

`核心/OS/Core/native_protocols.go`

产品与共享层 · 符号清单

```text
20.1　实现 BuildNativeRequest　(s *Settings, messages []Message, stream bool, tools []ToolDefinition) map[string]any
25.1　实现 nativeHTTP　(ctx context.Context, s *Settings, body map[string]any, stream bool) (*http.Response, error)
51.1　实现 CompleteNative　(ctx context.Context, s *Settings, messages []Message) (Message, *Usage, error)
70.1　实现 StreamNative　(ctx context.Context, s *Settings, messages []Message, tools []ToolDefinition) <-chan Event
```

## navi_plugins.go

`核心/OS/Core/navi_plugins.go`

产品与共享层 · 符号清单

```text
11.1　实现 validateNaviCandidate　(action, value string) error
13.2　协议分支 plugin_create
18.2　协议分支 plugin_read
```

## operations_canvas.go

`核心/OS/Core/operations_canvas.go`

产品与共享层 · 符号清单

```text
28.1　实现 opsWidget　struct
47.1　实现 opsSample　struct
53.1　实现 opsProject　struct
64.1　实现 opsBoard　struct
69.1　实现 opsRequest　struct
95.1　实现 opsID　() string
96.1　实现 opsDefault　() opsBoard
104.1　实现 opsText　(s string, n int) bool
107.1　实现 opsWithin　(x int) bool
108.1　实现 opsNum　(x float64) bool
109.1　实现 validate　() error
166.1　实现 validate　() error
215.1　实现 change　(r opsRequest, desktop bool) error
244.2　协议分支 update_project
254.2　协议分支 remove_project
256.2　协议分支 setup_server
260.2　协议分支 bind_server
271.2　协议分支 sample
278.2　协议分支 replace_rows
301.2　协议分支 add_widget
329.2　协议分支 move_widget
336.2　协议分支 remove_widget
346.1　实现 opsDecode　(raw []byte, target any) error
357.1　实现 opsSummary　(root string) any
412.1　实现 operationsCanvas　(ctx context.Context, config string, args json.RawMessage, desktop bool, check func() error) (any, error)
599.1　实现 executeOperationsCanvas　(ctx context.Context, call ToolCall) ToolboxResult
```

## operations_guide.go

`核心/OS/Core/operations_guide.go`

产品与共享层 · 符号清单

```text
14.1　实现 opsShortGuide　(name string) string
16.2　协议分支 operations_canvas
18.2　协议分支 update_plan
20.2　协议分支 apply_patch
22.2　协议分支 view_image
24.2　协议分支 terminal
30.1　实现 opsCompactDefinitions　(defs []ToolDefinition) []ToolDefinition
70.1　实现 opsGuide　(ctx context.Context, name string) (any, error)
77.2　协议分支 operations_canvas
79.2　协议分支 update_plan
81.2　协议分支 apply_patch
83.2　协议分支 view_image
85.2　协议分支 terminal
```

## operations_module.go

`核心/OS/Core/operations_module.go`

产品与共享层 · 符号清单

```text
17.1　实现 opsModule　struct
24.1　实现 opsFeed　struct
31.1　实现 opsAction　struct
38.1　实现 opsPending　struct
42.1　实现 opsBinding　struct
56.1　实现 opsSafeField　(s string) bool
59.1　实现 opsSafePath　(s string) bool
70.1　实现 opsURLPart　(s string) bool
73.1　实现 action　(id string) *opsAction
81.1　实现 validate　() error
116.3　协议分支 add
125.3　协议分支 refresh
138.1　实现 validateView　() error
172.5　协议分支 class
176.5　协议分支 data-each
181.5　协议分支 data-action
222.1　实现 validateBindings　() error
251.1　实现 runAction　(r opsRequest) error
284.2　协议分支 set
286.2　协议分支 add
```

## operations_publish.go

`核心/OS/Core/operations_publish.go`

产品与共享层 · 符号清单

```text
13.1　实现 opsFromDraft　(root string, b *opsBoard, r opsRequest) (opsRequest, error)
```

## operations_server.go

`核心/OS/Core/operations_server.go`

产品与共享层 · 符号清单

```text
11.1　实现 setupServer　() error
38.1　实现 recordSample　(next *opsSample) error
61.1　实现 checkSamples　() error
```

## operations_storage.go

`核心/OS/Core/operations_storage.go`

产品与共享层 · 符号清单

```text
24.1　实现 opsRoot　(config string) (string, error)
33.1　实现 opsWorkdir　(config string) (string, error)
48.1　实现 opsVersionPath　(root, project, widget, ref string) (string, error)
56.1　实现 opsHash　(m *opsModule) string
62.1　实现 opsReadFile　(name string, limit int) ([]byte, error)
88.1　实现 opsReadModule　(dir, ref string) (*opsModule, error)
109.1　实现 opsPublishModule　(dir string, m *opsModule) error
159.1　实现 opsHydrate　(root string, b *opsBoard) error
188.1　实现 opsPersist　(root, sourceRoot string, b *opsBoard, check func() error) error
270.1　实现 opsLoadBoard　(config, root, old string) (opsBoard, string, error)
```

## operations_tools.go

`核心/OS/Core/operations_tools.go`

产品与共享层 · 符号清单

```text
9.1　实现 opsTarget　(b *opsBoard, r opsRequest) (*opsWidget, error)
24.1　实现 opsReadRows　(b *opsBoard, r opsRequest) (any, error)
46.1　实现 opsUndo　(root string, b *opsBoard, r opsRequest) error
68.1　实现 opsNeedsSnapshot　(b opsBoard) bool
78.1　实现 operationsCanvasDefinition　() ToolDefinition
```

## orchestration.go

`核心/OS/Core/orchestration.go`

产品与共享层 · 符号清单

```text
39.1　实现 executionRuntime　struct
48.1　实现 executionCell　struct
65.1　实现 cellEvent　struct
80.1　实现 newExecutionRuntime　(m *ShellManager) (*executionRuntime, error)
143.1　实现 apply　(e cellEvent)
145.2　协议分支 start
147.2　协议分支 output
152.2　协议分支 image
156.2　协议分支 nested
170.2　协议分支 finish
172.2　协议分支 cursor
178.1　实现 append　(e cellEvent) error
205.1　实现 execFailure　(code, message string) ExecResult
209.1　实现 execute　(ctx context.Context, call ToolCall, key string) (ExecResult, []ImageAttachment)
305.1　实现 abortStart　(err error)
318.1　实现 wait　(ctx context.Context, yield time.Duration, tokens int) (ExecResult, []ImageAttachment)
378.1　实现 advanceCursor　(next, column int) error
404.1　实现 closeLog　()
413.1　实现 stop　()
429.1　实现 finish　(state string, problem *ShellError)
444.1　实现 orchestrationHost　() (string, error)
466.1　实现 workerMessage　struct
478.1　实现 run　(ctx context.Context, code string)
586.3　协议分支 call
618.3　协议分支 text
636.3　协议分支 image
655.3　协议分支 store
671.3　协议分支 done
693.1　实现 call　(ctx context.Context, msg workerMessage) (json.RawMessage, error)
765.1　实现 stopSession　(id int)
774.1　实现 stopAll　(closeRuntime bool)
804.1　实现 ExecutionSnapshots　() []ExecResult
809.1　实现 TryExecutionSnapshots　() ([]ExecResult, bool)
813.1　实现 executionSnapshots　(nonblocking bool) ([]ExecResult, bool)
849.1　实现 utf8Prefix　(s string, n int) string
```

## orchestration_other.go

`核心/OS/Core/orchestration_other.go`

产品与共享层 · 符号清单

```text
16.1　实现 configureExecutionProcess　(cmd *exec.Cmd)
```

## orchestration_tools.go

`核心/OS/Core/orchestration_tools.go`

产品与共享层 · 符号清单

```text
20.1　实现 ExecRequest　struct
27.1　实现 WaitRequest　struct
34.1　实现 ExecOutput　struct
40.1　实现 NestedToolRecord　struct
47.1　实现 ExecResult　struct
59.1　实现 IsRuntimeTool　(name string) bool
60.1　实现 IsDisplayTool　(name string) bool
68.1　实现 OrchestrationToolDefinitions　() []ToolDefinition
77.1　实现 Display　() ShellResult
82.1　实现 InspectorText　() string
97.1　实现 Display　() ShellResult
101.1　实现 RuntimeToolPreview　(call ToolCall) ShellResult
130.1　实现 ToolDisplayResult　(call ToolCall, output string) (ShellResult, error)
```

## orchestration_windows.go

`核心/OS/Core/orchestration_windows.go`

产品与共享层 · 符号清单

```text
19.1　实现 configureExecutionProcess　(cmd *exec.Cmd)
```

## orchestration_worker.cjs

`核心/OS/Core/orchestration_worker.cjs`

产品与共享层 · 符号清单

```text
135.5　消息链路 vmControl.invoke　userFn
```

## output_continuation.go

`核心/OS/Core/output_continuation.go`

产品与共享层 · 符号清单

```text
20.1　实现 OutputLimitError　struct
26.1　实现 Error　() string
40.1　实现 outputContinuation　struct
49.1　实现 explicitOutput　(s *Settings, parameters json.RawMessage) bool
66.1　实现 apply　(s *Settings, parameters json.RawMessage)
76.1　实现 next　(s *Settings, parameters json.RawMessage, answer Message, input int) bool
112.1　实现 completedText　(tail string) string
```

## parameter_descriptors.go

`核心/OS/Core/parameter_descriptors.go`

产品与共享层 · 符号清单

```text
18.1　实现 validParameterPath　(f ParameterSpec) bool
22.1　实现 validProfileParameterPath　(p *APIProfile, f ParameterSpec) bool
```

## partner_scope.go

`核心/OS/Core/partner_scope.go`

产品与共享层 · 符号清单

```text
16.1　实现 homeDispatchKey　struct
18.1　实现 partnerScope　struct
23.1　实现 empty　() bool
24.1　实现 partnerKey　(ctx context.Context, program string, s partnerScope) (string, error)
56.1　实现 pairedProgram　(r AgentRecord) string
66.1　实现 partnerLead　(program string) string
68.2　协议分支 executor
70.2　协议分支 workstation
72.2　协议分支 center_lab
78.1　实现 privatePartnerLead　(r AgentRecord) string
92.1　实现 isCenterPartnerRecord　(r AgentRecord) bool
94.2　协议分支 program/center
96.2　协议分支 program/center_lab
103.1　实现 isPartnerSurfaceRecord　(r AgentRecord) bool
107.1　实现 delegatedPartnerTurnLocked　(parent, child AgentRecord) bool
123.1　实现 checkPartnerAction　(ctx context.Context, r AgentRecord, s partnerScope) error
```

## plan.go

`核心/OS/Core/plan.go`

产品与共享层 · 符号清单

```text
20.1　实现 PlanRevision　= contract.PlanRevision
21.1　实现 ResumeCondition　= contract.ResumeCondition
22.1　实现 PlanStep　= contract.PlanStep
23.1　实现 PlanPhase　= contract.PlanPhase
24.1　实现 AcceptanceResult　= contract.AcceptanceResult
25.1　实现 PlanState　= contract.PlanState
26.1　实现 PlanOperation　= contract.PlanOperation
27.1　实现 PlanUpdate　= contract.PlanUpdate
28.1　实现 PlanChange　= contract.PlanChange
29.1　实现 PlanTransition　= contract.PlanTransition
30.1　实现 PlanError　= contract.PlanError
31.1　实现 SnapshotStep　= contract.SnapshotStep
47.1　实现 planError　(code, format string, args ...any) error
50.1　实现 ClonePlan　(p *PlanState) *PlanState
51.1　实现 ValidatePlan　(p *PlanState) error
52.1　实现 ParsePlanUpdate　(args string) (PlanUpdate, error)
53.1　实现 ApplyPlanUpdate　(old *PlanState, u PlanUpdate) (*PlanTransition, error)
```

## plan_adapter.go

`核心/OS/Core/plan_adapter.go`

产品与共享层 · 符号清单

```text
14.1　实现 adaptUpdate　(u PlanUpdate) (PlanUpdate, error)
```

## config-file.cjs

`核心/OS/Core/platform/config-file.cjs`

产品与共享层 · 符号清单 · 直接引用 center-revisions.cjs、module-order.cjs、plugins.cjs、profile.cjs、project-files.cjs 等 19 处

```text
176.17　公共接口 version
176.25　公共接口 withWriteLock
176.39　公共接口 replaceConfigFile
```

## layout.go

`核心/OS/Core/platform/layout.go`

产品与共享层 · 符号清单

```text
22.1　实现 Layout　struct
34.1　实现 LegacyDataDir　(config string) string
42.1　实现 ResolveLayout　(app, config, workdir string) Layout
52.1　实现 ModuleRoot　(kind, origin string) (string, error)
55.2　协议分支 halo
57.2　协议分支 theme
59.2　协议分支 tool
61.2　协议分支 toolbox
63.2　协议分支 program
65.2　协议分支 agent
67.2　协议分支 api
69.2　协议分支 context
```

## paths.go

`核心/OS/Core/platform/paths.go`

产品与共享层 · 符号清单

```text
23.1　实现 isUnsafePlatformPath　(p string) bool
42.1　实现 AppRoot　() string
50.1　实现 ElectronPath　(root string) string
53.2　协议分支 windows
55.2　协议分支 darwin
64.1　实现 DefaultOSWorkdir　() (string, error)
68.1　实现 writableWorkdir　(dir string) error
88.1　实现 defaultOSWorkdir　(app, explicit string, userDir func() (string, error), prepare func(string) error) (string, error)
```

## process.go

`核心/OS/Core/platform/process.go`

产品与共享层 · 符号清单

```text
19.1　实现 ShellWordName　(s string) string
23.1　实现 Process　interface
32.1　实现 TerminalProcess　interface
35.1　实现 ProcessRequest　struct
```

## profile_processes.go

`核心/OS/Core/platform/profile_processes.go`

产品与共享层 · 符号清单

```text
19.1　实现 profileProcess　struct
27.1　实现 ActiveProfileProcesses　(app, config, data string) ([]int, error)
39.1　实现 splitProfileCommand　(command string) []string
90.1　实现 stripExtendedPathPrefix　(s string) string
100.1　实现 matchingProfileProcesses　(rows []profileProcess, app, config, data string) []int
```

## profile_processes_linux.go

`核心/OS/Core/platform/profile_processes_linux.go`

产品与共享层 · 符号清单

```text
24.1　实现 isIgnorableProcReadErr　(err error) bool
28.1　实现 profileProcesses　() ([]profileProcess, error)
```

## profile_processes_other.go

`核心/OS/Core/platform/profile_processes_other.go`

产品与共享层 · 符号清单

```text
16.1　实现 profileProcesses　() ([]profileProcess, error)
```

## profile_processes_windows.go

`核心/OS/Core/platform/profile_processes_windows.go`

产品与共享层 · 符号清单

```text
27.1　实现 isSafeWindowsRoot　(root string) bool
48.1　实现 anchoredWindowsPowerShell　() string
59.1　实现 profileProcesses　() ([]profileProcess, error)
```

## shell_other.go

`核心/OS/Core/platform/shell_other.go`

产品与共享层 · 符号清单

```text
30.1　实现 setNonBlockingPTYSize　(f *os.File, cols, rows uint16) error
47.1　实现 DefaultShell　() (string, error)
56.1　实现 DesktopDirectory　() string
58.1　实现 nativeShellProcess　struct
69.1　实现 StartShellProcess　(req ProcessRequest, output io.Writer) (Process, error)
130.1　实现 Write　(b []byte) (int, error)
131.1　实现 Stop　() error
143.1　实现 Wait　() (int, error)
175.1　实现 Close　()
185.1　实现 Resize　(columns, rows int) error
```

## shell_windows.go

`核心/OS/Core/platform/shell_windows.go`

产品与共享层 · 符号清单

```text
34.1　实现 anchoredWindowsExecutable　(envVar, fallbackRoot string, rel ...string) string
65.1　实现 DefaultShell　() (string, error)
88.1　实现 DesktopDirectory　() string
96.1　实现 windowsShellProcess　struct
105.1　实现 envKeyUpper　(entry string) string
117.1　实现 encodeWindowsEnvBlock　(environ []string) ([]uint16, error)
153.1　实现 StartShellProcess　(req ProcessRequest, output io.Writer) (Process, error)
285.1　实现 closeConsole　()
294.1　实现 Write　(b []byte) (int, error)
295.1　实现 Stop　() error
303.1　实现 Wait　() (int, error)
342.1　实现 Resize　(columns, rows int) error
354.1　实现 Close　()
```

## portable_control.go

`核心/OS/Core/portable_control.go`

产品与共享层 · 符号清单

```text
19.1　实现 portableGrant　struct
26.1　实现 declared　(call ToolCall) error
43.1　实现 personalExtras　(c conversationContact) []string
45.2　协议分支 all
54.1　实现 currentEpoch　() uint64
60.1　实现 enabledLocked　(id string) bool
67.1　实现 changedLocked　(name string)
97.1　实现 toolDirectoryChanged　(member string, permissions bool)
124.1　实现 stampLocked　(s *toolControl, name string) portableGrant
129.1　实现 isOpen　(name string) bool
142.1　实现 currentManualLocked　(s *toolControl, name string) bool
147.1　实现 closeManualLocked　(name string)
153.1　实现 closeManual　(name string)
165.1　实现 resetManuals　()
173.1　实现 consumeManual　(name, callID string)
194.1　实现 resumeManualLocked　(s *toolControl, name, callID, status string)
206.1　实现 issue　(name string) bool
228.1　实现 publishedLocked　(p *portableRun, active map[string]string)
249.1　实现 directoryRow　(item portableEntry, assigned []string) map[string]any
278.1　实现 portableOutcome　(output string) string
307.1　实现 readReceipts　(f string)
323.1　实现 persistReceipts　()
```

## portable_inbox.go

`核心/OS/Core/portable_inbox.go`

产品与共享层 · 符号清单

```text
19.1　实现 briefFile　() string
25.1　实现 readBriefs　() ([]linkBrief, error)
36.1　实现 projectInboxView　struct
43.1　实现 projectInboxHint　(ctx context.Context) string
97.1　实现 scopedBriefs　(data []byte, scope string) ([]linkBrief, error)
115.3　协议分支 delivered
119.3　协议分支 completed
132.1　实现 inboxPage　(messages []linkBrief, recipient string, a portableArgs) ([]linkBrief, error)
```

## portable_manual.go

`核心/OS/Core/portable_manual.go`

产品与共享层 · 符号清单

```text
14.1　实现 projectManuals　(history []Message, appendOnly bool) []Message
18.1　实现 grant　struct
```

## portable_services.go

`核心/OS/Core/portable_services.go`

产品与共享层 · 符号清单

```text
20.1　实现 portableManual　(id, program string) string
22.2　协议分支 eyra_prompt
24.2　协议分支 settings
26.2　协议分支 computer
28.2　协议分支 programs
30.2　协议分支 journal
32.2　协议分支 members
37.2　协议分支 link
49.2　协议分支 canvas
56.1　实现 portableArgs　struct
73.1　实现 portableHash　(keys ...string) string
77.1　实现 service　(ctx context.Context, name string, raw json.RawMessage) (any, error)
87.2　协议分支 eyra_prompt
89.2　协议分支 settings
91.2　协议分支 computer
93.2　协议分支 journal
101.2　协议分支 link
110.3　协议分支 projects
117.2　协议分支 canvas
128.1　实现 projectRoot　() (string, string, error)
141.1　实现 canvasRead　(a portableArgs) (any, error)
182.1　实现 member　(ctx context.Context, a portableArgs) (any, error)
195.1　实现 veraMember　(ctx context.Context, a portableArgs) (any, error)
265.1　实现 memberCard　(c conversationContact, request string, reused bool) any
269.1　实现 linkBrief　struct
283.1　实现 audience　(ctx context.Context) (string, map[string]string, error)
286.2　协议分支 eyra
289.2　协议分支 workstation
292.2　协议分支 executor
318.1　实现 deliver　(ctx context.Context, a portableArgs) (any, error)
351.2　协议分支 send
371.2　协议分支 inbox
373.2　协议分支 status
400.1　实现 memberNotice　struct
409.1　实现 memberReceipt　(call ToolCall, output string)
452.1　实现 redraw　(ctx context.Context, a portableArgs) (any, error)
```

## portable_tools.go

`核心/OS/Core/portable_tools.go`

产品与共享层 · 符号清单

```text
20.1　实现 portableEntry　struct
53.1　实现 portableID　(id string) string
54.1　实现 portableRegistered　(id string) bool
63.1　实现 toolSwitches　struct
67.1　实现 portableStamp　struct
68.1　实现 toolControl　struct
85.1　实现 load　(config string) error
113.1　实现 toolEnabled　(id string) bool
119.1　实现 portableOffice　(ctx context.Context, raw json.RawMessage) (any, error)
196.1　实现 portableKey　struct
197.1　实现 portableRun　struct
211.1　实现 portable　(ctx context.Context) *portableRun
216.1　实现 portableContext　(ctx context.Context, r AgentRecord) context.Context
262.1　实现 finish　()
280.1　实现 extras　(ctx context.Context) []string
288.1　实现 roleExtras　(ctx context.Context) []string
325.1　实现 definitions　(ctx context.Context, defs []ToolDefinition) ([]ToolDefinition, string)
399.1　实现 publish　(defs []ToolDefinition)
430.1　实现 admitted　(id string)
448.1　实现 received　(call ToolCall, result ToolReceipt)
478.1　实现 portableInput　struct
483.1　实现 unpackPortable　(call ToolCall) (a portableInput, e error)
490.1　实现 codeRoleRejects　(program, name string) bool
495.2　协议分支 members
501.1　实现 validate　(ctx context.Context, name string) error
532.1　实现 portableService　(id string) bool
534.2　协议分支 members
542.1　实现 unwrap　(ctx context.Context, call ToolCall) (ToolCall, error)
579.1　实现 toolbox　(ctx context.Context, call ToolCall) ToolboxResult
631.2　协议分支 open
644.2　协议分支 call
670.1　实现 portableChoices　() []string
671.1　实现 portableSelection　(p *contactPatch, create bool) ([]string, error)
681.2　协议分支 all
683.2　协议分支 custom
688.2　协议分支 none
715.1　实现 projectPortableContact　(row map[string]any, c conversationContact, tools []string)
734.3　协议分支 settings
738.3　协议分支 link
748.3　协议分支 workstation
750.3　协议分支 workspace
752.3　协议分支 executor
```

## portable_window.go

`核心/OS/Core/portable_window.go`

产品与共享层 · 符号清单

```text
14.1　实现 windowLease　struct
19.1　实现 windowServiceReady　(ctx context.Context) bool
27.1　实现 release　()
44.1　实现 windowOperation　(ctx context.Context, action string, args json.RawMessage) (any, error)
```

## program_agent_tools.go

`核心/OS/Core/program_agent_tools.go`

产品与共享层 · 符号清单

```text
24.1　实现 serviceCall　(ctx context.Context, name string, raw json.RawMessage) (json.RawMessage, error)
34.1　实现 primaryWorkspace　(ctx context.Context) (*Workspace, error)
59.1　实现 manage　(ctx context.Context, raw json.RawMessage) (any, error)
88.1　实现 routed　(ctx context.Context, target string, raw json.RawMessage) (json.RawMessage, error)
```

## program_agents.go

`核心/OS/Core/program_agents.go`

产品与共享层 · 符号清单

```text
36.1　实现 programAgentCreateKey　struct
38.1　实现 programAgentContextKey　struct
39.1　实现 programAgentContext　struct
45.1　实现 programContactID　(program string) string
53.1　实现 currentProgramPrompt　(id, text string) string
149.1　实现 embeddedProgram　(program string) bool
159.1　实现 ensureProgramContacts　(extra ...programagent.Definition) error
223.5　协议分支 browser
225.5　协议分支 center
227.5　协议分支 link
432.1　实现 programModel　(c conversationContact) (string, error)
440.1　实现 selectedProgramModel　(s *Settings, c conversationContact) (string, error)
451.1　实现 chatProgram　(id string) bool
458.1　实现 linoOfficeEnabled　(stage ReleaseStage) bool
462.1　实现 programUsesTools　(stage ReleaseStage, id string) bool
478.1　实现 programRoleOptions　(id string) []string
489.1　实现 editedProgramTools　(c conversationContact, options, requested []string) ([]string, error)
506.1　实现 programToolList　(requested []string, program ...string) ([]string, error)
548.1　实现 programPermissions　(ctx context.Context, tools []string) context.Context
555.1　实现 programContact　(r AgentRecord) (conversationContact, bool)
561.1　实现 withProgramAgent　(ctx context.Context, r AgentRecord) context.Context
568.1　实现 valid　(ctx context.Context) error
586.1　实现 programAgentCall　(ctx context.Context, m *AgentManager, raw json.RawMessage) (any, error)
700.1　实现 syncInstalledProgramContacts　(ctx context.Context) error
752.1　实现 stopDisabledProgramTurns　(enabled map[string]bool) error
780.1　实现 installedProgramAvailable　(ctx context.Context, id string) error
```

## program_browser.go

`核心/OS/Core/program_browser.go`

产品与共享层 · 符号清单

```text
17.1　实现 scopedProgramTools　(id string, tools []string) []string
51.1　实现 browserReady　() bool
60.1　实现 naviBinding　(ctx context.Context) (programAgentContext, bool)
118.1　实现 browserInteger　(name string) bool
120.2　协议分支 offset
126.1　实现 naviToolDefinition　() ToolDefinition
143.1　实现 browserArguments　(raw string) (json.RawMessage, string, error)
225.1　实现 executeNaviBrowser　(ctx context.Context, call ToolCall) ToolboxResult
```

## program_coding.go

`核心/OS/Core/program_coding.go`

产品与共享层 · 符号清单

```text
23.1　实现 codingScopeID　() string
25.1　实现 codingGroupCreateKey　struct
27.1　实现 codingRecord　(r AgentRecord) bool
31.1　实现 codingCanvasContact　(c conversationContact) bool
35.1　实现 codingModel　(c conversationContact, overrides ...string) (string, error)
57.1　实现 codingProgram　(ctx context.Context, m *AgentManager, open bool) (any, error)
185.1　实现 retryCodingMember　(g *conversationGroup, p groupPatch) (any, error)
209.1　实现 retryGroupExecution　(g *conversationGroup, member *groupMember, p groupPatch) (any, error)
223.1　实现 retryGroupMember　(g *conversationGroup, member *groupMember, p groupPatch, prefix string) (any, error)
259.1　实现 codingGroupAction　(g *conversationGroup, action string) error
```

## program_coding_project.go

`核心/OS/Core/program_coding_project.go`

产品与共享层 · 符号清单

```text
27.1　实现 codingProjectState　struct
37.1　实现 sameCodingProjectRoot　(a, b string) bool
45.1　实现 readCodingProject　() (codingProjectState, error)
61.1　实现 codingProjectCall　(raw json.RawMessage) (any, error)
```

## program_delegation.go

`核心/OS/Core/program_delegation.go`

产品与共享层 · 符号清单

```text
23.1　实现 executorDispatchSource　(ctx context.Context) bool
29.1　实现 browserDispatchReady　(ctx context.Context) bool
42.1　实现 executorDispatchDefinition　() ToolDefinition
44.1　实现 specialistDispatchDefinition　(browser bool, computer ...bool) ToolDefinition
57.1　实现 departmentReady　(ctx context.Context, id string, settings *Settings) bool
59.2　协议分支 operations
90.1　实现 homeDispatchRoutes　(ctx context.Context, settings *Settings) []string
108.1　实现 dispatchAllowed　(ctx context.Context, id, action string) bool
114.2　协议分支 executor
116.2　协议分支 workstation
118.2　协议分支 browser
120.2　协议分支 operations
126.1　实现 dispatchSchema　(programs []string) ToolDefinition
147.1　实现 motherProgramCall　(ctx context.Context, real AgentRecord, scope string, raw json.RawMessage) (any, error)
151.1　实现 motherProgramCallWithSession　(ctx context.Context, real AgentRecord, scope, homeSession string, hasHomeSession bool, raw json.RawMessage) (
277.1　实现 ownsProgramDelegation　(target AgentRecord, scope string) bool
286.1　实现 programAssignmentBrief　(program, brief, message, envelope string) string
297.1　实现 programDelegationAction　(tool, action string) bool
301.1　实现 programReceiptInput　(action string, args map[string]json.RawMessage) json.RawMessage
312.1　实现 programReceiptOutput　(output string) json.RawMessage
344.1　实现 pendingProgramResult　(msg workspaceMessage) bool
348.1　实现 archivedProgramResultReadLocked　(msg workspaceMessage) bool
370.1　实现 programResultRead　(history []Message, msg workspaceMessage) bool
408.1　实现 programResultArguments　(call ToolCall) map[string]json.RawMessage
411.2　协议分支 agents
413.2　协议分支 toolbox
424.1　实现 programResultTarget　struct
431.1　实现 pendingProgramWaits　(history []Message) []programResultTarget
485.1　实现 awaitProgramDelivery　(ctx context.Context, history []Message, observed map[programResultTarget]bool) (string, error)
519.1　实现 codingResultBrief　(record AgentRecord) string
521.2　协议分支 completed
523.2　协议分支 cancelled
525.2　协议分支 persistence_failed
527.2　协议分支 timed_out
534.3　协议分支 provider_unavailable
538.3　协议分支 empty_final
540.3　协议分支 invalid_tool_response
549.1　实现 recordCodingLinkBrief　(room *conversationGroup, msg groupMessage, generation int) error
607.1　实现 partnerDelegateReopenKey　struct
609.1　实现 centerBudgetKey　struct
615.1　实现 centerTurnBudget　struct
621.1　实现 activeCenterBudget　() *centerTurnBudget
630.1　实现 partnerDispatchAllowedLocked　(o conversationLinkOrigin, child AgentRecord, coding bool) bool
649.1　实现 partnerDelegationAllowed　(fromProgram, toProgram string) bool
653.1　实现 partnerDelegate　(ctx context.Context, args map[string]any) (map[string]any, error)
729.2　协议分支 result
772.2　协议分支 cancel
790.2　协议分支 send
```

## program_image_scope.go

`核心/OS/Core/program_image_scope.go`

产品与共享层 · 符号清单

```text
20.1　实现 canvasImageOwner　struct
27.1　实现 canvasImageModel　struct
33.1　实现 canvasImageBinding　struct
44.1　实现 canvasImageReply　struct
50.1　实现 canvasImageKey　struct
57.1　实现 canvasOwner　(project string) (canvasImageOwner, error)
65.1　实现 canvasModel　(choice imageGenChoice) canvasImageModel
69.1　实现 canvasImageOption　struct
86.1　实现 canvasImageOptions　(config string, project string) (any, error)
89.1　实现 canvasOptionsWithOffers　(config string, project string, cloud *canvasCloud, contact *conversationContact) (any, error)
128.1　实现 canvasSupportsEdit　(c imageGenChoice) bool
135.1　实现 prepare　(config string, a *imageBatchArgs) error
167.1　实现 checkModel　(c imageGenChoice, operation string) error
179.1　实现 checkCanvasBatch　(ctx context.Context, batch *imageBatch, creating bool) error
198.1　实现 canvasCancelPath　(dir, id string) string
199.1　实现 markCanvasCancelled　(dir string, b *imageBatch) error
206.1　实现 canvasCancelled　(dir, id string) bool
```

## program_image_view.go

`核心/OS/Core/program_image_view.go`

产品与共享层 · 符号清单

```text
21.1　实现 programToolImages　(ctx context.Context, shell *ShellManager, call ToolCall, result *ToolboxResult) []ImageAttachment
45.2　协议分支 images.view
```

## program_images.go

`核心/OS/Core/program_images.go`

产品与共享层 · 符号清单

```text
27.1　实现 programImageRun　struct
33.1　实现 programImageConfiguration　(choice imageGenChoice) string
43.1　实现 programImages　(ctx context.Context, raw json.RawMessage) (any, error)
90.2　协议分支 create
```

## program_videos.go

`核心/OS/Core/program_videos.go`

产品与共享层 · 符号清单

```text
21.1　实现 programVideoSession　(ctx context.Context) (*AgentManager, AgentRecord, error)
58.1　实现 programVideos　(ctx context.Context, raw json.RawMessage) (any, error)
```

## project_board.go

`核心/OS/Core/project_board.go`

产品与共享层 · 符号清单

```text
20.1　实现 mapStep　struct
37.1　实现 mapLog　struct
42.1　实现 mapCard　struct
49.1　实现 boardNode　struct
56.1　实现 boardData　struct
82.1　实现 boardStamp　(dir string, g navigationGrant) string
91.1　实现 boardLog　(dir, token string) mapLog
99.1　实现 boardShelf　(dir string) ([]mapCard, error)
110.1　实现 isMapDoc　(name string) bool
117.1　实现 recentMapSteps　(rows []mapStep, limit int) []mapStep
121.3　协议分支 workspace
123.3　协议分支 executor
131.3　协议分支 workspace
136.3　协议分支 executor
147.1　实现 projectBoard　(dir string, compact bool) boardData
169.1　实现 rankedPath　struct
189.3　协议分支 readme.md
191.3　协议分支 main.go
286.1　实现 boardCommand　(dir string, a navigationRequest) (any, error)
290.2　协议分支 focus
297.2　协议分支 list
341.1　实现 mapPath　(root, workdir, name string) string
360.1　实现 mapReceipt　(g navigationGrant, role string, call ToolCall, r ToolReceipt) []mapStep
376.2　协议分支 apply_patch
399.5　协议分支 add
414.2　协议分支 glob_files
439.2　协议分支 edit_file
464.2　协议分支 exec_command
496.2　协议分支 project_map
523.3　协议分支 board
531.3　协议分支 proposal
541.3　协议分支 verify
554.3　协议分支 note
599.1　实现 recordMapReceipt　(ctx context.Context, call ToolCall, r *ToolReceipt, digest string)
601.2　协议分支 apply_patch
634.1　实现 attachMapFileVersion　(dir string, g navigationGrant, step mapStep, digest string, r *ToolReceipt)
636.2　协议分支 read_file
641.2　协议分支 edit_file
655.1　实现 commitMapSteps　(dir string, g navigationGrant, steps []mapStep, actor *AgentRecord, digest string) bool
```

## project_document.go

`核心/OS/Core/project_document.go`

产品与共享层 · 符号清单

```text
24.1　实现 codeDocumentDependency　struct
29.1　实现 codeDocumentRequest　struct
49.1　实现 codeDocument　struct
62.1　实现 codeDocumentAllowed　(name string) bool
67.1　实现 codeDocumentDigest　(data []byte) string
74.1　实现 codeDocumentBytes　(root *os.Root, name string) ([]byte, fs.FileMode, string, error)
105.1　实现 codeDocument　(root *os.Root, name string) (codeDocument, error)
112.1　实现 readCodeVersion　(root *os.Root, name string, recheck bool) (codeDocument, error)
143.1　实现 encode　(text string) ([]byte, error)
162.1　实现 codeList　(ctx context.Context, a codeDocumentRequest) (any, error)
210.1　实现 codeSearch　(ctx context.Context, a codeDocumentRequest) (any, error)
233.1　实现 documentCurrent　(ctx context.Context, dir string, g navigationGrant) error
244.1　实现 projectDocument　(ctx context.Context, raw json.RawMessage) (any, error)
271.2　协议分支 document_read
333.2　协议分支 document_receipt
335.2　协议分支 document_preview
337.2　协议分支 document_proposal
```

## project_document_commit.go

`核心/OS/Core/project_document_commit.go`

产品与共享层 · 符号清单

```text
21.1　实现 codeDocumentTicket　struct
31.1　实现 documentTicket　(proof, id string, issue bool) (codeDocumentTicket, error)
58.1　实现 documentChange　(before, after string) map[string]any
73.1　实现 documentDependencies　(a codeDocumentRequest) ([]codeDocumentDependency, error)
102.1　实现 checkDocumentDependencies　(ctx context.Context, root *os.Root, deps []codeDocumentDependency) error
115.1　实现 validDocumentBuffer　(value json.RawMessage) bool
129.1　实现 codeDocumentReceipt　struct
137.1　实现 receiptScope　(a codeDocumentRequest) string
141.1　实现 matchesReceipt　(name string, r codeDocumentReceipt) bool
156.1　实现 inspectDocumentReceipt　(ctx context.Context, dir string, g navigationGrant, a codeDocumentRequest) (any, error)
188.1　实现 answer　(s surveyIndex, a codeDocumentRequest, replay bool) map[string]any
198.1　实现 documentWriteLock　(root, name string) func()
209.1　实现 reviewDocument　(ctx context.Context, dir string, g navigationGrant, a codeDocumentRequest) (any, error)
315.1　实现 commitDocument　(ctx context.Context, root *os.Root, dir string, g navigationGrant, a codeDocumentRequest,
```

## project_document_other.go

`核心/OS/Core/project_document_other.go`

产品与共享层 · 符号清单

```text
12.1　实现 codeDocumentIdentity　(file *os.File) (string, bool)
```

## project_document_proposal.go

`核心/OS/Core/project_document_proposal.go`

产品与共享层 · 符号清单

```text
15.1　实现 pairedNavigationDefinition　(program string, readContent bool) ToolDefinition
28.1　实现 codeProposalInput　struct
40.1　实现 codeProposal　struct
52.1　实现 clearDocumentProposals　(dir string)
61.1　实现 dropDocumentProposal　(dir, id string) bool
73.1　实现 liveDocumentProposal　(dir, binding string) *codeProposal
83.1　实现 queueDocumentProposal　(dir string, p *codeProposal) (*codeProposal, error)
106.1　实现 proposeDocument　(ctx context.Context, dir string, p programAgentContext, arguments string) (any, error)
164.1　实现 checkDocumentProposal　(dir string, a codeDocumentRequest, d codeDocument, deps []codeDocumentDependency) error
176.1　实现 pendingDocumentProposal　(ctx context.Context, dir string, g navigationGrant, a codeDocumentRequest) (any, error)
```

## project_document_windows.go

`核心/OS/Core/project_document_windows.go`

产品与共享层 · 符号清单

```text
11.1　实现 codeDocumentIdentity　(file *os.File) (string, bool)
```

## project_documents.go

`核心/OS/Core/project_documents.go`

产品与共享层 · 符号清单

```text
10.1　实现 probeDocument　(ctx context.Context, b []byte, m researchMatch, terms []string, snippets, collect bool) (researchMatch, strin
44.1　实现 locateDocument　(ctx context.Context, b []byte, row map[string]any)
```

## project_evidence.go

`核心/OS/Core/project_evidence.go`

产品与共享层 · 符号清单

```text
21.1　实现 investigationRecord　struct
31.1　实现 openResearchDB　(ctx context.Context, dir string, write bool) (*sql.DB, error)
68.1　实现 researchLedger　(ctx context.Context, dir string, a navigationRequest, author string) (any, error)
118.1　实现 applyLedger　(ctx context.Context, db *sql.DB, scope string, a navigationRequest, author string) (any, error)
119.1　实现 obj　= map[string]any
207.1　实现 recordBasis　(ctx context.Context, items []researchItem) (string, string)
262.1　实现 recheckRecord　(ctx context.Context, items []researchItem, basis string) string
```

## project_impact.go

`核心/OS/Core/project_impact.go`

产品与共享层 · 符号清单

```text
13.1　实现 current　(name string) bool
20.1　实现 surveyGraph　struct
26.1　实现 graph　() surveyGraph
86.1　实现 basis　(g surveyGraph, origin string) string
91.1　实现 evidenceGraph　(g surveyGraph, origin string) (string, []string, bool)
129.1　实现 surveyTestPath　(name string) bool
135.1　实现 surveyLocation　struct
141.1　实现 impact　(file string) map[string]any
187.3　协议分支 package.json
```

## project_navigation.go

`核心/OS/Core/project_navigation.go`

产品与共享层 · 符号清单

```text
20.1　实现 navigationGrant　struct
25.1　实现 navigationKey　struct
26.1　实现 navigationRequest　struct
44.1　实现 navigationLock　(dir string) func()
53.1　实现 navigationDir　(config, project string) string
56.1　实现 navigationLoad　(dir, project string) (navigationGrant, bool)
68.1　实现 navigationIndex　(dir string, g navigationGrant) (surveyIndex, error)
85.1　实现 navigationSave　(dir string, s surveyIndex) error
91.1　实现 projectNavigation　(ctx context.Context, raw json.RawMessage) (any, error)
109.2　协议分支 attach
132.2　协议分支 allow_content
152.2　协议分支 detach
158.2　协议分支 status
199.1　实现 navigationBinding　(g navigationGrant) string
202.1　实现 visitedCurrent　() int
214.1　实现 navigationContext　(ctx context.Context, config string, r AgentRecord) context.Context
228.1　实现 activeNavigation　(ctx context.Context) (programAgentContext, navigationGrant, bool)
238.1　实现 navigationDefinition　() ToolDefinition
245.1　实现 sourceReference　(name, sha string) string
252.1　实现 resolveEditReceipt　(dir string, g navigationGrant, r AgentRecord) bool
282.1　实现 navigateProject　(ctx context.Context, call ToolCall) any
338.1　实现 act　(ctx context.Context, a navigationRequest, author string) (any, error)
349.2　协议分支 probe
351.2　协议分支 expand
353.2　协议分支 survey
357.2　协议分支 find
363.2　协议分支 verify
```

## project_plan.go

`核心/OS/Core/project_plan.go`

产品与共享层 · 符号清单

```text
18.1　实现 projectPlanAction　struct
27.1　实现 projectSection　struct
37.1　实现 projectBook　struct
44.1　实现 projectSheet　struct
60.1　实现 planBinding　(dir, id string) string
68.1　实现 planScope　(dir, id string) string
75.1　实现 loadProjectBook　(dir, id string) (projectBook, error)
93.1　实现 save　(dir string) error
106.1　实现 view　(scope string, a projectPlanAction, desktop bool) projectSheet
160.1　实现 append　(scope, actor, section, text string)
175.1　实现 projectPlan　(ctx context.Context, id string, a projectPlanAction, actor string) (projectSheet, error)
184.3　协议分支 review
215.2　协议分支 record
217.3　协议分支 user
221.3　协议分支 workspace
232.2　协议分支 clear
277.1　实现 planTool　(ctx context.Context, raw json.RawMessage) (any, error)
```

## project_probe.go

`核心/OS/Core/project_probe.go`

产品与共享层 · 符号清单

```text
19.1　实现 ResearchOptions　struct
36.1　实现 researchItem　struct
49.1　实现 projectResearchDefinition　() ToolDefinition
58.1　实现 researchKind　(name string) string
60.2　协议分支 .csv
62.2　协议分支 .json
64.2　协议分支 .md
71.1　实现 limit　() int
78.1　实现 researchMatch　struct
99.1　实现 researchCoverage　struct
118.1　实现 researchPage　struct
123.1　实现 researchText　(s string, terms []string) string
135.1　实现 researchExcerpt　(line string, terms []string, limit int) string
164.1　实现 probeTerms　(a navigationRequest) ([]string, error)
170.3　协议分支 code
196.1　实现 probeFile　(ctx context.Context, root *os.Root, name string, terms []string, snippets, collect, document bool) (researchM
293.1　实现 probeExact　(ctx context.Context, a navigationRequest) (any, error)
297.1　实现 scanPage　(ctx context.Context, a navigationRequest, collect bool) (any, error)
383.1　实现 candidate　struct
483.1　实现 checkResearchItem　(root *os.Root, it researchItem) ([]byte, string)
502.1　实现 locate　(ctx context.Context, b []byte, row map[string]any)
550.1　实现 expand　(ctx context.Context, a navigationRequest) (any, error)
562.1　实现 obj　= map[string]any
```

## project_retrieval.go

`核心/OS/Core/project_retrieval.go`

产品与共享层 · 符号清单

```text
16.1　实现 considerPassage　(u projectcog.TextUnit, terms []string, seen *uint16)
38.1　实现 usePassage　(u projectcog.TextUnit)
50.1　实现 probe　(ctx context.Context, a navigationRequest) (any, error)
166.1　实现 emptySearch　struct
173.1　实现 confirmEmpty　(ctx context.Context, q *emptySearch) (string, string)
194.1　实现 freshSurvey　(ctx context.Context) (surveyIndex, error)
```

## project_review.go

`核心/OS/Core/project_review.go`

产品与共享层 · 符号清单

```text
14.1　实现 explicitPlanReviewKey　struct
16.1　实现 confirmedPlanReview　(ctx context.Context, r AgentRecord, key string) string
27.1　实现 reviewStamp　struct
38.1　实现 pending　() bool
39.1　实现 key　(project string) string
40.1　实现 reviewOrigin　(project string) conversationLinkOrigin
43.1　实现 reviewTurn　(r AgentRecord) (string, string)
55.1　实现 planPacket　(v projectSheet) string
70.1　实现 controlReview　(ctx context.Context, id string, a projectPlanAction) (projectSheet, error)
197.1　实现 runPlanReview　(ctx context.Context, job *agentJob, r AgentRecord, settings *Settings, project, key string) (string, error)
```

## project_survey.go

`核心/OS/Core/project_survey.go`

产品与共享层 · 符号清单

```text
26.1　实现 surveyFile　struct
33.1　实现 surveyEvidence　struct
38.1　实现 surveyIndex　struct
61.1　实现 surveyAllowed　(s string) bool
70.3　协议分支 node_modules
77.1　实现 surveySource　(s string) bool
79.2　协议分支 .go
85.1　实现 surveySizeLimit　(name string) int64
92.1　实现 openRoot　() (*os.Root, error)
102.1　实现 surveyOpen　(root *os.Root, name string, dir bool) (*os.File, error)
126.1　实现 surveyRead　(root *os.Root, name string, old surveyFile) (surveyFile, []byte, error)
171.1　实现 advance　(ctx context.Context, maxFiles int) error
235.6　协议分支 AGENTS.md
269.1　实现 review　(query string) map[string]any
358.1　实现 refreshSurveyFile　(root *os.Root, name string) (string, error)
```

## project_tables.go

`核心/OS/Core/project_tables.go`

产品与共享层 · 符号清单

```text
18.1　实现 cellVisitor　func(sheet, cell, value string, header []string) bool
20.1　实现 tableColumn　(i int) string
27.1　实现 tableHeader　(row []string) []string
37.1　实现 researchTable　(ctx context.Context, name string, b []byte, visit cellVisitor) error
69.1　实现 sheetText　struct
76.1　实现 text　() string
85.1　实现 sheetRow　struct
100.1　实现 researchWorkbook　(ctx context.Context, b []byte, visit cellVisitor) error
227.5　协议分支 s
233.5　协议分支 inlineStr
```

## document.go

`核心/OS/Core/projectcog/document.go`

产品与共享层 · 符号清单

```text
20.1　实现 TextUnit　struct
24.1　实现 Document　struct
34.1　实现 add　(u TextUnit) error
45.1　实现 IsDocument　(name string) bool
47.2　协议分支 .pdf
52.1　实现 Extract　(ctx context.Context, name string, b []byte) (out Document, err error)
60.2　协议分支 .docx
62.2　协议分支 .pdf
75.1　实现 word　(ctx context.Context, b []byte) error
126.4　协议分支 body
128.4　协议分支 del
131.4　协议分支 p
140.4　协议分支 t
144.4　协议分支 tab
148.4　协议分支 br
188.1　实现 checkPDFStreamValue　(ctx context.Context, val pdf.Value, budget *int64, depth int, nodes *int) error
241.1　实现 pages　(ctx context.Context, b []byte) (err error)
```

## json.go

`核心/OS/Core/projectcog/json.go`

产品与共享层 · 符号清单

```text
14.1　实现 JSONReferences　(source string, b []byte, allow func(string) bool) []string
```

## rank.go

`核心/OS/Core/projectcog/rank.go`

产品与共享层 · 符号清单

```text
16.1　实现 Ranked　struct
23.1　实现 BM25　(ctx context.Context, docs map[string]string, terms []string) ([]Ranked, error)
88.1　实现 Cosine　(ctx context.Context, docs map[string]string, terms []string) ([]Ranked, error)
```

## source.go

`核心/OS/Core/projectcog/source.go`

产品与共享层 · 符号清单

```text
18.1　实现 utf8Prefix　(s string, n int) string
27.1　实现 workspaceHash　(b []byte) string
29.1　实现 MapSymbol　struct
35.1　实现 MapFile　struct
51.1　实现 Language　(name string) string
53.2　协议分支 .go
55.2　协议分支 .js
57.2　协议分支 .ts
59.2　协议分支 .py
61.2　协议分支 .rs
63.2　协议分支 .java
65.2　协议分支 .cs
67.2　协议分支 .c
69.2　协议分支 .md
74.1　实现 Parse　(name string, b []byte) MapFile
```

## terms.go

`核心/OS/Core/projectcog/terms.go`

产品与共享层 · 符号清单

```text
12.1　实现 Terms　(s string) []string
48.1　实现 Variants　(terms []string) []string
```

## prompt.go

`核心/OS/Core/prompt.go`

产品与共享层 · 符号清单

```text
35.1　实现 Layer　struct
45.1　实现 Empty　() bool
48.1　实现 LayerIDs　() []string
51.1　实现 layerSpec　(id string) (file, title string, ok bool)
53.2　协议分支 thinking
55.2　协议分支 self
57.2　协议分支 work
59.2　协议分支 boundary
66.1　实现 PromptLayer　(dir, id string) (Layer, error)
75.1　实现 promptLayerFile　(id string, locate func(string) (string, error)) (Layer, error)
111.1　实现 LoadPromptLayers　(dir string) ([]Layer, error)
114.1　实现 readLayerSet　(dir string, ids []string) ([]Layer, error)
128.1　实现 DefaultPromptResourceDir　() string
132.1　实现 LoadPromptLayersWithDefaults　(dir, defaults string) ([]Layer, error)
137.1　实现 loadPromptLayers　(dir string, ids []string, fallbackLayer func(string) (Layer, error)) ([]Layer, error)
163.1　实现 AssemblePrompt　(layers []Layer) string
177.1　实现 NormalizePrompt　(raw string) string
197.1　实现 ResolvePromptDir　(explicit string) string
243.1　实现 DefaultPromptDir　() string
256.1　实现 PromptStatus　struct
269.1　实现 LoadPrompts　(dir string) (PromptStatus, error)
312.1　实现 MissingPromptFiles　(dir string) []string
339.1　实现 matrixPromptDir　(dir string) string
```

## prompt_locations.go

`核心/OS/Core/prompt_locations.go`

产品与共享层 · 符号清单

```text
31.1　实现 runtimePromptIndex　() (*resources.PromptIndex, error)
54.1　实现 promptResourcePath　(name string) (string, error)
```

## prompt_sections.go

`核心/OS/Core/prompt_sections.go`

产品与共享层 · 符号清单

```text
14.1　实现 fixedEyraPrompt　(dir string) (PromptStatus, bool, error)
```

## provider.go

`核心/OS/Core/provider.go`

产品与共享层 · 符号清单

```text
23.1　实现 SnapshotActiveProfile　() error
56.1　实现 APIProfile　struct
100.1　实现 GenericAdapter　() bool
101.1　实现 modelRoute　() adapter.Route
116.1　实现 adapterStamp　() *protocol.AdapterStamp
124.1　实现 ProviderIdentity　() string
140.1　实现 ModelName　() string
```

## provider_http.go

`核心/OS/Core/provider_http.go`

产品与共享层 · 符号清单

```text
21.1　实现 WithProviderSession　(ctx context.Context, id string) context.Context
28.1　实现 WithProviderTurnState　(ctx context.Context, existing ...*transport.TurnState) context.Context
34.1　实现 OpenCode　() bool
38.1　实现 OpenRouter　() bool
42.1　实现 ChatReasoningField　() string
50.1　实现 NativeOutputLimit　() int
61.1　实现 providerHeaders　(r *http.Request)
65.1　实现 providerSessionIdentity　(record AgentRecord) string
77.1　实现 withPromptCacheKey　(ctx context.Context, s *Settings, r *ResponsesRequest) *ResponsesRequest
97.1　实现 withChatPromptCacheKey　(ctx context.Context, s *Settings, r *ChatRequest) *ChatRequest
```

## provider_images.go

`核心/OS/Core/provider_images.go`

产品与共享层 · 符号清单

```text
19.1　实现 requestImages　(supported bool, config string) request.ResolveImages
```

## provider_request.go

`核心/OS/Core/provider_request.go`

产品与共享层 · 符号清单

```text
18.1　实现 parameterProfile　(s *Settings) parameters.Profile
41.1　实现 requestProfile　(s *Settings, stream bool) request.Profile
```

## redaction_json.go

`核心/OS/Core/redaction_json.go`

产品与共享层 · 符号清单

```text
14.1　实现 redactSecretEncodings　(text string, keys []string) string
```

## request_retry.go

`核心/OS/Core/request_retry.go`

产品与共享层 · 符号清单

```text
25.1　实现 RetryInfo　= protocol.RetryInfo
37.1　实现 modelResponseTimeout　struct
42.1　实现 Error　() string
59.1　实现 Unwrap　() error
63.1　实现 LongThinkingError　struct
68.1　实现 Error　() string
72.1　实现 Unwrap　() error
76.1　实现 markGeminiTransient　(s *Settings, err error) error
91.1　实现 retryContextKey　struct
92.1　实现 retryOptions　struct
102.1　实现 WithResponseRetry　(ctx context.Context, beforeRetry func(RetryInfo) error) context.Context
108.1　实现 withResponseRetryCallbacks　(ctx context.Context, afterAttempt, beforeRetry func(RetryInfo) error) context.Context
113.1　实现 withoutRequestRetry　(ctx context.Context) context.Context
117.1　实现 retryAfter　(value string, now time.Time) time.Duration
119.1　实现 transientRequestError　(err error) string
121.1　实现 streamAttempt　(parent context.Context, first, idle time.Duration) (context.Context, func(), func())
171.1　实现 modelResponseEvent　(event Event) bool
183.1　实现 retryStream　(ctx context.Context, send func(Event) error, run func(context.Context, func(Event) error) error) error
```

## responses.go

`核心/OS/Core/responses.go`

产品与共享层 · 符号清单

```text
32.1　实现 Protocol　() string
48.1　实现 ResponseReasoning　= request.ResponseReasoning
49.1　实现 ResponsesRequest　= request.ResponsesRequest
51.1　实现 rawJSON　(v any) json.RawMessage
55.1　实现 searchEnabled　(s *Settings, available bool) bool
73.1　实现 declaredTools　(messages []Message, definitions []ToolDefinition) ([]ToolDefinition, bool)
80.1　实现 BuildResponsesRequest　(s *Settings, messages []Message, stream bool, tools []ToolDefinition) *ResponsesRequest
93.1　实现 responsesHTTP　(ctx context.Context, req *ResponsesRequest) (*http.Response, error)
133.1　实现 CompleteResponses　(ctx context.Context, s *Settings, messages []Message) (Message, *Usage, error)
151.1　实现 responsesUsage　(s *Settings, u *Usage) *Usage
164.1　实现 responsesErrorWithHTTPStatus　(err error, status int) error
172.1　实现 pingResponses　(ctx context.Context, s *Settings) (string, error)
181.1　实现 StreamResponses　(ctx context.Context, s *Settings, messages []Message, tools []ToolDefinition) <-chan Event
```

## role_media.go

`核心/OS/Core/role_media.go`

产品与共享层 · 符号清单

```text
12.1　实现 mediaOwner　struct
16.1　实现 mediaSelection　struct
20.1　实现 mediaDefaults　struct
26.1　实现 mediaContact　(c conversationContact) mediaOwner
32.1　实现 mediaCaller　(ctx context.Context) (mediaOwner, error)
71.1　实现 resolve　(owner mediaOwner, kind string) (string, string)
90.1　实现 mediaFor　(config string, owner mediaOwner, kind string) (string, string)
98.1　实现 roleImageDefaults　(config string, owner mediaOwner) ([]string, bool)
108.1　实现 mediaImageChoice　(config string, owner mediaOwner, explicit string) imageGenChoice
134.1　实现 boundImageChoice　(config, profile string) imageGenChoice
```

## runtime_context.go

`核心/OS/Core/runtime_context.go`

产品与共享层 · 符号清单

```text
39.1　实现 runtimeContextUpdate　struct
44.1　实现 validate　() error
62.1　实现 runtimeContextDelta　(history, observations []Message) runtimeContextUpdate
68.1　实现 runtimeDelta　(history, observations []Message, home bool) runtimeContextUpdate
112.1　实现 restorePortableScope　(short, observations, delta []Message) []Message
116.3　协议分支 os_toolbox
139.1　实现 decodeRuntimeContext　(raw json.RawMessage) (runtimeContextUpdate, error)
```

## runtime_hygiene.go

`核心/OS/Core/runtime_hygiene.go`

产品与共享层 · 符号清单

```text
29.1　实现 runtimeHygieneResult　struct
42.1　实现 sweepRuntimeHygiene　(config string) runtimeHygieneResult
46.1　实现 sweepRuntimeHygieneAt　(config string, now time.Time, grace time.Duration) (result runtimeHygieneResult)
74.1　实现 sweepStaleMatrixAPI　(dir string, now time.Time, grace time.Duration) int
154.1　实现 sweepOrphanRuntimeLocks　(dir, excludeLockPath string, now time.Time, grace time.Duration) int
216.1　实现 sweepStaleSettingsObserved　(dir string, now time.Time, grace time.Duration) int
300.1　实现 removeEmptyRuntimeLock　(lockPath, dirPath string)
```

## runtime_resources.go

`核心/OS/Core/runtime_resources.go`

产品与共享层 · 符号清单

```text
30.1　实现 ResourceRoot　() string
47.1　实现 readPromptResource　(name string) (string, error)
100.1　实现 runtimePrompt　(name string) string
105.1　实现 formatPromptText　(text string, args ...any) string
132.1　实现 jsonResource　struct
137.1　实现 catalogResource　= catalog.Catalog
145.1　实现 currentCatalog　() catalogResource
164.1　实现 configResource　(name string) ([]byte, error)
193.1　实现 ReadRuntimeConfig　(name string, target any) error
204.1　实现 validatePromptResources　() error
228.1　实现 validateRuntimeResources　() error
246.1　实现 DataDir　(config string) string
251.1　实现 UsePrivateProfile　(config string) (func(), error)
254.1　实现 ValidatePrivateProfile　(config string) error
257.1　实现 PrivatePaths　(config string) storage.Paths
```

## sera.go

`核心/OS/Core/sera.go`

产品与共享层 · 符号清单

```text
16.1　实现 ownPrompt　(ctx context.Context, raw json.RawMessage) (any, error)
28.2　协议分支 inspect
33.2　协议分支 self
41.1　实现 seraStockTools　(tools []string) bool
56.1　实现 seraEnabled　(stage ReleaseStage) bool
59.1　实现 sera　(ctx context.Context, raw json.RawMessage) (any, error)
75.2　协议分支 update_status
89.2　协议分支 adapters
94.1　实现 settingsReceipt　(ctx context.Context, raw json.RawMessage) (any, error)
```

## sera_adapters.go

`核心/OS/Core/sera_adapters.go`

产品与共享层 · 符号清单

```text
17.1　实现 seraAdapter　(ctx context.Context, action string, raw json.RawMessage) (any, error)
```

## session.go

`核心/OS/Core/session.go`

产品与共享层 · 符号清单

```text
28.1　实现 SessionState　struct
36.1　实现 RestoredSession　struct
62.1　实现 SessionPath　(configPath, id string) (string, error)
72.1　实现 ID　() string
75.1　实现 Lock　() error
103.1　实现 Close　()
116.1　实现 RestoreSession　(configPath, id string) (*SessionArchive, *RestoredSession, error)
139.1　实现 read　() (*RestoredSession, error)
144.1　实现 decodeArchiveMessage　(raw json.RawMessage, m *Message) error
165.1　实现 readMessageAt　(target int64) (*RestoredSession, error)
183.3　协议分支 runtime_context
193.3　协议分支 message
213.3　协议分支 message_revision
227.3　协议分支 tool_intent
241.3　协议分支 tool_progress
260.3　协议分支 tool_turn
274.3　协议分支 context_provider
303.3　协议分支 checkpoint
317.3　协议分支 compaction_state
324.3　协议分支 mother_action
328.3　协议分支 mother_identity
333.3　协议分支 reply_end
335.3　协议分支 state
337.3　协议分支 draft
339.3　协议分支 reply_delta
348.3　协议分支 meta
358.3　协议分支 model_handover
369.3　协议分支 unexecuted_response
408.1　实现 applyToolTurn　(turn ToolTurn) error
439.3　协议分支 interrupted_unknown
505.1　实现 Start　(model string) error
```

## session_lock.go

`核心/OS/Core/session_lock.go`

产品与共享层 · 符号清单

```text
14.1　实现 sessionInUse　(err error) bool
15.1　实现 lockSession　(path string) (func(), error)
```

## session_model.go

`核心/OS/Core/session_model.go`

产品与共享层 · 符号清单

```text
22.1　实现 SessionModelPath　(config, session string) string
30.1　实现 ApplySessionModel　(s *Settings, session string) error
```

## archive.go

`核心/OS/Core/sessionservice/archive.go`

产品与共享层 · 符号清单

```text
36.1　实现 Record　struct
42.1　实现 Recovery　struct
47.1　实现 Path　(dir, id string) (string, error)
56.1　实现 NewPath　(dir string) (string, error)
72.1　实现 Encode　(kind string, value any) ([]byte, error)
80.1　实现 ensureArchiveRegularFileInRoot　(dirRoot *os.Root, base string, allowMissing bool) (os.FileInfo, error)
97.1　实现 ensureArchiveRegularFile　(path string, allowMissing bool) (os.FileInfo, error)
122.1　实现 Append　(path string, data []byte) error
200.1　实现 Replay　(path string, visit func(Record) error) (Recovery, error)
234.1　实现 ReplayMemory　(data []byte, visit func(Record) error) (Recovery, error)
237.1　实现 replay　(input io.Reader, file *os.File, path string, size int64, visit func(Record) error) (out Recovery, err error)
```

## catalog.go

`核心/OS/Core/sessionservice/catalog.go`

产品与共享层 · 符号清单

```text
24.1　实现 hasControlChar　(s string) bool
33.1　实现 isUnsafeDirPath　(p string) bool
42.1　实现 Identity　struct
47.1　实现 IdentifiedSession　interface
51.1　实现 Catalog　[S IdentifiedSession] struct
58.1　实现 Validate　() error
82.1　实现 catalogBytes　(root *os.Root) ([]byte, error)
108.1　实现 catalogDigest　(data []byte) string
110.1　实现 LoadCatalog　[S IdentifiedSession](directory string) (*Catalog[S], string, error)
137.1　实现 CommitCatalog　[S IdentifiedSession](directory string, c *Catalog[S], expected string) (string, error)
```

## cleanup.go

`核心/OS/Core/sessionservice/cleanup.go`

产品与共享层 · 符号清单

```text
28.1　实现 Target　struct
33.1　实现 CleanupStep　struct
39.1　实现 Retained　struct
43.1　实现 CleanupReceipt　struct
54.1　实现 cleanupPath　(id string) (string, error)
60.1　实现 readCleanup　(root *os.Root, id string) (*CleanupReceipt, error)
94.1　实现 ReadCleanup　(directory, id string) (*CleanupReceipt, error)
105.1　实现 saveCleanup　(root *os.Root, r *CleanupReceipt) error
144.1　实现 validateTargets　(targets []Target) error
170.1　实现 Cleanup　(ctx context.Context, directory, id string, targets []Target, retained []Retained) (*CleanupReceipt, error)
```

## lock_other.go

`核心/OS/Core/sessionservice/lock_other.go`

产品与共享层 · 符号清单

```text
21.1　实现 InUse　(err error) bool
25.1　实现 Lock　(path string) (func(), error)
36.1　实现 OpenLocked　(path string) (*os.File, error)
```

## lock_windows.go

`核心/OS/Core/sessionservice/lock_windows.go`

产品与共享层 · 符号清单

```text
21.1　实现 InUse　(err error) bool
25.1　实现 Lock　(path string) (func(), error)
36.1　实现 OpenLocked　(path string) (*os.File, error)
```

## records.go

`核心/OS/Core/sessionservice/records.go`

产品与共享层 · 符号清单

```text
29.1　实现 RecordFile　struct
35.1　实现 path　() (string, error)
45.1　实现 regular　(path string) (os.FileInfo, error)
56.1　实现 Read　() ([]byte, error)
102.1　实现 Write　(data []byte) error
116.1　实现 ReadRecord　[T any](s RecordFile, validate func(T) error) (T, error)
131.1　实现 WriteRecord　[T any](s RecordFile, record T, validate func(T) error) error
148.1　实现 LoadRecordDirectory　[T any](directory string, maxBytes int, selectName func(string) bool, validate func(string, T) error) ([]T, er
199.1　实现 readBoundedFromRoot　(dirRoot *os.Root, name string, maxBytes int) ([]byte, error)
```

## settings_api_adapter.go

`核心/OS/Core/settings_api_adapter.go`

产品与共享层 · 符号清单

```text
21.1　实现 apiAdapterCall　(ctx context.Context, action string, args json.RawMessage) (json.RawMessage, error)
47.2　协议分支 api_adapter_apply
56.2　协议分支 api_adapter_reset
65.1　实现 testBoundAPIAdapter　(ctx context.Context, args json.RawMessage) (json.RawMessage, bool, error)
```

## settings_browser.go

`核心/OS/Core/settings_browser.go`

产品与共享层 · 符号清单

```text
48.1　实现 pathInsidePrivateRoot　(root, candidate string) bool
59.1　实现 hasPathControlChars　(raw string) bool
68.1　实现 sameFileOrAncestor　(candidate string, candidateStat os.FileInfo, root string) bool
88.1　实现 browserPrivateRoots　(configPath string) []string
141.1　实现 validateBrowserUploadPath　(configPath, rawPath string) error
174.1　实现 validateBrowserCallArgs　(configPath string, args json.RawMessage) (json.RawMessage, error)
236.1　实现 SetBrowserBridge　(raw string) error
252.1　实现 browserSession　(ctx context.Context, fallback string) string
265.1　实现 browserToolSession　(ctx context.Context, fallback string) (string, error)
278.1　实现 callBrowser　(ctx context.Context, owner string, args json.RawMessage) (json.RawMessage, error)
307.1　实现 postDesktop　(ctx context.Context, raw string, envelope map[string]any) (json.RawMessage, error)
```

## settings_memory.go

`核心/OS/Core/settings_memory.go`

产品与共享层 · 符号清单

```text
22.1　实现 callMemory　(ctx context.Context, session string, args json.RawMessage) (json.RawMessage, error)
66.1　实现 existingMemoryProjects　(ctx context.Context, projects []string) ([]string, error)
79.1　实现 memoryStoreLocked　(existingOnly bool) (*memoryStore, error)
```

## settings_other.go

`核心/OS/Core/settings_other.go`

产品与共享层 · 符号清单

```text
16.1　实现 hideSettingsProcess　(cmd *exec.Cmd)
```

## settings_profile_image.go

`核心/OS/Core/settings_profile_image.go`

产品与共享层 · 符号清单

```text
30.1　实现 isUNCOrDevicePath　(p string) bool
34.1　实现 checkOrdinaryLocalAncestors　(target string) error
76.1　实现 samePathCaseAware　(a, b string) bool
84.1　实现 relCaseAware　(base, target string) (string, error)
122.1　实现 profileImagePatch　(args json.RawMessage, profiles ...string) (map[string]any, string, error)
214.1　实现 profileImage　(ctx context.Context, session string, args json.RawMessage) (json.RawMessage, error)
```

## settings_service.go

`核心/OS/Core/settings_service.go`

产品与共享层 · 符号清单

```text
35.1　实现 SettingsService　struct
57.1　实现 SetCommunityBridge　(raw string) error
71.1　实现 Community　(ctx context.Context, args json.RawMessage) (json.RawMessage, error)
97.2　协议分支 center_acquire
103.1　实现 callCommunity　(ctx context.Context, args json.RawMessage, timeout time.Duration, tool string) (json.RawMessage, error)
108.2　协议分支 desktop
110.2　协议分支 center
112.2　协议分支 center_lab
114.2　协议分支 link
116.2　协议分支 server
118.2　协议分支 updates
120.2　协议分支 apps
166.1　实现 NewSettingsService　(config string) *SettingsService
170.1　实现 admitProfile　() error
186.1　实现 address　(ctx context.Context) (string, error)
247.1　实现 settingsStartWaitError　(ctx context.Context) error
251.1　实现 startAddress　(ctx context.Context, root string) (string, error)
369.1　实现 drainSettingsProcess　(cmd *exec.Cmd, input io.WriteCloser, done <-chan error) error
384.1　实现 waitSettingsProcess　(done <-chan error, kill func() error, timeout time.Duration) error
417.1　实现 Close　()
419.1　实现 closeResult　() error
468.1　实现 Call　(ctx context.Context, session, action string, args json.RawMessage) (json.RawMessage, error)
483.1　实现 CallTool　(ctx context.Context, name, session string, args json.RawMessage) (json.RawMessage, error)
534.1　实现 callMethod　(ctx context.Context, method, session, action string, args json.RawMessage) (json.RawMessage, error)
577.1　实现 validLocalSettingsURL　(raw string) (*url.URL, bool)
589.1　实现 settingsServiceKey　struct
590.1　实现 settingsServiceContext　struct
595.1　实现 WithSettingsService　(ctx context.Context, client *SettingsService, session string) context.Context
```

## settings_windows.go

`核心/OS/Core/settings_windows.go`

产品与共享层 · 符号清单

```text
19.1　实现 hideSettingsProcess　(cmd *exec.Cmd)
```

## settings_workspace.go

`核心/OS/Core/settings_workspace.go`

产品与共享层 · 符号清单

```text
21.1　实现 workspaceSettings　(ctx context.Context, raw json.RawMessage) (json.RawMessage, bool, error)
```

## shell.go

`核心/OS/Core/shell.go`

产品与共享层 · 符号清单

```text
49.1　实现 ShellCommand　= terminalcontract.Command
50.1　实现 ShellInput　= terminalcontract.Input
51.1　实现 ShellRead　= terminalcontract.Read
55.1　实现 ShellError　terminalcontract.Error
57.1　实现 ShellResult　struct
100.1　实现 Pending　() bool
105.1　实现 shellFailure　(code, message string) ShellResult
116.1　实现 shellJob　struct
135.1　实现 ShellManager　struct
152.1　实现 isAllowedShellBinary　(shellPath string) bool
154.2　协议分支 pwsh
162.1　实现 isTrustedShellLocation　(shellPath string) bool
211.1　实现 isShellOnSystemPath　(shellPath string) bool
228.1　实现 readBoundedShellFile　(path string, maxBytes int64) ([]byte, error)
261.1　实现 NewShellManager　(root, dir string) (*ShellManager, error)
320.1　实现 Environment　() string
330.1　实现 BackgroundNotice　() string
331.1　实现 retained　struct
364.1　实现 Workdir　() string
366.1　实现 shellBudgetKey　struct
368.1　实现 WithShellOutputBudget　(ctx context.Context, tokens int) context.Context
372.1　实现 limitShellBudget　(ctx context.Context, n *int) bool
389.1　实现 Execute　(ctx context.Context, call ToolCall) ShellResult
427.1　实现 decodeShellArgs　(data string, out any) error
429.1　实现 shellTokens　(n int) (int, error)
438.1　实现 shellYield　(n *int, fallback int) (time.Duration, error)
451.1　实现 start　(ctx context.Context, req ShellCommand) ShellResult
455.1　实现 startWithPolicy　(ctx context.Context, req ShellCommand, strictShellLocation bool) ShellResult
465.1　实现 startInteractive　(ctx context.Context, shellPath string, args []string, workdir string, env map[string]string, description stri
485.1　实现 startProcess　(ctx context.Context, req ShellCommand, strictShellLocation, interactiveDirect bool, directArgs []string) Shel
701.1　实现 releaseProcess　()
707.1　实现 run　(timeout time.Duration)
755.1　实现 stop　(state string)
768.1　实现 job　(id int) *shellJob
770.1　实现 input　(ctx context.Context, req ShellInput) ShellResult
849.1　实现 waitTerminalOutput　(ctx context.Context, offset int64, wait time.Duration)
879.1　实现 wait　(ctx context.Context, d time.Duration, tokens int, newOutput bool) ShellResult
928.1　实现 Snapshots　() []ShellResult
934.1　实现 TrySnapshots　() ([]ShellResult, bool)
936.1　实现 snapshots　(nonblocking bool) ([]ShellResult, bool)
974.1　实现 CancelAll　()
988.1　实现 Close　()
1037.1　实现 persist　() error
1046.1　实现 isSensitiveSubprocessEnvKey　(key string) bool
1054.2　协议分支 AIEYRA_CONFIG_URL
1063.1　实现 shellEnvironment　(overrides map[string]string) []string
1069.1　实现 interactiveShellEnvironment　(overrides map[string]string) []string
1073.1　实现 buildShellEnvironment　(overrides map[string]string, interactive bool) []string
1183.1　实现 powerShellEncoding　(tty bool) string
1191.1　实现 shellArgsWithScript　(req ShellCommand, scriptPath string) []string
1194.2　协议分支 pwsh
1204.2　协议分支 cmd
1206.2　协议分支 wsl
```

## shell_output.go

`核心/OS/Core/shell_output.go`

产品与共享层 · 符号清单

```text
25.1　实现 CleanShellText　(s string) string
54.1　实现 Write　(p []byte) (int, error)
106.1　实现 boundedShellText　(s string, tokens int) string
120.1　实现 readShellRange　(path string, offset int64, size int) ([]byte, error)
154.1　实现 restoreShellOutput　(r *ShellResult) ([]byte, int64)
191.1　实现 completeShellPrefix　(b []byte) []byte
205.1　实现 completeShellSuffix　(b []byte) []byte
212.1　实现 snapshot　(tokens int, advance bool) ShellResult
279.1　实现 populateShellOutcome　(r *ShellResult)
284.2　协议分支 running
286.2　协议分支 timed_out
290.2　协议分支 cancelled
294.2　协议分支 rejected
298.2　协议分支 exited
313.1　实现 read　(req ShellRead) ShellResult
```

## shell_runtime.go

`核心/OS/Core/shell_runtime.go`

产品与共享层 · 符号清单

```text
19.1　实现 bundledShellToolDir　() string
27.1　实现 shellToolDirBeside　(exe string) string
35.1　实现 bundledShellToolsNotice　() string
```

## shell_tools.go

`核心/OS/Core/shell_tools.go`

产品与共享层 · 符号清单

```text
17.1　实现 timeSinceMS　(t time.Time) int64
18.1　实现 ShellToolDefinitions　() []ToolDefinition
21.1　实现 legacyShellToolDefinitions　() []ToolDefinition
24.1　实现 IsShellTool　(name string) bool
```

## shell_unwrap.go

`核心/OS/Core/shell_unwrap.go`

产品与共享层 · 符号清单

```text
25.1　实现 unwrapSelfShell　(shell, cmd string) (string, bool)
42.3　协议分支 -nologo
45.3　协议分支 -command
57.1　实现 leadingWord　(s string) (string, string, bool)
77.1　实现 quotedScript　(s string) (string, bool)
136.1　实现 backtickEscape　(r rune) rune
138.2　协议分支 0
140.2　协议分支 a
142.2　协议分支 b
144.2　协议分支 e
146.2　协议分支 f
148.2　协议分支 n
150.2　协议分支 r
152.2　协议分支 t
154.2　协议分支 v
```

## software_api.go

`核心/OS/Core/software_api.go`

产品与共享层 · 符号清单

```text
22.1　实现 softwareAPICall　(ctx context.Context, raw json.RawMessage, callID string) (json.RawMessage, bool, json.RawMessage, error)
48.2　协议分支 package
```

## strict_json.go

`核心/OS/Core/strict_json.go`

产品与共享层 · 符号清单

```text
25.1　实现 decodeStrictJSONObject　(raw json.RawMessage) (map[string]json.RawMessage, error)
72.1　实现 strictCanonicalString　(obj map[string]json.RawMessage, key string) (string, bool, error)
91.1　实现 strictCanonicalBool　(obj map[string]json.RawMessage, key string) (bool, bool, error)
```

## team_roles.go

`核心/OS/Core/team_roles.go`

产品与共享层 · 符号清单

```text
31.1　实现 teamRoleNames　() map[string]string
38.1　实现 teamHost　() bool
48.1　实现 retireFixedExecution　() error
76.1　实现 primaryDesktopWorkTools　() []string
80.1　实现 teamPermissions　(role string) []string
137.1　实现 teamGrantableToolbox　() []string
140.1　实现 grantTeamToolbox　(ctx context.Context, role string, names []string) error
171.1　实现 teamRoleTools　(role string) []string
197.1　实现 collaborationReady　() (bool, []string)
203.1　实现 teamRoleOn　(role string) bool
213.1　实现 teamReadinessNow　() teamReadiness
239.1　实现 teamReadiness　struct
250.1　实现 collaborationReadiness　() (bool, []string)
259.1　实现 rolePoolProfile　(id string) *APIProfile
273.1　实现 roleProfile　(role string) string
289.1　实现 teamNarration　() string
294.1　实现 teamMatrixContract　() string
296.1　实现 teamMatrixTeam　() string
298.1　实现 teamMatrixUnavailable　(missing []string) string
306.1　实现 teamVisionPrompt　() string
308.1　实现 teamExecutionPrompt　() string
310.1　实现 teamContract　(role string) string
339.1　实现 teamRolePrompt　(role string) string
350.1　实现 teamToolboxCatalog　(ctx context.Context) string
357.1　实现 teamToolboxNames　(ctx context.Context) []string
369.1　实现 toolboxRouted　(ctx context.Context, name string, raw json.RawMessage) (json.RawMessage, error)
378.2　协议分支 community
383.2　协议分支 cloud_report
397.2　协议分支 software_api
436.1　实现 planActive　(e *PlanEngine) bool
440.1　实现 teamWorker　(role string) bool
443.1　实现 fastMemoryShared　(settings *Settings, role string) bool
```

## team_talk.go

`核心/OS/Core/team_talk.go`

产品与共享层 · 符号清单

```text
22.1　实现 internalTeamNotification　(m workspaceMessage) bool
37.1　实现 briefText　(s string, max int) string
47.1　实现 defaultBrief　(from, to, kind string) string
49.2　协议分支 dispatch
54.2　协议分支 message
64.1　实现 resultBrief　(r AgentRecord) string
66.2　协议分支 completed
82.2　协议分支 failed
84.2　协议分支 timed_out
86.2　协议分支 persistence_failed
88.2　协议分支 cancelled
94.1　实现 talk　(from, to, brief, kind string, generation int)
112.1　实现 talkResult　(role string, r AgentRecord)
126.1　实现 talkResultLocked　(role, text string, generation int)
135.1　实现 awaitTeamResult　(role string, generation int)
146.1　实现 settleTeamAwait　(role string, r AgentRecord)
160.1　实现 deliverTeamResultsLocked　()
213.1　实现 appendTalkLocked　(t workspaceTalk)
224.1　实现 teamTalkLocked　(n int) []workspaceTalk
```

## terminal_tool.go

`核心/OS/Core/terminal_tool.go`

产品与共享层 · 符号清单

```text
14.1　实现 TerminalToolDefinition　() ToolDefinition
15.1　实现 canonicalTerminalCall　(call ToolCall) (ToolCall, error)
```

## tool_contracts.go

`核心/OS/Core/tool_contracts.go`

产品与共享层 · 符号清单

```text
17.1　实现 PatchRequest　= patch.PatchRequest
18.1　实现 PatchError　= patch.PatchError
19.1　实现 PatchLine　= patch.PatchLine
20.1　实现 PatchHunk　= patch.PatchHunk
21.1　实现 PatchFile　= patch.PatchFile
22.1　实现 PatchResult　= patch.PatchResult
24.1　实现 CustomTool　= toolcontract.CustomTool
```

## tool_execution.go

`核心/OS/Core/tool_execution.go`

产品与共享层 · 符号清单

```text
25.1　实现 ToolIntent　struct
30.1　实现 ToolArgumentHash　(call ToolCall) string
36.1　实现 toolStartedObserverKey　struct
38.1　实现 toolInvocationKey　struct
41.1　实现 WithToolStartedObserver　(ctx context.Context, observer func(string)) context.Context
47.1　实现 ExecuteToolTurn　(ctx context.Context, e *PlanEngine, shell *ShellManager, response Message, invocation string, persist func(st
128.1　实现 completed　struct
353.1　实现 parallelToolBatchEnd　(calls []ToolCall, start int) int
389.1　实现 interruptedToolTurn　(intent ToolIntent, receipts map[string]ToolReceipt) (ToolTurn, error)
```

## tool_official.go

`核心/OS/Core/tool_official.go`

产品与共享层 · 符号清单

```text
24.1　实现 officialToolAdmissionKey　struct
25.1　实现 officialToolConfigKey　struct
27.1　实现 officialToolUnavailableError　struct
29.1　实现 Error　() string
37.1　实现 officialToolStore　(ctx context.Context) *modules.Manager
55.1　实现 officialToolEnabled　(ctx context.Context, name string) bool
82.1　实现 withOfficialToolAdmission　(ctx context.Context) context.Context
112.1　实现 officialToolContinuation　(call ToolCall) bool
127.2　协议分支 read_shell_output
129.2　协议分支 write_stdin
131.2　协议分支 video_gen
133.2　协议分支 image_gen
139.1　实现 admitOfficialToolCall　(ctx context.Context, call ToolCall) error
167.1　实现 officialToolVisible　(ctx context.Context, name string) bool
```

## tool_package_preview.go

`核心/OS/Core/tool_package_preview.go`

产品与共享层 · 符号清单

```text
20.1　实现 continuePackagePreview　(previous, delta json.RawMessage) json.RawMessage
51.1　实现 boundedPackagePreview　(saved ToolboxResult) json.RawMessage
114.1　实现 boundedWorkflowPreview　(saved ToolboxResult, instance workbox.Instance) json.RawMessage
145.1　实现 packageValuePreview　(raw json.RawMessage) json.RawMessage
```

## tool_packages.go

`核心/OS/Core/tool_packages.go`

产品与共享层 · 符号清单

```text
27.1　实现 toolPackages　() *modules.Manager
32.1　实现 versionedTool　(ctx context.Context, id string) (tool.PackageTool, error)
107.1　实现 versionedToolPermitted　(ctx context.Context, v tool.PackageTool) error
120.1　实现 packageToolCatalogue　(ctx context.Context) string
158.1　实现 waitSchemaLatchKey　struct
163.1　实现 packageWaitAvailable　(ctx context.Context) bool
```

## tool_permissions.go

`核心/OS/Core/tool_permissions.go`

产品与共享层 · 符号清单

```text
28.1　实现 toolPermissionsKey　struct
29.1　实现 liveToolPermissionKey　struct
30.1　实现 toolDefinitionRoleKey　struct
32.1　实现 projectOnDemand　(ctx context.Context) bool
42.1　实现 WithToolPermissions　(ctx context.Context, names []string) context.Context
50.1　实现 toolAllowed　(ctx context.Context, name string) bool
166.1　实现 permittedCall　(ctx context.Context, call ToolCall) error
208.1　实现 CodingToolDefinitions　(s *Settings) []ToolDefinition
225.1　实现 FilterToolDefinitions　(ctx context.Context, definitions []ToolDefinition) []ToolDefinition
```

## tool_receipt_read.go

`核心/OS/Core/tool_receipt_read.go`

产品与共享层 · 符号清单

```text
25.1　实现 toolReceiptRequest　struct
41.1　实现 toolReceiptSource　struct
48.1　实现 receiptUnavailable　(pending bool) map[string]any
55.1　实现 receiptChanged　() map[string]any
59.1　实现 validReceiptCall　(id string) bool
63.1　实现 validReceiptPage　(p toolReceiptRequest) bool
68.1　实现 initReceiptIndex　()
91.1　实现 bindReceiptIdentity　(v *historyEntry, ref historyRef)
103.1　实现 receiptOutputRef　(v historyEntry, ref historyRef) historyRef
110.1　实现 resolveReceiptIdentity　(v historyEntry) historyEntry
127.1　实现 receiptCellSources　(base []historySource) []historySource
165.1　实现 indexReceiptSources　(sources []historySource) (bool, error)
193.1　实现 receiptText　(v historyEntry) (string, string, error)
197.1　实现 receiptPage　(m *AgentManager, v historyEntry, p toolReceiptRequest, pending, requireSource bool) (map[string]any, error)
243.1　实现 historyChunk　(text string, offset int) (string, int, error)
258.1　实现 workspaceReceiptView　struct
266.1　实现 receiptView　(p toolReceiptRequest) (workspaceReceiptView, error)
322.1　实现 checkReceiptView　(p toolReceiptRequest, before workspaceReceiptView) error
333.1　实现 toolReceipt　(p toolReceiptRequest) (any, error)
394.1　实现 decodeReceiptText　(v historyEntry, record func([]byte)) (string, string, error)
415.3　协议分支 nested
426.3　协议分支 tool_intent
435.3　协议分支 tool_progress
442.3　协议分支 tool_turn
469.3　协议分支 message
473.3　协议分支 host_message
479.3　协议分支 thinking
```

## toolbox.go

`核心/OS/Core/toolbox.go`

产品与共享层 · 符号清单

```text
24.1　实现 ToolboxCatalog　() string
26.1　实现 toolboxManual　(entry toolboxowner.Capability) string
28.2　协议分支 video_gen
30.2　协议分支 image_gen
37.1　实现 ToolboxDefinition　() ToolDefinition
46.1　实现 ToolboxState　struct
52.1　实现 Clone　() *ToolboxState
65.1　实现 Details　() string
66.1　实现 details　(ctx context.Context) string
108.1　实现 ToolboxResult　struct
124.1　实现 Execute　(ctx context.Context, config string, call ToolCall) ToolboxResult
179.3　协议分支 open
212.3　协议分支 close
216.3　协议分支 call
498.1　实现 imageReceiptSummary　(r imageGenResult) string
513.1　实现 failWithData　(r ToolboxResult, msg string) ToolboxResult
518.1　实现 toolboxDescription　(call ToolCall) string
524.1　实现 toolboxDescribe　(call ToolCall) (string, string)
628.1　实现 toolboxContextKey　struct
629.1　实现 toolboxExecution　struct
634.1　实现 WithToolbox　(ctx context.Context, state *ToolboxState, config string) context.Context
637.1　实现 executeToolbox　(ctx context.Context, call ToolCall) ToolboxResult
645.1　实现 RestoreToolbox　(messages []Message) *ToolboxState
```

## toolbox_credentials.go

`核心/OS/Core/toolbox_credentials.go`

产品与共享层 · 符号清单

```text
19.1　实现 foldedStringMatch　(args map[string]any, key string, targets ...string) bool
37.1　实现 isCredentialArgKey　(name string) bool
39.2　协议分支 api_key
50.1　实现 archiveToolCall　(call ToolCall) ToolCall
127.1　实现 archiveToolMessage　(m Message) Message
```

## toolbox_discovery.go

`核心/OS/Core/toolbox_discovery.go`

产品与共享层 · 符号清单

```text
22.1　实现 toolboxDiscoveryEntry　struct
28.1　实现 toolboxDirectEntry　(ctx context.Context, name string) bool
33.1　实现 toolboxContextEnabled　(ctx context.Context) bool
41.1　实现 toolboxDiscoveryHost　(ctx context.Context, host string) bool
55.1　实现 centerContactManager　(ctx context.Context) bool
60.1　实现 toolboxBuiltinVisible　(ctx context.Context, entry toolboxowner.Capability) bool
71.1　实现 toolboxDiscovery　(ctx context.Context) []toolboxDiscoveryEntry
98.1　实现 text　() string
103.1　实现 toolboxPublicRows　(ctx context.Context, format string) []string
121.3　协议分支 index
123.3　协议分支 brief
145.1　实现 toolboxDiscoveryText　(ctx context.Context) string
153.1　实现 toolboxDiscoveryIndex　(ctx context.Context) string
161.1　实现 eyraToolboxCatalogue　(ctx context.Context) string
178.1　实现 toolboxContextDefinition　(ctx context.Context, definition ToolDefinition) ToolDefinition
186.1　实现 toolboxOpenedDescription　(ctx context.Context, name string) string
```

## toolbox_image.go

`核心/OS/Core/toolbox_image.go`

产品与共享层 · 符号清单

```text
26.1　实现 ImageGenManual　() string
33.1　实现 newImageGenerator　(baseURL, apiKey string, client *http.Client) (imageGenFunc, error)
52.1　实现 imageGenChoice　struct
69.1　实现 readImageGenKeys　(path string) (profiles []string, enabled bool)
97.1　实现 resolveImageGenChoice　(path string, selected ...string) imageGenChoice
109.1　实现 resolveImageGenSettings　(s *Settings, profiles []string, _ bool, selected ...string) imageGenChoice
```

## shell_guard.go

`核心/OS/Core/tools/shell_guard.go`

工程工具 · 符号清单

```text
25.1　实现 isPosixShellName　(name string) bool
27.2　协议分支 sh
34.1　实现 isPowerShellCommandFlag　(arg string) bool
42.1　实现 isPowerShellEncodedFlag　(arg string) bool
50.1　实现 decodePowerShellEncodedCommand　(raw string) (string, bool)
75.1　实现 posixShellScriptIndex　(words []string, flagIdx int) int
99.1　实现 CatastrophicCommand　(command, cwd, workspace string) string
104.1　实现 CatastrophicCommandWithEnv　(command, cwd, workspace string, vars map[string]string) string
113.1　实现 cloneVars　(vars map[string]string) map[string]string
121.1　实现 isPosixShellCmdFlag　(w string) bool
137.1　实现 supportsPowerShellWhatIf　(name string) bool
139.2　协议分支 remove-item
147.1　实现 supportsWindowsHelpSlash　(name string) bool
149.2　协议分支 cmd
157.1　实现 hasDryRunFlag　(name string, args []string) bool
184.3　协议分支 -whatif
209.3　协议分支 --help
239.1　实现 extractCommandSubstitutions　(command string) []string
339.1　实现 unescapeBacktickBody　(s string) string
359.1　实现 normalizedShellCommandName　(word string) string
371.1　实现 joinShellWordsQuoted　(words []string) string
398.1　实现 hasWindowsDrive　(p string) bool
402.1　实现 isWslDrivePath　(p string) bool
408.1　实现 toWslCwd　(cwd string) string
420.1　实现 resolveShellDir　(target, stmtCwd string) string
458.1　实现 extractCdTarget　(name string, args []string) string
497.1　实现 inspectCatastrophic　(command, cwd, workspace string, vars map[string]string, depth int) string
542.4　协议分支 nice
564.4　协议分支 env
636.4　协议分支 sudo
645.6　协议分支 -u
664.4　协议分支 command
686.4　协议分支 exec
708.4　协议分支 nohup
881.1　实现 expandShellPath　(s string, vars map[string]string) string
911.1　实现 stripWindowsPathPrefix　(p string) string
926.1　实现 guardPath　(p, cwd string) string
950.1　实现 dangerousDeleteTarget　(target, cwd, workspace string, vars map[string]string) bool
1012.1　实现 shellStatement　struct
1019.1　实现 shellStatements　(command string) []shellStatement
```

## tools.go

`核心/OS/Core/tools.go`

产品与共享层 · 符号清单

```text
30.1　实现 PlanToolDefinition　() ToolDefinition
36.1　实现 ToolReceipt　struct
45.1　实现 PlanEngine　struct
52.1　实现 ToolTurn　struct
59.1　实现 PlanToolResult　struct
72.1　实现 Clone　() *PlanEngine
79.1　实现 apply　(call ToolCall, invocation string) (ToolReceipt, bool)
83.1　实现 applyContext　(ctx context.Context, call ToolCall, invocation string) (ToolReceipt, bool)
87.1　实现 syncPlanDocIfNeeded　(ctx context.Context, state *PlanState)
101.1　实现 applyContextOptions　(ctx context.Context, call ToolCall, invocation string, syncDoc bool) (ToolReceipt, bool)
196.1　实现 ExecutePlanTools　(e *PlanEngine, response Message, invocation string, persist func(ToolTurn) error) (ToolTurn, error)
200.1　实现 executePlanTools　(ctx context.Context, e *PlanEngine, response Message, invocation string, persist func(ToolTurn) error) (ToolT
251.1　实现 Replay　(receipt ToolReceipt) error
296.1　实现 ValidateToolTurn　(t ToolTurn) error
```

## types.go

`核心/OS/Core/types.go`

产品与共享层 · 符号清单

```text
66.1　实现 ModelMeta　struct
103.1　实现 LookupModel　(id string) (ModelMeta, bool)
113.1　实现 ModelIDs　() []string
122.1　实现 IsLegacyModel　(id string) bool
135.1　实现 Settings　struct
212.1　实现 Defaults　() *Settings
228.1　实现 EffectiveSystemPrompt　() string
239.1　实现 SetLoadedPrompt　(text string)
241.1　实现 UsePrompt　(status PromptStatus)
246.1　实现 LoadedPrompt　() string
249.1　实现 HasPrompt　() bool
254.1　实现 UsingExternalPrompt　() bool
261.1　实现 CollaborationOn　() bool
266.1　实现 TeamRoleOn　(role string) bool
280.1　实现 StreamEnabled　() bool
283.1　实现 SetStream　(v bool)
288.1　实现 ThinkingEnabled　() bool
294.1　实现 EffectiveMaxTokens　() int
317.1　实现 NormalizedEffort　() string
319.2　协议分支 minimal
321.2　协议分支 medium
323.2　协议分支 ultra
345.1　实现 EffortHelp　() string
351.1　实现 ValidEffort　(effort string) bool
356.1　实现 ModeLabel　() string
364.1　实现 Summary　() string
383.1　实现 ApplyEnvironment　()
406.1　实现 applyRuntimeCredential　()
421.1　实现 EnvAPIKey　() bool
424.1　实现 RememberKey　(k string) bool
453.1　实现 MaskKey　(k string) string
465.1　实现 MaskedKey　() string
471.1　实现 IsLoopbackBaseURL　(raw string) bool
486.1　实现 Validate　() error
548.2　协议分支 enabled
591.1　实现 Warnings　() []string
617.1　实现 Sanitize　()
703.1　实现 Clone　() *Settings
802.1　实现 Path　() string
805.1　实现 SetPath　(p string)
810.1　实现 UserConfigPath　() string
826.1　实现 ResolvePath　(explicit string) string
843.1　实现 Load　(path string) (*Settings, error)
873.1　实现 Save　() error
983.1　实现 removeKnownJSONFields　(row map[string]json.RawMessage, kind reflect.Type)
994.1　实现 FieldRefs　() []string
```

## init.go

`核心/OS/Core/userdata/init.go`

产品与共享层 · 符号清单

```text
33.1　实现 ordinary　(file string) error
35.1　实现 hasControlChars　(s string) bool
44.1　实现 rejectUnsafeRawPath　(raw string) error
58.1　实现 Init　(root string) (storage.Profile, error)
61.1　实现 initialize　(root string, checkpoint func(string) error) (storage.Profile, error)
159.1　实现 validateConfig　(file string) error
190.1　实现 writeMarker　(root string, m storage.Marker) error
```

## installed_profile.go

`核心/OS/Core/userdata/installed_profile.go`

产品与共享层 · 符号清单

```text
29.1　实现 installationProfile　struct
35.1　实现 installedProfile　(root string) (storage.Profile, bool, error)
97.1　实现 PrepareInstalledProfile　(stage, finalRoot, dataRoot string) error
```

## inventory.go

`核心/OS/Core/userdata/inventory.go`

产品与共享层 · 符号清单

```text
24.1　实现 transferFile　struct
34.1　实现 inventory　struct
40.1　实现 legacyInventory　(source storage.Profile, destinationID string) (inventory, error)
198.1　实现 mapTarget　(file string, mappings []storage.Origin) (string, error)
```

## migrate.go

`核心/OS/Core/userdata/migrate.go`

产品与共享层 · 符号清单

```text
38.1　实现 transferJournal　struct
44.1　实现 migrationHooks　struct
51.1　实现 Migrate　(ctx context.Context, config, destination string) (storage.Profile, error)
54.1　实现 migrate　(ctx context.Context, config, destination string, hooks migrationHooks) (storage.Profile, error)
349.1　实现 samePath　(a, b string) bool
350.1　实现 overlaps　(a, b string) bool
364.1　实现 sourceRoots　(p storage.Profile) []string
371.1　实现 nonce　() string
378.1　实现 writeJSON　(file string, value any) error
391.1　实现 inventorySHA　(value inventory) string
395.1　实现 readJournal　(root string) (*transferJournal, error)
427.1　实现 sourceReader　(entry transferFile, locked map[string]*os.File) (io.Reader, func(), error)
449.1　实现 sourceHash　(entry transferFile, locked map[string]*os.File) (string, error)
465.1　实现 fileHash　(file string) (string, int64, error)
492.1　实现 copyEntry　(root string, entry transferFile, locked map[string]*os.File) error
564.1　实现 publishMigrationFile　(tempPath, target string, mode fs.FileMode, modTime time.Time) error
631.1　实现 verifyDestination　(root string, inv inventory) error
678.1　实现 inventoryDifference　(a, b inventory) string
692.1　实现 sameInventory　(a, b inventory) bool
708.1　实现 CancelMigration　(config, destination string) error
```

## portable.go

`核心/OS/Core/userdata/portable.go`

产品与共享层 · 符号清单

```text
26.1　实现 PreparePortable　(installation string) (storage.Profile, error)
30.1　实现 preparePortable　(installation string, userDir func() (string, error), probe func(string) error) (storage.Profile, error)
146.1　实现 writablePortable　(dir string) error
```

## video_tasks.go

`核心/OS/Core/video_tasks.go`

产品与共享层 · 符号清单

```text
33.1　实现 VideoGenManual　() string
40.1　实现 videoArgs　struct
51.1　实现 videoRecord　struct
73.1　实现 videoResult　struct
91.1　实现 videoListPage　struct
101.1　实现 videoScope　(ctx context.Context) (string, error)
123.1　实现 defaultVideoProfile　(config string) string
142.1　实现 videoChoice　(config, profileID string) (imageGenChoice, string, error)
149.1　实现 resolveVideoChoice　(config, profileID string, submitted *videoRecord) (imageGenChoice, string, error)
185.1　实现 saveVideoRecord　(dir string, r *videoRecord) error
193.1　实现 readVideoRecord　(dir, scope, id string) (*videoRecord, error)
205.2　协议分支 prepared
215.1　实现 videoSummary　(r *videoRecord, dir string) videoResult
218.2　协议分支 unknown
220.2　协议分支 prepared
222.2　协议分支 queued
224.2　协议分支 ready
226.2　协议分支 completed
235.1　实现 applyVideoTask　(r *videoRecord, task protocol.VideoTask)
244.1　实现 runVideoGen　(ctx context.Context, config string, raw json.RawMessage) (result videoResult, resultErr error)
317.2　协议分支 create
504.2　协议分支 submit
530.2　协议分支 query
551.2　协议分支 download
596.1　实现 inspectVideoFile　(path string) (apivideos.Media, string, int64, error)
632.1　实现 finishVideoDownload　(dir string, r *videoRecord) error
645.1　实现 verifySavedVideo　(dir string, r *videoRecord) error
```

## web_search.go

`核心/OS/Core/web_search.go`

产品与共享层 · 符号清单

```text
25.1　实现 WebSearchRequest　= contract.Request
26.1　实现 WebSearchHit　= contract.Hit
27.1　实现 WebSearchRound　= contract.Round
28.1　实现 WebSearchResult　= contract.Result
29.1　实现 webSearchKey　struct
30.1　实现 webSearchUsageWriterKey　struct
32.1　实现 webSearchSystem　() string
33.1　实现 SupportsWebSearch　(s *Settings) bool
36.1　实现 WithWebSearch　(ctx context.Context, s *Settings) context.Context
43.1　实现 WebSearchToolDefinition　() ToolDefinition
51.1　实现 webOperations　(hosted bool) []string
59.1　实现 webSearchDefinitionFor　(s *Settings) ToolDefinition
75.1　实现 extractSearchHTTPStatus　(msg string) int
92.1　实现 classifyWebSearchOutcome　(ctx context.Context, callErr error, r WebSearchResult) (outcome, category string, httpStatus int)
132.1　实现 webSearch　(ctx context.Context, call ToolCall) WebSearchResult
```

## web_search_local.go

`核心/OS/Core/web_search_local.go`

产品与共享层 · 符号清单

```text
20.1　实现 localSearchPython　() string
27.1　实现 localSearchAvailable　() bool
31.1　实现 localWebSearch　(ctx context.Context, q string) (WebSearchResult, error)
```

## web_search_native.go

`核心/OS/Core/web_search_native.go`

产品与共享层 · 符号清单

```text
21.1　实现 webSearcher　struct
29.1　实现 searchConfig　(s *Settings) searchapi.Config
43.1　实现 nativeSearchKind　(s *Settings) string
44.1　实现 extendedWeb　(s *Settings) bool
47.1　实现 newWebSearcher　(s *Settings) webSearcher
55.1　实现 adapter　() searchapi.Client
58.1　实现 search　(ctx context.Context, q string) (WebSearchResult, error)
61.1　实现 searchBody　(q string) map[string]any
```

## wire_summary.go

`核心/OS/Core/wire_summary.go`

产品与共享层 · 符号清单

```text
27.1　实现 wireSummary　struct
44.1　实现 digestWireValue　(value any) string
50.1　实现 cacheRequestPrefix　struct
55.1　实现 trackCachePrefix　(job *agentJob, settings *Settings, messages []Message, definitions []ToolDefinition) *protocol.CachePrefixTra
101.1　实现 wireRequestID　(job *agentJob) string
116.1　实现 wireJSON　(raw string) map[string]any
124.1　实现 summarizeWireRequest　(messages []Message, definitions []ToolDefinition, kind string) wireSummary
181.1　实现 appendWireSummary　(job *agentJob, messages []Message, definitions []ToolDefinition, kind string)
209.1　实现 wireSummaryContainsSensitiveText　(raw []byte, messages []Message) bool
```

## workbox_execution.go

`核心/OS/Core/workbox_execution.go`

产品与共享层 · 符号清单

```text
14.1　实现 executionByKey　(key string) (ExecResult, bool)
35.1　实现 stopExecutionKey　(key string)
```

## workbox_host.go

`核心/OS/Core/workbox_host.go`

产品与共享层 · 符号清单

```text
22.1　实现 openWorkboxHost　() error
26.1　实现 ensureWorkboxHost　(required bool) (*AgentManager, error)
68.1　实现 primaryWorkflowActor　(actor string) bool
78.1　实现 workflowSupervisorKey　struct
80.1　实现 workflowTarget　(ctx context.Context, actor string) (*AgentManager, string, context.Context, error)
102.1　实现 taskManager　(owner, id string) (*AgentManager, string)
```

## workbox_notifications.go

`核心/OS/Core/workbox_notifications.go`

产品与共享层 · 符号清单

```text
17.1　实现 workboxNotice　struct
24.1　实现 deliverWorkboxResultsLocked　()
35.1　实现 deliverServiceResultsLocked　(m *AgentManager, packages bool)
138.1　实现 prepareAgentNoticeLocked　(j *agentJob, origin string) error
```

## workbox_packages.go

`核心/OS/Core/workbox_packages.go`

产品与共享层 · 符号清单

```text
24.1　实现 nativeWorkflowKey　struct
29.1　实现 nativeWorkflowCapabilities　(ctx context.Context, i workbox.Instance) context.Context
44.1　实现 workflowPackage　(ctx context.Context, id string) (workbox.Package, map[string]string, map[string]workbox.LockedTool, error)
120.1　实现 workflowCapabilities　(id string, locked map[string]workbox.LockedTool) []string
135.1　实现 workflowAdmit　(ctx context.Context, i workbox.Instance) error
```

## workbox_runner.go

`核心/OS/Core/workbox_runner.go`

产品与共享层 · 符号清单

```text
22.1　实现 workflowTouch　(i *workbox.Instance)
24.1　实现 workflowRun　(ctx context.Context, store workboxStore)
180.1　实现 workflowExecute　(ctx context.Context, shell *ShellManager, i workbox.Instance, n int, args json.RawMessage) (json.RawMessage,
246.1　实现 workflowImageResult　(r imageGenResult, err error) (json.RawMessage, string, string, string)
260.1　实现 workflowCellResult　(r ExecResult) (json.RawMessage, string, string, string)
280.1　实现 workflowRecover　(ctx context.Context, store workboxStore, a workbox.Request, signature string) (workbox.Instance, error)
```

## workbox_service.go

`核心/OS/Core/workbox_service.go`

产品与共享层 · 符号清单

```text
25.1　实现 workflowAgentKey　struct
26.1　实现 workflowRunControl　struct
30.1　实现 workflowRouteAdmissionKey　struct
31.1　实现 workflowRouteAdmission　struct
38.1　实现 cancelWorkflowRunsLocked　(actor string)
83.1　实现 workflowAgentAuthority　(ctx context.Context, actor string) bool
100.1　实现 workflowOwner　(actor, identity, id string) (string, error)
112.1　实现 workflowCall　(ctx context.Context, actor, identity string, raw json.RawMessage) (workbox.Instance, error)
225.3　协议分支 run
231.3　协议分支 pause
239.3　协议分支 cancel
255.3　协议分支 approve
351.1　实现 workflowRejectAdmission　(store workboxStore, accepted workbox.Instance, a workbox.Request, signature string, cause error) (workbox.Ins
379.1　实现 workflowCommand　(d *workboxDocument, a workbox.Request, signature string) error
394.1　实现 workflowCommit　(d *workboxDocument, a workbox.Request, signature string)
400.1　实现 workflowCreate　(ctx context.Context, store workboxStore, owner, identity string, a workbox.Request) (workbox.Instance, error)
443.1　实现 workflowCreateAgent　(ctx context.Context, store workboxStore, actor, owner string, a workbox.Request, signature string) (workbox.I
```

## workbox_store.go

`核心/OS/Core/workbox_store.go`

产品与共享层 · 符号清单

```text
26.1　实现 workboxDocument　struct
32.1　实现 workboxStore　struct
34.1　实现 workflowHash　(value string) string
38.1　实现 workflowNow　() string
39.1　实现 workflowStore　(owner, id string) (workboxStore, error)
45.1　实现 validWorkflowID　(id string) bool
55.1　实现 lock　(name string) (*os.File, error)
93.1　实现 runnerLease　(ctx context.Context) (*os.File, error)
114.1　实现 recordFile　() sessionservice.RecordFile
117.1　实现 validateIdentity　(schema, id, owner string) error
123.1　实现 read　() (workboxDocument, error)
126.1　实现 validateDocument　(d workboxDocument) error
152.1　实现 write　(d workboxDocument) error
155.1　实现 update　(ctx context.Context, fn func(*workboxDocument) error) (workbox.Instance, error)
```

## workbox_summary.go

`核心/OS/Core/workbox_summary.go`

产品与共享层 · 符号清单

```text
16.1　实现 workboxSummary　struct
29.1　实现 summary　() (workboxSummary, error)
30.1　实现 summaryDocument　struct
```

## workbox_toolbox.go

`核心/OS/Core/workbox_toolbox.go`

产品与共享层 · 符号清单

```text
22.1　实现 savedWorkflow　(ctx context.Context, actor, identity string, raw json.RawMessage) bool
44.1　实现 workflowResult　(ctx context.Context, manager agentManagerContext, name string, raw json.RawMessage) ToolboxResult
```

## workspace.go

`核心/OS/Core/workspace.go`

产品与共享层 · 符号清单

```text
36.1　实现 Workspace　struct
115.1　实现 workspaceMessage　struct
140.1　实现 workspaceState　struct
162.1　实现 workspaceTalk　struct
172.1　实现 workspaceContextKey　struct
173.1　实现 workspaceTrustedKey　struct
174.1　实现 workspaceContext　struct
179.1　实现 workspaceID　() string
180.1　实现 validWorkspaceRole　(role string) bool
184.1　实现 workspacePermissions　(role string) []string
196.1　实现 NewWorkspace　(config, id, workdir, prompt string, service *SettingsService) (*Workspace, error)
200.1　实现 newWorkspace　(config, id, workdir, prompt string, service *SettingsService, host *WorkspaceHost) (*Workspace, error)
204.1　实现 newWorkspaceWithSplit　(config, id, workdir, prompt string, service *SettingsService, host *WorkspaceHost, split *workspaceSplit) (*W
313.4　协议分支 completed
350.1　实现 Close　()
365.1　实现 stop　() error
424.1　实现 saveLocked　() error
452.1　实现 modelLocked　(role string) (string, error)
457.1　实现 modelSettingsLocked　(role string) (string, *Settings, error)
476.1　实现 enqueue　(from, to, id, text string) (workspaceMessage, error)
479.1　实现 enqueueState　(from, to, id, text, state string) (workspaceMessage, error)
482.1　实现 enqueueStateWithHash　(from, to, id, text, state, messageHash string) (workspaceMessage, error)
485.1　实现 enqueueAttachments　(from, to, id, text, state, messageHash string, attachments []ComposerAttachment) (workspaceMessage, error)
492.1　实现 enqueueAttachmentsLocked　(from, to, id, text, state, messageHash string, attachments []ComposerAttachment, displayText ...string) (work
496.1　实现 enqueueMessageLocked　(from, to, id, text, state, messageHash string, attachments []ComposerAttachment, origin *conversationLinkOrig
500.1　实现 enqueueMessageWithRepairLocked　(from, to, id, text, state, messageHash string, attachments []ComposerAttachment, origin *conversationLinkOrig
616.1　实现 Send　(id, text string) (workspaceMessage, error)
620.1　实现 dispatchLocked　(role, request, message string, attachments ...ComposerAttachment) (AgentRecord, error)
698.1　实现 pump　(ctx context.Context)
785.1　实现 drain　(role string, archive *SessionArchive, history []Message) ([]Message, error)
1013.1　实现 withdraw　(id string) (any, error)
1042.1　实现 recordOutput　(role, text, state string)
1057.1　实现 reconcileDeliveredLocked　() error
1081.3　协议分支 completed
1103.1　实现 recordOutputLocked　(role, text, state string, generation int) error
1211.1　实现 Cancel　() error
1221.1　实现 cancelLocked　() error
1266.1　实现 beginTurnFilesLocked　(role string)
```

## workspace_artifacts.go

`核心/OS/Core/workspace_artifacts.go`

产品与共享层 · 符号清单

```text
27.1　实现 WorkspaceArtifact　struct
34.1　实现 fileStamp　struct
50.1　实现 artifactStatePaths　(config string) map[string]bool
63.1　实现 privateStateRoots　(config string) []string
81.1　实现 scanWorkdir　(root string, state map[string]bool) map[string]fileStamp
118.1　实现 artifactKind　(path string) string
120.2　协议分支 .html
122.2　协议分支 .md
124.2　协议分支 .png
126.2　协议分支 .pdf
128.2　协议分支 .js
135.1　实现 diffArtifacts　(before, after map[string]fileStamp) []WorkspaceArtifact
136.1　实现 changed　struct
164.1　实现 artifactPathBlocked　(resolved, config string) bool
198.1　实现 artifactPath　(args json.RawMessage) (any, error)
```

## workspace_ask.go

`核心/OS/Core/workspace_ask.go`

产品与共享层 · 符号清单

```text
21.1　实现 WorkspaceAskOption　struct
28.1　实现 WorkspaceAskRequest　struct
43.1　实现 cloneWorkspaceAsks　(rows []WorkspaceAskRequest) []WorkspaceAskRequest
51.1　实现 AskUserToolDefinition　() ToolDefinition
58.1　实现 askUserAvailable　(role string) bool
62.1　实现 askUser　(ctx context.Context, role string, raw json.RawMessage) (any, error)
136.1　实现 askUserReceipt　(q WorkspaceAskRequest) any
140.1　实现 pendingAsksLocked　() []WorkspaceAskRequest
160.1　实现 parseAskAnswerBody　(body string) (string, bool)
213.1　实现 askAnswerDisplay　(text string) (string, bool)
232.1　实现 replyAsk　(raw json.RawMessage) (any, error)
```

## workspace_attachments.go

`核心/OS/Core/workspace_attachments.go`

产品与共享层 · 符号清单

```text
28.1　实现 composerLabel　(a ComposerAttachment) bool
39.1　实现 composerSendRejection　struct
46.1　实现 Error　() string
47.1　实现 Unwrap　() error
49.1　实现 attachmentMessageHash　(text string, attachments []ComposerAttachment) string
60.1　实现 attachmentContent　(text string, attachments []ComposerAttachment) string
68.1　实现 decodeStrictJSONValue　(dec *json.Decoder, depth int) (any, error)
125.1　实现 decodeStrictWebRefObject　(raw []byte) (map[string]any, error)
142.1　实现 prepareComposerAttachments　(config string, attachments []ComposerAttachment, settings *Settings) ([]ImageAttachment, error)
```

## workspace_center_recall.go

`核心/OS/Core/workspace_center_recall.go`

产品与共享层 · 符号清单

```text
23.1　实现 centerRecallSession　(ctx context.Context, c workspaceContext) (string, bool)
39.1　实现 centerRecallDefinition　(d ToolDefinition) ToolDefinition
50.1　实现 centerRecall　(ctx context.Context, c workspaceContext, args map[string]any) (any, error)
56.2　协议分支 situation
59.2　协议分支 receipt
131.1　实现 centerQualitySummary　struct
154.1　实现 readCenterWorker　(ctx context.Context, c workspaceContext, session string, request map[string]any) ([]byte, error)
```

## workspace_changes.go

`核心/OS/Core/workspace_changes.go`

产品与共享层 · 符号清单

```text
20.1　实现 noteChanges　(key string, patch PatchResult) error
```

## workspace_chat.go

`核心/OS/Core/workspace_chat.go`

产品与共享层 · 符号清单

```text
21.1　实现 workspaceRetiredMessage　struct
26.1　实现 workspaceTextHash　(text string) string
28.1　实现 workspaceChatInput　(m workspaceMessage) bool
32.1　实现 workspaceChatOutput　(m workspaceMessage) bool
36.1　实现 workspacePendingInput　(m workspaceMessage) bool
38.2　协议分支 queued
47.1　实现 retainChatLocked　()
102.1　实现 snapshotMessagesLocked　() []workspaceMessage
```

## workspace_collaboration.go

`核心/OS/Core/workspace_collaboration.go`

产品与共享层 · 符号清单

```text
22.1　实现 workspaceCollaboration　struct
27.1　实现 collaborationModeLocked　() string
34.1　实现 collaborationRoleLocked　(role string) bool
51.2　协议分支 natural
53.2　协议分支 custom
59.1　实现 collaborationContract　(role string) string
70.1　实现 collaborationToolDefinition　(d ToolDefinition) ToolDefinition
85.1　实现 collaborationCall　(ctx context.Context, caller string, raw json.RawMessage) (any, error)
104.2　协议分支 status
106.2　协议分支 configure
140.2　协议分支 split
146.1　实现 collaborationSnapshot　() map[string]any
```

## workspace_companion.go

`核心/OS/Core/workspace_companion.go`

产品与共享层 · 符号清单

```text
30.1　实现 startupGreetingSettings　(settings *Settings) *Settings
60.1　实现 companionContract　(team bool) string
69.1　实现 greet　(raw json.RawMessage) (any, error)
238.1　实现 acceptConnectionResponse　(raw json.RawMessage)
263.1　实现 greetingAnchorLocked　() string
273.1　实现 shortSpeech　(text string, limit int) string
286.1　实现 profileContext　() string
312.1　实现 publishDocumentLocked　(title, format, content string) (WorkspaceDocument, error)
316.1　实现 publishMessageLocked　(id, kind, title, format, content string) (WorkspaceDocument, error)
327.1　实现 resumeReportLocked　(doc WorkspaceDocument, content string) (bool, error)
382.1　实现 publishRedactedLocked　(id, kind, title, format, content, deliveryKey string, deliveryVersion int) (WorkspaceDocument, error)
537.1　实现 notice　(raw json.RawMessage) (any, error)
591.1　实现 reportRedactionKeys　() ([]string, error)
602.1　实现 redactRequired　(s string) (string, error)
613.1　实现 deliveryDigest　(identity string) string
618.1　实现 validDeliveryKey　(s string) bool
632.1　实现 report　(raw json.RawMessage) (any, error)
748.1　实现 documentState　(raw json.RawMessage) (any, error)
793.3　协议分支 read
795.3　协议分支 recall_report
814.3　协议分支 pin
822.3　协议分支 close
824.3　协议分支 dismiss
848.1　实现 readDocument　(id string) (any, error)
870.1　实现 readReportBody　(doc WorkspaceDocument) ([]byte, error)
```

## workspace_context.go

`核心/OS/Core/workspace_context.go`

产品与共享层 · 符号清单

```text
32.1　实现 eyraContextSession　struct
48.1　实现 contextStatistics　struct
54.1　实现 eyraContextBook　= sessionservice.Catalog[eyraContextSession]
56.1　实现 SessionIdentity　() sessionservice.Identity
60.1　实现 contextCleaning　struct
70.1　实现 contextDirectory　() string
77.1　实现 contextSessionLocked　() *eyraContextSession
87.1　实现 loadContextBookLocked　() error
155.1　实现 contextArchivePath　(id string) string
158.1　实现 saveContextBookLocked　(book *eyraContextBook) error
165.1　实现 persistContextChatLocked　() error
195.1　实现 contextArchiveLocked　() (*SessionArchive, error)
214.1　实现 contextIdleLocked　() error
246.1　实现 contextSourceLocked　() (*RestoredSession, string, error)
263.1　实现 contextEditableText　(r *RestoredSession) string
283.1　实现 contextViewLocked　() (any, error)
311.1　实现 activateContextLocked　(s *eyraContextSession, restored *RestoredSession)
359.1　实现 beginContextBookLocked　() error
407.1　实现 contextMutateLocked　(action, source, text, title, id string, memory bool) (any, error)
565.1　实现 contextCall　(ctx context.Context, args json.RawMessage) (any, error)
594.3　协议分支 search
596.3　协议分支 packets
607.2　协议分支 status
614.2　协议分支 new
616.2　协议分支 clean
618.2　协议分支 compact
620.2　协议分支 cancel_clean
633.1　实现 startContextCleaningLocked　(source, instructions string) (any, error)
731.1　实现 compactionViewLocked　() *CompactionState
746.1　实现 startManualCompactLocked　() (any, error)
893.1　实现 manualPACPrefix　(previous *Checkpoint, batch []Message) []Message
903.1　实现 manualCheckpoint　(ctx context.Context, strategy contextprovider.Provider, agent string, r *RestoredSession, start, end int, com
```

## workspace_context_path.go

`核心/OS/Core/workspace_context_path.go`

产品与共享层 · 符号清单

```text
26.1　实现 contextDirectoryHashKey　(workdir string) string
34.1　实现 sameContextWorkdir　(a, b string) bool
44.1　实现 resolveContextDirectory　() error
139.1　实现 memoryProject　(workdir string) string
147.1　实现 memoryProjectIdentity　(workdir string) string
```

## workspace_continuity.go

`核心/OS/Core/workspace_continuity.go`

产品与共享层 · 符号清单

```text
19.1　实现 continuitySnapshot　struct
26.1　实现 readContinuity　(ctx context.Context) (continuitySnapshot, error)
45.1　实现 rememberOSContinuity　(ctx context.Context, job *agentJob, settings *Settings, epoch int64, request, user, answer string)
```

## workspace_control.go

`核心/OS/Core/workspace_control.go`

产品与共享层 · 符号清单

```text
19.1　实现 workspaceMessageHash　(m workspaceMessage) string
27.1　实现 controlSend　(id, text string, attachments ...ComposerAttachment) (workspaceMessage, error)
33.1　实现 controlSendScoped　(epoch, id, text string, attachments ...ComposerAttachment) (workspaceMessage, error)
44.1　实现 linkNotice　(id, text, display string) (workspaceMessage, error)
61.1　实现 controlStatus　(request string) (any, error)
125.1　实现 controlCancel　(request string) (any, error)
148.1　实现 controlEvents　(args json.RawMessage) (any, error)
```

## workspace_core_link.go

`核心/OS/Core/workspace_core_link.go`

产品与共享层 · 符号清单

```text
25.1　实现 workspaceLinkMailbox　= internallink.Mailbox
26.1　实现 workspaceLinkCallerKey　struct
32.1　实现 checkCoreLinkMessageLocked　(msg workspaceMessage) error
49.1　实现 coreLinkScopeLocked　() string
56.1　实现 explicitMotherTurnLocked　(id string, generation int) bool
65.1　实现 primaryCoreLink　(r AgentRecord) bool
69.1　实现 coreLinkActor　(id string, generation int) (AgentRecord, string, error)
75.1　实现 coreLinkActorLocked　(id string, generation int) (AgentRecord, string, error)
89.1　实现 routeCoreLink　(ctx context.Context, caller string, raw json.RawMessage) (any, error)
98.1　实现 workspaceLinkRecord　(g *conversationGroup) AgentRecord
109.1　实现 bindWorkspaceLink　(real AgentRecord, scope string) (AgentRecord, *conversationGroup, error)
136.1　实现 workspaceLinkProjection　(g *conversationGroup, real AgentRecord) AgentRecord
150.1　实现 resumeCoreLink　(record AgentRecord) error
212.1　实现 scheduleWorkspaceLink　(group string)
250.1　实现 deliverWorkspaceLink　(group string)
289.1　实现 enqueueCoreLink　(g *conversationGroup, msg groupMessage) error
352.1　实现 workspaceLinkOriginStopped　(b *workspaceLinkMailbox, o conversationLinkOrigin) bool
358.1　实现 rememberCoreLinkLocked　(msg workspaceMessage, generation int) error
371.1　实现 settleWorkspaceLink　(r AgentRecord)
393.1　实现 cancelWorkspaceLink　(r AgentRecord) error
```

## workspace_desktop.go

`核心/OS/Core/workspace_desktop.go`

产品与共享层 · 符号清单

```text
14.1　实现 workspaceDesktopAction　(action string) bool
16.2　协议分支 link_status
22.1　实现 desktopToolDefinition　(d ToolDefinition) ToolDefinition
```

## workspace_events.go

`核心/OS/Core/workspace_events.go`

产品与共享层 · 符号清单

```text
20.1　实现 workspaceFeed　struct
29.1　实现 publish　(role, kind string, data any)
50.1　实现 read　(after uint64) ([]WorkspaceEvent, uint64, bool)
```

## workspace_failure.go

`核心/OS/Core/workspace_failure.go`

产品与共享层 · 符号清单

```text
22.1　实现 failureDirectory　() string
30.1　实现 failureReport　(record AgentRecord) string
```

## workspace_fastmemory.go

`核心/OS/Core/workspace_fastmemory.go`

产品与共享层 · 符号清单

```text
25.1　实现 transcriptRoute　struct
30.1　实现 fastMemory　struct
41.1　实现 transcriptRow　= memoryservice.TranscriptRow
43.1　实现 fastSegment　struct
52.1　实现 fastSnapshot　struct
63.1　实现 fastMemoryOn　(settings *Settings, role string) bool
67.1　实现 transcriptKey　(agent string) string
74.1　实现 transcriptRows　(key string, pos int, messages []Message, redact func(string) string) []transcriptRow
78.1　实现 readFastMemory　(ctx context.Context) (fastSnapshot, error)
96.1　实现 fastClock　(now time.Time) string
103.1　实现 fastDateClock　(now time.Time) string
108.1　实现 fastTime　(ms int64) string
115.1　实现 fastSegmentHeading　(s fastSegment) string
130.1　实现 renderFastMemory　(s fastSnapshot, budgetTokens int) string
154.1　实现 fastCompactInstruction　() string
156.1　实现 fastCompactRequest　(prefix []Message) []Message
161.1　实现 fastCompactSettings　(settings *Settings) *Settings
178.1　实现 appendFastSegment　(ctx context.Context, key, content string, first, last int, source string) (int64, error)
```

## workspace_forum.go

`核心/OS/Core/workspace_forum.go`

产品与共享层 · 符号清单

```text
20.1　实现 forumSurface　(ctx context.Context) string
```

## workspace_history.go

`核心/OS/Core/workspace_history.go`

产品与共享层 · 符号清单

```text
33.1　实现 historySource　struct
40.1　实现 historyRef　struct
48.1　实现 historyEntry　struct
83.1　实现 workspaceHistory　struct
96.1　实现 resetHistoryLocked　()
103.1　实现 historySources　() []historySource
171.1　实现 historyScan　(s historySource, offset int64, budget *int, visit func([]byte, historyRef) error) (int64, bool, error)
257.1　实现 recordReasoning　(m Message, ref historyRef, at, kind string)
266.3　协议分支 text
268.3　协议分支 summary
277.1　实现 visit　(data []byte, ref historyRef) error
332.2　协议分支 meta
349.2　协议分支 tool_intent
371.2　协议分支 tool_progress
385.2　协议分支 tool_turn
423.2　协议分支 message_revision
437.2　协议分支 message
478.2　协议分支 host
506.2　协议分支 checkpoint
538.1　实现 indexHistoryLocked　() (bool, error)
581.1　实现 historyRead　(ref historyRef) ([]byte, error)
609.1　实现 receiptText　(v historyEntry) (string, string, error)
620.1　实现 historyReadSession　struct
625.1　实现 newHistoryReadSession　(m *AgentManager) *historyReadSession
635.1　实现 close　()
642.1　实现 redact　(text string) string
646.1　实现 readRef　(ref historyRef) ([]byte, error)
678.1　实现 inputText　(v historyEntry) (string, error)
681.2　协议分支 nested
696.2　协议分支 message
700.2　协议分支 host_message
706.2　协议分支 thinking
725.1　实现 historyPage　(raw json.RawMessage) (any, error)
747.4　协议分支 user
1035.1　实现 numberedHistory　(rows []historyEntry, page int, query, locateID string, authors map[string]bool) ([]historyEntry, int, int)
1041.1　实现 numberedHistoryWithSession　(rows []historyEntry, page int, query, locateID string, authors map[string]bool, rs *historyReadSession) ([]hi
1107.1　实现 historyMatches　(v historyEntry, needle string, authors map[string]bool) bool
1113.1　实现 historyMatchesWithSession　(v historyEntry, needle string, authors map[string]bool, rs *historyReadSession) bool
1122.3　协议分支 matrix
1153.1　实现 searchHistoryRows　(rows []historyEntry, query string, limit int, authors map[string]bool) ([]historyEntry, string)
1159.1　实现 searchHistoryRowsWithSession　(rows []historyEntry, query string, limit int, authors map[string]bool, rs *historyReadSession) ([]historyEntr
1184.1　实现 historyKey　(v historyEntry) string
1194.1　实现 historyOutputState　(output string) string
1218.1　实现 historyReceipt　(raw json.RawMessage) (any, error)
```

## workspace_history_chat.go

`核心/OS/Core/workspace_history_chat.go`

产品与共享层 · 符号清单

```text
21.1　实现 managedHistoryMessage　(m Message) bool
35.1　实现 historyChatKey　(generation int, role, originalRole, name, content string, attachments ...ComposerAttachment) string
55.1　实现 managedHistoryChat　(entries map[string]historyEntry, messages []workspaceMessage) (map[string]bool, map[string]workspaceMessage)
```

## workspace_history_compaction.go

`核心/OS/Core/workspace_history_compaction.go`

产品与共享层 · 符号清单

```text
14.1　实现 compactionReceipt　(v historyEntry, inputOffset, outputOffset int, pending bool) (any, error)
```

## workspace_history_summary.go

`核心/OS/Core/workspace_history_summary.go`

产品与共享层 · 符号清单

```text
26.1　实现 historyToolSummary　(tool, input string) string
73.1　实现 historyPlanChanges　(args map[string]any) string
116.1　实现 historyPatchFiles　(patch string) string
124.1　实现 historyFirstLine　(s string) string
132.1　实现 historyClip　(s string) string
```

## workspace_history_terminal.go

`核心/OS/Core/workspace_history_terminal.go`

产品与共享层 · 符号清单

```text
16.1　实现 historyTerminalKey　struct
21.1　实现 historyTerminalState　struct
26.1　实现 historyTerminalLifecycle　(r ShellResult) (historyTerminalState, bool)
28.2　协议分支 starting
39.2　协议分支 cancelled
51.1　实现 recordTerminal　(v *historyEntry, output string)
54.2　协议分支 terminal
92.1　实现 projectHistoryTerminals　(rows []historyEntry)
117.1　实现 projectReceiptTerminals　(h *workspaceHistory, rows []historyEntry, owners map[string]*ShellManager)
```
