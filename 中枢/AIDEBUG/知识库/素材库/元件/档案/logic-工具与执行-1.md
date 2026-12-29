# 功能 · 工具与执行

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## types.go

`核心/OS/Tool/base/official/apply_patch/contract/types.go`

产品与共享层 · 符号清单

```text
4.1　实现 PatchRequest　struct
9.1　实现 PatchError　struct
18.1　实现 Error　() string
20.1　实现 PatchLine　struct
26.1　实现 PatchHunk　struct
33.1　实现 PatchFile　struct
44.1　实现 PatchResult　struct
```

## manifest.json

`核心/OS/Tool/base/official/apply_patch/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## patch.go

`核心/OS/Tool/base/official/apply_patch/patch.go`

产品与共享层 · 符号清单

```text
25.1　实现 PatchRequest　= contract.PatchRequest
26.1　实现 PatchError　= contract.PatchError
27.1　实现 PatchLine　= contract.PatchLine
28.1　实现 PatchHunk　= contract.PatchHunk
29.1　实现 PatchFile　= contract.PatchFile
30.1　实现 PatchResult　= contract.PatchResult
32.1　实现 patchOp　struct
37.1　实现 patchInputHunk　struct
42.1　实现 patchInputLine　struct
47.1　实现 patchTextLine　struct
48.1　实现 patchPrepared　struct
52.1　实现 patchImage　struct
61.1　实现 patchFailure　(code, message string) PatchResult
64.1　实现 patchHash　(b []byte) string
69.1　实现 PatchToolDefinition　() protocol.ToolDefinition
74.1　实现 parsePatch　(text string) ([]patchOp, error)
191.1　实现 splitPatchText　(b []byte) ([]patchTextLine, string, bool)
218.1　实现 joinPatchText　(lines []patchTextLine, bom bool) []byte
230.1　实现 applyPatchHunks　(before []byte, op patchOp) ([]byte, []PatchHunk, error)
298.4　协议分支 -
328.1　实现 isReservedPatchSegment　(seg string) bool
335.2　协议分支 CON
343.1　实现 validatePatchRawPath　(raw string) error
369.1　实现 patchPath　(root, path string) (string, error)
403.1　实现 readPatchFile　(path string) ([]byte, os.FileMode, bool, error)
438.1　实现 preparePatch　(root string, ops []patchOp) (patchPrepared, error)
484.3　协议分支 add
500.3　协议分支 delete
507.3　协议分支 update
559.1　实现 ExecutePatch　(ctx context.Context, root, recoveryDir string, call protocol.ToolCall, key string) PatchResult
565.1　实现 ExecutePatchWithPaths　(ctx context.Context, root, recoveryDir string, call protocol.ToolCall, key string, relocate func(string) stri
600.1　实现 patchErrorResult　(err error) PatchResult
608.1　实现 PatchModelOutput　(r PatchResult) string
623.1　实现 patchContextPositions　(source []patchTextLine, expected []string, begin int, eof, trim bool) []int
```

## patch_replace_other.go

`核心/OS/Tool/base/official/apply_patch/patch_replace_other.go`

产品与共享层 · 符号清单

```text
7.1　实现 replacePatchFile　(from, to string) error
```

## patch_replace_windows.go

`核心/OS/Tool/base/official/apply_patch/patch_replace_windows.go`

产品与共享层 · 符号清单

```text
7.1　实现 replacePatchFile　(from, to string) error
```

## patch_write.go

`核心/OS/Tool/base/official/apply_patch/patch_write.go`

产品与共享层 · 符号清单

```text
15.1　实现 patchMatches　(image patchImage, after bool) bool
30.1　实现 patchWrite　(path string, data []byte, keep bool, mode os.FileMode) error
34.1　实现 patchWriteMode　(path string, data []byte, keep bool, mode os.FileMode, createExclusive bool) error
103.1　实现 patchJournal　struct
111.1　实现 commitPatch　(ctx context.Context, p patchPrepared, dir, key, description string, write func(string, []byte, bool, os.FileM
```

## desktop.mjs

`核心/OS/Tool/base/official/apply_patch/presentation/desktop.mjs`

产品与共享层 · 符号清单 · 直接引用 brief-projection.mjs、stage.mjs、work-surface.mjs

```text
4.1　导出 createPatchView　{make,activityData,activityOutcome,groupState,STATES,middleEllipsis}
```

## preview.go

`核心/OS/Tool/base/official/apply_patch/presentation/text/preview.go`

产品与共享层 · 符号清单

```text
13.1　实现 Preview　(raw json.RawMessage, errorText func(json.RawMessage) string) (string, bool)
51.6　协议分支 add
53.6　协议分支 remove
```

## center.go

`核心/OS/Tool/base/official/center/center.go`

产品与共享层 · 符号清单

```text
25.1　实现 hasControlByte　(s string) bool
34.1　实现 validateCenterJSONObject　(raw []byte) error
108.1　实现 validateSchemaArgs　(tool string, args map[string]any) *ActionableError
127.3　协议分支 string
141.4　协议分支 content
143.4　协议分支 detail
145.4　协议分支 brief
147.4　协议分支 patch_summary
149.4　协议分支 sandbox_id
160.3　协议分支 integer
170.3　协议分支 boolean
174.3　协议分支 array
196.3　协议分支 object
207.1　实现 ActionableError　struct
215.1　实现 Error　() string
226.1　实现 Spec　struct
267.1　实现 IsNovaTool　(name string) bool
268.1　实现 IsVexTool　(name string) bool
269.1　实现 IsCenterTool　(name string) bool
272.1　实现 IsReadOnly　(name string) bool
274.2　协议分支 center_doctor
284.1　实现 AllowedForProgram　(program, tool string) bool
286.2　协议分支 center
288.2　协议分支 center_lab
295.1　实现 strProp　(desc string) map[string]any
299.1　实现 enumProp　(desc string, values ...string) map[string]any
303.1　实现 intProp　(desc string, minVal, maxVal int) map[string]any
307.1　实现 boolProp　(desc string) map[string]any
311.1　实现 strArrayProp　(desc string, maxItems int) map[string]any
320.1　实现 objSchema　(props map[string]any, required ...string) map[string]any
332.1　实现 mapQueryActions　() []string
561.1　实现 SpecsForProgram　(program string, granted []string) []Spec
564.2　协议分支 center
566.2　协议分支 center_lab
584.1　实现 SpecByName　(name string) (Spec, bool)
589.1　实现 safeRelPath　(raw string) (string, bool)
610.1　实现 validateTargets　(args map[string]any) *ActionableError
645.1　实现 safeRunName　(raw string) (string, bool)
656.1　实现 enumCheck　(field, value string, valid []string, tool string) *ActionableError
671.1　实现 ValidateArguments　(tool string, raw []byte) (map[string]any, *ActionableError)
704.2　协议分支 center_doctor
712.2　协议分支 center_observe_live
722.2　协议分支 center_map_query
762.2　协议分支 center_board_view
782.2　协议分支 center_knowledge
787.2　协议分支 center_plan_verify
791.2　协议分支 center_link_report
805.2　协议分支 center_delegate
816.2　协议分支 sandbox_lifecycle
824.2　协议分支 sandbox_interact
831.2　协议分支 center_run_verify
856.2　协议分支 wire_gateway_audit
863.2　协议分支 center_diff_evidence
880.2　协议分支 knowledge_propose
```

## edit.go

`核心/OS/Tool/base/official/fs/edit.go`

产品与共享层 · 符号清单

```text
25.1　实现 hasOmissionPlaceholder　(oldStr, newStr string) bool
48.1　实现 executeEdit　(ctx context.Context, root, rawArgs string, relocate func(string) string) EditResult
275.1　实现 applyProgressiveReplace　(content, oldStr, newStr string, replaceAll bool) (string, string, int, int, int, *ErrorDetail)
329.1　实现 flexibleLineReplace　(content, oldStr, newStr string, replaceAll bool) (string, int, int, int, bool)
377.1　实现 replacementLines　(source, old []string, replacement string) []string
395.1　实现 commonIndent　(lines []string) string
417.1　实现 regexTokenReplace　(content, oldStr, newStr string) (string, bool, int, int)
471.1　实现 fuzzyWindowReplace　(content, oldStr, newStr string) (string, bool, int, int)
514.1　实现 levenshteinBounded　(a, b string, limit int) int
547.1　实现 findNearestSnippet　(content, oldStr string) string
587.1　实现 matchLineNumbers　(content, needle string) string
602.1　实现 countLines　(s string) int
615.1　实现 commitEdit　(ctx context.Context, result EditResult, data []byte, mode os.FileMode, expectedSHA256 []byte) EditResult
636.1　实现 stageEdit　(ctx context.Context, path string, data []byte, mode os.FileMode, create bool, expectedSHA256 []byte) (*Syntax
694.1　实现 publishNewFile　(tmpName, path string, data []byte, mode os.FileMode, linkFn func(string, string) error) error
729.1　实现 rejectSymlinkAncestors　(abs string) error
745.1　实现 readBoundedRegularFile　(path string, maxBytes int64) ([]byte, error)
```

## fs.go

`核心/OS/Tool/base/official/fs/fs.go`

产品与共享层 · 符号清单

```text
45.1　实现 IsTool　(name string) bool
47.2　协议分支 read_file
53.1　实现 IsReadOnly　(name string) bool
55.2　协议分支 read_file
64.1　实现 Definitions　() []protocol.ToolDefinition
135.1　实现 ErrorDetail　struct
141.1　实现 ReadResult　struct
153.1　实现 GrepMatch　struct
160.1　实现 GrepResult　struct
170.1　实现 GlobResult　struct
180.1　实现 EditResult　struct
197.1　实现 lockPath　(abs string) func()
208.1　实现 hasControlRune　(s string) bool
217.1　实现 hasReservedDeviceSegment　(p string) bool
234.1　实现 isUNCPath　(p string) bool
243.1　实现 resolvePath　(root, raw string, relocate func(string) string) (string, error)
272.1　实现 fileDigestKey　struct
276.1　实现 WithFileDigest　(ctx context.Context, target *string) context.Context
280.1　实现 captureFileDigest　(ctx context.Context, data []byte)
286.1　实现 Execute　(ctx context.Context, root string, call protocol.ToolCall, relocate func(string) string) any
291.2　协议分支 read_file
293.2　协议分支 grep_search
295.2　协议分支 glob_files
297.2　协议分支 edit_file
304.1　实现 executeRead　(ctx context.Context, root, rawArgs string, relocate func(string) string) ReadResult
434.1　实现 shouldSkipDir　(name string) bool
436.2　协议分支 .git
442.1　实现 isLikelyBinary　(b []byte) bool
453.1　实现 nonPrintableRatio　(b []byte) float64
463.1　实现 executeGrep　(ctx context.Context, root, rawArgs string, relocate func(string) string) GrepResult
637.1　实现 executeGlob　(ctx context.Context, root, rawArgs string, relocate func(string) string) GlobResult
675.1　实现 item　struct
743.1　实现 compileGlobMatcher　(pattern string) func(string) bool
788.1　实现 matchGlob　(pattern, target string) bool
```

## syntax_check.go

`核心/OS/Tool/base/official/fs/syntax_check.go`

产品与共享层 · 符号清单

```text
20.1　实现 SyntaxCheckResult　struct
27.1　实现 runQuickSyntaxCheck　(ctx context.Context, absPath, candidate string, content []byte) *SyntaxCheckResult
30.2　协议分支 .go
37.2　协议分支 .json
49.2　协议分支 .js
52.2　协议分支 .py
70.1　实现 limitedBuffer　struct
75.1　实现 Write　(p []byte) (int, error)
86.1　实现 String　() string
88.1　实现 cleanSyntaxCheckEnv　(environ []string) []string
93.3　协议分支 NODE_OPTIONS
101.1　实现 runSubprocessCheck　(parent context.Context, bin string, args []string, label, candidate, target string, syntaxExitCode int) *Synt
141.1　实现 truncateDiag　(s string, maxChars int) string
157.1　实现 VerifyFileOnDisk　(ctx context.Context, absPath string) *SyntaxCheckResult
```

## syntax_check_other.go

`核心/OS/Tool/base/official/fs/syntax_check_other.go`

产品与共享层 · 符号清单

```text
7.1　实现 configureHiddenCmd　(cmd *exec.Cmd)
```

## syntax_check_windows.go

`核心/OS/Tool/base/official/fs/syntax_check_windows.go`

产品与共享层 · 符号清单

```text
10.1　实现 configureHiddenCmd　(cmd *exec.Cmd)
```

## call.go

`核心/OS/Tool/base/official/terminal/call.go`

产品与共享层 · 符号清单

```text
9.1　实现 CanonicalCall　(call protocol.ToolCall) (protocol.ToolCall, error)
26.2　协议分支 exec
28.2　协议分支 input
30.2　协议分支 read
32.2　协议分支 wait
```

## types.go

`核心/OS/Tool/base/official/terminal/contract/types.go`

产品与共享层 · 符号清单

```text
3.1　实现 Command　struct
18.1　实现 Input　struct
28.1　实现 Read　struct
35.1　实现 Error　struct
```

## decode.go

`核心/OS/Tool/base/official/terminal/decode.go`

产品与共享层 · 符号清单

```text
14.1　实现 decodeStrictObject　(data string) (map[string]json.RawMessage, error)
62.1　实现 DecodeArguments　(data string, out any) error
```

## definition.go

`核心/OS/Tool/base/official/terminal/definition.go`

产品与共享层 · 符号清单

```text
35.1　实现 Manual　(key string) string
58.1　实现 Definition　(resolve func(string) string) protocol.ToolDefinition
74.1　实现 LegacyDefinitions　(resolve func(string) string) []protocol.ToolDefinition
99.1　实现 IsTool　(name string) bool
```

## execute.go

`核心/OS/Tool/base/official/terminal/execute.go`

产品与共享层 · 符号清单

```text
13.1　实现 Service　[R any] struct
19.1　实现 Execute　[R any](ctx context.Context, call protocol.ToolCall, service Service[R]) (R, error)
26.2　协议分支 exec_command
34.2　协议分支 write_stdin
42.2　协议分支 read_shell_output
```

## manifest.json

`核心/OS/Tool/base/official/terminal/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## desktop.mjs

`核心/OS/Tool/base/official/terminal/presentation/desktop.mjs`

产品与共享层 · 符号清单 · 直接引用 terminal-view.mjs

```text
28.1　导出 checkTerminalPage　response, target
40.1　导出 TerminalTranscript
188.1　导出 createTerminalView　{api={},doc=document,getScope,scope,kind='terminal',sessionId=0,sessionGeneration=0,fontSize=13,who,transcript,emptyText,loadTe…
323.71　消息链路 element.dispatchEvent　new win.CustomEvent('terminal-sessions',{detail:{scope:{...target},sessions:persistent.map(r=>({...r}))}})
375.112　消息链路 element.dispatchEvent　new win.CustomEvent('terminal-sessions',{detail:{scope:model.scope,sessions:[]}})
```

## readonly.mjs

`核心/OS/Tool/base/official/terminal/presentation/readonly.mjs`

产品与共享层 · 符号清单 · 直接引用 desktop.mjs

```text
6.1　导出 createReadonlyTerminal　screen, {doc=screen.ownerDocument,following=()=>true,onSelect=()=>{}}={}
```

## view.go

`核心/OS/Tool/base/official/terminal/presentation/text/view.go`

产品与共享层 · 符号清单

```text
12.1　实现 Preview　(raw json.RawMessage) (string, bool)
```

## text.mjs

`核心/OS/Tool/base/official/terminal/presentation/text.mjs`

产品与共享层 · 符号清单 · 直接引用 model.mjs、operation-terminal.mjs、desktop.mjs

```text
1.1　导出 cleanTerminal　value
```

## adapter.go

`核心/OS/Tool/base/official/update_plan/adapter.go`

产品与共享层 · 符号清单

```text
9.1　实现 planStatusAlias　(status string) string
11.2　协议分支 todo
13.2　协议分支 running
15.2　协议分支 done
17.2　协议分支 canceled
23.1　实现 planActionAlias　(action string, u PlanUpdate) string
25.2　协议分支 create
27.2　协议分支 new
29.2　协议分支 edit
31.2　协议分支 finish
48.1　实现 adaptUpdate　(u PlanUpdate) (PlanUpdate, error)
50.2　协议分支 phase
205.1　实现 resolvePlanReference　(p *PlanState, ref string) (string, error)
230.1　实现 AdaptUpdate　(state, requestSnapshot *PlanState, snapshotBound bool, update PlanUpdate) (PlanUpdate, error)
234.1　实现 adapter　struct
```

## types.go

`核心/OS/Tool/base/official/update_plan/contract/types.go`

产品与共享层 · 符号清单

```text
17.1　实现 PlanRevision　struct
23.1　实现 ResumeCondition　struct
28.1　实现 PlanStep　struct
40.1　实现 PlanPhase　struct
46.1　实现 AcceptanceResult　struct
50.1　实现 PlanState　struct
62.1　实现 PlanOperation　struct
78.1　实现 PlanUpdate　struct
96.1　实现 PlanChange　struct
105.1　实现 PlanTransition　struct
112.1　实现 PlanError　struct
117.1　实现 SnapshotStep　struct
124.1　实现 Error　() string
125.1　实现 ClonePlan　(p *PlanState) *PlanState
135.1　实现 FindStep　(id string) (*PlanPhase, *PlanStep)
148.1　实现 Current　() (*PlanPhase, *PlanStep)
165.1　实现 Counts　(phaseID string) (done, total, deferred int)
188.1　实现 DependenciesComplete　(s *PlanStep) bool
202.1　实现 HasRunnableWork　() bool
```

## definition.go

`核心/OS/Tool/base/official/update_plan/definition.go`

产品与共享层 · 符号清单

```text
17.1　实现 PlanToolDefinition　() protocol.ToolDefinition
```

## dependencies.go

`核心/OS/Tool/base/official/update_plan/dependencies.go`

产品与共享层 · 符号清单

```text
3.1　实现 validateDependencies　(p *PlanState) error
```

## manifest.json

`核心/OS/Tool/base/official/update_plan/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## markdown.go

`核心/OS/Tool/base/official/update_plan/markdown.go`

产品与共享层 · 符号清单

```text
15.1　实现 RenderMarkdown　(p *PlanState) string
22.2　协议分支 goal
24.2　协议分支 todo
79.1　实现 isReservedPlanSegment　(seg string) bool
86.2　协议分支 CON
94.1　实现 validPlanDocPath　(raw string) bool
121.1　实现 verifyNoSymlinkSegments　(absBase, rel string) error
144.1　实现 SyncPlanDocument　(baseDir string, p *PlanState) error
```

## plan.go

`核心/OS/Tool/base/official/update_plan/plan.go`

产品与共享层 · 符号清单

```text
16.1　实现 planError　(code, format string, args ...any) error
22.1　实现 validEvidence　(items []string) bool
33.1　实现 decodeStrictPlanObjectKeys　(args string) (map[string]json.RawMessage, error)
80.1　实现 ParsePlanUpdate　(args string) (PlanUpdate, error)
100.1　实现 ValidatePlan　(p *PlanState) error
120.2　协议分支 active
218.1　实现 newPlanID　() (string, error)
225.1　实现 initialSteps　(steps []PlanStep) error
233.1　实现 ApplyPlanUpdate　(old *PlanState, u PlanUpdate) (*PlanTransition, error)
274.3　协议分支 update
285.3　协议分支 complete
324.1　实现 phase　(p *PlanState, id string) *PlanPhase
332.1　实现 insertPlanStep　(ph *PlanPhase, s PlanStep, before, after string) error
356.1　实现 applyOperation　(p *PlanState, o PlanOperation, revision int) ([]PlanChange, error)
363.2　协议分支 revise
374.2　协议分支 revise
384.2　协议分支 insert
397.2　协议分支 replace
432.2　协议分支 set_dependencies
439.2　协议分支 set_status
473.2　协议分支 move
493.2　协议分支 phase_add
502.2　协议分支 phase_revise
514.2　协议分支 set_lifecycle
516.3　协议分支 active
528.1　实现 resumeEligible　(p *PlanState, changes *[]PlanChange)
```

## desktop.mjs

`核心/OS/Tool/base/official/update_plan/presentation/desktop.mjs`

产品与共享层 · 符号清单 · 直接引用 plan-view.mjs、views.mjs

```text
12.1　导出 planModel　item
41.1　导出 renderPlanPeek　root, model, doc=root.ownerDocument
54.1　导出 renderPlanPage　root, model, doc=root.ownerDocument
93.1　导出 createPlanView　{el}
151.1　导出 createPlanSteps　steps, {el}
```

## model.mjs

`核心/OS/Tool/base/official/update_plan/presentation/model.mjs`

产品与共享层 · 符号清单 · 直接引用 activity.mjs、operation-terminal.mjs、program-agent-overlay.mjs、desktop.mjs、projection.mjs

```text
2.1　导出 planData　item
```

## view.go

`核心/OS/Tool/base/official/update_plan/presentation/text/view.go`

产品与共享层 · 符号清单

```text
10.1　实现 Summary　(p *contract.PlanState, oneLine func(string) string) string
27.1　实现 Detail　(p *contract.PlanState, oneLine, safeText func(string) string, state func(string) (string, string)) string
```

## snapshot.go

`核心/OS/Tool/base/official/update_plan/snapshot.go`

产品与共享层 · 符号清单

```text
4.1　实现 adaptSnapshot　(u PlanUpdate) (PlanUpdate, error)
```

## types.go

`核心/OS/Tool/base/official/update_plan/types.go`

产品与共享层 · 符号清单

```text
8.1　实现 PlanRevision　= contract.PlanRevision
9.1　实现 ResumeCondition　= contract.ResumeCondition
10.1　实现 PlanStep　= contract.PlanStep
11.1　实现 PlanPhase　= contract.PlanPhase
12.1　实现 AcceptanceResult　= contract.AcceptanceResult
13.1　实现 PlanState　= contract.PlanState
14.1　实现 PlanOperation　= contract.PlanOperation
15.1　实现 PlanUpdate　= contract.PlanUpdate
16.1　实现 PlanChange　= contract.PlanChange
17.1　实现 PlanTransition　= contract.PlanTransition
18.1　实现 PlanError　= contract.PlanError
19.1　实现 SnapshotStep　= contract.SnapshotStep
35.1　实现 ClonePlan　(p *PlanState) *PlanState
```

## compose.go

`核心/OS/Tool/base/official/view_image/compose.go`

产品与共享层 · 符号清单

```text
27.1　实现 composeSource　struct
33.1　实现 composeGrid　(kind string, n int) (int, int)
35.2　协议分支 row
37.2　协议分支 column
45.1　实现 composeImages　(kind string, sources []composeSource) ([]byte, contract.Layout, error)
96.1　实现 Downscale　(src image.Image, w, h int) *image.RGBA
142.1　实现 drawTileNumber　(canvas *image.RGBA, x, y, n, cell int)
```

## types.go

`核心/OS/Tool/base/official/view_image/contract/types.go`

产品与共享层 · 符号清单

```text
3.1　实现 Request　struct
11.1　实现 Result　struct
33.1　实现 Tile　struct
44.1　实现 Layout　struct
53.1　实现 Error　struct
```

## definition.go

`核心/OS/Tool/base/official/view_image/definition.go`

产品与共享层 · 符号清单

```text
12.1　实现 Definition　() protocol.ToolDefinition
```

## manifest.json

`核心/OS/Tool/base/official/view_image/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## ocr_other.go

`核心/OS/Tool/base/official/view_image/ocr_other.go`

产品与共享层 · 符号清单

```text
10.1　实现 OCRResult　struct
16.1　实现 OCRAvailable　() bool
18.1　实现 OCR　(context.Context, []byte) (OCRResult, error)
```

## ocr_windows.go

`核心/OS/Tool/base/official/view_image/ocr_windows.go`

产品与共享层 · 符号清单

```text
27.1　实现 ocrExecutable　() string
52.1　实现 OCRAvailable　() bool
56.1　实现 OCRResult　struct
62.1　实现 ocrOutput　struct
64.1　实现 Write　(p []byte) (int, error)
71.1　实现 ocrCommandEnv　(exe string) []string
95.1　实现 OCR　(ctx context.Context, data []byte) (OCRResult, error)
```

## prepare.go

`核心/OS/Tool/base/official/view_image/prepare.go`

产品与共享层 · 符号清单

```text
23.1　实现 PreparedImage　struct
30.1　实现 Prepare　(ctx context.Context, root string, req contract.Request) (contract.Result, PreparedImage)
43.2　协议分支 auto
113.1　实现 isUnsafeImagePath　(p string) bool
140.1　实现 readToolImage　(root, raw string, headerOnly ...bool) (path string, data []byte, cfg image.Config, format, code, message stri
```

## desktop.mjs

`核心/OS/Tool/base/official/view_image/presentation/desktop.mjs`

产品与共享层 · 符号清单 · 直接引用 stage-tools.mjs

```text
9.1　导出 setupImageView　{load,scopeOf,doc,make,activityOutcome}
```

## view.go

`核心/OS/Tool/base/official/view_image/presentation/text/view.go`

产品与共享层 · 符号清单

```text
11.1　实现 Summary　(r contract.Result) string
27.1　实现 Preview　(raw json.RawMessage) (string, bool)
```

## types.go

`核心/OS/Tool/base/official/web_search/contract/types.go`

产品与共享层 · 符号清单

```text
5.1　实现 Request　= shared.WebSearchRequest
6.1　实现 Result　= shared.WebSearchResult
7.1　实现 Hit　= shared.WebSearchHit
8.1　实现 Round　= shared.WebSearchRound
9.1　实现 Error　= shared.Error
```

## ddgs_bridge.py

`核心/OS/Tool/base/official/web_search/ddgs_bridge.py`

产品与共享层 · 符号清单

```text
1.1　模块 ddgs_bridge.py
```

## definition.go

`核心/OS/Tool/base/official/web_search/definition.go`

产品与共享层 · 符号清单

```text
17.1　实现 Definition　() protocol.ToolDefinition
```

## execute.go

`核心/OS/Tool/base/official/web_search/execute.go`

产品与共享层 · 符号清单

```text
14.1　实现 Search　func(context.Context, string) (contract.Result, error)
16.1　实现 hasUnsafeSearchControl　(s string, allowMultiline bool) bool
33.1　实现 Execute　(ctx context.Context, req contract.Request, search Search) (r contract.Result)
47.2　协议分支 search
49.2　协议分支 fetch
```

## local.go

`核心/OS/Tool/base/official/web_search/local.go`

产品与共享层 · 符号清单

```text
23.1　实现 LocalOptions　struct
30.1　实现 Local　(ctx context.Context, query string, options LocalOptions) (contract.Result, error)
101.1　实现 searchOutputBuffer　struct
108.1　实现 Write　(p []byte) (int, error)
```

## manifest.json

`核心/OS/Tool/base/official/web_search/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## desktop.mjs

`核心/OS/Tool/base/official/web_search/presentation/desktop.mjs`

产品与共享层 · 符号清单 · 直接引用 brief-projection.mjs、stage-tools.mjs、work-surface.mjs

```text
26.1　导出 setupSearchView　{doc,make,reduced,motionAllowed,activityOutcome}
```

## view.go

`核心/OS/Tool/base/official/web_search/presentation/text/view.go`

产品与共享层 · 符号清单

```text
11.1　实现 Preview　(raw json.RawMessage) (string, bool)
```

## catalog.json

`核心/OS/Tool/catalog.json`

产品与共享层 · 符号清单 · 直接引用 plugins.cjs

```text
1.1　内置工具 aieyra.tool.terminal　base/official/terminal · terminal · exec_command · write_stdin · read_shell_output
1.1　内置工具 aieyra.tool.apply_patch　base/official/apply_patch · apply_patch
1.1　内置工具 aieyra.tool.update_plan　base/official/update_plan · update_plan
1.1　内置工具 aieyra.tool.view_image　base/official/view_image · view_image
1.1　内置工具 aieyra.tool.web_search　base/official/web_search · web_search
1.1　内置工具 aieyra.tool.image_gen　toolbox/official/imagegen · image_gen
1.1　内置工具 aieyra.tool.video_gen　toolbox/official/videogen · video_gen
```

## custom.go

`核心/OS/Tool/contract/custom.go`

产品与共享层 · 符号清单

```text
24.1　实现 CustomTool　struct
37.1　实现 CustomDigest　(v CustomTool) (string, error)
47.1　实现 ValidCustomID　(id string) bool
48.1　实现 ValidateCustom　(v CustomTool, requirePresentation bool) error
```

## native.go

`核心/OS/Tool/contract/native.go`

产品与共享层 · 符号清单

```text
15.1　实现 NativeTool　struct
21.1　实现 DecodeNative　(raw []byte) (NativeTool, error)
```

## package.go

`核心/OS/Tool/contract/package.go`

产品与共享层 · 符号清单

```text
27.1　实现 PackageTool　struct
36.1　实现 ParsePackageID　(id string) (string, string, bool)
43.1　实现 ValidPackageID　(id string) bool
44.1　实现 VersionedID　(id string) bool
46.1　实现 BaseCapability　(name string) bool
48.2　协议分支 terminal
56.1　实现 structJSONFields　(t reflect.Type) map[string]reflect.Type
90.1　实现 validateStrictJSONObject　(raw []byte, out any) error
108.1　实现 validateStrictJSONObjectBody　(dec *json.Decoder, target reflect.Type, depth int) error
163.1　实现 validateStrictJSONValue　(dec *json.Decoder, target reflect.Type, depth int) error
204.1　实现 strictJSON　(raw []byte, value any) error
222.1　实现 validToolEntryPath　(entry string) bool
238.1　实现 DecodePackage　(files map[string][]byte, entry, manual, desktop, text string) (PackageTool, error)
```

## presentation.go

`核心/OS/Tool/contract/presentation.go`

产品与共享层 · 符号清单

```text
24.1　实现 ValidatePresentation　(p *protocol.ToolPresentation) error
29.2　协议分支 terminal
```

## schema.go

`核心/OS/Tool/contract/schema.go`

产品与共享层 · 符号清单

```text
19.1　实现 ValidateSchema　(schema map[string]any) error
23.1　实现 ValidateArguments　(schema map[string]any, value any) error
30.1　实现 validateSchema　(schema map[string]any, depth int) error
46.2　协议分支 object
83.2　协议分支 array
92.2　协议分支 string
110.1　实现 validateValue　(schema map[string]any, value any, depth int) error
140.2　协议分支 object
162.2　协议分支 array
172.2　协议分支 string
177.2　协议分支 boolean
181.2　协议分支 number
193.1　实现 hasControlChar　(s string) bool
```

## packages.go

`核心/OS/Tool/packages.go`

产品与共享层 · 符号清单

```text
23.1　实现 Official　struct
30.1　实现 Officials　() []Official
39.1　实现 Find　(name string) (Official, bool)
55.1　实现 PackageFiles　(id string) (map[string][]byte, error)
```

## desktop.mjs

`核心/OS/Tool/presentation/desktop.mjs`

产品与共享层 · 符号清单 · 直接引用 tool-digest.mjs

```text
21.1　导出 packageReceipt　item
27.1　导出 renderPackageDigest　doc, item, {present}={}
```

## frame.mjs

`核心/OS/Tool/presentation/frame.mjs`

产品与共享层 · 符号清单 · 直接引用 tool-digest.mjs、desktop.mjs、desktop.mjs

```text
12.1　导出 resultFrame　doc, root, present=()=>{}
```

## projection.mjs

`核心/OS/Tool/presentation/projection.mjs`

产品与共享层 · 符号清单 · 直接引用 brief-projection.mjs、work-surface.mjs

```text
18.1　导出 projectionTitles
20.1　导出 projectionKind　item
37.1　导出 projectionIdentity　scope, item
39.1　导出 projectionLabel　item
41.1　导出 projectionState
43.1　导出 createToolProjection　doc, {kind,loadImage,loadArtifact,loadProgram,nativeProgram,onDecision=()=>{},facts=()=>[]}={}
```

## receipt-reader.mjs

`核心/OS/Tool/presentation/receipt-reader.mjs`

产品与共享层 · 符号清单 · 直接引用 agent-dock.mjs、brief-projection.mjs、history.mjs、operation-terminal.mjs、tool-digest.mjs

```text
14.1　导出 validateReceiptPage　result, inputOffset=0, outputOffset=0
27.1　导出 ReceiptPages
63.1　导出 createReceiptReader　doc, {readPage,isCurrent=()=>true,summary:heading,mode='tool',renderText}={}
```

## receipt.mjs

`核心/OS/Tool/presentation/receipt.mjs`

产品与共享层 · 符号清单 · 直接引用 replays.cjs、chat-tool-stream.mjs、activity.mjs、receipt-preview.mjs、desktop.mjs 等 10 处

```text
11.1　导出 activityData　item
```

## retained-dom.mjs

`核心/OS/Tool/presentation/retained-dom.mjs`

产品与共享层 · 符号清单 · 直接引用 chat-tool-stream.mjs、tool-digest.mjs、projection.mjs

```text
14.1　导出 readingNode　doc, node
21.1　导出 reconcilePresentation　target, source, {doc=target.ownerDocument,force=false,onDeferred=()=>{},dispose=()=>{}}={}
```

## state.mjs

`核心/OS/Tool/presentation/state.mjs`

产品与共享层 · 符号清单 · 直接引用 brief-projection.mjs、chat-status.mjs、current-work.mjs、receipt-preview.mjs、stage.mjs 等 8 处

```text
12.1　导出 operationPriority
13.1　导出 activeOperation
14.1　导出 activityStates
17.1　导出 groupActivityState　items
```

## preview.go

`核心/OS/Tool/presentation/text/preview.go`

产品与共享层 · 符号清单

```text
26.1　实现 Preview　(raw json.RawMessage) (string, bool)
```

## value.mjs

`核心/OS/Tool/presentation/value.mjs`

产品与共享层 · 符号清单 · 直接引用 desktop.mjs、desktop.mjs

```text
15.1　导出 renderToolValue　doc, value, {columns,labels={},depth=0}={}
```

## javascript.go

`核心/OS/Tool/runtime/javascript.go`

产品与共享层 · 符号清单

```text
26.1　实现 validateUniqueJSONInput　(raw []byte) error
40.1　实现 walkUniqueJSONValue　(dec *json.Decoder, depth int) error
93.1　实现 JavaScript　(tool contract.CustomTool, input json.RawMessage) (string, error)
```

## catalog.go

`核心/OS/Tool/toolbox/catalog.go`

产品与共享层 · 符号清单

```text
25.1　实现 Capability　struct
36.1　实现 Catalog　() []Capability
56.1　实现 Names　() []string
64.1　实现 Find　(name string) (Capability, bool)
75.1　实现 Describe　(entry Capability, queries []Query, recoveryOnly bool) string
87.1　实现 DescribeIndex　(entry Capability, queries []Query, recoveryOnly bool) string
99.1　实现 describeSummary　(entry Capability, queries []Query, recoveryOnly bool) string
113.1　实现 SystemSection　(name string) string
115.2　协议分支 settings
117.2　协议分支 software_api
119.2　协议分支 tool_factory
124.1　实现 SystemTarget　(section string) string
126.2　协议分支 settings
128.2　协议分支 software
130.2　协议分支 tools
138.1　实现 SectionTarget　(name, section string) (string, bool)
140.2　协议分支 system
143.2　协议分支 browser
147.3　协议分支 servers
150.2　协议分支 center
152.3　协议分支 contacts
154.3　协议分支 office
157.2　协议分支 link
161.3　协议分支 servers
170.1　实现 PublicSection　(target string) (string, string)
172.2　协议分支 agents
174.2　协议分支 link
176.2　协议分支 browser
178.2　协议分支 server
```

## result.go

`核心/OS/Tool/toolbox/official/imagegen/contract/result.go`

产品与共享层 · 符号清单

```text
5.1　实现 Image　struct
23.1　实现 Failure　struct
28.1　实现 Result　struct
50.1　实现 BatchInput　struct
67.1　实现 BatchItem　struct
77.1　实现 BatchSummary　struct
```

## definition.go

`核心/OS/Tool/toolbox/official/imagegen/definition.go`

产品与共享层 · 符号清单

```text
11.1　实现 Definition　(manual string) protocol.ToolDefinition
```

## execute.go

`核心/OS/Tool/toolbox/official/imagegen/execute.go`

产品与共享层 · 符号清单

```text
21.1　实现 decodeStrictImageArgs　(raw []byte, out any) error
78.1　实现 readVerifiedSavedImage　(path string, expected []byte) bool
99.1　实现 Choice　struct
100.1　实现 Host　struct
113.1　实现 recovery　(state string) string
120.1　实现 Execute　(ctx context.Context, raw json.RawMessage, host Host) (result contract.Result, resultErr error)
```

## image.go

`核心/OS/Tool/toolbox/official/imagegen/image.go`

产品与共享层 · 符号清单

```text
22.1　实现 isUNCImagePath　(p string) bool
49.1　实现 Inspect　(data []byte) (string, error)
66.1　实现 ReadEditInput　(path string) (protocol.ImageEditInput, error)
```

## manifest.json

`核心/OS/Tool/toolbox/official/imagegen/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## desktop.mjs

`核心/OS/Tool/toolbox/official/imagegen/presentation/desktop.mjs`

产品与共享层 · 符号清单 · 直接引用 activity.mjs

```text
2.1　导出 imageFacts　data, push
9.1　导出 imageSections　data, add
```

## preview.go

`核心/OS/Tool/toolbox/official/imagegen/presentation/text/preview.go`

产品与共享层 · 符号清单

```text
12.1　实现 Preview　(raw json.RawMessage) (string, bool)
```

## definition.go

`核心/OS/Tool/toolbox/official/videogen/definition.go`

产品与共享层 · 符号清单

```text
11.1　实现 Definition　(manual string) protocol.ToolDefinition
```

## manifest.json

`核心/OS/Tool/toolbox/official/videogen/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## desktop.mjs

`核心/OS/Tool/toolbox/official/videogen/presentation/desktop.mjs`

产品与共享层 · 符号清单 · 直接引用 activity.mjs

```text
2.1　导出 videoFacts　data, push
```

## preview.go

`核心/OS/Tool/toolbox/official/videogen/presentation/text/preview.go`

产品与共享层 · 符号清单

```text
9.1　实现 Preview　(raw json.RawMessage) (string, bool)
```

## schema.go

`核心/OS/Tool/toolbox/schema.go`

产品与共享层 · 符号清单

```text
15.1　实现 Query　struct
22.1　实现 textInput　() map[string]any
23.1　实现 enumInput　(values ...string) map[string]any
26.1　实现 integerInput　(minimum int) map[string]any
29.1　实现 pageInput　() map[string]any
32.1　实现 query　(action, effect string, properties map[string]any, required ...string) Query
46.1　实现 Queries　(name string) []Query
48.2　协议分支 settings
56.2　协议分支 software_api
65.2　协议分支 server
67.2　协议分支 video_gen
69.2　协议分支 image_gen
73.2　协议分支 browser
75.2　协议分支 computer
```

## bindings.go

`核心/OS/Tool/workbox/bindings.go`

产品与共享层 · 符号清单

```text
19.1　实现 pointerParts　(pointer string) ([]string, error)
46.1　实现 Select　(value any, pointer string) (any, error)
72.1　实现 reference　(v map[string]any) (kind, source, pointer string, err error)
96.1　实现 validateBindings　(value any, input map[string]any, steps map[string]bool, depth int) error
139.1　实现 Bind　(value any, input map[string]any, completed map[string]json.RawMessage) (any, error)
143.1　实现 bind　(value any, input map[string]any, completed map[string]json.RawMessage, depth int) (any, error)
```

## definition.go

`核心/OS/Tool/workbox/definition.go`

产品与共享层 · 符号清单

```text
33.1　实现 Tool　struct
38.1　实现 Condition　struct
44.1　实现 Step　struct
57.1　实现 MarshalJSON　() ([]byte, error)
58.1　实现 wireStep　Step
60.1　实现 wireCallStep　struct
75.1　实现 AgentTemplate　struct
84.1　实现 Definition　struct
95.1　实现 Package　struct
103.1　实现 structJSONFields　(t reflect.Type) map[string]reflect.Type
137.1　实现 validateStrictJSONObject　(raw []byte, out any) error
155.1　实现 validateStrictJSONObjectBody　(dec *json.Decoder, target reflect.Type, depth int) error
210.1　实现 validateStrictJSONValue　(dec *json.Decoder, target reflect.Type, depth int) error
251.1　实现 strict　(raw []byte, out any) error
269.1　实现 hasControlChar　(s string) bool
278.1　实现 hasMultilineControlChar　(s string) bool
287.1　实现 Decode　(files map[string][]byte, entry, manual, desktop, cli string) (Package, error)
326.1　实现 Validate　() error
368.3　协议分支 call
380.3　协议分支 checkpoint
```

## desktop.mjs

`核心/OS/Tool/workbox/presentation/desktop.mjs`

产品与共享层 · 符号清单 · 直接引用 desktop.mjs

```text
17.1　导出 renderWorkflowDigest　doc, receipt, {present}={}
```

## request.go

`核心/OS/Tool/workbox/request.go`

产品与共享层 · 符号清单

```text
16.1　实现 Request　struct
27.1　实现 DecodeRequest　(raw []byte) (Request, error)
28.1　实现 RequestSchema　() map[string]any
```

## state.go

`核心/OS/Tool/workbox/state.go`

产品与共享层 · 符号清单

```text
23.1　实现 StepState　struct
36.1　实现 LockedTool　struct
41.1　实现 Instance　struct
64.1　实现 New　(id, owner, identity string, p Package, input map[string]any, now string) (Instance, error)
91.1　实现 CompletedResults　() map[string]json.RawMessage
104.1　实现 Next　() (int, error)
144.1　实现 skippedSteps　() map[string]bool
154.1　实现 referencesSkippedStep　(value any, skipped map[string]bool, depth int) bool
179.1　实现 bindOutputsWithSkipped　(value any, input map[string]any, completed map[string]json.RawMessage, skipped map[string]bool, depth int) (a
228.1　实现 Prepare　(index int) (arguments json.RawMessage, skipped bool, err error)
269.1　实现 Interrupted　(now string) bool
294.1　实现 Finish　(now string) error
```
