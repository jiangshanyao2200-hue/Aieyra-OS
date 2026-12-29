import test from 'node:test';
import {homeSteps} from './situation.mjs';
import assert from 'node:assert/strict';
import {synthesizeHealPlan,formatHealPlan} from './self-heal.mjs';
const now=1798402658114,buildId='a'.repeat(32);
const graph={nodes:{'hub.map':{label:'中枢'},'os.home':{label:'首页'},'link.canvas':{},'link.presence':{},'code.canvas':{}}};
const outcome={node:'hub.map',kind:'usage',result:'owner',at:now-100,status:'alert'};
const signal={node:'os.home',kind:'busy',status:'alert',at:now-120,unit:'ms',threshold:180,value:200,samples:0};
const base={schema:'aieyra.hub.sense/1',online:true,at:now-10,build:buildId,state:'alert'};
const plan=(sense={},opts={})=>synthesizeHealPlan({now,buildId,graph,workspace:'match',doctor:{topAlerts:[]},sense:{...base,...sense},...opts});

test('按实际影响排序，波动和缺测不挤掉真实失败，键不随排序变化',()=>{
 const first=plan({signals:[signal],outcomes:[outcome]});
 assert.equal(first.items[0].category,'runtime_outcome');
 assert.equal(first.counts.p0,1);
 assert.equal(first.handoff.proposals.length,1);
 assert.equal(first.handoff.proposals[0].nodeId,'hub.map');
 assert.match(first.handoff.proposals[0].evidence,/统计/);
 assert.equal(first.handoff.watch[0].nodeId,'os.home');
 const second=plan({signals:[{...signal,rising:true}],outcomes:[outcome,outcome]},{limit:1});
 assert.equal(second.handoff.proposals[0].key,first.handoff.proposals[0].key);
 assert.equal(second.handoff.proposals.length,1);
 assert.equal(second.counts.omitted,1);
 assert.match(formatHealPlan(first),/接入/);
});
test('一次超阈只提示，持续上升可提报，不能把训练样本数当作复发次数',()=>{
 const once=plan({signals:[{...signal,samples:31}]});
 assert.equal(once.state,'watch');assert.equal(once.handoff.proposals.length,0);
 assert.equal(once.handoff.watch.length,1);
 const trend=plan({signals:[{...signal,rising:true}]});
 assert.equal(trend.handoff.proposals.length,1);
 assert.match(trend.handoff.proposals[0].evidence,/200.*180/);
 assert.equal(trend.handoff.proposals[0].priority,'P0');
});
test('最新成功只进入待复验记录，未知和过期结果不能证明已恢复',()=>{
 const good={...outcome,status:'ok',result:'ok',at:now-50};
 for(const rows of [[good,outcome],[outcome,good],[{...good,failedAt:outcome.at,failed:outcome.result}]]){
  const p=plan({outcomes:rows});
  assert.equal(p.handoff.proposals.length,0);
  assert.equal(p.handoff.recovered.length,1);
  assert.equal(p.handoff.recovered[0].failedAt,outcome.at);
  assert.ok(p.handoff.recovered[0].verify);
 }
 const unknown=plan({outcomes:[outcome,{...good,result:'unknown',status:'unknown'}]});
 assert.equal(unknown.handoff.recovered.length,0);
 assert.equal(unknown.handoff.proposals.length,0);
 assert.ok(unknown.handoff.watch.length);
});
test('暂停、过期、将来、错版及不可用来源均不能生成现场修复提报',()=>{
 for(const invalid of [{state:'paused'},{state:'stale'},{online:false},{at:now+1},{at:now-900000},{build:'other'},{build:null},{schema:'other'}]){
  const p=plan({outcomes:[outcome],signals:[signal],...invalid});
  assert.equal(p.handoff.proposals.length,0);assert.ok(p.signalGaps.length);
  assert.equal(p.handoff.status,'incomplete');
 }
 for(const at of [0,now-900000,now+1]){
  const p=plan({outcomes:[{...outcome,at}],signals:[{...signal,at,rising:true}]});
  assert.equal(p.handoff.proposals.length,0);
 }
 const drift=plan({outcomes:[outcome]},{workspace:'mismatch'});
 assert.equal(drift.handoff.proposals.length,0);assert.match(drift.signalGaps.join(''),/工作区/);
});
test('脱敏候选按类聚合，保留独立缺口，不转发原始告警内容或自带命令',()=>{
 const a={severity:'critical',source:'os-dock.log',nodeId:'hub.map',count:2,message:'私密内容 https://private.invalid/'};
 const p=plan({outcomes:[{...outcome,kind:'secret',result:'私密内容'}]},{
  doctor:{topAlerts:[a,a,{...a,source:'desktop_journal',message:'用户名称'},{...a,nodeId:'../sensitive'}]},
  evidencePlan:{buildId,steps:[{scene:'center',failedChecks:1,totalSceneNodes:3,sampleNodes:['code.canvas'],command:'fake-secret'}]}
 });
 const h=p.handoff;
 assert.doesNotMatch(JSON.stringify(h),/私密内容|private|用户名称|sensitive|fake-secret/);
 assert.equal(h.proposals.filter(r=>r.nodeId==='hub.map').length,1);
 assert.equal(h.proposals.filter(r=>r.nodeId==='code.canvas').length,1);
 for(const x of h.proposals)for(const k of ['key','title','evidence','verify','recovery'])assert.ok(x[k]);
 assert.equal(h.mode,'on_demand');assert.equal(h.requiresConfirmation,true);
});
test('只向接入者展示少量有依据的问题，历史告警与例行覆盖不当成当前故障',()=>{
 const alerts=Object.keys(graph.nodes).map(nodeId=>({nodeId,message:'当前故障',source:'os-dock.log',severity:'critical',count:2}));
 const p=plan({},{doctor:{topAlerts:alerts}});
 assert.equal(p.handoff.proposals.length,3);assert.equal(p.handoff.more,2);
 const history=plan({},{doctor:{topAlerts:[{...alerts[0],message:'早于当前构建'}]},evidencePlan:{buildId,steps:[],design:{assessed:2,needsScenes:1,needsAxes:0,both:0,potential:1,nodes:{'hub.map':{needsScenes:true,needsAxes:false,scenes:1,coveredAxes:11,applicableAxes:15}}}}});
 assert.equal(history.handoff.proposals.length,0);assert.equal(history.handoff.improvements[0].nodeId,'hub.map');
 assert.match(history.handoff.improvements[0].reason,/独立/);
});

test('只回顾七天转储，当前修订事务和确有失联占用才进入候选',()=>{
 const doctor={topAlerts:[
  {severity:'warning',source:'Logs/reports/os/failures',nodeId:'os.home',message:'七天内旧版转储'},
  {severity:'critical',source:'center/revisions',nodeId:'hub.map',message:'修订失败'},
 ]};
 const link={office:'online',perception:{blocking:{expiredWithWork:1}}};
 const h=plan({},{doctor,link}).handoff;
 assert.deepEqual(h.proposals.map(r=>r.nodeId),['hub.map','link.presence']);
 assert.equal(h.watch[0].nodeId,'os.home');
 assert.equal(plan({},{link:{office:'online',perception:{lost:{seats:4}}}}).handoff.proposals.length,0);
});
test('不跨越停用的资料边界，快查不读取外部实例',async()=>{
 const {readHandoffSignals}=await import('./agent-handoff.mjs');
 const none=await readHandoffSignals({profile:'isolated',exe:'candidate.exe',isLive:false});
 assert.equal(none.sense.online,false);assert.equal(none.programs,null);
 assert.equal(none.link.office,'unavailable');
});

test('宿主记录只统计有效的当前异常，跨来源不重复计数，既往次数单列',()=>{
 const nodeId='hub.map',currentLastAt=new Date(now-500).toISOString();
 const hit={nodeId,currentCount:1,priorCount:101,currentLastAt,detail:'private'};
 const doctor={topAlerts:['os-dock.log','desktop_journal'].map(source=>({nodeId,source,severity:'critical',message:'相关事件'})),
  logs:{hostErrors:[hit,{...hit,benignCancel:true},{...hit,currentCount:0},{...hit,currentLastAt:'bad'}]}};
 const h=plan({},{doctor}).handoff;
 assert.equal(h.proposals.length,1);
 assert.deepEqual(h.proposals[0].host,{current:1,prior:101,latest:now-500});
 assert.doesNotMatch(JSON.stringify(h),/private|102 次/);
 const quick=plan({},{doctor,workspace:'unchecked'});
 assert.equal(quick.handoff.watch[0].host.current,1);
 assert.equal(plan({},{workspace:'unchecked'}).state,'incomplete');
});

test('本机工位在线不代表云端可用，保留新鲜的 HTTP 失败并过滤身份和重试字段',async()=>{
 const {agendaFailure}=await import('./live.mjs');
 const g={account:true,service:'offline',connection:{reason:'cloud_http',http:502,secret:'local-name',retry_ms:30000}};
 const graph={nodes:{'hub.growth':{}}},link={office:'online',perception:{}};
 const agenda=agendaFailure(g,now-30);
 assert.deepEqual(agenda,{http:502,at:now-30});
 const brief=plan({build:'other'},{agenda,graph,link,workspace:'unchecked'});
 assert.match(brief.handoff.watch[0].evidence,/HTTP 502/);
 assert.doesNotMatch(JSON.stringify(brief),/local-name|retry_ms/);
 for(const reason of ['cloud_unavailable','cloud_response_invalid']){
  const offline=agendaFailure({...g,connection:{reason,pending:false}},now-10);
  const fast=plan({build:'other'},{agenda:offline,graph,link,workspace:'unchecked'});
  assert.match(fast.handoff.watch[0].evidence,/不可达|格式无效/);
  assert.doesNotMatch(fast.handoff.watch[0].evidence,/HTTP/);
 }
 const full=plan({},{agenda,graph,link});
 assert.equal(full.handoff.proposals[0].nodeId,'hub.growth');
 assert.ok(!full.items.some(i=>i.category==='collab_block'));
 for(const stale of [null,agendaFailure({...g,account:false},now),agendaFailure({...g,service:'live'},now),
  agendaFailure({...g,connection:{pending:true}},now),{...agenda,at:now-20000},{...agenda,at:now+1}]){
  assert.equal(plan({},{agenda:stale,graph,link}).items.length,0);
 }
});

test('服务连通时单独呈现议程 503，授权和过期读回不能充当发布回执',async()=>{
 const {agendaObservation}=await import('./live.mjs');
 const graph={nodes:{'hub.growth':{}}},link={office:'online',perception:{}};
 const sample={phase:'current',attempt:now-40,lastRead:now-38,published:now-1010,confirmed:true,http:0};
 const inspect=patch=>plan({},{agenda:agendaObservation({account:true,service:'live',agenda:{...sample,...patch}},now-10),graph,link});
 for(const http of [502,503]){
  const p=inspect({phase:'publishing-failed',http,secret:'private'});
  assert.equal(p.agendaSync.step,'publishing');
  assert.equal(p.agendaSync.state,'failed');
  assert.match(p.handoff.proposals[0].evidence,new RegExp('同步失败，HTTP '+http));
  assert.doesNotMatch(JSON.stringify(p),/private/);
 }
 for(const update of [{phase:'publishing'},{http:503,phase:'board-failed'},{published:0},{lastRead:now+1},
  {attempt:now-30000,http:502,phase:'catalog-failed'},{published:now-90000},{lastRead:now-45000}]){
  const p=inspect(update);
  assert.equal(p.agendaSync.state,'connected');
  assert.equal(p.handoff.proposals.length,0);
 }
 assert.equal(inspect({confirmed:false}).agendaSync.state,'published');
});

test('共创群复验独立于后续议程读写，保留旧格式、乱序和离线时的不确定性',()=>{
 const nodeId='contacts.groups',graph={nodes:{[nodeId]:{},'hub.growth':{}}};
 const sample={at:now-1,stage:'current',published:now-1000,lastRead:now-10};
 const alert=(action,http,at)=>({source:'os-dock.log',severity:'critical',nodeId,count:20,
  message:'共创故障 '+action,roomHttp:{action,http,at,secret:'private'}});
 const last=now-5000;
 const inspect=(agenda,at=last,workspace='match')=>plan({},{graph,workspace,agenda,
  doctor:{topAlerts:[alert('unknown',null,at),alert('room',503,at),alert('agenda',502,at)]}});
 const p=inspect(sample);
 assert.equal(p.handoff.proposals.length,3);
 assert.equal(p.handoff.recovered.length,0);
 assert.ok(p.items.every(i=>i.priority==='P0'&&i.roomHttp.laterPublication));
 assert.doesNotMatch(JSON.stringify(p),/private|currentHostErrors === 0/);
 assert.match(p.handoff.proposals[0].evidence,/20 次.*原操作未记录.*状态码未记录.*随后/);
 assert.match(p.handoff.proposals[1].evidence,/打开共创群.*503/);
 assert.match(p.handoff.proposals[2].evidence,/议程读取.*502/);
 assert.match(formatHealPlan(p),/无同类新增宿主异常/);
 assert.equal(inspect(sample,last,'unchecked').handoff.watch.length,3);
 for(const agenda of [null,{...sample,at:now-20000},{...sample,lastRead:last},{...sample,published:last-1},
   {...sample,stage:'connected'},{...sample,http:503}]){
  assert.equal(inspect(agenda).items.find(i=>i.roomHttp).roomHttp.laterPublication,false);
 }
 for(const at of [null,now+1,now-5,sample.published]){
  assert.equal(inspect(sample,at).items[0].roomHttp.laterPublication,false);
 }
 const failed=inspect({...sample,http:503});
 assert.equal(failed.agendaSync.state,'failed');
 assert.match(failed.handoff.proposals[0].evidence,/另有失败/);
 assert.doesNotMatch(failed.handoff.proposals[0].evidence,/503/);
});

test('交接待核只保留有效区间的线索，按操作归并并限制展示，不泄露原文',()=>{
 const nodeId='contacts.groups',graph={nodes:{[nodeId]:{},'hub.map':{}}};
 const change={disk:buildId,running:'b'.repeat(32),runningBuiltAt:now-10000,diskBuiltAt:now-2000,
  beforeDisk:12,sinceDisk:0,observed:now-10};
 const entry=(action,latest,count=1)=>({nodeId,phase:'ipc-error',detail:'growthRoom:cloud_http'+action,
  priorCount:100,between:{count,latest},body:'private-body'});
 const rows=[entry('',now-3000,2),entry(':unknown',now-4000,3),entry(':room:503',now-2300),
  entry(':discuss:502',now-2400),entry(':secret-action:503',now-3100),
  {...entry('',now-2500),nodeId:'private-node'},entry('',now-11000),entry('',now-1000),
  {...entry('',now-2600),benignCancel:true},entry('',now-2300,99)];
 const run=(hostErrors,delta={})=>plan({build:change.running,identityMatch:false},{graph,
  doctor:{topAlerts:[],buildTransition:{...change,...delta},logs:{hostErrors}},
  agenda:{stage:'current',at:now-100,lastRead:now-200,published:now-400}});
 const p=run(rows);
 assert.equal(p.handoff.proposals.length,0);
 assert.equal(p.handoff.recovered.length,0);
 assert.equal(p.handoff.watch.length,3);
 assert.equal(p.handoff.watchMore,1);
 assert.deepEqual(p.handoff.watch.map(r=>r.between.count),[1,1,5]);
 assert.match(p.handoff.watch[0].evidence,/打开共创群.*503.*原操作仍需复验/);
 assert.match(p.handoff.watch[1].evidence,/群聊发言.*502/);
 assert.match(p.handoff.watch[2].evidence,/原操作未记录/);
 assert.doesNotMatch(JSON.stringify(p.handoff),/secret-action|private-|100 次/);
 assert.match(formatHealPlan(p),/另有 1 项待复核/);
 for(const delta of [{disk:'other'},{observed:now-20000},{observed:now+1},{beforeDisk:0}]){
  assert.equal(run(rows,delta).handoff.watch.length,0);
 }
 const generic=run([entry(':secret-action:503',now-3100)]);
 assert.equal(generic.handoff.watch[0].key,'contacts.groups/runtime/desktop');
 assert.doesNotMatch(JSON.stringify(generic.handoff),/secret-action|private-|503/);
});

test('性能工单区分同一采样的重复读取与新采样，避免用查询时间表示复发',()=>{
 const capture={...signal,at:now-8000,value:223};
 const first=plan({signals:[capture]});
 const later=plan({at:now+11000,signals:[capture]},{now:now+11000});
 const a=first.handoff.watch[0],b=later.handoff.watch[0];
 assert.equal(first.items[0].sampleAt,capture.at);
 assert.equal(a.sampleAt,capture.at);
 assert.equal(a.sampleAt,b.sampleAt);
 assert.equal(a.key,b.key);
 assert.equal(a.evidence,b.evidence);
 assert.equal(a.sampleAgeMs,8000);
 assert.equal(b.sampleAgeMs,19000);
 assert.equal(later.handoff.proposals.length,0);
 assert.match(formatHealPlan(later),/重读同一采样不能确认复发/);
 const changed={...capture,at:now-1000};
 for(const signals of [[capture,changed],[changed,capture],[changed,changed]]){
  const h=plan({signals}).handoff;
  assert.equal(h.watch.length,1);
  assert.equal(h.watch[0].key,a.key);
  assert.equal(h.watch[0].sampleAt,changed.at);
  assert.notEqual(h.watch[0].evidence,a.evidence);
 }
 const trend=plan({signals:[{...changed,rising:true}]}).handoff.proposals[0];
 assert.equal(trend.sampleAt,changed.at);
 assert.equal(trend.sampleAgeMs,1000);
 for(const at of [now-900000,now-1,now+1,null,'malformed']){
  assert.equal(plan({signals:[{...capture,at}]}).handoff.watch.length,0);
 }
 const undated=synthesizeHealPlan({graph,buildId,now,workspace:'match',sense:{online:true,signals:[capture]}});
 assert.equal(undated.items[0].sampleAt,undefined);
 assert.equal(undated.handoff.watch[0].sampleAt,undefined);
});

test('本机看板先读、发布随后成功、下次仅重读看板，均不能冒认云端已展示',async t=>{
 const fs=await import('node:fs/promises'),os=await import('node:os'),path=await import('node:path');
 const {default:{linkAgenda}}=await import('../../核心/OS/Client/Desktop/host/link-agenda.cjs');
 const {agendaObservation}=await import('./live.mjs');
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'os-agenda-clock-'));
 t.after(()=>fs.rm(profile,{recursive:true,force:true}));
 const office=async()=>({office_id:'office',available:true,origin:'http://127.0.0.1:17936'});
 await fs.writeFile(path.join(profile,'os-agenda.json'),JSON.stringify({project:'os',office_id:'office',publish:true}));
 let clock=now-5000;
 const calls=[];
 const client={subscribe(){},growthState:()=> 'live',async growth(p){
  calls.push(p.action);
  if(p.action==='binding')return {ok:true,admin:true,canMerge:true,seat:1};
  assert.equal(p.action,'link_agenda');
  clock+=1363;
  return {ok:true};
 }};
 const feed=linkAgenda({profile,client,office,now:()=>clock,fetchImpl:async url=>{
  assert.match(url,/station-board/);
  calls.push('local');
  return {ok:true,json:async()=>({project:'os',agenda_policy:'os-agenda/2',development:[]})};
 }});
 t.after(()=>feed.close());
 const nodeId='contacts.groups',graph={nodes:{[nodeId]:{}}};
 const inspect=at=>plan({},{graph,doctor:{topAlerts:[{nodeId,source:'os-dock.log',severity:'critical',count:1,
  message:'共创群请求失败',roomHttp:{action:'discuss',at,http:503}}]},
  agenda:agendaObservation({account:true,service:'live',agenda:feed.status()},clock)});
 await feed.sample();
 const first=inspect(now-4500);
 assert.equal(first.agendaSync.published-first.agendaSync.lastRead,1363);
 assert.equal(first.agendaSync.readSource,'local-station-board');
 assert.equal(first.agendaSync.cloudRead,'unverified');
 assert.deepEqual(first.items[0].roomHttp.afterFailure,{publication:true,localBoard:false});
 assert.match(formatHealPlan(first),/本机看板读取.*云端展示未核验/);
 clock=now-100;
 await feed.sample();
 const later=inspect(now-2000);
 assert.equal(later.agendaSync.published,first.agendaSync.published);
 assert.ok(later.agendaSync.lastRead>later.agendaSync.published);
 assert.deepEqual(later.items[0].roomHttp.afterFailure,{publication:false,localBoard:true});
 assert.equal(later.agendaSync.cloudRead,'unverified');
 assert.equal(later.handoff.recovered.length,0);
 assert.deepEqual(calls,['local','binding','link_agenda','local']);
});

test('长任务按已核对的宿主启动时间定位，不能拿查询时间或构建时间代替',()=>{
 const boot=now-80000,host={hostStartedAt:boot,hostObservedAt:now-100,hostBuiltAt:boot-100000,identityMatch:true};
 const sample={...signal,value:213,at:boot+1696};
 const read=(extra={},row=sample)=>plan({...host,...extra,signals:[row]});
 const live=read(),window={startMs:1483,endMs:1696};
 assert.deepEqual(live.items[0].busyWindow,window);
 assert.deepEqual(live.handoff.watch[0].busyWindow,window);
 assert.match(formatHealPlan(live),/桌面启动后 1483 至 1696 毫秒/);
 assert.equal(live.handoff.proposals.length,0);
 const later=read({at:now-1,hostObservedAt:now-5});
 assert.deepEqual(later.handoff.watch[0].busyWindow,window);
 const rising=read({},{...sample,rising:true});
 assert.deepEqual(rising.handoff.proposals[0].busyWindow,window);
 for(const update of [{hostStartedAt:null},{hostStartedAt:host.hostBuiltAt-1},{hostStartedAt:now+1},
    {hostObservedAt:now-20000},{hostObservedAt:now+1},{identityMatch:undefined}]){
  const p=read(update);
  assert.equal(p.items[0].busyWindow,undefined);
  assert.equal(p.handoff.watch[0].busyWindow,undefined);
 }
 for(const patch of [{kind:'frame'},{kind:'heap'},{kind:'switch'},{unit:'s'},{value:0},{value:1697}]){
  assert.equal(read({},{...sample,...patch}).items[0].busyWindow,undefined);
 }
 const before=read({},{...sample,at:boot-1,rising:true});
 assert.equal(before.items.length,0);
 assert.equal(before.handoff.proposals.length,0);
 assert.match(before.signalGaps.join(' '),/早于本次桌面启动/);
 assert.equal(read({identityMatch:false}).items.length,0);
 assert.equal(read({build:'z'.repeat(32)}).items.length,0);
 const legacy=synthesizeHealPlan({graph,buildId,now,workspace:'match',sense:{online:true,...host,signals:[sample]}});
 assert.equal(legacy.items[0].busyWindow,undefined);
});

test('共创未登录时只保留本机看板时间，旧回执、失败与同意状态不跟随账号',async()=>{
 const {agendaObservation}=await import('./live.mjs');
 const link={office:'online',perception:{}};
 const previous={attempt:now-300,lastRead:now-200,phase:'login',published:now-600,http:503,confirmed:true};
 const growth={account:false,service:'signedOut',accountRefresh:'fixture-account',
  connection:{reason:'cloud_http',http:503},agenda:previous};
 const observe=patch=>agendaObservation({...growth,agenda:{...previous,...patch}},now-10);
 const agenda=observe({});
 assert.deepEqual(agenda,{stage:'signedOut',at:now-10,lastRead:now-200});
 const local=plan({},{agenda,link});
 assert.deepEqual(local.agendaSync,{state:'signedOut',at:now-10,lastRead:now-200,readSource:'local-station-board',cloudRead:'unverified'});
 assert.equal(local.handoff.proposals.length,0);
 assert.equal(local.handoff.recovered.length,0);
 assert.equal(local.items.length,0);
 assert.match(formatHealPlan(local),/共创未登录.*群聊原操作和议程发布未核验.*本机看板读取/);
 assert.doesNotMatch(JSON.stringify(local),/fixture-account|confirmed|503|published/);
 for(const patch of [{attempt:now-21000},{lastRead:now-310},{lastRead:now+1},{phase:'publishing-failed'},{phase:'current'}]){
  assert.deepEqual(observe(patch),{stage:'signedOut',at:now-10});
 }
 const old=plan({},{agenda:{...agenda,at:now-20000},link});
 assert.equal(old.agendaSync,undefined);
 assert.equal(agendaObservation({...growth,account:undefined},now),null);
 assert.equal(agendaObservation({...growth,service:'offline'},now),null);
 const staleFailure=plan({},{agenda:{...agenda,http:503,reason:'cloud_unavailable'},link});
 assert.equal(staleFailure.items.length,0);
 const nodeId='contacts.groups';
 const fault=plan({},{agenda,link,graph:{nodes:{[nodeId]:{}}},doctor:{topAlerts:[{
  severity:'critical',nodeId,source:'os-dock.log',message:'共创请求失败',
  roomHttp:{action:'room',http:502,at:now-1000}}]}});
 assert.equal(fault.items[0].priority,'P0');
 assert.equal(fault.items[0].roomHttp.afterFailure,null);
 assert.match(fault.items[0].roomHttp.evidence,/共创未登录.*复验/);
 assert.equal(fault.handoff.recovered.length,0);
});

test('only this boot can attach fixed Home intervals to a long task, clipping overlaps without assigning a cause',()=>{
 const boot=now-80000,host={hostStartedAt:boot,hostObservedAt:now-100,identityMatch:true};
 const homeTimes=homeSteps.map((_,i)=>boot+900+i*40);
 const start=homeTimes[homeSteps.indexOf('companion')]-5;
 const row={...signal,at:start+60,value:60,homeTimes};
 const read=(patch={},extra={})=>plan({...host,...extra,signals:[{...row,...patch}]});
 const expected=[{phase:'准备首帧',ms:5},{phase:'绘制会话',ms:40},{phase:'完成布局',ms:15}];
 const live=read();
 assert.deepEqual(live.items[0].busyWindow.phases,expected);
 assert.deepEqual(live.handoff.watch[0].busyWindow.phases,expected);
 assert.match(live.handoff.watch[0].evidence,/绘制会话重叠约 40 毫秒.*仅表示时间重叠/);
 assert.match(formatHealPlan(live),/完成布局重叠约 15 毫秒/);
 assert.deepEqual(read({rising:true}).handoff.proposals[0].busyWindow.phases,expected);
 for(const patch of [{at:homeTimes[0]},{at:homeTimes.at(-1)+60},{node:'hub.map'},
    {homeTimes:homeTimes.with(0,boot-1)},{homeTimes:homeTimes.with(-1,now+1)},
    {homeTimes:homeTimes.with(3,'PRIVATE')}]){
  const p=read(patch);
  assert.equal(p.items[0].busyWindow.phases,undefined);
  assert(!JSON.stringify(p.handoff).includes('PRIVATE'));
 }
 assert.equal(read({},{identityMatch:undefined}).items[0].busyWindow,undefined);
});

test('首页长任务交接区分装配前、快照后、部分重叠与旧版缺证，重读不改变位置',()=>{
 const boot=now-20000,host={hostStartedAt:boot,hostObservedAt:now-100,identityMatch:true};
 const homeTimes=homeSteps.map((_,i)=>boot+900+40*i);
 const first=homeTimes[0],last=homeTimes.at(-1),homeBounds=[first,last];
 const read=(at,detail,extra={})=>plan({...host,...extra,signals:[{...signal,at,value:242,...detail}]});
 for(const [at,pos,gap] of [[first-50,'before',50],[first,'before',0],[last+242,'after',0],[last+265,'after',23]]){
  const p=read(at,{homeBounds});
  const window={startMs:at-242-boot,endMs:at-boot,homePosition:pos,gapMs:gap};
  assert.deepEqual(p.items[0].busyWindow,window);
  assert.deepEqual(p.handoff.watch[0].busyWindow,window);
  assert.deepEqual(read(at,{homeTimes,rising:true}).handoff.proposals[0].busyWindow,window);
  assert.deepEqual(read(at,{homeBounds},{at:now-1,hostObservedAt:now-2}).items[0].busyWindow,window);
  const msg=pos==='before'?/任务结束距首页装配开始/:/任务在首份快照完成/;
  assert.match(p.handoff.watch[0].evidence,msg);
  assert.match(formatHealPlan(p),msg);
  assert.match(p.handoff.watch[0].verify,pos==='before'?/装配前/:/快照完成后/);
  assert.equal(p.handoff.proposals.length,0);
 }
 const partial=read(last+200,{homeTimes});
 assert.equal(partial.items[0].busyWindow.phases.reduce((sum,p)=>sum+p.ms,0),42);
 assert.match(partial.handoff.watch[0].evidence,/启动区间仅覆盖约 42 毫秒/);
 assert.match(partial.handoff.watch[0].verify,/同步工作与等待/);
 const old=read(boot+1589,{});
 assert.match(old.handoff.watch[0].evidence,/重叠情况未知/);
 assert.match(old.handoff.watch[0].verify,/时间点是否齐全/);
 assert.deepEqual(old.items[0].busyWindow,{startMs:1347,endMs:1589});
});

test('首页之外、跨实例和畸形端点不能附加启动结论，两个端点不能补造阶段',()=>{
 const boot=now-20000,host={hostStartedAt:boot,hostObservedAt:now-100,identityMatch:true};
 const start=boot+1000,end=start+300;
 const read=(extra={},patch={})=>plan({...host,...extra,signals:[{...signal,at:end+500,homeBounds:[start,end],...patch}]});
 for(const homeBounds of [null,{},[start],[start,end,end],[end,start],[start,start],[boot-1,end],[start,now+1],[start,'PRIVATE'],[start+0.5,end]]){
  const item=read({},{homeBounds}).handoff.watch[0];
  assert.equal(item.busyWindow.homePosition,undefined);
  assert.match(item.evidence,/重叠情况未知/);
  assert(!JSON.stringify(item).includes('PRIVATE'));
 }
 for(const patch of [{homeTimes:[start,end]},{at:end-1},{at:end+199}]){
  const item=read({},patch).items[0];
  assert.equal(item.busyWindow.homePosition,undefined);
  assert.equal(item.busyWindow.phases,undefined);
 }
 const other=read({},{node:'hub.map'}).handoff.watch[0];
 assert.equal(other.busyWindow.homePosition,undefined);
 assert.doesNotMatch(other.evidence,/首页装配|首份快照|重叠情况/);
 assert.equal(read({identityMatch:undefined}).items[0].busyWindow,undefined);
 assert.equal(read({identityMatch:false}).items.length,0);
 assert.equal(read({build:'b'.repeat(32)}).items.length,0);
});

test('切换交接区分首次进入和返回，分开两次帧回调，不按长任务归因',()=>{
 const boot=now-80000,host={hostStartedAt:boot,hostObservedAt:now-100,hostBuiltAt:boot-100000,identityMatch:true};
 const row={...signal,kind:'switch',value:227.4,threshold:200};
 const read=(timing,patch={},extra={})=>plan({...host,...extra,signals:[{...row,switchTiming:timing,...patch}]});
 for(const [visit,firstMs,secondMs,action,check] of [['first',210.1,17.3,'首次进入','第一次帧回调前'],['return',12,215.4,'返回','两次帧回调之间']]){
  const timing={visit,firstMs,secondMs};
  const current=read({...timing,other:'private field'});
  assert.deepEqual(current.items[0].switchTiming,timing);
  assert.equal(current.items[0].busyWindow,undefined);
  assert.equal(current.handoff.proposals.length,0);
  const item=current.handoff.watch[0];
  assert.deepEqual(item.switchTiming,timing);
  assert(item.evidence.includes('本次监测'+action));
  assert(item.verify.includes(check));
  assert.match(item.verify,/新采样时间/);
  assert(formatHealPlan(current).includes('两次回调间隔约 '+secondMs+' 毫秒'));
  assert(!JSON.stringify(item).includes('private field'));
 }
 const valid={visit:'first',firstMs:15};
 for(const report of [read(),read({...valid,firstMs:228}),read({...valid,visit:'cold'}),read(valid,{unit:'s'}),
  read(valid,{at:boot+15}),read(valid,{},{identityMatch:undefined}),read(valid,{},{hostObservedAt:now-30000})]){
  assert.equal(report.items[0].switchTiming,undefined);
  assert.match(report.handoff.watch[0].evidence,/首次进入或返回未记录/);
  assert.match(formatHealPlan(report),/首次进入或返回未记录/);
 }
 assert.equal(read(valid,{},{build:'b'.repeat(32)}).items.length,0);
 assert.equal(read(valid,{},{identityMatch:false}).items.length,0);
});

test('同一节点切页和长任务各自保留原始采样、时间解释与独立待核键',async()=>{
 const {forAgent}=await import('./situation.mjs');
 const boot=now-240000;
 const read=rows=>plan({...forAgent({enabled:true,rows},now-10),
  hostStartedAt:boot,hostObservedAt:now-50,identityMatch:true});
 const node='hub.map',sw={node,kind:'switch',at:now-150000,status:'alert',last:227.4,ceiling:200,
  switchTiming:{visit:'return',firstMs:201.4}};
 const busy={node,kind:'busy',at:now-5000,status:'watch',last:208,ceiling:173.46};
 const live=read([sw,busy]);
 assert.equal(live.items.length,2);
 const rows=Object.fromEntries(live.handoff.watch.map(row=>[row.key,row]));
 assert.equal(live.handoff.proposals.length,0);
 assert.equal(rows['hub.map/performance/switch'].sampleAt,sw.at);
 assert.equal(rows['hub.map/performance/switch'].switchTiming.secondMs,26);
 assert.equal(rows['hub.map/performance/busy'].sampleAt,busy.at);
 assert.deepEqual(rows['hub.map/performance/busy'].busyWindow,{startMs:234792,endMs:235000});
 assert.equal(rows['hub.map/performance/switch'].busyWindow,undefined);
 assert.equal(rows['hub.map/performance/busy'].switchTiming,undefined);
 const after=read([sw,busy,{...busy,status:'steady',at:now-20,last:93}]);
 assert.deepEqual(after.items.map(r=>r.metric),['switch']);
 assert.equal(after.items[0].sampleAt,sw.at);
});

test('同入口独立指标占用各自的待核名额，截断有计数，操作失败仍优先',()=>{
 const additionalSignals=['input','switch','frame'].map((kind,i)=>({...signal,kind,status:'watch',at:now-200-i}));
 const current=plan({signals:[signal],additionalSignals,outcomes:[outcome]},{limit:2});
 assert.equal(current.handoff.proposals[0].key,'hub.map/operation/usage');
 assert.equal(current.handoff.watch.length,2);
 assert.equal(current.handoff.watchMore,2);
 assert.equal(current.counts.omitted,3);
 assert.equal(current.items[0].category,'runtime_outcome');
 assert.equal(new Set(current.handoff.watch.map(r=>r.key)).size,2);
});

test('补充记录不能替代主读数、跨入口或绕过当前宿主、版本和有效期检查',()=>{
 const extra={...signal,kind:'switch',status:'watch',at:now-200};
 const run=(other={},rows=[extra])=>plan({signals:[signal],additionalSignals:rows,...other});
 assert.deepEqual(run().items.map(r=>r.metric),['busy','switch']);
 for(const patch of [{node:'hub.map'},{kind:'busy'},{kind:'private'},{status:'steady'},{unit:'MiB'},
  {value:Infinity},{value:-1},{at:now+2},{at:now-900000},{stale:true}]){
  assert.deepEqual(run({},[{...extra,...patch}]).items.map(r=>r.metric),['busy']);
 }
 assert.equal(run({},[null,extra,extra,extra]).items.length,2);
 assert.equal(run({},[...Array(96).fill(null),extra]).items.length,1);
 assert.equal(run({signals:[]}).items.length,0);
 assert.equal(run({signals:[{...signal,at:now-900000}]}).items.length,0);
 assert.equal(run({signals:[{...signal,status:'steady'}]}).items.length,0);
 assert.equal(run({hostStartedAt:now-150,hostObservedAt:now-40,identityMatch:true}).items.length,1);
 assert.equal(run({identityMatch:false}).items.length,0);
 assert.equal(run({build:'b'.repeat(32)}).items.length,0);
 assert.equal(run({state:'paused'}).items.length,0);
 const legacy=plan({signals:[signal]});
 assert.deepEqual(legacy.items.map(r=>r.metric),['busy']);
});

test('首页首次进入按同次快照的原始时间拆分交集，重读、排序和截断不改变结论',async()=>{
 const {forAgent}=await import('./situation.mjs');
 const boot=now-120000,end=boot+1678;
 const host={hostStartedAt:boot,hostObservedAt:now-10,identityMatch:true};
 const sw={node:'os.home',kind:'switch',at:end,last:770,ceiling:200,status:'alert',switchTiming:{visit:'first',firstMs:450.5}};
 const busy={node:'os.home',kind:'busy',at:end-1,last:215,ceiling:180,status:'alert'};
 const homeTimes=homeSteps.map((_,i)=>boot+903+Math.round(i*409/(homeSteps.length-1)));
 const report=forAgent({enabled:true,rows:[sw,busy],homeTimes},now-10);
 assert.equal(report.signals.length,1);
 assert.deepEqual(report.additionalSignals[0].homeBounds,[boot+903,boot+1312]);
 const expected={home:{startAt:boot+903,endAt:boot+1312,beforeFirstMs:404,betweenMs:0},
  busy:{at:end-1,beforeFirstMs:0,betweenMs:215}};
 const current=plan({...report,...host});
 const item=current.items.find(r=>r.metric==='switch'),agent=current.handoff.watch.find(r=>r.key.endsWith('/switch'));
 assert.equal(current.counts.total,2);
 assert.equal(current.handoff.proposals.length,0);
 assert.deepEqual(item.switchOverlap,expected);
 assert.deepEqual(agent.switchOverlap,expected);
 assert.equal(agent.sampleAt,end);
 assert.equal(item.busyWindow,undefined);
 assert.equal(current.items.find(r=>r.metric==='busy').switchOverlap,undefined);
 assert.match(agent.evidence,/第一次回调前与首页装配重叠约 404 毫秒.*两次回调之间与同节点长任务重叠约 215 毫秒.*不能据此判定原因/);
 assert.match(agent.verify,/首份快照.*有无长任务.*新采样时间/);
 assert.match(formatHealPlan(current),/仅表示时间重叠.*分开比较有无长任务/);
 const later=plan({...report,...host,at:now-1,hostObservedAt:now-3},{limit:1});
 assert.deepEqual(later.items[0].switchOverlap,expected);
 assert.equal(later.counts.omitted,1);
 const reversed=plan({...host,signals:[...report.additionalSignals,...report.signals]});
 assert.deepEqual(reversed.items.find(r=>r.metric==='switch').switchOverlap,expected);
});

test('不采信输入自带的交集，旧采样、其他入口、无效宿主和较新恢复均不得建立关联',()=>{
 const boot=now-120000,host={hostStartedAt:boot,hostObservedAt:now-100,identityMatch:true};
 const sw={...signal,kind:'switch',value:370,at:boot+1000,switchTiming:{visit:'return',firstMs:100},switchOverlap:{private:'PRIVATE'}};
 const task={...signal,at:sw.at-50,value:221};
 const read=(tasks,options={},patch={})=>plan({...host,...options,signals:[{...sw,...patch},...tasks]});
 const item=p=>p.items.find(r=>r.metric==='switch');
 const ok=read([task]);
 assert.deepEqual(item(ok).switchOverlap,{busy:{at:task.at,beforeFirstMs:1,betweenMs:220}});
 assert(!JSON.stringify(ok).includes('PRIVATE'));
 for(const p of [read([]),read([{...task,node:'hub.map'}]),read([{...task,unit:'s'}]),read([{...task,status:'stale'}]),
  read([{...task,at:sw.at+task.value}]),read([task,{...task,at:task.at+1,status:'steady',value:90}]),
  read([task],{identityMatch:undefined}),read([task],{hostObservedAt:now-21000}),read([task],{hostStartedAt:sw.at-250}),
  read([task],{},{switchTiming:null}),read([task],{},{switchTiming:{visit:'first',firstMs:371}}),
  read([task],{build:'b'.repeat(32)}),read([task],{state:'paused'}),read([task],{identityMatch:false})]){
  assert.equal(item(p)?.switchOverlap,undefined);
  assert(!JSON.stringify(p.handoff).includes('PRIVATE'));
 }
});

test('同一节点的旧长任务与新切换分开计算，到期只移除失效的时间交集',()=>{
 const end=now-899990,boot=end-10000;
 const host={hostStartedAt:boot,hostObservedAt:now-100,identityMatch:true};
 const sw={...signal,kind:'switch',value:200,at:end,switchTiming:{visit:'return',firstMs:120}};
 const busy={...signal,value:200,at:end-9};
 const live=plan({...host,signals:[sw,busy]});
 assert.equal(live.items[0].switchOverlap.busy.at,busy.at);
 const later=plan({...host,at:now,signals:[sw,busy]},{now:now+1});
 assert.equal(later.items.length,1);
 assert.equal(later.items[0].sampleAt,end);
 assert.equal(later.items[0].switchOverlap,undefined);
 assert.doesNotMatch(later.handoff.watch[0].evidence,/重叠/);
});

test('首页单独切页可按两次回调拆分固定阶段，不自动创建长任务或新告警',()=>{
 const boot=now-80000,host={hostStartedAt:boot,hostObservedAt:now-100,identityMatch:true};
 const homeTimes=homeSteps.map((_,i)=>boot+900+i*20);
 const sw={...signal,kind:'switch',at:boot+1120,value:180,switchTiming:{visit:'first',firstMs:85.25},homeTimes};
 const p=plan({...host,signals:[sw]});
 assert.equal(p.items.length,1);
 assert.equal(p.handoff.proposals.length,0);
 const item=p.items[0],agent=p.handoff.watch[0];
 assert.deepEqual(item.switchOverlap?.home,{startAt:homeTimes[0],endAt:homeTimes.at(-1),beforeFirstMs:85.25,betweenMs:94.75});
 assert.equal(item.busyWindow,undefined);
 assert.equal(item.switchOverlap.busy,undefined);
 assert.deepEqual(agent.switchPhases,item.switchPhases);
 assert.equal(agent.switchPhases.length,9);
 assert.deepEqual(agent.switchPhases[4],{phase:'装配顶栏',beforeFirstMs:5.25,betweenMs:14.75});
 assert.equal(agent.switchPhases.reduce((s,p)=>s+p.beforeFirstMs,0),85.25);
 assert.equal(agent.switchPhases.reduce((s,p)=>s+p.betweenMs,0),94.75);
 assert.match(agent.evidence,/第一次回调前重叠最长的阶段.*两次回调之间重叠最长的阶段.*不能据此判定原因/);
 assert.match(formatHealPlan(p),/同步工作与等待/);
 assert.equal(agent.sampleAt,sw.at);
 assert(!JSON.stringify(agent).includes('homeTimes'));
});

test('首页阶段仅来自同一宿主内完整的固定标记，不从装配首尾、旧版或冲突区间反推',()=>{
 const boot=now-120000,host={hostStartedAt:boot,hostObservedAt:now-20,identityMatch:true};
 const homeTimes=homeSteps.map((_,i)=>boot+900+i*20);
 const sw={...signal,kind:'switch',at:boot+1500,value:620,switchTiming:{visit:'first',firstMs:400},
  switchPhases:[{phase:'PRIVATE',beforeFirstMs:3000}]};
 const busy={...signal,at:sw.at-1,value:150,homeBounds:[homeTimes[0],homeTimes.at(-1)]};
 const read=(s=sw,b=busy,extra={})=>plan({...host,...extra,signals:[s,b]});
 const get=p=>p.items.find(r=>r.metric==='switch');
 const old=read();
 assert.equal(get(old).switchOverlap.home.beforeFirstMs,340);
 assert.equal(get(old).switchPhases,undefined);
 assert(!JSON.stringify(old).includes('PRIVATE'));
 const full={...sw,homeTimes};
 const verified=read(full);
 assert.equal(get(verified).switchPhases?.length,homeSteps.length-1);
 assert.deepEqual(get(verified).switchOverlap,get(old).switchOverlap);
 assert.deepEqual(get(verified).switchPhases,verified.handoff.watch[0].switchPhases);
 assert.equal(get(verified).switchOverlap.busy.betweenMs,150);
 for(const seq of [homeTimes.slice(1),homeTimes.with(1,0),homeTimes.with(3,'PRIVATE'),homeTimes.with(1,boot-1),
   homeTimes.with(-1,now+1),homeTimes.with(1,homeTimes[3]),homeTimes.with(-1,homeTimes.at(-1)-1)]){
  const result=read({...sw,homeTimes:seq});
  assert.equal(get(result).switchPhases,undefined);
  assert.equal(get(result).switchOverlap.busy.betweenMs,150);
  assert(!JSON.stringify(result.handoff).includes('PRIVATE'));
 }
 for(const extra of [{identityMatch:false},{identityMatch:undefined},{hostObservedAt:now-21000},{build:'c'.repeat(32)},{state:'paused'}])
  assert.equal(get(read(full,busy,extra))?.switchPhases,undefined);
 assert.equal(get(read({...full,node:'hub.map'},busy))?.switchPhases,undefined);
});

test('完整时间点由同节点长任务携带时可复用，冲突或缺失时不虚构切页阶段',()=>{
 const boot=now-70000,host={hostStartedAt:boot,hostObservedAt:now-100,identityMatch:true};
 const homeTimes=homeSteps.map((_,i)=>boot+1000+i*20);
 const sw={...signal,kind:'switch',at:boot+1280,value:300,switchTiming:{visit:'return',firstMs:115}};
 const busy={...signal,at:boot+1250,value:120,homeTimes};
 const read=(patch={})=>plan({...host,signals:[busy,{...sw,...patch}]}).items.find(r=>r.metric==='switch');
 assert.equal(read().switchPhases?.length,14);
 assert.equal(read().switchOverlap.busy.betweenMs,120);
 const conflict=read({homeTimes:homeTimes.with(2,homeTimes[2]+1)});
 assert.equal(conflict.switchPhases,undefined);
 assert.equal(conflict.switchOverlap.home,undefined);
 assert.equal(conflict.switchOverlap.busy.betweenMs,120);
 assert.equal(read({at:boot+1700}).switchPhases,undefined);
});

test('按需交接区分实时监测状态，保留暂停设置且不采信原始说明',()=>{
 const cases=[
  ['stale',/2 组性能样本已过期/,/新交互/],
  ['paused',/监测已暂停/,/保留暂停设置/],
  ['invalid',/记录无效/,/记录格式/],
  ['unavailable',/未取得桌面感知读数/,/只读探针/],
 ];
 const gaps=new Set();
 for(const [state,title,next] of cases){
  const p=plan({state,series:0,entries:0,stale:2,signals:[signal],outcomes:[outcome],
   reason:'PRIVATE',next:'PRIVATE',sensing:{state:'PRIVATE'}});
  const notice=p.handoff.sensing;
  assert.equal(notice.state,state);
  assert.match(notice.summary,title);
  assert.match(notice.next,next);
  assert.equal(notice.expiredSeries,state==='stale'?2:undefined);
  assert.equal(p.items.length,0);
  assert.equal(p.handoff.recovered.length,0);
  assert.equal(p.handoff.status,'incomplete');
  assert.match(formatHealPlan(p),next);
  assert.doesNotMatch(JSON.stringify(p),/PRIVATE|已暂停、过期或不可用/);
  gaps.add(p.signalGaps[0]);
 }
 assert.equal(gaps.size,cases.length);
});

test('过期的是整份快照时不能把上次的暂停或样本数当作当前事实',()=>{
 const data={state:'paused',stale:2,series:0,entries:0};
 const check=(patch,state)=>{
  const p=plan({...data,...patch});
  assert.equal(p.handoff.sensing.state,state);
  assert.doesNotMatch(formatHealPlan(p),/保留暂停|2 组性能/);
  assert.equal(p.handoff.sensing.expiredSeries,undefined);
 };
 check({at:now-900000},'expired_snapshot');
 check({at:now+1},'invalid_snapshot');
 check({schema:'PRIVATE'},'invalid_snapshot');
 check({identityMatch:false},'mismatch');
 check({build:'b'.repeat(32)},'mismatch');
 check({state:'PRIVATE'},'unknown');
 assert.equal(plan({...data,at:now-899999}).handoff.sensing.state,'paused');
});

test('隔离环境未读日常桌面、确知离线和探针无回执分别交接，不复制原因正文',async()=>{
 const {readHandoffSignals}=await import('./agent-handoff.mjs');
 const isolated=await readHandoffSignals({profile:'isolated',exe:'candidate.exe',isLive:false});
 assert.equal(isolated.sense.online,false);
 const notices=[isolated.sense,{online:false,state:'offline'},{online:false},{online:false,state:'paused'}].map(s=>
  plan({...s,reason:'PRIVATE'}).handoff.sensing);
 assert.deepEqual(notices.map(r=>r.state),['not_read','offline','unavailable','unavailable']);
 assert.match(notices[0].summary,/未读取日常桌面/);
 assert.doesNotMatch(JSON.stringify(notices),/PRIVATE|已暂停/);
});

test('等待实际交互仍保留有效的操作结果，不报告性能故障或伪造恢复',()=>{
 const receipt={...outcome,status:'ok',result:'ok',failed:'owner',failedAt:now-900};
 const p=plan({state:'waiting',outcomes:[receipt],signals:[]});
 assert.equal(p.handoff.sensing.state,'waiting');
 assert.equal(p.signalGaps.length,0);
 assert.equal(p.items.length,0);
 assert.equal(p.handoff.recovered.length,1);
 assert.match(formatHealPlan(p),/等待新的实际操作/);
 const active=plan({signals:[signal]});
 assert.equal(active.handoff.sensing,undefined);
 assert.equal(active.items.length,1);
});

test('两组过期读数与三次共创成员目录 502 分开呈现，成员目录仍待同版具名复验',()=>{
 const nodeId='contacts.groups',graph={nodes:{[nodeId]:{}}};
 const doctor={topAlerts:[{source:'os-dock.log',severity:'critical',nodeId,count:3,
  message:'成员目录请求失败',roomHttp:{action:'directory',http:502,at:now-8000}}]};
 const p=plan({state:'stale',series:0,entries:0,stale:2,signals:[]},{graph,doctor});
 assert.equal(p.handoff.sensing.expiredSeries,2);
 assert.equal(p.state,'action_required');
 assert.equal(p.counts.total,1);
 assert.equal(p.items[0].occurrences,3);
 assert.equal(p.handoff.proposals[0].key,'contacts.groups/runtime/growthRoom/directory/502');
 assert.equal(p.handoff.recovered.length,0);
 assert.match(formatHealPlan(p),/2 组性能样本已过期/);
 assert.match(formatHealPlan(p),/成员目录.*502/);
});

test('旧版无日期状态与矛盾的等待读数不能绕过暂停和时效核对',()=>{
 const undated=plan({schema:undefined,at:undefined,state:'paused',signals:[signal]});
 assert.equal(undated.handoff.sensing.state,'invalid_snapshot');
 assert.equal(undated.items.length,0);
 const waiting=plan({state:'waiting',signals:[signal],additionalSignals:[signal]});
 assert.equal(waiting.handoff.sensing.state,'waiting');
 assert.equal(waiting.items.length,0);
 assert.equal(plan({state:'offline',online:true}).handoff.sensing.state,'unknown');
});

test('领导绑定缺失独立提报，空快照回执不能证明上云，恢复仍需单独读回',async()=>{
 const {agendaObservation}=await import('./live.mjs');
 const graph={nodes:{'hub.growth':{}}};
 const coCreation={state:'leader_required',publicEntries:5};
 const link={office:'online',observedAt:new Date(now-30).toISOString(),perception:{coCreation}};
 const sample={phase:'current',attempt:now-100,lastRead:now-70,published:now-80,http:0,leaderConnected:false,secret:'PRIVATE'};
 const inspect=(patch={},other=link,extra={})=>plan({},{graph,link:other,
  agenda:agendaObservation({account:true,service:'live',agenda:{...sample,...patch},...extra},now-10)});
 for(const patch of [{},{published:0,phase:'local'},{lastRead:now-5100},{published:now-99999},{phase:'leader_required'}]){
  const report=inspect(patch);
  assert.equal(report.agendaSync.state,'leader_required');
  assert.equal(report.agendaSync.cloudRead,'unverified');
  assert.equal(report.items.length,1);
  assert.equal(report.items[0].category,'agenda_binding');
  assert.equal(report.handoff.proposals[0].key,'hub.growth/service/leader_required');
  assert.match(report.handoff.proposals[0].verify,/项目领导.*原会话.*勿代签/);
  assert.doesNotMatch(formatHealPlan(report),/未登录|连接失败|PRIVATE/);
  assert.doesNotMatch(JSON.stringify(report),/PRIVATE/);
 }
 for(const change of [{leaderConnected:true,leaderOnline:false},{phase:'restricted'},{phase:'publishing'},{phase:'office-offline'},
  {lastRead:now-35000},{attempt:now-20010},{lastRead:now+10},{leaderConnected:null}]){
  assert.equal(inspect(change).items.length,0,JSON.stringify(change));
 }
 for(const other of [{...link,office:'offline'},{...link,observedAt:new Date(now-35000).toISOString()},
  {...link,perception:{}},{...link,perception:{coCreation:{...coCreation,publicEntries:0}}},
  {...link,perception:{coCreation:{...coCreation,state:'leader_bound'}}}]){
  assert.equal(inspect({},other).items.length,0);
 }
 assert.equal(inspect({phase:'publishing-failed',http:503}).agendaSync.state,'failed');
 assert.equal(inspect({},link,{account:false,service:'signedOut'}).agendaSync.state,'signedOut');
 assert.equal(inspect({},link,{service:'offline',connection:{reason:'cloud_unavailable'}}).agendaSync.state,'failed');
});
test('降级与延迟分别交接，短时签收延迟仅复核，超十分钟只提报一次',()=>{
 const inspect=over600Seats=>plan({},{graph:{nodes:{'link.sharing':{},'link.presence':{}}},link:{office:'online',
  perception:{inbound:{observed:5,degraded:1,nativeUnconfirmed:1,affected:1},
   awaitingAck:{messages:2,delayed:1,over600Seats}}}});
 const pending=inspect(0).handoff;
 assert.equal(pending.proposals.length,1);
 assert.equal(pending.proposals[0].key,'link.presence/link/inbound');
 assert.match(pending.proposals[0].evidence,/实时接收已降级.*原窗口接收未确认/);
 assert.equal(pending.watch[0].key,'link.sharing/link/ack');
 assert.match(pending.watch[0].verify,/原席.*勿代签/);
 const late=inspect(1).handoff;
 assert.equal(late.proposals.length,2);
 assert.equal(late.watch.length,0);
 assert.equal(late.proposals.filter(row=>row.key==='link.sharing/link/ack').length,1);
});
