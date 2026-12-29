import assert from 'node:assert/strict';
import test from 'node:test';
import {planEvidenceRefresh} from './evidence-plan.mjs';
import {synthesizeHealPlan,formatHealPlan} from './self-heal.mjs';

const graph={
 nodes:{
  'browser.surface':{id:'browser.surface',label:'浏览器',source:{file:'核心/OS/Client/Desktop/ui/browser.mjs'}},
  'hub.map':{id:'hub.map',label:'中枢运行态势',source:{file:'中枢/AIDEBUG/map.mjs'}},
  'code.canvas':{id:'code.canvas',label:'Code 画布',source:{file:'核心/OS/Program/code/code.mjs'}},
  'link.presence':{id:'link.presence',label:'Link 工位状态',source:{file:'中枢/AIDEBUG/link-status.mjs'}},
  'link.sharing':{id:'link.sharing',label:'Link 项目动态',source:{file:'中枢/AIDEBUG/link-status.mjs'}},
  'hub.cultivation':{id:'hub.cultivation',label:'栽培体系',source:{file:'中枢/AIDEBUG/cultivation-review.mjs'}},
 },
};

test('synthesizeHealPlan fuses doctor, sense, link, evidence-plan and review-digest with safety boundaries and secret scrubbing',()=>{
 const plan=synthesizeHealPlan({
  buildId:'2ac0b0555a8a',
  graph,
  now:1800000000000,
  doctor:{
   topAlerts:[
    {severity:'critical',source:'Logs/reports/os',nodeId:'browser.surface',count:1,message:'浏览器失败 sk-secret-token-9999（未关闭 1 条 / 未读 1 条 · 早于当前构建）'},
    {severity:'critical',source:'os-dock.log',nodeId:'code.canvas',count:2,message:'宿主异常 ipc-error · codeMap:Error (2 次)'},
    {severity:'advisory',source:'os-dock.log',nodeId:'browser.surface',count:6,message:'早于磁盘构建的宿主记录'},
   ],
  },
  sense:{
   online:true,
   signals:[
    {node:'hub.map',kind:'frame',unit:'ms',value:69.3,threshold:33.34,status:'watch',rising:false},
    {node:'code.canvas',kind:'switch',unit:'ms',value:471.1,threshold:200,status:'alert',rising:true},
    {node:'link.canvas',kind:'switch',unit:'ms',value:117.1,threshold:200,status:'learning',rising:false},
   ],
  },
  link:{
   office:'online',
   issues:0,
   perception:{
    awaitingAck:{over600Seats:1},
    blocking:{tasks:0,expiredWithWork:1},
   },
  },
  evidencePlan:{
   buildId:'2ac0b0555a8a',
   steps:[
    {rank:1,scene:'center',command:'node ./中枢/AIDEBUG/hub.mjs replay center --isolated',failedChecks:0,checksUnlocked:12,newNodesCovered:28,totalSceneNodes:28,sampleNodes:['hub.map'],cumulativeNodeCoveragePct:24},
   ],
  },
  reviewDigest:{
   build:'2ac0b0555a8a',
   summary:{suppliersPending:51,itemsPending:160,itemsReady:0},
   blockerCounts:[{reason:'供给者未启用',count:160}],
  },
 });

 assert.equal(plan.schema,'aieyra.hub.heal-plan/1');
 assert.equal(plan.state,'action_required');
 assert.deepEqual(plan.safetyBoundary,{proposeOnly:true,autoMutate:false,autoApprove:false,requiresHumanOrLeadReview:true});
 assert.doesNotMatch(JSON.stringify(plan),/sk-secret-token-9999/,'secrets must be scrubbed');
 const preBuildItem=plan.items.find(i=>i.origin==='doctor'&&i.nodeId==='browser.surface');
 assert.equal(preBuildItem.preBuild,true);
 assert.equal(preBuildItem.priority,'P1','pre-build system notice ranks below active current-build P0 faults');
 const activeDocItem=plan.items.find(i=>i.origin==='doctor'&&i.nodeId==='code.canvas');
 assert.equal(activeDocItem.priority,'P0');
 assert.equal(activeDocItem.sourceFile,'核心/OS/Program/code/code.mjs');
 assert.ok(plan.items.some(i=>i.category==='perf_anomaly'&&i.nodeId==='hub.map'&&i.priority==='P1'));
 assert.ok(plan.items.some(i=>i.category==='perf_anomaly'&&i.nodeId==='code.canvas'&&i.priority==='P0'));
 assert.ok(plan.items.some(i=>i.category==='collab_block'&&i.nodeId==='link.presence'&&i.priority==='P0'));
 assert.ok(plan.items.some(i=>i.category==='collab_block'&&i.nodeId==='link.sharing'&&i.priority==='P1'));
 assert.ok(plan.items.some(i=>i.category==='evidence_gap'&&i.reproduce.includes('replay center --isolated')));
 assert.ok(plan.items.some(i=>i.category==='review_backlog'&&i.reproduce==='node ./中枢/AIDEBUG/hub.mjs review digest'));
 const text=formatHealPlan(plan);
 assert.match(text,/中枢自诊断与修复工单规划/);
 assert.match(text,/绝不自动改码或代批验收/);
});

test('synthesizeHealPlan stays healthy with zero fabricated items when all signals are clean or offline',()=>{
 const plan=synthesizeHealPlan({
  doctor:{topAlerts:[]},
  sense:{online:false},
  link:{office:'offline'},
  evidencePlan:{steps:[]},
  reviewDigest:{summary:{suppliersPending:0,itemsPending:0,itemsReady:0},blockerCounts:[]},
 });
 assert.equal(plan.state,'healthy');
 assert.equal(plan.items.length,0);
 assert.equal(plan.signalGaps.length,2);
});

test('synthesizeHealPlan propagates riskAdvisory into evidence_gap packets without escalating non-failing scenes to P0',()=>{
 const plan=synthesizeHealPlan({
  buildId:'2ac0b0555a8a',
  graph,
  now:1800000000000,
  evidencePlan:{
   buildId:'2ac0b0555a8a',
   steps:[
    {
     rank:1,
     scene:'center',
     command:'node ./中枢/AIDEBUG/hub.mjs replay center --isolated',
     failedChecks:0,
     checksUnlocked:12,
     newNodesCovered:28,
     totalSceneNodes:28,
     sampleNodes:['hub.map'],
     cumulativeNodeCoveragePct:24,
     riskAdvisory:{riskScore:0.88,historicalFailRate:0.42,runs:21,failures:9},
    },
   ],
  },
 });
 assert.equal(plan.items.length,1);
 assert.equal(plan.items[0].priority,'P2','riskAdvisory must never escalate non-failing evidence_gap to P0');
 assert.equal(plan.items[0].riskAdvisory.failures,9);
 assert.match(plan.items[0].symptom,/历史失效率 42% \(9\/21\)/);
 assert.equal(plan.counts.p0,0);
 assert.equal(plan.counts.p2,1);
});

test('synthesizeHealPlan escalates unmapped orphan failures to P0 and incorporates program review and localPulse growth gaps',()=>{
 const plan=synthesizeHealPlan({
  buildId:'2ac0b0555a8a',
  graph,
  now:1800000000000,
  evidencePlan:{
   buildId:'2ac0b0555a8a',
   steps:[],
   orphanChecks:[{id:'orphan.fail.check',status:'fail',nodes:['hub.map']}],
  },
  programs:{state:'review',stage:'核对工具回执'},
  localPulse:{
   schema:'aieyra.central.growth-pulse/1',
   observations:220,
   memories:0,
   situation:{freshness:'stale'},
  },
 });
 assert.equal(plan.state,'action_required');
 assert.ok(plan.items.some(i=>i.priority==='P0'&&i.category==='evidence_gap'&&i.symptom.includes('orphan.fail.check')));
 assert.ok(plan.items.some(i=>i.priority==='P1'&&i.category==='program_verify'&&i.reproduce.includes('agent-test --isolated')));
 assert.ok(plan.items.some(i=>i.priority==='P2'&&i.category==='subconscious_growth'&&i.reproduce.includes('local observe-os')));
 assert.ok(plan.items.some(i=>i.priority==='P2'&&i.category==='subconscious_growth'&&i.reproduce.includes('local distill-memories')));
 assert.equal(plan.safetyBoundary.proposeOnly,true);
 assert.equal(plan.safetyBoundary.autoApprove,false);
});

test('late unmapped failure and older truncated previews cannot report healthy',()=>{
 const rows=Array.from({length:20},(_,i)=>({id:'orphan.'+i,status:'unknown'}));
 const evidencePlan=planEvidenceRefresh({},[...rows,{id:'late.fail',status:'fail'}]);
 for(const preview of [evidencePlan,{...evidencePlan,orphanChecks:rows}]){
  const p=synthesizeHealPlan({evidencePlan:preview,graph});
  assert.equal(p.state,'action_required');
  assert.ok(p.items.some(i=>i.priority==='P0'&&i.category==='evidence_gap'&&i.reproduce.endsWith('evidence-plan --json')));
 }
 const watch=synthesizeHealPlan({evidencePlan:planEvidenceRefresh({},rows)});
 assert.equal(watch.state,'watch');
 assert.equal(watch.counts.p0,0);
});

test('foreign evidence and reviews cannot dispatch stale repairs or promote a stale alert',()=>{
 const evidencePlan=planEvidenceRefresh({},[{id:'old',scene:'stale',status:'fail'}],null,{buildId:'previous'});
 const p=synthesizeHealPlan({buildId:'current',evidencePlan,sense:{online:true,signals:[{node:'hub.map',kind:'frame',status:'alert',stale:true}]},
  reviewDigest:{build:'previous',summary:{itemsPending:4,itemsReady:4}}});
 assert.equal(p.state,'watch');
 assert.equal(p.buildId,'current');
 assert.ok(!JSON.stringify(p.items).includes('replay stale'));
 assert.ok(!p.items.some(i=>i.origin==='review-digest'||i.origin==='sense'));
 assert.ok(p.signalGaps.some(s=>s.includes('构建')));
});

test('the repair plan distinguishes a review replay from a coverage failure',()=>{
 const cmd='node ./中枢/AIDEBUG/hub.mjs replay center --isolated';
 const p=synthesizeHealPlan({evidencePlan:{steps:[{scene:'center',command:cmd,reviewNodesCovered:1,reviewOnlyChecks:1,failedChecks:0,checksUnlocked:0}]}});
 const item=p.items.find(i=>i.reproduce===cmd);
 assert.equal(item.priority,'P2');
 assert.match(item.symptom,/复核补测/);
 assert.doesNotMatch(item.symptom,/缺同版|undefined/);
 assert.match(item.recoveryCriteria,/复核/);
});

test('a known runtime mismatch replaces even an older replay suggestion with a read-only target and keeps failures on watch',()=>{
 const buildId='a'.repeat(32);
 const step={scene:'center',command:'node ./中枢/AIDEBUG/hub.mjs replay center --isolated',sampleChecks:['center.map'],
  failedChecks:1,totalSceneNodes:1,sampleNodes:['hub.map']};
 const make=(workspace,patch={})=>synthesizeHealPlan({buildId,workspace,graph,evidencePlan:{buildId,steps:[{...step,...patch}]}});
 for(const workspace of ['mismatch','unknown']){
  const p=make(workspace);
  assert.equal(p.items[0].priority,'P0');
  assert.equal(p.items[0].replayBlocker,'map.runtime-build');
  assert.match(p.items[0].reproduce,/repair-check check:center.map --json/);
  assert.doesNotMatch(formatHealPlan(p),/replay center --isolated/);
  assert.equal(p.handoff.proposals.length,0);
  assert.match(p.handoff.watch[0].verify,/先核对隔离候选版/);
 }
 const expired=make('mismatch',{failedChecks:0,checksUnlocked:14,newNodesCovered:30,cumulativeNodeCoveragePct:25});
 assert.equal(expired.items[0].priority,'P2');
 assert.match(expired.items[0].reproduce,/只读核对/);
 const unsafe=make('mismatch',{sampleChecks:['other.doc','x --isolated'],command:'old command'});
 assert.doesNotMatch(unsafe.items[0].reproduce,/old command|--isolated/);
 const aligned=make('match');
 assert.equal(aligned.items[0].reproduce,step.command);
 assert.equal(aligned.items[0].replayBlocker,undefined);
 assert.equal(aligned.handoff.proposals.length,1);
});

test('收件积压不与降级合并，不为新消息或已清空的旧样本重复派工',()=>{
 const read=(ack,inbound,office='online')=>synthesizeHealPlan({graph,link:{office,
  perception:{awaitingAck:ack,inbound}}});
 const inbound={observed:3,degraded:1,nativeUnconfirmed:null,affected:1};
 for(const ack of [{messages:1,delayed:0},{messages:0,delayed:3},{messages:1,delayed:null},{messages:1,delayed:'PRIVATE'}]){
  assert.equal(read(ack).items.length,0);
 }
 const delayed={messages:4,delayed:2,over600Seats:0};
 assert.equal(read(delayed,inbound,'offline').items.length,0);
 const plan=read(delayed,inbound);
 assert.deepEqual(plan.items.map(i=>i.blocker),['inbound','delayed']);
 assert.match(formatHealPlan(plan),/4 条待签收.*2 条等待/);
 assert.doesNotMatch(formatHealPlan(plan),/原窗口接收未确认|6 条待签收/);
 assert.equal(plan.safetyBoundary.autoMutate,false);
 assert.deepEqual(read({...delayed,over600Seats:2}).items.map(i=>i.blocker),['ack']);
 assert.equal(read(null,{...inbound,affected:10}).items.length,0);
});
