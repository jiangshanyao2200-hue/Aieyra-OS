import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {openCultivation} from './cultivation-store.mjs';
import {mergedEvidence,confirmedDecision,reviewEvidence,reviewList,reviewDemand,reviewText,reviewDigest,reviewDigestText,reviewDecision} from './cultivation-review.mjs';

const node='hub.growth',check='center.growth',network={nodes:[{id:node,checkIds:[check]}],edges:[]};
const digest=i=>String(i).repeat(64),build=digest(8).slice(0,32);
const instant=Date.now()-30000;
const evidence={build,rows:{[check]:{id:check,state:'pass',finished:new Date(instant+300).toISOString()}}};
function temp(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hub-human-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return dir;
}
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hub-human-ledger-'));
 const db=openCultivation(dir,{network,now:()=>instant});
 t.after(()=>{db.close();fs.rmSync(dir,{recursive:true,force:true});});
 const project='os',secret=digest(9);
 const sid=db.agent({op:'register',project,provider:'fixture',model:'demo',agent:'seat',version:'r1',secret}).id;
 function propose(n){
  const auth={sid,project,secret,node};
  const receipt=db.agent({...auth,op:'claim',request:'probe_'+n,usage:'unknown'});
  return db.agent({...auth,op:'nominate',domain:'engineering',kind:'signal',receipt:receipt.id,proof:digest(n)}).id;
 }
 const read=(input=evidence)=>reviewList(dir,network,input,instant+500);
 const apply=(plan,proof)=>db.owner(confirmedDecision(plan,proof),plan.evidence);
 return {read,sid,propose,apply};
}
test('review list opens no new ledger and never includes credentials',t=>{
 const dir=temp(t);
 assert.deepEqual(reviewList(dir,network,evidence).items,[]);
 assert.deepEqual(fs.readdirSync(dir),[]);
 const {read,sid,propose}=fixture(t);
 propose(1);propose(2);
 const result=read();
 assert.equal(result.suppliers[0].pending,2);
 assert.equal(result.suppliers[0].ready,0);
 assert.doesNotMatch(JSON.stringify(result),/auth|99999999999|secret/);
 assert.match(reviewText(result),/未启用/);
 assert.throws(()=>reviewDecision(result,['activate',sid.slice(0,7)]));
 assert.throws(()=>reviewDecision(result,['activate',sid,'yes']));
 assert.throws(()=>reviewDecision({...result,suppliers:[...result.suppliers,...result.suppliers]},['activate',sid]));
});
test('decisions are scoped to one identity and one fresh, unused check',t=>{
 const {sid,propose,apply,read}=fixture(t);
 const a=propose(1),b=propose(2);
 const accept=(r,id)=>reviewDecision(r,['accept',id,check]);
 assert.throws(()=>accept(read(),a));
 const activate=reviewDecision(read(),['activate',sid.slice(0,16)]);
 apply(activate);
 assert.throws(()=>apply(activate));
 for(const e of [{issue:'过期'}, {build,rows:{}}, {build,rows:{[check]:{...evidence.rows[check],id:'other'}}},
  {build,rows:{[check]:{id:check,state:'pass',finished:new Date(instant).toISOString()}}},
  {build,rows:{[check]:{id:check,state:'pass',finished:new Date(instant+60000).toISOString()}}}]){
  assert.throws(()=>accept(read(e),a));
 }
 assert.throws(()=>reviewDecision(read(),['accept',a,'other']));
 const one=accept(read(),a),two=accept(read(),b);
 assert.equal(one.request.attested,undefined);
 assert.throws(()=>apply(one),/摘要/);
 assert.throws(()=>apply(one,digest(2)),/摘要/);
 assert.throws(()=>apply(one,digest(1)+'0'),/摘要/);
 apply(one,'  '+digest(1).toUpperCase()+' ');
 assert.throws(()=>apply(two,digest(2)),/变化/);
 assert.throws(()=>accept(read(),b));
 assert.equal(read().items.find(p=>p.id===a).state,'accepted');
 apply(reviewDecision(read(),['revert',a]));
 assert.equal(read().suppliers[0].status,'paused');
 assert.equal(read().items.find(p=>p.id===b).state,'held');
 assert.throws(()=>reviewDecision(read(),['recheck',b]));
 apply(reviewDecision(read(),['activate',sid]));
 apply(reviewDecision(read(),['recheck',b]));
 assert.throws(()=>accept(read(),b));
 apply(reviewDecision(read(),['reject',b]));
 assert.equal(read().items.find(p=>p.id===b).state,'rejected');
});
test('current snapshot, disk receipt, source identity and actual resources must agree',()=>{
 const obj={build_id:build,source_digest:digest(3),runtime:digest(4),built_at:new Date(instant).toISOString()};
 const disk={state:'pass',build:obj,binarySHA:digest(5),receiptSHA:digest(6)};
 const sources={runtime:obj.runtime,scenario:digest(7)};
 const s={schema:'aieyra.hub.desktop/2',buildId:build,build:obj,checkedAt:obj.built_at,network,
  collection:{state:'pass'},checkRows:evidence.rows,sources,resources:{state:'match',current:sources.runtime},release:disk};
 assert.equal(reviewEvidence(s,disk,sources).build,build);
 for(const x of [null,{...s,buildId:'bad'},{...s,resources:{state:'mismatch'}},{...s,release:{}},
  {...s,checkedAt:new Date(Date.now()+60000).toISOString()}])assert.ok(reviewEvidence(x,disk,sources).issue);
 assert.ok(reviewEvidence(s,disk,{...sources,runtime:digest(1)}).issue);
});
test('non-interactive CLI is read-only even with pasted confirmation or flags',t=>{
 const dir=temp(t),exe=fileURLToPath(new URL('./hub.mjs',import.meta.url));
 function cli(...args){
  return spawnSync(process.execPath,['--disable-warning=ExperimentalWarning',exe,'review',...args],
   {windowsHide:true,timeout:30000,encoding:'utf8',input:'activate yes\n',env:{...process.env,LOCALAPPDATA:dir,APPDATA:dir,HOME:dir,USERPROFILE:dir}});
 }
 const listed=cli('list','--json');
 assert.equal(listed.status,0,listed.stderr);
 assert.deepEqual(JSON.parse(listed.stdout).suppliers,[]);
 for(const args of [['activate',digest(1)],['reject',digest(2),'--json'],['accept',digest(3),check,'--confirmed']]){
  const res=cli(...args);
  assert.equal(res.status,1,res.stderr);
  assert.doesNotMatch(res.stderr,/99999999999/);
 }
 assert.equal(fs.existsSync(path.join(dir,'AieyraOS-PublicSource','CoreData','Cultivation','os.sqlite3')),false);
});

test('an incoming failure takes precedence over the published pass',t=>{
 const {read,sid,propose,apply}=fixture(t);
 const id=propose(1);
 apply(reviewDecision(read(),['activate',sid]));
 const current={snapshot:{state:'pass'},buildId:build,resources:{state:'match'},checkRows:evidence.rows};
 const matches=status=>reviewDecision(read(mergedEvidence(evidence,status)),['accept',id,check]);
 assert.ok(matches(current).evidence);
 assert.ok(matches({...current,incoming:{errors:0}}).evidence);
 assert.throws(()=>matches({...current,incoming:{errors:1}}));
 assert.throws(()=>matches({...current,incoming:{errors:0},workspace:{incoming:{errors:1}}}));
 assert.throws(()=>matches({...current,checkRows:{[check]:{id:check,state:'fail'}}}));
 assert.throws(()=>matches({...current,buildId:'another'}));
 assert.throws(()=>matches({...current,snapshot:{state:'expired'}}));
 assert.throws(()=>matches(null));
});

test('reviewDigest groups blockers, ranks pending suppliers and exposes ready-to-accept items read-only without credentials',t=>{
 const {read,sid,propose,apply}=fixture(t);
 const id1=propose(1),id2=propose(2);
 const pendingDigest=reviewDigest(read());
 assert.equal(pendingDigest.schema,'aieyra.cultivation.review-digest/1');
 assert.equal(pendingDigest.summary.suppliersPending,1);
 assert.equal(pendingDigest.summary.itemsPending,2);
 assert.equal(pendingDigest.summary.itemsReady,0);
 assert.equal(pendingDigest.topPendingSuppliers[0].shortId,sid.slice(0,16));
 assert.match(pendingDigest.topPendingSuppliers[0].nextCommand,/review activate/);
 assert.doesNotMatch(JSON.stringify(pendingDigest),/99999999999|secret/);
 assert.match(reviewDigestText(pendingDigest),/供养复核前置分诊/);
 // Either item qualifies alone. Only one can use this snapshot.
 apply(reviewDecision(read(),['activate',sid]));
 const readyDigest=reviewDigest(read());
 assert.equal(readyDigest.summary.suppliersActive,1);
 assert.equal(readyDigest.summary.itemsEligible,2);
 assert.equal(readyDigest.summary.itemsReady,1);
 const [entry]=readyDigest.readyToAccept;
 assert.ok([id1,id2].includes(entry.id));
 assert.equal(entry.nextCommand,'AIDEBUG.cmd review accept '+entry.id.slice(0,16)+' '+check);
 assert.equal(entry.selectedCheck,check);
});
test('a shared check cannot support two commands even before the first human decision',t=>{
 const {read,sid,propose,apply}=fixture(t);
 propose(3);propose(4);
 const before=reviewDigest(read());
 assert.equal(before.summary.singleRunCapacity,1);
 assert.deepEqual(before.reviewPressure,{unbound:0,minRounds:2,exclusive:[{check,pending:2,nodeCount:1,nodes:[node]}]});
 assert.match(reviewDigestText(before),/至少需 2 轮/);
 assert.equal(before.summary.itemsReady,0);
 apply(reviewDecision(read(),['activate',sid]));
 const digest=reviewDigest(read());
 assert.equal(digest.summary.itemsEligible,2);
 assert.equal(digest.summary.itemsReady,1);
 assert.equal(digest.summary.itemsSharingEvidence,1);
 assert.equal(digest.readyToAccept.length,1);
 assert.match(reviewDigestText(digest),/独立复核 1/);
 assert.equal(digest.topBlockedNodes[0].ready,1);
 const item=digest.readyToAccept[0];
 apply(reviewDecision(read(),['accept',item.id,check]),read().items.find(r=>r.id===item.id).proof);
 const remaining=reviewDigest(read());
 assert.equal(remaining.summary.itemsReady,0);
 assert.equal(remaining.summary.singleRunCapacity,1);
 assert.equal(remaining.reviewPressure.minRounds,1);
 assert.deepEqual(remaining.reviewPressure.exclusive,[]);
 assert.equal(remaining.summary.itemsPending,1);
});
test('leave scarce evidence to its only user and do not count blocked, held, or stale entries',()=>{
 const row=(id,checks,extra={})=>({id:id.repeat(64),node,domain:'analysis',state:'pending',reasons:[],
  available:checks.map(id=>({id,finished:evidence.rows[check].finished})),...extra});
 const flexible=row('a',['one','two']),fixed=row('b',['one']);
 for(const order of [[flexible,fixed],[fixed,flexible]]){
  const items=[...order,row('c',['three'],{state:'held'}),row('d',['four'],{reasons:['待核']})];
  const original=structuredClone(items);
  const result=reviewDigest({items,build});
  assert.equal(result.summary.itemsReady,2);
  assert.equal(result.summary.singleRunCapacity,null);
  assert.equal(result.summary.itemsSharingEvidence,0);
  assert.match(result.readyToAccept.find(i=>i.id===flexible.id).nextCommand,/ two$/);
  assert.match(result.readyToAccept.find(i=>i.id===fixed.id).nextCommand,/ one$/);
  assert.deepEqual(items,original);
  assert.equal(reviewDigest({items,issue:'过期',build}).summary.itemsReady,0);
  assert.equal(reviewDigest({items}).summary.itemsReady,0);
 }
});
test('review digest matches all eligible candidates before limiting its display',()=>{
 const items=Array.from({length:26},(_,i)=>({id:String(i).padStart(64,'a'),state:'pending',node:'node'+i,
  reasons:[],available:[{id:i<21?'shared':'case.'+i}]}));
 const digest=reviewDigest({items,build});
 assert.equal(digest.summary.itemsEligible,26);
 assert.equal(digest.summary.itemsReady,6);
 assert.equal(digest.readyToAccept.length,6);
 assert(digest.readyToAccept.every(a=>a.nextCommand.includes(a.id)));
 assert.equal(new Set(digest.readyToAccept.map(a=>a.nextCommand.split(' ').at(-1))).size,6);
});
test('independent review counts match exhaustive choices for every three-by-three binding graph',()=>{
 function best(rows,i=0,used=new Set()){
  if(i===rows.length)return 0;
  let result=best(rows,i+1,used);
  for(const {id} of rows[i].available){
   if(!used.has(id))result=Math.max(result,1+best(rows,i+1,new Set([...used,id])));
  }
  return result;
 }
 for(let bits=0;bits<512;bits++){
  const items=[0,1,2].map(i=>({id:digest(i),node,state:'pending',reasons:[],
   available:[0,1,2].filter(j=>bits&(1<<(3*i+j))).map(j=>({id:'check.'+j}))}));
  const {summary,readyToAccept}=reviewDigest({build,items});
  assert.equal(summary.itemsReady,best(items));
  assert.equal(new Set(readyToAccept.map(r=>r.selectedCheck)).size,summary.itemsReady);
  assert(readyToAccept.every(r=>r.checks.includes(r.selectedCheck)));
 }
});

test('review list and digest recommend one use of a pass without reserving it against another human choice',t=>{
 const {read,sid,propose,apply}=fixture(t);
 const proofs=new Map([[propose(1),digest(1)],[propose(2),digest(2)]]);
 const inactive=read();
 assert.equal(inactive.suppliers[0].eligible,0);
 for(const p of inactive.items)assert.deepEqual([p.eligible,p.ready,p.selectedCheck],[false,false,null]);
 apply(reviewDecision(inactive,['activate',sid]));
 const report=read(),s=report.suppliers[0],result=reviewDigest(report);
 assert.deepEqual([s.pending,s.eligible,s.ready],[2,2,1]);
 const [selected]=report.items.filter(p=>p.ready),[other]=report.items.filter(p=>!p.ready);
 assert.deepEqual([selected.ready,selected.selectedCheck,other.ready,other.selectedCheck],[true,check,false,null]);
 for(const p of report.items){
  assert.equal(p.eligible,true);
  assert.deepEqual(p.reasons,[]);
  assert.deepEqual(p.available,[{id:check,finished:evidence.rows[check].finished}]);
 }
 assert.deepEqual(result.readyToAccept.map(p=>[p.id,p.selectedCheck]),[[selected.id,check]]);
 assert.deepEqual(result.blockerCounts,[{reason:'通过记录与其他候选重合',count:1}]);
 assert.equal(result.topBlockedNodes[0].blocked,1);
 const lines=reviewText(report).split('\n');
 const line=p=>lines.find(l=>l.includes(p.id.slice(0,16)))||'';
 assert.match(line(selected),/可独立复核/);
 assert.match(line(other),/通过记录与其他候选重合/);
 assert.doesNotMatch(line(other),/可独立复核/);
 assert.deepEqual(read(),report);
 // Recommendations are read-only. The human may choose the other proposal instead.
 apply(reviewDecision(report,['accept',other.id,check]),proofs.get(other.id));
 const next=read(),remaining=next.items.find(p=>p.id===selected.id);
 assert.equal(next.items.find(p=>p.id===other.id).state,'accepted');
 assert.deepEqual([remaining.eligible,remaining.ready,remaining.selectedCheck],[false,false,null]);
 assert.deepEqual(remaining.available,[]);
 assert.throws(()=>reviewDecision(next,['accept',selected.id,check]));
});

test('review list matches across suppliers and a second independent pass clears every blocker',t=>{
 const fixed='hub.sensing',extra='center.sensing';
 const graph={nodes:[{id:node,checkIds:[check,extra]},{id:fixed,checkIds:[check]}],edges:[]};
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hub-review-'));
 const db=openCultivation(dir,{network:graph,now:()=>instant});
 t.after(()=>{db.close();fs.rmSync(dir,{recursive:true,force:true});});
 const read=input=>reviewList(dir,graph,input,instant+500);
 for(const [i,target] of [node,fixed].entries()){
  const project='os',secret=digest(7+i);
  const {id:sid}=db.agent({op:'register',project,secret,provider:'fixture',agent:'seat'+i,model:'demo',version:'r1'});
  const auth={sid,project,secret,node:target};
  const receipt=db.agent({...auth,op:'claim',request:'probe_'+i,usage:'unknown'});
  db.agent({...auth,op:'nominate',domain:'engineering',kind:'signal',receipt:receipt.id,proof:digest(i+1)});
  db.owner(confirmedDecision(reviewDecision(read(evidence),['activate',sid])));
 }
 const shared=read(evidence);
 assert.equal(shared.items.filter(p=>p.ready).length,1);
 for(const s of shared.suppliers){
  assert.equal(s.eligible,1);
  assert.equal(s.ready,Number(shared.items.find(p=>p.sid===s.id).ready));
 }
 const all=read({build,rows:{...evidence.rows,[extra]:{...evidence.rows[check],id:extra}}});
 for(const s of all.suppliers)assert.deepEqual([s.eligible,s.ready],[1,1]);
 for(const p of all.items)assert.deepEqual([p.eligible,p.ready,p.selectedCheck],[true,true,p.node===node?extra:check]);
 const result=reviewDigest(all);
 assert.equal(result.summary.itemsReady,2);
 assert.deepEqual(result.blockerCounts,[]);
 assert.deepEqual(result.topBlockedNodes,[]);
});

test('mixed review digest counts blocked proposals once per node, even when several prerequisites are missing',()=>{
 const row=(i,node,available,reasons=[])=>({id:digest(i),node,state:'pending',reasons,available:available.map(id=>({id}))});
 const result=reviewDigest({build,items:[
  row(1,'ready',['one']),row(2,'mixed',['two']),row(3,'mixed',['three'],['供给者未启用']),
  row(4,'missing',[],['供给者未启用','缺提交后的同版通过记录']),row(5,'missing',[],['缺提交后的同版通过记录']),
 ]});
 assert.equal(result.summary.itemsReady,2);
 assert.deepEqual(Object.fromEntries(result.blockerCounts.map(b=>[b.reason,b.count])),{'供给者未启用':2,'缺提交后的同版通过记录':2});
 assert.deepEqual(Object.fromEntries(result.topBlockedNodes.map(n=>[n.node,[n.pending,n.ready,n.blocked]])),
  {mixed:[2,1,1],missing:[2,0,2]});
});

test('new arrivals cannot displace an older eligible candidate when both need the same receipt',()=>{
 const row=(number,at)=>({id:digest(number),node,at,state:'pending',reasons:[],available:[{id:check}]});
 const first=row(1,100),recent=row(2,200);
 for(const items of [[first,recent],[recent,first]]){
  const plan=reviewDigest({items,build});
  assert.equal(plan.readyToAccept[0].id,first.id);
  assert.equal(plan.summary.itemsReady,1);
 }
});

test('reviewDemand retains eligible-but-unallocated candidates sharing a receipt so evidence-plan schedules independent alternative checks',async()=>{
 const {planEvidenceRefresh}=await import('./evidence-plan.mjs');
 const sid=digest(1);
 const report={
  build,
  issue:null,
  suppliers:[{id:sid,status:'active'}],
  items:[
   {id:digest(2),sid,node:'nodeA',state:'pending',eligible:true,ready:true,selectedCheck:'chk1',reasons:[],available:[{id:'chk1'}]},
   {id:digest(3),sid,node:'nodeB',state:'pending',eligible:true,ready:false,selectedCheck:null,reasons:[],available:[{id:'chk1'}]},
  ],
 };
 const demand=reviewDemand(report,build);
 assert.equal(demand.allocated.has('chk1'),true);
 assert.equal(demand.active.has('nodeB'),true,'eligible unallocated candidate must remain in active review demand');

 const net={
  nodes:[
   {id:'nodeA',checkIds:['chk1']},
   {id:'nodeB',checkIds:['chk1','chk2']},
  ],
 };
 const rows=[
  {id:'chk1',scene:'scene1',status:'pass'},
  {id:'chk2',scene:'scene2',status:'unknown'},
 ];
 const plan=planEvidenceRefresh(net,rows,null,{buildId:build,reviewReport:report});
 const scene2=plan.steps.find(s=>s.scene==='scene2');
 assert.ok(scene2,'alternative scene2 must be planned for nodeB');
 assert.equal(scene2.reviewNodesCovered,1);
 assert.equal(plan.steps.some(s=>s.scene==='scene1'),false,'allocated passing chk1 scene1 must not be displaced for recheck');
});
