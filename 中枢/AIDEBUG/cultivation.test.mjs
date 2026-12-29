import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {openCultivation} from './cultivation-store.mjs';
import {rank,route,reference,planNextWork,planParallelWork} from './cultivation-policy.mjs';
import {assessQuality} from './node-quality.mjs';
import {buildCoreStatusModel,attachInsights} from './insights.mjs';
import {createHealthMonitor,observe} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';

const digest=v=>createHash('sha256').update(String(v)).digest('hex');
const net={nodes:[{id:'os.home',module:'home',checkIds:['one','two']},{id:'link.canvas',module:'link',checkIds:[]}]};
test('the observation window never creates the store or synchronizes usage',t=>{
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-view-'));
 t.after(()=>fs.rmSync(profile,{recursive:true,force:true}));
 const read=()=>openCultivation(profile,{network:net,readOnly:true});
 const check=expected=>{
  const db=read();
  try{
   const request={op:'snapshot',project:'os'};
   assert.equal(db.owner(request).fleet.totalSuppliers,expected);
   assert.throws(()=>db.owner({...request,refresh:true}));
   assert.throws(()=>db.owner({...request,op:'meter_changed'}));
  }finally{db.close();}
 };
 check(0);
 assert.equal(fs.existsSync(path.join(profile,'Cultivation')),false);
 let reads=0;
 const db=openCultivation(profile,{network:net,ledger:()=>{reads++;return [];}});
 try{
  db.owner({project:'os',op:'meter_changed'});
  db.owner({project:'os',op:'meter_changed'});
  assert.equal(reads,1);
  db.agent(reg);check(1);
 }finally{db.close();}
});
const reg={project:'os',op:'register',provider:'fixture',model:'demo-model',version:'v1',agent:'test',secret:digest(45)};
const fixture=(t,rows=[])=>{
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-cultivation-'));
 const make=()=>openCultivation(profile,{network:net,ledger:()=>rows,now:()=>10000000});
 let db=make();
 t.after(()=>{db.close();fs.rmSync(profile,{recursive:true,force:true});});
 const s=db.agent(reg);
 const agent=(op,extra={})=>db.agent({project:'os',sid:s.id,secret:reg.secret,op,...extra});
 const owner=(op,extra={},evidence)=>db.owner({project:'os',sid:s.id,op,confirmed:true,...extra},evidence);
 return {agent,owner,s,reopen(){db.close();db=make();}};
};
test('ledger replay preserves repeated billable events, separates estimates, missing and cache subsets',t=>{
 const row={role:'eyra',task:'internal',host:'secret.site',model:'sample',input:90,output:20,cached:60,reported:true,at:'2026-02-04T12:23:34Z'};
 const rows=[row,row,{...row,at:'2026-02-05',reported:false,estimated:true},{...row,model:'bad',input:-1},{...row,serviceRequests:1}];
 const {owner,reopen}=fixture(t,rows);
 const initial=owner('sync');assert.equal(initial.sync.added,4);assert.equal(initial.sync.services,1);
 assert.equal(initial.summary.find(r=>r.source==='metered').input,180);
 assert.equal(initial.summary.find(r=>r.source==='metered').cached,120);
 assert.equal(initial.summary.find(r=>r.source==='unknown').input,0);
 assert.equal(JSON.stringify(initial).includes('secret.site'),false);
 reopen();assert.equal(owner('sync').sync.added,0);
});
test('registration and self inspection never grant executable authority or trust unverified token counts',t=>{
 const {agent,s,owner}=fixture(t);
 assert.equal(s.status,'pending');
 for(const bad of [{project:'unrelated'},{secret:digest('other')}])assert.throws(()=>agent('self',bad));
 assert.throws(()=>agent('status',{state:'active',confirmed:true}));
 const r={request:'rq.1',node:'os.home',input:30000,output:40,cached:800};
 const receipt=agent('claim',r).id;assert(agent('claim',r).duplicate);
 assert.throws(()=>agent('claim',{...r,output:41}));
 agent('claim',{...r,revision:1,output:45});
 assert.equal(agent('self').records[0].output,45);
 assert.throws(()=>agent('claim',{...r,revision:2,cached:60000}));
 const offer={node:'os.home',receipt,domain:'interface',kind:'candidate',proof:digest('task')};
 assert.throws(()=>agent('nominate',offer));
 assert.throws(()=>agent('nominate',{...offer,kind:'signal',node:'link.canvas'}));
 const a=agent('nominate',{...offer,kind:'signal'});
 assert.throws(()=>agent('claim',{...r,revision:2,output:50}));
 assert.throws(()=>owner('verdict',{id:a.id,verdict:'accepted'}));
 assert.equal(agent('self').ranks.interface.tier,0);
});
test('credit requires newer matching, independent evidence, is idempotent, isolated by domain and reversible',t=>{
 const {agent,owner,reopen}=fixture(t);
 owner('status',{state:'active'});owner('limit',{domain:'engineering',cap:4});
 for(let i=0;i<2;i++){
  const receipt=agent('claim',{node:'os.home',request:'case-'+i,input:70,output:360}).id;
  const proof=digest('p'+i),offer={node:'os.home',domain:'engineering',kind:'signal',proof,receipt};
  const proposal=agent('nominate',offer);assert(agent('nominate',offer).duplicate);
  const accept={id:proposal.id,proof,check:'one',attested:true,verdict:'accepted'};
  const ev={node:'os.home',build:'local'+i,checks:[{state:'pass',id:'one',finished:new Date(10000001).toISOString()}]};
  assert.throws(()=>owner('verdict',accept,{...ev,stale:true}));
  assert.throws(()=>owner('verdict',accept,{...ev,node:'link.canvas'}));
  assert.throws(()=>owner('verdict',accept,{...ev,checks:[{state:'pass',id:'one',finished:'1970-01-01'}]}));
  owner('verdict',accept,ev);
  assert.throws(()=>owner('verdict',accept,ev));
 }
 reopen();
 const self=agent('self');
 assert.equal(self.ranks.engineering.tier,1);assert.equal(self.ranks.knowledge.tier,0);
 owner('verdict',{id:self.recent[0].id,verdict:'reverted'});
 assert.equal(agent('self').ranks.engineering.tier,0);
 assert.equal(agent('self').status,'paused');assert.throws(()=>agent('claim',{request:'last'}));
 owner('status',{state:'revoked'});assert.throws(()=>owner('status',{state:'active'}));
});
test('small samples, stale cases, mismatched leaderboard rows and manual ceilings cannot silently elevate rights',()=>{
 const data=Array.from({length:31},()=>({at:12,state:'accepted',kind:'candidate'}));
 assert.equal(rank(data,4,true,20).tier,4);assert.equal(rank(data,2,true,20).tier,2);
 assert.equal(rank(data,4,true,1e11).tier,0);assert.equal(rank(data.slice(0,1),4,true,20).tier,0);
 assert.equal(rank(data.map(r=>({...r,kind:'signal'})),4,true,20).tier,1);
 assert(!route(4,'execute'));assert(!route(1,'candidate'));
 assert.equal(reference({model:'other',source:'swe',place:1},reg),null);
});
test('node ratings never invent adjacent coverage, stale success, or average away a critical failure',()=>{
 const rows=[{id:'one',state:'fail',risk:'blocking'},{id:'two',state:'pass'}];
 const q=assessQuality(net,rows,{buildId:'1'});
 assert.equal(q.nodes['link.canvas'].score,null);assert(q.overview.score<50);assert(q.nodes['os.home'].critical);
 assert.equal(q.nodes['os.home'].dimensions.length,16);
 const next=assessQuality(net,rows.map(r=>({...r,state:'pass'})),{previous:q.nodes,buildId:'2'});
 assert(next.nodes['os.home'].delta>0);
 assert.equal(assessQuality(net,rows.map(r=>({...r,state:'expired'}))).overview.score,null);
});
test('bounded baseline excludes outliers, ignores unrecognized entries, closes and resets without a sampler',()=>{
 const s={};for(let i=1;i<200;i++)observe(s,'frame',8+i%2,i);
 assert.equal(s.samples.length,32);
 const old=JSON.stringify(s.samples);observe(s,'frame',55,201);observe(s,'frame',60,202);
 assert.equal(s.status,'alert');assert.equal(JSON.stringify(s.samples),old);
 const w=new EventTarget();let raw;w.localStorage={getItem:()=>raw,setItem:(_,v)=>raw=v};
 const monitor=createHealthMonitor(w);monitor.record('https://private','frame',100);assert(!raw);
 monitor.record('os.home','frame',12);monitor.setEnabled(false);monitor.record('os.home','frame',200);
 assert.equal(monitor.snapshot().rows[0].n,1);monitor.close();
 const other=createHealthMonitor(w);assert(!other.enabled);other.reset();assert.equal(other.snapshot().rows.length,0);other.close();
});

import {compareBoard,normalizeBoard,lookupVerified} from './cultivation-bench.mjs';
import {recommend} from './cultivation-policy.mjs';
test('cost, attribution and recovery do not reward gaming the counter',t=>{
 const {agent,owner}=fixture(t);
 owner('status',{state:'active'});
 const make=(n,domain='engineering')=>{
  const receipt=agent('claim',{request:'use-'+n,input:150,output:50,node:'os.home'}).id;
  const proof=digest('proof-'+n);
  const result=agent('nominate',{receipt,node:'os.home',proof,kind:'signal',domain});
  return {id:result.id,node:'os.home',proof,attested:true,check:'one',verdict:'accepted'};
 };
 const a=make(1),b=make(2),c=make(3,'tools');
 const ev={node:'os.home',build:'rev',checks:[{id:'one',state:'pass',finished:new Date(10000010).toISOString()}]};
 assert.throws(()=>owner('verdict',a,{...ev,checks:[...ev.checks,{state:'fail',id:'two'}]}));
 owner('verdict',a,ev);
 for(const item of [b,c])assert.throws(()=>owner('verdict',item,ev));
 owner('verdict',{id:b.id,verdict:'rejected'});
 const data=owner('snapshot');
 assert.deepEqual([data.efficiency[0].attribution,data.efficiency[0].acceptance,data.efficiency[0].cost],[100,50,600]);
 assert.equal(agent('self').efficiency.find(v=>v.domain==='engineering').cost,400);
 assert(recommend(agent('self'),assessQuality(net,[])).every(v=>v.kind==='signal'));
 owner('verdict',{id:a.id,verdict:'reverted'});
 assert.equal(owner('snapshot').efficiency[0].regression,100);
 assert.equal(owner('snapshot').efficiency[0].cost,null);
 assert.deepEqual(recommend(agent('self'),assessQuality(net,[])),[]);
 assert.equal(agent('self').recent.find(r=>r.id===c.id).state,'held');
});
test('optional lookup uses a fixed public URL, no identity disclosure, exact release and same harness',async t=>{
 const sample={agent:'mini-SWE-agent','mini-swe-agent_version':'1.0.2',model_display:'Demo Model',resolved:50,checked:true,date:'2025-02-01',model_release_date:20250101};
 const raw={leaderboards:[{name:'Verified',results:[sample,{...sample,model_display:'Other',resolved:60},
  {...sample,'mini-swe-agent_version':'1.1.2',model_display:'Other',resolved:90}]}]};
 const rows=normalizeBoard(raw),identity={model:'Demo-Model',version:'20250101'};
 assert.equal(compareBoard(rows,{...identity,version:'20250102'},0).status,'no-exact-release');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-public-'));fs.mkdirSync(path.join(dir,'Cultivation'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 let n=0;
 const fetcher=async(url,opt)=>{
  n++;assert(!url.includes('Demo'));assert.equal(opt.credentials,'omit');assert.equal(opt.redirect,'error');
  return {ok:true,body:[Buffer.from(JSON.stringify(raw))]};
 };
 const first=await lookupVerified(dir,identity,{fetcher});
 const result=first.result[0];assert.deepEqual([result.position,result.entries,result.stale],[2,2,true]);
 assert.equal((await lookupVerified(dir,identity,{fetcher})).result.length,1);assert.equal(n,1);
});
test('a different model version starts again and a pending identity cannot flood the ledger',t=>{
 const {agent,owner}=fixture(t);
 const another=agent('register',{...reg,version:'v2'});
 assert.equal(another.status,'pending');
 for(let i=0;i<200;i++)agent('claim',{request:'m'+i,node:'os.home',input:1,output:1});
 assert.throws(()=>agent('claim',{request:'overflow',node:'os.home',input:1,output:1}));
 assert.equal(owner('snapshot',{sid:another.id}).available.length,0);
});

test('older receipts and outcomes remain discoverable without moving between suppliers or projects',t=>{
 const {agent,owner}=fixture(t);
 const ids=[];
 for(let i=0;i<43;i++){
  const r=agent('claim',{request:'row'+i,node:'os.home',input:1,output:1});
  ids.push(r.id);
  if(i%2===0)agent('nominate',{receipt:r.id,proof:digest('row'+i),kind:'signal',domain:'analysis',node:'os.home'});
 }
 const first=owner('snapshot',{focus:'os.home'}),last=owner('snapshot',{focus:'os.home',pages:{work:1,receipts:1}});
 assert.deepEqual(first.more,{work:true,receipts:true});
 assert.deepEqual(last.more,{work:false,receipts:false});
 assert.equal(last.available[0].id,ids[1]);assert.equal(last.work.at(-1).receipt,ids[0]);
 assert.equal(owner('snapshot',{focus:'link.canvas'}).available.length,0);
 owner('status',{state:'paused'});
 assert.deepEqual(agent('self').ranks.analysis.allowed,[]);
});
test('persistent drifts, invalid saved state, pause, and recovery do not alter a verified score',()=>{
 const s={};
 for(let i=0;i<45;i++)observe(s,'frame',16,i);
 for(let i=45;i<54;i++)observe(s,'frame',21,i);
 assert.equal(s.status,'alert');
 assert.equal(assessQuality(net,[{id:'one',state:'pass'}],{signals:[{node:'os.home',status:'alert',at:50}],time:55}).nodes['os.home'].score,100);
 const win=new EventTarget();let raw='broken';
 win.localStorage={getItem:()=>raw,setItem:(_,v)=>raw=v};
 const m=createHealthMonitor(win);
 assert(m.snapshot().invalid);m.setEnabled(true);assert(!m.enabled);
 m.reset();assert(!m.enabled);m.setEnabled(true);assert(m.enabled);m.close();
});

test('native usage keeps explicit zero separate from null, damaged or missing counts', async t=>{
 const {readLedger}=await import('../../核心/OS/Client/Desktop/host/request-records.cjs');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'usage-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const items=[0,null,'invalid',undefined,2.5,-5].map((input,i)=>JSON.stringify({role:'eyra',usage:{model:'sample',at:new Date(100000+i).toISOString(),usage_reported:true,input_tokens:input,output_tokens:12}}));
 fs.writeFileSync(path.join(root,'usage.jsonl'),items.join('\n'));
 const {owner}=fixture(t,readLedger(root,'sim'));
 const summary=owner('sync').summary;
 assert.equal(summary.find(r=>r.source==='metered').requests,1);
 assert.equal(summary.find(r=>r.source==='metered').output,12);
 assert.equal(summary.find(r=>r.source==='unknown').requests,5);
});
test('held candidates stay isolated after activation and require a new human review and fresh evidence',t=>{
 const {owner,agent}=fixture(t);
 const receipt=agent('claim',{node:'os.home',request:'case-recheck',input:90,output:33}).id;
 const proof=digest('on-hold');
 const {id}=agent('nominate',{node:'os.home',domain:'analysis',kind:'signal',proof,receipt});
 owner('status',{state:'paused'});
 assert.throws(()=>owner('recheck',{id}));
 assert.equal(owner('status',{state:'active'}).work[0].state,'held');
 assert.throws(()=>agent('recheck',{id,confirmed:true}));
 assert.equal(owner('recheck',{id}).work[0].state,'pending');
 assert.throws(()=>owner('recheck',{id}));
 const accept={id,proof,check:'one',attested:true,verdict:'accepted'};
 const ev=t=>({node:'os.home',build:'v2',checks:[{state:'pass',id:'one',finished:new Date(t).toISOString()}]});
 assert.throws(()=>owner('verdict',accept,ev(10000000)));
 assert.equal(owner('verdict',accept,ev(10000001)).work[0].state,'accepted');
 assert.equal(agent('self').ranks.analysis.lastReviewedAt,10000000);
});

import {signalSummary} from './node-quality.mjs';
test('live signals link fresh neighbours without conferring evidence or inferring causes',()=>{
 const now=9000000;
 const graph={...net,edges:[{from:'link.canvas',to:'os.home'}]};
 const items=[{node:'os.home',kind:'frame',at:now-15000,status:'alert',label:'帧间隔'},
  {node:'link.canvas',kind:'switch',at:now-20,status:'watch',label:'切换'}];
 const q=assessQuality(graph,[{id:'one',state:'pass',scene:'eyra'}],{time:now,signals:items});
 assert.equal(q.correlations.pairs.length,1);
 assert.equal(q.nodes['os.home'].score,100);
 assert.equal(q.nodes['os.home'].evidenceLabel,'检查未齐');
 assert.equal(q.nodes['link.canvas'].score,null);assert.equal(q.nodes['link.canvas'].related,1);
 assert.equal(signalSummary(net,items,now).pairs.length,0);
 assert.equal(signalSummary(net,[items[0],{...items[1],kind:'frame'}],now).pairs.length,1);
 for(const change of [{at:now-50000},{at:now+50},{status:'paused'},{node:'unlisted'},{node:'os.home'}]){
  assert.equal(signalSummary(graph,[items[0],{...items[1],...change}],now).pairs.length,0);
 }
 assert.equal(signalSummary(graph,items,now+910000).pairs.length,0);
});
test('trend estimation requires recent normal observations and is cleared on pause, gaps and spikes',()=>{
 const mock=new EventTarget();let raw;
 mock.localStorage={getItem:()=>raw,setItem:(_,v)=>raw=v};
 const m=createHealthMonitor(mock);
 for(let i=0;i<8;i++)m.record('os.home','frame',10);
 for(let i=0;i<8;i++)m.record('os.home','frame',10+i*.5);
 const sample=m.snapshot().rows[0];
 assert.equal(sample.recent.length,8);
 const evidence=signalSummary(net,[sample]);
 assert.equal(evidence.trends.length,1);
 assert(evidence.trends[0].points>=1&&evidence.trends[0].points<=8);
 assert.equal(signalSummary(net,[{...sample,kind:'busy'}]).trends.length,0);
 assert.equal(signalSummary(net,[{...sample,recent:[5,9,5,8,5,9,5,11]}]).trends.length,0);
 m.setEnabled(false);m.setEnabled(true);
 assert.deepEqual(m.snapshot().rows[0].recent,[]);
 for(let i=0;i<10;i++)m.record('os.home','frame',10);
 m.record('os.home','frame',120);assert.equal(m.snapshot().rows[0].recent.length,0);
 const s={};for(let i=0;i<10;i++)observe(s,'frame',10,10+i);
 observe(s,'frame',10,900020);assert.equal(s.normalRun,1);
 m.close();
});
test('scene, evidence source or additional pending registration prevents a misleading score comparison',()=>{
 const init=[{id:'one',state:'pass',scene:'eyra',basis:'isolated-window'},{id:'two',state:'expired'}];
 const q=assessQuality(net,init,{buildId:'a'});
 const change=(network,first)=>assessQuality(network,[{...init[0],...first},init[1]],{buildId:'b',previous:q.nodes}).nodes['os.home'].delta;
 assert.equal(change(net,{}),0);
 assert.equal(change(net,{scene:'link'}),null);
 assert.equal(change(net,{basis:'static'}),null);
 assert.equal(change({nodes:[{id:'os.home',checkIds:['one','two','three']}]},{}),null);
});


test('an expired observation cannot supply half of the next repeated alert',()=>{
 const s={};
 observe(s,'frame',45,1);assert.equal(s.status,'watch');
 observe(s,'frame',45,900001);assert.equal(s.status,'watch');assert.equal(s.consecutive,1);
 observe(s,'frame',45,900002);assert.equal(s.status,'alert');
});

test('perception model 7-scenario replay benchmark measures detection, false-positives, baseline integrity and overhead',()=>{
 // 1) Cold start: normal samples stay in learning (<8) then steady (>=8) with zero false alerts.
 const cold={};let coldFalse=0;
 for(let i=0;i<10;i++){
  const r=observe(cold,'input',10+(i%3),1000+i*1000);
  if(r.anomaly)coldFalse++;
 }
 assert.equal(coldFalse,0);
 assert.equal(cold.status,'steady');
 assert.equal(cold.samples.length,10);

 // 2) Normal high load: bounded elevated activity within tolerance produces zero alerts.
 const load={};
 for(let i=0;i<12;i++)observe(load,'frame',16+(i%2),1000+i*1000);
 let loadAlerts=0;
 for(let i=0;i<12;i++){
  observe(load,'frame',20+(i%2),20000+i*1000);
  if(load.status==='alert')loadAlerts++;
 }
 assert.equal(loadAlerts,0);

 // 3) Slow drift: steady upward creep is caught by drift/ceiling or trend estimation within bounded delay.
 const drift={};let t=1000,driftDetectedAt=-1;
 for(let i=0;i<10;i++)observe(drift,'frame',12,t+=1000);
 for(let step=1;step<=16;step++){
  const val=12+step*1.2;
  const r=observe(drift,'frame',val,t+=1000);
  if((r.anomaly||r.trend)&&driftDetectedAt<0)driftDetectedAt=step;
 }
 assert(driftDetectedAt>0&&driftDetectedAt<=12,'slow drift should be detected within 12 samples, got '+driftDetectedAt);

 // 4) Spike + baseline non-contamination: outliers trigger watch/alert without polluting normal median.
 const spike={};
 for(let i=0;i<12;i++)observe(spike,'busy',55+(i%4),1000+i*1000);
 const samplesBefore=[...spike.samples];
 const r1=observe(spike,'busy',351,20000); // mirrors observed 351ms hub.map longtask (>320 critical)
 assert.equal(r1.critical,true);
 assert.equal(spike.status,'alert');
 assert.deepEqual(spike.samples,samplesBefore,'critical spike must not contaminate normal baseline');
 assert.equal(spike.samples.length,12);

 // 5) Disconnect / stream gap: >15m resets run/drift/consecutive and marks stale in snapshot; >7d wipes series.
 const gap={};
 for(let i=0;i<10;i++)observe(gap,'input',12,1000+i*1000);
 observe(gap,'input',90,20000);assert.equal(gap.status,'watch');
 observe(gap,'input',12,20000+900000);assert.equal(gap.consecutive,0);assert.equal(gap.drift,0);
 observe(gap,'input',14,20000+900000+7*86400000+1000);
 assert.equal(gap.samples.length,1,'over 7-day gap must restart baseline cleanly');

 // 6) Sleep recovery: single wake spike -> watch, followed by normal samples -> steady without false alert.
 const sleep={};
 for(let i=0;i<10;i++)observe(sleep,'switch',90,1000+i*1000);
 observe(sleep,'switch',260,1000+10*1000+1800000);assert.equal(sleep.status,'watch');
 observe(sleep,'switch',95,1000+10*1000+1801000);assert.equal(sleep.status,'steady');

 // 7) Overhead & write-throttling check: 1000 samples stay fast and do not spam localStorage.
 const mock=new EventTarget();let writes=0,raw='';
 mock.localStorage={getItem:()=>raw,setItem:(_,v)=>{writes++;raw=v;}};
 const m=createHealthMonitor(mock);
 const startCpu=process.hrtime.bigint();
 for(let i=0;i<1000;i++)m.record('hub.map','input',10+(i%5));
 const elapsedMs=Number(process.hrtime.bigint()-startCpu)/1e6;
 assert(elapsedMs<150,'1000 samples should stay well below 150ms, got '+elapsedMs.toFixed(2)+'ms');
 assert(writes<=2,'normal steady sampling must throttle localStorage flushes, got '+writes);
 m.close();
});

test('central core global status model projects 5 real systems, merges duplicate logs, and never fakes data',()=>{
 const now=20000000;
 const coreNet={nodes:[
  {id:'hub.sensing',label:'中枢感知',module:'hub-dev',checkIds:['center.module-evidence']},
  {id:'api.models',label:'模型配置',module:'settings',checkIds:['models.binding']},
  {id:'hub.map',label:'中枢地图',module:'hub-dev',checkIds:['center.map']},
  {id:'link.canvas',label:'Link 办公室',module:'link',checkIds:['link.entry']},
  {id:'core.storage',label:'资料定位',module:'core',checkIds:[]}
 ]};
 const checks=[
  {id:'center.module-evidence',state:'pass',scene:'center'},
  {id:'models.binding',state:'pass',scene:'models'},
  {id:'center.map',state:'pass',scene:'center'},
  {id:'link.entry',state:'pass',scene:'link'}
 ];
 const q=assessQuality(coreNet,checks,{buildId:'9021a3fd',time:now});
 // Empty / stale sense state: must NOT fabricate logs or pretend stale is fresh.
 const staleModel=buildCoreStatusModel({
  network:coreNet,quality:q,
  senseState:{enabled:true,invalid:false,rows:[{node:'hub.map',kind:'busy',label:'主线程长任务',unit:'ms',last:351,at:now-1000000,status:'stale',accepted:4,n:4,anomalies:1}]},
  now
 });
 assert.equal(staleModel.layers.length,5);
 assert.equal(staleModel.events.length,0,'stale observations must not fabricate live event logs');
 assert.equal(staleModel.layers.find(l=>l.id==='storage').status,'stale');
 assert.equal(q.nodes['core.storage'].gapReason,'尚无当前构建的直接判定证据');
 assert.equal(q.nodes['hub.map'].lowConfidence,true);

 // Active samples + duplicate merging + cross-reference systemId + shape+text anomaly encoding.
 const activeRows=[
  {node:'hub.map',kind:'busy',label:'主线程长任务',unit:'ms',last:351,median:60,ceiling:180,at:now-4000,status:'alert',accepted:10,n:11,anomalies:1},
  {node:'hub.map',kind:'busy',label:'主线程长任务',unit:'ms',last:351,median:60,ceiling:180,at:now-2000,status:'alert',accepted:10,n:12,anomalies:2},
  {node:'os.home',kind:'input',label:'输入至绘制回调',unit:'ms',last:11,median:12,ceiling:30,at:now-1000,status:'steady',accepted:10,n:10,anomalies:0}
 ];
 const liveModel=buildCoreStatusModel({network:coreNet,quality:q,senseState:{enabled:true,invalid:false,rows:activeRows},now});
 assert.equal(liveModel.state,'alert');
 assert.equal(liveModel.shape,'▲');
 const storageLayer=liveModel.layers.find(l=>l.id==='storage');
 assert.equal(storageLayer.status,'alert');
 assert.equal(liveModel.layers.filter(l=>l.metric.includes('351')).length,1);
 assert.equal(liveModel.priority.systemId,'storage');
 assert.equal(storageLayer.shape,'▲');
 const mergedBusy=liveModel.events.find(e=>e.nodeId==='hub.map'&&e.systemId==='storage');
 assert(mergedBusy,'busy longtask should route to storage system layer');
 assert.equal(mergedBusy.count,2,'duplicate events must merge with count');
});

test('cultivation planNextWork covers 5 identity scenarios and interruption-first resume',t=>{
 const {agent,owner,s,reopen}=fixture(t);
 const q=assessQuality(net,[{id:'one',state:'pass',scene:'eyra'}],{buildId:'9021a3fd'});
 const nodePaths={'os.home':['核心/OS/Program/os'],'link.canvas':['核心/OS/Program/official/link']};

 // Scenario 1: Newbie (pending status, tier 0) gets signal-level onboarding work.
 const newbie=agent('next',{quality:q,context:{nodePaths}});
 assert.equal(newbie.identityState,'newbie');
 assert(newbie.recommended.length>0);
 assert.equal(newbie.recommended[0].kind,'signal');
 assert(newbie.recommended[0].whyRanked&&newbie.recommended[0].firstStep&&newbie.recommended[0].passCriteria);

 // Scenario 2: Existing unfinished / paused / interrupted work is ranked FIRST.
 const resumed=agent('next',{quality:q,context:{
  actor:s.id,nodePaths,
  tasks:[
   {project:'os',task:'task-paused-1',role:'engineering',phase:'paused',checkpoint_version:2,last_active_at:9999000,
    remaining_steps:['补齐感知评测集'],evidence_ref:'checkpoint-v2',permission:true,conflict:[],owner:s.id,
    scope_paths:['中枢/AIDEBUG/insights.mjs'],recovery_condition:'额度恢复后确认无冲突写 ready'},
   {project:'os',task:'task-drop-2',role:'analysis',phase:'interrupted',checkpoint_version:1,last_active_at:9998000,
    remaining_steps:['核对中断前改动'],evidence_ref:'checkpoint-v1',permission:true,conflict:[],owner:s.id,
    scope_paths:['中枢/AIDEBUG/node-quality.mjs'],recovery_condition:''}
  ]
 }});
 assert.equal(resumed.resumable.length,2);
 assert.equal(resumed.resumable[0].task,'task-paused-1');
 assert(resumed.resumable[1].whyRanked.includes('中断原因待核对'));

 // Scenario 3: Scope conflict blocks occupied node with reason & alternatives.
 owner('status',{state:'active'});
 const conflicted=agent('next',{quality:q,context:{
  actor:s.id,nodePaths,
  occupiedScopes:[{owner:'agent-other',ref:'SCOPE-99',paths:['核心/OS/Program/official/link']}]
 }});
 assert(conflicted.unavailable.some(u=>u.kind==='occupied'&&u.node==='link.canvas'&&u.alternatives.length>0));
 assert(!conflicted.recommended.some(r=>r.node==='link.canvas'));

 // Scenario 4: Unauthorized (paused / revoked) cannot receive new work.
 owner('status',{state:'paused'});
 const pausedPlan=agent('next',{quality:q,context:{actor:s.id,nodePaths}});
 assert.equal(pausedPlan.identityState,'paused');
 assert.equal(pausedPlan.recommended.length,0);
 assert(pausedPlan.unavailable.some(u=>u.kind==='status'));

 // Scenario 5: No eligible tasks when all nodes are healthy & high-confidence.
 owner('status',{state:'active'});
 const healthyNet={nodes:[{id:'core.only',module:'core',checkIds:['c1','c2','c3','c4','c5','c6','c7','c8','c9']}]};
 const healthyChecks=[
  {id:'c1',state:'pass',scene:'s1'},{id:'c2',state:'pass',scene:'s2'},
  {id:'c3',state:'pass',scene:'s1',dimension:'motion'},{id:'c4',state:'pass',scene:'s1',dimension:'chain'},
  {id:'c5',state:'pass',scene:'s1',dimension:'maintenance'},{id:'c6',state:'pass',scene:'s1'},
  {id:'c7',state:'pass',scene:'s2'},{id:'c8',state:'pass',scene:'s2'},{id:'c9',state:'pass',scene:'s2'}
 ];
 // Verify empty queue case directly with planNextWork.
 const emptyPlan=planNextWork(agent('self'),{buildId:'9021a3fd',queue:[],nodes:{}},{actor:s.id});
 assert.equal(emptyPlan.identityState,'idle');
 assert.equal(emptyPlan.recommended.length,0);
 assert.equal(emptyPlan.resumable.length,0);

 // Verify persistence survives simulated service restart (reopen).
 reopen();
 const afterRestart=agent('next',{quality:q,context:{actor:s.id,nodePaths}});
 assert.equal(afterRestart.identityState,'ready');
 assert(afterRestart.recommended.length>0);
});

test('planNextWork rejects missing identity, unassigned owner, revoked/paused identity, unknown/denied permission, conflicts, and never guesses pause reason',()=>{
 const simQuality={buildId:'sim',nodes:{},queue:[]};

 // 1) Missing identity / actor -> must NEVER offer resume.
 const noActor=planNextWork(null,simQuality,{tasks:[{task:'sample',owner:'worker'}]});
 assert.equal(noActor.identityState,'unregistered');
 assert.equal(noActor.resumable.length,0);
 assert(noActor.unavailable.some(u=>u.kind==='resume'&&u.task==='sample'));

 // 2) Unassigned owner -> must NEVER presume own work.
 const unassigned=planNextWork({id:'worker',status:'active'},simQuality,{tasks:[{task:'sample',permission:true}]});
 assert.equal(unassigned.resumable.length,0);
 assert(unassigned.unavailable.some(u=>u.kind==='resume'&&u.task==='sample'&&u.blockedReason.includes('未指定负责人')));

 // 3) Revoked identity (even with owner match & permission:true) -> must NEVER offer resume.
 const revoked=planNextWork({id:'worker',status:'revoked'},simQuality,{tasks:[{task:'sample',owner:'worker',phase:'doing',permission:true}]});
 assert.equal(revoked.identityState,'revoked');
 assert.equal(revoked.resumable.length,0);
 assert(revoked.unavailable.some(u=>u.kind==='resume'&&u.task==='sample'&&u.blockedReason.includes('永久撤销')));

 // 3b) Paused identity -> must NEVER offer resume.
 const pausedId=planNextWork({id:'worker',status:'paused'},simQuality,{tasks:[{task:'sample',owner:'worker',phase:'doing',permission:true}]});
 assert.equal(pausedId.identityState,'paused');
 assert.equal(pausedId.resumable.length,0);
 assert(pausedId.unavailable.some(u=>u.kind==='resume'&&u.task==='sample'));

 // 4) Paused task with unknown reason -> allowed to resume if owned+permitted, MUST NOT guess quota/budget.
 const pausedUnknown=planNextWork({id:'worker',status:'active'},simQuality,{tasks:[{task:'sample',owner:'worker',phase:'paused',permission:true}]});
 assert.equal(pausedUnknown.resumable.length,1);
 assert(!/额度|预算/.test(pausedUnknown.resumable[0].whyRanked),'unknown pause reason must not guess quota/budget: '+pausedUnknown.resumable[0].whyRanked);
 assert(pausedUnknown.resumable[0].whyRanked.includes('暂停原因未记录'));

 // 4b) Paused task with explicit recorded reason -> cites recorded reason faithfully.
 const pausedRecorded=planNextWork({id:'worker',status:'active'},simQuality,{tasks:[{task:'sample',owner:'worker',phase:'paused',permission:true,recovery_condition:'等待可用内存恢复至 3GB 以上'}]});
 assert.equal(pausedRecorded.resumable.length,1);
 assert(pausedRecorded.resumable[0].whyRanked.includes('等待可用内存恢复至 3GB 以上'));
 assert(!/额度|预算/.test(pausedRecorded.resumable[0].whyRanked));

 // 5) Explicit permission denial -> blocked in unavailable, not offered.
 const denied=planNextWork({id:'worker',status:'active'},simQuality,{tasks:[{task:'sample',owner:'worker',phase:'doing',permission:false}]});
 assert.equal(denied.resumable.length,0);
 assert(denied.unavailable.some(u=>u.kind==='resume'&&u.task==='sample'&&u.blockedReason.includes('显式拒绝')));

 // 6) Missing/unknown permission (default omitted) -> blocked in unavailable, never defaults to true.
 const permUnknown=planNextWork({id:'worker',status:'active'},simQuality,{tasks:[{task:'sample',owner:'worker',phase:'doing'}]});
 assert.equal(permUnknown.resumable.length,0);
 assert(permUnknown.unavailable.some(u=>u.kind==='resume'&&u.task==='sample'&&u.blockedReason.includes('permission')));

 // 7) Scope conflict (explicit task conflict OR overlapping occupiedScopes) -> blocked in unavailable with alternatives.
 const explicitConflict=planNextWork({id:'worker',status:'active'},simQuality,{tasks:[{task:'sample',owner:'worker',phase:'doing',permission:true,conflict:['agent-b (SCOPE-99)']}]});
 assert.equal(explicitConflict.resumable.length,0);
 assert(explicitConflict.unavailable.some(u=>u.kind==='conflict'&&u.task==='sample'&&u.alternatives.length>0));

 const overlapConflict=planNextWork({id:'worker',status:'active'},simQuality,{
  tasks:[{task:'sample',owner:'worker',phase:'doing',permission:true,scope_paths:['中枢/AIDEBUG/insights.mjs']}],
  occupiedScopes:[{owner:'agent-other',ref:'SCOPE-88',paths:['中枢/AIDEBUG']}]
 });
 assert.equal(overlapConflict.resumable.length,0);
 assert(overlapConflict.unavailable.some(u=>u.kind==='conflict'&&u.task==='sample'&&u.blockedReason.includes('agent-other')));
});

test('planNextWork M77-C2 binding protection: binding_invalid priority, version comparison only when both present, legacy compatibility, and zero identity leakage',()=>{
 const quality=assessQuality(net,[{id:'one',state:'pass',scene:'eyra'}],{buildId:'b-m77'});
 const activeId={id:'worker-a',status:'active',ranks:{engineering:{tier:2,cap:4,rollback:false}}};
 const baseTask={project:'os',task:'task-m77',role:'engineering',phase:'doing',checkpoint_version:8,owner:'worker-a',permission:true,scope_paths:['中枢/AIDEBUG/cultivation-policy.mjs']};

 // 1) Station-level binding_invalid takes strict priority even if binding_version matches -> blocks BOTH resumable and recommended.
 const stationBad=planNextWork(activeId,quality,{
  actor:'worker-a',binding_invalid:true,binding_version:2,native_session_id:'SECRET_WIN_999',
  tasks:[{...baseTask,binding_version:2,native_session_id:'SECRET_WIN_888'}]
 });
 assert.equal(stationBad.identityState,'binding_invalid');
 assert.equal(stationBad.resumable.length,0);
 assert.equal(stationBad.recommended.length,0);
 assert(stationBad.unavailable.some(u=>u.kind==='resume'&&u.task==='task-m77'&&u.bindingStatus==='invalid'));
 assert(stationBad.unavailable.some(u=>u.kind==='binding'&&u.bindingStatus==='invalid'));
 assert(!JSON.stringify(stationBad).includes('SECRET_WIN_'),'must never leak native_session_id');

 // 2) Task-level binding_invalid or invalidated/revoked transport blocks only the invalid task.
 const taskBad=planNextWork(activeId,quality,{
  actor:'worker-a',binding_version:2,
  tasks:[
   {...baseTask,task:'task-bad-flag',binding_invalid:true,binding_version:2},
   {...baseTask,task:'task-bad-transport',transport:'invalidated',binding_version:2},
   {...baseTask,task:'task-good',binding_version:2}
  ]
 });
 assert.deepEqual(taskBad.resumable.map(r=>r.task),['task-good']);
 assert.equal(taskBad.resumable[0].bindingVerified,true);
 assert.equal(taskBad.resumable[0].bindingStatus,'verified');
 assert(taskBad.unavailable.some(u=>u.task==='task-bad-flag'&&u.bindingStatus==='invalid'));
 assert(taskBad.unavailable.some(u=>u.task==='task-bad-transport'&&u.bindingStatus==='invalidated'));

 // 3) Station-level invalidated/revoked transport blocks BOTH resumable and recommended.
 const revokedTransport=planNextWork(activeId,quality,{
  actor:'worker-a',station:{transport:'revoked',binding_version:2,native_session_id:'SECRET_ST_777'},
  tasks:[{...baseTask,binding_version:2}]
 });
 assert.equal(revokedTransport.identityState,'revoked');
 assert.equal(revokedTransport.resumable.length,0);
 assert.equal(revokedTransport.recommended.length,0);
 assert(!JSON.stringify(revokedTransport).includes('SECRET_ST_777'));

 // 4) Both binding_version present and mismatched (top-level or nested checkpoint.binding_version) -> blocked.
 const mismatch=planNextWork(activeId,quality,{
  actor:'worker-a',binding_version:3,
  tasks:[
   {...baseTask,task:'task-old-flat',binding_version:2},
   {...baseTask,task:'task-old-nested',checkpoint:{version:8,state:'ready',binding_version:1}}
  ]
 });
 assert.equal(mismatch.resumable.length,0);
 assert(mismatch.unavailable.some(u=>u.task==='task-old-flat'&&u.bindingStatus==='mismatch'));
 assert(mismatch.unavailable.some(u=>u.task==='task-old-nested'&&u.bindingStatus==='mismatch'));

 // 5) Legacy archive compatibility & never guessing missing as equal:
 //    a) neither side has binding_version -> legacy_unverified (compatible, bindingVerified: false)
 //    b) only one side has binding_version -> partial_unverified (compatible, bindingVerified: false)
 //    c) non-positive / malformed binding_version -> treated as missing (unverified), never matches
 const legacyBothMissing=planNextWork(activeId,quality,{actor:'worker-a',tasks:[{...baseTask,task:'task-legacy'}]});
 assert.equal(legacyBothMissing.resumable.length,1);
 assert.equal(legacyBothMissing.resumable[0].bindingVerified,false);
 assert.equal(legacyBothMissing.resumable[0].bindingStatus,'legacy_unverified');
 assert(legacyBothMissing.resumable[0].bindingNote.includes('未把缺失推定为一致'));

 const partialCurrentOnly=planNextWork(activeId,quality,{
  actor:'worker-a',binding_version:2,
  tasks:[{...baseTask,task:'task-no-ckpt-bv'},{...baseTask,task:'task-zero-bv',binding_version:0}]
 });
 assert.equal(partialCurrentOnly.resumable.length,2);
 for(const r of partialCurrentOnly.resumable){
  assert.equal(r.bindingVerified,false);
  assert.equal(r.bindingStatus,'partial_unverified');
  assert(r.bindingNote.includes('未把缺失推定为一致'));
 }

 const partialCkptOnly=planNextWork(activeId,quality,{
  actor:'worker-a',
  tasks:[{...baseTask,task:'task-ckpt-only',binding_version:2}]
 });
 assert.equal(partialCkptOnly.resumable.length,1);
 assert.equal(partialCkptOnly.resumable[0].bindingVerified,false);
 assert.equal(partialCkptOnly.resumable[0].bindingStatus,'partial_unverified');

 // 6) real nested Link status projection: context.self.{binding_version,binding_invalid,transport}
 //    vs tasks[].{id,status,write_paths,checkpoint:{version,state,updated,binding_version}},
 //    plus strict non-disclosure of other actors' checkpoint versions / sessions / archives.
 const nestedMatch=planNextWork(activeId,quality,{
  actor:'worker-a',
  self:{actor_id:'worker-a',binding_version:4,transport:'connected',runtime_state:'idle',native_session_id:'SELF_PRIV_4'},
  tasks:[
   {id:'task-real-match',project:'os',status:'doing',owner:'worker-a',permission:true,write_paths:['中枢/AIDEBUG/cultivation-policy.mjs'],
    checkpoint:{version:10,state:'ready',updated:1797605400,binding_version:4}},
   {id:'task-real-stale',project:'os',status:'doing',owner:'worker-a',permission:true,write_paths:['中枢/AIDEBUG/insights.mjs'],
    checkpoint:{version:9,state:'paused',updated:1797605300,binding_version:3}},
   {id:'task-other-actor',project:'os',status:'doing',owner:'worker-b',permission:true,write_paths:['中枢/UI/other.mjs'],
    checkpoint:{version:77,state:'paused',updated:1797605350,binding_version:9,native_session_id:'OTHER_PRIV_9',archive:'C:/private/secret'}}
  ]
 });
 assert.deepEqual(nestedMatch.resumable.map(r=>r.task),['task-real-match']);
 assert.equal(nestedMatch.resumable[0].checkpoint_version,10);
 assert.equal(nestedMatch.resumable[0].bindingVerified,true);
 assert.equal(nestedMatch.resumable[0].bindingStatus,'verified');
 assert(nestedMatch.unavailable.some(u=>u.task==='task-real-stale'&&u.bindingStatus==='mismatch'));
 const nestedJson=JSON.stringify(nestedMatch);
 assert(!nestedJson.includes('SELF_PRIV_4')&&!nestedJson.includes('OTHER_PRIV_9')&&!nestedJson.includes('task-other-actor')&&!nestedJson.includes('C:/private/secret'),
  'must never leak self/other native_session_id, archive path, or another actor checkpoint version');

 const nestedSelfInvalid=planNextWork(activeId,quality,{
  actor:'worker-a',
  self:{actor_id:'worker-a',binding_invalid:true,binding_version:4,transport:'connected'},
  tasks:[{id:'task-real-match',project:'os',status:'doing',owner:'worker-a',permission:true,checkpoint:{version:10,state:'ready',updated:1797605400,binding_version:4}}]
 });
 assert.equal(nestedSelfInvalid.identityState,'binding_invalid');
 assert.equal(nestedSelfInvalid.resumable.length,0);
 assert.equal(nestedSelfInvalid.recommended.length,0);

 const nestedSelfTransportInvalid=planNextWork(activeId,quality,{
  actor:'worker-a',
  self:{actor_id:'worker-a',binding_version:4,transport:'invalidated'},
  tasks:[{id:'task-real-match',project:'os',status:'doing',owner:'worker-a',permission:true,checkpoint:{version:10,state:'ready',updated:1797605400,binding_version:4}}]
 });
 assert.equal(nestedSelfTransportInvalid.identityState,'invalidated');
 assert.equal(nestedSelfTransportInvalid.resumable.length,0);
 assert.equal(nestedSelfTransportInvalid.recommended.length,0);
});

test('planNextWork deep gaps: capability bestDomain, duplicate/self/anonymous occupancy, resumable ordering, evidence honesty, novice safety, and store self.actor_id',t=>{
 const makeNode=(id,ov={})=>({
  id,label:ov.label||id,module:ov.module||'hub-dev',
  priority:ov.priority??2,critical:ov.critical??false,
  measured:ov.measured??1,checks:ov.checks??2,missing:ov.missing??1,
  confidence:ov.confidence??40,score:ov.score??75,related:ov.related??0,
  signals:ov.signals??0,trend:ov.trend??0,evidenceLabel:ov.evidenceLabel||'检查未齐',
  dimensions:ov.dimensions||[
   {id:'correct',label:'正确性',state:'warn',score:70,guide:'核对边界',checks:['chk.correct']},
   {id:'recovery',label:'恢复性',state:'warn',score:70,guide:'核对恢复',checks:['chk.recovery']}
  ]
 });

 // 1) Provider capability matching: high-tier clean domain beats lower-tier rolled-back earlier domain.
 const specialist={id:'spec',status:'active',ranks:{engineering:{tier:0,cap:0,rollback:true},analysis:{tier:3,cap:4,rollback:false}}};
 const capPlan=planNextWork(specialist,{buildId:'b1',queue:['hub.node'],nodes:{'hub.node':makeNode('hub.node')}},{actor:'spec'});
 assert.equal(capPlan.recommended[0].domain,'analysis');
 assert.equal(capPlan.recommended[0].kind,'candidate');
 assert(!capPlan.recommended[0].capNote.includes('回退'),'clean analysis domain must not inherit rollback warning from engineering');

 // 2) Duplicate task deduplication (keeps latest checkpoint, fail-closes invalid/conflict/closed copies).
 const worker={id:'w-a',status:'active',ranks:{engineering:{tier:2,cap:4,rollback:false}}};
 const dupPlan=planNextWork(worker,{buildId:'b2',queue:[],nodes:{}},{
  actor:'w-a',binding_version:2,
  tasks:[
   {task:'t-dup',owner:'w-a',phase:'paused',checkpoint_version:3,binding_version:2,permission:true,last_active_at:1000},
   {task:'t-dup',owner:'w-a',phase:'doing',checkpoint_version:5,binding_version:2,permission:true,last_active_at:2000},
   {task:'t-poison',owner:'w-a',phase:'doing',checkpoint_version:2,binding_version:2,permission:true,binding_invalid:true},
   {task:'t-poison',owner:'w-a',phase:'doing',checkpoint_version:4,binding_version:2,permission:true},
   {task:'t-closed',owner:'w-a',phase:'doing',checkpoint_version:1,binding_version:2,permission:true},
   {task:'t-closed',owner:'w-a',phase:'completed',checkpoint_version:2,binding_version:2,permission:true}
  ]
 });
 assert.deepEqual(dupPlan.resumable.map(r=>[r.task,r.checkpoint_version]),[['t-dup',5]]);
 assert(dupPlan.unavailable.some(u=>u.task==='t-poison'&&u.bindingStatus==='invalid'));
 assert(!dupPlan.resumable.some(r=>r.task==='t-closed'),'closed newer task must not resurrect stale doing copy');

 // 3) Occupancy: self-owned active paths excluded from new recommendations; anonymous occupiedScopes & peer open tasks fail closed.
 const occQ={buildId:'b3',queue:['hub.mine','hub.anon','hub.peer','hub.free'],nodes:{
  'hub.mine':makeNode('hub.mine',{priority:4,critical:true}),
  'hub.anon':makeNode('hub.anon'),
  'hub.peer':makeNode('hub.peer'),
  'hub.free':makeNode('hub.free')
 }};
 const occPlan=planNextWork(worker,occQ,{
  actor:'w-a',binding_version:2,
  nodePaths:{'hub.mine':['中枢/AIDEBUG/cultivation-policy.mjs'],'hub.anon':['核心/OS/a.mjs'],'hub.peer':['核心/OS/b.mjs'],'hub.free':['核心/OS/free.mjs']},
  occupiedScopes:[{owner:'',ref:'SCOPE-ANON',paths:['核心/OS/a.mjs']}],
  tasks:[
   {task:'t-mine',owner:'w-a',phase:'doing',checkpoint_version:10,binding_version:2,permission:true,scope_paths:['中枢/AIDEBUG/cultivation-policy.mjs']},
   {task:'t-mine-anon',owner:'w-a',phase:'paused',checkpoint_version:2,binding_version:2,permission:true,scope_paths:['核心/OS/a.mjs']},
   {task:'t-peer',owner:'w-b',phase:'doing',checkpoint_version:3,permission:true,scope_paths:['核心/OS/b.mjs']}
  ]
 });
 assert.deepEqual(occPlan.resumable.map(r=>r.task),['t-mine']);
 assert.deepEqual(occPlan.recommended.map(r=>r.node),['hub.free']);
 assert(occPlan.unavailable.some(u=>u.kind==='in_progress'&&u.node==='hub.mine'));
 assert(occPlan.unavailable.some(u=>u.kind==='occupied'&&u.node==='hub.anon'));
 assert(occPlan.unavailable.some(u=>u.kind==='occupied'&&u.node==='hub.peer'));
 assert(occPlan.unavailable.some(u=>u.kind==='conflict'&&u.task==='t-mine-anon'));

 // 4) Resumable priority ordering + evidence honesty (no fabricated checkpoint v0).
 const orderPlan=planNextWork(worker,{buildId:'b4',queue:[],nodes:{}},{
  actor:'w-a',binding_version:2,
  tasks:[
   {task:'t-blocked',owner:'w-a',phase:'blocked',checkpoint_version:4,binding_version:2,permission:true,recovery_condition:'等依赖'},
   {task:'t-int',owner:'w-a',phase:'interrupted',checkpoint_version:0,binding_version:2,permission:true},
   {task:'t-paused-rec',owner:'w-a',phase:'paused',checkpoint_version:6,binding_version:2,permission:true,pause_reason:'Usage limit'},
   {task:'t-doing-unv',owner:'w-a',phase:'doing',checkpoint_version:5,permission:true},
   {task:'t-doing-ver',owner:'w-a',phase:'doing',checkpoint_version:5,binding_version:2,permission:true}
  ]
 });
 assert.deepEqual(orderPlan.resumable.map(r=>r.task),['t-doing-ver','t-doing-unv','t-paused-rec','t-int','t-blocked']);
 const noCkpt=orderPlan.resumable.find(r=>r.task==='t-int');
 assert.equal(noCkpt.evidenceStatus,'missing');
 assert(!/checkpoint v0/i.test(noCkpt.evidence)&&!/checkpoint v0/i.test(noCkpt.firstStep));

 // 5) Novice vs specialist differential ranking: newbie gets safe verifiable node first; specialist gets critical core fault first.
 const diffQ={buildId:'b5',queue:['core.blackbox','hub.verifiable'],nodes:{
  'core.blackbox':makeNode('core.blackbox',{module:'core',critical:true,priority:4,measured:0,checks:0,missing:2,confidence:0,related:4,
   dimensions:[{id:'correct',label:'正确性',state:'fail',score:0,guide:'核心故障',checks:[]}]}),
  'hub.verifiable':makeNode('hub.verifiable',{module:'hub-dev',critical:false,priority:2,measured:1,checks:3,missing:1,confidence:40,related:0,
   dimensions:[{id:'correct',label:'正确性',state:'warn',score:75,guide:'离线可测',checks:['c1','c2']}]})
 }};
 const newbiePlan=planNextWork({id:'nb',status:'pending',ranks:{engineering:{tier:0,cap:0,rollback:false}}},diffQ,{actor:'nb'});
 assert.equal(newbiePlan.recommended[0].node,'hub.verifiable');
 const expertPlan=planNextWork(worker,diffQ,{actor:'w-a'});
 assert.equal(expertPlan.recommended[0].node,'core.blackbox');

 // 6) cultivation-store op:'next' resolves real nested context.self.actor_id when context.actor omitted.
 const {agent,owner}=fixture(t);
 owner('status',{state:'active'});
 const storeNested=agent('next',{
  quality:assessQuality(net,[{id:'one',state:'pass',scene:'eyra'}],{buildId:'b6'}),
  context:{
   self:{actor_id:'agent-link-real',binding_version:2,transport:'connected'},
   tasks:[{id:'task-link-nested',project:'os',status:'doing',owner:'agent-link-real',permission:true,checkpoint:{version:10,state:'ready',updated:1797605800,binding_version:2}}]
  }
 });
 assert.deepEqual(storeNested.resumable.map(r=>r.task),['task-link-nested']);
 assert.equal(storeNested.resumable[0].bindingVerified,true);

 // 7) fail-closed adversarial cross-checks:
 //    cross-project, terminal status with stale paused checkpoint, checkpoint.binding_invalid=true,
 //    flat binding_version contradicting self/checkpoint, flat transport:'connected' trying to mask self revoked.
 const advId={id:'worker',status:'active',ranks:{engineering:{tier:2,cap:4,rollback:false}}};
 const advQ={buildId:'b7',queue:[],nodes:{}};
 const advSelf={actor_id:'worker',transport:'connected',binding_version:8};
 const advTask={id:'case1',project:'os',status:'doing',owner:'worker',permission:true,checkpoint:{version:4,state:'ready',updated:125,binding_version:8}};

 assert.equal(planNextWork(advId,advQ,{actor:'worker',project:'os',self:advSelf,tasks:[{...advTask,project:'private-project'}]}).resumable.length,0);
 assert.equal(planNextWork(advId,advQ,{actor:'worker',project:'os',self:advSelf,tasks:[{...advTask,status:'accepted',checkpoint:{version:4,state:'paused',updated:125,binding_version:8}}]}).resumable.length,0);
 assert.equal(planNextWork(advId,advQ,{actor:'worker',project:'os',self:advSelf,tasks:[{...advTask,checkpoint:{version:4,state:'ready',updated:125,binding_invalid:true}}]}).resumable.length,0);
 assert.equal(planNextWork(advId,advQ,{actor:'worker',project:'os',self:advSelf,binding_version:7,tasks:[{...advTask,checkpoint:{version:4,state:'ready',updated:125,binding_version:7}}]}).resumable.length,0);
 assert.equal(planNextWork(advId,advQ,{actor:'worker',project:'os',self:advSelf,tasks:[{...advTask,binding_version:8,checkpoint:{version:4,state:'ready',updated:125,binding_version:7}}]}).resumable.length,0);
 assert.equal(planNextWork(advId,advQ,{actor:'worker',project:'os',self:{...advSelf,transport:'revoked'},transport:'connected',tasks:[advTask]}).resumable.length,0);
});

test('component registry preserves consumers and binds former interaction gaps to repeatable checks',()=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const reg=JSON.parse(fs.readFileSync(path.join(root,'中枢/AIDEBUG/知识库/素材库/registry.json'),'utf8'));
 assert.equal(reg.categories.length,6);
 assert.equal(reg.components.length,43);
 assert.equal(new Set(reg.components.map(c=>c.id)).size,reg.components.length);
 const restored=new Map([
  ['ctrl.glass-select',['active','busy']],['ctrl.range',['disabled']],
  ['ctrl.color-picker',['disabled']],['box.confirm',['reduced-motion']],
  ['motion.hover-glide',['reduced-motion']],['ctrl.dialog-input',['invalid']],
  ['fb.save-result',['reduced-motion']],['fb.busy-control',['error']],
  ['ui.chat-stream',['tool-running','tool-done','reduced-motion']]
 ]);
 for(const c of reg.components){
  assert(fs.existsSync(path.join(root,c.source)),'missing source: '+c.source);
  assert(Array.isArray(c.consumers)&&c.consumers.length>0,'empty consumers: '+c.id);
  for(const p of c.consumers)assert(fs.existsSync(path.join(root,p)),'missing consumer: '+p);
  for(const state of restored.get(c.id)||[]){
   assert(c.states.includes(state),c.id+' '+state);
   assert(!c.missing_states?.some(item=>item.split('：')[0]===state),c.id+' contradictory gap');
  }
  restored.delete(c.id);
 }
 assert.deepEqual([...restored.keys()],[]);
});

test('former coverage gaps have direct executable registrations and offline behavioral checks',async t=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const netDoc=JSON.parse(fs.readFileSync(path.join(root,'中枢/AIDEBUG/network.json'),'utf8'));
 const byId=new Map(netDoc.nodes.map(n=>[n.id,n]));
 const expected11=[
  ['core.config','核心/OS/Core/runtime_resources.go','func configResource'],
  ['core.desktop','中枢/Core/desktop/workspace.go','RunWorkspace'],
  ['core.storage','核心/OS/Contracts/storage/profile.cjs','function readMarker'],
  ['desktop.extensions','核心/OS/Client/Desktop/host/extensions.cjs','function createExtensions'],
  ['desktop.theme','核心/OS/Theme/runtime/layout.mjs','export function bindThemeComponent'],
  ['development.situation','核心/OS/Program/development/center/situation/situation.go','func Assemble'],
  ['halo.instrument','核心/OS/Halo/official/instrument.mjs','mountHaloInstrument'],
  ['hub.agent-bridge','中枢/Agent/brain-gateway.mjs','BrainGateway'],
  ['hub.local','中枢/AIDEBUG/local/cli.py','def main()'],
  ['lib.model-tip','核心/OS/Client/Desktop/ui/tooltip.mjs','export function setModelTooltip'],
  ['lib.thought','核心/OS/Client/Desktop/ui/thought-view.mjs','export function createThoughtView']
 ];
 const actualZero=netDoc.nodes.filter(n=>!(n.checkIds&&n.checkIds.length)).map(n=>n.id).sort();
 assert.deepEqual(actualZero,[],'every node must have a registered direct check');
 const bindings={
  "core.config": "foundation.config",
  "core.desktop": "foundation.desktop",
  "desktop.extensions": "foundation.extensions",
  "development.situation": "eyra.situation",
  "hub.agent-bridge": "foundation.bridge",
  "core.storage": "foundation.storage",
  "desktop.theme": "foundation.theme",
  "halo.instrument": "foundation.halo",
  "lib.thought": "foundation.thought",
  "lib.model-tip": "foundation.tooltip",
  "hub.local": "foundation.local"
};
 for(const [id,rel,sym] of expected11){
  const node=byId.get(id);assert(node,'missing node '+id);
  const text=fs.readFileSync(path.join(root,rel),'utf8');
  const direct=bindings[id],source=direct.startsWith('eyra.')?'replays.cjs':'foundation.cjs';
  const replay=fs.readFileSync(path.join(root,'中枢/AIDEBUG',source),'utf8');
  assert(node.checkIds.includes(direct),id+' binding');
  assert(replay.includes('AI-CHECK: '+direct+' |')&&replay.includes("await check('"+direct+"',"),direct+' executable check');
  assert(text.includes('AI-NODE: '+id),'missing AI-NODE declaration in '+rel);
  assert(text.includes(sym),'missing target symbol '+sym+' in '+rel);
 }

 // 1) core.storage: real readMarker behavioral verification (absent, valid, damaged).
 const {createRequire}=await import('node:module');
 const req=createRequire(import.meta.url);
 const storageProfile=req('../../核心/OS/Contracts/storage/profile.cjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-storage-node-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 assert.equal(storageProfile.readMarker(dir),null);
 const validMarker={schema:'aieyra.user-data/1',id:'a'.repeat(32),state:'ready',config:'Config/config.json'};
 fs.writeFileSync(path.join(dir,'.aieyra-userdata.json'),JSON.stringify(validMarker));
 assert.deepEqual(storageProfile.readMarker(dir),validMarker);
 fs.writeFileSync(path.join(dir,'.aieyra-userdata.json'),JSON.stringify({...validMarker,unexpected:true}));
 assert.throws(()=>storageProfile.readMarker(dir),/Damaged or unsupported/);

 // 2) desktop.theme: real projectLayoutSlots & bindThemeComponent verification.
 const themeLayout=await import('../../核心/OS/Theme/runtime/layout.mjs');
 const projected=themeLayout.projectLayoutSlots(
  {tag:'div',children:[{slot:'identity'},{tag:'section',children:[{slot:'missing'}]},{slot:'answer'}]},
  new Set(['identity','answer'])
 );
 assert.equal(projected.children.length,2);
 assert.deepEqual(projected.children.map(c=>c.slot),['identity','answer']);
 const noopRelease=themeLayout.bindThemeComponent(null,'nonexistent',{});
 assert.equal(typeof noopRelease,'function');noopRelease();

 // 3) halo.instrument: real mountHaloInstrument & paintHaloState lifecycle verification.
 const haloMod=await import('../../核心/OS/Halo/official/instrument.mjs');
 assert(haloMod.halo.includes('halo-flow')&&haloMod.halo.includes('data-mark="terminal"'));
 const classes=new Set();
 let svgHtml='',codeNode={textContent:''};
 const fakeSvg={insertAdjacentHTML(_,html){svgHtml+=html;}};
 const fakeNode={
  dataset:{},
  classList:{contains:c=>classes.has(c),add:c=>classes.add(c)},
  insertAdjacentHTML(_,html){svgHtml=html;},
  querySelector:sel=>sel===':scope > .halo'?(svgHtml?fakeSvg:null):sel==='.halo-code'?codeNode:null
 };
 const mounted=haloMod.mountHaloInstrument(fakeNode,true);
 assert(mounted&&classes.has('halo-surface')&&!svgHtml.includes('halo-tool'));
 haloMod.paintHaloState(fakeNode,'tool','terminal',{now:1000,reduced:false});
 assert(svgHtml.includes('halo-tool'),'resting halo must upgrade working layers on active state');
 assert.equal(fakeNode.dataset.state,'tool');
 assert.equal(fakeNode.dataset.toolMark,'terminal');
 assert(codeNode.textContent.length>0);

 // 4) lib.model-tip: real tipPlacement & setModelTooltip verification.
 const tipMod=await import('../../核心/OS/Client/Desktop/ui/tooltip.mjs');
 const below=tipMod.tipPlacement({left:100,top:20,bottom:50,width:80},{width:120,height:40},{width:800,height:600});
 assert.equal(below.top,58);assert.equal(below.left,80);
 const flipped=tipMod.tipPlacement({left:760,top:540,bottom:580,width:40},{width:120,height:60},{width:800,height:600});
 assert.equal(flipped.top,472);assert.equal(flipped.left,672);
 const anchor={dataset:{},ownerDocument:null};
 tipMod.setModelTooltip(anchor,null);
 assert.equal(anchor.dataset.tip,'点击选择对话模型');

 // 5) lib.thought: real thoughtSections & clean verification.
 const thoughtMod=await import('../../核心/OS/Client/Desktop/ui/thought-view.mjs');
 assert.equal(typeof thoughtMod.createThoughtView,'function');
 const sections=thoughtMod.thoughtSections('**检查步骤**\n核对节点状态');
 assert(Array.isArray(sections)&&sections.length>=1);
 assert.equal(typeof thoughtMod.clean('  测试文本  '),'string');
});

test('shared controls expose real busy, invalid and reduced-motion behavior and distinct renderer probes',async()=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');

 // Behavioral checks on pure logic exports of ctrl.range & ctrl.color-picker.
 const rangeMod=await import('../../核心/OS/Client/Desktop/ui/tidy-range.mjs');
 assert.equal(rangeMod.tidyValue(120,{min:0,max:100}),100);
 assert.equal(rangeMod.tidyValue(-5,{min:0,max:100}),0);
 assert.equal(rangeMod.magneticValue(50.2,{min:0,max:100,value:50}),50);
 const colorMod=await import('../../核心/OS/Client/Desktop/ui/glass-color.mjs');
 assert.equal(colorMod.validHex('#A9C0EC'),true);
 assert.equal(colorMod.validHex('#xyz123'),false);

 const css=read('核心/OS/Theme/official/default/ui-foundation.css');
 const rule=css.split('\n').find(l=>l.includes('.settings-save[data-saved=false]'));
 assert.match(rule,/color:/);assert.match(rule,/background:/);
 assert.match(css,/\.ui-dialog-input:is\(\[aria-invalid=true\],:user-invalid\)/);
 assert(css.includes('button.glass-select:active:not(:disabled)'));
 assert(css.includes('button.glass-select[aria-busy=true]'));
 const replay=read('中枢/AIDEBUG/foundation.cjs');
 for(const name of ['range','color','select','hover','dialog','save']){
  assert(replay.includes('AI-CHECK: foundation.'+name+' |'));
  assert(replay.includes("await check('foundation."+name+"'"));
 }
 const bindings={'tidy-range':'range','glass-select':'select',connection:'save'};
 for(const [file,probe] of Object.entries(bindings)){
  const declaration=read('核心/OS/Client/Desktop/ui/'+file+'.mjs').split('\n').find(l=>l.includes('// AI-NODE:'));
  assert(declaration?.includes('foundation.'+probe));
 }
 const source=read('核心/OS/Client/Desktop/ui/connection.mjs');
 assert(source.includes('()=>saveWithFeedback(button,save)'));
 const colorSrc=read('核心/OS/Client/Desktop/ui/glass-color.mjs');
 assert(colorSrc.includes("aria-invalid','true'")&&colorSrc.includes('disabled=false'));
});

test('central core shows facts together, keeps its position while reading and unsubscribes on close',async()=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 // 1) Counterexamples on buildCoreStatusModel:
 //    - Partial/low-confidence layer with NO live samples must NOT fake steady.
 //    - Failed check with no timestamp must NOT fabricate now.
 //    - Nodes outside explicit CORE_SYSTEMS list must still be mapped (no silent drops).
 const netWithExtra={nodes:[
  {id:'hub.sensing',label:'中枢感知',module:'hub-dev',checkIds:['center.module-evidence']},
  {id:'core.launch',label:'桌面启动',module:'core',checkIds:['map.runtime-build']},
  {id:'hub.map',label:'中枢',module:'hub-dev',checkIds:[]},
  {id:'custom.unlisted',label:'未列节点',module:'link',checkIds:[]}
 ]};
 const q=assessQuality(netWithExtra,[
  {id:'center.module-evidence',state:'pass',scene:'center'},
  {id:'map.runtime-build',state:'fail',risk:'blocking'}
 ],{buildId:'9021a3fd',time:50000000});
 const m=buildCoreStatusModel({network:netWithExtra,quality:q,senseState:{enabled:true,invalid:false,rows:[]},now:50000000});
 const sensingLayer=m.layers.find(l=>l.id==='sensing');
 assert.equal(sensingLayer.status,'insufficient','low-confidence layer with zero live rows must not pretend steady');
 assert(sensingLayer.metric.includes('局部'),'partial measured layer should disclose local coverage');
 const tasksLayer=m.layers.find(l=>l.id==='tasks');
 assert(tasksLayer.branches.some(b=>b.id==='custom.unlisted'),'unlisted module node must map into its system layer');
 const failEv=m.events.find(e=>e.nodeId==='core.launch');
 assert(failEv,'failed check must surface in events');
 assert.equal(failEv.at,null,'failed check without timestamp must not fabricate now');

 // 2) Full lightweight DOM test on attachInsights({initial:'sense'}):
 class FakeEl{
  constructor(tag,doc){
   this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.parentNode=null;
   this.dataset={};this.attrs=new Map();this.listeners=new Map();this.className='';this.hidden=false;
   this.scrollTop=0;this.textContent='';this.scrolledCount=0;
   this.classList={
    add:(...cs)=>{const s=new Set(this.className.split(/\s+/).filter(Boolean));for(const c of cs)s.add(c);this.className=[...s].join(' ');},
    remove:(...cs)=>{const s=new Set(this.className.split(/\s+/).filter(Boolean));for(const c of cs)s.delete(c);this.className=[...s].join(' ');},
    contains:c=>this.className.split(/\s+/).includes(c)
   };
  }
  get isConnected(){let p=this;while(p){if(p===this.ownerDocument.root)return true;p=p.parentNode;}return false;}
  append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}
  replaceChildren(...nodes){for(const c of this.children)c.parentNode=null;this.children=[];this.append(...nodes);}
  remove(){if(!this.parentNode)return;this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}
  setAttribute(k,v){this.attrs.set(k,String(v));}
  getAttribute(k){return this.attrs.get(k)??null;}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
  dispatch(type){for(const fn of this.listeners.get(type)||[])fn({target:this});}
  scrollIntoView(){this.scrolledCount++;}
  matchesSel(sel){
   if(sel.startsWith('.')){
    const [clsPart,...attrParts]=sel.slice(1).split('[');
    if(!this.classList.contains(clsPart))return false;
    for(const a of attrParts){
     const [k,v]=a.replace(/\]$/,'').split('=');
     const cleanV=(v||'').replace(/^"|"$/g,'');
     if(k.startsWith('data-')){
      const dk=k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
      if(this.dataset[dk]!==cleanV)return false;
     }
    }
    return true;
   }
   return this.tagName===sel.toUpperCase();
  }
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  querySelectorAll(sel){
   const out=[];
   const walk=node=>{for(const c of node.children){if(c.matchesSel(sel))out.push(c);walk(c);}};
   walk(this);return out;
  }
 }
 let listeners=[];let subscribed=0;let rows=[
  {node:'hub.map',kind:'busy',label:'主线程长任务',unit:'ms',last:351,median:60,ceiling:180,at:Date.now()-2000,status:'alert',accepted:10,n:11,anomalies:1}
 ];
 const fakeMonitor={
  snapshot:()=>({enabled:true,invalid:false,persistent:true,rows}),
  subscribe(fn){subscribed++;listeners.push(fn);return ()=>{subscribed--;listeners=listeners.filter(x=>x!==fn);};},
  setEnabled(){},reset(){},close(){}
 };
 const docListeners=new Map();
 const fakeWin={
  [Symbol.for('aieyra.runtime.immune')]:{baseline:fakeMonitor},
  localStorage:{getItem:()=>null,setItem(){}},
  setTimeout:(fn,delay)=>{if(delay<=320)queueMicrotask(fn);return 1;},
  clearTimeout(){}
 };
 const fakeDoc={
  hidden:false,defaultView:fakeWin,
  createElement(tag){return new FakeEl(tag,fakeDoc);},
  createElementNS(ns,tag){const e=new FakeEl(tag,fakeDoc);e.namespaceURI=ns;return e;},
  addEventListener(t,fn){if(!docListeners.has(t))docListeners.set(t,[]);docListeners.get(t).push(fn);},
  removeEventListener(t,fn){docListeners.set(t,(docListeners.get(t)||[]).filter(x=>x!==fn));}
 };
 const hostRoot=new FakeEl('div',fakeDoc);fakeDoc.root=hostRoot;
 const inspected=[];
 const ctrl=attachInsights({
  root:hostRoot,api:{hub:async()=>({ok:true,data:{}})},
  data:{buildId:'9021a3fd',network:netWithExtra,checkRows:{'center.module-evidence':{id:'center.module-evidence',state:'pass',scene:'center'}}},
  node:netWithExtra.nodes[0],initial:'sense',inspect:(id,tab)=>inspected.push([id,tab])
 });

 // Five domains, recent activity and checks occupy a single reading surface.
 assert.equal(subscribed,1);
 assert.equal(hostRoot.querySelectorAll('.hq-moment').length,5);
 assert.equal(hostRoot.querySelectorAll('svg').length,5);
 assert.equal(hostRoot.querySelector('.hq-sense-brief').dataset.domain,'feel');
 assert.equal(hostRoot.querySelector('.hq-sense-brief').dataset.tone,'bad');
 assert(hostRoot.querySelector('.hq-log-item'));
 for(const tag of ['button','a','details','summary','select'])assert(!hostRoot.querySelector(tag),tag);
 const activity={tasks:{queued:1,running:2,cancelling:0},link:{office:'online',seats:[{state:'working'}]},
  service:{state:'pass',label:'办公室'},orders:{active:1,waiting:2},ledger:{total:9,clusters:[]}};
 ctrl.updateActivity(activity);
 const moment=id=>hostRoot.querySelector('.hq-moment[data-domain="'+id+'"]');
 assert.match(moment('task').querySelector('strong').textContent,/2 进行.*1 排队/);
 assert.equal(moment('art').dataset.tone,'watch');
 assert.equal(moment('team').dataset.tone,'good');
 assert.equal(moment('service').dataset.tone,'good','retained notifications are not current outages');
 const history=hostRoot.querySelector('.hq-history');
 assert(history);
 const logItem=hostRoot.querySelector('.hq-log-item[data-system="storage"]');
 assert(logItem.querySelector('.hq-log-what').textContent.includes('ms'));
 assert(logItem.querySelector('.hq-log-tone').textContent);
 assert.match(logItem.querySelector('time').textContent,/\d{2}:\d{2}:\d{2}/);
 assert(!logItem.onclick);
 assert.deepEqual(inspected,[]);

 // Pause-on-scroll lock: scrolling down locks logScreen; incoming live event must NOT hijack scroll!
 const logEl=hostRoot.querySelector('.hq-log-screen');
 hostRoot.scrollTop=64;hostRoot.dispatch('scroll');
 assert.equal(logEl.getAttribute('aria-live'),'off');
 // The monitor records interactive views only. Use a second, real metric of the registered map.
 rows=[...rows,{node:'hub.map',kind:'input',label:'输入响应',unit:'ms',last:14,median:12,ceiling:30,at:Date.now()-500,status:'steady',accepted:10,n:10,anomalies:0}];
 for(const fn of [...listeners])fn('sample');await Promise.resolve();
 assert.equal(hostRoot.querySelector('.hq-log-screen'),logEl,'live sample while paused must NOT rebuild logScreen or hijack scroll');
 assert.equal(hostRoot.scrollTop,64);assert.equal(hostRoot.querySelectorAll('.hq-log-item').length,1);
 ctrl.updateActivity({...activity,tasks:null,running:null,orders:{active:0,waiting:0,state:'已完成'}});
 assert.equal(hostRoot.querySelector('.hq-log-screen'),logEl);
 assert.equal(hostRoot.scrollTop,64);
 assert.equal(moment('task').dataset.tone,'quiet');
 assert.equal(moment('art').querySelector('strong').textContent,'仅有完成回执');

 // Returning to the top releases the lock without another control.
 hostRoot.scrollTop=0;hostRoot.dispatch('scroll');await Promise.resolve();
 assert.equal(hostRoot.querySelectorAll('.hq-log-item').length,2);
 assert.equal(hostRoot.scrollTop,0);
 assert.equal(logEl.getAttribute('aria-live'),'polite');
 assert(hostRoot.querySelector('.hq-global'));
 assert(hostRoot.querySelector('.hq-supply'));
 assert.equal(hostRoot.querySelectorAll('.hq-dim').length,new Set(netWithExtra.nodes.map(n=>n.module)).size);
 assert(hostRoot.querySelector('progress'));
 assert.equal(subscribed,1);

 // Closing panel cleanly unsubscribes (no leak when hidden/closed).
 ctrl.close();
 assert.equal(subscribed,0,'closing insights panel must unsubscribe live monitor');

 // 3) Verify CSS container narrow-card, reduced-motion, hidden stop-paint, and map.mjs camera-restore contract.
 const css=fs.readFileSync(path.join(root,'中枢/AIDEBUG/insights.css'),'utf8');
 assert(css.includes('container-type:inline-size')&&css.includes('@container (max-width:440px)'));
 assert.match(css,/@container \(max-width:440px\)\{\s*\.hq \.hq-moments\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert(css.includes('.hq .hq-log-screen')&&!css.includes('.hq-log-jump'));
 assert(css.includes('body.reduce-motion')&&css.includes('prefers-reduced-motion:reduce'));
 assert(css.includes('body:is([data-visible=false],[data-ui-hidden=true])'));
 const mapSrc=fs.readFileSync(path.join(root,'中枢/AIDEBUG/map.mjs'),'utf8');
 assert(mapSrc.includes("if(node.id===heartId){")&&mapSrc.includes("insightsHandle=attachInsights("));
 assert(!mapSrc.includes('hub-open-guide')&&!mapSrc.includes('hub-module-toggle'));
 assert(mapSrc.includes('inspectionOrigin??=rememberView()')&&mapSrc.includes('restoreView('),'closing detail must preserve camera restore path');
});

test('conflicting evidence is order independent, scoped by build and node, and superseded only by newer dated results',()=>{
 const graph={nodes:[{id:'core.a',checkIds:['one']},{id:'core.b',checkIds:['one']}]};
 const current=rows=>assessQuality(graph,rows,{buildId:'today'}).nodes;
 const ok={id:'one',node:'core.a',buildId:'today',state:'pass'},bad={...ok,state:'fail',risk:'high'};
 for(const rows of [[ok,bad],[bad,ok],[bad,ok,ok]]){
  const n=current(rows);
  assert.equal(n['core.a'].critical,true);
  assert.equal(n['core.a'].measured,1);
  assert.equal(n['core.b'].score,null);
  assert.equal(n['core.b'].evidence.one.state,'unknown');
 }
 const fresh=current([{...ok,finished:'2026-12-01T10:30:00Z'},{...bad,finished:'2026-12-01T10:29:59Z'}]);
 assert.equal(fresh['core.a'].score,100);
 const older=current([{...ok,build_id:'other'}, {...bad,node:'core.b'}]);
 assert.equal(older['core.a'].score,null);
 assert.equal(older['core.b'].state,'fail');
 assert.equal(current([ok,{...bad,buildId:'old'}])['core.a'].score,100);
});

test('a high numerical average with one active failure is visibly incomplete',()=>{
 const rows=Array.from({length:11},(_,i)=>({id:'case.'+i,state:i?'pass':'fail',risk:'medium',scene:'one'}));
 const q=assessQuality({nodes:[{id:'os.home',checkIds:rows.map(r=>r.id)}]},rows);
 const node=q.nodes['os.home'];
 assert.equal(node.score,91);
 assert.equal(node.failedChecks,1);
 assert.equal(node.credibility,'failed');
 assert.equal(node.credibleHighScore,false);
 assert.match(node.gapReason,/失败/);
 assert.equal(q.overview.failedNodes,1);
});

test('specialists address active faults, then missing direct evidence, then mild fluctuations',()=>{
 const graph={nodes:[{id:'core.bad',module:'core',checkIds:['bad']},
  {id:'core.warm',module:'core',checkIds:['good']},{id:'ops.empty',module:'operations',checkIds:[]}]};
 const q=assessQuality(graph,[{id:'bad',risk:'high',state:'fail'},{id:'good',state:'pass'}],{
  buildId:'today',time:1000,signals:[{node:'core.warm',status:'watch',kind:'frame',at:900}]});
 const actor={id:'worker',status:'active',ranks:{engineering:{tier:2,cap:2}}};
 const result=planNextWork(actor,q,{actor:actor.id});
 assert.deepEqual(result.recommended.map(r=>r.node),['core.bad','ops.empty','core.warm']);
});

test('partial and undated results remain inspectable without assigning a system grade',()=>{
 const graph={modules:[{id:'core',title:'Core'}],nodes:[
  {module:'core',id:'core.a',checkIds:['one']},{module:'core',id:'core.b',checkIds:['two']}]};
 const q=assessQuality(graph,[{id:'one',state:'pass',scene:'s1'},{id:'two',state:'expired',scene:'s2'}]);
 for(const v of [q.nodes['core.a'],q.overview,q.modules[0]]){
  assert.equal(v.grade,'—');assert.equal(v.score,100);assert.equal(v.credibility,'partial');
  assert.ok(v.gapReason);assert.equal(v.credibleHighScore,false);
 }
 assert.equal(q.overview.verified,0);
 assert.deepEqual(q.overview.missing,['core.b']);
 assert.match(q.nodes['core.b'].gapReason,/过期/);
 const q2=assessQuality(graph,[{id:'one',state:'pass',scene:'s1'},{id:'two',state:'fail',scene:'s2'}],{
  time:5000,signals:[{node:'core.b',status:'alert',at:4900}]});
 assert.equal(q2.overview.alerts,1);assert.equal(q2.overview.failedNodes,1);
 assert.equal(q2.overview.credibility,'failed');
});
test('static and ungraded results cannot certify a whole module; adequate direct results can',()=>{
 const checks=['capacity.workspace','models.identity','workspace.tasks','center.wheel','center.module-evidence','studio.recovery','appearance.corners','studio.entry'];
 const graph={nodes:[{id:'os.home',checkIds:checks}]};
 const rows=checks.map(id=>({id,scene:id.split('.')[0],state:'pass'}));
 const q=assessQuality(graph,rows.map(r=>({...r,basis:'static'})));
 assert.equal(q.nodes['os.home'].scenes,0);assert.notEqual(q.overview.grade,'A');
 assert.equal(q.nodes['os.home'].dimensions.find(d=>d.id==='input').score,null);
 const verified=assessQuality(graph,rows);
 assert.equal(verified.overview.grade,'A');assert.equal(verified.overview.verified,1);
 const single=assessQuality(graph,rows.map(r=>({...r,scene:'one'})));
 assert.equal(single.overview.grade,'—');assert.match(single.nodes['os.home'].gapReason,/场景/);
 const actor={id:'worker',status:'active',ranks:{engineering:{tier:2}}};
 // A single scene still lacks independent evidence. The operator can
 // explicitly explore this gap, it must not auto-refill the work queue.
 assert.equal(planNextWork(actor,single,{actor:actor.id}).recommended.length,0);
 assert.equal(planNextWork(actor,single,{actor:actor.id,explore:'os.home'}).recommended.length,1);
 assert.equal(planNextWork(actor,verified,{actor:actor.id}).recommended.length,0);
});
test('ambiguous owner, malformed or future observations cannot hide failure or leak timestamps',()=>{
 const network={nodes:['os.home','workspace.canvas'].map(id=>({id,checkIds:['shared']}))},now=500000;
 const fail={id:'shared',node:'os.home',state:'fail',finished:450000};
 const pass={...fail,state:'pass',node:'workspace.canvas',finished:460000};
 const quality=assessQuality(network,[fail,pass],{time:now});
 const result=buildCoreStatusModel({network,quality,now,senseState:{enabled:true,rows:[]}});
 assert.equal(result.events[0].at,450000);assert.equal(quality.nodes['workspace.canvas'].state,'pass');
 for(const finished of [now+1,'2027','10','2026-12-18',[],{}]){
  const q=assessQuality(network,[fail,{...fail,state:'pass',finished}],{time:now});
  assert.equal(q.nodes['os.home'].state,'fail');
 }
});
test('status and quality ignore invalid or paused samples, keep check failures, and prefer the latest reading',()=>{
 const now=5000000;
 const network={nodes:[{id:'os.home',checkIds:['one']}]};
 const sample={node:'os.home',kind:'input',at:now-5,last:12,status:'steady',accepted:10,median:10};
 const bad=[null,{}, {...sample,node:'hub.sensing'}, {...sample,at:now+1,status:'alert'}, {...sample,status:'not-steady'}, {...sample,at:'4999999',status:'alert'}];
 const quality=assessQuality(network,[{id:'one',state:'pass'}],{signals:bad,time:now});
 assert.equal(quality.nodes['os.home'].signals,0);
 const get=(rows,enabled=true)=>buildCoreStatusModel({network,quality,senseState:{enabled,rows},now});
 assert.equal(get(bad).events.length,0);
 assert.equal(get([sample],false).events.length,0);
 const rows=[{...sample,at:now-300,status:'alert',last:500},sample];
 for(const list of [rows,[...rows].reverse()]){
  const m=get(list);assert.equal(m.state,'steady');assert.equal(m.liveSummary.alerts,0);
  assert.equal(m.priority,null,'an old spike must not be shown as the current alert');
  assert.equal(m.layers.find(x=>x.id==='programs').branches[0].status,'steady');
 }
 const empty=get([]).layers.find(x=>x.id==='programs').branches[0];
 assert.equal(empty.status,'insufficient');
});
test('protocol recommendations put actual failures ahead of unsupported guesses and pick the failing domain',()=>{
 const graph={nodes:[{id:'os.home',module:'shell',checkIds:['capacity.workspace','foo']}]};
 const q=assessQuality(graph,[{id:'capacity.workspace',state:'fail',risk:'medium',scene:'capacity'},{id:'foo',state:'pass',scene:'foo'}]);
 const actor={id:'worker',status:'active',ranks:{interface:{tier:4},tools:{tier:2}}};
 const [advice]=planNextWork(actor,q,{actor:actor.id}).recommended;
 assert.equal(advice.domain,'tools');assert.ok(['latency','frames','resources'].includes(advice.axis));
});

// An imported rank is advisory. The snapshot may be older than the cap or rollback.
const nightExample={queue:['sample'],nodes:{sample:{
 id:'sample',priority:2,checks:2,measured:1,missing:1,confidence:35,module:'hub-dev',
 dimensions:[{id:'correct',state:'warn',score:45,guide:'复核',label:'正确性',checks:['sample.one']}]
}}};
test('both recommendation views clamp stale, revoked and malformed credentials',()=>{
 for(const [rank,kind] of [
  [{tier:4,cap:1},'reproduce'],[{tier:3,cap:3,rollback:true},'signal'],
  [{tier:3},'signal'],[{tier:3,cap:'3'},'signal'],[{tier:4,cap:-1},'signal'],
  [{tier:1.5,cap:4},'signal'],[{tier:15,cap:1},'signal'],[null,'signal'],
  [{tier:3,measured:2,cap:4},'test'],[{tier:3,cap:4,rollback:false},'candidate']
 ]){
  const actor={id:'actor',status:'active',ranks:{engineering:rank}};
  const [advice]=planNextWork(actor,nightExample,{actor:actor.id}).recommended;
  assert.equal(advice.kind,kind);assert.equal(recommend(actor,nightExample)[0].kind,kind);
  assert.doesNotMatch(advice.capNote,/undefined|NaN/);
 }
});
test('unknown coverage of locks or target paths cannot be reported as unoccupied',()=>{
 const actor={id:'actor',status:'active',ranks:{engineering:{tier:2,cap:4}}};
 for(const extra of [{},{nodePaths:{sample:['app/file']}},{occupiedScopes:[]}]){
  const [advice]=planNextWork(actor,nightExample,{actor:'actor',...extra}).recommended;
  assert.match(advice.owner,/待核对/);assert.doesNotMatch(advice.owner,/未占用/);
 }
 const hidden=planNextWork(actor,nightExample,{actor:'actor',nodePaths:{sample:['app/file']},occupiedScopes:[{owner:'peer',paths:['app']}]});
 assert.equal(hidden.recommended.length,0);
});
test('an unrelated domain should not describe a tested failure in its own healthy dimension',()=>{
 const actor={id:'actor',status:'active',ranks:{interface:{tier:4,cap:4}}};
 const q={queue:['sample'],nodes:{sample:{...nightExample.nodes.sample,priority:4,failedChecks:1,dimensions:[
  {id:'latency',state:'fail',score:0,label:'延迟',checks:['bad']},
  {id:'layout',state:'pass',score:100,label:'排版',checks:['good']}
 ]}}};
 q.nodes.sample.credibility='partial';
 assert.equal(planNextWork(actor,q).recommended.length,0);
 assert.equal(recommend(actor,q).length,0);
});
test('neither view repeats well-covered healthy items or trusts a stale queue entry',()=>{
 const actor={id:'actor',status:'active',ranks:{engineering:{tier:2,cap:4}}};
 const q={queue:['missing','sample'],nodes:{sample:{...nightExample.nodes.sample,priority:0,missing:0,confidence:85,
  credibility:'verified',dimensions:[{id:'correct',state:'unknown',score:null,label:'正确性',checks:[]}]
 }}};
 assert.equal(planNextWork(actor,q).recommended.length,0);
 assert.equal(recommend(actor,q).length,0);
});
test('explicit behavioral axes require a runtime receipt and never imply unrelated measurements',()=>{
 const ids=['foundation.select','foundation.storage','foundation.local','foundation.save','foundation.dialog','foundation.tooltip'];
 const graph={nodes:ids.map(id=>({id:'test.'+id,checkIds:[id]}))};
 const rows=ids.map(id=>({id,scene:'foundation',state:'pass'}));
 const dims=(q,id)=>q.nodes['test.foundation.'+id].dimensions.filter(x=>x.score!=null).map(x=>x.id);
 const q=assessQuality(graph,rows);
 assert.ok(dims(q,'select').includes('input'));
 assert.ok(!dims(q,'select').includes('layout'));
 assert.ok(dims(q,'tooltip').includes('layout'));
 assert.ok(dims(q,'storage').includes('isolation'));
 assert.ok(dims(q,'local').includes('state'));
 assert.ok(dims(q,'dialog').includes('access'));
 assert.ok(dims(q,'save').includes('recovery'));
 assert.ok(!dims(q,'save').includes('input'));
 assert.ok(Object.values(q.nodes).every(n=>n.grade==='—'&&n.scenes===1));
 const staticOnly=assessQuality(graph,rows.map(r=>({...r,source:'static'})));
 assert.ok(!dims(staticOnly,'select').includes('input'));
 assert.ok(!dims(staticOnly,'save').includes('recovery'));
});
test('passing evidence stays visible without recurring assignments, a fresh signal reopens it',()=>{
 const actor={id:'engineer',status:'active',ranks:{engineering:{tier:2,cap:2}}};
 const graph={nodes:[{id:'workspace.canvas',module:'workspace',checkIds:['workspace.canvas']}]};
 const rows=[{id:'workspace.canvas',state:'pass',scene:'workspace'}];
 const quality=signals=>assessQuality(graph,rows,{signals,buildId:'local',time:1000000});
 const q=quality([]);
 assert.equal(q.nodes['workspace.canvas'].credibility,'partial');
 const input=JSON.stringify(q);
 for(let i=0;i<2;i++){
  const none=planNextWork(actor,q);
  assert.equal(none.identityState,'idle');
  assert.deepEqual(none.recommended,[]);
  assert.equal(none.deferred.coverage,1);
  assert.deepEqual(recommend(actor,q),[]);
 }
 assert.equal(JSON.stringify(q),input);
 const signal={node:'workspace.canvas',kind:'frame',label:'画布帧间隔',status:'alert',at:999999};
 const alert=quality([signal]);
 const work=planNextWork(actor,alert).recommended;
 assert.equal(work.length,1);
 assert.match(work[0].firstStep,/画布帧间隔/);
 assert.deepEqual(work[0].checks,[]);
 assert.equal(work[0].scoreBreakdown.verifiability,6);
 assert.doesNotMatch(work[0].whyRanked,/具备可复跑/);
 assert.deepEqual(recommend(actor,quality([signal,{...signal,status:'steady',at:1000000}])),[]);
 assert.deepEqual(recommend(actor,quality([{...signal,at:1000}])),[]);
 assert.equal(recommend(actor,alert).length,1);
});

test('one failing check gives one action with affected nodes before taking the limit',()=>{
 const actor={id:'engineer',status:'active',ranks:{engineering:{tier:2,cap:2}}};
 const shared=Array.from({length:17},(_,i)=>({id:'hub.entry'+i,module:'hub-dev',checkIds:['center.map','good.'+i]}));
 const nodes=[...shared,{id:'os.home',checkIds:['independent']}];
 const rows=[{id:'center.map',state:'fail',risk:'high',scene:'center'},{id:'independent',state:'fail',scene:'home'},
  ...shared.map((_,i)=>({id:'good.'+i,state:'pass',scene:'center'}))];
 const q=assessQuality({nodes},rows);
 const out=planNextWork(actor,q,{limit:2,occupiedScopes:[{owner:'other',paths:['protected']}],nodePaths:{'hub.entry2':['protected/src']}});
 assert.equal(out.recommended.length,2);
 const [first,second]=out.recommended;
 assert.deepEqual(first.checks,['center.map']);
 assert.deepEqual(second.checks,['independent']);
 assert.equal(first.relatedNodes.length,15);
 assert(![first.node,...first.relatedNodes].includes('hub.entry2'));
 assert.equal(recommend(actor,q)[0].relatedNodes.length,16);
 const cleared=assessQuality({nodes},rows.map(r=>({...r,state:'pass'})));
 assert.deepEqual(planNextWork(actor,cleared).recommended,[]);
 assert.equal(planNextWork(actor,q).recommended.length,2);
});

test('an expired run is not a fresh failure or a reason to schedule the whole suite',()=>{
 const actor={id:'observer',status:'pending',ranks:{engineering:{tier:4,cap:4}}};
 const graph={nodes:[{id:'os.home',checkIds:['old']},{id:'hub.map',checkIds:['new']}]};
 const q=assessQuality(graph,[{id:'old',state:'fail',buildId:'previous'},{id:'new',state:'pass',buildId:'previous'}],{buildId:'current'});
 const next=planNextWork(actor,q);
 assert.equal(next.deferred.expired,2);
 assert.equal(next.recommended.length,0);
 assert.equal(q.nodes['os.home'].state,'expired');
 const targeted=planNextWork(actor,q,{explore:'os.home'}).recommended;
 assert.deepEqual(targeted.map(t=>t.node),['os.home']);
 assert.equal(targeted[0].kind,'signal');
 assert.deepEqual(targeted[0].checks,['old']);
 assert.equal(planNextWork(actor,q,{explore:'os.home',binding_invalid:true}).recommended.length,0);
});

test('awaiting a decision survives a restart, never hides an incident or interrupts a handoff',t=>{
 const {agent,owner,s,reopen}=fixture(t);
 const node='os.home';
 const receipt=agent('claim',{request:'new.work',node,input:12,output:4}).id;
 const offer=agent('nominate',{node,receipt,kind:'signal',domain:'engineering',proof:digest('a')});
 const q=assessQuality(net,[{id:'one',state:'pass'}]);
 reopen();
 const context={tasks:[{owner:s.id,project:'os',task:'original',phase:'paused',permission:true,checkpoint_version:5}]};
 const pending=agent('next',{quality:q,context});
 assert.equal(pending.resumable[0].task,'original');
 assert.equal(pending.deferred.review,1);
 assert(!pending.recommended.some(r=>r.node===node));
 assert.deepEqual(owner('snapshot').selected.underReview,[node]);
 const failed=assessQuality(net,[{id:'one',state:'fail',risk:'high'}]);
 assert(agent('next',{quality:failed}).recommended.some(r=>r.node===node));
 owner('verdict',{id:offer.id,verdict:'rejected'});
 assert.deepEqual(agent('self').underReview,[]);
 assert(agent('next',{quality:q}).recommended.some(r=>r.node===node));
});

test('agent command reads host evidence after authentication and shares the compact plan',async t=>{
 const {cultivationRequest}=await import('./cultivation-worker.mjs');
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-local-plan-'));
 t.after(()=>fs.rmSync(profile,{force:true,recursive:true}));
 const acc=await cultivationRequest(profile,reg);
 const params={project:'os',sid:acc.id,op:'next',secret:reg.secret,quality:{buildId:'caller',queue:[],nodes:{}}};
 let reads=0;
 const source=async()=>{reads++;return assessQuality(net,[{id:'one',state:'fail'}],{buildId:'own'})};
 await assert.rejects(cultivationRequest(profile,{...params,secret:digest('invalid')},source));
 assert.equal(reads,0);
 const plan=await cultivationRequest(profile,params,source);
 const self=await cultivationRequest(profile,{...params,op:'self',assignments:true},source);
 assert.equal(reads,2);
 assert.equal(plan.buildId,'own');
 assert(plan.recommended.length);
 assert.deepEqual(plan.recommended.map(r=>r.node),self.assignments.map(r=>r.node));
 assert.equal(plan.recommended[0].firstStep,self.assignments[0].guide);
 assert(!JSON.stringify(plan).includes(reg.secret));
});
test('a fresh installation groups registered checks before the first receipt, then yields to actual work',()=>{
 const who={id:'new',status:'pending',ranks:{analysis:{tier:0},engineering:{tier:0}}};
 const graph={nodes:[
  {id:'core.codec',module:'core',checkIds:['eyra.chat']},
  {id:'core.compact',module:'core',checkIds:['eyra.chat']},
  {id:'desktop.other',module:'shell',checkIds:['other']}
 ]};
 const q=assessQuality(graph,[]);
 assert.deepEqual(q.evidence,{});
 const p=planNextWork(who,q);
 assert.equal(p.recommended.length,1);
 assert.equal(p.recommended[0].reason,'start');
 assert.deepEqual(p.recommended[0].checks,['eyra.chat']);
 assert.deepEqual(p.recommended[0].relatedNodes,['core.compact']);
 assert.equal(planNextWork({...who,underReview:['core.compact']},q).recommended.length,0);
 const incident=assessQuality(graph,[{id:'other',state:'fail',risk:'high'}]);
 const urgent=planNextWork(who,incident);
 assert.deepEqual(urgent.recommended.map(r=>r.node),['desktop.other']);
 assert.equal(urgent.recommended[0].kind,'signal');
 const selected=planNextWork(who,q,{explore:'desktop.other'});
 assert.deepEqual(selected.recommended.map(r=>r.node),['desktop.other']);
});

test('overlapping failures keep the distinct next step and independent scoped evidence',()=>{
 const actor={id:'g',status:'active',ranks:{engineering:{tier:2,cap:2}}};
 const nodes=[{id:'core.a',module:'core',checkIds:['a','b']},{id:'core.b',module:'core',checkIds:['a','c']}];
 const q=assessQuality({nodes},['a','b','c'].map(id=>({id,state:'fail'})));
 const items=planNextWork(actor,q).recommended;
 assert.deepEqual(items.map(t=>t.checks),[['a','b'],['c']]);
 assert.match(items[1].firstStep,/ c /);
 assert.deepEqual(items[0].relatedNodes,['core.b']);
 const scoped=assessQuality({nodes:nodes.map(n=>({...n,checkIds:['a']}))},nodes.map(n=>({id:'a',state:'fail',node:n.id})));
 assert.equal(planNextWork(actor,scoped).recommended.length,2);
});

test('parallel recommendations preserve an independent failure after grouping a shared assertion',()=>{
 const seats=['one','two'].map(id=>({id,status:'active',ranks:{engineering:{tier:2,cap:2}}}));
 const nodes=[{id:'core.a',module:'core',checkIds:['a','b']},{id:'core.b',module:'core',checkIds:['a','c']}];
 const nodePaths={'core.a':['src/a.go'],'core.b':['src/b.go']};
 const rows=['a','b','c'].map(id=>({id,state:'fail',buildId:'current',finished:500}));
 const quality=(more=[],signals=[])=>assessQuality({nodes},[...rows,...more],{buildId:'current',time:1000,signals});
 const q=quality();
 for(const team of [seats,[...seats].reverse()]){
  const p=planParallelWork(team,q,{nodePaths});
  assert.equal(p.advisoryOnly,true);
  assert.equal(p.assignedSeats,2);
  assert.deepEqual(p.allocations.map(r=>[r.node,r.checks]),[['core.a',['a','b']],['core.b',['c']]]);
  assert.deepEqual(p.allocations.flatMap(r=>[r.node,...r.relatedNodes]),['core.a','core.b']);
  assert.match(p.allocations[1].firstStep,/ c /);
 }
 // A single suggestion still explains all nodes affected by the shared failure.
 assert.deepEqual(planParallelWork([seats[0]],q,{nodePaths}).allocations[0].relatedNodes,['core.b']);
 const retested=rows.map(row=>({...row,state:'pass',finished:900}));
 const onlyShared=planParallelWork(seats,quality(retested.slice(1)),{nodePaths});
 assert.equal(onlyShared.assignedSeats,1);
 assert.deepEqual(onlyShared.allocations[0].checks,['a']);
 assert.deepEqual(onlyShared.allocations[0].relatedNodes,['core.b']);
 assert.equal(planParallelWork(seats,quality(retested),{nodePaths}).assignedSeats,0);
 const frame={node:'core.b',kind:'frame',status:'watch',at:950,label:'帧间隔'};
 const rising=quality(retested,[{...frame,status:'steady',accepted:8,recent:[8,9,10,11,12,13,14,15],last:15,ceiling:16}]);
 assert.equal(rising.nodes['core.b'].trend.kind,'frame');
 for(const drift of [quality(retested,[frame]),rising]){
  const watch=planParallelWork(seats,drift,{nodePaths});
  assert.deepEqual(watch.allocations.map(r=>[r.node,r.reason,r.checks]),[['core.b','observation',[]]]);
 }
});

test('all 512 three-node failure mappings retain each distinct check once on disjoint scopes',()=>{
 const ids=['a','b','c'],seats=ids.map(id=>({id,status:'active',ranks:{engineering:{tier:2,cap:2}}}));
 const nodePaths=Object.fromEntries(ids.map(k=>['core.'+k,['src/'+k+'.go']]));
 for(let mask=0;mask<512;mask++){
  const nodes=ids.map((id,i)=>({id:'core.'+id,module:'core',
   checkIds:ids.filter((_,j)=>mask&(1<<(i*3+j)))})).filter(n=>n.checkIds.length);
  const q=assessQuality({nodes},ids.map(id=>({id,state:'fail'})));
  const {allocations}=planParallelWork(seats,q,{nodePaths});
  const checks=allocations.flatMap(a=>a.checks),listed=allocations.flatMap(a=>[a.node,...a.relatedNodes]);
  assert.equal(new Set(listed).size,listed.length,'duplicate node at '+mask);
  assert.equal(new Set(checks).size,checks.length,'duplicate check at '+mask);
  assert.deepEqual(new Set(checks),new Set(nodes.flatMap(n=>n.checkIds)),'missing check at '+mask);
 }
});

test('parallel recommendations still exclude shared files, assets, ancestors and unknown scopes',()=>{
 const seats=['one','two'].map(id=>({id,status:'active',ranks:{engineering:{tier:2,cap:2}}}));
 const nodes=[{id:'core.a',checkIds:['a','b']},{id:'core.b',checkIds:['a','c']}];
 const q=assessQuality({nodes},['a','b','c'].map(id=>({id,state:'fail'})));
 for(const [a,b] of [
  [['src/a.go'],['SRC/A.go']],
  [['src/a.go','assets/icon.svg'],['src/b.go','ASSETS\\icon.svg']],
  [['src'],['src/b.go']],
  [['src/a.go'],undefined],
  [['src/a.go'],['../src/b.go']],
 ]){
  const p=planParallelWork(seats,q,{nodePaths:{'core.a':a,'core.b':b}});
  assert.equal(p.assignedSeats,1);
  assert.deepEqual(p.allocations[0].paths,a);
 }
 const nodePaths={'core.a':['src/a.go'],'core.b':['src/b.go']};
 assert.equal(planParallelWork(seats,q,{nodePaths,occupiedScopes:[{owner:'peer',paths:[]}]}).assignedSeats,0);
 const held=planParallelWork([{...seats[0],openNodes:['core.b']},seats[1]],q,{nodePaths});
 assert.ok(held.allocations.every(r=>r.node!=='core.b'&&!r.relatedNodes.includes('core.b')));
});

test('planParallelWork partitions disjoint nodes, checks and file scopes across parallel seats',()=>{
 const mkSeat=(id,agent,status='active')=>({id,agent,status,ranks:{engineering:{tier:2,cap:2},interface:{tier:2,cap:2}}});
 const seats=[
  mkSeat('s1','agy-sub-hub'),
  mkSeat('s2','agy-sub-ui'),
  mkSeat('s3','agy-sub-core'),
  mkSeat('s4','agy-revoked','revoked'),
  mkSeat('s5','agy-overflow')
 ];
 const nodes=[
  {id:'hub.map',module:'hub-dev',checkIds:['center.map']},
  {id:'ui.halo',module:'shell',checkIds:['appearance.halo']},
  {id:'core.storage',module:'core',checkIds:['foundation.storage']},
  {id:'core.config',module:'core',checkIds:['foundation.config']}
 ];
 const checks=['center.map','appearance.halo','foundation.storage','foundation.config'].map(id=>({id,state:'fail',risk:'high'}));
 const q=assessQuality({nodes},checks,{buildId:'b1'});
 const nodePaths={
  'hub.map':['中枢/AIDEBUG/map.mjs'],
  'ui.halo':['中枢/UI/role-identity.mjs'],
  'core.storage':['核心/OS/Core/storage.go'],
  // core.config overlaps core.storage directory/file to verify disjoint path rejection!
  'core.config':['核心/OS/Core/storage.go']
 };
 const res=planParallelWork(seats,q,{nodePaths});
 assert.equal(res.schema,'aieyra.cultivation.parallel/1');
 assert.equal(res.scopeDisjoint,true);
 assert.equal(res.assignedSeats,3);
 assert.deepEqual(res.allocations.map(a=>a.seat),['agy-sub-hub','agy-sub-ui','agy-sub-core']);
 const allocatedNodes=new Set(res.allocations.map(a=>a.node));
 assert.equal(allocatedNodes.size,3);
 assert.equal(res.unassigned.length,2);
 assert.equal(res.unassigned.find(u=>u.seat==='agy-revoked').reason,'revoked');
 assert.equal(res.unassigned.find(u=>u.seat==='agy-overflow').reason,'no_disjoint_work');
});

test('dashboard reports fleet counts, cache hit ratio and verified token share accurately',t=>{
 const {agent,owner}=fixture(t);
 owner('status',{state:'active'});
 owner('limit',{domain:'engineering',cap:4});
 const r1=agent('claim',{node:'os.home',request:'c-1',input:1000,output:200,cached:600}).id;
 agent('claim',{node:'os.home',request:'c-2',input:1000,output:800,cached:200});
 const proof=digest('verified-work');
 const prop=agent('nominate',{node:'os.home',domain:'engineering',kind:'signal',proof,receipt:r1});
 let snap=owner('snapshot');
 assert.equal(snap.fleet.totalSuppliers,1);
 assert.equal(snap.fleet.activeSuppliers,1);
 assert.equal(snap.fleet.pendingProposals,1);
 assert.equal(snap.fleet.acceptedProposals,0);
 const ev={node:'os.home',build:'b-new',checks:[{state:'pass',id:'one',finished:new Date(10000005).toISOString()}]};
 snap=owner('verdict',{id:prop.id,proof,check:'one',attested:true,verdict:'accepted'},ev);
 assert.equal(snap.fleet.pendingProposals,0);
 assert.equal(snap.fleet.acceptedProposals,1);
 const claimedEff=snap.efficiency.find(x=>x.source==='claimed');
 assert.equal(claimedEff.cacheRate,40);
 assert.equal(claimedEff.verifiedShare,40);
});

test('unknown external usage is distinct from a zero claim, supports nomination and never grants review',t=>{
 const {agent,owner,reopen}=fixture(t);
 const r={node:'os.home',request:'home.unknown',usage:'unknown'};
 for(const field of ['input','output','cached'])assert.throws(()=>agent('claim',{...r,[field]:0}));
 const receipt=agent('claim',r);
 assert.equal(receipt.source,'unknown');
 assert.equal(agent('claim',r).duplicate,true);
 const zero={node:r.node,request:r.request,input:0,output:0};
 assert.throws(()=>agent('claim',zero));
 assert.throws(()=>agent('claim',{...zero,usage:'metered'}));
 const offer={receipt:receipt.id,node:r.node,domain:'interface',kind:'signal',proof:digest('home-proof')};
 const proposal=agent('nominate',offer);
 assert.equal(proposal.state,'pending');
 assert.throws(()=>agent('verdict',{id:proposal.id,confirmed:true,attested:true,verdict:'accepted'}));
 assert.throws(()=>agent('claim',{...zero,revision:1}));
 reopen();
 assert.equal(agent('nominate',offer).duplicate,true);
 const self=agent('self'),[usage]=self.records,[eff]=self.efficiency;
 assert.equal(owner('snapshot').sources[0].tokens,null);
 assert.deepEqual([usage.source,usage.requests,usage.input,usage.output,usage.cacheKnown],['unknown',1,null,null,0]);
 assert.deepEqual([eff.total,eff.cost,eff.cacheRate,eff.verifiedShare],[null,null,null,null]);
 assert.equal(owner('snapshot').fleet.acceptedProposals,0);
 agent('claim',{...r,request:'correct'});
 assert.equal(agent('claim',{...zero,request:'correct',revision:1}).source,'claimed');
 assert.deepEqual(agent('self').records.map(x=>[x.source,x.input]),[['claimed',0],['unknown',null]]);
});

test('checkpoint retries, stale writers, task ownership, closure and revocation survive a restart',t=>{
 const {agent,owner,reopen,s}=fixture(t);
 const task='task-home',write={task,node:'os.home',paths:['./核心\\OS\\Program'],phase:'paused',next:'检查输入焦点',expectedVersion:0};
 assert.equal(agent('checkpoint',{task}),null);
 for(const bad of [{expectedVersion:undefined},{paths:[]},{paths:['E:\\private']},{node:'unknown'},
    {phase:'accepted'},{next:reg.secret},{next:'https://private'},{proof:'bad'}]){
  assert.throws(()=>agent('checkpoint',{...write,...bad}));
 }
 const first=agent('checkpoint',{...write,native_session_id:'PRIVATE',permission:true,secretKey:'secret'});
 assert.equal(first.version,1);
 assert.deepEqual(first.paths,['核心/OS/Program']);
 assert.doesNotMatch(JSON.stringify(first),/PRIVATE|permission|secret/);
 reopen();
 assert.deepEqual(agent('checkpoint',{task}),first);
 assert.equal(agent('checkpoint',write).duplicate,true);
 assert.throws(()=>agent('checkpoint',{...write,next:'过期写入'}),/版本/);
 const other=agent('register',{...reg,agent:'two',secret:digest('other')});
 assert.throws(()=>agent('checkpoint',{task,sid:other.id}));
 assert.equal(agent('checkpoint',{task,sid:other.id,secret:digest('other')}),null);
 const second=agent('checkpoint',{...write,expectedVersion:1,phase:'doing',proof:digest('proof')});
 const context={tasks:[{project:'os',task,owner:s.id,scope_paths:write.paths,permission:true}]};
 const resumed=agent('next',{context}).resumable[0];
 assert.equal(resumed.checkpoint_version,second.version);
 assert.equal(resumed.evidence_ref,second.proof);
 assert.equal(resumed.firstStep,write.next);
 for(const change of [{permission:false},{permission:undefined},{scope_paths:['核心/OS']},{checkpoint_version:1},{binding_invalid:true}]){
  const tasks=[{...context.tasks[0],...change}];
  assert.equal(agent('next',{context:{tasks}}).resumable.length,0);
 }
 assert.equal(agent('next',{context:{tasks:[]}}).resumable.length,0);
 agent('checkpoint',{...write,expectedVersion:2,phase:'completed',next:''});
 assert.equal(agent('next',{context}).resumable.length,0);
 assert.throws(()=>agent('checkpoint',{...write,expectedVersion:3}));
 assert.equal(owner('snapshot').fleet.acceptedProposals,0);
 owner('status',{state:'revoked'});
 assert.throws(()=>agent('checkpoint',{task}));
 assert.throws(()=>agent('checkpoint',{...write,task:'other'}));
 assert.deepEqual(agent('self',{context}).checkpoints,[]);
});

test('parallel planning reserves resume nodes before offering fresh work in either seat order',()=>{
 const idle={id:'one',status:'active',ranks:{engineering:{tier:1,cap:1}}};
 const owner={...idle,id:'two',checkpoints:[{task:'B',node:'sample',phase:'doing',version:1,paths:['src/b.mjs'],next:'Read source'}]};
 const task={task:'B',owner:'two',permission:true,phase:'doing',scope_paths:['src/b.mjs']};
 const context={tasks:[task],nodePaths:{sample:['src/a.mjs']},occupiedScopes:[]};
 for(const seats of [[idle,owner],[owner,idle]]){
  const plan=planParallelWork(seats,nightExample,context);
  assert.deepEqual(plan.allocations.map(a=>[a.seatId,a.mode,a.node,a.paths]),[['two','resume','sample',['src/b.mjs']]]);
  assert.deepEqual(plan.unassigned.map(a=>[a.seatId,a.reason]),[['one','no_disjoint_work']]);
  const sample=nightExample.nodes.sample;
  const other={...sample,id:'other',dimensions:[{...sample.dimensions[0],checks:['other.one']}]};
  const q={queue:['sample','other'],nodes:{sample,other}};
  const more=planParallelWork(seats,q,{...context,nodePaths:{...context.nodePaths,other:['src/c.mjs']}});
  assert.deepEqual(more.allocations.map(a=>[a.seatId,a.mode,a.node]).sort(),[['one','new','other'],['two','resume','sample']]);
  const denied=planParallelWork(seats,nightExample,{...context,tasks:[{...task,permission:false}]});
  assert.deepEqual(denied.allocations.map(a=>a.seatId),['one']);
  assert.equal(denied.unassigned[0].reason,'resume_denied');
 }
});

test('parallel planning leaves unrelated work available when two active checkpoints share a node',()=>{
 const seat=id=>({id,status:'pending',ranks:{engineering:{tier:0}},checkpoints:[
  {task:id,node:'sample',phase:'doing',version:1,paths:['src/'+id],next:'Read source'}
 ]});
 const seats=[seat('one'),seat('two')];
 const tasks=seats.map(({id})=>({task:id,owner:id,permission:true,phase:'doing',scope_paths:['src/'+id]}));
 const other={task:'paused',node:'other',phase:'paused',version:1,paths:['src/other'],next:'Check evidence'};
 seats[1].checkpoints.push(other);
 tasks.push({task:'paused',owner:'two',permission:true,phase:'paused',scope_paths:other.paths});
 const plan=planParallelWork(seats,nightExample,{tasks});
 assert.deepEqual(plan.allocations.map(a=>[a.seatId,a.mode,a.task]),[['one','resume','one'],['two','resume','paused']]);
 assert.equal(plan.unassigned.length,0);
});

test('parallel resume preserves owned paths and rejects aliases, ambiguous scopes, duplicate seats and anonymous occupancy',()=>{
 const who=id=>({id,status:'pending',ranks:{engineering:{tier:0}}});
 const seats=[who('one'),who('two')];
 const a={task:'a',phase:'doing',owner:'one',permission:true,scope_paths:['核心/OS/Client']};
 const b={...a,task:'b',owner:'two',scope_paths:['中枢/AIDEBUG']};
 const plan=(tasks,extra={})=>planParallelWork(seats,nightExample,{tasks,...extra});
 const ok=plan([a,b]);
 assert.deepEqual(ok.allocations.map(v=>v.paths),[a.scope_paths,b.scope_paths]);
 assert.deepEqual(ok.allocations.map(v=>v.evidenceStatus),['missing','missing']);
 assert.equal(planParallelWork([seats[0],seats[0]],{},{tasks:[a]}).assignedSeats,1);
 for(const p of ['核心\\os\\client\\boot.mjs','./核心//OS/./Client','核心/OS','核心/OS/Client./handler',
    '核心/OS/Client /handler','../核心/OS','核心/tmp/../OS','C:\\root','\\\\host\\share','核心/OS/CLIENT~1','file:stream']){
  assert.equal(plan([a,{...b,scope_paths:[p]}]).assignedSeats,0,p);
 }
 assert.equal(plan([a,{...b,scope_paths:[]}]).assignedSeats,0);
 assert.equal(plan([a,b],{occupiedScopes:[{paths:['核心/OS']}]}).allocations[0].seatId,'two');
 assert.equal(plan([a,b],{occupiedScopes:[{paths:[]}]}).assignedSeats,0);
 assert.equal(plan([a,b],{binding_invalid:true}).assignedSeats,0);
 assert.equal(plan([],{}).assignedSeats,0);
 assert.equal(plan([{...a,binding_version:1},{...a,binding_version:2}]).assignedSeats,0);
 for(const bad of [{owner:''},{permission:undefined},{scope_paths:['other']},{phase:'completed'},{checkpoint:{state:'completed'}}]){
  const other={...a,...bad};
  for(const tasks of [[a,other],[other,a]])assert.equal(plan(tasks).assignedSeats,0);
 }
 const mine={nodePaths:{sample:['核心/OS/Client/start.mjs']},occupiedScopes:[{owner:'one',paths:['核心/OS/Client']}]};
 assert.equal(plan([],mine).assignedSeats,0);
});

test('parallel command authenticates all seats before one host read, resumes private checkpoints, checks revocation again',async t=>{
 const {cultivationRequest}=await import('./cultivation-worker.mjs');
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-local-seats-'));
 t.after(()=>fs.rmSync(profile,{force:true,recursive:true}));
 const seats=[],tasks=[],nodes=['os.home','hub.cultivation','hub.local','eyra.history'];
 const paths=[['核心/OS','中枢/Core','中枢/AIDEBUG/hub.mjs'],['中枢/AIDEBUG/cultivation-policy.mjs'],['中枢/AIDEBUG/local'],['中枢/AIDEBUG/home-cold.test.mjs']];
 for(const [i,node] of nodes.entries()){
  const secret=digest('seat-'+i),account=await cultivationRequest(profile,{...reg,agent:'seat-'+i,secret});
  const seat={sid:account.id,secret},task='HOME-1220-'+i;
  seats.push(seat);
  tasks.push({project:'os',owner:account.id,permission:true,task,phase:'ready',scope_paths:paths[i]});
  await cultivationRequest(profile,{project:'os',op:'checkpoint',...seat,task,node,paths:paths[i],
   expectedVersion:0,phase:'interrupted',proof:digest(task),next:'核查第 '+i+' 项'});
 }
 const params={op:'parallel',project:'os',seats,quality:{buildId:'forged'},context:{tasks,actor:'forged',occupiedScopes:[]}};
 let reads=0;
 const quality=async()=>{reads++;return {...nightExample,buildId:'actual'};};
 for(const bad of [[],[seats[0],seats[0]],[...seats,{...seats[1],secret:'invalid'}],[{...seats[0],status:'active'}]]){
  await assert.rejects(cultivationRequest(profile,{...params,seats:bad},quality));
 }
 assert.equal(reads,0);
 const plan=await cultivationRequest(profile,params,quality);
 assert.equal(reads,1);
 assert.equal(plan.buildId,'actual');
 assert.equal(plan.advisoryOnly,true);
 assert.equal(plan.assignedSeats,4);
 assert.deepEqual(plan.allocations.map(a=>a.paths),paths);
 assert.deepEqual(plan.allocations.map(a=>a.node),nodes);
 for(const [i,item] of plan.allocations.entries()){
  assert.equal(item.phase,'interrupted');
  assert.equal(item.firstStep,'核查第 '+i+' 项');
  assert.equal(item.checkpoint_version,1);
  assert.equal(item.evidence_ref,digest(tasks[i].task));
  assert.equal(item.bindingVerified,false);
  assert(!JSON.stringify(plan).includes(seats[i].secret));
 }
 const withdrawn={...params,context:{tasks:[{...tasks[0],permission:false},...tasks.slice(1)]}};
 assert.equal((await cultivationRequest(profile,withdrawn,quality)).assignedSeats,3);
 const mismatch={...tasks[0],owner:' '+tasks[0].owner+' ',scope_paths:['核心/OS/Client']};
 const stale=await cultivationRequest(profile,{...params,context:{tasks:[mismatch,...tasks.slice(1)]}},quality);
 assert(!stale.allocations.some(a=>a.task===mismatch.task));
 await assert.rejects(cultivationRequest(profile,params,async()=>{
  const db=openCultivation(profile,{network:net});
  try{db.owner({project:'os',op:'status',sid:seats[0].sid,state:'revoked',confirmed:true});}
  finally{db.close();}
  return quality();
 }),/停用/);
});
test('task identifiers can be reused for receipts without bypassing credential rejection',t=>{
 const {agent}=fixture(t);
 const task='task-0001',r={request:task,node:'os.home',input:8,output:2,cached:3};
 agent('checkpoint',{task,node:r.node,phase:'doing',next:'核对回执',paths:['src/sample.mjs'],expectedVersion:0});
 const receipt=agent('claim',r);
 assert.equal(agent('claim',r).duplicate,true);
 assert.throws(()=>agent('claim',{...r,input:9}),/冲突/);
 assert.notEqual(agent('claim',{...r,request:'batch:task-0001'}).id,receipt.id);
 assert.notEqual(agent('claim',{...r,request:'task_0001'}).id,receipt.id);
 for(const request of ['sk-abc','batch:sk-abc','task-sk-abc','risk-sk-abc','desk-sk-abc','task-1:SK-abc','task-bearer','task-https://x','xsk-abc','task-'+'a'.repeat(146)])
  assert.throws(()=>agent('claim',{...r,request}),/短标识/);
 for(const safePrefix of ['risk-20261226','hub-cache-risk-01','desk-sync-1','disk-check-1','mask-eval-1']){
  const rec=agent('claim',{...r,request:safePrefix});
  assert.ok(rec.id,'safe word prefix should be accepted: '+safePrefix);
 }
 const records=agent('self').records;
 assert.equal(records.length,1);
 assert.deepEqual([records[0].requests,records[0].input,records[0].output,records[0].cached],[8,64,16,24]);
});

test('growth attributes stalled work to the node only and clears the count on recovery',t=>{
 const {agent,owner}=fixture(t);
 const work={node:'os.home',task:'private-item',phase:'interrupted',next:'private-note',paths:['private/fixture.mjs'],expectedVersion:0};
 const snapshot=()=>owner('snapshot',{view:'growth'});
 agent('checkpoint',work);
 const first=snapshot(),row=first.nodes.find(n=>n.node===work.node);
 assert.equal(row.interrupted,1);assert.equal(row.blocked,0);
 assert.equal(first.next.kind,'resume');assert.equal(first.next.node,work.node);
 assert.doesNotMatch(JSON.stringify(first),/private-item|private-note|fixture.mjs/);
 agent('checkpoint',{...work,expectedVersion:1,phase:'blocked'});
 const second=snapshot().nodes.find(n=>n.node===work.node);
 assert.equal(second.interrupted,0);assert.equal(second.blocked,1);
 agent('checkpoint',{...work,expectedVersion:2,phase:'completed'});
 const final=snapshot();
 assert.equal(final.tasks.blocked,0);assert.equal(final.nodes[0].blocked,0);
 assert.notEqual(final.next.kind,'resume');
});
test('an authenticated supplier discovers unfinished IDs without turning a note into permission',t=>{
 const {agent,s,owner}=fixture(t);
 const job={task:'task-resume-1',node:'os.home',paths:['private/entry.mjs'],phase:'interrupted',
  next:'private instruction',proof:digest('private'),expectedVersion:0};
 agent('checkpoint',job);
 const q=assessQuality(net,[{id:'one',state:'fail'}]);
 const self=agent('self'),plan=agent('next',{quality:q});
 assert.deepEqual(self.checkpoints,[]);
 assert.deepEqual(plan.resumable,[]);
 assert.deepEqual(self.openCheckpoints.items,[{task:job.task,node:job.node,phase:'interrupted',version:1,updated:10000000}]);
 assert.deepEqual(plan.openCheckpoints,self.openCheckpoints);
 assert.equal(plan.openCheckpoints.more,false);
 assert(!plan.recommended.some(r=>r.node===job.node));
 assert.doesNotMatch(JSON.stringify(plan),/private instruction|private\/entry/);
 assert(!JSON.stringify(plan).includes(job.proof));
 assert(!JSON.stringify(owner('snapshot',{view:'growth'})).includes(job.task));
 const other=agent('register',{...reg,agent:'seat-two',secret:digest(88)});
 assert.deepEqual(agent('self',{sid:other.id,secret:digest(88)}).openCheckpoints.items,[]);
 assert.throws(()=>agent('self',{sid:other.id}));
 assert.deepEqual(agent('next',{quality:q,context:{actor:'other'}}).openCheckpoints,undefined);
 const handoff={task:job.task,scope_paths:job.paths,owner:s.id,permission:true};
 assert.equal(agent('next',{quality:q,context:{tasks:[handoff]}}).resumable[0].node,'os.home');
 agent('checkpoint',{...job,phase:'completed',expectedVersion:1,next:''});
 assert.equal(agent('self').openCheckpoints.items.length,0);
 assert(agent('next',{quality:q}).recommended.some(r=>r.node===job.node));
});
test('an open checkpoint list is bounded, interruption first, and disappears on revocation',t=>{
 const {agent,owner}=fixture(t);
 for(let i=0;i<14;i++)agent('checkpoint',{task:'ticket-'+i,node:'os.home',phase:i?'doing':'interrupted',
  paths:['src/a.mjs'],next:'verify',expectedVersion:0});
 const a=agent('self').openCheckpoints,b=agent('self',{context:{openOffset:12}}).openCheckpoints;
 assert.equal(a.items.length,12);assert.equal(a.more,true);assert.equal(b.more,false);
 assert.equal(a.items[0].phase,'interrupted');
 assert.equal(new Set([...a.items,...b.items].map(r=>r.task)).size,14);
 owner('status',{state:'revoked'});
 assert.equal(agent('self').openCheckpoints,undefined);
 assert.equal(agent('next').openCheckpoints,undefined);
});
test('the OS planner never picks a foreign handoff if only the top-level project is supplied',()=>{
 const seat={id:'seat',status:'active',ranks:{engineering:{tier:1}}};
 const task={task:'wrong',project:'external',owner:'seat',phase:'interrupted',permission:true,scope_paths:['a.mjs']};
 assert.equal(planNextWork(seat,nightExample,{tasks:[task]}).resumable.length,0);
 assert.throws(()=>planNextWork(seat,nightExample,{project:'external',tasks:[task]}),/项目/);
});
test('a confirmed resumption reserves the node even without a path map or with a different entry path',()=>{
 const job={task:'r',node:'sample',phase:'interrupted',version:1,paths:['source/a.mjs'],next:'check'};
 const seat={id:'seat',status:'active',ranks:{engineering:{tier:1}},checkpoints:[job]};
 const handoff={task:'r',permission:true,owner:seat.id,scope_paths:job.paths};
 const sample=nightExample.nodes.sample;
 const other={...sample,id:'other',dimensions:[{...sample.dimensions[0],checks:['other.one']}]};
 const q={queue:['sample','other'],nodes:{sample,other}};
 for(const nodePaths of [{},{sample:['different/a.mjs']}]){
  const p=planNextWork(seat,q,{nodePaths,tasks:[handoff]});
  assert.deepEqual(p.resumable.map(r=>r.node),['sample']);
  assert.deepEqual(p.recommended.map(r=>r.node),['other']);
  assert.ok(p.unavailable.some(i=>i.node==='sample'&&i.kind==='in_progress'));
 }
});
test('self assignments keep the same resumptions as next without a second evidence read',async t=>{
 const {cultivationRequest}=await import('./cultivation-worker.mjs');
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-renew-'));
 t.after(()=>fs.rmSync(profile,{force:true,recursive:true}));
 const account=await cultivationRequest(profile,reg);
 const auth={project:'os',sid:account.id,secret:reg.secret};
 const job={task:'renew',node:'os.home',phase:'interrupted',paths:['src/renew.mjs'],next:'verify',expectedVersion:0};
 await cultivationRequest(profile,{...auth,op:'checkpoint',...job});
 let reads=0;
 const source=async()=>{reads++;return assessQuality(net,[{id:'one',state:'fail'}]);};
 const task={task:job.task,permission:true,owner:account.id,scope_paths:job.paths};
 const context={tasks:[task]};
 const p=await cultivationRequest(profile,{...auth,op:'next',context},source);
 const s=await cultivationRequest(profile,{...auth,op:'self',assignments:true,context},source);
 assert.equal(reads,2);assert.equal(p.resumable.length,1);
 assert.deepEqual(s.resumable,p.resumable);
 assert(!s.assignments.some(a=>a.node===job.node));
 const denied=await cultivationRequest(profile,{...auth,op:'self',assignments:true,context:{tasks:[{...task,permission:false}]}},source);
 assert.deepEqual(denied.resumable,[]);
});
test('parallel assignments reserve unfinished nodes across seats even without a handoff',async t=>{
 const {cultivationRequest}=await import('./cultivation-worker.mjs');
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-batch-'));
 t.after(()=>fs.rmSync(profile,{force:true,recursive:true}));
 const seats=[];
 for(const agent of ['one','two']){
  const secret=digest(agent),account=await cultivationRequest(profile,{...reg,agent,secret});
  seats.push({sid:account.id,secret});
 }
 const request={op:'parallel',project:'os',seats,context:{nodePaths:{'os.home':['src/a.mjs']}}};
 const quality=async()=>assessQuality(net,[{id:'one',state:'fail'}]);
 const plan=()=>cultivationRequest(profile,request,quality);
 assert((await plan()).allocations.some(a=>a.node==='os.home'));
 const job={project:'os',op:'checkpoint',...seats[1],node:'os.home',task:'private-job',phase:'interrupted',
  paths:['private/orig.mjs'],expectedVersion:0,next:'private note'};
 await cultivationRequest(profile,job);
 const withOpen=await plan();
 assert(!withOpen.allocations.some(a=>a.node==='os.home'));
 assert.doesNotMatch(JSON.stringify(withOpen),/private|openNodes|openCheckpoints/);
 await cultivationRequest(profile,{...job,phase:'completed',expectedVersion:1,next:''});
 assert((await plan()).allocations.some(a=>a.node==='os.home'));
});

test('parallel resumes use an independent owned alternative in either seat order, never a denied or occupied one',()=>{
 const job=(task,node,phase='doing')=>({task,node,phase,version:1,paths:['src/'+task+'.mjs'],next:'Check evidence'});
 const seat=(id,checkpoints)=>({id,status:'active',ranks:{engineering:{tier:1,cap:1}},checkpoints});
 const single=seat('one',[job('first','sample')]);
 const primary=job('second','sample'),alternative=job('alternate','other','paused');
 for(const variant of ['available','absent','denied','unknown','invalid','occupied']){
  const flexible=seat('two',variant==='absent'?[primary]:[primary,alternative]);
  const tasks=[single,flexible].flatMap(s=>s.checkpoints.map(c=>({
   project:'os',task:c.task,owner:s.id,permission:true,phase:c.phase,checkpoint_version:c.version,scope_paths:c.paths
  })));
  const alt=tasks.find(t=>t.task===alternative.task);
  if(variant==='denied')alt.permission=false;
  if(variant==='unknown')delete alt.permission;
  if(variant==='invalid')alt.binding_invalid=true;
  const occupiedScopes=variant==='occupied'?[{owner:'peer',paths:['SRC/alternate.mjs']}]:[];
  for(const seats of [[single,flexible],[flexible,single]]){
   const plan=planParallelWork(seats,nightExample,{tasks,occupiedScopes});
   const expected=variant==='available'?2:1;
   assert.equal(plan.assignedSeats,expected,variant);
   assert.equal(plan.unassigned.length,2-expected);
   assert.equal(new Set(plan.allocations.map(a=>a.node)).size,expected);
   for(const a of plan.allocations){
    assert.equal(a.mode,'resume');
    const owned=seats.find(s=>s.id===a.seatId).checkpoints.find(c=>c.task===a.task);
    assert.ok(owned);
    assert.equal(a.node,owned.node);assert.deepEqual(a.paths,owned.paths);
   }
   if(variant==='available'){
    assert.deepEqual(Object.fromEntries(plan.allocations.map(a=>[a.seatId,a.task])),{one:'first',two:'alternate'});
   }else assert.equal(plan.allocations[0].node,'sample');
  }
 }
});

test('a denied or conflicting handoff cannot be replaced by unrelated fresh work',()=>{
 const owner={id:'owner',status:'active',ranks:{engineering:{tier:1,cap:1}}};
 const nodePaths={sample:['src/available.mjs']};
 const task={owner:owner.id,task:'open',phase:'doing',permission:true,scope_paths:['src/held.mjs']};
 assert.equal(planParallelWork([owner],nightExample,{nodePaths}).assignedSeats,1);
 for(const context of [
  {tasks:[{...task,permission:false}]},
  {tasks:[{...task,permission:undefined}]},
  {tasks:[{...task,binding_invalid:true}]},
  {tasks:[task],occupiedScopes:[{owner:'peer',paths:['src/held.mjs']}]}
 ]){
  const plan=planParallelWork([owner],nightExample,{nodePaths,...context});
  assert.equal(plan.assignedSeats,0);
  assert.deepEqual(plan.allocations,[]);
 }
});

test('parallel recommendations leave the only eligible node for a seat with a pending review',()=>{
 const base=nightExample.nodes.sample;
 const node=id=>({...base,id,dimensions:[{...base.dimensions[0],checks:[id+'.one']}]});
 const q={queue:['a','b'],nodes:{a:node('a'),b:node('b')}};
 const nodePaths={a:['src/a.mjs'],b:['src/b.mjs']};
 const one={id:'one',status:'active',ranks:{engineering:{tier:1,cap:1}}};
 const two={...one,id:'two',underReview:['b']};
 for(const seats of [[one,two],[two,one]]){
  const plan=planParallelWork(seats,q,{nodePaths});
  assert.equal(plan.assignedSeats,2);assert.equal(plan.unassigned.length,0);
  assert.deepEqual(Object.fromEntries(plan.allocations.map(a=>[a.seatId,a.node])),{one:'b',two:'a'});
  for(const a of plan.allocations){
   assert.equal(a.mode,'new');
   assert.deepEqual(a.paths,nodePaths[a.node]);
   assert.deepEqual(a.checks,[a.node+'.one']);
  }
  for(const paths of [nodePaths.b,['src/B.mjs']]){
   const busy=planParallelWork(seats,q,{nodePaths,occupiedScopes:[{owner:'peer',paths}]});
   assert.equal(busy.assignedSeats,1);assert.equal(busy.unassigned.length,1);
   assert.equal(busy.allocations[0].node,'a');
  }
  const none=planParallelWork(seats,q,{nodePaths,occupiedScopes:[{owner:'peer',paths:['src']}]});
  assert.equal(none.assignedSeats,0);
 }
});

test('512 small recommendation graphs keep the maximum number of independent seats, including chains of alternatives',()=>{
 const ids=['a','b','c'];
 const nodes=Object.fromEntries(ids.map(id=>[id,{...nightExample.nodes.sample,id,
  dimensions:[{...nightExample.nodes.sample.dimensions[0],checks:[id+'.one']}]}]));
 const quality={queue:ids,nodes};
 const nodePaths=Object.fromEntries(ids.map(id=>[id,['src/'+id+'.mjs']]));
 const count=(allowed,i=0,claimed=[])=>{
  if(i===allowed.length)return 0;
  let best=count(allowed,i+1,claimed);
  for(const id of allowed[i])if(!claimed.includes(id))best=Math.max(best,1+count(allowed,i+1,[...claimed,id]));
  return best;
 };
 for(let bits=0;bits<512;bits++){
  const allowed=ids.map((_,i)=>ids.filter((_,j)=>bits&(1<<(3*i+j))));
  const seats=allowed.map((choices,i)=>({id:'seat'+i,status:'active',ranks:{engineering:{tier:1,cap:1}},
   underReview:ids.filter(id=>!choices.includes(id))}));
  const result=planParallelWork(seats,quality,{nodePaths});
  assert.equal(result.assignedSeats,count(allowed),JSON.stringify(allowed));
  assert.equal(new Set(result.allocations.map(a=>a.node)).size,result.assignedSeats);
  for(const a of result.allocations)assert.ok(allowed[Number(a.seatId.at(-1))].includes(a.node));
 }
});
