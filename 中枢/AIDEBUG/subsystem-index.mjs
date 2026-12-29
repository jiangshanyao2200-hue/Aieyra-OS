// AI-NODE: hub.subsystems | 中枢子系统目录与精准增量验证规划 | 中枢/AIDEBUG/subsystem-index.mjs | center.map
// AI-CHAIN: hub.subsystems -> hub.engine | 按域索引中枢文件并推导最小 Go/Node/回放验证集 | center | center.map
import {reviewRoute} from './review-routes.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {project} from './project-sources.mjs';

export const SUBSYSTEM_DEFS=Object.freeze([
 {
  // Keep the original id for existing reports and saved selections.
  id:'board-3d',
  label:'二维工程地图与交互界面',
  purpose:'固定朝向的 Canvas 2D 工程地图、九个分区、节点与连线、标签避让、详情阅读与动态信号',
  entrypoints:['中枢/AIDEBUG/map.mjs','中枢/AIDEBUG/neural-renderer.mjs','中枢/AIDEBUG/neural-space.mjs','中枢/AIDEBUG/map.css','中枢/AIDEBUG/growth.mjs'],
  match:name=>/^(?:map(?:-inspector)?\.(?:mjs|css|html)|neural-(?:renderer|space|scene|labels|chip|zoom)\.mjs|branch-symbols\.mjs|city-(?:architecture|guide|index)\.mjs|board-observer\.mjs|(?:growth|growth-review|insights|function-cards|motion-samples)\.(?:mjs|css)|(?:frame-content|growth-layout|growth-motion|material-shelf|visualizers|library-preview|order-telemetry)\.mjs)$/.test(name),
 },
 {
  id:'graph-engine',
  label:'静态工程图与代码拓扑引擎',
  purpose:'源码 AI-NODE/CHAIN/CHECK/SPEC 扫描、代码城构建、影响面分析、实机状态与构建溯源',
  entrypoints:['中枢/AIDEBUG/hub.mjs','中枢/AIDEBUG/code-city.mjs','中枢/AIDEBUG/desktop-status.mjs','中枢/AIDEBUG/runtime-health.mjs','中枢/AIDEBUG/subsystem-index.mjs'],
  match:name=>/^(?:hub|code-city|zones|project-sources|project-atlas|contract-audit|workspace-impact|review-routes|workspace-monitor|live-workspace|snapshot|module-ledger|launch-status|evidence|evidence-plan|growth-report|self-heal|agent-handoff|assurance|task-trace|verification-coverage|health-trends|repair-check|diagnostic-history|observation-audit|verification|coverage|desktop-status|live|live-handoff|runtime-health|system-error-records|program-agent-inventory|subsystem-index|node-quality|situation|learning-(?:cases|evidence)|cultivation-(?:bench|store|policy|worker|review))\.mjs$|^learning-local\.py$|^(?:code-city|network)\.json$/.test(name),
 },
 {
  id:'replay-audit',
  label:'实窗隔离回放与性能审计库',
  purpose:'隔离沙盒 Electron 实窗场景回放、本地感知时序评测、节点命中、连线几何、视口缩放与静止重绘检查与静默运行器',
  entrypoints:['中枢/AIDEBUG/replays.cjs','中枢/AIDEBUG/neural-check.cjs','中枢/AIDEBUG/neural-energy.cjs','中枢/AIDEBUG/health-replay.mjs','中枢/AIDEBUG/suite.mjs'],
  match:(name,dir)=>dir==='AIDEBUG'&&(name==='simulator'||/^(?:agent-(?:canvas-fixture|evidence|observation|office|proof|test)|code-(?:map|proposal)-driver|coding-(?:observation|session)|daily-(?:evidence|probe))\.mjs$/.test(name)||/^coding-(?:viewer|window)\.py$/.test(name)||name==='quiet.ps1'||name==='screen.py'||name==='health-replay.mjs'||name==='suite.mjs'||(/\.cjs$/.test(name)&&!/\.test\.cjs$/.test(name))),
 },
 {
  id:'agent-cockpit',
  label:'Agent 驾驶舱与外部大脑协议网关',
  purpose:'中枢只读/沙盒驾驶舱、四协议请求与缓存前缀实时审计、隔离壳子桥接与统一生态 CLI',
  entrypoints:['中枢/Agent/cli.mjs','中枢/Agent/ecosystem.mjs','中枢/Agent/mcp-server.mjs','中枢/Agent/brain-gateway.mjs','中枢/AIDEBUG/cockpit-query.mjs'],
  match:(name,dir)=>dir==='Agent'&&!/\.test\.[cm]?js$/.test(name)&&!/eval-cases\.json$/.test(name)||/^(?:cockpit-board|cockpit-query|cockpit-worker|runtime-telemetry)\.mjs$/.test(name),
 },
 {
  id:'link-collab',
  label:'Link 工位协同与构建队列',
  purpose:'只读采集 Link 办公室工位态、构建回放串行队列与范围发布协同',
  entrypoints:['中枢/AIDEBUG/link-status.mjs','中枢/AIDEBUG/link-queue.mjs','中枢/AIDEBUG/link-publication.mjs','中枢/AIDEBUG/joint-candidate.mjs'],
  match:name=>/^(?:link-(?:status|queue|publication)|joint-candidate)\.mjs$/.test(name)||name==='联合候选.md',
 },
 {
  id:'tests-and-kb',
  label:'单元测试与活态知识库',
  purpose:'中枢与 Agent 自动化单测、模块共识手册、UI 基建素材库登记与本地缓存',
  entrypoints:['中枢/AIDEBUG/知识库/INDEX.md','中枢/AIDEBUG/knowledge-links.mjs','中枢/AIDEBUG/知识库/00-项目蓝图共识与认知总纲.md','中枢/AIDEBUG/cockpit.test.mjs','中枢/Agent/center-eval.test.mjs'],
  match:name=>name==='知识库'||/^(?:knowledge-(?:links|collect|context)|(?:material|motion)-inventory)\.mjs$/.test(name)||name==='local'||/\.test\.[cm]?js$/.test(name)||/eval-cases\.json$/.test(name),
 },
]);

function scanDir(dirKey,relPrefix){
 const full=project(relPrefix);
 if(!fs.existsSync(full))return [];
 return fs.readdirSync(full,{withFileTypes:true})
  .map(entry=>{
   const abs=path.join(full,entry.name);
   const bytes=entry.isFile()?fs.statSync(abs).size:0;
   return {name:entry.name,dirKey,rel:`${relPrefix}/${entry.name}`,type:entry.isDirectory()?'dir':'file',bytes};
  })
  .sort((a,b)=>a.name.localeCompare(b.name,'en'));
}

export function buildSubsystemCatalog(){
 const entries=[...scanDir('AIDEBUG','中枢/AIDEBUG'),...scanDir('Agent','中枢/Agent')];
 const buckets=new Map(SUBSYSTEM_DEFS.map(def=>[def.id,{
  id:def.id,label:def.label,purpose:def.purpose,entrypoints:def.entrypoints,
  fileCount:0,dirCount:0,bytes:0,files:[],
 }]));
 const unclassified=[];
 for(const item of entries){
  const matched=SUBSYSTEM_DEFS.find(def=>def.match(item.name,item.dirKey));
  if(!matched){
   unclassified.push(item.rel);
   continue;
  }
  const bucket=buckets.get(matched.id);
  if(item.type==='dir')bucket.dirCount++;
  else bucket.fileCount++;
  bucket.bytes+=item.bytes;
  bucket.files.push(item.rel);
 }
 const subsystems=[...buckets.values()].map(b=>({...b,kb:Math.round(b.bytes/102.4)/10}));
 const totalFiles=subsystems.reduce((s,b)=>s+b.fileCount,0);
 const totalKB=Math.round(subsystems.reduce((s,b)=>s+b.bytes,0)/102.4)/10;
 return {
  schema:'aieyra.hub.subsystems/1',
  totalFiles,
  totalKB,
  unclassified,
  subsystems,
 };
}

function normPath(value){
 const raw=String(value||'').trim().replaceAll('\\','/');
 if(!raw||raw.includes('\0')||raw.startsWith('/')||/^[A-Za-z]:/.test(raw)||raw.split('/').includes('..'))return '';
 const trailing=raw.endsWith('/');
 const norm=path.posix.normalize(raw).replace(/^\.\//,'');
 if(!norm||norm==='.'||norm==='..'||norm.startsWith('../')||norm.split('/').includes('..'))return '';
 return trailing&&!norm.endsWith('/')?norm+'/':norm;
}

// Tests excluded from the runtime graph. Match only their actual inputs or
// the test itself. A suggested command never attests a node or a replay.
const desktop='核心/OS/Client/Desktop/',link='核心/OS/Program/official/link/';
const product=link+'product/',coordination=product+'runtime/coordination_core/';
const aid='中枢/AIDEBUG/',health=desktop+'ui/health-model.mjs';
const directTests=[
 [aid+'cultivation-review.test.mjs',aid+'cultivation-review.mjs',aid+'hub.mjs',aid+'cultivation-store.mjs',aid+'cultivation-policy.mjs',aid+'snapshot.mjs',aid+'launch-status.mjs'],
 [aid+'cultivation-storage.test.mjs',aid+'cultivation-store.mjs',aid+'cultivation-bench.mjs',aid+'cultivation-worker.mjs'],
 [desktop+'test/community-growth-retry.test.cjs',desktop+'host/community.cjs'],
 [desktop+'test/community-growth-offline.test.cjs',desktop+'host/community.cjs'],
 [aid+'growth-supply.test.mjs',aid+'growth.mjs',aid+'growth.css',aid+'cultivation-store.mjs',aid+'desktop-status.mjs'],
 [aid+'growth-report.test.mjs',aid+'growth-report.mjs',aid+'cultivation-store.mjs',aid+'cultivation-review.mjs',aid+'evidence-plan.mjs'],
 [aid+'growth-tools.test.mjs','中枢/Core/tools/os-growth-sync.mjs','中枢/Core/tools/growth-center.mjs',aid+'hub.mjs'],
 [aid+'cultivation-flow.test.mjs',aid+'hub.mjs',aid+'cultivation-store.mjs',aid+'desktop-status.mjs',aid+'cultivation-worker.mjs',aid+'growth.mjs'],
 [aid+'situation-freshness.test.mjs',aid+'situation.mjs',aid+'node-quality.mjs',health],
 [aid+'node-quality-signals.test.mjs',aid+'situation.mjs',aid+'node-quality.mjs',health],
 [aid+'health-scenarios.test.mjs',aid+'health-replay.mjs',health],
 ['中枢/AIDEBUG/subsystem-routing.test.mjs','中枢/AIDEBUG/subsystem-index.mjs',aid+'review-routes.mjs'],
 ['中枢/Core/tools/program-icons.test.cjs','中枢/Core/tools/program-icons.cjs',
  desktop+'host/windows-program-identity.cjs',desktop+'assets/programs/identity.json'],
 ['核心/OS/scripts/workspace-plan.test.mjs','核心/OS/Program/workspace/project-plan.mjs'],
 ['核心/OS/scripts/link-growth-review.test.mjs',product+'office/web/growth-office.mjs',
  product+'office/web/canvas-update.mjs',product+'desktop/link-preload.cjs'],
 [desktop+'test/link_canvas_test.py',link+'os-assets.json',product+'office/service/main.py'],
 [coordination+'test_jobs_refresh.py',coordination+'jobs.py',coordination+'hub.py',coordination+'collaboration.py'],
];

export function planSmartVerification(targets=[],{graph,changed=[]}={}){
 const rawInputs=(targets.length?targets:changed).map(normPath).filter(Boolean);
 const inputs=[...new Set(rawInputs)];
 const nodeIds=new Set();
 const files=new Set();
 const goPackages=new Set();
 const nodeTests=new Set();
 const replayScenes=new Set();
 const desktopChecks=new Set();
 const serviceTests=new Set(),unmapped=[],reviewHints=[];
 const programStream=['eyra','sera','browser','link','workspace','operations','reading'];
 let needsExeRebuild=false;
 let needsCockpitSandbox=false;
 let needsAgentBridge=false;

 const nodes=Object.values(graph?.nodes||{});
 for(const item of inputs){
  if(graph?.nodes?.[item]){
   nodeIds.add(item);
   if(graph.nodes[item].source?.file)files.add(graph.nodes[item].source.file);
  }else{
   files.add(item);
   for(const n of nodes){
    if(n.source?.file===item||item.endsWith('/')&&n.source?.file?.startsWith(item))nodeIds.add(n.id);
   }
  }
 }

 const edges=graph?.edges||[];
 // Resolve edge declarations only where there is no explicit source node.
 const declaredFiles=new Set(nodes.map(n=>n.source?.file).filter(Boolean));
 const nodesByFile=new Map();
 for(const n of nodes){
  for(const f of [n.source?.file,n.target]){
   if(!f||!f.includes('/'))continue;
   if(!nodesByFile.has(f))nodesByFile.set(f,new Set());
   nodesByFile.get(f).add(n.id);
  }
 }
 for(const edge of edges){
  const file=edge.source?.file;
  if(!file||declaredFiles.has(file)||!graph.nodes?.[edge.from])continue;
  if(!nodesByFile.has(file))nodesByFile.set(file,new Set());
  nodesByFile.get(file).add(edge.from);
  if(files.has(file))nodeIds.add(edge.from);
 }
 if(graph?.imports?.length&&nodesByFile.size){
  const reverseImports=new Map();
  for(const imp of graph.imports){
   if(!imp.available||imp.from===imp.to)continue;
   let set=reverseImports.get(imp.to);
   if(!set){set=new Set();reverseImports.set(imp.to,set);}
   set.add(imp.from);
  }
  for(const start of files){
   if(nodesByFile.has(start)){
    for(const id of nodesByFile.get(start))nodeIds.add(id);
    continue;
   }
   const boundary=new Set([start]);
   for(const cur of boundary){
    const owned=nodesByFile.get(cur);
    if(owned?.size){for(const id of owned)nodeIds.add(id);continue;}
    for(const consumer of reverseImports.get(cur)||[])boundary.add(consumer);
   }
  }
 }
 const expandedNodes=new Set(nodeIds);
 const relatedScenes=new Set();
 for(const edge of edges){
  if(nodeIds.has(edge.from)||nodeIds.has(edge.to)){
   expandedNodes.add(edge.from);
   expandedNodes.add(edge.to);
   for(const s of edge.scenes||[])if(s)replayScenes.add(s);
  }
 }
 for(const id of nodeIds){
  const node=graph?.nodes?.[id];
  if(!node)continue;
  for(const cid of node.checks||[]){
   const scene=graph?.checks?.[cid]?.scene;
   if(scene)replayScenes.add(scene);
  }
 }
 for(const id of expandedNodes){
  if(nodeIds.has(id))continue;
  const node=graph?.nodes?.[id];
  if(!node)continue;
  for(const cid of node.checks||[]){
   const scene=graph?.checks?.[cid]?.scene;
   if(scene&&!replayScenes.has(scene))relatedScenes.add(scene);
  }
 }

 for(const entry of directTests){
  const test=entry[0];
  if(entry.some(f=>files.has(f))&&fs.existsSync(project(test)))
   (test.endsWith('.py')?serviceTests:nodeTests).add(test);
 }
 for(const file of files){
  const route=reviewRoute(file);
  if(route.scenes.length){
   reviewHints.push({file,...route});
   for(const scene of route.scenes)replayScenes.add(scene);
   if(!file.startsWith('核心/OS/AIDEBUG/'))needsExeRebuild=true;
   if(route.kind==='diagnostic'){
    for(const f of ['workspace-impact','cultivation','situation'])nodeTests.add('中枢/AIDEBUG/'+f+'.test.mjs');
   }
  }
  if(file==='核心/OS/Client/Desktop/host/extensions.cjs'){
   nodeTests.add('核心/OS/Client/Desktop/test/extension-broadcast.test.cjs');
   replayScenes.add('browser');
  }
  if(file.startsWith('核心/OS/Program/official/link/')){
   nodeTests.add('核心/OS/Client/Desktop/test/link-observation.test.cjs');
   nodeTests.add('核心/OS/AIDEBUG/ui-probe/link-standalone.test.cjs');
   for(const name of ['link-board-test.py','link-plans-test.py','link-join.test.py','link-archive-test.py'])
    serviceTests.add('核心/OS/AIDEBUG/ui-probe/'+name);
   replayScenes.add('link');
  }
  if(file==='中枢/UI/chat-tool-stream.mjs'||file.endsWith('/ui/program-agent-overlay.mjs')){
   nodeTests.add('中枢/Agent/program-stream.test.mjs');
   nodeTests.add('中枢/UI/chat-tool-stream.test.mjs');
   for(const scene of programStream)replayScenes.add(scene);
  }
  if(file.startsWith('核心/OS/API/request/')||file==='核心/OS/Core/matrix_agent_runtime.go'){
   needsAgentBridge=true;
   for(const scene of ['models','eyra','workspace','studio'])replayScenes.add(scene);
  }
  if(!route.scenes.length&&!nodeTests.has(file)&&!declaredFiles.has(file)&&!edges.some(e=>e.source?.file===file)&&
     (!/\.(?:[cm]?js|json|html|css|py|go|sum|mod|ps1|md|png|txt|ico)$/i.test(file)||!/^(?:中枢\/(?:AIDEBUG|Core|Agent|UI)\/|核心\/OS\/(?:Client\/Desktop|Program\/(?:official\/link|workspace))\/)/.test(file)&&
     !(file.startsWith('核心/OS/')&&file.endsWith('.go')))){
    unmapped.push({file,reason:'没有匹配的节点、依赖声明或验证规则，请核对入口与消费方'});
  }
  if(/^(?:中枢\/AIDEBUG\/(?:project-atlas|project-sources|code-city|city-index|city-guide|hub)\.mjs|核心\/OS\/Core\/workspace_(?:observe|host)\.go)$/.test(file)){
   nodeTests.add('中枢/AIDEBUG/project-atlas.test.mjs');
   nodeTests.add('中枢/AIDEBUG/city-index.test.mjs');
   replayScenes.add('center');
  }
  if(file.startsWith('核心/OS/Program/workspace/')){
   nodeTests.add('核心/OS/Client/Desktop/test/canvas-artist-identity.test.cjs');
   for(const scene of ['studio','workspace','partners'])replayScenes.add(scene);
   if(/(?:artist|board|workspace)\.(?:mjs|css)$|iris\.png$/.test(file)){
    replayScenes.add('capacity');replayScenes.add('contacts');
   }
  }
  if(file.endsWith('.go')){
   needsExeRebuild=true;
   if(file.startsWith('核心/OS/Core/'))goPackages.add('核心/OS/Core');
   else if(file.startsWith('核心/OS/API/'))goPackages.add('核心/OS/API');
   else if(file.startsWith('核心/OS/Tool/'))goPackages.add('核心/OS/Tool');
   else{
    const dir=path.posix.normalize(path.posix.dirname(file));
    if(dir.startsWith('核心/OS/')&&!dir.split('/').includes('..'))goPackages.add(dir);
   }
   if(/workspace_observe|matrix_control/.test(file))needsCockpitSandbox=true;
   if(/provider|codec|responses|gemini|chat|anthropic|retry|cache/.test(file))needsAgentBridge=true;
  }
  if(file==='中枢/AIDEBUG/health-replay.mjs'||file==='核心/OS/Client/Desktop/ui/health-model.mjs'){
   nodeTests.add('中枢/AIDEBUG/health-model.test.mjs');
  }
  if(file.startsWith('核心/OS/Client/Desktop/')){
   desktopChecks.add('syntax');
   desktopChecks.add('test');
   if(/\/(host|src)\//.test(file))needsExeRebuild=true;
   if(/module-dock|cockpit-actions|dock-surfaces/.test(file)){
    nodeTests.add('中枢/AIDEBUG/cockpit.test.mjs');
    needsCockpitSandbox=true;
   }
  }
  if(file.startsWith('中枢/AIDEBUG/知识库/')||
    /^(?:中枢\/AIDEBUG\/(?:knowledge-links(?:\.test)?|module-ledger|hub|map)\.mjs|中枢\/Core\/editions\/modules\.json|核心\/OS\/Theme\/runtime\/markdown\.mjs)$/.test(file)){
   nodeTests.add('中枢/AIDEBUG/knowledge-links.test.mjs');
   replayScenes.add('center');
   if(file==='核心/OS/Theme/runtime/markdown.mjs')replayScenes.add('reading');
  }
  if(/^(?:中枢\/AIDEBUG\/growth(?:\.test)?\.(?:mjs|css)|核心\/OS\/Client\/Desktop\/(?:host|test)\/growth-surface(?:\.test)?\.cjs)$/.test(file)){
   nodeTests.add('中枢/AIDEBUG/growth.test.mjs');
   nodeTests.add('核心/OS/Client/Desktop/test/growth-surface.test.cjs');
   nodeTests.add('核心/OS/Client/Desktop/test/growth-observation.test.cjs');
   replayScenes.add('center');
  }
  if(file.startsWith('中枢/AIDEBUG/')){
   if(/^(?:中枢\/AIDEBUG\/)(?:map|growth|neural-|board-observer|city-|branch-|order-telemetry|visualizers|library-preview)/.test(file)){
    nodeTests.add('中枢/AIDEBUG/neural-labels.test.mjs');
    nodeTests.add('中枢/AIDEBUG/neural-plane.test.mjs');
    if(/visualizers/.test(file))nodeTests.add('中枢/AIDEBUG/visualizers-readout.test.mjs');
   }
   if(/situation|neural-chip|health-model|runtime-immune|live-diagnostics/.test(file)){
    nodeTests.add('中枢/AIDEBUG/situation.test.mjs');
    nodeTests.add('中枢/AIDEBUG/order-telemetry.test.mjs');
    nodeTests.add('中枢/AIDEBUG/city-index.test.mjs');
    replayScenes.add('center');
   }
   if(/cockpit|runtime-telemetry|runtime-health|desktop-status|subsystem-index|evidence-plan|self-heal|agent-handoff|assurance|task-trace|verification-coverage|health-trends|repair-check|diagnostic-history|cultivation-review|hub\.mjs/.test(file)){
    nodeTests.add('中枢/AIDEBUG/cockpit.test.mjs');
    nodeTests.add('中枢/AIDEBUG/runtime-health.test.mjs');
    nodeTests.add('中枢/AIDEBUG/runtime-health-sensing.test.mjs');
    nodeTests.add('中枢/AIDEBUG/evidence-plan.test.mjs');
    nodeTests.add('中枢/AIDEBUG/self-heal.test.mjs');
    nodeTests.add('中枢/AIDEBUG/agent-handoff.test.mjs');
    for(const test of ['assurance','task-trace','verification-coverage','health-trends','repair-check','diagnostic-history'])
     nodeTests.add('中枢/AIDEBUG/'+test+'.test.mjs');
    nodeTests.add('中枢/AIDEBUG/cultivation-review.test.mjs');
    nodeTests.add('中枢/AIDEBUG/workspace-impact.test.mjs');
    nodeTests.add('中枢/Agent/ecosystem.test.mjs');
    needsCockpitSandbox=true;
   }
   if(/link-/.test(file))nodeTests.add('中枢/AIDEBUG/link-coordination.test.mjs');
   if(/joint-candidate|联合候选|link-(?:queue|publication)|project-sources/.test(file))nodeTests.add('中枢/AIDEBUG/joint-candidate.test.mjs');
   if(/verification|coverage|provenance/.test(file)){
    nodeTests.add('中枢/AIDEBUG/verification.test.mjs');
    nodeTests.add('中枢/AIDEBUG/coverage.test.mjs');
    nodeTests.add('中枢/AIDEBUG/provenance.test.mjs');
   }
  }
  if(file.startsWith('中枢/Agent/')){
   nodeTests.add('中枢/Agent/ecosystem.test.mjs');
   nodeTests.add('中枢/Agent/center-eval.test.mjs');
   nodeTests.add('中枢/AIDEBUG/cockpit.test.mjs');
   if(/protocol-codec|brain-gateway|shell-client|sandbox-runner|config-sanitizer/.test(file))needsAgentBridge=true;
   if(/shell-client|sandbox-runner|cli|ecosystem|mcp-server/.test(file))needsCockpitSandbox=true;
  }
  if(file.startsWith('中枢/UI/')){
   const uiTests=fs.existsSync(project('中枢/UI'))
    ?fs.readdirSync(project('中枢/UI')).filter(f=>f.endsWith('.test.mjs')).map(f=>'中枢/UI/'+f)
    :[];
   for(const t of uiTests)nodeTests.add(t);
  }
  if(file.startsWith('中枢/Core/'))needsExeRebuild=true;
 }

 for(const scene of replayScenes)relatedScenes.delete(scene);
 const existingNodeTests=[...nodeTests].filter(f=>fs.existsSync(project(f))).sort();
 const sortedGo=[...goPackages].sort();
 const sortedScenes=[...replayScenes].sort();
 const commands=[];
 for(const pkg of sortedGo){
  commands.push({stage:'go',cwd:pkg,command:'go vet ./... && go test -count=1 ./...'});
 }
 if(desktopChecks.size){
  commands.push({stage:'desktop',cwd:'核心/OS/Client/Desktop',command:'node ./tools/check.cjs syntax && node ./tools/check.cjs test'});
 }
 if(existingNodeTests.length){
  commands.push({stage:'node-unit',cwd:'.',command:'node --test '+existingNodeTests.map(f=>'./'+f).join(' ')});
 }
 for(const test of serviceTests){
  commands.push({stage:'link-service',cwd:'.',command:'& ./核心/OS/Program/official/link/product/runtime/python/python.exe -B -X utf8 ./'+test});
 }
 if(needsExeRebuild){
  commands.push({stage:'build',cwd:'.',command:'& ./中枢/AIDEBUG/quiet.ps1 { & ./中枢/Core/build.ps1 -SkipTests }'});
 }
 if(needsAgentBridge||needsCockpitSandbox){
  const filesToRun=[
   ...(needsAgentBridge?['./中枢/Agent/agent-bridge.test.mjs']:[]),
   ...(needsCockpitSandbox?['./中枢/Agent/cockpit-sandbox.test.mjs']:[]),
  ];
  commands.push({stage:'sandbox',cwd:'.',command:'node --test --test-concurrency=1 '+filesToRun.join(' ')});
 }
 for(const scene of sortedScenes){
  commands.push({stage:'replay',cwd:'.',command:`node ./中枢/AIDEBUG/hub.mjs replay ${scene} --isolated`});
 }
 if(!commands.length&&!unmapped.length)for(const file of inputs)unmapped.push({file,reason:'入口未登记可执行检查'});
 return {
  schema:'aieyra.hub.smart-verify/1',
  serviceTests:[...serviceTests],unmapped,reviewHints,
  inputs,
  affectedNodes:[...nodeIds].sort(),
  impactedNeighbors:expandedNodes.size,
  goPackages:sortedGo,
  nodeTests:existingNodeTests,
  desktopChecks:[...desktopChecks],
  replayScenes:sortedScenes,
  relatedScenes:[...relatedScenes].sort(),
  needsExeRebuild,
  needsAgentBridge,
  needsCockpitSandbox,
  commands,
 };
}
