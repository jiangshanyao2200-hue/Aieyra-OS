import assert from 'node:assert/strict';
import test from 'node:test';
import {buildGrowthStatus,formatGrowthStatus,growthStatusSchema,readLocalGrowthPulse} from './growth-report.mjs';
import {planEvidenceRefresh} from './evidence-plan.mjs';

test('buildGrowthStatus fuses cultivation, subconscious, evidence and programs without mixing token buckets or forging approvals',()=>{
 const report=buildGrowthStatus({
  buildId:'2ac0b0555a8a',
  now:1800000000000,
  growthFlow:{
   schema:'aieyra.growth.flow/1',
   fleet:{total:68,active:0,pending:68,paused:0,revoked:0},
   sources:{
    metered:{receipts:384,input:36639234,output:264282,cached:33362086,cacheKnown:370},
    estimated:{receipts:19,input:953580,output:168,cached:null,cacheKnown:0},
    claimed:{receipts:34,input:189408644,output:681997,cached:186660515,cacheKnown:34},
    unknown:{receipts:240,input:null,output:null,cached:null,cacheKnown:0},
   },
   unassigned:167,
   tasks:{total:141,completed:140,linked:36,blocked:0,interrupted:1,ready:0,doing:0,paused:0},
   queue:{pending:169,awaitingActivation:169,unmappedPending:0,held:0,accepted:0,rejected:0,reverted:0},
   next:{kind:'supplier',node:'hub.sensing',reason:'待启用'},
  },
  reviewDigest:{
   schema:'aieyra.cultivation.review-digest/1',
   build:'2ac0b0555a8a',
   revision:220,
   summary:{suppliersPending:68,itemsPending:169,itemsReady:0},
   blockerCounts:[{reason:'供给者未启用',count:169}],
  },
  localPulse:{
   schema:'aieyra.central.growth-pulse/1',
   observations:220,
   memories:0,
   examples:220,
   situation:{state:'unknown',freshness:'stale',ageSeconds:1200},
   learning:{latest:'completed',outcome:'候选通过验证',forecastScored:64,forecastBrier:0.0879,forecastFailRate:0.1515},
   activeModel:{version:'1a592d0adb993d023a6e',algorithm:'structured-hierarchical-eb/4',validationAccuracy:0.9318,validationMacroF1:0.9229,validationBrier:0.1054,validationEce:0.0514},
   inferenceP95Ms:20.4,
   riskSummary:{modelVersion:'1a592d0adb993d023a6e',sceneCount:23,topScenes:[{scene:'center',riskScore:0.62,historicalFailRate:0.55,runs:31,failures:19}]},
  },
  evidencePlan:{
   buildId:'2ac0b0555a8a',
   riskModelVersion:'1a592d0adb993d023a6e',
   baseline:{totalNodes:116,nodesWithNonStaticChecks:116,nodesWithCurrentNonStaticEvidence:0,gradeableNodes:0,nonStaticFailed:0,nonStaticPending:134},
   steps:[{rank:1,scene:'center',command:'node ./中枢/AIDEBUG/hub.mjs replay center --isolated',failedChecks:0,checksUnlocked:12,newNodesCovered:29,cumulativeNodeCoveragePct:25}],
  },
  programs:{state:'other-build',completed:null,total:null,stage:null},
 });

 assert.equal(report.schema,growthStatusSchema);
 assert.deepEqual(report.safetyBoundary,{readOnly:true,proposeOnly:true,autoApprove:false,autoMutate:false});
 assert.equal(report.cultivation.sources.metered.receipts,384);
 assert.equal(report.cultivation.sources.metered.input,36639234);
 assert.equal(report.cultivation.sources.unknown.input,null,'unknown bucket must never fabricate 0 tokens');
 assert.equal(report.subconscious.available,true);
 assert.equal(report.subconscious.activeModel.version,'1a592d0adb993d023a6e');
 assert.equal(report.evidence.coveragePct,0);
 assert.equal(report.evidence.topSteps[0].scene,'center');
 assert.ok(report.nextActions.some(a=>a.area==='evidence'&&a.priority==='P1'));
 assert.ok(report.nextActions.some(a=>a.area==='cultivation'&&a.command.includes('review digest')));
 assert.ok(report.nextActions.some(a=>a.area==='programs'));
 assert.ok(report.nextActions.some(a=>a.area==='subconscious'));

 const text=formatGrowthStatus(report);
 assert.match(text,/Aieyra OS 成长全景报告/);
 assert.match(text,/1a592d0adb993d023a6e/);
 assert.match(text,/前瞻 Brier 0\.0879 \(64 条\)/);
 assert.match(text,/按来源分桶，不混加/);
});

test('readLocalGrowthPulse handles valid payload and fails closed to null on error or wrong schema',()=>{
 const ok=readLocalGrowthPulse({
  spawn:()=>({status:0,stdout:JSON.stringify({schema:'aieyra.central.growth-pulse/1',examples:10}),stderr:''}),
 });
 assert.equal(ok.examples,10);
 assert.equal(readLocalGrowthPulse({spawn:()=>({status:1,stdout:'',stderr:'err'})}),null);
 assert.equal(readLocalGrowthPulse({spawn:()=>({status:0,stdout:'{bad',stderr:''})}),null);
 assert.equal(readLocalGrowthPulse({spawn:()=>({status:0,stdout:JSON.stringify({schema:'wrong/1'}),stderr:''})}),null);
});

function plan(...rows){
 return planEvidenceRefresh({nodes:[{id:'hub.growth',checkIds:rows.map(r=>r.id)}]},rows,null,{buildId:'current'});
}

test('a passed check covers its node without erasing overdue, blocked or unknown checks',()=>{
 for(const status of ['expired','blocked','unknown','pass']){
  const evidencePlan=plan({id:'center.map',status:'pass',scene:'center'},{id:'center.growth',status,scene:'center'});
  const report=buildGrowthStatus({evidencePlan});
  assert.equal(report.evidence.coveragePct,100);
  if(status==='pass'){assert.deepEqual(report.nextActions,[]);continue;}
  assert.equal(report.nextActions.length,1);
  assert.equal(report.nextActions[0].command,evidencePlan.steps[0].command);
  assert.equal(report.evidence.topSteps[0][status+'Checks'],1);
  assert.ok(report.nextActions[0].reason.includes({expired:'过期',blocked:'受阻',unknown:'未验'}[status]));
 }
});

test('an unmapped failure does not blame another scene, and a failed agent replay is recommended once',()=>{
 const orphan={id:'orphan',status:'fail'};
 for(const rows of [[orphan],[orphan,{id:'center.growth',scene:'center',status:'expired'}]]){
  const report=buildGrowthStatus({evidencePlan:plan(...rows)});
  assert.equal(report.evidence.orphanCheckCount,1);
  assert.deepEqual(report.nextActions.filter(a=>a.priority==='P0').map(a=>a.command),
   ['node ./中枢/AIDEBUG/hub.mjs evidence-plan --json']);
  assert.equal(report.nextActions.length,rows.length);
 }
 const evidencePlan=plan({id:'agent.one',scene:'agent-test',status:'fail'});
 const report=buildGrowthStatus({evidencePlan,programs:{state:'review'}});
 assert.equal(report.nextActions.length,1);
 assert.equal(report.nextActions[0].priority,'P0');
 assert.equal(report.nextActions[0].command,evidencePlan.steps[0].command);
});

test('another build cannot supply current evidence, a replay target or ready reviews',()=>{
 const report=buildGrowthStatus({buildId:'new',evidencePlan:plan({id:'center.growth',scene:'center',status:'fail'}),
  reviewDigest:{build:'old',summary:{itemsReady:2}},growthFlow:{schema:'aieyra.growth.flow/1',queue:{pending:2}}});
 assert.equal(report.evidence.available,false);
 assert.equal(report.evidence.state,'other-build');
 assert.equal(report.cultivation.review,null);
 assert.doesNotMatch(formatGrowthStatus(report),/同版证据|replay center|可立即验收/);
 assert.match(formatGrowthStatus(report),/其他构建/);
});

test('interrupted and blocked tasks point back to public nodes without exposing task data',()=>{
 const growthFlow={schema:'aieyra.growth.flow/1',tasks:{interrupted:2,blocked:1,private:'private-note'},
  next:{kind:'review',node:'hub.local',draft:'private-note'},queue:{pending:1},
  nodes:[{node:'hub.local',blocked:1,interrupted:0,task:'private-note'},
   {node:'hub.growth',interrupted:2,blocked:null,owner:'private-note'},
   {node:'hub.engine',blocked:null,interrupted:null}]};
 const report=buildGrowthStatus({growthFlow});
 assert.deepEqual(report.cultivation.stalledNodes,[{node:'hub.local',interrupted:0,blocked:1},{node:'hub.growth',interrupted:2,blocked:null}]);
 assert.doesNotMatch(JSON.stringify(report),/private-note/);
 assert.match(formatGrowthStatus(report),/hub.growth · 中断 2 · 受阻 —/);
 assert.ok(report.nextActions.some(a=>a.command.endsWith('module hub.growth --json')));
 assert.ok(report.nextActions.some(a=>a.command.endsWith('review digest')));
 assert.equal(report.safetyBoundary.autoMutate,false);
 growthFlow.nodes.length=1;
 assert.ok(buildGrowthStatus({growthFlow}).nextActions.some(a=>a.command.endsWith('module hub.local --json')));
});

test('old local observations call for a read-only sense check, never a training run',()=>{
 for(const freshness of ['stale','fresh']){
  const localPulse={schema:'aieyra.central.growth-pulse/1',situation:{freshness}};
  const report=buildGrowthStatus({localPulse});
  assert.deepEqual(report.nextActions.map(a=>a.command),freshness==='stale'?['node ./中枢/AIDEBUG/hub.mjs sense --json']:[]);
 }
});
test('missing accounting cannot become zero supply or a partial token total',()=>{
 const empty=formatGrowthStatus(buildGrowthStatus());
 assert.match(empty,/账本暂不可用/);
 assert.doesNotMatch(empty,/共 0 席|系统实报/);
 const reportFor=b=>buildGrowthStatus({growthFlow:{schema:'aieyra.growth.flow/1',sources:{metered:{receipts:1,...b}}}});
 for(const input of [null,undefined,-2,0.3,Number.MAX_SAFE_INTEGER]){
  assert.match(formatGrowthStatus(reportFor({input,output:9})),/系统实报 1 条 \(—\)/);
 }
 assert.equal(reportFor({input:4,cached:5}).cultivation.sources.metered.cached,null);
 assert.match(formatGrowthStatus(reportFor({input:0,output:0})),/系统实报 1 条 \(0\)/);
});
test('the binding ceiling and actual independent review count remain distinct',()=>{
 const growthFlow={schema:'aieyra.growth.flow/1',queue:{pending:10}};
 const summary={itemsEligible:4,itemsReady:2,itemsSharingEvidence:2,singleRunCapacity:6};
 const report=buildGrowthStatus({growthFlow,reviewDigest:{summary}});
 assert.equal(report.cultivation.review.itemsSharingEvidence,2);
 const pressure=buildGrowthStatus({growthFlow,reviewDigest:{summary,reviewPressure:{minRounds:4,unbound:0}}});
 assert.equal(pressure.cultivation.review.minEvidenceRounds,4);
 assert.match(formatGrowthStatus(pressure),/至少需 4 轮/);
 assert.match(formatGrowthStatus(report),/最多支持 6 项候选，当前可独立复核 2 项/);
 assert.doesNotMatch(formatGrowthStatus(buildGrowthStatus({growthFlow,reviewDigest:{summary:{}}})),/最多支持/);
});

test('mixed mapped and orphan failures retain separate P0 work and distinguish partial from complete',()=>{
 const evidencePlan=plan({id:'a',status:'pass',scene:'center'},{id:'b',status:'fail',scene:'center'},
  {id:'c',status:'fail'},{id:'d',status:'expired',scene:'center'},{id:'e',status:'blocked',scene:'center'},{id:'f',status:'unknown'});
 const report=buildGrowthStatus({evidencePlan}),e=report.evidence;
 assert.equal(report.nextActions.filter(a=>a.area==='evidence'&&a.priority==='P0').length,2);
 assert.equal(e.nodesWithCurrentNonStaticEvidence,1);
 assert.equal(e.nodesFullyEvidenced,0);
 assert.equal(e.orphanFailedCount,1);
 assert.deepEqual([e.nonStaticExpired,e.nonStaticBlocked,e.nonStaticUnknown],[1,1,1]);
 assert.match(formatGrowthStatus(report),/完备覆盖 0\/1/);
 assert.doesNotMatch(formatGrowthStatus(buildGrowthStatus({evidencePlan:{steps:[],baseline:{}}})),/完备覆盖 0/);
});

test('growth preserves the snapshot blocker and cannot offer review on unverified counts',()=>{
 const report=buildGrowthStatus({buildId:'v',growthFlow:{schema:'aieyra.growth.flow/1',queue:{pending:2}},
  reviewDigest:{build:null,issue:'缺少当前构建的有效快照',summary:{itemsPending:2,itemsEligible:1,itemsReady:1}}});
 assert.equal(report.cultivation.review.itemsReady,0);
 assert.equal(report.cultivation.review.itemsEligible,0);
 assert.equal(report.cultivation.review.issue,'缺少当前构建的有效快照');
 assert.match(formatGrowthStatus(report),/缺少当前构建的有效快照/);
 assert.ok(report.nextActions.some(a=>a.area==='cultivation'&&a.reason.includes('快照')));
});
test('a pass-only review refresh stays actionable at complete baseline coverage',()=>{
 const command='node ./中枢/AIDEBUG/hub.mjs replay center --isolated';
 const report=buildGrowthStatus({evidencePlan:{buildId:'v',baseline:{nodesWithNonStaticChecks:1,nodesWithCurrentNonStaticEvidence:1,nodesFullyEvidenced:1,nonStaticPending:0},
  steps:[{rank:1,scene:'center',command,checksUnlocked:0,failedChecks:0,reviewOnlyChecks:1,reviewNodesCovered:1}]}});
 const action=report.nextActions.find(a=>a.command===command);
 assert.match(action.reason,/复核补测/);
 assert.equal(report.evidence.topSteps[0].reviewNodesCovered,1);
 assert.equal(report.evidence.nonStaticPending,0);
});

test('growth-report projects indexed sourceIndex into subconscious summary and omits unindexed counts',()=>{
 const indexed=buildGrowthStatus({
  localPulse:{
   schema:'aieyra.central.growth-pulse/1',
   observations:10,memories:6,examples:20,
   sourceIndex:{state:'indexed',files:3067,edges:10781},
   situation:{freshness:'fresh'},
  },
 });
 assert.deepEqual(indexed.subconscious.sourceIndex,{state:'indexed',files:3067,edges:10781});
 assert.match(formatGrowthStatus(indexed),/源码索引 3,067 文件 \/ 10,781 边/);

 const missing=buildGrowthStatus({
  localPulse:{schema:'aieyra.central.growth-pulse/1',observations:1,memories:0,examples:0,sourceIndex:{state:'empty',files:0,edges:0}},
 });
 assert.doesNotMatch(formatGrowthStatus(missing),/源码索引/);
});
