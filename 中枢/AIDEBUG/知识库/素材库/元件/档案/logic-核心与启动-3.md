# 功能 · 核心与启动 · 3

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## workspace_host.go

`核心/OS/Core/workspace_host.go`

产品与共享层 · 符号清单

```text
25.1　实现 WorkspaceHost　struct
60.1　实现 NewWorkspaceHost　(config, prompt, promptDir string) *WorkspaceHost
65.1　实现 SetVersion　(version string)
69.1　实现 SetTerminal　()
73.1　实现 SetModuleOnly　() error
83.1　实现 isTerminal　() bool
85.1　实现 roleContract　(role string) string
111.1　实现 terminalToolboxCatalog　() string
113.1　实现 workspaceToolboxCatalog　(ctx context.Context) string
126.1　实现 terminalWorkspaceAction　(action string) bool
131.1　实现 toolDefinition　(d ToolDefinition) ToolDefinition
144.2　协议分支 toolbox
146.2　协议分支 workspace
154.1　实现 permissions　(role string) []string
176.1　实现 reportViewerAvailable　() bool
183.1　实现 hostPermissions　(role string) []string
213.3　协议分支 browser
222.1　实现 requestPrompt　(settings *Settings) (string, error)
238.1　实现 Open　(id, workdir string) (map[string]any, error)
293.1　实现 Close　()
325.1　实现 operationsAvailable　() bool
331.1　实现 Call　(ctx context.Context, action string, args json.RawMessage) (any, error)
334.3　协议分支 workspace.community_bridge
358.2　协议分支 workspace.paths
372.2　协议分支 workspace.project_navigation
377.2　协议分支 workspace.canvas_clipboard
382.2　协议分支 workspace.program_images
390.2　协议分支 workspace.context
392.2　协议分支 workspace.dynamic_prompt
404.2　协议分支 workspace.conversation
415.2　协议分支 workspace.ask_reply
417.2　协议分支 workspace.withdraw
419.2　协议分支 workspace.shutdown
425.2　协议分支 workspace.activate
430.2　协议分支 workspace.community_bridge
441.2　协议分支 workspace.browser_bridge
452.2　协议分支 workspace.updates
454.2　协议分支 workspace.update_notice
456.2　协议分支 workspace.update_freeze
461.2　协议分支 workspace.update_unfreeze
466.2　协议分支 workspace.tasks
468.2　协议分支 workspace.collaboration
470.2　协议分支 workspace.operations
475.2　协议分支 workspace.computer
478.2　协议分支 workspace.terminals
480.2　协议分支 workspace.task_snapshot
482.2　协议分支 workspace.snapshot
498.2　协议分支 workspace.artifact
500.2　协议分支 workspace.turn_usage
502.2　协议分支 workspace.messages
504.2　协议分支 workspace.history
507.2　协议分支 workspace.receipt
509.2　协议分支 workspace.send_receipt
511.2　协议分支 workspace.retry_chat
513.2　协议分支 matrix.status
515.2　协议分支 matrix.events
517.2　协议分支 matrix.send
522.2　协议分支 matrix.cancel
524.2　协议分支 workspace.send
526.2　协议分支 workspace.send_scoped
531.2　协议分支 workspace.link_notice
533.2　协议分支 workspace.cancel
535.2　协议分支 workspace.sessions
537.2　协议分支 workspace.open
548.2　协议分支 workspace.configure
550.2　协议分支 workspace.selfcheck
552.2　协议分支 workspace.document
554.2　协议分支 workspace.system_error_records
559.2　协议分支 workspace.diary
561.2　协议分支 workspace.notice
563.2　协议分支 workspace.document_state
565.2　协议分支 workspace.workflow
567.2　协议分支 workspace.acknowledge
```

## workspace_identity.go

`核心/OS/Core/workspace_identity.go`

产品与共享层 · 符号清单

```text
27.1　实现 motherIdentityState　struct
59.1　实现 motherIdentityKey　struct
61.1　实现 motherTakeover　struct
68.1　实现 motherIdentityRequestKey　struct
69.1　实现 motherIdentityRequest　struct
75.1　实现 motherIdentity　struct
85.1　实现 cloneMotherIdentity　(v *motherIdentityState) *motherIdentityState
94.1　实现 identityOpen　(v *motherIdentityState) bool
98.1　实现 snapshot　() *motherIdentityState
107.1　实现 active　() bool
118.1　实现 save　(v *motherIdentityState) error
129.1　实现 restoreMotherIdentity　(r *RestoredSession, v motherIdentityState) error
154.3　协议分支 active
159.3　协议分支 exiting
163.3　协议分支 exited
173.1　实现 finish　(outcome string) error
195.1　实现 recover　() error
203.1　实现 target　(id string) (conversationContact, string, string, []string, error)
251.1　实现 allowed　(name string) bool
276.1　实现 identityShellBoundary　(shell *ShellManager) error
290.1　实现 call　(ctx context.Context, owner string, raw json.RawMessage) (any, error)
391.2　协议分支 user_request
404.2　协议分支 delegation_failed
475.1　实现 coreLinkScope　() string
482.1　实现 boundary　(cp *Checkpoint, maintenance *contextCompaction) error
512.1　实现 projection　() map[string]any
534.1　实现 identityHandoff　(v *motherIdentityState) map[string]any
541.1　实现 motherIdentityControlDefinition　() ToolDefinition
545.1　实现 takeoverBinding　(v *motherIdentityState) motherTakeover
553.1　实现 takeover　(v *motherIdentityState) error
611.1　实现 checkTakeover　(v *motherIdentityState) error
628.1　实现 releaseTakeover　(v *motherIdentityState) error
```

## workspace_index.go

`核心/OS/Core/workspace_index.go`

产品与共享层 · 符号清单

```text
30.1　实现 MapSymbol　= projectcog.MapSymbol
31.1　实现 MapFile　= projectcog.MapFile
32.1　实现 ProjectMap　struct
42.1　实现 mapSkip　(name string) bool
45.3　协议分支 .git
54.1　实现 mapLanguage　(name string) string
55.1　实现 mapParse　(name string, b []byte) MapFile
57.1　实现 acquireWorkspaceMapLock　(dir string, _ time.Duration) (func(), error)
96.1　实现 index　(ctx context.Context, role string, raw json.RawMessage) (any, error)
213.2　协议分支 index_refresh
301.2　协议分支 index_query
310.1　实现 candidate　struct
388.2　协议分支 index_annotate
```

## workspace_link_board.go

`核心/OS/Core/workspace_link_board.go`

产品与共享层 · 符号清单

```text
20.1　实现 internalLinkSeat　struct
32.1　实现 internalLinkBrief　struct
48.1　实现 internalProgramDesk　struct
59.1　实现 deskProgram　(r *AgentRecord) string
73.1　实现 linkProgramDesks　(m *AgentManager, publicName func(string) string) []internalProgramDesk
75.1　实现 binding　struct
81.3　协议分支 waiting_user
83.3　协议分支 failed
85.3　协议分支 running
87.3　协议分支 completed
161.1　实现 internalLinkBoard　() (any, error)
```

## workspace_memory.go

`核心/OS/Core/workspace_memory.go`

产品与共享层 · 符号清单

```text
25.1　实现 memoryContract　() string
29.1　实现 MemoryToolDefinition　() ToolDefinition
34.1　实现 archiveMemoryKey　struct
35.1　实现 ephemeralArchiveKey　struct
39.1　实现 lowerByteOffsetToByteIndex　(content string, lowerByteOffset int) int
58.1　实现 recallArchive　(ctx context.Context, a map[string]any) any
148.1　实现 memory　(ctx context.Context, a map[string]any) (json.RawMessage, error)
163.1　实现 memorySurface　(ctx context.Context, query ...string) string
184.1　实现 memorySettingsContract　() string
186.1　实现 rememberEpisode　(ctx context.Context, request, title, content string)
```

## workspace_memory_history.go

`核心/OS/Core/workspace_memory_history.go`

产品与共享层 · 符号清单

```text
20.1　实现 memoryHistoryEnabled　() bool
35.1　实现 memoryHistoryChunk　(ctx context.Context, before string, limit int) ([]memoryHistoryRow, error)
57.1　实现 memoryHistory　(before string, limit int) ([]historyEntry, error)
93.1　实现 historyPageMemory　(page int, query string, authors map[string]bool) ([]historyEntry, error)
130.1　实现 memoryHistoryRow　struct
140.1　实现 projectMemoryRows　(in []memoryHistoryRow) []historyEntry
179.1　实现 historySupplementText　(role, name, content string) string
200.1　实现 memoryHistoryOriginal　(id string) (string, bool, error)
```

## workspace_message_revision.go

`核心/OS/Core/workspace_message_revision.go`

产品与共享层 · 符号清单

```text
10.1　实现 messageMark　struct
14.1　实现 messageRevision　struct
25.1　实现 apply　(r *RestoredSession, index int) error
49.1　实现 reviseHistory　(raw json.RawMessage) (any, error)
106.2　协议分支 message_edit
119.2　协议分支 message_mark
```

## workspace_mode.go

`核心/OS/Core/workspace_mode.go`

产品与共享层 · 符号清单

```text
18.1　实现 HostMode　string
26.1　实现 SetMode　(mode HostMode) error
38.1　实现 SetControl　(enabled bool)
40.1　实现 Mode　() HostMode
49.1　实现 unified　() bool
51.1　实现 workspaceDirectory　(config, id string, mode HostMode) string
62.1　实现 managerDirectory　(config, id string, mode HostMode) string
74.1　实现 ListCLIWorkspaces　(config string) (any, error)
78.1　实现 listSessions　() (any, error)
87.1　实现 CloseSession　(id string) error
```

## workspace_modules.go

`核心/OS/Core/workspace_modules.go`

产品与共享层 · 符号清单

```text
22.1　实现 packagesCall　(ctx context.Context, args json.RawMessage) (any, error)
```

## workspace_mother.go

`核心/OS/Core/workspace_mother.go`

产品与共享层 · 符号清单

```text
19.1　实现 validateMotherAudit　(raw json.RawMessage) error
41.1　实现 motherConversationCall　(ctx context.Context, caller string, raw json.RawMessage) (any, error)
57.2　协议分支 overview
58.2　协议分支 program_open
```

## workspace_mother_packages.go

`核心/OS/Core/workspace_mother_packages.go`

产品与共享层 · 符号清单

```text
19.1　实现 motherPackageManagementKey　struct
23.1　实现 motherPackageCall　(ctx context.Context, caller string, p agentPackageCommand) (any, error)
```

## workspace_observe.go

`核心/OS/Core/workspace_observe.go`

产品与共享层 · 符号清单

```text
18.1　实现 workspaceDescribe　(base map[string]any, w *Workspace) map[string]any
78.1　实现 params　= map[string]string
141.1　实现 workspaceDescribeWithArgs　(base map[string]any, w *Workspace, raw json.RawMessage) (map[string]any, error)
226.1　实现 turnUsage　(raw json.RawMessage) (any, error)
280.1　实现 safeTurnErrorCategory　(raw string) string
299.1　实现 normalizeTurnOutcome　(u AgentUsage) string
301.2　协议分支 succeeded
310.1　实现 normalizeTurnUsageStatus　(u AgentUsage) string
323.1　实现 normalizeTurnErrorAndHTTP　(u AgentUsage) (string, int)
342.1　实现 cloneInt64Ptr　(p *int64) *int64
350.1　实现 cloneTurnTiming　(t *AgentRequestTiming) *AgentRequestTiming
365.1　实现 turnUsagePage　(rows []AgentUsage, before, limit int) map[string]any
```

## workspace_os_storage.go

`核心/OS/Core/workspace_os_storage.go`

产品与共享层 · 符号清单

```text
28.1　实现 classifyNoticeError　(text string) string
51.1　实现 noticeErrorCategoryLocked　(doc WorkspaceDocument) string
77.2　协议分支 package
84.1　实现 systemErrorsLocked　() *situation.SystemErrors
105.1　实现 systemErrorRecords　(args json.RawMessage) (any, error)
164.1　实现 compareReportPosition　(at, id, otherAt, otherID string) int
180.1　实现 reportDirectory　() string
190.1　实现 cachedOSReportStamp　struct
197.1　实现 refreshSnapshotReportsLocked　(now time.Time) error
240.1　实现 refreshReportsLocked　() error
293.1　实现 loadOSReport　(id string) (WorkspaceDocument, error)
300.1　实现 loadOSReportWithInfo　(id string) (WorkspaceDocument, os.FileInfo, error)
330.1　实现 saveReportLocked　(doc WorkspaceDocument) error
360.1　实现 workflowDirectory　() string
370.1　实现 readEphemeralMarker　(dir string) (string, error)
404.1　实现 prepareOSRuntime　() error
452.1　实现 releaseOSRuntime　()
```

## workspace_pac.go

`核心/OS/Core/workspace_pac.go`

产品与共享层 · 符号清单

```text
22.1　实现 pacPacket　= contextpolicy.Packet
23.1　实现 pacSnapshot　struct
33.1　实现 memoryResult　(raw json.RawMessage, err error) (memoryRow, error)
47.1　实现 readPAC　(ctx context.Context) (pacSnapshot, error)
57.1　实现 refreshPACProfile　(ctx context.Context, snapshot *pacSnapshot) error
70.1　实现 renderPAC　(s pacSnapshot, budget int) string
74.1　实现 renderPACProfile　(s pacSnapshot, limits ...int) string
84.1　实现 pacBoundaryKey　struct
85.1　实现 pacBoundary　struct
97.1　实现 pacCompleteRange　(messages []Message) bool
99.1　实现 sealPAC　(ctx context.Context, agent string, history []Message, first, end int, title, content, keywords string) (strin
129.1　实现 pacCheckpoint　(previous *Checkpoint, history []Message, first, end int, id, body string, plan *PlanState) *Checkpoint
136.1　实现 pacSealReceiptObservation　(cp *Checkpoint, newlyCovered []Message, redact func(string) string) Message
142.1　实现 receipt　struct
168.1　实现 pacTool　(ctx context.Context, a memoryRow) (any, error)
209.1　实现 persistPACOriginals　(ctx context.Context, key string, history []Message, first, end int) error
221.1　实现 recoverPAC　(ctx context.Context, agent string, history []Message, previous *Checkpoint, plan *PlanState) (*Checkpoint, er
261.1　实现 pacContextBudget　(settings *Settings) ContextBudget
```

## workspace_preferences.go

`核心/OS/Core/workspace_preferences.go`

产品与共享层 · 符号清单

```text
14.1　实现 cloneWorkspaceModels　(models map[string]string) map[string]string
24.1　实现 mergeWorkspaceUsage　(values ...map[string]any) map[string]any
46.1　实现 backgroundUsageScopeLocked　() string
53.1　实现 recordBackgroundUsageLocked　(scope string, settings *Settings, u AgentUsage)
```

## workspace_project.go

`核心/OS/Core/workspace_project.go`

产品与共享层 · 符号清单

```text
32.1　实现 workspaceHash　(b []byte) string
34.1　实现 projectWorkdir　(selection string) (string, error)
41.2　协议分支 os
54.1　实现 projectPathGuard　(workdir string) func(string) bool
98.1　实现 project　(ctx context.Context, role string, raw json.RawMessage) (any, error)
215.2　协议分支 list
233.2　协议分支 read
254.2　协议分支 search
271.5　协议分支 .git
328.1　实现 readBoundedWorkspaceFile　(file string, maxBytes int64) ([]byte, error)
355.1　实现 ListWorkspaces　(config string) (any, error)
359.1　实现 listWorkspaceDirectory　(dir string) (any, error)
```

## workspace_recent.go

`核心/OS/Core/workspace_recent.go`

产品与共享层 · 符号清单

```text
28.1　实现 DesktopStartupWorkspace　(config, workdir string) (string, string, error)
57.1　实现 candidate　struct
81.1　实现 startupWorkdirMatches　(requested, saved string) bool
96.1　实现 startupWorkspaceState　(root, id string) (workspaceState, error)
120.1　实现 rememberActive　() error
```

## workspace_reopen.go

`核心/OS/Core/workspace_reopen.go`

产品与共享层 · 符号清单

```text
26.1　实现 reopenPolicy　struct
31.1　实现 shutdownStamp　struct
37.1　实现 startupReopenPolicy　() reopenPolicy
50.1　实现 reopenDir　(config string) (string, string)
54.1　实现 reopenFile　(config string) string
58.1　实现 recentShutdown　(config string, started time.Time, seconds int) (shutdownStamp, bool)
98.1　实现 consumeRecentShutdown　(config string, started time.Time, seconds int) (shutdownStamp, bool)
124.1　实现 saveNormalShutdown　(config string, now time.Time, greeting string, after int) error
177.1　实现 resumeRecentReopen　(generation int) bool
190.1　实现 shownGreeting　() (string, int)
```

## workspace_repairs.go

`核心/OS/Core/workspace_repairs.go`

产品与共享层 · 符号清单

```text
22.1　实现 motherRepairEvent　struct
35.1　实现 motherRepairRun　struct
42.1　实现 motherRepairNotice　struct
49.1　实现 matches　(r AgentRecord) bool
53.1　实现 motherRepairRunKey　struct
54.1　实现 motherRepairTargetKey　struct
58.1　实现 repairRunRequest　(ctx context.Context) string
66.1　实现 repairEpisode　(r AgentRecord) string
76.1　实现 repairFailure　(r AgentRecord) bool
80.1　实现 matchesSource　(r AgentRecord) bool
84.1　实现 undeliveredInterruptedRepair　() bool
89.1　实现 repairBlockedCode　(code string) bool
91.2　协议分支 task_token_limit
97.1　实现 motherRepairHome　() (*WorkspaceHost, *AgentManager)
114.1　实现 repairServiceLocked　(kind string) *AgentManager
116.2　协议分支 conversation
118.2　协议分支 native
120.2　协议分支 package
122.2　协议分支 workflow
128.1　实现 independentRepairSource　(r AgentRecord) bool
145.1　实现 settleMotherRepair　(r AgentRecord)
169.1　实现 motherRepairWorkspace　() *Workspace
186.1　实现 prepareMotherRepairNotice　(r AgentRecord) *motherRepairNotice
200.1　实现 deliverMotherRepairNoticeLocked　(m *AgentManager, r AgentRecord, state string)
231.1　实现 recoverMotherRepairNoticesLocked　(m *AgentManager, scope string)
252.1　实现 enqueueMotherRepair　(source, root *AgentManager, r AgentRecord, cause, detail, request string) (workspaceMessage, error)
263.1　实现 enqueueRepairLocked　(source *AgentManager, r AgentRecord, cause, detail, request, text string, origin *conversationLinkOrigin) (wo
267.1　实现 enqueueRepairWithStateLocked　(source *AgentManager, r AgentRecord, cause, detail, request, text string, origin *conversationLinkOrigin, sta
361.1　实现 repairReadyLocked　(msg workspaceMessage) (bool, string)
413.1　实现 admitMotherRepairRequest　(r AgentRecord) error
432.1　实现 requestMotherHelp　(ctx context.Context, r AgentRecord, request, cause, detail string) (any, error)
```

## workspace_runtime_other.go

`核心/OS/Core/workspace_runtime_other.go`

产品与共享层 · 符号清单

```text
16.1　实现 ordinaryRuntimeDirectory　(path string) bool
```

## workspace_runtime_windows.go

`核心/OS/Core/workspace_runtime_windows.go`

产品与共享层 · 符号清单

```text
21.1　实现 ordinaryRuntimeDirectory　(path string) bool
```

## workspace_send_receipt.go

`核心/OS/Core/workspace_send_receipt.go`

产品与共享层 · 符号清单

```text
19.1　实现 otherContextHasInputLocked　(id string) bool
41.1　实现 sendReceipt　(raw json.RawMessage) (any, error)
```

## workspace_shutdown.go

`核心/OS/Core/workspace_shutdown.go`

产品与共享层 · 符号清单

```text
18.1　实现 beginShutdown　() <-chan struct
73.1　实现 shutdownStatus　() map[string]any
```

## workspace_situation.go

`核心/OS/Core/workspace_situation.go`

产品与共享层 · 符号清单

```text
30.1　实现 readCenterSample　(config string) situation.Sample
58.1　实现 shellSituation　(ctx context.Context) *situation.Shell
80.1　实现 situationAgents　(m *AgentManager, self string, includeConversationDetails bool) []map[string]any
153.1　实现 liveAgentManagers　() (primary, conversations, packages, workflows *AgentManager)
164.1　实现 situation　(ctx context.Context, self string, routes ...string) string
207.1　实现 agentOverview　(ctx context.Context, raw json.RawMessage) (any, error)
```

## workspace_situation_receipt.go

`核心/OS/Core/workspace_situation_receipt.go`

产品与共享层 · 符号清单

```text
13.1　实现 situationReceipt　struct
24.1　实现 situationAdviceView　struct
34.1　实现 situationFromModelRequest　(request []Message, at time.Time, confirmed bool) *situationReceipt
72.1　实现 situationScopeLocked　() (string, string)
79.1　实现 situationReceiptLocked　() *situationReceipt
```

## workspace_snapshot.go

`核心/OS/Core/workspace_snapshot.go`

产品与共享层 · 符号清单

```text
18.1　实现 Snapshot　(after uint64) (any, error)
20.1　实现 snapshot　(after uint64, cursors WorkspaceCursor) (any, error)
226.1　实现 workspaceRoleStatus　(owner, id string) (map[string]any, error)
230.1　实现 workspaceRoleStatusSince　(owner, id string, since time.Time) (map[string]any, error)
248.1　实现 workspaceJobStatus　(j *agentJob) map[string]any
252.1　实现 workspaceJobStatusSince　(j *agentJob, since time.Time) map[string]any
264.1　实现 workspaceRecordStatus　(record AgentRecord, requestModel string) map[string]any
268.1　实现 workspaceRecordStatusSince　(record AgentRecord, requestModel string, since time.Time) map[string]any
306.1　实现 filterUsageSince　(rows []AgentUsage, since time.Time) []AgentUsage
322.1　实现 workspaceUsageSince　(rows []AgentUsage, since time.Time) map[string]any
327.1　实现 workspaceUsage　(rows []AgentUsage) map[string]any
400.1　实现 messagePage　(raw json.RawMessage) any
```

## workspace_split.go

`核心/OS/Core/workspace_split.go`

产品与共享层 · 符号清单

```text
25.1　实现 workspaceSplit　struct
37.1　实现 workspaceMembership　struct
51.1　实现 splitTarget　(id string) *Workspace
71.1　实现 splitWorkspaces　() []*Workspace
92.1　实现 splitRow　() map[string]any
120.1　实现 splitCall　(ctx context.Context, raw json.RawMessage) (any, error)
210.1　实现 startSplit　(ctx context.Context) (any, error)
```

## workspace_startup.go

`核心/OS/Core/workspace_startup.go`

产品与共享层 · 符号清单

```text
28.1　实现 startStartupLocked　(settings *Settings, retry bool)
100.1　实现 startupArchive　(id string) (*RestoredSession, error)
134.1　实现 startupHistoryDigest　(messages []Message) string
138.1　实现 prepareStartup　(ctx context.Context, settings *Settings, epoch uint64) (*Checkpoint, error)
223.1　实现 finishStartup　(epoch uint64, cp *Checkpoint) (*Checkpoint, error)
235.1　实现 startupBoundary　(id string, history []Message, current *Checkpoint) (*Checkpoint, int, bool)
253.1　实现 awaitStartup　(ctx context.Context) any
294.1　实现 startupStatusLocked　() map[string]any
304.1　实现 recordStartupUsage　(ctx context.Context, scope string, settings *Settings, kind string, duration time.Duration, trace *modelReque
312.1　实现 startupCompactCut　(messages []Message, limit int) int
```

## workspace_station.go

`核心/OS/Core/workspace_station.go`

产品与共享层 · 符号清单

```text
32.1　实现 stationProfile　() (string, error)
40.1　实现 stationPython　(directory string) (string, error)
64.1　实现 stationOutput　struct
69.1　实现 Write　(p []byte) (int, error)
81.1　实现 workspaceStation　(ctx context.Context, w *Workspace, action string) (workspaceMembership, error)
153.1　实现 splitStationBoundary　(ctx context.Context, action string) error
165.1　实现 splitStationRun　(ctx context.Context, start bool) error
213.1　实现 splitStationBoundaryLocked　(ctx context.Context, action string) error
264.1　实现 splitStationData　() string
```

## workspace_station.py

`核心/OS/Core/workspace_station.py`

产品与共享层 · 符号清单

```text
22.1　实现 save_memory　(station, native, states):
74.1　实现 run　(p):
```

## workspace_stream.go

`核心/OS/Core/workspace_stream.go`

产品与共享层 · 符号清单

```text
23.1　实现 startWorkspaceReasoning　(v *WorkspaceLive, now int64)
29.1　实现 finishWorkspaceReasoning　(v *WorkspaceLive, now int64)
43.1　实现 stream　(role string, event Event)
49.1　实现 taskStream　(id string, generation int, event Event, agents ...string)
57.1　实现 streamLocked　(role string, event Event)
249.1　实现 requestStart　(role string, showReasoning bool)
255.1　实现 toolTurnWriter　(role, agent string, generation int, appendEvent func(string, any) error) func(string, any) error
280.1　实现 taskRequestStart　(role string, generation int, showReasoning bool, agents ...string)
313.1　实现 compactionStart　(role string)
324.1　实现 finishBoundary　(role string) string
328.1　实现 workspacePartIndex　(parts []protocol.WorkspaceStreamPart, outIdx, contentIdx int) (int, bool)
338.1　实现 appendWorkspaceBodyPart　(parts []protocol.WorkspaceStreamPart, event Event) ([]protocol.WorkspaceStreamPart, bool)
376.1　实现 appendWorkspaceThoughtPart　(parts []protocol.WorkspaceStreamPart, event Event) []protocol.WorkspaceStreamPart
404.1　实现 workspacePartsPrefix　(parts []protocol.WorkspaceStreamPart, limit int) string
436.1　实现 workspacePartsThoughtTail　(parts []protocol.WorkspaceStreamPart) string
462.1　实现 hasWorkspacePartOutput　(parts []protocol.WorkspaceStreamPart, outputIndex int) bool
471.1　实现 correctWorkspacePart　(parts []protocol.WorkspaceStreamPart, event Event, limit int, keepTail bool) ([]protocol.WorkspaceStreamPart,
492.1　实现 workspacePartsText　(parts []protocol.WorkspaceStreamPart) string
500.1　实现 workspaceThoughtTail　(text string) string
```

## workspace_subconscious.go

`核心/OS/Core/workspace_subconscious.go`

产品与共享层 · 符号清单

```text
24.1　实现 subActivity　struct
42.1　实现 subDiary　struct
48.1　实现 subconscious　struct
55.1　实现 subconsciousView　() map[string]any
94.1　实现 diaryAction　(ctx context.Context, args json.RawMessage) (any, error)
110.2　协议分支 read
116.2　协议分支 done
129.1　实现 isSubconsciousTool　(name string) bool
131.1　实现 filterSubconsciousTools　(definitions []ToolDefinition, _, _ bool) []ToolDefinition
```

## workspace_task_scope.go

`核心/OS/Core/workspace_task_scope.go`

产品与共享层 · 符号清单

```text
19.1　实现 taskOwner　(id string) (*Workspace, error)
37.1　实现 scopedWorkspaceAction　(action string) bool
39.2　协议分支 workspace.ask_reply
46.1　实现 scopedTaskCall　(ctx context.Context, action string, raw json.RawMessage, id string) (any, error)
76.2　协议分支 workspace.history
78.2　协议分支 workspace.receipt
80.2　协议分支 workspace.messages
90.1　实现 navigationSnapshot　(value any) any
```

## workspace_task_window.go

`核心/OS/Core/workspace_task_window.go`

产品与共享层 · 符号清单

```text
14.1　实现 openTaskWindow　(c *MatrixControl, id, mode string) error
32.1　实现 hideTaskWindow　(id string) error
```

## workspace_tasks.go

`核心/OS/Core/workspace_tasks.go`

产品与共享层 · 符号清单

```text
24.1　实现 taskList　() []map[string]any
32.1　实现 localTaskList　() []map[string]any
40.1　实现 taskRow　struct
90.1　实现 childTask　(id string) (AgentRecord, error)
101.1　实现 taskMessageHash　(message string) string
103.1　实现 taskRequestRows　(r AgentRecord) []map[string]any
143.1　实现 taskStatus　(id, request string) (any, error)
164.1　实现 taskSnapshot　(id string, cursors WorkspaceCursor) (any, error)
246.1　实现 taskCall　(ctx context.Context, action string, raw json.RawMessage) (any, error)
291.2　协议分支 workspace.task_snapshot
297.2　协议分支 workspace.task_status
299.2　协议分支 workspace.task_send
307.2　协议分支 workspace.task_cancel
```

## workspace_terminals.go

`核心/OS/Core/workspace_terminals.go`

产品与共享层 · 符号清单

```text
25.1　实现 workspaceTerminalRequest　struct
46.1　实现 terminalCall　(ctx context.Context, action string, raw json.RawMessage) (any, error)
137.3　协议分支 workspace.terminal_read
150.3　协议分支 workspace.terminal_input
180.1　实现 terminalRead　(offset int64, secrets ...string) ShellResult
264.1　实现 resize　(columns, rows int) ShellResult
291.1　实现 userInput　(ctx context.Context, p workspaceTerminalRequest) ShellResult
```

## workspace_test_reset.go

`核心/OS/Core/workspace_test_reset.go`

产品与共享层 · 符号清单

```text
13.1　实现 HomeTestStatus　struct
23.1　实现 homeTestDirectory　(config string) (string, error)
64.1　实现 PrepareHomeTest　(config string, apply bool, dismiss []string) (HomeTestStatus, error)
```

## workspace_tools.go

`核心/OS/Core/workspace_tools.go`

产品与共享层 · 符号清单

```text
24.1　实现 workspaceRoleContract　(role string) string
36.1　实现 communityToolDescription　() string
38.1　实现 WorkspaceToolDefinitions　() []ToolDefinition
59.1　实现 ReportToolDefinition　() ToolDefinition
63.1　实现 reportAction　(action string) bool
68.1　实现 reportCall　(action string, raw json.RawMessage) (any, error)
75.1　实现 isWorkspaceTool　(name string) bool
78.1　实现 executeWorkspaceTool　(ctx context.Context, call ToolCall) any
154.2　协议分支 models
156.2　协议分支 image_gen
163.2　协议分支 ask_user
165.2　协议分支 ask_subconscious
167.2　协议分支 memory
231.2　协议分支 community
236.2　协议分支 feedback
241.2　协议分支 updates
254.3　协议分支 status
260.2　协议分支 apps
273.3　协议分支 list
279.2　协议分支 team
281.2　协议分支 project
283.2　协议分支 report
300.2　协议分支 workspace
346.1　实现 team　(ctx context.Context, caller string, raw json.RawMessage) (any, error)
445.2　协议分支 status
449.2　协议分支 wait
465.2　协议分支 cancel
470.2　协议分支 review
505.1　实现 workspaceTeamResult　(r AgentRecord) any
511.1　实现 workspaceReview　struct
516.1　实现 WorkspaceTheme　struct
525.1　实现 defaultWorkspaceTheme　() WorkspaceTheme
531.1　实现 configure　(role string, raw json.RawMessage) (any, error)
550.2　协议分支 theme
583.2　协议分支 model
611.2　协议分支 open_session
629.2　协议分支 connect
632.2　协议分支 sessions
```

## workspace_transcript_outbox.go

`核心/OS/Core/workspace_transcript_outbox.go`

产品与共享层 · 符号清单

```text
28.1　实现 transcriptEnvelope　struct
34.1　实现 transcriptOutboxDirectory　() string
46.1　实现 transcribe　(rows []transcriptRow)
59.1　实现 transcriptObserver　(key string, redact func(string) string) func(int, []Message)
68.1　实现 transcribeAt　(session, workdir string, rows []transcriptRow)
199.1　实现 drainTranscript　()
281.1　实现 flushTranscript　(limit time.Duration)
```

## workspace_updates.go

`核心/OS/Core/workspace_updates.go`

产品与共享层 · 符号清单

```text
20.1　实现 freezeForUpdate　(freeze bool) (any, error)
143.1　实现 admissionFrozen　() bool
148.1　实现 updateNotice　(ctx context.Context) (any, error)
```

## workspace_wait.go

`核心/OS/Core/workspace_wait.go`

产品与共享层 · 符号清单

```text
14.1　实现 waitTeamBoundary　(ctx context.Context, id string) (AgentRecord, error)
```

## workspace_workboxes.go

`核心/OS/Core/workspace_workboxes.go`

产品与共享层 · 符号清单

```text
26.1　实现 workboxesCall　(ctx context.Context, raw json.RawMessage) (any, error)
78.2　协议分支 describe
84.2　协议分支 list
125.2　协议分支 call
```

## workspace_workflow.go

`核心/OS/Core/workspace_workflow.go`

产品与共享层 · 符号清单

```text
28.1　实现 workflowContextKey　struct
29.1　实现 workflowContext　struct
34.1　实现 WorkflowFile　struct
39.1　实现 WorkflowCapture　struct
46.1　实现 WorkflowEvidence　struct
53.1　实现 WorkflowDelivery　struct
60.1　实现 WorkflowState　struct
75.1　实现 workflowVisible　(s WorkflowState) WorkflowState
83.1　实现 atomicWorkspaceFile　(dir, name string, data []byte) error
102.1　实现 loadWorkflowLocked　() (WorkflowState, error)
121.1　实现 workflowMarkdown　(s WorkflowState) string
173.1　实现 saveWorkflowLocked　(s *WorkflowState) error
190.1　实现 workflowUnknown　(plan *PlanEngine) []string
206.1　实现 syncWorkflow　(plan *PlanEngine, agent string, generation int) error
233.1　实现 bindPlanTaskBoundary　(plan *PlanEngine, agent string, generation int)
242.1　实现 workflowFiles　(ctx context.Context, paths []string) ([]WorkflowFile, error)
309.1　实现 workflowValidity　(ctx context.Context, s WorkflowState) map[string]string
331.1　实现 workflowReceiptRef　(key string) string
335.1　实现 workflowReceiptKey　(receipts map[string]ToolReceipt, ref string) (string, bool)
351.1　实现 workflowReceiptAfter　(c WorkflowCapture, key string, result ShellResult) bool
364.1　实现 workflow　(ctx context.Context, raw json.RawMessage) (any, error)
429.2　协议分支 workflow_capture
444.2　协议分支 workflow_evidence
494.2　协议分支 workflow_reconcile
532.2　协议分支 workflow_deliver
573.1　实现 workflowBoundary　(ctx context.Context, agent string, generation int) (string, error)
605.1　实现 isPrivateWorkflowPath　(real string) bool
644.1　实现 workflowNotice　() string
```
