import {assessQuality} from './node-quality.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {planEvidenceRefresh,formatEvidencePlan,runGoWithToolchainFallback,readLocalRiskRanking} from './evidence-plan.mjs';

test('planEvidenceRefresh prioritizes failing scenes then maximizes greedy node coverage without forging passes',()=>{
 const network={
  nodes:[
   {id:'n1',checkIds:['map.disk-build','center.map','center.wheel']},
   {id:'n2',checkIds:['center.map','topbar.notices']},
   {id:'n3',checkIds:['topbar.notices','topbar.previews']},
   {id:'n4',checkIds:['studio.orders']},
   {id:'n5',checkIds:['orphan.check']},
  ],
 };
 const rows=[
  {id:'map.disk-build',basis:'static',status:'pass'},
  {id:'center.map',scene:'center',basis:'isolated-window',status:'expired'},
  {id:'center.wheel',scene:'center',basis:'isolated-window',status:'unknown'},
  {id:'topbar.notices',scene:'topbar',basis:'isolated-window',status:'unknown'},
  {id:'topbar.previews',scene:'topbar',basis:'isolated-window',status:'unknown'},
  {id:'studio.orders',scene:'studio',basis:'isolated-window',status:'fail'},
  {id:'orphan.check',scene:null,basis:'runtime',status:'unknown'},
 ];
 const plan=planEvidenceRefresh(network,rows,{buildId:'2ac0b055',nodes:{n1:{measured:1,grade:'—'}}},{buildId:'2ac0b055',now:1800000000000});
 assert.equal(plan.schema,'aieyra.hub.evidence-plan/1');
 assert.equal(plan.provenanceBoundary,'planner_only_no_forged_evidence');
 assert.equal(plan.baseline.staticPassed,1);
 assert.equal(plan.baseline.nonStaticFailed,1);
 assert.equal(plan.baseline.nonStaticPending,6);
 assert.equal(plan.steps[0].scene,'studio','failing scene must rank #1 ahead of larger unknown scenes');
 assert.equal(plan.steps[0].failedChecks,1);
 assert.equal(plan.steps[1].scene,'center','center covers 2 new nodes (n1, n2)');
 assert.equal(plan.steps[2].scene,'topbar','topbar covers 1 additional new node (n3)');
 assert.equal(plan.steps[2].cumulativeNodesCovered,4);
 assert.equal(plan.orphanCheckCount,1);
 assert.equal(plan.orphanChecks[0].id,'orphan.check');
 const text=formatEvidencePlan(plan);
 assert.match(text,/studio/);
 assert.match(text,/replay center --isolated/);
});

test('runGoWithToolchainFallback switches to complete local cached Go toolchain when default cached toolchain is broken',()=>{
 const calls=[];
 const spawn=(cmd,args,opts)=>{
  calls.push({cmd,args,goroot:opts?.env?.GOROOT||null,toolchain:opts?.env?.GOTOOLCHAIN||null});
  if(cmd==='go'&&args[0]==='run')return {status:1,stdout:'',stderr:'package encoding/json is not in std (D:\\go-mod\\toolchain@v0.0.1-go1.26.8\\src\\encoding\\json)'};
  if(cmd==='go'&&args[0]==='env')return {status:0,stdout:'D:\\go-mod\n',stderr:''};
  return {status:0,stdout:'ok',stderr:''};
 };
 const res=runGoWithToolchainFallback(['run','-mod=readonly','./cmd/aidebug-home'],{
  cwd:'E:\\core',
  env:{},
  spawn,
  stdio:'pipe',
  readMinVersion:()=>'1.26.8',
  findHealthy:({modCache,minVersion})=>{
   assert.equal(modCache,'D:\\go-mod');
   assert.equal(minVersion,'1.26.8');
   return {dir:'D:\\go-mod\\golang.org\\toolchain@v0.0.1-go1.26.12.windows-amd64',bin:'D:\\go-mod\\golang.org\\toolchain@v0.0.1-go1.26.12.windows-amd64\\bin\\go.exe'};
  },
 });
 assert.equal(res.status,0);
 assert.equal(calls.length,3);
 assert.equal(calls[2].toolchain,'local');
 assert.match(calls[2].goroot,/go1\.26\.12/);
});

test('runGoWithToolchainFallback respects explicit pinned GOTOOLCHAIN without overriding',()=>{
 const calls=[];
 const spawn=(cmd,args)=>{
  calls.push(cmd);
  return {status:1,stdout:'',stderr:'package encoding/json is not in std'};
 };
 const res=runGoWithToolchainFallback(['run','./cmd/aidebug-home'],{
  cwd:'E:\\core',
  env:{GOTOOLCHAIN:'go1.26.8'},
  spawn,
  stdio:'pipe',
  findHealthy:()=>{throw Error('must not fallback when GOTOOLCHAIN is explicitly pinned');},
 });
 assert.equal(res.status,1);
 assert.deepEqual(calls,['go']);
});

test('planEvidenceRefresh fuses empirical-Bayes riskRanking as tie-breaker and advisory context without overriding real failures',()=>{
 const network={
  nodes:[
   {id:'n1',checkIds:['alpha.one']},
   {id:'n2',checkIds:['beta.one']},
   {id:'n3',checkIds:['gamma.one']},
  ],
 };
 const rows=[
  {id:'alpha.one',scene:'alpha',basis:'isolated-window',status:'unknown'},
  {id:'beta.one',scene:'beta',basis:'isolated-window',status:'unknown'},
  {id:'gamma.one',scene:'gamma',basis:'isolated-window',status:'fail'},
 ];
 const riskRanking={
  schema:'aieyra.central.risk-ranking/1',
  modelVersion:'eb-v2',
  scenes:[
   {scene:'alpha',riskScore:0.12,historicalFailRate:0.05,runs:20,failures:1,buildState:'unknown',topDrivers:[{feature:'scene',bucket:'alpha',logOdds:-0.4}]},
   {scene:'beta',riskScore:0.86,historicalFailRate:0.42,runs:21,failures:9,buildState:'unknown',topDrivers:[{feature:'scene',bucket:'beta',logOdds:1.2}]},
  ],
 };
 const plan=planEvidenceRefresh(network,rows,null,{buildId:'2ac0b055',now:1800000000000,riskRanking});
 assert.equal(plan.riskModelVersion,'eb-v2');
 assert.equal(plan.steps[0].scene,'gamma','real failing scene always outranks advisory risk score');
 assert.equal(plan.steps[1].scene,'beta','higher empirical-Bayes riskScore breaks equal-node-gain tie ahead of alpha');
 assert.equal(plan.steps[1].riskAdvisory.failures,9);
 assert.equal(plan.steps[1].riskAdvisory.runs,21);
 assert.equal(plan.steps[2].scene,'alpha');
 const text=formatEvidencePlan(plan);
 assert.match(text,/历史失效率 42% \(9\/21\)/);
});

test('readLocalRiskRanking returns parsed ranking on valid payload and null gracefully on failure or wrong schema',()=>{
 const good=readLocalRiskRanking({
  spawn:()=>({status:0,stdout:JSON.stringify({schema:'aieyra.central.risk-ranking/1',modelVersion:'eb-v1',scenes:[{scene:'center',riskScore:0.75}]}),stderr:''}),
 });
 assert.equal(good.modelVersion,'eb-v1');
 assert.equal(good.scenes.length,1);

 assert.equal(readLocalRiskRanking({spawn:()=>({status:1,stdout:'',stderr:'err'})}),null);
 assert.equal(readLocalRiskRanking({spawn:()=>({status:0,stdout:'not-json',stderr:''})}),null);
 assert.equal(readLocalRiskRanking({spawn:()=>({status:0,stdout:JSON.stringify({schema:'wrong/1',scenes:[]}),stderr:''})}),null);
});

test('planEvidenceRefresh tracks nodesFullyEvidenced, blocked/expired breakdown and orphanFailedCount without hiding partial gaps',()=>{
 const network={
  nodes:[
   {id:'n-full',checkIds:['a.pass']},
   {id:'n-partial',checkIds:['a.pass','b.blocked']},
   {id:'n-expired',checkIds:['c.expired']},
   {id:'n-orphan',checkIds:['orphan.broken']},
  ],
 };
 const rows=[
  {id:'a.pass',scene:'alpha',basis:'isolated-window',status:'pass'},
  {id:'b.blocked',scene:'beta',basis:'isolated-window',status:'blocked'},
  {id:'c.expired',scene:'gamma',basis:'isolated-window',status:'expired'},
  {id:'orphan.broken',scene:null,basis:'runtime',status:'fail'},
 ];
 const plan=planEvidenceRefresh(network,rows,null,{buildId:'2ac0b055',now:1800000000000});
 assert.equal(plan.baseline.nodesWithCurrentNonStaticEvidence,2,'both n-full and n-partial have >=1 pass');
 assert.equal(plan.baseline.nodesFullyEvidenced,1,'only n-full has every non-static check passing');
 assert.equal(plan.baseline.nonStaticBlocked,1);
 assert.equal(plan.baseline.nonStaticExpired,1);
 assert.equal(plan.baseline.nonStaticFailed,1);
 assert.equal(plan.orphanCheckCount,1);
 assert.equal(plan.orphanFailedCount,1);
 const text=formatEvidencePlan(plan);
 assert.match(text,/完备覆盖 1\/4/);
 assert.match(text,/阻塞 1 \/ 过期 1/);
});

test('a late failure survives the bounded orphan preview and no runnable scene is invented',()=>{
 const rows=Array.from({length:20},(_,i)=>({id:'unknown.'+i,status:'unknown'}));
 rows.push({id:'late',status:'fail',scene:'bad scene'});
 const p=planEvidenceRefresh({},rows);
 assert.equal(p.orphanCheckCount,21);
 assert.equal(p.orphanFailedCount,1);
 assert.equal(p.orphanChecks.length,20);
 assert.deepEqual(p.orphanChecks.slice(0,2).map(c=>c.id),['late','unknown.0']);
 assert.deepEqual(p.steps,[]);
 assert.doesNotMatch(formatEvidencePlan(p),/当前没有待补齐/);
});

test('missing declared checks stay unresolved and na alone cannot complete a node',()=>{
 const p=planEvidenceRefresh({nodes:[{id:'a',checkIds:['not.found','map.static','not.found']},{id:'b',checkIds:['not.found']},{id:'c',checkIds:['excluded']}]},[{id:'excluded',status:'na'}]);
 assert.equal(p.baseline.nodesFullyEvidenced,0);
 assert.equal(p.baseline.nodesWithNonStaticChecks,2);
 assert.equal(p.baseline.nonStaticUnknown,1);
 assert.deepEqual(p.orphanChecks,[{id:'not.found',status:'unknown',nodes:['a','b']}]);
 assert.deepEqual(p.steps,[]);
});

test('the bundled network assigns real independent center checks and keeps map integration',()=>{
 const network=JSON.parse(readFileSync(new URL('./network.json',import.meta.url),'utf8'));
 const ids=node=>network.nodes.find(t=>t.id===node).checkIds;
 assert.ok(ids('hub.map').includes('center.module-evidence'));
 const rows=[];
 for(const feature of ['sensing','cultivation']){
  const id='center.'+feature;
  assert.ok(ids('hub.'+feature).includes(id));
  assert.ok(!ids('hub.'+feature).includes('center.module-evidence'));
  rows.push({id,scene:'center',status:feature==='sensing'?'pass':'fail'});
 }
 const p=planEvidenceRefresh({nodes:network.nodes.filter(n=>['hub.sensing','hub.cultivation'].includes(n.id))},rows);
 assert.equal(p.baseline.nodesFullyEvidenced,1);
 assert.equal(p.steps[0].failedChecks,1);
 assert.deepEqual(p.steps[0].sampleNodes,['hub.cultivation']);
});

function pendingReviewReport(nodes,{status='active',build='v',issue=null,item={}}={}){
 const sid='fixture-supplier';
 return {build,issue,suppliers:[{id:sid,status}],items:nodes.map(node=>({
  node,sid,state:'pending',at:Date.parse('2026-01-01T00:00:10Z'),
  ready:false,reasons:['缺提交后的同版通过记录'],available:[],...item,
 }))};
}

test('one replay slot goes to a current active review before wider coverage, but never before a failure',()=>{
 const network={nodes:[
  {id:'general-a',checkIds:['alpha.one']},{id:'general-b',checkIds:['alpha.two']},
  {id:'target',checkIds:['center.map']},{id:'broken',checkIds:['studio.orders']},
 ]};
 const rows=[
  {id:'alpha.one',scene:'alpha',status:'unknown'},
  {id:'alpha.two',scene:'alpha',status:'unknown'},
  {id:'center.map',scene:'center',status:'expired'},
  {id:'studio.orders',scene:'studio',status:'pass'},
 ];
 const reviewReport=pendingReviewReport(['target']);
 const plan=(checks,limit=1)=>planEvidenceRefresh(network,checks,null,{buildId:'v',limit,reviewReport});
 assert.equal(planEvidenceRefresh(network,rows,null,{buildId:'v',limit:1}).steps[0].scene,'alpha');
 const {steps}=plan(rows);
 assert.deepEqual(steps.map(s=>s.scene),['center']);
 assert.equal(steps[0].reviewNodesCovered,1);
 assert.equal(steps[0].reviewOnlyChecks,0);
 const failing=rows.map(r=>r.scene==='studio'?{...r,status:'fail'}:r);
 assert.deepEqual(plan(failing).steps.map(s=>s.scene),['studio']);
 assert.deepEqual(plan(failing,2).steps.map(s=>s.scene),['studio','center']);
});

test('a pass before submission or already credited can be replayed without downgrading the baseline',()=>{
 const network={nodes:[{id:'target',checkIds:['center.map']}]};
 for(const [reason,finished] of [
  ['缺提交后的同版通过记录','2026-01-01T00:00:05Z'],
  ['通过记录已计分','2026-01-01T00:00:15Z'],
 ]){
  const rows=[{id:'center.map',scene:'center',status:'pass',finished}];
  const reviewReport=pendingReviewReport(['target'],{item:{reasons:[reason]}});
  const p=planEvidenceRefresh(network,rows,null,{buildId:'v',limit:1,reviewReport});
  assert.deepEqual(p.steps.map(s=>s.scene),['center'],reason);
  assert.equal(p.steps[0].reviewOnlyChecks,1);
  assert.equal(p.steps[0].reviewNodesCovered,1);
  assert.equal(p.steps[0].newNodesCovered,0);
  assert.equal(p.baseline.nonStaticPassed,1);
  assert.equal(p.baseline.nonStaticPending,0);
  assert.equal(p.baseline.nodesFullyEvidenced,1);
  assert.equal(rows[0].status,'pass');
 }
});

test('review credit is bounded by distinct checks and each node contributes at most once across scenes',()=>{
 const shared=planEvidenceRefresh({nodes:[
  {id:'left',checkIds:['center.map']},{id:'right',checkIds:['center.map']},
 ]},[{id:'center.map',scene:'center',status:'unknown'}],null,{
  buildId:'v',limit:1,reviewReport:pendingReviewReport(['left','left','right']),
 });
 assert.equal(shared.steps[0].newNodesCovered,2);
 assert.equal(shared.steps[0].reviewNodesCovered,1,'one check cannot independently support two nodes');
 const repeat=planEvidenceRefresh({nodes:[{id:'target',checkIds:['center.map','center.wheel','studio.orders']}]},[
  {id:'center.map',scene:'center',status:'unknown'},
  {id:'center.wheel',scene:'center',status:'unknown'},
  {id:'studio.orders',scene:'studio',status:'expired'},
 ],null,{buildId:'v',limit:2,reviewReport:pendingReviewReport(['target','target'])});
 assert.deepEqual(repeat.steps.map(s=>s.reviewNodesCovered),[1,0]);
});

test('only a same-build pending review blocked solely by evidence can reopen a passing scene',()=>{
 const network={nodes:[{id:'target',checkIds:['center.map']}]};
 const finished='2026-01-01T00:00:05Z';
 const rows=[{id:'center.map',scene:'center',status:'pass',finished}];
 for(const opts of [
  {status:'pending'},{status:'paused'},{status:'revoked'},{build:'old'},
  {item:{state:'held'}},
  {item:{reasons:['缺提交后的同版通过记录','领域等级不足']}},
  {item:{reasons:['快照缺失或不可读']},issue:'快照缺失或不可读'},
  {item:{at:Date.parse(finished)-1000,ready:true,reasons:[],available:[{id:'center.map',finished}]}},
 ]){
  const reviewReport=pendingReviewReport(['target'],opts);
  const p=planEvidenceRefresh(network,rows,null,{buildId:'v',limit:1,reviewReport});
  assert.deepEqual(p.steps,[],JSON.stringify(opts));
 }
});

test('a covered review target does not schedule redundant pass-only scenes or leak supplier details',()=>{
 const network={nodes:[{id:'target',checkIds:['center.map','other.a']}]};
 const rows=[{id:'center.map',scene:'center',status:'pass'},{id:'other.a',scene:'other',status:'pass'}];
 const plan=planEvidenceRefresh(network,rows,null,{buildId:'v',reviewReport:pendingReviewReport(['target'])});
 assert.equal(plan.steps.length,1);
 assert.equal(plan.remainingScenes,0);
 assert.equal(plan.steps[0].checksUnlocked,0);
 assert.doesNotMatch(JSON.stringify(plan),/fixture-supplier/);
 assert.match(formatEvidencePlan(plan),/复核补测/);
});

test('failing check on an already partially-covered node surfaces failedNodes and non-empty sampleNodes',()=>{
 const network={nodes:[{id:'n.partial',checkIds:['center.ok','center.fail']}]};
 const rows=[
  {id:'center.ok',scene:'center',basis:'isolated-window',status:'pass'},
  {id:'center.fail',scene:'center',basis:'isolated-window',status:'fail'},
 ];
 const plan=planEvidenceRefresh(network,rows,null,{buildId:'v'});
 assert.equal(plan.steps.length,1);
 assert.equal(plan.steps[0].failedChecks,1);
 assert.equal(plan.steps[0].newNodesCovered,0,'node already has one passing check');
 assert.deepEqual(plan.steps[0].failedNodes,['n.partial']);
 assert.deepEqual(plan.steps[0].sampleNodes,['n.partial'],'failing partially-covered node must never vanish behind empty sampleNodes');
});

test('回放触达与满足评级条件分开，静态、重复场景和缺少检查绑定不能凑够场景',()=>{
 const nodes=[
  {id:'hub.map',checkIds:['center.map','center.wheel','center.library','center.reading','center.city','center.module-evidence','center.readonly','center.domains']},
  {id:'hub.engine',checkIds:['center.map','map.bindings','edition.integrity']},
  {id:'hub.nocheck',checkIds:['lost']},
 ];
 const rows=[...new Set(nodes.flatMap(n=>n.checkIds))].filter(id=>id!=='lost').map(id=>({
  id,status:'pass',scene:id.split('.')[0],basis:id.startsWith('center.')?'isolated-window':'static',
 }));
 const network={nodes};
 const plan=()=>planEvidenceRefresh(network,rows,assessQuality(network,rows,{buildId:'x'}),{buildId:'x'});
 const limited=plan();
 assert.equal(limited.baseline.gradeableNodes,0);
 assert.equal(limited.design.needsScenes,3);
 assert.equal(limited.design.nodes['hub.map'].scenes,1);
 assert.equal(limited.design.nodes['hub.map'].coveredAxes,11);
 assert.equal(limited.design.nodes['hub.map'].applicableAxes,15);
 assert.equal(limited.design.nodes['hub.engine'].scenes,1);
 assert.equal(limited.design.nodes['hub.nocheck'].unmapped,1);
 assert.equal(limited.design.potential,0);
 assert.match(formatEvidencePlan(limited),/独立场景/);
 nodes[0].checkIds.push('topbar.program-usage');
 rows.push({id:'topbar.program-usage',scene:'topbar',status:'expired'});
 const extra=plan();
 assert.equal(extra.baseline.gradeableNodes,0);
 assert.equal(extra.design.potential,1);
 assert.equal(extra.steps[0].newlyEligible,1);
 assert.equal(rows.at(-1).status,'expired');
 rows.at(-1).status='pass';
 assert.equal(plan().baseline.gradeableNodes,1);
});

test('resource mismatch defers replay without losing priority, check count or coverage estimates',()=>{
 const network={nodes:[{id:'desktop.ipc',checkIds:['center.readonly','center.module-evidence']}]};
 const rows=[{id:'center.readonly',scene:'center',status:'unknown'},
  {id:'center.module-evidence',scene:'center',status:'fail'}];
 const planFor=status=>planEvidenceRefresh(network,[...rows,{id:'map.runtime-build',basis:'static',status}]);
 const aligned=planFor('pass');
 assert.match(aligned.steps[0].command,/replay center --isolated$/);
 assert.equal(aligned.steps[0].preflight,undefined);
 for(const status of ['fail','blocked','unknown']){
  const plan=planFor(status),step=plan.steps[0];
  assert.equal(step.preflight.blocker,'map.runtime-build');
  assert.equal(step.preflight.state,status==='fail'?'mismatch':'unknown');
  assert.equal(step.command,'node ./中枢/AIDEBUG/hub.mjs repair-check check:center.module-evidence --json');
  assert.doesNotMatch(formatEvidencePlan(plan),/--isolated/);
  assert.match(formatEvidencePlan(plan),/只读核对/);
  const {preflight,command,...rest}=step;
  assert.deepEqual({...rest,command:aligned.steps[0].command},aligned.steps[0]);
  assert.equal(plan.baseline.nonStaticFailed,1);
 }
 assert.equal(planEvidenceRefresh(network,rows).steps[0].command,aligned.steps[0].command);
});

test('preflight only interpolates registered-format check IDs from the intended scene',()=>{
 const build={id:'map.runtime-build',basis:'static',status:'fail'};
 for(const id of ['other.run','center.bad --record','center.bad/../run','center.bad\n','center.run;exit']){
  const p=planEvidenceRefresh({nodes:[]},[build,{id,scene:'center',status:'expired'}]);
  assert.equal(p.steps[0].command,'node ./中枢/AIDEBUG/hub.mjs resource-digest');
 }
 for(const scene of ['agent-test','windows','startup']){
  const p=planEvidenceRefresh({nodes:[]},[build,{id:scene+'.open',scene,status:'unknown'}]);
  assert.equal(p.steps[0].preflight,undefined);
  assert.equal(p.steps[0].command,'node ./中枢/AIDEBUG/hub.mjs '+scene+' --isolated');
 }
});
