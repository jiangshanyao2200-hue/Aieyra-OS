'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createComposerDraft}=require('../host/composer-draft.cjs');
const entry={session_id:'a'.repeat(32),request_id:'next',text:'H14',delivery:'prepared',partner:{route:'single',peer:'b'.repeat(32),scope:{home_session:'a'.repeat(32)}}};
test('a pending Vera-only request survives disk roundtrip, wrong Home fails closed and can be corrected',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'team-chat-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const config=path.join(root,'config.json');
 fs.writeFileSync(config,'{}');
 const open=()=>createComposerDraft(config,root);
 const store=open(),{token}=await store.open();
 const draft={value:'draft',pastes:'',attachments:[],outbox:[entry]};
 const bad=structuredClone(draft);
 bad.outbox[0].partner.scope.home_session='other';
 await assert.rejects(store.save({token,sequence:1,draft:bad}),/搭档/);
 await store.save({token,sequence:2,draft});
 await store.close();
 const restored=open();
 assert.deepEqual((await restored.open()).draft.outbox[0].partner,entry.partner);await restored.close();
});
test('a terminal home snapshot keeps the joint slot until its matching reply arrives',async()=>{
 const {pendingHomeReceipt}=await import('../ui/partner-chat.mjs');
 const actor={id:'home',generation:3,state:'completed'};
 const input={id:'q',from:'user'},peer=new Set(['q']),ids=new Map([['q','kept-id']]);
 const pending=(a,rows)=>pendingHomeReceipt(a,rows,peer,new Map([['q','home:3']]),ids);
 const slot=pending(actor,[input]);
 assert.equal(slot.id,'kept-id');assert.equal(slot.runId,'home:3');
 assert.equal(slot.stopRun,undefined);assert.equal(slot.work,undefined);
 assert.equal(pending({...actor,state:'cancelled'},[input]).state,'stopped');
 assert.equal(pending(actor,[input,{from:'eyra',turnID:'q',text:'done'}]),null);
 assert.equal(pending({...actor,generation:4},[input]),null);
 assert.equal(pending(actor,[]),null);
});

test('a joint turn retains its sender before both replies, including an early partner and a late cancellation',async()=>{
 const {mergePartner,stampRuns,dispatchPartners,validateStop}=await import('../ui/partner-chat.mjs');
 const actor={id:'a',generation:1,state:'cancelled'};
 const rows=at=>[{id:'q',at,from:'user',generation:1},{id:'answer',from:'eyra',generation:1,text:''}];
 const primary=stampRuns(rows('2026-01-01T00:00:10Z'),actor);
 const peer=stampRuns(rows('2026-01-01T00:00:01Z'),{...actor,id:'b',state:'running'});
 const merged=mergePartner(primary,{rows:peer});
 assert.deepEqual(merged.map(e=>e.id),['q','run:a:1','run:b:1']);
 assert.equal(merged[1].text,'已停止');
 assert.throws(()=>validateStop({secondary:{id:'b',generation:2,active:true}},JSON.stringify([{id:'b',generation:1}])));
 let first=0,second=0;
 for(const route of ['single','both']){
  await assert.rejects(dispatchPartners({...entry,partner:{...entry.partner,route}},()=>first++,()=>second++),/旧消息/);
 }
 assert.deepEqual([first,second],[0,0]);
 await dispatchPartners({text:'给主角色'},()=>first++,()=>second++);
 assert.deepEqual([first,second],[1,0]);
});
test('workspace contact refresh keeps a bound observer and both stop targets through a roster update',async()=>{
 const {surfaceContact,partnerFrame}=await import('../ui/partner-chat.mjs');
 const a={id:'profile-a',name:'Aria',program:'executor',model_id:'alpha'};
 const b={id:'profile-b',name:'Mira',program:'workspace',model_id:'beta'};
 const roster=new Map([['executor',a],['workspace',b],['contacts',{program:'settings'}]]);
 const owner=()=>surfaceContact('workspace',roster,b);
 assert.equal(surfaceContact('workspace',roster),b);
 assert.equal(surfaceContact('contacts',roster),roster.get('contacts'));
 for(const profile of [undefined,{...a,id:'other'},a]){
  if(profile)roster.set('executor',profile);else roster.delete('executor');
  const s={id:'project-a',state:'running',generation:5};
  const p=partnerFrame(s,owner().name,{agent:{...s,id:'project-b'},identity:a});
  assert.deepEqual([p.primary,p.secondary].map(m=>[m.id,m.name]),[['project-a','Mira'],['project-b','Aria']]);
  assert.equal(owner().model_id,'beta');
 }
 roster.set('workspace',{...b,name:'Mira 2'});
 assert.equal(owner().name,'Mira 2');
 roster.clear();assert.equal(owner(),undefined);
});

test('archive process markers cannot hide a stopped peer on re-entry or when a later turn starts',async()=>{
 const {stampRuns}=await import('../ui/partner-chat.mjs');
 const {visibleChat,mergeEntries}=await import('../ui/agent-dock.mjs');
 const history=[
  {id:'u1',snapshotId:'prompt',from:'user',generation:1},
  {id:'reason',snapshotId:'private',from:'eyra',process:true,state:'completed',generation:1},
  {id:'reply',snapshotId:'a:1:reply',from:'eyra',process:true,text:'',state:'cancelled',generation:1}
 ];
 for(const current of [{state:'cancelled',generation:1},{state:'running',generation:2}]){
  const rows=stampRuns([{id:'prompt',from:'user',generation:1},
   {id:'a:1:reply',from:'eyra',generation:1,state:'cancelled',text:''}],{...current,id:'a'});
  const visible=visibleChat(mergeEntries(history,rows));
  assert.deepEqual(visible.map(m=>m.id),['u1','run:a:1']);
  assert.equal(visible[1].text,'已停止');assert.equal(visible[1].stopRun,null);
 }
 assert.deepEqual(visibleChat(history).map(m=>m.id),['u1']);
});
test('Home observes a new delegation immediately and only publishes confirmed member cards',async()=>{
 const {createHomeTeam}=await import('../ui/home-team.mjs');
 const lead={role:'matrix',id:'m',generation:1,state:'running'};
 const card={id:'contact-1',name:'审阅',kind:'contact'};
 const snapshot={core_epoch:1,ready:true,session_id:'a',roles:[lead]};
 const calls=[];
 const api={async conversation(p){
  calls.push(p.action);
  if(p.action==='program')return lead.state==='running'?{}:{configured:true,contact:{id:'v',name:'Vera'},session:{id:'v'}};
  return {core_epoch:1,agent:{id:'v',state:'completed',generation:1},messages:[
   {from:'core_link',id:'private',text:'private task',generation:1},
   {from:'eyra',id:'result',text:'private receipt',memberCards:[card],generation:1,state:'completed'}
  ]};
 }};
 const team=createHomeTeam({api,snapshot:()=>snapshot,profile:()=>({}),check:v=>v,changed(){},active:()=>true,fail:assert.fail});
 await team.observe();await team.observe();assert.deepEqual(calls,['program']);
 lead.state='completed';await team.observe();
 assert.deepEqual(calls,['program','program','snapshot']);
 assert.deepEqual(team.peer.rows.flatMap(r=>r.memberCards),[card]);
 assert(!JSON.stringify(team.peer.rows).includes('private'));
 snapshot.session_id='b';assert.equal(team.peer,null);
});
