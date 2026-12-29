'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../host/cloud-updates.cjs'),'utf8');
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function scenario(t,mode,child=null){
 const timers=new Map(),events=[],calls=[];
 const state={ok:true,phase:'waiting_idle',release:{id:'A',sequence:1,sourceCommit:'abc'},candidateDigest:'one'};
 const set=(fn,ms)=>{const timer={fn,ms,unref(){}};timers.set(ms,timer);return timer;};
 const clear=timer=>timers.delete(timer?.ms);
 const box={exports:{}};
 const local=name=>{
  if(name==='node:fs')return {
   existsSync:file=>!file.endsWith('helper-ready.json')||!!child?.started&&child.receipt,
   readFileSync:()=>JSON.stringify({pid:child.pid,parent:82,release:state.release.id})
  };
  if(name==='node:path'||name==='node:crypto')return require(name);
  if(name==='node:child_process')return {spawn(){
   child.started=true;
   return {...child,once(){},unref(){events.push('armed')},kill(){events.push('killed')}};
  }};
  if(name==='../src/managed-update-bootstrap.cjs')return {promoteBootstrap:async()=>({phase:'complete'})};
  throw Error('unexpected dependency '+name);
 };
 vm.runInNewContext(source,{module:box,process:{env:{}},require:local,
  setTimeout:set,clearTimeout:clear,setInterval:set,clearInterval:clear});
 let frozen=false,eligible=true,attempt=0;
 const win={isDestroyed:()=>false,webContents:{send(name,value){
  events.push(name);
  if(name==='workspace:updatePrepare')app.acknowledge({id:value.id,ready:mode==='veto'||!!child});
 }}};
 const core=async(action,p)=>{
  calls.push(p.action||action);
  if(action==='workspace.snapshot')return {ok:true};
  if(action==='workspace.updates'){
   if(p.action==='handoff'){
    state.phase='handoff';
    if(child)return {ok:true,helper:'fixture',plan:'apply.json'};
   }
   if(p.action==='handoff_failed'){
    if(!child&&!attempt++){state.operation={action:'check'};throw Error('busy');}
    state.phase='validated';
   }
   return {...state};
  }
  if(action==='workspace.update_freeze'){
   if(mode==='busy')return {ok:true,idle:false};
   frozen=true;
   // Losing a reply after the workspace changed state must not leave
   // admission paused, even if login/eligibility is revoked meanwhile.
   if(mode==='lost'){eligible=false;throw Error('response interrupted');}
   if(mode==='incomplete')return {ok:true};
   if(mode==='contradictory')return {ok:true,idle:false,agent_admission_paused:true};
   return {ok:true,idle:true,frozen:true,agent_admission_paused:true};
  }
  if(action==='workspace.update_unfreeze'){
   if(mode==='lost'&&++attempt===1)return {ok:true,idle:false};
   frozen=false;return {ok:true,idle:true,frozen:false,agent_admission_paused:false};
  }
  throw Error('unplanned RPC '+action);
 };
 const app=box.exports.createCloudUpdates({root:'fixture',window:()=>win,canHandoff:()=>eligible,core,
  initial:{parent_pid:82},descriptor:()=>({session_id:'test'}),requestExit:async arm=>{
   if(!child)return {ok:false,error:'draft'};
   await arm();events.push('exit');return {ok:true};
  }});
 t.after(()=>app.close());app.start();app.ready({bootstrapEnabled:false});
 return {events,calls,state,frozen:()=>frozen,async kick(){app.kick();await turn()},async retry(){timers.get(500)?.fn();await turn()}};
}
for(const mode of ['lost','incomplete','contradictory','busy','acknowledged']){
 test('update freeze recovery / '+mode,async t=>{
  const h=scenario(t,mode);
  await h.kick();
  if(mode==='lost'){
   assert(h.frozen());assert(!h.events.includes('workspace:updatePrepare'));
   await h.retry();await h.kick();
  }
  assert.equal(h.frozen(),false);
  assert.equal(h.calls.filter(c=>c==='workspace.update_freeze').length,1);
  assert.equal(h.calls.filter(c=>c==='workspace.update_unfreeze').length,mode==='busy'?0:mode==='lost'?2:1);
  const ui=h.events.filter(e=>e==='workspace:updatePrepare'||e==='workspace:updateResume');
  assert.deepEqual(ui,mode==='acknowledged'?['workspace:updatePrepare','workspace:updateResume']:[]);
 });
}

test('retry a busy handoff cancellation only while the original release is still pending',async t=>{
 for(const change of ['same','release','sequence','source','digest','terminal']){
  const h=scenario(t,'veto');
  await h.kick();assert.equal(h.frozen(),false);assert.equal(h.state.phase,'handoff');
  await h.kick();assert.equal(h.calls.filter(k=>k==='handoff_failed').length,1);
  h.state.operation=null;
  if(change==='release')h.state.release.id='B';
  if(change==='sequence')h.state.release.sequence++;
  if(change==='source')h.state.release.sourceCommit='xyz';
  if(change==='digest')h.state.candidateDigest='two';
  if(change==='terminal')h.state.phase='committed';
  const want=change==='same'?'validated':h.state.phase;
  await h.kick();await h.kick();
  assert.equal(h.state.phase,want,change);
  assert.equal(h.calls.filter(k=>k==='handoff_failed').length,change==='same'?2:1);
  assert.equal(h.calls.filter(k=>k==='workspace.update_freeze').length,1);
  assert.equal(h.events.filter(k=>k==='workspace:updateResume').length,1);
 }
});

// The file survives the helper. A live process and its matching receipt are both required.
for(const [label,exitCode,signalCode,receipt] of [
 ['clean exit',0,null,true],['failure',1,null,true],['signal',null,'SIGTERM',true],
 ['early exit without receipt',0,null,false],['live helper',null,null,true]
]){
 test('helper readiness / '+label,async t=>{
  const child={pid:84,exitCode,signalCode,receipt};
  const h=scenario(t,'helper',child);
  await h.kick();
  assert(child.started);
  const alive=label==='live helper';
  assert.equal(h.frozen(),alive);
  assert.equal(h.calls.filter(x=>x==='handoff_failed').length,alive?0:1);
  assert.equal(h.calls.filter(x=>x==='workspace.update_unfreeze').length,alive?0:1);
  assert.deepEqual(h.events,alive
   ?['workspace:updatePrepare','armed','exit']
   :['workspace:updatePrepare','workspace:notice','workspace:updateResume']);
 });
}

test('quiesce returns false cleanly without triggering onUpdateError when main window is destroyed',async t=>{
 const events=[],calls=[];
 let errors=0,frozen=false;
 const box={exports:{}};
 vm.runInNewContext(source,{module:box,process:{env:{}},require:name=>{
  if(name==='node:fs')return {existsSync:()=>true};
  if(name==='node:path'||name==='node:crypto')return require(name);
  if(name==='node:child_process')return {spawn(){throw Error('unexpected spawn');}};
  if(name==='../src/managed-update-bootstrap.cjs')return {promoteBootstrap:async()=>({phase:'complete'})};
  throw Error('unexpected '+name);
 },setTimeout:(fn,ms)=>{const x={fn,ms,unref(){}};return x;},clearTimeout(){},setInterval:()=>({unref(){}}),clearInterval(){}});
 const deadWin={isDestroyed:()=>true,webContents:{isDestroyed:()=>true,send(){throw Error('Object has been destroyed');}}};
 const app=box.exports.createCloudUpdates({
  root:'fixture',window:()=>deadWin,canHandoff:()=>true,
  onUpdateError:()=>{errors++;},
  core:async(action,p)=>{
   calls.push(p.action||action);
   if(action==='workspace.updates')return {ok:true,phase:'waiting_idle',release:{id:'R1',sequence:1,sourceCommit:'abc'},candidateDigest:'d1'};
   if(action==='workspace.update_freeze'){frozen=true;return {ok:true,idle:true,frozen:true,agent_admission_paused:true};}
   if(action==='workspace.update_unfreeze'){frozen=false;return {ok:true,idle:true,frozen:false,agent_admission_paused:false};}
   throw Error('unexpected '+action);
  },
  initial:{parent_pid:82},descriptor:()=>({session_id:'test'}),requestExit:async()=>({ok:true})
 });
 t.after(()=>app.close());app.start();app.ready({bootstrapEnabled:false});
 app.kick();await turn();
 assert.equal(errors,0,'destroyed window during quiesce must defer cleanly without update_error');
 assert.equal(frozen,false,'core freeze must be cleanly unfrozen');
 assert.equal(calls.filter(c=>c==='workspace.update_unfreeze').length,1);
 assert.deepEqual(events,[]);
});
