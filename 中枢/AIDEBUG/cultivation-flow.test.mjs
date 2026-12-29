import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {openCultivation} from './cultivation-store.mjs';
import {createDesktopHub} from './desktop-status.mjs';

const project='os',node='os.home',view={op:'snapshot',project,view:'growth'};
const network={nodes:[{id:node,label:'首页'},{id:'hub.growth',label:'生长'}]};
function fixture(t,rows=[]){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'hub-flow-'));
 t.after(()=>fs.rmSync(profile,{recursive:true,force:true}));
 const db=openCultivation(profile,{network,ledger:()=>rows,now:()=>10000000});
 const key='x'.repeat(40);
 const {id:sid}=db.agent({project,op:'register',provider:'private',model:'private-model',agent:'private-agent',version:'v1',secret:key});
 const agent=(op,args)=>db.agent({op,project,sid,secret:key,...args});
 const owner=(op,args,evidence)=>db.owner({op,project,sid,confirmed:true,...args},evidence);
 return {profile,db,agent,owner,read:()=>db.owner(view)};
}
test('empty growth snapshots on the observer and desktop use no writable store',async t=>{
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'empty-flow-'));
 t.after(()=>fs.rmSync(profile,{recursive:true,force:true}));
 for(const observer of [true,false]){
  const hub=createDesktopHub({},{profile,observer});
  const result=await hub({action:'cultivation',request:view});
  assert.equal(result.ok,true);
  assert.equal(result.data.schema,'aieyra.growth.flow/1');
  assert.equal(result.data.fleet.total,0);
  assert.deepEqual(result.data.nodes,[]);
  assert.equal(fs.existsSync(path.join(profile,'Cultivation')),false);
 }
});
test('claimed, metered, estimated, unknown and cached remain separate in a read-only projection',t=>{
 const row={at:'2026-05-02',role:'missing-role',model:'private-model',host:'private.host',input:100,output:8,cached:31,reported:true};
 const {owner,agent,read,db}=fixture(t,[row,{...row,estimated:true},{...row,incompleteUsage:true}]);
 try{
  owner('sync');owner('sync');
  agent('claim',{node,request:'manual',input:300,output:100,cached:50});
  agent('claim',{node,request:'unmeasured',usage:'unknown'});
  const flow=read();
  assert.equal(flow.unassigned,3);
  assert.equal(flow.sources.metered.input,100);
  assert.equal(flow.sources.metered.output,8);
  assert.equal(flow.sources.metered.cached,31);
  assert.equal(flow.sources.estimated.input,100);
  assert.equal(flow.sources.claimed.input,300);
  assert.equal(flow.sources.unknown.receipts,2);
  assert.equal(flow.sources.unknown.input,null);
  assert.equal(flow.nodes[0].receipts,2);
  assert.equal(flow.nodes[0].label,'首页');
  assert.doesNotMatch(JSON.stringify(flow),/private|secret|manual|unmeasured/);
  assert.throws(()=>db.owner({...view,refresh:true}));
  assert.equal(read().sources.unknown.receipts,2);
 }finally{db.close();}
});
test('completion, nomination, independent acceptance and reversion are distinct states',t=>{
 const {owner,agent,read,db}=fixture(t);
 try{
  const proof='a'.repeat(64);
  const receipt=agent('claim',{node,request:'one',usage:'unknown'}).id;
  agent('checkpoint',{node,task:'private-task',phase:'completed',expectedVersion:0,paths:['private/path.go'],proof});
  assert.equal(read().tasks.completed,1);
  assert.equal(read().tasks.linked,0);
  const offer={node,receipt,proof,kind:'signal',domain:'engineering'};
  const {id}=agent('nominate',offer);
  assert.ok(agent('nominate',offer).duplicate);
  const pending=read();
  assert.equal(pending.next.kind,'supplier');
  assert.equal(pending.next.node,node);
  assert.equal(pending.queue.pending,1);
  assert.equal(pending.queue.awaitingActivation,1);
  assert.equal(pending.tasks.linked,1);
  assert.equal(pending.nodes[0].pending,1);
  assert.equal(pending.nodes[0].accepted,0);
  assert.doesNotMatch(JSON.stringify(pending),/private|a{64}/);
  owner('status',{state:'active'});
  const ev={node,build:'fresh',checks:[{state:'pass',id:'one',finished:new Date(10000001).toISOString()}]};
  const accept={id,proof,check:'one',attested:true,verdict:'accepted'};
  assert.throws(()=>owner('verdict',accept,{...ev,stale:true}));
  assert.equal(read().queue.awaitingActivation,0);
  assert.equal(read().next.kind,'review');
  owner('verdict',accept,ev);
  assert.equal(read().queue.accepted,1);
  owner('verdict',{id,verdict:'reverted'});
  const latest=read();
  assert.equal(latest.queue.accepted,0);
  assert.equal(latest.queue.reverted,1);
  assert.equal(latest.nodes[0].reverted,1);
  assert.equal(latest.fleet.paused,1);
  assert.equal(latest.sources.unknown.receipts,1);
 }finally{db.close();}
});


test('a bad explicit view or project never downgrades to a broader snapshot',async t=>{
 const {db,profile}=fixture(t);
 try{
  for(const invalid of [{view:'growth.v2'},{view:''},{view:null},{project:'another'},{project:null}]){
   const request={...view,...invalid};
   assert.throws(()=>db.owner(request));
   for(const observer of [true,false]){
    const result=await createDesktopHub({},{profile,observer})({action:'cultivation',request});
    assert.equal(result.ok,false);
    assert.equal(result.data,undefined);
   }
  }
  // A legacy observer can still omit the project and view.
  const old=await createDesktopHub({},{profile,observer:true})({action:'cultivation',request:{op:'snapshot'}});
  assert.equal(old.ok,true);
  assert.ok(old.data.summary);
 }finally{db.close();}
});
test('a pending proposal survives removal of its node without assigning it to another node',t=>{
 const {db,profile,agent,owner}=fixture(t);
 try{
  owner('status',{state:'active'});
  const receipt=agent('claim',{node,request:'old',usage:'unknown'}).id;
  agent('nominate',{node,receipt,proof:'b'.repeat(64),kind:'signal',domain:'engineering'});
 }finally{db.close();}
 const current=openCultivation(profile,{readOnly:true,network:{nodes:network.nodes.slice(1)}});
 try{
  const data=current.owner(view);
  assert.equal(data.queue.pending,1);
  assert.equal(data.queue.unmappedPending,1);
  assert.equal(data.next.kind,'mapping');
  assert.deepEqual(data.nodes,[]);
  assert.doesNotMatch(JSON.stringify(data),/os\.home|private/);
 }finally{current.close();}
});
test('read-only old ledger keeps real usage without inventing completed task counts',t=>{
 const {db,profile,agent}=fixture(t);
 try{agent('claim',{node,request:'old',input:200,output:25});}finally{db.close();}
 const {DatabaseSync}=process.getBuiltinModule('node:sqlite');
 const file=path.join(profile,'Cultivation','os.sqlite3');
 const old=new DatabaseSync(file);
 try{old.exec('DROP TABLE checkpoint');}finally{old.close();}
 const current=openCultivation(profile,{readOnly:true,network});
 try{
  const data=current.owner(view);
  assert.equal(data.sources.claimed.input,200);
  assert.equal(data.tasks.completed,null);
  assert.equal(data.tasks.linked,null);
  assert.equal(data.nodes[0].completed,null);
  assert.equal(data.next.kind,'history');
 }finally{current.close();}
 const check=new DatabaseSync(file,{readOnly:true});
 try{assert.equal(check.prepare("SELECT name FROM sqlite_master WHERE name='checkpoint'").get(),undefined);}
 finally{check.close();}
});

test('planParallelWork deduplicates superseded handoffs so completed tasks without old scope_paths do not deadlock all seats',async()=>{
 const {planParallelWork}=await import('./cultivation-policy.mjs');
 const {assessQuality}=await import('./node-quality.mjs');
 const seats=[
  {id:'seat-a',agent:'AGY-A',status:'active',ranks:{engineering:{tier:2,cap:2}}},
  {id:'seat-b',agent:'AGY-B',status:'active',ranks:{engineering:{tier:2,cap:2}}},
 ];
 const nodes=[
  {id:'os.home',module:'home',checkIds:['check.a']},
  {id:'core.desktop',module:'core',checkIds:['check.b']},
 ];
 const quality=assessQuality({nodes},[{id:'check.a',state:'fail',risk:'high'},{id:'check.b',state:'fail',risk:'high'}],{buildId:'b-w53'});
 // Stale doing record lacks scope_paths, but newer completed checkpoint supersedes it.
 const context={
  nodePaths:{'os.home':['核心/OS/a.go'],'core.desktop':['核心/OS/b.go']},
  tasks:[
   {project:'os',task:'T-OLD',owner:'seat-a',phase:'doing',checkpoint_version:1,scope_paths:[]},
   {project:'os',task:'T-OLD',owner:'seat-a',phase:'completed',checkpoint_version:2,scope_paths:['核心/OS/c.go']},
  ],
 };
 const result=planParallelWork(seats,quality,context);
 assert.equal(result.unassigned.some(u=>u.reason==='unknown_scope'),false,'superseded doing task must not trigger unknown_scope deadlock');
 assert.equal(result.allocations.length,2,'both seats should receive distinct non-overlapping work');
});
