'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {createContactsRoom}=require('../host/contacts-room.cjs');

const settle=()=>new Promise(resolve=>setImmediate(resolve));
function gate(){
 let resolve;
 const promise=new Promise(done=>{resolve=done;});
 return {promise,resolve};
}

// Exercise the real form handlers and shared desktop room. Only layout, timers
// and the remote service are replaced. Polls are started explicitly by open().
async function fixture(t){
 const {createGrowthRoom}=await import('../../../Program/contacts/growth-room.mjs');
 class Observer{observe(){}disconnect(){}}
 const saved={ResizeObserver:globalThis.ResizeObserver,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 Object.assign(globalThis,{ResizeObserver:Observer,cancelAnimationFrame(){}});
 const rooms=[],sent=[],listeners=new Set();
 let currentUser='A',seat=1,notify;
 function renew(id=currentUser,next=seat){
  currentUser=id;seat=next;notify(!!id);
  for(const listener of listeners)listener();
 }
 let deliver=async()=>({ok:true});
 const call=createContactsRoom({
  subscribe(fn){notify=fn;},
  status:()=>({signedIn:!!currentUser,user:currentUser?{id:currentUser}:null}),
  async growth(p){
   if(p.action==='discuss'){sent.push(p);return deliver();}
   return currentUser?{ok:true,seat,unchanged:true,seats:[]}:{ok:false,state:'signedOut'};
  }
 });
 t.after(()=>{
  for(const r of rooms)r.destroy();
  for(const [k,v] of Object.entries(saved))if(v===undefined)delete globalThis[k];else globalThis[k]=v;
 });
 async function open(request=call){
  const doc=new EventTarget(),nodes=new Map();
  const q=key=>{
   if(!nodes.has(key))nodes.set(key,Object.assign(new EventTarget(),{
    ownerDocument:doc,value:'',textContent:'',dataset:{},hidden:key==='.gr-drawer',
    style:{setProperty(){}},classList:{add(){},contains:()=>false},querySelector:q,
    setAttribute(){},append(){},remove(){},replaceChildren(){},focus(){doc.activeElement=this;}
   }));
   return nodes.get(key);
  };
  doc.defaultView=Object.assign(new EventTarget(),{
   ResizeObserver:Observer,MutationObserver:Observer,queueMicrotask,setTimeout(){},clearTimeout(){}
  });
  doc.body=q('body');doc.createElement=q;
  const room=createGrowthRoom({growthRoom:request,
   onGrowthChanged(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
  },doc);
  rooms.push(room);
  async function poll(){room.open();await settle();}
  await poll();
  const input=q('textarea');
  assert.equal(q('section').dataset.roomState,'live');
  return {room,poll,input,q,
   type(text){input.value=text;input.oninput();},
   send:()=>q('.gv-composer').onsubmit({preventDefault(){}})
  };
 }
 return {open,call,sent,renew,deliver(fn){deliver=fn;}};
}

test('the same saved message claimed by another pane needs no conflict choice and closes cleanly',async t=>{
 const f=await fixture(t),a=await f.open();
 a.type('同一份');await a.room.flushDraft();
 const b=await f.open(),send=gate();
 f.deliver(()=>send.promise);
 const first=a.send();
 await settle();
 await b.send();
 assert.equal(f.sent.length,1);
 assert.equal(b.q('.gr-conflict').hidden,true);
 assert.equal(b.input.readOnly,true);
 assert.match(b.q('.gr-error').textContent,/另一窗口正在发送/);
 await b.room.flushDraft();
 send.resolve({ok:true});await first;
 await b.poll();
 assert.equal(b.input.value,'');
 assert.equal(b.input.readOnly,false);
 assert.equal(b.q('.gr-error').textContent,'');
 await b.room.flushDraft();
 assert.equal(f.sent.length,1);
});

test('after an uncertain peer send, an explicit retry uses the same request id',async t=>{
 const f=await fixture(t),a=await f.open();
 a.type('待确认');await a.room.flushDraft();
 const b=await f.open(),send=gate();
 f.deliver(()=>send.promise);
 const first=a.send();
 await settle();await b.send();
 send.resolve({ok:false,error:'连接断开'});await first;
 await b.poll();
 assert.equal(b.input.value,'待确认');
 assert.equal(b.input.readOnly,false);
 assert.equal(b.q('.gr-error').textContent,'');
 assert.equal(b.q('button').disabled,false);
 assert.equal(f.sent.length,1);
 f.deliver(async()=>({ok:true}));await b.send();
 assert.deepEqual(f.sent.map(p=>p.request),[f.sent[0].request,f.sent[0].request]);
 assert.equal(b.input.value,'');
});

test('a genuinely different edit during a peer send remains local until an explicit choice',async t=>{
 const f=await fixture(t),a=await f.open();
 a.type('已认领');await a.room.flushDraft();
 const b=await f.open(),send=gate();
 f.deliver(()=>send.promise);
 const first=a.send();
 await settle();b.type('新稿');await settle();
 send.resolve({ok:true});await first;await b.poll();
 assert.equal(b.input.value,'新稿');
 assert.equal(b.q('.gr-conflict').hidden,false);
 await assert.rejects(b.room.flushDraft(),{code:'ROOM_DRAFT_CONFLICT'});
 await b.send();
 assert.equal(f.sent.length,1);
});

test('a failed earlier write cannot strand a later edit made while saving',async t=>{
 const f=await fixture(t),first=gate(),writes=[];
 const a=await f.open(p=>{
  if(p.action==='draft_save'){
   writes.push(p.text);
   if(writes.length===1)return first.promise;
  }
  return f.call(p);
 });
 a.type('前稿');a.type('中稿');a.type('最后的输入');
 first.resolve({ok:false,error:'前稿拒存'});await settle();
 assert.deepEqual(writes,['前稿','最后的输入']);
 assert.equal(a.q('.gr-error').textContent,'');
 const b=await f.open();
 assert.equal(b.input.value,'最后的输入');
 assert.equal(f.sent.length,0);
});

test('a rejected current write stops, keeps the text and blocks a close',async t=>{
 const f=await fixture(t);let writes=0;
 const a=await f.open(p=>{
  if(p.action==='draft_save'){writes++;return {ok:false,error:'拒绝保存'};}
  return f.call(p);
 });
 a.type('请保留');await settle();
 assert.equal(writes,1);
 assert.equal(a.q('.gr-error').textContent,'拒绝保存');
 await assert.rejects(a.room.flushDraft(),/拒绝保存/);
 assert.equal(writes,2);
 assert.equal(a.input.value,'请保留');
 assert.equal(a.input.readOnly,false);
 assert.equal(f.sent.length,0);
});

test('a superseded write must not retry an edit across a change of membership',async t=>{
 const f=await fixture(t),first=gate();let writes=0;
 const a=await f.open(p=>{
  if(p.action==='draft_save'){writes++;return first.promise;}
  return f.call(p);
 });
 a.type('前稿');a.type('后稿');
 first.resolve({ok:false,code:'ROOM_CHANGED',error:'工位已变化'});await settle();
 assert.equal(writes,1);
 assert.equal(a.input.value,'后稿');
 assert.equal(a.q('.gr-error').textContent,'工位已变化');
 assert.equal(f.sent.length,0);
});

test('an in-flight send cannot clear another pane’s later saved draft',async t=>{
 const f=await fixture(t),ack=gate(),accepted=gate();
 const a=await f.open(async p=>{
  const result=await f.call(p);
  if(p.action==='discuss'){accepted.resolve();await ack.promise;}
  return result;
 });
 a.type('第一份');const first=a.send();await accepted.promise;
 a.room.close();
 const b=await f.open();
 b.type('另一窗的新稿');await b.room.flushDraft();
 ack.resolve();await first;await a.poll();
 assert.equal(b.input.value,'另一窗的新稿');
 assert.equal(a.input.value,'另一窗的新稿');
 assert.equal(f.sent.length,1);
});

// Use the drawer's private handler without exposing a new navigation API.
// The actual drawer and view-change events are also exercised offline.
test('a delete receipt only chooses a replacement for the still active session',async()=>{
 const source=fs.readFileSync(require.resolve('../../../Program/contacts/contacts.mjs'),'utf8');
 const start=source.indexOf('async function deleteSession('),end=source.indexOf('function sessionMenu(',start);
 assert.ok(start>0&&end>start);
 for(const scenario of ['switched','pending','home','replace','empty']){
  const started=gate(),reply=gate(),opened=[],forgot=[];
  const context={
   doc:{},openIntent:1,confirm:async()=>true,currentSession:()=>'a',
   store:{deleteSession(){started.resolve();return reply.promise;},find:()=>({sessions:[]})},
   navigation:{forgetConversation:key=>forgot.push(key)},
   openSession:id=>opened.push(id),openEyra:()=>opened.push('home'),report:error=>{throw error;}
  };
  const remove=vm.runInNewContext(source.slice(start,end)+'\ndeleteSession',context);
  const pending=remove({id:'a'},{id:'contact'});await started.promise;
  if(scenario==='switched')context.currentSession=()=>'b';
  if(scenario==='home')context.currentSession=()=>'';
  if(scenario==='pending')context.openIntent++;
  reply.resolve(scenario==='empty'?{}:{replacement:{id:'next'}});await pending;
  assert.deepEqual(forgot,['conversation:a']);
  assert.deepEqual(opened,scenario==='replace'?['next']:scenario==='empty'?['home']:[],scenario);
 }
});

for(const away of [true,false])test('an uncertain group receipt '+(away?'stays out of a different view':'still reports in its own view')+' and retries once with the original id',async()=>{
 const source=fs.readFileSync(require.resolve('../ui/groups.mjs'),'utf8');
 const start=source.indexOf('async function send()'),end=source.indexOf('function autosize()',start);
 const settleStart=source.indexOf('function settleEntry('),settleEnd=source.indexOf('function receiveRows(',settleStart);
 assert.ok(start>0&&end>start&&settleStart>0&&settleEnd>settleStart);
 let view='group-view',dismissed=0;
 const started=gate(),ack=gate(),calls=[],notices=[],button={};
 const state={loaded:true,pending:new Map(),text:'普通群未决消息'};
 const scope={
  input:{value:state.text},current:'group-1',closed:false,paused:false,composing:false,
  draftState:()=>state,submitted:new Map(),q:()=>button,crypto:require('node:crypto'),
  doc:{activeElement:{},body:{}},seq:0,api:{},navigation:{is:id=>view===id},
  setDraft(){},dirty(){},paintMessages(){},autosize(){},async poll(){},
  report(error){notices.push(error.message);return ()=>dismissed++;},
  async call(p){
   calls.push(p.request_id);
   if(calls.length===1){started.resolve();await ack.promise;throw Error('发送未确认');}
  }
 };
 const send=vm.runInNewContext(source.slice(settleStart,settleEnd)+source.slice(start,end)+'\nsend',scope);
 const first=send();await started.promise;
 if(away)view='growth-room-view';
 ack.resolve();await first;
 assert.deepEqual(notices,away?[]:['发送未确认']);
 assert.equal(scope.input.value,'普通群未决消息');
 assert.equal(state.pending.get(calls[0]).delivery,'unknown');
 view='group-view';await send();
 assert.deepEqual(calls,[calls[0],calls[0]]);
 assert.equal(dismissed,away?0:1);
 assert.equal(state.pending.size,0);
 assert.equal(scope.input.value,'');
});

// A hidden sender and a second window share the real revisioned draft file.
// Pause only the simulated post response. Polling has already seen the post.
async function pairedGroup(t){
 const os=require('node:os'),path=require('node:path');
 const {createGroupDraftStore}=require('../host/group-draft.cjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'group-receipt-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const config=path.join(dir,'config.json'),id='a'.repeat(32);
 fs.writeFileSync(config,'{}');
 const disk=createGroupDraftStore(config),posted=gate(),reply=gate(),requests=[];
 const source=fs.readFileSync(require.resolve('../ui/groups.mjs'),'utf8');
 function block(from,to){
  const a=source.indexOf(from),b=source.indexOf(to,a);
  assert.ok(a>0&&b>a);return source.slice(a,b);
 }
 const code=block('const draftStates=','const avatar=key=>')+
  block('function settleEntry(','async function recoverOlder(')+block('async function send()','function autosize()');
 const script=code+'\n({loadDraft,flushDrafts,send,receiveRows,setDraft})';
 function pane(){
  const input={value:''},writes=[],scope={
   input,current:id,doc:{body:{},activeElement:{}},closed:false,paused:false,composing:false,seq:0,
   navigation:{is:()=>true},reading:()=>true,paintMessages(){},autosize(){},q:()=>({}),
   setTimeout:()=>1,clearTimeout(){},crypto:require('node:crypto'),poll:async()=>{},report:()=>{},
   api:{groupDraft(p){
    if(p.action==='load')return disk.load(p.id);
    writes.push(p.text);return disk.save(p);
   }},
   async call(p){requests.push(p);posted.resolve(p);return reply.promise;}
  };
  const ui=vm.runInNewContext(script,scope);
  return {input,writes,scope,ui,
   async open(){input.value=(await ui.loadDraft(id,1,true)).text;},
   edit(value){input.value=value;ui.setDraft(id,value,{edited:true});}
  };
 }
 const a=pane(),b=pane();
 await a.open();a.edit('甲窗已落账');
 const pending=a.ui.send(),p=await posted.promise;
 a.scope.paused=true;
 await b.open();
 b.ui.receiveRows(id,[{from:'user',request:'user:'+p.request_id,text:p.text}]);
 b.edit('乙窗新草稿');await b.ui.flushDrafts();
 return {a,b,requests,read:()=>disk.load(id),finish:async()=>{reply.resolve({ok:true});await pending;}};
}

test('a confirmed sender can close repeatedly without overwriting the newer draft from a peer',async t=>{
 const {a,requests,read,finish}=await pairedGroup(t);
 const saved=await read();
 await finish();
 assert.equal(a.input.value,'');
 const results=[];
 for(const paused of [true,false,false]){
  a.scope.paused=paused;
  results.push(await a.ui.flushDrafts().then(()=>'prepared',error=>error.code));
 }
 assert.deepEqual(results,['prepared','prepared','prepared']);
 assert.equal(a.input.value,'乙窗新草稿');
 assert.deepEqual(await read(),saved);
 assert.deepEqual(a.writes,['甲窗已落账','']);
 assert.equal(requests.length,1);
 a.edit('继续编辑');await a.ui.flushDrafts();
 assert.equal((await read()).text,'继续编辑');
});

test('a local edit made during the conflicting read still blocks close and preserves both drafts',async t=>{
 const {a,read,finish}=await pairedGroup(t);
 await finish();
 const submit=a.scope.api.groupDraft;
 a.scope.api.groupDraft=async p=>{
  const result=await submit(p);
  if(p.action==='load')a.edit('甲窗后来输入');
  return result;
 };
 await assert.rejects(a.ui.flushDrafts(),{code:'GROUP_DRAFT_CONFLICT'});
 assert.equal(a.input.value,'甲窗后来输入');
 assert.equal((await read()).text,'乙窗新草稿');
});

test('a different local draft, even if manually emptied before delivery, needs conflict resolution',async t=>{
 const {a,read,finish}=await pairedGroup(t);
 a.edit('甲窗下一条');a.edit('');await finish();
 await assert.rejects(a.ui.flushDrafts(),{code:'GROUP_DRAFT_CONFLICT'});
 assert.equal(a.input.value,'');
 assert.equal((await read()).text,'乙窗新草稿');
});

test('a confirmed clear in the background leaves the newly active group alone',async t=>{
 const {a,read,finish}=await pairedGroup(t);
 a.scope.current='b'.repeat(32);a.input.value='另一个群的输入';
 await finish();await a.ui.flushDrafts();
 assert.equal(a.input.value,'另一个群的输入');
 assert.equal((await read()).text,'乙窗新草稿');
});


// Drive the actual switch, polling and Enter-send paths. Hold the target read
// to test the period when the old group's heading is still on screen.
function switchingPane(){
 const source=fs.readFileSync(require.resolve('../ui/groups.mjs'),'utf8');
 function block(from,to){
  const a=source.indexOf(from),b=source.indexOf(to,a);
  assert(a>0&&b>a);return source.slice(a,b);
 }
 const parts=block("let current='',view=null","const avatar=key=>")+
  block('function settleEntry(','function paintMessages(')+
  block('async function poll(','const viewChanged=')+
  block('async function send()','function autosize()');
 const input={value:'',focus(){}},button={},body={dataset:{}},posts=[],reads=[],disk=new Map();
 let shown='',heading='',rev=0;
 const ctx={
  input,doc:{body,activeElement:{}},q:()=>button,
  crypto:require('node:crypto'),setTimeout:()=>1,clearTimeout(){},
  column:{clear(){}},participants:{paint(){}},station:{},mention:{},working:{},
  showMembers(open){ctx.station.hidden=!open;},
  rememberPosition(){},autosize(){},paintMessages(){},paintWorking(){},paintStation(){},
  paintHead(){heading=ui.view().name;},report(e){throw e;},
  navigation:{is:()=>!!shown,open(k,title,opt){shown=opt.viewKey;}},
  api:{async groupDraft(p){
   if(p.action==='load')return disk.get(p.id)||{ok:true,text:'',revision:'missing'};
   const row={...p,ok:true,revision:String(++rev)};disk.set(p.id,row);return row;
  }},
  async call(p){
   if(p.action==='group_post'){posts.push(p);return {};}
   assert.equal(p.action,'group');reads.push(p.id);
   return {id:p.id,name:p.id.toUpperCase(),messages:[],members:[],seq:0};
  }
 };
 const ui=vm.runInNewContext(parts+'\n({open,send,setDraft,flushDrafts,view:()=>view,current:()=>current,stop:invalidateReads})',ctx);
 function edit(text){input.value=text;ui.setDraft(ui.current(),text,{edited:true});}
 return {ui,ctx,edit,disk,posts,reads,input,button,
  target:()=>[shown,body.dataset.groupId,heading,ui.current()],
  async start(cached){
   if(cached){await ui.open('b');edit('乙稿');}
   await ui.open('a');edit('甲稿');await ui.flushDrafts();
  }
 };
}
for(const mode of ['new','cached','unavailable','wrong-group','invalid-draft'])test('failed switch preserves the visible group, text and send target / '+mode,async()=>{
 const f=switchingPane();await f.start(mode==='cached');
 const read=f.ctx.api.groupDraft,call=f.ctx.call;
 f.ctx.api.groupDraft=async p=>{
  if(p.action!=='load'||p.id!=='b')return read(p);
  if(mode==='invalid-draft')return {ok:true};
  if(mode==='new')throw Error('读取中断');
  if(mode==='cached')return {ok:false,error:'草稿读取失败'};
  return read(p);
 };
 f.ctx.call=async p=>{
  if(p.action!=='group'||p.id!=='b')return call(p);
  if(mode==='unavailable')throw Error('群聊读取失败');
  return mode==='wrong-group'?{...await call(p),id:'c'}:call(p);
 };
 await assert.rejects(f.ui.open('b'));
 assert.deepEqual(f.target(),['group:a','a','A','a']);
 assert.equal(f.input.value,'甲稿');assert(!f.input.readOnly&&!f.button.disabled);
 f.edit('继续写给甲');await f.ui.flushDrafts();
 assert.equal(f.disk.get('a').text,'继续写给甲');
 await f.ui.send();assert.deepEqual(f.posts.map(p=>p.id),['a']);
 assert.equal(f.disk.get('b')?.text,mode==='cached'?'乙稿':undefined);
});
for(const delay of ['draft','messages'])test('cached switch waits for both reads before Enter can send / '+delay,async()=>{
 const f=switchingPane();await f.start(true);
 const saved=f.ctx.api.groupDraft,call=f.ctx.call,release=gate();
 f.ctx.api.groupDraft=async p=>{if(p.id==='b'&&delay==='draft')await release.promise;return saved(p);};
 f.ctx.call=async p=>{if(p.id==='b'&&p.action==='group'&&delay==='messages')await release.promise;return call(p);};
 const switched=f.ui.open('b');await settle();
 assert.deepEqual(f.target(),['group:a','a','A','a']);
 assert(f.input.readOnly&&f.button.disabled);await f.ui.send();assert.equal(f.posts.length,0);
 f.edit('甲群最后一次输入法提交');
 release.resolve();await switched;
 assert.deepEqual(f.target(),['group:b','b','B','b']);
 assert.equal(f.disk.get('a').text,'甲群最后一次输入法提交');
 assert.equal(f.input.value,'乙稿');assert(!f.input.readOnly&&!f.button.disabled);
 assert.equal(f.reads.filter(id=>id==='b').length,2);
 await f.ui.send();assert.deepEqual(f.posts.map(p=>p.id),['b']);
});
for(const stale of ['failed','completed'])test('superseded switch cannot displace a newer group / '+stale,async()=>{
 const f=switchingPane();await f.start(true);const release=gate(),read=f.ctx.api.groupDraft;
 f.ctx.api.groupDraft=async p=>{
  if(p.id==='b'){await release.promise;if(stale==='failed')throw Error('迟到的读取失败');}
  return read(p);
 };
 const second=f.ui.open('b');await settle();await f.ui.open('c');
 f.edit('丙群输入');release.resolve();await second;await f.ui.flushDrafts();
 assert.deepEqual(f.target(),['group:c','c','C','c']);
 assert.equal(f.input.value,'丙群输入');assert.equal(f.disk.get('c').text,'丙群输入');
 assert(!f.input.readOnly&&!f.button.disabled);
});
test('a failed outgoing save leaves the old draft editable and does not open the next group',async()=>{
 const f=switchingPane();await f.start();f.edit('还需要保留');
 f.ctx.api.groupDraft=async()=>({ok:false,code:'GROUP_DRAFT_CONFLICT',error:'另一窗口有新稿'});
 await assert.rejects(f.ui.open('b'),{code:'GROUP_DRAFT_CONFLICT'});
 assert.deepEqual(f.target(),['group:a','a','A','a']);assert.equal(f.input.value,'还需要保留');
 assert(!f.input.readOnly&&!f.button.disabled);
});



for(const phase of ['edit','clear','send'])test('read back the exact stored draft after losing the '+phase+' receipt',async()=>{
 const f=switchingPane();await f.start();
 let dropped=false;
 const store=f.ctx.api.groupDraft;
 f.ctx.api.groupDraft=async p=>{
  const row=await store(p);
  if(p.action==='save'&&!dropped){dropped=true;throw Error('响应丢失');}
  return row;
 };
 f.edit(phase==='clear'?'':'不丢失的输入');
 if(phase==='send')await f.ui.send();
 await f.ui.flushDrafts();await f.ui.flushDrafts();
 assert(dropped);assert.equal(f.posts.length,phase==='send'?1:0);
 assert.equal(f.disk.get('a').text,phase==='edit'?'不丢失的输入':'');
 if(phase==='send')assert.equal(f.disk.get('a').pending.length,0);
 await f.ui.open('b');
});
for(const field of ['text','owner','request_id','after','at','message'])test('same-looking saved post with changed '+field+' cannot authorize a send',async()=>{
 const f=switchingPane();await f.start();const read=f.ctx.api.groupDraft;
 f.ctx.report=()=>{};
 f.ctx.api.groupDraft=async p=>{
  if(p.action==='load')return read(p);
  const saved=structuredClone(await read(p));
  if(field==='text')saved.text+='另一份';
  else if(field==='owner')saved.owner='';
  else saved.pending[0][field]=field==='after'?44:'另一份';
  f.disk.set(p.id,saved);
  throw Error('响应丢失');
 };
 await f.ui.send();assert.equal(f.posts.length,0);assert.equal(f.input.value,'甲稿');
});
for(const rewritten of [false,true])test('uncertain post after switching back / '+(rewritten?'cleared and retyped':'untouched retry'),async()=>{
 const f=switchingPane();await f.start();const call=f.ctx.call;
 f.ctx.report=()=>{};
 f.ctx.call=async p=>{
  const value=await call(p);
  if(p.action==='group_post'&&f.posts.length===1)throw Error('未确认');
  return value;
 };
 await f.ui.send();
 if(rewritten){f.edit('');f.edit('甲稿');}
 await f.ui.open('b');await f.ui.open('a');
 assert.equal(f.input.value,'甲稿');assert.equal(f.posts.length,1);
 await f.ui.send();assert.equal(f.posts.length,2);
 assert.equal(f.posts[0].request_id===f.posts[1].request_id,!rewritten);
 assert.equal(f.input.value,'');
});

for(const mode of ['same','twice','different-seat','switch-account','focus-moved','background'])
test('saved public room draft restores a selection only for its editor / '+mode,async t=>{
 const f=await fixture(t),a=await f.open(),input=a.input,doc=input.ownerDocument;
 a.type('一条已经保存的草稿');await a.room.flushDraft();
 input.focus();
 Object.assign(input,{selectionStart:2,selectionEnd:6,selectionDirection:'backward'});
 const restored=[];
 input.setSelectionRange=(...args)=>restored.push(args);
 if(mode==='background')doc.body.focus();
 if(mode==='different-seat')f.renew('A',9);
 else if(mode==='switch-account')f.renew('B');
 else f.renew();
 if(mode==='twice')f.renew();
 if(mode==='focus-moved'){
  a.q('button').focus();doc.dispatchEvent(new Event('focusin'));
  doc.body.focus();
 }
 await settle();
 assert.deepEqual(restored,mode==='same'||mode==='twice'?[[2,6,'backward']]:[]);
 if(mode==='focus-moved'||mode==='background')assert.notEqual(doc.activeElement,input);
 assert.equal(input.value,mode==='different-seat'||mode==='switch-account'?'':'一条已经保存的草稿');
 await a.room.flushDraft();
 assert.equal(f.sent.length,0);
});

for(const mode of ['keep','empty','restore','hidden','renew-twice','switch-user','switch-seat','relogin','close-signed-out'])
test('an unsaved local conflict survives only a continuous public room / '+mode,async t=>{
 const f=await fixture(t),a=await f.open(),b=await f.open(),text=mode==='empty'?'':'本窗未保存';
 a.type('另一份');await a.room.flushDraft();
 b.type(text);await settle();
 assert.equal(b.q('.gr-conflict').hidden,false);
 b.input.selectionStart=0;b.input.selectionEnd=text.length;b.input.selectionDirection='backward';
 let selection;
 b.input.setSelectionRange=(...args)=>{selection=args;};
 const same=!['switch-user','switch-seat','relogin','close-signed-out'].includes(mode);
 if(['hidden','close-signed-out'].includes(mode))b.room.close();
 if(mode==='switch-user')f.renew('B');
 else if(mode==='switch-seat')f.renew('A',9);
 else if(mode==='relogin'){f.renew('');f.renew('A');}
 else if(mode==='close-signed-out')f.renew('');
 else {f.renew();if(mode==='renew-twice')f.renew();}
 assert.equal(b.input.value,'');
 if(mode==='hidden')await assert.rejects(b.room.flushDraft(),{code:'ROOM_DRAFT_CONFLICT'});
 if(mode==='close-signed-out'){await b.room.flushDraft();return;}
 await settle();await b.poll();
 assert.equal(f.sent.length,0);
 const latest=await f.call({action:'room'});
 assert.equal(latest.draft.text,same?'另一份':'');
 if(!same){
  assert.equal(b.input.value,'');assert(b.q('.gr-conflict').hidden);
  await b.room.flushDraft();return;
 }
 assert.equal(b.input.value,text);
 assert.deepEqual(selection,[0,text.length,'backward']);
 assert(!b.q('.gr-conflict').hidden);
 await assert.rejects(b.room.flushDraft(),{code:'ROOM_DRAFT_CONFLICT'});
 b.q(mode==='restore'?'[data-restore]':'[data-keep]').onclick();
 await b.room.flushDraft();
 assert.equal((await f.call({action:'room'})).draft.text,mode==='restore'?'另一份':text);
 assert.equal(f.sent.length,0);
});

// Exercise the private composer with its real outbox restore and history rules.
// A response can arrive after the user has edited, closed, and reopened it.
async function privateComposer(saved){
 const {setupComposerKeys}=await import('../ui/composer-keyboard.mjs');
 const {setupAttachments}=await import('../ui/attachments.mjs');
 const source=fs.readFileSync(require.resolve('../ui/conversation.mjs'),'utf8');
 function block(from,to){
  const a=source.indexOf(from),b=source.indexOf(to,a+1);
  assert(a>0&&b>a);return source.slice(a,b);
 }
 const code=block('function saveDraft(){','function syncReferences(')+
  block('function settleEditor(id)','let compactingConversation')+
  block('const attachments=setupAttachments(','decisions=setupAskUser(')+
  block('async function send(options={})',"$('send').onclick=send;")+
  block('function composerInput(change){',',stopHistory=setupComposerHistory(')+';'+
  block("$('message').addEventListener('compositionstart'","$('conversation-model').onclick=")+
  '\nfunction restore(saved){'+block('if(saved){\n  const draft=saved.draft;','draftReady=true;syncReferences();')+
  '}\n({send,restore,settleEditor,saveDraft,attachments})';
 const requests=[],input={value:'',addEventListener(type,fn){const prior=this[type];this[type]=e=>{prior?.(e);fn(e);};},
  setSelectionRange(start,end){this.selectionStart=start;this.selectionEnd=end;},
  ownerDocument:{execCommand(command){
   assert.equal(command,'delete');
   edit(input.value.slice(0,input.selectionStart)+input.value.slice(input.selectionEnd),'deleteContentBackward');
  }}
 };
 function edit(value,inputType='insertText'){
  input.value=value;input.setSelectionRange(value.length,value.length);
  input.input({isTrusted:true,inputType});
 }
 let now=100;
 function enter(ctrlKey=false,delay=50){
  now+=delay;
  let prevented=false;
  input.keydown({key:'Enter',ctrlKey,preventDefault(){prevented=true;}});
  if(!prevented)edit(input.value+'\n','insertLineBreak');
 }
 let draft;
 const list={ownerDocument:{getElementById:()=>null},children:[],childNodes:[],replaceChildren(){},setAttribute(){}};
 const ctx={crypto:require('node:crypto'),$:key=>key==='message'?input:list,setupAttachments,runConversationCompact(){},
  decisions:{input:()=>false},composing:false,attempt:null,submitted:new Map(),sending:false,busy:()=>false,
  descriptor:{agent_id:'contact'},snapshot:{agent:{generation:1}},draftReady:true,
  setupComposerKeys:(node,options)=>setupComposerKeys(node,{...options,clock:()=>now}),
  syncReferences(){},durableDraft:{schedule(data){draft=structuredClone(data);},async flush(){},async drain(){}},
  readingIntent:{reset(){}},paint(){},layout(){},error(){},async poll(){},
  async call(p){requests.push(p);throw Error('回执未确认');}
 };
 const ui=vm.runInNewContext(code,ctx);ui.restore({draft:saved});
 return {ui,requests,input,edit,enter,
  reply(id){ctx.submitted.delete(id);ui.settleEditor(id);ui.saveDraft();},
  read(){return draft;}};
}

for(const mode of ['double','ime','ime-picker','picker-ime','commit','rewrite','single','legacy-double'])
test('private history during an edit / '+mode,async()=>{
 const text='第一条消息',legacy={session_id:'contact',request_id:'legacy',text,attachments:[]};
 const pane=await privateComposer({value:text,outbox:mode==='legacy-double'?[legacy]:[]});
 if(mode!=='legacy-double')await pane.ui.send();
 const id=pane.requests[0]?.request_id||legacy.request_id;
 const picker=gate(),job=mode.includes('picker')?pane.ui.attachments.addResult(()=>picker.promise):null;
 const cancel=async()=>{picker.resolve({cancelled:true});await job;};
 if(mode.endsWith('double')||mode==='single')pane.enter();
 else{
  pane.input.compositionstart({data:''});
  if(mode!=='ime')pane.edit(text+'x','insertCompositionText');
 }
 pane.reply(id);
 if(mode==='picker-ime')await cancel();
 if(mode==='single'){
  assert.equal(pane.read().value,text+'\n');
  pane.edit(text,'deleteContentBackward');
 }else if(mode.endsWith('double')){
  pane.enter();await settle();
 }else{
  const value=mode==='commit'?text+'新':text;
  pane.edit(value,'insertCompositionText');
  pane.input.compositionend({data:mode==='commit'?'新':mode==='rewrite'?text:''});
  if(mode==='ime-picker')await cancel();
 }
 const expected=mode==='commit'?text+'新':['rewrite','single'].includes(mode)?text:'';
 assert.equal(pane.input.value,expected);
 assert.equal(pane.read().value,expected);
 assert.equal(pane.read().outbox.length,0);
 if(!expected)await pane.ui.send();
 assert.equal(pane.requests.length,mode==='legacy-double'?0:1);
});
for(const mode of ['retry','rewrite','independent','legacy-retry','legacy-receipt','legacy-rewrite'])
test('private draft / request ownership on '+mode,async()=>{
 const text='再次确认',id='unconfirmed';
 const entry={session_id:'contact',request_id:id,text,attachments:[]};
 if(!mode.startsWith('legacy'))entry.preserve_draft=mode==='independent';
 const pane=await privateComposer({value:text,outbox:[entry]});
 if(mode.endsWith('rewrite')){pane.edit('');pane.edit(text);}
 if(mode==='legacy-receipt'){
  pane.reply(id);assert.equal(pane.input.value,text);assert.equal(pane.requests.length,0);return;
 }
 await pane.ui.send();
 const next=pane.requests[0].request_id;
 assert.equal(next===id,mode.endsWith('retry'));
 const reopened=await privateComposer(pane.read());
 if(next!==id){reopened.reply(id);assert.equal(reopened.input.value,text);}
 await reopened.ui.send();assert.equal(reopened.requests[0].request_id,next);
 reopened.reply(next);assert.equal(reopened.input.value,'');
});
for(const method of ['ctrl','double','click'])
test('private composer retries an unknown '+method+' send via double Enter',async()=>{
 const text='双回车确认',pane=await privateComposer({value:text});
 pane.edit(text);
 if(method==='click')await pane.ui.send();
 else{if(method==='double')pane.enter();pane.enter(method==='ctrl');await settle();}
 assert.equal(pane.requests.length,1);
 const id=pane.requests[0].request_id;
 pane.enter();
 assert.equal(pane.read().outbox[0].preserve_draft,true);
 pane.enter();await settle();
 assert.deepEqual(pane.requests.map(r=>[r.request_id,r.message]),[[id,text],[id,text]]);
 assert.equal(pane.read().outbox.length,1);
 assert.equal(pane.read().outbox[0].preserve_draft,false);
});
for(const mode of ['manual-delete','rewrite','timeout','other-session'])
test('private double Enter leaves unrelated drafts independent on '+mode,async()=>{
 const text='主动重写',id='prior';
 const pane=await privateComposer({value:text,outbox:[{session_id:mode==='other-session'?'other':'contact',
  request_id:id,text,attachments:[],preserve_draft:false}]});
 if(mode==='manual-delete'){pane.enter();pane.edit(text,'deleteContentBackward');}
 if(mode==='rewrite'){pane.edit('');pane.edit(text);}
 if(mode==='timeout'){pane.enter();pane.enter(false,420);assert.equal(pane.requests.length,0);}
 pane.enter();
 if(mode!=='timeout')pane.enter();
 await settle();
 assert.equal(pane.requests.length,1);
 assert.notEqual(pane.requests[0].request_id,id);
 pane.reply(id);assert.equal(pane.input.value,mode==='timeout'?text+'\n':text);
});

test('detached group starts from its own draft once even with overlapping visibility and recovers after a failed open',async()=>{
 const source=fs.readFileSync(require.resolve('../../../Program/contacts/contacts-module.mjs'),'utf8');
 const doc=Object.assign(new EventTarget(),{
  body:{classList:{add(){}},dataset:{}},getElementById:()=>null
 });
 const banner={hidden:true};
 doc.getElementById=id=>id==='notice'?banner:null;
 const nav={is:id=>nav.current===id,current:''},pending=gate(),scopes=[];
 let opens=0,visible;
 const api={describe:async()=>({chatTarget:{kind:'group',id:'target'},placement:'detached',visible:true}),
  onDrafts(){},onVisibility(fn){visible=fn;},sessionFocus(scope){scopes.push(scope);}};
 const group={current:'target',resume(){},suspend(){},async open(id){
  assert.equal(id,'target');
  if(++opens===1){await pending.promise;throw Error('draft unavailable');}
  nav.current='group-view';doc.dispatchEvent(new Event('workspace-view-change'));
 }};
 const mount=vm.runInNewContext(source.slice(source.indexOf('export async function mountContacts')+7)+'\nmountContacts',{
  window:new EventTarget(),document:doc,Event,setupNavigation:()=>nav,contactChatLayout:{},
  subscribeWindowTheme:()=>({refresh:async()=>{},close(){}}),
  mountTarget:()=>({groups:group,store:{refresh(){assert.fail('redundant directory read');},suspend(){},resume(){}}})
 });
 const first=mount(api);
 await settle();
 visible({visible:true});visible({visible:true});
 assert.equal(opens,1);assert.equal(scopes.length,0);
 pending.resolve();await first;
 assert.equal(banner.textContent,'draft unavailable');
 assert.equal(scopes[0].roomMounted,true);
 visible({visible:false});visible({visible:true});
 await settle();
 assert.equal(opens,2);
 assert.equal(scopes.at(-1).id,'target');
});

test('contacts-module createDraftGuard preserves initial inert=false across overlapping prepare-drafts',async()=>{
 const {createDraftGuard}=await import('../../../Program/contacts/contacts-module.mjs');
 const body={inert:false};
 const flush1=gate(),flush2=gate();
 let calls=0;
 const replies=[];
 const onDrafts=createDraftGuard({
  body,
  flushDrafts:()=>++calls===1?flush1.promise:flush2.promise,
  onError(){},
  async groupDraft(p){replies.push(p);return {ok:p.id==='1'};}
 });
 // First prepare-drafts sets body.inert = true and blocks on flush1.
 const first=onDrafts({type:'prepare-drafts',id:'1'});
 assert.equal(body.inert,true);
 // Overlapping second prepare-drafts arrives before flush1 settles (must preserve wasInert = false!).
 const second=onDrafts({type:'prepare-drafts',id:'2'});
 assert.equal(body.inert,true);
 flush1.resolve();await first;
 // Stale first completion must not unfreeze while second is active.
 assert.equal(body.inert,true);
 // Second finishes and receives ok:false -> resume('2') MUST restore body.inert = false (not freeze true!).
 flush2.resolve();await second;
 assert.equal(body.inert,false);
 assert.deepEqual(replies.map(r=>[r.id,r.ok]),[['1',true],['2',true]]);
 // Counterexample: explicit resume-drafts after a normal single prepare restores body.inert = false.
 const flush3=gate();
 const third=onDrafts({type:'prepare-drafts',id:'3'});
 assert.equal(body.inert,true);
 await onDrafts({type:'resume-drafts',id:'3'});
 assert.equal(body.inert,false);
 flush3.resolve();await third;
});

test('contacts editor promotes newly created contact before commitModels so retries never loop in create mode',()=>{
 const source=fs.readFileSync(require.resolve('../../../Program/contacts/contacts.mjs'),'utf8');
 const start=source.indexOf('if(!mine.contact){');
 assert.ok(start>0,'missing create branch in contacts.mjs');
 const block=source.slice(start,start+1600);
 assert.match(block,/if\(options&&!options\.media\)await commitModels\('',true\);/);
 assert.match(block,/const created=await store\.create\(/);
 const createdIdx=block.indexOf('const created=await store.create(');
 const promoteIdx=block.indexOf('mine.contact=created;');
 const commitIdx=block.indexOf('await commitModels(created.id);');
 assert.ok(createdIdx>=0&&promoteIdx>createdIdx&&commitIdx>promoteIdx,'mine.contact must be promoted between store.create and commitModels');
});


