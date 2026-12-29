import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectObservation,describeObservation} from './observation-audit.mjs';
const buildId='a'.repeat(32);
const identity={build_id:buildId,source_digest:'b'.repeat(64),runtime_digest:'c'.repeat(64),built_at:'2026-12-28T00:00:00Z'};
const sample=()=>({buildId,graph:{nodes:{a:{id:'a',label:'生长',checks:['growth'],source:{file:'中枢/面板.mjs',line:3,url:'file:///PRIVATE'}}},
 edges:[{from:'a',to:'a',binding:'PRIVATE'}],checks:{growth:{scene:'center'},lost:{}},imports:[],reachable:[],unresolved:[],problems:[]},
 data:{resources:{state:'match'},build:{...identity},rows:['map.disk-build','map.core-build','map.runtime-build'].map(id=>({id,status:'pass'}))},quality:{nodes:{a:{module:'hub',state:'expired',missing:1}},modules:[{id:'hub',label:'中枢'}],
 evidence:{growth:{state:'expired',details:'PRIVATE'}}},checkRows:{other:{state:'pass'}},
 link:{members:[{name:'PRIVATE'}],perception:{active:0}},live:{build:{...identity},online:true,identity:{growth:{agenda:{phase:'PRIVATE'}}}}});
test('所有节点与检查都在，未测和过期保留原有状态，不复制原始资料',()=>{
 const r=collectObservation(sample());
 assert.equal(r.version.matched,true);assert.equal(r.totals.nodes,1);
 assert.equal(r.totals.checks,3);assert.equal(r.totals.checkStates.unknown,1);
 assert.equal(r.modules[0].needsEvidence,1);assert.equal(r.office.online,null);assert.equal(r.office.working,0);
 assert.equal(r.nodes[0].source.file,'中枢/面板.mjs');
 assert.doesNotMatch(JSON.stringify(r),/PRIVATE/);assert.match(describeObservation(r),/expired 1/);
});
test('离线、磁盘版本变化、采集期改动和绝对路径不冒充同版事实',()=>{
 for(const mutate of [v=>v.live=null,v=>v.buildId=null,v=>v.stable=false,v=>v.data.resources.state='mismatch',v=>v.live.build.build_id='b'.repeat(32)]){
  const v=sample();mutate(v);v.graph.nodes.a.source.file='C:/private/notes';
  const r=collectObservation(v);assert.equal(r.version.matched,false);assert.equal(r.nodes[0].source,null);
 }
});

test('局部通过仍需补证，缺少可信度不自动升级，旧宿主不计为在线验证',()=>{
 const v=sample();
 Object.assign(v.quality.nodes.a,{state:'pass',missing:0,measured:1,credibility:'partial',scenes:1,confidence:80});
 const r=collectObservation(v);
 assert.equal(r.nodes[0].credibility,'partial');
 assert.equal(r.modules[0].needsEvidence,1);
 assert.equal(r.totals.verifiedNodes,0);
 assert.equal(r.nodes[0].scenes,1);
 v.quality.nodes.a.credibility='PRIVATE';
 const hidden=collectObservation(v);
 assert.equal(hidden.modules[0].needsEvidence,1);
 assert.doesNotMatch(JSON.stringify(hidden),/PRIVATE/);
 Object.assign(v.quality.nodes.a,{credibility:'verified',scenes:2,failedChecks:0});
 const good=collectObservation(v);
 assert.equal(good.modules[0].needsEvidence,0);
 assert.equal(good.totals.verifiedNodes,1);
 assert.equal(good.totals.liveVerifiedNodes,0);
 assert.equal(good.totals.dailyObservedNodes,0);
 v.live.build.build_id='b'.repeat(32);
 const diff=collectObservation(v);
 assert.equal(diff.version.reason,'host-mismatch');
 assert.equal(diff.totals.verifiedNodes,1);
 assert.equal(diff.totals.liveVerifiedNodes,null);
 assert.match(describeObservation(diff),/运行中的宿主/);
});
test('扫描期变化、宿主离线、源码变更分开提示',()=>{
 const v=sample();
 v.data.resources.state='mismatch';
 assert.equal(collectObservation(v).version.reason,'workspace-mismatch');
 v.stable=false;
 assert.equal(collectObservation(v).version.reason,'unstable');
 v.stable=true;v.data.resources.state='match';v.live=null;
 assert.equal(collectObservation(v).version.reason,'offline');
});

test('同编号仍要核对宿主指纹、构建检查及评级条件',()=>{
 for(const [mutate,reason] of [
  [v=>v.live.build.source_digest='d'.repeat(64),'host-mismatch'],
  [v=>v.live.build.runtime_digest='f'.repeat(64),'host-mismatch'],
  [v=>v.data.rows[1].status='fail','build-unverified'],
  [v=>v.data.rows.pop(),'build-unverified'],
  [v=>v.live={online:false,code:'profile-pending'},'unavailable']
 ]){
  const v=sample();mutate(v);
  const r=collectObservation(v);
  assert.equal(r.version.reason,reason);
  assert.equal(r.totals.liveVerifiedNodes,null);
 }
 for(const broken of [{failedChecks:1},{confidence:69},{scenes:1},{critical:true},{alert:true}]){
  const v=sample();
  Object.assign(v.quality.nodes.a,{state:'pass',missing:0,measured:2,scenes:2,confidence:70,failedChecks:0,credibility:'verified'},broken);
  assert.equal(collectObservation(v).totals.verifiedNodes,0);
 }
});

test('启动器错位、等待交接或资源挂起时，不能宣称日用已对齐',()=>{
 for(const patch of [{code:'invalid-live-identity'},{code:'live-executable-mismatch'},{state:'fail'},
  {identity:{handoff:'pending'}},{identity:{reload:{pending:1}}},{identity:{reload:{pending:0,latest:{state:'failed'}}}}]){
  const v=sample();Object.assign(v.live,patch);
  const r=collectObservation(v);assert.equal(r.version.matched,false);
  assert.equal(r.totals.liveVerifiedNodes,null);assert.equal(r.totals.dailyObservedNodes,0);
 }
});
test('页面的一条日用操作只归属该节点，不能替代全链路验证',()=>{
 const v=sample(),at=Date.now();
 v.graph.nodes['os.home']={id:'os.home',label:'首页',checks:['growth']};
 v.quality.nodes['os.home']={module:'hub',credibility:'verified',state:'pass',confidence:99,scenes:2,missing:0,failedChecks:0};
 v.daily={schema:'aieyra.hub.daily/1',buildId,runtime:identity.runtime_digest,at,state:'matched',
  operations:[{node:'os.home',kind:'usage',result:'unchanged',at,origin:'foreground-input',text:'PRIVATE'}]};
 const r=collectObservation(v);
 assert.equal(r.totals.verifiedNodes,1);assert.equal(r.totals.liveVerifiedNodes,0);
 assert.equal(r.totals.dailyObservedNodes,1);assert.equal(r.totals.dailyAlerts,1);
 assert.equal(r.modules[0].dailyObservedNodes,1);assert.equal(r.nodes[0].daily.length,0);
 assert.doesNotMatch(JSON.stringify(r),/PRIVATE/);
 v.stable=false;assert.equal(collectObservation(v).totals.dailyObservedNodes,0);
});

test('正常启动没有触发热交接，同版仅代表版本一致',()=>{
 const v=sample();Object.assign(v.live.identity,{handoff:'idle',reload:{pending:0}});
 const report=collectObservation(v);
 assert.equal(report.version.matched,true);
 assert.equal(report.totals.liveVerifiedNodes,0);
});

test('只读观测区分领导绑定、实时通道降级和签收积压，不输出通道原文',()=>{
 const v=sample(),now=1798402658114;
 v.now=now;
 v.live.identity.growth={account:true,service:'live',agenda:{phase:'current',http:0,leaderConnected:false,attempt:now-500,lastRead:now-200}};
 v.link={office:'online',observedAt:new Date(now-20).toISOString(),perception:{
  coCreation:{state:'leader_required',publicEntries:3,worker:'PRIVATE'},inbound:{degraded:1,nativeUnconfirmed:1,reason:'PRIVATE'},
  awaitingAck:{messages:5,delayed:2,over600Seats:1}}};
 const report=collectObservation(v);
 assert.equal(report.runtime.agenda,'leader_required');
 assert.equal(report.office.degraded,1);
 assert.equal(report.office.delayedAck,2);
 assert.match(describeObservation(report),/领导.*绑定[\s\S]*实时降级 1 席.*待签收 5 条.*600 秒 1 席/);
 assert.doesNotMatch(JSON.stringify(report),/PRIVATE/);
 v.live.code='invalid-live-identity';
 assert.notEqual(collectObservation(v).runtime.agenda,'leader_required');
 delete v.live.code;
 v.live.identity.growth.agenda.leaderConnected=true;
 assert.equal(collectObservation(v).runtime.agenda,'current');
 v.live.identity.growth.agenda.leaderConnected=false;
 v.live.identity.growth.service='offline';
 assert.notEqual(collectObservation(v).runtime.agenda,'leader_required');
});
