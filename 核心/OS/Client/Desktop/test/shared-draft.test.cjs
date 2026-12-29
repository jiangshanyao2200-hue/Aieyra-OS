'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createComposerDraft}=require('../host/composer-draft.cjs');

const sessionID='a'.repeat(32);
test('normalized outbox at the byte limit reopens, one extra byte preserves the previous draft',async t=>{
 const {host,disk}=fixture(t);
 const items=Array.from({length:8},(_,i)=>({session_id:sessionID,request_id:'legacy'+i,text:i<7?'x'.repeat(65536):''}));
 const input={value:'你好',pastes:'',attachments:[],outbox:items};
 const normalized={...input,outbox:items.map(e=>({...e,delivery:'pending',attachments:[]}))};
 items[7].text='a'.repeat(512*1024-Buffer.byteLength(JSON.stringify(normalized)));
 const saved=await write(host,input);
 assert.equal(Buffer.byteLength(JSON.stringify(saved.draft)),512*1024);
 items[7].text+='a';
 assert(Buffer.byteLength(JSON.stringify(input))<512*1024);
 await assert.rejects(host.sharedSave({revision:saved.revision,draft:input}),/草稿过大/);
 assert.deepEqual((await disk()).draft,saved.draft);
 await assert.rejects(host.close(),/草稿过大/);
});
const draft=value=>({value,pastes:'',attachments:[],context:null,outbox:[]});
const pending=(text,request_id)=>({...draft(text),outbox:[
 {session_id:sessionID,request_id,text,attachments:[],delivery:'pending',preserve_draft:false}
]});
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-shared-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const config=path.join(root,'config.json');
 fs.writeFileSync(config,'{}');
 const open=()=>createComposerDraft(config,root,{sessionID});
 const host=open();
 const disk=async()=>{const reader=open();try{return await reader.sharedRead();}finally{await reader.close();}};
 return {host,disk,open};
}
async function editor(host,save=p=>host.sharedSave(p)){
 const {createSharedDraftPersistence}=await import('../ui/shared-draft.mjs');
 const view=createSharedDraftPersistence(save,{delay:60000});
 view.initialize(await host.sharedRead());
 return view;
}
async function write(host,draft){
 const {revision}=await host.sharedRead();
 const result=await host.sharedSave({revision,draft});
 assert.equal(result.ok,true);
 return result;
}
function bridge(host,after){
 return async p=>{
  const result=await host.sharedSave(p);
  // The program bridge reports an error without exposing the competing draft.
  if(result.ok===false)throw Error(result.error);
  if(p.draft)await after?.(p,result);
  return result;
 };
}
test('a dropped reply after a committed shared save is confirmed without a second write',async t=>{
 const {host,disk}=fixture(t);let writes=0;
 const v=await editor(host,bridge(host,()=>{writes++;throw Error('reply lost');}));
 const body=pending('同一句','first');
 v.schedule(body);await v.drain();
 assert.equal(writes,1);assert.equal(v.busy,false);
 const saved=await disk();
 assert.equal(saved.draft.outbox[0].request_id,'first');
 assert.equal(saved.draft.outbox[0].preserve_draft,false);
 assert.equal(v.accept(saved),false);
});
test('a newer queued edit follows a recovered write, preserving its own outbox',async t=>{
 const {host,disk}=fixture(t);let writes=0;
 const v=await editor(host,bridge(host,()=>{if(++writes===1)throw Error('reply lost');}));
 v.schedule(pending('同一句','first'));const first=v.flush();
 v.schedule(pending('同一句','second'));const second=v.flush();
 const settled=await Promise.allSettled([first,second]);
 assert.deepEqual(settled.map(r=>r.status),['fulfilled','fulfilled']);
 assert.equal(writes,2);assert.equal(v.busy,false);
 assert.equal((await disk()).draft.outbox[0].request_id,'second');
});
test('two views with the same text cannot claim each other’s unconfirmed send',async t=>{
 const {host,disk}=fixture(t);
 const first=await editor(host),second=await editor(host);
 first.schedule(pending('相同','other'));await first.drain();
 second.schedule(pending('相同','mine'));
 await assert.rejects(second.flush(),/另一个入口/);
 assert.equal(second.conflicted,true);
 await assert.rejects(second.drain(),/另一个入口/);
 assert.equal((await disk()).draft.outbox[0].request_id,'other');
 assert.equal(second.busy,true);
});
test('queued cleanup after conflict cannot silently advance to a competing revision',async t=>{
 const {host,disk}=fixture(t),v=await editor(host);
 await write(host,draft('另一窗口'));
 v.schedule(pending('本窗','pending-1'));const a=v.flush();
 v.schedule(draft('本窗'));const b=v.flush();
 assert.deepEqual((await Promise.allSettled([a,b])).map(r=>r.status),['rejected','rejected']);
 assert.equal((await disk()).draft.value,'另一窗口');
 assert.equal(v.busy,true);
});
test('explicit adoption after checking the other draft clears a failed close and allows editing',async t=>{
 const {host,disk}=fixture(t),v=await editor(host);
 const other=await write(host,draft('对照'));
 v.schedule(draft('本窗'));await assert.rejects(v.flush());
 assert.equal(v.accept(other),false);
 v.adopt(other);await v.drain();
 assert.equal(v.conflicted,false);
 assert.equal(v.busy,false);
 v.schedule(draft('核对后编辑'));await v.drain();
 assert.equal((await disk()).draft.value,'核对后编辑');
});
test('a later write by another window invalidates a lost reply even if text matches',async t=>{
 const {host,disk}=fixture(t);
 const v=await editor(host,bridge(host,async()=>{await write(host,pending('同文','theirs'));throw Error('reply lost');}));
 v.schedule(pending('同文','ours'));await assert.rejects(v.flush(),/reply lost/);
 await assert.rejects(v.drain(),/另一个入口/);
 assert.equal((await disk()).draft.outbox[0].request_id,'theirs');
 assert.equal(v.busy,true);
});
test('a second host changing disk between commit and confirmation cannot be acknowledged locally',async t=>{
 const {host,disk,open}=fixture(t);
 const v=await editor(host,bridge(host,async()=>{const other=open();await write(other,draft('外部'));await other.close();throw Error('reply lost');}));
 v.schedule(draft('本窗'));await assert.rejects(v.flush(),/reply lost/);
 assert.equal((await disk()).draft.value,'外部');
 assert.equal(v.busy,true);
});
test('a transport failure before commit keeps input pending and allows a manual retry',async t=>{
 const {host,disk}=fixture(t);let drop=true;
 const v=await editor(host,async p=>{if(p.draft&&drop){drop=false;throw Error('offline');}return host.sharedSave(p);});
 v.schedule(draft('本窗'));await assert.rejects(v.flush(),/offline/);
 assert.equal(v.busy,true);assert.equal((await disk()).draft.value,'');
 await v.drain();assert.equal((await disk()).draft.value,'本窗');
});
test('an older ordinary editor cannot overwrite a newer shared edit of that session',async t=>{
 const {host,disk}=fixture(t),{token}=await host.open();
 await write(host,pending('独立窗','pending-2'));
 const result=await host.save({token,sequence:1,draft:draft('旧窗')});
 assert.equal(result.stale,true);
 assert.equal((await disk()).draft.outbox[0].request_id,'pending-2');
 const reopened=await host.open();
 const retry=await host.save({token:reopened.token,sequence:1,draft:draft('已核对')});
 assert.equal(retry.stale,undefined);assert.equal((await disk()).draft.value,'已核对');
});
test('a stale shared view cannot replace an ordinary edit and old private sequences remain stale',async t=>{
 const {host,disk}=fixture(t),{token}=await host.open();
 const view=await editor(host,bridge(host));
 await host.save({token,sequence:1,draft:draft('原稿')});
 view.schedule(draft('旧共享稿'));await assert.rejects(view.flush(),/另一个入口/);
 assert.equal((await host.save({token,sequence:1,draft:draft('重复')})).stale,true);
 assert.equal((await disk()).draft.value,'原稿');
});
test('a passive read started before a complete edit cannot roll that edit back',async t=>{
 const {host,disk}=fixture(t),v=await editor(host);
 const delayed=await host.sharedRead();
 v.schedule(draft('刚刚保存'));await v.drain();
 assert.equal(v.accept(delayed),false);
 v.schedule(draft('接着输入'));await v.drain();
 assert.equal((await disk()).draft.value,'接着输入');
 const later=await write(host,draft('另一窗新稿'));
 assert.equal(v.accept(later),true);
});
test('a delayed refresh stays stale even after another window cycles back to the same text',async t=>{
 const {host}=fixture(t);
 await write(host,draft('原稿'));
 const v=await editor(host);
 const intermediate=await write(host,draft('中间态'));
 const current=await write(host,draft('原稿'));
 assert.equal(v.accept(current),false);
 assert.equal(v.accept(intermediate),false);
});
test('if both reply and confirmation are interrupted the next drain confirms the original write',async t=>{
 const {host,disk}=fixture(t);let attempts=0,probes=0;
 const v=await editor(host,async p=>{
  const reply=await host.sharedSave(p);
  if(p.draft){attempts++;throw Error('reply lost');}
  if(++probes===1)throw Error('probe lost');
  return reply;
 });
 v.schedule(draft('原稿'));await assert.rejects(v.flush(),/reply lost/);
 assert.equal(v.busy,true);
 await v.drain();assert.equal(v.busy,false);
 assert.equal(attempts,1);assert.equal(probes,2);
 assert.equal((await disk()).draft.value,'原稿');
});
test('a failed write is still visible to the close barrier after a read-only confirmation',async t=>{
 const {host}=fixture(t);
 const original=await host.sharedRead();
 await assert.rejects(host.sharedSave({revision:original.revision,draft:{},write_id:'broken'}),/草稿/);
 const check=await host.sharedSave({confirm_write:'broken'});
 assert.equal(check.confirmed,false);
 await assert.rejects(host.close(),/草稿/);
 assert.equal((await write(host,draft('重新保存'))).ok,true);await host.close();
});
test('old hosts without confirmation support still allow a retry after an interrupted call',async()=>{
 const {createSharedDraftPersistence}=await import('../ui/shared-draft.mjs');
 let attempt=0;
 const v=createSharedDraftPersistence(async p=>{
  assert.ok(p.draft);if(++attempt===1)throw Error('offline');
  return {ok:true,revision:'latest'};
 });
 v.initialize({revision:'older',draft:draft('')});
 v.schedule(draft('新稿'));await assert.rejects(v.flush(),/offline/);
 await v.drain();assert.equal(attempt,2);
});
test('aligning the complete draft after conflict unblocks close without claiming another save',async t=>{
 const {host,disk}=fixture(t);
 const stale=await editor(host,bridge(host));
 const saved=await host.sharedSave({revision:'missing',draft:pending('完整稿','theirs'),write_id:'other'});
 stale.schedule(draft('本窗输入'));await assert.rejects(stale.flush(),/另一个入口/);
 stale.schedule(pending('完整稿','theirs'));await stale.drain();
 assert.equal(stale.busy,false);
 assert.equal((await host.sharedSave({confirm_write:'other'})).confirmed,true);
 assert.equal((await host.sharedRead()).draftGeneration,saved.draftGeneration);
 assert.equal((await disk()).revision,saved.revision);
 stale.schedule(draft('继续编辑'));await stale.drain();
 assert.equal((await disk()).draft.value,'继续编辑');
});
test('equal visible text does not resolve a different pending draft ownership flag',async t=>{
 const {host,disk}=fixture(t),view=await editor(host,bridge(host));
 const mine=pending('同文','same');
 await write(host,mine);
 mine.outbox[0].preserve_draft=true;
 view.schedule(mine);await assert.rejects(view.flush(),/另一个入口/);
 assert.equal((await disk()).draft.outbox[0].preserve_draft,false);
});
test('a cached match cannot confirm a stale save after a second store writes different content',async t=>{
 const {host,disk,open}=fixture(t),view=await editor(host,bridge(host));
 await write(host,draft('另一窗'));
 const external=open();await write(external,draft('最新稿'));await external.close();
 view.schedule(draft('另一窗'));await assert.rejects(view.flush(),/另一个入口/);
 assert.equal(view.busy,true);assert.equal((await disk()).draft.value,'最新稿');
});

test('review distinguishes equal text by request, without exposing paths, IDs or paste payloads',async t=>{
 const {host}=fixture(t);
 const common=pending('同文','private-common-id'),local=pending('同文','private-local-id'),other=pending('同文','private-remote-id');
 local.outbox.push(...common.outbox);other.outbox.push(...common.outbox);
 await write(host,local);
 const editorA=await editor(host);
 await write(host,other);
 editorA.schedule({...local,value:'新内容'});await assert.rejects(editorA.flush());
 const {view}=editorA.review;
 assert.equal(view.blocked,'');
 assert.deepEqual(view.local.pending,['仅本窗 · 同文','两边都有 · 同文']);
 assert.deepEqual(view.saved.pending,['仅已存稿 · 同文','两边都有 · 同文']);
 assert.doesNotMatch(JSON.stringify(view),/private-|pastes|request_id|session_id/);
});

test('uncommitted local requests block the choice and stale review refreshes cannot adopt a new edit',async t=>{
 const {host}=fixture(t),a=await editor(host);
 await write(host,draft('另存'));
 a.schedule(pending('尚未落盘','new-id'));await assert.rejects(a.flush());
 const previous=a.review;
 assert.ok(previous.view.blocked);
 const later=await write(host,draft('已变更'));
 assert.equal(a.refreshReview(previous,later),true);
 assert.notEqual(a.review.view.id,previous.view.id);
 assert.equal(a.review.view.saved.text,'已变更');
 a.schedule(draft('本窗改稿'));
 assert.equal(a.review,null);
 assert.equal(a.refreshReview(previous,later),false);
 await assert.rejects(a.flush());
 assert.equal(a.review.view.blocked,'');
 assert.equal(a.review.view.local.text,'本窗改稿');
});

test('stale ordinary save() cannot clear a prior save failure from the close() barrier',async t=>{
 const {host}=fixture(t);
 const {token}=await host.open();
 await assert.rejects(host.save({token,sequence:1,draft:{}}),/草稿/);
 // Stale save (sequence <= 0 or wrong token) returns {ok:true,stale:true},
 // but MUST NOT mask the prior failure from close().
 const stale=await host.save({token:'wrong-token',sequence:1,draft:draft('ignored')});
 assert.equal(stale.stale,true);
 await assert.rejects(host.close(),/草稿/);
 const ok=await host.save({token,sequence:1,draft:draft('有效草稿')});
 assert.equal(ok.ok,true);
 await host.close();
});
