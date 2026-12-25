'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {EventEmitter}=require('node:events');

const tick=()=>new Promise(resolve=>setImmediate(resolve));
const {createFileDropRouter}=require('../host/file-drop-router.cjs');
function auxiliary(ui,open){
 let forward,job;
 const router=createFileDropRouter({ipcMain:{handle(_,fn){forward=fn;},removeHandler(){}},send:p=>{job=ui.api.addDrop(p,open);}});
 const connect=()=>{
  const sender=Object.assign(new EventEmitter(),{mainFrame:{url:'preview'}});
  router.register(sender,url=>url.split('#',1)[0]==='preview');
  return {sender,invoke:p=>forward({sender,senderFrame:sender.mainFrame},p)};
 };
 const payload={order:'pfp',paths:['A','C'],files:[{name:'B',bytes:new Uint8Array([1])}]};
 return {...connect(),connect,router,payload,done:()=>job};
}
for(const reason of ['destroyed','render-process-gone','reload','invalid','re-register','close']){
 test('interrupted auxiliary read releases only its waiting drop / '+reason,async t=>{
  const ui=await mount(t),a=auxiliary(ui),b=a.connect();
  t.after(()=>ui.api.clear());
  const {ticket}=a.invoke({prepare:true}),next=b.invoke({prepare:true}).ticket;
  assert(ticket&&next);assert.equal(b.invoke({ticket,cancel:true}).ok,false);
  assert(b.invoke({ticket:next,paths:['D']}).ok);
  await tick();assert(ui.api.pending);assert.deepEqual(ui.names(),[]);
  if(reason==='reload')a.sender.emit('did-start-navigation',{},'preview',false,true);
  else if(reason==='invalid')assert.equal(a.invoke({ticket,...a.payload,order:'ppp'}).ok,false);
  else if(reason==='re-register')a.router.register(a.sender,url=>url==='preview');
  else if(reason==='close')a.router.close();
  else a.sender.emit(reason);
  await tick();assert.equal(ui.api.pending,false);assert.deepEqual(ui.names(),['D']);
  assert.equal(a.invoke({...a.payload,ticket}).ok,false);
  assert.deepEqual(ui.errors,[]);assert.deepEqual(ui.settled,['receipt-D']);
  if(reason==='close'||reason==='destroyed')assert.equal(a.sender.listenerCount('did-start-navigation'),0);
  if(!['close','destroyed'].includes(reason)){
   const again=a.invoke({prepare:true});
   assert(again.ok);assert(a.invoke({ticket:again.ticket,paths:['E']}).ok);
   await a.done();assert.deepEqual(ui.names(),['D','E']);
  }
 });
}
test('subframe navigation and a fragment change preserve the original drop',async t=>{
 const ui=await mount(t),a=auxiliary(ui);t.after(()=>ui.api.clear());
 const {ticket}=a.invoke({prepare:true});
 a.sender.emit('did-start-navigation',{},'elsewhere',false,false);
 a.sender.mainFrame.url='preview#section';
 a.sender.emit('did-start-navigation',{},a.sender.mainFrame.url,true,true);
 assert(a.invoke({ticket,paths:['D']}).ok);await a.done();assert.deepEqual(ui.names(),['D']);
 assert(a.invoke({paths:['E']}).ok);await a.done();assert.deepEqual(ui.names(),['D','E']);
 assert.equal(a.invoke({ticket,paths:['D']}).ok,false);
});
test('changing the preview query cannot use the outstanding ticket',async t=>{
 const ui=await mount(t),a=auxiliary(ui);t.after(()=>ui.api.clear());
 const {ticket}=a.invoke({prepare:true});
 a.sender.mainFrame.url='preview?changed';
 assert.equal(a.invoke({ticket,paths:['X']}).ok,false);await tick();
 assert(!ui.api.pending);assert.deepEqual(ui.names(),[]);
});
test('switching applications during a file read keeps the new view and the original draft',async t=>{
 const ui=await mount(t);let opens=0;
 const a=auxiliary(ui,()=>opens++),{ticket}=a.invoke({prepare:true});
 document.dispatchEvent(new Event('workspace-view-request'));
 assert(a.invoke({ticket,paths:['D']}).ok);await a.done();
 assert.equal(opens,0);assert.deepEqual(ui.names(),['D']);
 assert(a.invoke({paths:['E']}).ok);await a.done();assert.equal(opens,1);
});
for(const reset of ['none','reading','staging','cancel']){
 test('auxiliary mixed drop stays with one draft / '+reset,async t=>{
  const first=gate(),calls=[];
  const ui=await mount(t,{async stagePaths({paths}){calls.push(...paths);await first.promise;return staged(...paths);},
   async stageFileBytes({name}){calls.push(name);return staged(name);}});
  const {invoke,payload,done}=auxiliary(ui);
  const {ticket}=invoke({prepare:true});
  assert(ticket);assert(ui.api.pending);
  const restore=()=>ui.api.restore(JSON.stringify([attachment('D')]));
  if(reset==='reading')restore();
  assert(invoke(reset==='cancel'?{ticket,cancel:true}:{...payload,ticket}).ok);
  await tick();
  if(reset==='staging')restore();
  first.release();await done();await tick();
  assert.deepEqual(ui.names(),reset==='none'?['A','B','C']:reset==='cancel'?[]:['D']);
  assert.deepEqual(calls,reset==='none'?['A','B','C']:reset==='staging'?['A']:[]);
  assert.deepEqual(ui.settled,calls.map(n=>'receipt-'+n));
  assert.equal(ui.api.pending,false);assert.deepEqual(ui.errors,[]);
  assert.equal(invoke({...payload,ticket}).ok,false);
 });
}
test('drop order must match the supplied paths and files, legacy native drops still batch',async t=>{
 const ui=await mount(t,{stagePaths:async({paths})=>staged(...paths)});
 const {invoke,payload,done}=auxiliary(ui);
 for(const order of ['pp','ppp','pfx','ffp',null])assert.equal(invoke({...payload,order}).ok,false);
 assert(invoke({paths:['A','C']}).ok);await done();
 assert.deepEqual(ui.names(),['A','C']);assert.deepEqual(ui.changes,[['A','C']]);
});
function gate(){
 let release;
 const promise=new Promise(resolve=>{release=resolve;});
 return {promise,release};
}
const attachment=name=>({name,asset:'synthetic/'+name,kind:'file',mime:'application/octet-stream',bytes:1,
 sha256:createHash('sha256').update(name).digest('hex')});
const file=(name,read=async()=>new Uint8Array([1]).buffer)=>({name,size:1,type:'image/png',arrayBuffer:read});
const staged=(...names)=>({attachments:names.map(attachment),receipts:names.map(name=>'receipt-'+name)});

// Use the actual intake handlers, queue and attachment list. No native picker
// or external file is needed to pause a read or a staging acknowledgement.
async function mount(t,options={}){
 const {setupAttachments,setupAttachmentIntake}=await import('../ui/attachments.mjs');
 const win=new EventTarget(),doc=Object.assign(new EventTarget(),{getElementById:()=>null,querySelector:()=>null});
 class Node extends EventTarget{
  constructor(){super();this.children=[];this.attrs={};this.dataset={};this.ownerDocument=doc;}
  setAttribute(k,v){this.attrs[k]=v;}
  getAttribute(k){return this.attrs[k];}
  get childNodes(){return this.children;}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
 }
 doc.createElement=()=>new Node();doc.body=new Node();
 const oldDoc=global.document,oldWin=global.window;
 global.document=doc;global.window=win;
 t.after(()=>{
  if(oldDoc===undefined)delete global.document;else global.document=oldDoc;
  if(oldWin===undefined)delete global.window;else global.window=oldWin;
 });
 const list=new Node(),input=new Node(),changes=[],errors=[],settled=[];
 const onError=message=>errors.push(message);
 const api=setupAttachments(list,new Node(),{
  stagePaths:async({paths})=>staged(...paths),
  stageFileBytes:async({name})=>staged(name),
  onChange:()=>changes.push(api.values().map(a=>a.name)),
  onError,onSettled:id=>settled.push(id),...options,
 });
 setupAttachmentIntake(input,{api:{pathsForFiles:files=>files.map(f=>f.path||'')},attachments:api,open(){},onError});
 function receive(kind,files){
  const event=new Event(kind,{cancelable:true});
  event[kind==='paste'?'clipboardData':'dataTransfer']={files,types:['Files']};
  (kind==='paste'?input:win).dispatchEvent(event);
  assert.equal(event.defaultPrevented,true);
 }
 return {api,list,changes,errors,settled,receive,names:()=>api.values().map(a=>a.name)};
}

for(const kind of ['paste','drop'])for(const reset of ['clear','restore']){
 test(kind+' / mixed paths and File objects cannot cross '+reset,async t=>{
  const first=gate(),calls=[];
  const ui=await mount(t,{
   async stagePaths({paths}){calls.push(...paths);await first.promise;return staged(...paths);},
   async stageFileBytes({name}){calls.push(name);return staged(name);}
  });
  ui.receive(kind,[{path:'first'},file('second'),{path:'third'}]);
  await tick();assert.deepEqual(calls,['first']);assert(ui.api.pending);
  if(reset==='restore')ui.api.restore(JSON.stringify([attachment('other')]));
  else ui.api.clear();
  first.release();await tick();
  assert.deepEqual(ui.names(),reset==='restore'?['other']:[]);
  assert.deepEqual(calls,['first']);assert.deepEqual(ui.settled,['receipt-first']);
  assert.deepEqual(ui.errors,[]);assert(!ui.api.pending);
 });
}

test('a later intake cannot split a mixed selection or reorder @ labels',async t=>{
 const first=gate(),ui=await mount(t,{async stagePaths({paths}){await first.promise;return staged(...paths);}});
 ui.receive('drop',[{path:'one'},file('two'),{path:'three'}]);
 await tick();ui.receive('paste',[file('four')]);
 first.release();await tick();
 assert.deepEqual(ui.names(),['one','two','three','four']);
 assert.deepEqual(ui.api.values().map(a=>a.label),['文件1','文件2','文件3','文件4']);
 assert.deepEqual(ui.settled,['receipt-one','receipt-two','receipt-three','receipt-four']);
 assert(!ui.api.pending);assert.deepEqual(ui.errors,[]);
});

test('removing an attachment wins over an in-flight duplicate but retains its siblings',async t=>{
 const first=gate(),ui=await mount(t,{async stagePaths(){await first.promise;return staged('old','new');}});
 ui.api.restore(JSON.stringify([attachment('old'),attachment('keep')]));
 const pending=ui.api.addPaths(['old','new']);await tick();
 ui.list.children[0].children[1].onclick();
 assert.deepEqual(ui.names(),['keep']);
 first.release();await pending;
 assert.deepEqual(ui.names(),['keep','new']);
 assert.deepEqual(ui.api.values().map(a=>a.label),['文件2','文件3']);
 assert.deepEqual(ui.settled,['receipt-old','receipt-new']);
 await ui.api.addFiles([file('old')]);assert.deepEqual(ui.names(),['keep','new','old']);
});

test('a new selection after removal is independent of an older duplicate still in the queue',async t=>{
 const first=gate(),ui=await mount(t,{async stagePaths(){await first.promise;return staged('a','b');}});
 ui.api.restore(JSON.stringify([attachment('a')]));
 const old=ui.api.addPaths(['a','b']);await tick();
 ui.api.remove(attachment('a').sha256);
 const fresh=ui.api.addFiles([file('a')]);
 first.release();await Promise.all([old,fresh]);
 assert.deepEqual(ui.names(),['b','a']);assert(!ui.api.pending);
});

// The conversation's onChange releases ownership of the unconfirmed send.
// A no-op addition must not make an unchanged retry look like a new message.
for(const mode of ['duplicate','oversize','capacity','empty']){
 test(mode+' / an unchanged selection preserves the original send attempt',async t=>{
  const ui=await mount(t),items=Array.from({length:mode==='capacity'?10:1},(_,i)=>attachment('f'+i));
  ui.api.restore(JSON.stringify(items));
  const row=ui.list.children[0],before=ui.api.save();
  if(mode==='duplicate')await ui.api.addPaths(['f0']);
  if(mode==='oversize')await ui.api.addFiles([{name:'huge',size:33*1024*1024}]);
  if(mode==='capacity')await ui.api.addPaths(['extra']);
  if(mode==='empty')await ui.api.addResult(async()=>({attachments:[]}));
  assert.equal(ui.api.save(),before);assert.equal(ui.changes.length,0);
  assert(ui.list.children[0]===row);
  assert.equal(ui.errors.length,Number(mode==='capacity'||mode==='oversize'));
  assert.deepEqual(ui.settled,mode==='duplicate'?['receipt-f0']:mode==='capacity'?['receipt-extra']:[]);
  assert(!ui.api.pending);
 });
}

for(const method of ['addFiles','addImages']){
 test(method+' / discard old bytes before staging or reading another file',async t=>{
  const first=gate(),reads=[],stages=[];
  const stage=async()=>{stages.push('stage');return staged('stale');};
  const ui=await mount(t,{stageBytes:stage,stageFileBytes:stage});
  const pending=ui.api[method](['one','two'].map(name=>file(name,async()=>{
   reads.push(name);await first.promise;return new Uint8Array([1]).buffer;
  })));
  await tick();ui.api.restore('[]');first.release();await pending;
  assert.deepEqual(stages,[]);assert.deepEqual(reads,['one']);
  assert.deepEqual(ui.names(),[]);assert.deepEqual(ui.changes,[]);assert(!ui.api.pending);
 });
}
test('stale callbacks release their receipts once and cannot clear the new busy state',async t=>{
 const first=gate(),last=gate(),ui=await mount(t,{
  async stageFileBytes({name}){await first.promise;return staged(name);},
  async stagePaths(){await last.promise;return staged('current');}
 });
 const old=ui.api.addFiles([file('one'),file('two')]);await tick();
 ui.api.restore('[]');const fresh=ui.api.addPaths(['current']);
 first.release();await old;
 assert(ui.api.pending);assert.equal(ui.list.attrs['aria-busy'],'true');
 last.release();await fresh;
 assert.deepEqual(ui.settled,['receipt-one','receipt-current']);
 assert.deepEqual(ui.names(),['current']);assert.equal(ui.list.attrs['aria-busy'],'false');
});

test('native paths still use one batch, deduplicate and release all receipts',async t=>{
 const calls=[],ui=await mount(t,{async stagePaths({paths}){
  calls.push(paths);return {...staged(...paths),receipts:['a','b','c']};
 }});
 ui.receive('drop',[{path:'one'},{path:'two'},{path:'one'}]);await tick();
 assert.deepEqual(calls,[['one','two','one']]);
 assert.deepEqual(ui.changes,[['one','two']]);
 assert.deepEqual(ui.settled,['a','b','c']);assert(!ui.api.pending);
});
test('file read failures preserve valid siblings and report one summary',async t=>{
 const ui=await mount(t);
 await ui.api.addFiles([file('first'),file('bad',async()=>{throw Error('read failed');}),file('last')]);
 assert.deepEqual(ui.changes,[['first','last']]);
 assert.deepEqual(ui.errors,['bad：read failed']);
 assert.deepEqual(ui.settled,['receipt-first','receipt-last']);
});
test('a cancelled chooser does not change the draft or block a later add',async t=>{
 const ui=await mount(t,{choose:async()=>({cancelled:true})});
 await ui.api.choose('file');
 assert(!ui.api.pending);assert.deepEqual(ui.changes,[]);
 await ui.api.addResult(async()=>({attachments:[attachment('fresh')],receipt:'r'}));
 assert.deepEqual(ui.changes,[['fresh']]);assert.deepEqual(ui.settled,['r']);
});
test('a late removal event from the replaced row cannot remove a different attachment',async t=>{
 const ui=await mount(t);
 ui.api.restore(JSON.stringify([attachment('previous')]));
 const old=ui.list.children[0].children[1];
 ui.api.restore(JSON.stringify([attachment('other')]));
 old.onclick();
 assert.deepEqual(ui.names(),['other']);assert.deepEqual(ui.changes,[]);
});
for(const reset of ['clear','restore']){
 test(reset+' / a fresh draft can add files before an old browser read returns',async t=>{
  const slow=gate(),ui=await mount(t);
  const old=ui.api.addFiles([file('old',async()=>{await slow.promise;return new ArrayBuffer(1);})]);
  await tick();
  if(reset==='restore')ui.api.restore('[]');else ui.api.clear();
  const first=ui.api.addFiles([file('next')]),second=ui.api.addPaths(['last']);
  await tick();
  const early=ui.names(),pending=ui.api.pending;
  slow.release();await Promise.all([old,first,second]);
  assert.deepEqual(early,['next','last']);assert.equal(pending,false);
  assert.deepEqual(ui.names(),early);
  assert.deepEqual(ui.settled,['receipt-next','receipt-last']);
 });
}
