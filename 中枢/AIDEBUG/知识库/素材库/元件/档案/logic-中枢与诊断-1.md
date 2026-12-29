# 功能 · 中枢与诊断

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## agent-canvas-fixture.mjs

`中枢/AIDEBUG/agent-canvas-fixture.mjs`

工程工具 · 符号清单

```text
16.1　导出 seedAgentCanvas　{scratch,profileDir}
```

## agent-evidence.mjs

`中枢/AIDEBUG/agent-evidence.mjs`

工程工具 · 符号清单 · 直接引用 agent-handoff.mjs、desktop-status.mjs、hub.mjs、ecosystem.mjs

```text
45.1　导出 agentGrowth　summary, buildId, now=Date.now()
71.1　导出 readAgentGrowth　root, buildId
100.1　导出 agentSummary　report
112.1　导出 publishAgentSummary　root, report
132.1　导出 agentFacts　summary, buildId, now=Date.now()
148.1　导出 readAgentFacts　root, buildId
```

## agent-handoff.mjs

`中枢/AIDEBUG/agent-handoff.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、hub.mjs、observation-audit.mjs、self-heal.mjs、ecosystem.mjs

```text
21.1　导出 prepareSense　sense, {now,buildId,gaps,onNotice}
80.1　导出 describeSwitch　timing, overlap, phases
99.1　导出 describeBusyWindow　window, nodeId
115.1　导出 leaderRequired　agenda, link, now
251.1　导出 beforeHostNote
308.1　导出 buildHandoff　{items,graph,doctor,sense,workspace,evidencePlan,signalGaps,limit,buildId,now,describeRoom}
351.1　导出 readHandoffSignals　{profile,exe,build,isLive,brief=false}
```

## agent-observation.mjs

`中枢/AIDEBUG/agent-observation.mjs`

工程工具 · 符号清单 · 直接引用 agent-evidence.mjs

```text
19.1　导出 publicAgentRole　id
24.1　导出 observationTask
30.1　导出 resultCount　id, d
40.1　导出 observedResult　r
59.1　导出 proofFailure　report, id
72.1　导出 observationData　report, observations
111.1　导出 writeObservation　dir, report, items
```

## agent-office.mjs

`中枢/AIDEBUG/agent-office.mjs`

工程工具 · 符号清单

```text
11.1　导出 prepareOffice　driver, timing={}
```

## agent-proof.mjs

`中枢/AIDEBUG/agent-proof.mjs`

工程工具 · 符号清单

```text
4.1　导出 reference
18.1　导出 authorized　id, offered
24.1　导出 boardVisible　view, target, build
30.1　导出 linkSeatVisible　view, step, build, owner
38.1　导出 reviewProgramProof　{build,run,expected,rows}
```

## assurance.mjs

`中枢/AIDEBUG/assurance.mjs`

工程工具 · 符号清单 · 直接引用 self-heal.mjs

```text
8.1　导出 readAssurance　{evidence,graph,buildId,now,sense,programs}
23.1　导出 assuranceSignals　assurance
36.1　导出 describeAssurance　{coverage,trace,history,trends,repair}
```

## board-observer.mjs

`中枢/AIDEBUG/board-observer.mjs`

工程工具 · 原登记消费 box.os-window · 直接引用 map.mjs

```text
9.1　导出 bindInspectionDrag　card, area, paint, settled
79.1　导出 dwellGate　clock, show, hide
98.1　导出 bindBoardHover　stage, {locate,show,hide}
152.1　导出 checkSources　item
162.1　导出 verificationDisplay　item={}
238.1　导出 examineBoard　target, {regions,points,city,nodes,edges,meta}
338.1　导出 flowSummary　incoming, outgoing
375.1　导出 createBoardReadout　stage
499.1　导出 visibleCircuit　path
524.1　导出 createCircuitLayer　svg, reduced
```

## branch-symbols.mjs

`中枢/AIDEBUG/branch-symbols.mjs`

工程工具 · 符号清单 · 直接引用 city-architecture.mjs、map.mjs

```text
90.1　导出 branchSymbol　node
```

## browser-hints.cjs

`中枢/AIDEBUG/browser-hints.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
6.1　公共接口 module.exports
```

## browser-portrait.cjs

`中枢/AIDEBUG/browser-portrait.cjs`

工程工具 · 符号清单 · 直接引用 program-bars.cjs

```text
21.1　公共接口 module.exports
```

## capacity.cjs

`中枢/AIDEBUG/capacity.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
22.1　公共接口 module.exports
99.8　消息链路 viewport.dispatchEvent　new WheelEvent('wheel',{deltaY:i<18?24:-24,clientX:r.x+r.width*.65,clientY:r.y+r.height*.5,cancelable:true,bubbles:true})
```

## choose-session-model.cjs

`中枢/AIDEBUG/choose-session-model.cjs`

工程工具 · 符号清单 · 直接引用 handover.cjs、partners-members.cjs

```text
7.1　公共接口 module.exports
```

## city-architecture.mjs

`中枢/AIDEBUG/city-architecture.mjs`

工程工具 · 符号清单 · 直接引用 map.mjs、neural-renderer.mjs、neural-space.mjs

```text
18.1　导出 packageForm　c
23.1　导出 componentSymbol　p
26.1　导出 componentForm　item, index
```

## city-guide.mjs

`中枢/AIDEBUG/city-guide.mjs`

工程工具 · 符号清单 · 直接引用 map.mjs

```text
8.1　导出 shelfScope　row
20.1　导出 createCityGuide　{stage,select,prepare,back,onClose,liveStatus=null}
241.1　导出 shortPaths　values
261.1　导出 cityRelations　{doc,index,id,line}
311.22　消息链路 [...facts.rpc].sort　(a,b)=>Number(relevant(b))-Number(relevant(a))
```

## city-index.mjs

`中枢/AIDEBUG/city-index.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、hub.mjs、map.mjs

```text
29.1　导出 cityIndex　city, nodes=[]
```

## cockpit-board.mjs

`中枢/AIDEBUG/cockpit-board.mjs`

工程工具 · 符号清单 · 直接引用 map.mjs

```text
2.1　导出 diagnoseBoard　{action,id,query,includeText}, board
```

## cockpit-query.mjs

`中枢/AIDEBUG/cockpit-query.mjs`

工程工具 · 符号清单 · 直接引用 mcp-server.mjs、main.cjs

```text
10.1　导出 queryArguments　{action,query,nodeId,targets=[],view,recentDays,windowHours,maxRows,limit,path:filePath,line}
86.1　导出 createQuery　{exe,build,profile,isolated,getDesktopHub}
```

## cockpit-worker.mjs

`中枢/AIDEBUG/cockpit-worker.mjs`

工程工具 · 符号清单

```text
98.1　导出 queryGraph　{action,query,nodeId,targets,view,recentDays,windowHours,maxRows,limit,path:filePath,line}, options
```

## code-city.mjs

`中枢/AIDEBUG/code-city.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、hub.mjs、live-workspace.mjs

```text
293.1　导出 buildCodeCity　{graph,go}
```

## code-map-driver.mjs

`中枢/AIDEBUG/code-map-driver.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
1.1　模块 code-map-driver.mjs
```

## code-proposal-driver.mjs

`中枢/AIDEBUG/code-proposal-driver.mjs`

工程工具 · 符号清单

```text
1.1　模块 code-proposal-driver.mjs
```

## code-split.cjs

`中枢/AIDEBUG/code-split.cjs`

工程工具 · 符号清单 · 直接引用 studio.cjs

```text
4.1　公共接口 module.exports
```

## coding-observation.mjs

`中枢/AIDEBUG/coding-observation.mjs`

工程工具 · 符号清单 · 直接引用 coding-session.mjs

```text
7.1　导出 describeTurn　t, seat
97.1　导出 metrics　event, frames=[]
123.1　导出 atom　file, body
140.1　导出 writeReview　out, run, event, frames
```

## coding-session.mjs

`中枢/AIDEBUG/coding-session.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
27.1　导出 seatFor　t
33.1　导出 seatTurn　turns, seat, seq
50.1　导出 projectPath　root, file
106.1　导出 summarizeBoard　b, view
122.1　导出 pairReceipts　turns
205.1　导出 createFrameProbe　desktop, now=()=>performance.now()
255.1　导出 codingSession　{exe,output:out,isolated,watch=false,background=false,html=false,seed,monitor=false}
430.1　导出 checkSession　{turns,event,frames,board,session,id,firstId,project,unchanged,before,after,target='check.md'}
```

## coding-viewer.py

`中枢/AIDEBUG/coding-viewer.py`

工程工具 · 符号清单

```text
61.1　实现 paint　(*_):
69.1　实现 button　(name,command):
74.1　实现 setmode　(which,step=None):
81.1　实现 toggle　():
83.1　实现 expand　(_=None):root.state('normal' if root.state()=='zoomed' else 'zoomed')
91.1　实现 pin　():
103.1　实现 load　(file):return json.loads(file.read_text(encoding='utf-8-sig'))
106.1　实现 follow_poll　(auto,following,done,hidden,now,ended):
115.1　实现 tick　():
```

## coding-window.py

`中枢/AIDEBUG/coding-window.py`

工程工具 · 符号清单

```text
11.1　实现 capture　(pid, output, desktop=None, stream=False):
14.1　实现 valid　(w):
70.1　实现 frame　(w, valid, user, win32ui, Image):
```

## contact-lab.cjs

`中枢/AIDEBUG/contact-lab.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs、main.cjs

```text
39.22　消息链路 n.dispatchEvent　new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:24,clientY:95})
45.24　消息链路 n.dispatchEvent　new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer})
76.25　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
81.25　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
132.166　消息链路 field().dispatchEvent　new Event('change')
137.67　消息链路 canvas.dispatchEvent　new KeyboardEvent('keydown',{key:'+',bubbles:true})
176.1　公共接口 exports.contactLab
```

## contract-audit.mjs

`中枢/AIDEBUG/contract-audit.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
6.1　导出 auditContracts
```

## coverage.mjs

`中枢/AIDEBUG/coverage.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
8.1　导出 discover　graph, root
69.1　导出 coverageStatus　catalog, run, prior
```

## cultivation-bench.mjs

`中枢/AIDEBUG/cultivation-bench.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
16.1　导出 normalizeBoard　raw
31.1　导出 compareBoard　rows, identity, at, now=Date.now()
42.1　导出 lookupVerified　profile, identity, {fetcher=fetch,now=Date.now()}={}
```

## cultivation-policy.mjs

`中枢/AIDEBUG/cultivation-policy.mjs`

工程工具 · 符号清单 · 直接引用 cultivation-review.mjs、cultivation-store.mjs、cultivation-worker.mjs、hub.mjs、insights.mjs 等 6 处

```text
3.1　导出 domains
4.1　导出 levels
5.1　导出 kinds
6.1　导出 catalog
13.1　导出 roleHints
18.1　导出 rank　samples, cap=0, active=false, now=Date.now()
37.1　导出 route　tier, kind
43.1　导出 reference　item, identity, now=Date.now()
58.1　导出 publicHandoffFields
120.1　导出 workPaths　list
215.1　导出 recommend　identity, quality, context={}
218.1　导出 compactRecommendations　plan
228.1　导出 reviewGap　node
284.1　导出 planNextWork　identity, quality, context={}
736.1　导出 assignDistinct　entries, options
762.1　导出 planParallelWork　seats=[], quality={}, context={}
```

## cultivation-review.mjs

`中枢/AIDEBUG/cultivation-review.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、evidence-plan.mjs、hub.mjs、ecosystem.mjs

```text
18.1　导出 reviewEvidence　snapshot, disk, sources, now=Date.now()
30.1　导出 mergedEvidence　verified, status
61.1　导出 currentSnapshot　file, readWorkspace, exe=project('Aieyra OS.exe')
103.1　导出 allocateChecks　items, choices
124.1　导出 reviewDemand　report, buildId
144.1　导出 reviewList　profile, network, evidence, now=Date.now()
238.1　导出 reviewDecision　report, args
265.1　导出 confirmedDecision　decision, proof
283.1　导出 reviewDigest　report
375.1　导出 reviewDigestText　digest
416.1　导出 reviewText　report
452.1　导出 runReview　args, profile, snapshotPath, readWorkspace
```

## cultivation-store.mjs

`中枢/AIDEBUG/cultivation-store.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、cultivation-bench.mjs、cultivation-review.mjs、cultivation-worker.mjs、hub.mjs 等 6 处

```text
43.1　导出 cultivationFile　profile
86.1　导出 openCultivation　profile, {now=Date.now,network,readOnly=false,ledger=()=>{bindStorageProfile(profile);return require('../../核心/OS/Client/Desktop/host/re…
```

## cultivation-worker.mjs

`中枢/AIDEBUG/cultivation-worker.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs、replays.cjs

```text
23.1　导出 inbox　profile, params, extra={}
37.1　导出 cultivationRequest　profile, params, readQuality
```

## daily-evidence.mjs

`中枢/AIDEBUG/daily-evidence.mjs`

工程工具 · 符号清单 · 直接引用 daily-probe.mjs、desktop-status.mjs、hub.mjs、map.mjs、observation-audit.mjs

```text
11.1　导出 noDaily
15.1　导出 safeDaily　daily, {now=Date.now(),buildId,runtime}={}
30.1　导出 dailyFromSense　{report,hostStartedAt,observedAt,build}, now=Date.now()
49.1　导出 dailyTarget
50.1　导出 dailyApplies
52.1　导出 dailyNodeLabel　daily, nodeId, now=Date.now()
60.1　导出 dailySummary　daily
```

## daily-probe.mjs

`中枢/AIDEBUG/daily-probe.mjs`

工程工具 · 符号清单 · 直接引用 code-map-driver.mjs、hub.mjs、observation-audit.mjs、suite.mjs、eyra-observer.mjs 等 6 处

```text
7.1　导出 hostProblem　live, {strict=false}={}
18.1　导出 collectDaily　{live,disk,runtime,sense}
33.1　导出 dailyReference　{buildId,runtime,nodes,scene,stable=true}={}, read=readSnapshot, now=Date.now()
```

## desktop-probe.cjs

`中枢/AIDEBUG/desktop-probe.cjs`

工程工具 · 符号清单 · 直接引用 coverage.mjs、cockpit-actions.cjs、main.cjs

```text
63.73　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
329.17　公共接口 inspect
329.25　公共接口 walk
329.30　公共接口 controls
329.39　公共接口 frameSample
```

## desktop-status.mjs

`中枢/AIDEBUG/desktop-status.mjs`

工程工具 · 符号清单 · 直接引用 agent-handoff.mjs、cockpit-query.mjs、cockpit-worker.mjs、daily-probe.mjs、hub.mjs 等 9 处

```text
29.1　导出 profileDir
30.1　导出 dataDir
31.1　导出 snapshotFile
381.1　导出 refreshLocalMeter　profile
388.1　导出 projectLinkView　summary
419.1　导出 createDailyProjection　build, isolated
442.1　导出 captureDispatch　handlers, ipcMain, initial=handlers
468.1　导出 mountedPreload　wc
474.1　导出 registerDesktopChain　{home,handlers,originals,ipcMain,cache,build,isolated,programView,active}
531.1　导出 isolatedChain　home
537.1　导出 createDesktopHub　build, {exe=project('Aieyra OS.exe'),profile=profileDir(),observer=false}={}
```

## diagnostic-history.mjs

`中枢/AIDEBUG/diagnostic-history.mjs`

工程工具 · 符号清单 · 直接引用 assurance.mjs、hub.mjs

```text
47.1　导出 recordHistory　{profileDir,graph,buildId,rows=[],verified=[],now=Date.now()}
83.1　导出 diagnosticHistory　{profileDir,graph,buildId,rows=[],now=Date.now(),limit=8}={}
```

## environment.cjs

`中枢/AIDEBUG/environment.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
194.17　公共接口 facts
194.23　公共接口 direct
194.30　公共接口 debian
```

## evidence-plan.mjs

`中枢/AIDEBUG/evidence-plan.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、hub.mjs、self-heal.mjs、ecosystem.mjs

```text
20.1　导出 replayPreflight　scene, checks, state
38.1　导出 readLocalRiskRanking　{cwd=root,spawn=spawnSync,timeoutMs=4000}={}
72.1　导出 planEvidenceRefresh　network, rows=[], quality=null, {buildId=null,limit=12,now=Date.now(),riskRanking=null,reviewReport=null}={}
304.1　导出 formatEvidencePlan　plan
351.1　导出 runGoWithToolchainFallback　goArgs, {cwd,env=process.env,spawn,platform=process.platform,arch=process.arch,findHealthy,readMinVersion,stdio='inherit'}={}
```

## evidence.mjs

`中枢/AIDEBUG/evidence.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
6.1　导出 observationVersion
72.1　导出 verifyEvidence　file, current, disk, resources
80.1　导出 snapshotEvidence　paths, current, disk, resources
```

## foundation.cjs

`中枢/AIDEBUG/foundation.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
11.1　公共接口 module.exports
231.22　消息链路 number.dispatchEvent　new Event('input')
234.25　消息链路 number.dispatchEvent　new Event('input')
237.22　消息链路 number.dispatchEvent　new Event('input')
251.24　消息链路 hex.dispatchEvent　new Event('input')
253.45　消息链路 hex.dispatchEvent　new Event('input')
256.5　消息链路 hex.dispatchEvent　new Event('input')
307.4　消息链路 cells[0].dispatchEvent　new PointerEvent('pointerover',{bubbles:true})
309.4　消息链路 cells[1].dispatchEvent　new PointerEvent('pointerover',{bubbles:true})
```

## frame-content.mjs

`中枢/AIDEBUG/frame-content.mjs`

工程工具 · 符号清单 · 直接引用 coding-session.mjs

```text
7.1　导出 frameHasContent　png
```

## function-cards.mjs

`中枢/AIDEBUG/function-cards.mjs`

工程工具 · 符号清单 · 直接引用 desktop-status.mjs、map.mjs

```text
42.1　导出 functionCards　catalog
100.1　导出 renderFunctionCard　doc, parent, node
```

## growth-layout.mjs

`中枢/AIDEBUG/growth-layout.mjs`

工程工具 · 符号清单 · 直接引用 growth.mjs

```text
4.1　导出 growthFamilies　rows, viewer, center, layout
```

## growth-motion.mjs

`中枢/AIDEBUG/growth-motion.mjs`

工程工具 · 符号清单 · 直接引用 growth.mjs

```text
3.1　导出 reportingSeats　tracks, directory, online, selected, now=Date.now(), limit=4
17.1　导出 activeTask　issue, task, person, online, now=Date.now()
22.1　导出 taskFile　issue, row, person, online, now=Date.now()
```

## growth-report.mjs

`中枢/AIDEBUG/growth-report.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、hub.mjs、ecosystem.mjs

```text
5.1　导出 growthStatusSchema
7.1　导出 readLocalGrowthPulse　{cwd=root,spawn=spawnSync,timeoutMs=4000}={}
37.1　导出 buildGrowthStatus　{ buildId=null, growthFlow=null, reviewDigest=null, localPulse=null, evidencePlan=null, programs=null, now=Date.now(), }={}
237.1　导出 formatGrowthStatus　report
```

## growth-review.mjs

`中枢/AIDEBUG/growth-review.mjs`

工程工具 · 符号清单 · 直接引用 growth.mjs

```text
4.1　导出 activityRows　tracks=[], local=[], now=Date.now(), viewer
35.1　导出 fileLabels　paths
43.1　导出 linkIdentity
44.1　导出 tracksForMember　rows, id
47.1　导出 developmentMembers　directory, tracks, now=Date.now()
```

## growth.mjs

`中枢/AIDEBUG/growth.mjs`

工程工具 · 符号清单 · 直接引用 map.mjs

```text
49.1　导出 fileTargets　issue, index
64.1　导出 memberAgenda　item, id
75.1　导出 roster　rows, viewer
87.1　导出 memberLayout　count, center=growthLayout, pinned=0
111.1　导出 memberBranch　anchor, point, rows, spacing=0
130.1　导出 mountGrowth　{api,page,stage,openGrowth,expandGroup,repaint,onRoster}
```

## handover.cjs

`中枢/AIDEBUG/handover.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
8.1　公共接口 module.exports
```

## health-replay.mjs

`中枢/AIDEBUG/health-replay.mjs`

工程工具 · 符号清单

```text
81.1　导出 replayHealth　seed, step=observe
```

## health-trends.mjs

`中枢/AIDEBUG/health-trends.mjs`

工程工具 · 符号清单 · 直接引用 assurance.mjs

```text
186.1　导出 readHealthTrends　{profileDir,now=Date.now()}={}
```

## hub.mjs

`中枢/AIDEBUG/hub.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、ecosystem.mjs、mcp-server.mjs

```text
52.1　导出 homeResetEnvironment　source=process.env
61.1　导出 assertOrdinaryOutputPath　target, label='输出路径'
82.1　导出 writeAtomicOrdinaryFile　target, content
105.1　导出 isSafeKbSpecDoc　kbRoot, resolvedDoc
118.1　导出 findNodes　graph, value
172.1　导出 buildGraph
290.1　导出 traverse　graph, start, reverse=false
301.1　导出 staticImpact　graph, file
327.1　导出 goBuildTags　edition='research', dir=editionsDir()
335.1　导出 sanitizeGoError　raw
343.1　导出 findHealthyGoToolchain　{modCache,platform=process.platform,arch=process.arch,minVersion=null}={}
366.1　导出 goMap　options={}
423.1　导出 readCityGraph　graph=buildGraph()
569.1　导出 workingView　options
857.1　导出 evaluateWorkspaceEvidence　{exe=project(exeName),graph=buildGraph(),profile,snapshotPath,includeGo=false,includeEditionIntegrity=false}={}
884.1　导出 networkOf　data
1076.1　导出 qualityObservation　data, live, now=Date.now()
1130.1　导出 parseHubOptions　command, args
1348.1　导出 workspaceVerification　targets=[], options={}
1614.21　消息链路 data.rpc.filter　item=>item.name===keyword
```

## insights.mjs

`中枢/AIDEBUG/insights.mjs`

工程工具 · 符号清单 · 直接引用 board-observer.mjs、map.mjs、visualizers.mjs

```text
41.1　导出 formatFreshness　observedAt, now=Date.now(), {stale=false,paused=false,loading=false,invalid=false,basis='none'}={}
283.1　导出 buildCoreStatusModel　{quality,senseState,activity=null,telemetry=null,requestTelemetry=null,hostTelemetry=null,checkedAt=null,now=Date.now()}={}
1008.1　导出 buildNodeDirectReadout　options={}
1016.1　导出 buildCenterDirectReadout　{center,members=[],quality=null,checkRows=null,buildId=null,senseState=null,activity=null,telemetry=null,requestTelemetry=null,…
1139.1　导出 recentActivity　{liveSummary,events}
1188.1　导出 readLocalSenseSnapshot　win
1200.1　导出 programMoments　id, activity
1214.1　导出 hubMoments　activity, sense, now=Date.now()
1302.1　导出 hubGlyphs
1309.1　导出 attachInsights　{root,api,data,node}
```

## joint-candidate.mjs

`中枢/AIDEBUG/joint-candidate.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
19.1　导出 references
96.1　导出 init　store, source=root
120.1　导出 openDesk　store, name
143.1　导出 freeze　store, desk, job, spec
177.1　导出 split　paths
193.1　导出 merge　store, name, paths
231.1　导出 verify　file, directory=root
239.1　导出 candidate　[op,first,second,third,fourth,...rest]
```

## knowledge-collect.mjs

`中枢/AIDEBUG/knowledge-collect.mjs`

工程工具 · 符号清单

```text
80.1　导出 parseKnowledge　text, {from,to}={}
154.1　导出 collectKnowledge　range
171.1　导出 traceSources　audit, handbook
184.1　导出 auditMarkdown　audit
```

## knowledge-context.mjs

`中枢/AIDEBUG/knowledge-context.mjs`

工程工具 · 符号清单 · 直接引用 board-observer.mjs、city-guide.mjs、city-index.mjs、growth.mjs、knowledge-collect.mjs 等 6 处

```text
2.1　导出 recentPath
3.1　导出 recentId
29.1　导出 reviewedTopics　text
47.1　导出 topicScore　topic, query
56.1　导出 selectTopic　topics, query
68.1　导出 connectKnowledge　index, content
88.1　导出 boardTopics　nodes, id
92.1　导出 renderDecision　doc, host, topic
```

## knowledge-links.mjs

`中枢/AIDEBUG/knowledge-links.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
4.1　导出 knowledgeReference　source, raw, documents
25.1　导出 headingKey　text
31.1　导出 consensusMatches　docs, query
83.1　导出 queryConsensus　files, read, query=''
```

## launch-status.mjs

`中枢/AIDEBUG/launch-status.mjs`

工程工具 · 符号清单 · 直接引用 agent-handoff.mjs、cockpit-worker.mjs、cultivation-review.mjs、daily-probe.mjs、desktop-status.mjs 等 17 处

```text
7.1　导出 digestPattern
8.1　导出 hash
9.1　导出 samePath
12.1　导出 validBuild　build
19.1　导出 settledHandoff
21.1　导出 sameBuild　a, b
27.1　导出 chainFiles
42.1　导出 chainAssets　root
46.1　导出 primarySurfaces
47.1　导出 rendererKeys
49.1　导出 assessChain　{disk,assets,runtime,instance,isolated}
65.1　导出 compareChains　{candidate,daily,candidateCheck,dailyCheck,results,stable,foreground,shortcut}
95.1　导出 reloadReady　reload
108.1　导出 diskBuild　exe
145.1　导出 resourceStatus　build, current, disk
169.1　导出 shortcutStatus　link, expected
178.1　导出 desktopShortcut　expected
188.1　导出 launchStatus　shortcut, disk, live, resources
```

## launcher-check.cjs

`中枢/AIDEBUG/launcher-check.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
4.1　公共接口 module.exports
90.4　消息链路 icon.dispatchEvent　new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})
```

## learning-cases.mjs

`中枢/AIDEBUG/learning-cases.mjs`

工程工具 · 符号清单

```text
36.1　导出 outcome　rule, f
59.1　导出 timing　points
70.1　导出 partition　records, cutoff, target=null
109.1　导出 scores　rows, key
127.1　导出 calibration　training, held, key
167.1　导出 controls
192.1　导出 evaluate　loaded, cutoff, target
```

## learning-evidence.mjs

`中枢/AIDEBUG/learning-evidence.mjs`

工程工具 · 符号清单 · 直接引用 learning-cases.mjs

```text
6.1　导出 digest
84.1　导出 collect　root
```

## learning-local.py

`中枢/AIDEBUG/learning-local.py`

工程工具 · 符号清单

```text
11.1　实现 predict　(training, held):
13.1　实现 features　(row):
22.1　实现 probability　(result):
29.1　实现 presence　():
```

## library-check.cjs

`中枢/AIDEBUG/library-check.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
4.1　公共接口 module.exports
```

## library-preview.mjs

`中枢/AIDEBUG/library-preview.mjs`

工程工具 · 原登记消费 box.infinite-canvas、box.agent-conversation、box.agent-sidebar、box.session-return、box.spatial-domain、box.os-window · 直接引用 board-observer.mjs、map.mjs、visualizers.mjs

```text
23.1　导出 element　doc, tag, cls, text
29.1　导出 button　doc, label, action, cls='ui-outline'
34.1　导出 choices　doc, options, onChange, {selected=options[0][0],tabs=false}={}
51.1　导出 severityScale　doc, onChange
585.1　导出 SAMPLE_IDS
588.1　导出 mountLibraryPreview　doc, id, {glance=false}={}
```

## link-coordination.cjs

`中枢/AIDEBUG/link-coordination.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
13.1　公共接口 module.exports
```

## link-publication.mjs

`中枢/AIDEBUG/link-publication.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
5.1　导出 replayScope　graph, scene, build, scenario, files
16.1　导出 changeNotice　before, after, lookup, scene
29.1　导出 finishReplay　ticket, info, collect, publish
46.1　导出 publishOrphanedCollected　ticket, info, collect, publish
```

## link-queue.mjs

`中枢/AIDEBUG/link-queue.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs、link-publication.mjs、link-status.mjs、eyra-observer.mjs、matrix-vision-replay.mjs

```text
45.1　导出 queueFile　root=workspace, base=process.env.LOCALAPPDATA
104.1　导出 queueStatus　file=queueFile()
125.1　导出 enqueue　file, kind, scene='', pid=process.pid
137.1　导出 tryEnter　ticket, owner=ticket.pid
156.1　导出 leave　{file,id,pid}, result
170.1　导出 recordReplay　ticket, detail
226.1　导出 claimOrphanedCollected　ticket, detail
255.1　导出 enter　kind, scene='', {file=queueFile(),pid=process.pid,signal}={}
271.1　导出 coordinatedReplay　scene, run
```

## link-status.mjs

`中枢/AIDEBUG/link-status.mjs`

工程工具 · 符号清单 · 直接引用 agent-handoff.mjs、desktop-status.mjs、hub.mjs、ecosystem.mjs

```text
178.1　导出 projectSummary　canvas, board, now=Date.now()
307.1　导出 readLinkSummary　profile, {getHealth=office.health,queue=queueStatus,request=fetch,now,liveBuild=null,diagnose=false}={}
372.1　导出 linkFacts　data
```

## lino.cjs

`中枢/AIDEBUG/lino.cjs`

工程工具 · 符号清单 · 直接引用 link-coordination.cjs、run.cjs

```text
8.1　公共接口 module.exports
```

## live-coding-suite.cjs

`中枢/AIDEBUG/live-coding-suite.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
235.5　消息链路 el.dispatchEvent　new Event('input', { bubbles: true })
506.20　公共接口 liveCoding
```

## live-handoff.mjs

`中枢/AIDEBUG/live-handoff.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
33.1　导出 hotTarget　args
40.1　导出 handoff　target, exe, root, {probe=liveSession,read=diskBuild,open=launch,control=office, pause=delay,now=Date.now}={}
```

## live-workspace.mjs

`中枢/AIDEBUG/live-workspace.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
52.1　导出 recordWorkspace　{graph,inventory,snapshot,snapshotPath}
68.1　导出 verificationInputs　targets, changes
79.1　导出 reviewScope　scope, graph
110.1　导出 planForWorkspace　plan, review, candidate
125.1　导出 scanWorkspace　{exe,build,snapshotPath,revision,requested,planner}, {buildGraph,networkOf,recentEvidence,mergeEvidence}
```

## live.mjs

`中枢/AIDEBUG/live.mjs`

工程工具 · 符号清单 · 直接引用 agent-handoff.mjs、hub.mjs、live-handoff.mjs、observation-audit.mjs、eyra-live.mjs

```text
13.1　导出 summarizeLiveRuntimeHealth　logs, cfg
51.1　导出 agendaFailure　growth, at
60.1　导出 agendaObservation　growth, at
89.1　导出 liveSession　exe, osRoot, {operation,expected,lightweight=false,signal,includeAgenda=false}={}
157.1　导出 screenShot　live, file
193.1　导出 describeReload
212.1　导出 watchLive　exe, osRoot, {interval=1000,count=Infinity,isJson=false,probe=liveSession,emit=console.log,events=process}={}
```

## map.mjs

`中枢/AIDEBUG/map.mjs`

工程工具 · 原登记消费 box.infinite-canvas、box.spatial-domain、ctrl.composer、id.chat-column · 直接引用 hub-window.mjs、app.mjs

```text
48.1　导出 buildBankFileList　doc, sites
156.1　导出 monitorLabel　nodeId, row, daily, now=Date.now()
167.1　导出 withDailyReadout　node, info, daily, now=Date.now()
182.1　导出 setupHubProgram　api, navigation, doc=document
1460.3　消息链路 circuits.emit　from
2682.5　消息链路 doc.dispatchEvent　new win.Event('hub-map-settled')
```

## material-shelf.mjs

`中枢/AIDEBUG/material-shelf.mjs`

工程工具 · 符号清单 · 直接引用 map.mjs

```text
2.1　导出 materialNodes　catalogs
27.1　导出 materialLinks　nodes, buildings
50.1　导出 shelfReadout　id, catalogs, node
61.1　导出 appendCoverage　parent, add, library, motion=[]
124.1　导出 mountShelfSamples　doc, root, mount
```

## matrix-home.cjs

`中枢/AIDEBUG/matrix-home.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
33.30　消息链路 search.dispatchEvent　new Event('input',{bubbles:true})
44.17　公共接口 verify
```

## menu-check.cjs

`中枢/AIDEBUG/menu-check.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
82.1　公共接口 exports.contacts
95.1　公共接口 exports.settings
113.1　公共接口 exports.center
```

## module-ledger.mjs

`中枢/AIDEBUG/module-ledger.mjs`

工程工具 · 符号清单 · 直接引用 desktop-status.mjs、hub.mjs、live-workspace.mjs

```text
13.1　导出 knowledgeDir
66.1　导出 defaultDocForNode　id=''
103.1　导出 moduleDocument　id, index
108.1　导出 moduleDocuments　id
115.1　导出 moduleRecord　snapshot, id
```

## motion-samples.mjs

`中枢/AIDEBUG/motion-samples.mjs`

工程工具 · 符号清单 · 直接引用 map.mjs

```text
124.1　导出 motionSamples
350.1　导出 renderMotionSample　doc, parent, node
```

## neural-audit.cjs

`中枢/AIDEBUG/neural-audit.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
17.24　消息链路 el.dispatchEvent　new KeyboardEvent('keydown',{key:name,bubbles:true,cancelable:true})
129.17　公共接口 inventory
129.27　公共接口 idle
```

## neural-check.cjs

`中枢/AIDEBUG/neural-check.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
376.11　消息链路 canvas.dispatchEvent　new Event('contextrestored')
384.33　消息链路 c.dispatchEvent　new Event('contextrestored')
385.3　消息链路 c.dispatchEvent　new Event('contextlost',{cancelable:true})
456.17　消息链路 window.dispatchEvent　new Event('blur')
467.17　公共接口 prepare
467.25　公共接口 observe
467.33　公共接口 validateOverview
467.50　公共接口 samplePicking
467.64　公共接口 sampleDisplay
467.78　公共接口 inspectRoute
467.91　公共接口 fallbackWhileReading
467.112　公共接口 probeGeometry
467.126　公共接口 flightSample
```

## neural-chip.mjs

`中枢/AIDEBUG/neural-chip.mjs`

工程工具 · 符号清单 · 直接引用 map.mjs、neural-labels.mjs

```text
9.1　导出 chipMode
10.1　导出 readingBounds　x, y, unit
15.1　导出 voiceLines　phrase, limit
30.1　导出 readingLines　phrase, limit
66.1　导出 createChip　{win,active,reduced,observe,moments}
```

## neural-energy.cjs

`中枢/AIDEBUG/neural-energy.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
61.1　公共接口 module.exports
192.1　公共接口 module.exports.correctWake
```

## neural-labels.mjs

`中枢/AIDEBUG/neural-labels.mjs`

工程工具 · 符号清单 · 直接引用 map.mjs

```text
11.1　导出 bankLabelMode　width, viewport, zoom, radius, focused, height=Infinity
54.1　导出 placeRouteLabels　subjects, points, {width,height,keep=[],names=[]}
95.1　导出 stateShape
108.1　导出 createRouteLabels　{world,open}
188.1　导出 placeNames　items, zoom, bounds
316.1　导出 createNeuralNames
```

## neural-load.cjs

`中枢/AIDEBUG/neural-load.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
11.1　公共接口 module.exports
```

## neural-renderer.mjs

`中枢/AIDEBUG/neural-renderer.mjs`

工程工具 · 符号清单 · 直接引用 map.mjs

```text
14.1　导出 packNetwork　points, edges, {codeCity:city}={}
91.1　导出 pickBuilding　mesh, point, zoom=Infinity
125.1　导出 writeStyles　mesh, out, {focus,codeFocus,station,trace,codeTrace,status,wireSignal,inspection,}
242.1　导出 intersectsViewport　path, x0, y0, x1, y1
562.1　导出 trailingPadding　start, end, priorStart, priorEnd
567.1　导出 createNeuralRenderer　canvas, onMode
```

## neural-scene.mjs

`中枢/AIDEBUG/neural-scene.mjs`

工程工具 · 符号清单 · 直接引用 map.mjs

```text
3.1　导出 imagePath
4.1　导出 traceMembers　id, nodes, edges
27.1　导出 reframeViews　views, before, after
53.1　导出 createNeuralOrbit　{stage,world,svg,reset,active,paint,flight,orienting,finish,back,traceChanged}
```

## neural-space.mjs

`中枢/AIDEBUG/neural-space.mjs`

工程工具 · 符号清单 · 直接引用 board-observer.mjs、growth.mjs、map.mjs、neural-renderer.mjs、neural-scene.mjs 等 7 处

```text
5.1　导出 heartId
5.1　导出 growthId
7.1　导出 cornerRatio
39.1　导出 board
40.1　导出 growthLayout
41.1　导出 boardForSize
45.1　导出 fitTerritories　plane, width, height, dock, tools
78.1　导出 defaultPose
137.1　导出 moduleFamily　id
239.1　导出 layoutSpace　byZone, roots, degree, boost={}, edges=[], plane=board, previous
317.1　导出 layoutCodeCity　city, physical=new Map(), plane=board
364.1　导出 advanceCamera　pose, right, forward, aim={x:0,y:0}
373.1　导出 spaceLens　cx, cy, params=defaultPose
391.1　导出 detailProgress　scale
399.1　导出 signalTiming　cssLength, elapsed=0
407.1　导出 fibrePath　a, b, membership=false
415.1　导出 createFibreRouter　terminals
450.1　导出 layoutRouter　points, previous, edges
468.1　导出 routeFibre　a, b, terminals, paired=false
510.1　导出 measureRoute　path
519.1　导出 routePoint　path, samples, progress
539.1　导出 alongRoute　path, t
543.1　导出 networkSignature　nodes, edges, zones
```

## neural-zoom.mjs

`中枢/AIDEBUG/neural-zoom.mjs`

工程工具 · 符号清单 · 直接引用 neural-renderer.mjs

```text
4.1　导出 indexSites　sites, position=site=>site
40.1　导出 coversMotion　a, level, px, left, top, right, bottom
47.1　导出 motionImages　canvas
```

## node-quality.mjs

`中枢/AIDEBUG/node-quality.mjs`

工程工具 · 符号清单 · 直接引用 evidence-plan.mjs、hub.mjs、insights.mjs、observation-audit.mjs、repair-check.mjs 等 7 处

```text
3.1　导出 axes
64.1　导出 ratingRequirements
65.1　导出 staticOnly
98.1　导出 signalSummary　network, series=[], time=Date.now()
182.1　导出 assessQuality　network, checks, {signals=[],buildId='',previous={},time=Date.now()}={}
```

## observation-audit.mjs

`中枢/AIDEBUG/observation-audit.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
23.1　导出 collectObservation　{graph,quality,data,buildId,checkRows,live,link,daily:rawDaily,stable=true,now=Date.now()}
80.1　导出 describeObservation　r
```

## operations-check.cjs

`中枢/AIDEBUG/operations-check.cjs`

工程工具 · 符号清单

```text
114.1　公共接口 module.exports
```

## order-telemetry.mjs

`中枢/AIDEBUG/order-telemetry.mjs`

工程工具 · 符号清单 · 直接引用 insights.mjs、map.mjs、neural-labels.mjs、situation.mjs、studio.cjs 等 6 处

```text
11.1　导出 workspaceOperation　orders, now=Date.now()
37.1　导出 deliveryView　orders
46.1　导出 orderBadge　orders
74.1　导出 createOrderFeed　read, changed
```

## partners-artist.cjs

`中枢/AIDEBUG/partners-artist.cjs`

工程工具 · 符号清单 · 直接引用 partners.cjs

```text
5.1　公共接口 module.exports
```

## partners-brief.cjs

`中枢/AIDEBUG/partners-brief.cjs`

工程工具 · 符号清单 · 直接引用 partners.cjs

```text
6.1　公共接口 module.exports
```

## partners-members.cjs

`中枢/AIDEBUG/partners-members.cjs`

工程工具 · 符号清单 · 直接引用 partners.cjs

```text
9.1　公共接口 module.exports
```

## partners.cjs

`中枢/AIDEBUG/partners.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
90.3　消息链路 document.dispatchEvent　new CustomEvent('code-map-refresh')
106.1　公共接口 module.exports
364.35　消息链路 document.dispatchEvent　new Event('aieyra:model-changed')
505.7　消息链路 target.dispatchEvent　new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-185,clientX:r.left+r.width/2,clientY:r.top+r.height/2})
612.60　消息链路 t.dispatchEvent　new InputEvent('input',{bubbles:true})
```

## program-agent-inventory.mjs

`中枢/AIDEBUG/program-agent-inventory.mjs`

工程工具 · 符号清单 · 直接引用 program-driver.mjs

```text
16.1　导出 programAgentCatalog
41.1　导出 programAgentCoverage　{catalog=programAgentCatalog(),registered,observations=[]}={}
79.1　导出 programAgentInventory　{core,desktop,observations=[]}={}
```

## project-atlas.mjs

`中枢/AIDEBUG/project-atlas.mjs`

工程工具 · 符号清单 · 直接引用 code-city.mjs、hub.mjs

```text
8.1　导出 dispatcher
9.1　导出 catalogue
13.1　导出 topologyMarkdown　graph
50.1　导出 workspaceBindings
108.1　导出 physicalFiles　base=root
129.1　导出 sourceArea　file
140.1　导出 fileRole　file
157.1　导出 entryPaths　graph
186.1　导出 projectAtlas　{graph,city,query='',moduleOf=()=>null}
219.15　消息链路 [file,role,area,owner,building?.block,...rpc,...covered,...(building?.decls||[]),...(building?.otherDecls||[])].join(' ').toLow…
219.15　消息链路 [file,role,area,owner,building?.block,...rpc,...covered,...(building?.decls||[]),...(building?.otherDecls||[])].join　' '
```

## project-sources.mjs

`中枢/AIDEBUG/project-sources.mjs`

工程工具 · 符号清单 · 直接引用 agent-handoff.mjs、agent-office.mjs、cockpit-worker.mjs、code-city.mjs、contract-audit.mjs 等 24 处

```text
7.1　导出 root
8.1　导出 rel
9.1　导出 project
10.1　导出 osRoot
11.1　导出 desktop
12.1　导出 debug
13.1　导出 simulator
14.1　导出 sha
19.1　导出 sources
23.1　导出 list　dir, matching=localSource, excluded=simulatorPath
34.1　导出 projectFiles
36.1　导出 sourceIdentity　inventory, base=root
64.1　导出 sameSources
```

## reading-attachments.cjs

`中枢/AIDEBUG/reading-attachments.cjs`

工程工具 · 符号清单 · 直接引用 reading.cjs

```text
5.1　公共接口 module.exports
```

## reading-history.cjs

`中枢/AIDEBUG/reading-history.cjs`

工程工具 · 符号清单 · 直接引用 reading.cjs

```text
4.1　公共接口 module.exports
```

## reading-scales.cjs

`中枢/AIDEBUG/reading-scales.cjs`

工程工具 · 符号清单 · 直接引用 reading.cjs

```text
6.1　公共接口 module.exports
```

## reading.cjs

`中枢/AIDEBUG/reading.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
4.1　公共接口 module.exports
65.7　消息链路 root.dispatchEvent　new WheelEvent('wheel',{bubbles:true,deltaY:-640})
68.7　消息链路 root.dispatchEvent　new Event('scroll')
261.8　消息链路 document.dispatchEvent　new Event('visibilitychange')
```

## repair-check.mjs

`中枢/AIDEBUG/repair-check.mjs`

工程工具 · 符号清单 · 直接引用 evidence-plan.mjs、hub.mjs、verification-coverage.mjs

```text
12.1　导出 replayScene　def, id
19.1　导出 planRepair　graph, targets, data
50.1　导出 assessRepair　{plan,before,after,report,now=Date.now()}
```

## replay-cases.cjs

`中枢/AIDEBUG/replay-cases.cjs`

工程工具 · 符号清单 · 直接引用 hub.mjs、replays.cjs、suite.mjs

```text
3.2　公共接口 topbar
4.2　公共接口 workspace
```

## replays.cjs

`中枢/AIDEBUG/replays.cjs`

工程工具 · 符号清单 · 直接引用 office.cjs

```text
159.20　消息链路 input.dispatchEvent　new Event('input')
186.6　消息链路 valInput.dispatchEvent　new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})
190.6　消息链路 valInput.dispatchEvent　new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})
227.6　消息链路 input.dispatchEvent　new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})
1259.5　消息链路 items[0].querySelector('summary')?.dispatchEvent　new PointerEvent('pointerenter',{bubbles:true})
1475.5　消息链路 r1.dispatchEvent　new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:40,clientY:120})
1513.5　消息链路 ta.dispatchEvent　new Event('input',{bubbles:true})
1517.5　消息链路 ta.dispatchEvent　new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true})
1521.5　消息链路 ta.dispatchEvent　new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})
1523.17　消息链路 ta.dispatchEvent　new Event('input',{bubbles:true})
1608.5　消息链路 r.dispatchEvent　new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:40,clientY:140})
2034.4　消息链路 document.querySelector('.contact-editor[open] .ce-avatar').dispatchEvent　new DragEvent('drop',{bubbles:true,dataTransfer:data})
2062.27　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
2217.48　消息链路 document.getElementById(id).querySelector('input').dispatchEvent　new KeyboardEvent('keydown',{key:'Delete',bubbles:true})
2221.28　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
2225.32　消息链路 document.getElementById(id).querySelector('input').dispatchEvent　new Event('change',{bubbles:true})
3765.5　消息链路 document.querySelector('[data-window=terminal] .os-caption').dispatchEvent　new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:340,clientY:180})
4457.4　消息链路 n.dispatchEvent　new KeyboardEvent('keydown',{key:'Enter',bubbles:true})
5069.5　消息链路 tel?.emit　'os.home'
5141.19　消息链路 window[Symbol.for('aieyra.hub.telemetry')].emit　'os.home'
5196.42　消息链路 grip.dispatchEvent　new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true})
5263.6　消息链路 node.dispatchEvent　new KeyboardEvent('keydown',{key:'Enter',bubbles:true})
5276.24　消息链路 document.dispatchEvent　new CustomEvent('hub:board-hint',{detail})
5290.6　消息链路 el.dispatchEvent　new KeyboardEvent('keydown',{key:'Enter',bubbles:true})
5526.19　消息链路 document.querySelector('.hub-neuron[data-node="lib:comp:box.infinite-canvas"]').dispatchEvent　new MouseEvent('dblclick',{bubbles:true})
5595.21　消息链路 window.dispatchEvent　new Event('blur')
5703.5　消息链路 canvas.dispatchEvent　new WheelEvent('wheel',{...at,deltaY:48})
5705.5　消息链路 canvas.dispatchEvent　new PointerEvent('pointerdown',{...at,pointerId:19,buttons:1})
5706.5　消息链路 canvas.dispatchEvent　new PointerEvent('pointerup',{...at,pointerId:19})
5734.7　消息链路 stage.dispatchEvent　new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-298,clientX:r.x+r.width/2,clientY:r.y+r.height/2})
5738.7　消息链路 stage.querySelector('.hub-neuron[data-node="hub.knowledge"]').dispatchEvent　new KeyboardEvent('keydown',{key:'Enter',bubbles:true})
6216.5　消息链路 el.dispatchEvent　new KeyboardEvent('keydown',{key:'Enter',bubbles:true})
6375.5　消息链路 edit.dispatchEvent　new KeyboardEvent('keydown',{key:'Enter',bubbles:true})
6553.6　消息链路 el.dispatchEvent　new Event('input',{bubbles:true})
6560.6　消息链路 row.dispatchEvent　new Event('change',{bubbles:true})
6562.72　消息链路 limit.dispatchEvent　new Event('change',{bubbles:true})
6747.18　消息链路 document.querySelector('.tab.selected [role=tab]').dispatchEvent　new MouseEvent('dblclick',{bubbles:true,detail:2})
6750.68　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
6762.68　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
6797.22　消息链路 field.dispatchEvent　new Event('input')
7011.17　公共接口 run
```

## review-routes.mjs

`中枢/AIDEBUG/review-routes.mjs`

工程工具 · 符号清单 · 直接引用 live-workspace.mjs、subsystem-index.mjs、workspace-impact.mjs

```text
43.1　导出 reviewRoute　file, kind
```

## runtime-health.mjs

`中枢/AIDEBUG/runtime-health.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、desktop-status.mjs、hub.mjs、live.mjs、self-heal.mjs 等 7 处

```text
15.1　导出 scrubText　value, maxLen=160
159.1　导出 attributeErrorNode　text='', category=''
204.1　导出 attributeSystemNotice　text, category
319.1　导出 inspectRuntimeLogs　profileDir, {now=Date.now(),recentDays=7,builtAt=NaN,reportStates,runningBuiltAt,activeHost}={}
552.1　导出 inspectPromptResources　root=path.join(repository,'核心/OS'), profileDir
615.1　导出 inspectConfigHealth　profileDir
704.1　导出 analyzeBlindSpots　graph
740.1　导出 buildBoardHint　diagnosis, {origin='tool_receipt',autoFocus=true}={}
841.1　导出 formatDoctorView　diagnosis, {view='summary',buildGap=null}={}
959.1　导出 roomHttpFault　row, now, at=Date.parse(row.currentLastAt)
966.1　导出 diagnoseRuntimeHealth　{profileDir,graph,consoleErrors=[],coreErrors=[],coreErrorPage,recentDays=7,projectRoot=repository,now,builtAt,runningBuiltAt,a…
```

## runtime-telemetry.mjs

`中枢/AIDEBUG/runtime-telemetry.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、desktop-status.mjs、runtime-health.mjs、brain-gateway.mjs、ecosystem.mjs 等 7 处

```text
12.1　导出 telemetrySchema
13.1　导出 telemetryFile
14.1　导出 coreTelemetrySchema
15.1　导出 hostTelemetrySchema
16.1　导出 hostTelemetryFile
17.1　导出 centerTelemetrySchema
163.1　导出 projectTurn　turn
207.1　导出 readTelemetry　value
389.1　导出 summarizeCoreRequests　rows, {now = Date.now(), windowMs = 24 * 60 * 60 * 1000, staleAfterMs = windowMs, maxRows = 256, version = null} = {}
735.1　导出 readCoreRequestTelemetry　profileDir, options = {}
828.1　导出 summarizeHostResources　payload, {now = Date.now(), staleAfterMs = 5 * 60 * 1000, revision = null} = {}
968.1　导出 readHostResourceTelemetry　profileDir, options = {}
1056.1　导出 summarizeCenterTelemetry　{requests, host}, {now = Date.now()} = {}
1112.1　导出 readCenterTelemetry　profileDir, options = {}
```

## screen.py

`中枢/AIDEBUG/screen.py`

工程工具 · 符号清单

```text
16.1　实现 capture　(pid, handles, file):
23.1　实现 region　():
```

## self-heal.mjs

`中枢/AIDEBUG/self-heal.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、hub.mjs、ecosystem.mjs

```text
56.1　导出 diagnosePlanHealth　{profileDir,graph,build,sense,now=Date.now(),projectRoot,consoleErrors,coreErrors,coreErrorPage}
77.1　导出 synthesizeHealPlan　{ doctor=null, sense=null, link=null, agenda=null, evidencePlan=null, evidence=null, reviewDigest=null, localPulse=null, progra…
544.1　导出 formatHealPlan　plan
589.1　导出 quickHealPlan　{profile,exe,isLive=false,limit=3}={}
```

## sera.cjs

`中枢/AIDEBUG/sera.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
10.1　公共接口 module.exports
179.5　消息链路 n.dispatchEvent　new WheelEvent('wheel',{bubbles:true,deltaY:-640})
```

## situation.mjs

`中枢/AIDEBUG/situation.mjs`

工程工具 · 符号清单 · 直接引用 agent-handoff.mjs、hub.mjs、insights.mjs、map.mjs、neural-chip.mjs 等 10 处

```text
16.1　导出 homeSteps
29.1　导出 homeTaskWindow　signal, since, now
50.1　导出 switchOverlap　sw, busy, since, now
92.1　导出 homeOverlap　signal, since, now
101.1　导出 chipNames
106.1　导出 shortMetric
129.1　导出 readings　source, now=Date.now()
150.1　导出 senseNotice　report
185.1　导出 measurementSnapshot　source, now=Date.now(), activity
243.1　导出 outcomeGuide
245.1　导出 outcomeTitles
246.1　导出 outcomeText　row
256.1　导出 situation　source, now=Date.now()
259.1　导出 forAgent　snapshot, now=Date.now(), activity
279.1　导出 agentSignals　report, now=Date.now(), since=0
310.1　导出 withDelivery　report, read, source
336.1　导出 momentDeck　signals, now
353.1　导出 describeMoment　item, state
379.1　导出 hubConnection　publish
```

## snapshot.mjs

`中枢/AIDEBUG/snapshot.mjs`

工程工具 · 符号清单 · 直接引用 cultivation-review.mjs、desktop-status.mjs、hub.mjs、live-workspace.mjs

```text
4.1　导出 snapshotSchema
5.1　导出 snapshotValidity　data, build, identity
24.1　导出 desktopFallback　network, build, snapshot, published
```

## studio-recovery.cjs

`中枢/AIDEBUG/studio-recovery.cjs`

工程工具 · 符号清单 · 直接引用 studio.cjs

```text
10.1　公共接口 module.exports
```

## studio.cjs

`中枢/AIDEBUG/studio.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
15.1　公共接口 module.exports
47.50　消息链路 el.dispatchEvent　new Event('input',{bubbles:true})
51.42　消息链路 node.dispatchEvent　new KeyboardEvent(name,{key,...mod,bubbles:true,cancelable:true})
79.6　消息链路 node.dispatchEvent　new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true, clientX:r.left+r.width/2,clientY:r.top+r.height/2})
622.5　消息链路 input.dispatchEvent　new CompositionEvent('compositionstart')
623.5　消息链路 input.dispatchEvent　new KeyboardEvent('keydown',{bubbles:true,key:'Enter',isComposing:true})
624.5　消息链路 input.dispatchEvent　new CompositionEvent('compositionend')
633.5　消息链路 input.dispatchEvent　new InputEvent('input',{inputType:'insertText',bubbles:true})
672.19　消息链路 document.querySelector('.workspace-viewport').dispatchEvent　new WheelEvent('wheel', {bubbles:true,cancelable:true,clientX:innerWidth-110,clientY:190,deltaY:-80})
710.6　消息链路 document.querySelector('.contact-editor[open] .ce-avatar').dispatchEvent　new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer})
1009.19　消息链路 document.querySelector('.ws-folder-title').dispatchEvent　new MouseEvent('contextmenu',{bubbles:true,clientX:365,clientY:270})
1011.101　消息链路 n.dispatchEvent　new KeyboardEvent('keydown',{key:'Enter',bubbles:true})
1017.19　消息链路 document.querySelector('.ws-folder-title').dispatchEvent　new MouseEvent('contextmenu',{bubbles:true,clientX:365,clientY:270})
1047.19　消息链路 document.querySelector('.ws-folder-title').dispatchEvent　new MouseEvent('contextmenu',{bubbles:true,clientX:365,clientY:270})
1060.19　消息链路 document.querySelector('.ws-wire-hit').dispatchEvent　new MouseEvent('click',{bubbles:true,clientX:510,clientY:302})
1116.19　消息链路 document.querySelector('.ws-folder-title').dispatchEvent　new MouseEvent('contextmenu',{bubbles:true,clientX:365,clientY:270})
1167.5　消息链路 el.dispatchEvent　new InputEvent('input',{inputType:'insertFromPaste',…)
1433.23　消息链路 entry.dispatchEvent　new InputEvent('input',{bubbles:true,inputType:'insertText'})
1461.19　消息链路 document.querySelector('.workspace-viewport').dispatchEvent　new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:786,clientY:256})
1489.25　消息链路 panes[0].dispatchEvent　new WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:a.x+a.width*.56,clientY:a.y+a.height*.49,deltaY:-260})
1675.21　消息链路 document.querySelector(sel).dispatchEvent　new MouseEvent('contextmenu',{bubbles:true,clientX:390,clientY:345})
```

## subsystem-index.mjs

`中枢/AIDEBUG/subsystem-index.mjs`

工程工具 · 符号清单 · 直接引用 cockpit-worker.mjs、hub.mjs、ecosystem.mjs、mcp-server.mjs

```text
8.1　导出 SUBSYSTEM_DEFS
66.1　导出 buildSubsystemCatalog
133.1　导出 planSmartVerification　targets=[], {graph,changed=[]}={}
```

## suite.mjs

`中枢/AIDEBUG/suite.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
15.1　导出 suiteSteps　plan, {hubFile,exe,folder,runs,tag}
54.1　导出 executeSuite　{steps,folder,disk,sources,finishIdentity,plan,spawn=spawnSync,progress=()=>{}}
100.1　导出 acceptanceSuite　plan, {hubFile,exe,output,base,runs,progress}
```

## system-error-records.mjs

`中枢/AIDEBUG/system-error-records.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs、ecosystem.mjs

```text
12.1　导出 systemErrorRecords　page
17.1　导出 systemErrorCounts　page
26.1　导出 readSystemErrorPage　call
```

## task-trace.mjs

`中枢/AIDEBUG/task-trace.mjs`

工程工具 · 符号清单 · 直接引用 assurance.mjs

```text
139.1　导出 traceTasks　{graph,sense,programs,buildId,now=Date.now(),rows,runs}={}
```

## titlebar-probe.cjs

`中枢/AIDEBUG/titlebar-probe.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
93.17　公共接口 dragFrame
```

## tool-directory.cjs

`中枢/AIDEBUG/tool-directory.cjs`

工程工具 · 符号清单 · 直接引用 replays.cjs

```text
25.21　消息链路 window.dispatchEvent　new CustomEvent('os-tool-policy-changed',{detail:{source:'eyra',epoch}})
43.3　消息链路 search.dispatchEvent　new Event('input',{bubbles:true})
79.19　消息链路 search.dispatchEvent　new Event('input',{bubbles:true})
90.32　消息链路 window.dispatchEvent　new CustomEvent('os-tool-policy-changed',{detail:{source:'library'}})
107.17　公共接口 verify
107.24　公共接口 editor
```

## verification-coverage.mjs

`中枢/AIDEBUG/verification-coverage.mjs`

工程工具 · 符号清单 · 直接引用 assurance.mjs、hub.mjs

```text
159.1　导出 verificationCoverage　{graph={},quality,network={},rows=[],buildId=null,limit=10}={}
```

## verification.mjs

`中枢/AIDEBUG/verification.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs

```text
3.1　导出 verification　rows
18.1　导出 nextCheck　rows
```

## visualizers.mjs

`中枢/AIDEBUG/visualizers.mjs`

工程工具 · 符号清单 · 直接引用 map.mjs

```text
540.1　导出 renderNodeVisualizer　doc, node, ctx={}
```

## workspace-impact.mjs

`中枢/AIDEBUG/workspace-impact.mjs`

工程工具 · 符号清单 · 直接引用 hub.mjs、joint-candidate.mjs、link-publication.mjs、live-workspace.mjs

```text
4.1　导出 changedFiles　before, after
17.1　导出 dependencyIndex　city, network
64.1　导出 impactOf　{changes,network,index,prior,checks={},requested=[]}
117.1　导出 reviewStatus　data, impact, previousRows={}
```

## workspace-monitor.mjs

`中枢/AIDEBUG/workspace-monitor.mjs`

工程工具 · 符号清单 · 直接引用 desktop-status.mjs

```text
6.1　导出 readInWorker　options
73.1　导出 createWorkspaceMonitor　options, {scan=readInWorker,watch=watchSources,stat=stamp,now=Date.now}={}
```

## workspace-rest.cjs

`中枢/AIDEBUG/workspace-rest.cjs`

工程工具 · 符号清单 · 直接引用 capacity.cjs、studio.cjs

```text
51.1　公共接口 module.exports
```

## zones.mjs

`中枢/AIDEBUG/zones.mjs`

工程工具 · 符号清单 · 直接引用 code-city.mjs、hub.mjs、map.mjs、project-atlas.mjs、runtime-health.mjs

```text
5.1　导出 HUB_ZONES
18.1　导出 zoneOfNode　id=''
```
