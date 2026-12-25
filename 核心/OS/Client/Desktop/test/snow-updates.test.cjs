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

// Exercise the actual settings page, not just a hand-written command. An old
// window can still show the previous review of the same published release.
async function reviewWindow(t,{phase='validated',candidate='candidate-A',onCheck}={}){
 const {setupUpdates}=await import('../../../Program/settings/updates.mjs');
 const elements=new Map(),element=()=>({append(){},replaceChildren(){},dataset:{}});
 const doc={createElement:element,getElementById(id){
  if(!elements.has(id))elements.set(id,element());return elements.get(id);
 }};
 const state={ok:true,release:{id:'fixed',version:'1.0.2'},phase,reviewDigest:'review-A',candidateDigest:candidate};
 const calls=[],requests=[];
 let approvals=0,task;
 const updates={status:()=>({...state}),withManualChecks:fn=>(task=fn()),async call(p){
  calls.push(p);
  if(p.action==='check')await onCheck?.(state);
  if(p.action==='decide')state.phase=p.decision==='apply'?'waiting_idle':'deferred';
  return {...state};
 }};
 const host=createSettingsUpdates({updates,home:()=>({session_id:'home'}),onApproved:()=>approvals++});
 const ui=setupUpdates({onSettingsChanged(){},settingsUpdates:async p=>{
  requests.push(p);return host(p);
 }},doc);
 t.after(()=>ui.close());
 ui.visibility(true);await new Promise(resolve=>setImmediate(resolve));
 const click=async action=>{
  const button=doc.getElementById('update-'+action);
  assert(!button.disabled&&!button.hidden,'action must be visible and usable');
  await button.onclick();await task;await new Promise(resolve=>setImmediate(resolve));
 };
 return {state,requests,calls,click,read:()=>host({action:'status'}),approvals:()=>approvals};
}
for(const action of ['quick','defer']){
 for(const change of ['reviewDigest','candidateDigest','phase']){
  test('settings rejects a stale '+action+' after a same-release '+change+' change',async t=>{
   const x=await reviewWindow(t);
   x.state[change]=change==='phase'?'prepared':'replacement';
   await x.click(action);
   assert.equal(x.approvals(),0);
   assert(!x.calls.some(p=>p.action==='decide'));
   assert.equal(x.requests.at(-1).action,'status');
   assert.equal(x.requests.filter(p=>p.action===action).length,1);
  });
 }
 test('settings retries '+action+' only after a new click on the refreshed candidate',async t=>{
  const x=await reviewWindow(t);
  x.state.candidateDigest='candidate-B';
  await x.click(action);
  assert.equal(x.calls.length,0);
  await x.click(action);
  const decisions=x.calls.filter(p=>p.action==='decide');
  assert.equal(decisions.length,1);assert.equal(decisions[0].candidate_digest,'candidate-B');
  assert.equal(decisions[0].release_id,'fixed');
  assert.equal(decisions[0].review_digest,'review-A');
  assert.equal(x.approvals(),action==='quick'?1:0);
 });
}
test('settings pins the reviewed candidate while the quick check is in flight',async t=>{
 const x=await reviewWindow(t,{onCheck:s=>{s.candidateDigest='candidate-B';}});
 await x.click('quick');
 assert.equal(x.approvals(),0);assert.deepEqual(x.calls.map(p=>p.action),['check']);
 assert.equal((await x.read()).quick.code,'update_changed');
});
test('a newly queued release does not block approval of the review still on screen',async t=>{
 const x=await reviewWindow(t,{onCheck:s=>{s.nextRelease={id:'next',sequence:3};}});
 await x.click('quick');assert.equal(x.approvals(),1);
 assert.deepEqual(x.calls.map(p=>p.action),['check','decide']);
});
test('an absent candidate on screen must not silently become an approved candidate',async t=>{
 const x=await reviewWindow(t,{phase:'reviewed',candidate:''});
 x.state.phase='validated';x.state.candidateDigest='candidate-B';
 await x.click('quick');assert.equal(x.approvals(),0);assert.equal(x.calls.length,0);
});



for(const changedAt of ['review','prepare','verify','candidate']){
 test('a different '+changedAt+' result interrupts the current one-click approval',async()=>{
  const {run,actions,done}=harness({phase:'reviewed',reviewDigest:'first'},{observe:(p,s)=>{
   if(p.action===changedAt)s.reviewDigest='second';
   if(p.action==='prepare'&&changedAt==='candidate')s.candidateDigest='prior';
  }});
  await run({action:'quick',release_id:'new'});
  await done();
  assert.equal((await run({action:'status'})).quick.code,'update_changed');
  assert(!actions.includes('decide'));
 });
}
test('an initial review pins the new decision through the following steps',async()=>{
 const {run,actions,done}=harness({},{observe:(p,s)=>{
  if(p.action==='review')s.reviewDigest='initial';
  if(p.action==='prepare')s.reviewDigest='another';
 }});
 await run({action:'quick',release_id:'new'});
 await done();
 assert.equal((await run({action:'status'})).quick.code,'update_changed');
 assert.deepEqual(actions,['check','review','prepare']);
});
for(const phase of ['rolled_back','rejected','deferred']){
 for(const edited of [false,true]){
  test(phase+' / one-click retry '+(edited?'stops on local edits':'allows unchanged content'),async()=>{
   const {run,actions,done,s}=harness({phase,reviewDigest:'seen'},{observe:(p,state)=>{
    if(p.action==='review'&&edited)state.reviewDigest='fresh';
    if(p.action==='prepare')state.candidateDigest='checked';
   }});
   await run({action:'quick',release_id:'new'});
   await done();
   if(edited){
    assert.equal((await run({action:'status'})).quick.code,'update_changed');
    assert.equal(s.phase,'reviewed');
    assert.deepEqual(actions,['check','review']);
    actions.length=0;
    await run({action:'quick',release_id:'new',review_digest:'fresh',expected_phase:'reviewed'});
    await done();
   }
   assert.equal((await run({action:'status'})).quick.step,'done');
   assert.deepEqual(actions,['check','review','prepare','verify','decide']);
  });
 }
}

// Exercise the local bridge with the same JSON byte limit used by SettingsService.
test('large update receipts preserve the decision and report omitted detail across the local bridge',async t=>{
 const {startCommunityBridge}=require('../host/community.cjs');
 const source=require('node:fs').readFileSync(require.resolve('../host/main.cjs'),'utf8');
 const start=source.indexOf("if(p.action==='_updates'){"),end=source.indexOf('\n      }',start);
 assert(start>0&&end>start);
 const bridgeHandler=Function('require','managedUpdates','updatesEnabled','initial','edition','releaseCheck',
  'return async p=>{'+source.slice(start,end+8)+'}');
 const base={ok:true,phase:'reviewed',release:{id:'same'},reviewDigest:'review',candidateDigest:'approved',
  impact:{conflicts:['保留我的合并.go']},conflicts:1};
 let response;
 const service={status:()=>response,call:async()=>response};
 const call=bridgeHandler(require('node:module').createRequire(require.resolve('../host/main.cjs')),service,true,{version:'3'},{});
 const bridge=await startCommunityBridge({call,close(){}});
 t.after(()=>bridge.close());
 const query=async(action,data)=>{
  response=data;
  const res=await fetch(bridge.url,{method:'POST',body:JSON.stringify({action:'_updates',arguments:{action}})});
  const bytes=await res.text();
  assert(Buffer.byteLength(bytes)<=1<<20,'receipt must fit the Go reader for '+action);
  return JSON.parse(bytes);
 };
 const unmodified={...base,files:[{path:'小文件.txt',choice:'local'}]};
 assert.deepEqual(await query('review',unmodified),unmodified);
 const files=Array.from({length:11000},(_,i)=>({path:'目录/工具/模块-'+i+'/示例文件.mjs',choice:'local',localChanged:false,incomingChanged:false}));
 files.push({path:'本机修改.md',choice:'local',localChanged:true},{path:'保留我的合并.go',choice:'conflict'});
 const result=await query('review',{...base,files});
 assert.equal(result.reviewDigest,'review');
 assert.equal(result.candidateDigest,'approved');
 assert.equal(result.files[0].path,'保留我的合并.go');
 assert(result.files.some(r=>r.path==='本机修改.md'));
 assert.equal(result.files.length+result.filesOmitted,files.length);
 assert.equal(files.length,11002);assert.equal(files[0].choice,'local');
 const syntax=Array.from({length:13000},(_,i)=>({path:'超长文件名'.repeat(8)+i,exitCode:0}));
 const large={...base,evidence:{syntax,health:{exitCode:0}}};
 for(const action of ['status','verify']){
  const summary=await query(action,large);
  assert.equal(summary.evidence.health.exitCode,0);
  assert.equal(summary.evidence.syntax.length+summary.evidence.syntaxOmitted,syntax.length);
  assert.equal(summary.candidateDigest,base.candidateDigest);
 }
 assert.equal(large.evidence.syntax.length,13000);
 const content={ok:true,path:'example',side:'incoming',sha256:'a'.repeat(64),text:'\n'.repeat(600000)};
 const error=await query('read_file',content);
 assert.equal(error.ok,false);assert.equal(error.code,'update_text_too_large');
 assert.equal(error.sha256,content.sha256);
 assert.equal(error.text,undefined);assert.match(error.error,/暂缓/);
 const small={...content,text:'完整文本\n'};
 assert.deepEqual(await query('read_file',small),small);
});


test('Matrix cannot defer or reject a new review with missing references',async()=>{
 const source=require('node:fs').readFileSync(require.resolve('../host/main.cjs'),'utf8');
 const start=source.indexOf("if(p.action==='_updates'){"),end=source.indexOf('\n      }',start);
 assert(start>0&&end>start);
 const build=Function('require','managedUpdates','updatesEnabled','return async p=>{'+source.slice(start,end+8)+'}');
 const calls=[];
 const tool=build(require('node:module').createRequire(require.resolve('../host/main.cjs')),{
  call:async p=>{calls.push(p);return {ok:true};}
 },true);
 for(const decision of ['defer','reject']){
  const args={action:'decide',decision,release_id:'same',review_round:'original',review_digest:'',candidate_digest:''};
  const send=p=>tool({action:'_updates',arguments:p});
  for(const field of ['release_id','review_round']){
   const missing={...args};delete missing[field];
   await assert.rejects(send(missing),{code:'update_changed'});
   await assert.rejects(send({...args,[field]:''}),{code:'update_changed'});
  }
  assert.equal(calls.length,0);
  assert.deepEqual(await send(args),{ok:true});
  assert.deepEqual(calls.splice(0),[args]);
 }
});

