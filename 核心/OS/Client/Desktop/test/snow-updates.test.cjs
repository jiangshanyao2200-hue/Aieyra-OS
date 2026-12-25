'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {createSettingsUpdates,updateStatus}=require('../host/settings-updates.cjs');
function harness(state={},options={}){
 const actions=[],messages=[];
 let task;
 const s={ok:true,release:{version:'0.4',id:'new'},phase:'available',...state};
 const updates={status:()=>({...s}),withManualChecks:fn=>(task=fn()),call:async p=>{
  actions.push(p.action);if(options.fail===p.action)throw Error('interrupted');
  options.observe?.(p,s);
  if(p.action==='review')s.phase='reviewed';
  if(p.action==='prepare')s.phase='prepared';
  if(p.action==='verify'){s.phase='validated';s.candidateDigest='checked';}
  if(p.action==='decide')s.phase=p.decision==='defer'?'deferred':'waiting_idle';
  return {...s};
 }};
 const run=createSettingsUpdates({updates:options.off?null:updates,version:'0.3',home:()=>({session_id:'abc'}),
  conversation:async p=>{messages.push(p);return p.action==='program_open'?{ok:true,session:{id:'private-sera'}}:{ok:true}}});
 return {run,actions,messages,s,done:()=>task};
}
test('Sera and Settings share version, channel, local identity and update state without page session data',async()=>{
 for(const updates of [null,{status:()=>({ok:true,phase:'available',release:{id:'snow.v2'}})}]){
  const args={updates,version:'1.0.0',channel:'snow',releaseCheck:{status:()=>({running:'fixture'})}};
  const page=createSettingsUpdates({...args,home:()=>({session_id:'do-not-forward'})});
  const {homeSession,integrity,quick,assistant,...view}=await page({action:'status'});
  assert.deepEqual(updateStatus(args),view);
  assert.equal(view.currentVersion,'1.0.0');assert.equal(view.enabled,!!updates);
  assert.equal(view.channel,'snow');assert.equal(view.phase,updates?'available':'disabled');
  assert.equal(view.local.running,'fixture');assert.equal(homeSession,'do-not-forward');
 }
});
test('the version confirmed by the user stays pinned through review and a second release cannot be approved',async()=>{
 for(const action of ['review_update','quick']){
  const calls=[];
  const {run,actions,done}=harness({},{observe:(p,s)=>{
   if(p.action==='review'){calls.push(p.release_id);s.release={id:'changed',version:'2.0.0'};}
  }});
  const command=run({action,release_id:'new'});
  if(action==='quick'){
   await command;await done();
   assert.equal((await run({action:'status'})).quick.code,'update_changed');
  }else await assert.rejects(command,{code:'update_changed'});
  assert.deepEqual(calls,['new']);assert.ok(!actions.includes('prepare')&&!actions.includes('decide'));
 }
});
test('checking releases does not download or install them; stale confirmation fails closed',async()=>{
 const {actions,run}=harness();
 await run({action:'check'});assert.deepEqual(actions,['check']);
 for(const action of ['review_update','quick','defer'])await assert.rejects(run({action,release_id:'stale'}),/版本/);
 assert.deepEqual(actions,['check']);
 await run({action:'review_update',release_id:'new'});assert.deepEqual(actions,['check','review']);
 await run({action:'defer',release_id:'new'});assert.deepEqual(actions,['check','review','decide']);
});
test('quick uses review, verification and idle handoff; conflicts and failures prevent approval',async()=>{
 for(const [state,options,expected]of [[{}, {},'done'],[{conflicts:1},{},'failed'],[{}, {fail:'verify'},'failed'],[{}, {fail:'review'},'failed'],[{phase:'idle',release:null},{},'none']]){
  const {run,actions,done}=harness(state,options);
  if(expected==='none'){await assert.rejects(run({action:'quick',release_id:'new'}));continue;}
  await run({action:'quick',release_id:'new'});await done();
  assert.equal((await run({action:'status'})).quick.step,expected);
  if(expected==='done')assert.deepEqual(actions,['check','review','prepare','verify','decide']);else assert(!actions.includes('decide'));
 }
});
test('assist opens the settings agent only, pins the user action and never forwards arbitrary text',async()=>{
 const {run,messages}=harness(),p={action:'assist',session_id:'abc',request_id:crypto.randomUUID(),text:'unexpected'};
 await assert.rejects(run({...p,session_id:'other'}));
 assert.equal(messages.length,0);
 const result=await run(p);assert.equal(result.session_id,'private-sera');
 assert.deepEqual(messages[0],{action:'program_open',program:'settings'});
 assert.equal(messages[1].id,result.session_id);assert.equal(messages[1].request_id,'settings-update-'+p.request_id);
 assert(!messages[1].message.includes('unexpected'));
 const disabled=harness({},{off:true});
 assert.equal((await disabled.run({action:'status'})).phase,'disabled');
 await assert.rejects(disabled.run(p));assert(!disabled.messages.length);
});
