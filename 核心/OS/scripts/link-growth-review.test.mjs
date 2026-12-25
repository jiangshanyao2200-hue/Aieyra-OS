import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {EventEmitter} from 'node:events';
import {bindGrowthOffice} from '../Program/official/link/product/office/web/growth-office.mjs';
import {createCanvasUpdate} from '../Program/official/link/product/office/web/canvas-update.mjs';

const preload=readFileSync(new URL('../Program/official/link/product/desktop/link-preload.cjs',import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const evidence='已独立复验，保留本地依据';
const digest='a'.repeat(64);
const labels={review:'确认复验通过',merge:'合并已复核的版本',return:'退回修改'};

// Small DOM adapter. Only tags, attributes and operations used by the inspected path.
class Element {
  constructor(tag,doc) {
    this.classList={add:v=>this.className=(this.className+" "+v).trim()};
    Object.assign(this,{tag,doc,children:[],text:'',value:'',attrs:{},dataset:{},style:{removeProperty(){},setProperty(){}},
      hidden:false,inert:false,disabled:false,className:'',offsetWidth:500,offsetHeight:100});
  }
  get value(){return this.buffer??'';}
  set value(v){if(this.buffer!==v){this.buffer=v;this.setSelectionRange(String(v).length,String(v).length,'none');}}
  setSelectionRange(start,end,direction){this.selectionStart=start;this.selectionEnd=end;this.selectionDirection=direction;}
  get textContent(){return this.text+this.children.map(c=>c.textContent).join('');}
  set textContent(s){this.replaceChildren(); this.text=String(s);}
  set innerHTML(raw) {
    this.replaceChildren();
    const stack=[this];
    for(const [s] of raw.matchAll(/<[^>]+>|[^<]+/g)) {
      const root=stack.at(-1);
      if(s.startsWith('</')){stack.pop();continue;}
      if(!s.startsWith('<')){root.text+=s.trim();continue;}
      const node=new Element(s.match(/^<([\w-]+)/)[1],this.doc);
      for (const [,name,value] of s.matchAll(/\s([\w-]+)(?:="([^"]*)")?/g)) node.setAttribute(name,value??'');
      root.append(node);
      if (!s.endsWith('/>'))stack.push(node);
    }
    assert.equal(stack.length,1);
  }
  setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=v;if(k==='hidden')this.hidden=true;}
  removeAttribute(k){delete this.attrs[k];}
  remove(){
    if(!this.parent)return;
    if(this.contains(this.doc.activeElement))this.doc.activeElement=this.doc.body;
    this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;
  }
  insertBefore(n,before) {
    if(n.tag==='#fragment'){for(const c of [...n.children])this.insertBefore(c,before);return;}
    n.remove();n.parent=this;
    this.children.splice(before?this.children.indexOf(before):this.children.length,0,n);
  }
  append(...nodes){for(const n of nodes)this.insertBefore(n,null);}
  prepend(n){this.insertBefore(n,this.children[0]);}
  replaceChildren(...nodes){this.text='';for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes);}
  contains(n){for(let c=n;c;c=c.parent)if(c===this)return true;return false;}
  get isConnected(){return this.doc.body.contains(this);}
  get firstElementChild(){return this.children[0];}
  get lastElementChild(){return this.children.at(-1);}
  get childElementCount(){return this.children.length;}
  all(){return this.children.flatMap(n=>[n,...n.all()]);}
  querySelector(q){
    const [s,...rest]=q.split(' ');
    const n=this.all().find(c=>s[0]==='.'?c.className.split(' ').includes(s.slice(1)):
       s[0]==='['?Object.hasOwn(c.attrs,s.slice(1,-1)):c.tag===s);
    return rest.length?n?.querySelector(rest.join(' '))??null:n??null;
  }
  focus(){
    if(!this.isConnected||this.disabled)return;
    for(let n=this;n;n=n.parent)if(n.hidden||n.inert)return;
    this.doc.activeElement=this;
  }
  addEventListener(){}
}
function dom() {
  let id=0, seq=0;
  const timers=new Map();
  const win={innerWidth:1100,addEventListener(){},crypto:{randomUUID:()=> 'local-'+(++seq)},
    setTimeout(fn){timers.set(++id,fn);return id;},clearTimeout(n){timers.delete(n);}};
  const doc={getSelection:()=>null,createElementNS:(_,tag)=>new Element(tag,doc),hidden:false,defaultView:win,addEventListener(k,f){if(k==='visibilitychange')this.visibility=f},removeEventListener(){},
    createElement:tag=>new Element(tag,doc),createDocumentFragment:()=>new Element('#fragment',doc),
    getElementById:id=>doc.body.all().find(e=>e.id===id)};
  doc.body=doc.createElement('body');
  const scope=doc.createElement('section');scope.id='growth-office';doc.body.append(scope);
  return {doc,scope,timers};
}

async function mount(action){
 const {doc,scope,timers}=dom();
 const ipcRenderer=new EventEmitter(),writes=[],calls=[],held=[];
 const state={seat:11,admin:true,canMerge:true,joined:true,revision:3,digest,phase:'open'};
 const task={id:12,title:'复验',paths:['sample.mjs'],seat:22,change:33,review:action==='merge'?evidence:'',stage:action==='merge'?'verified':'submitted'};
 const hold=kind=>{
  let release;
  const promise=new Promise(resolve=>{release=resolve});
  held.push({kind,promise});return release;
 };
 const respond=p=>{
  const {seat,revision,phase,joined,admin,canMerge,digest}=state;
  if(!seat)return {ok:false,state:'signedOut'};
  switch(p.action){
   case 'agenda':return {ok:true,seat,seq:revision,joined,admin,canMerge,issues:[{
    id:70,title:'合成议题',phase,revision,participants:[],summary:'隔离验证',acceptance:'可复验',tasks:[{...task,digest}]
   }]};
   case 'inspect':return {ok:true,seat,admin,canMerge,candidate:{id:33,issue:70,task:12,seat:22,state:task.stage,digest,
    nova:{state:'approved',reason:'核验通过'},patch:[{path:'sample.mjs',original:'a\n',content:'b\n'}]}};
   case 'grants':return {ok:true,grants:[]};
   case 'directory':return {ok:true,seat,seats:[],edges:[]};
   case 'review':case 'merge':writes.push(structuredClone(p));return {ok:true,issue:70};
   default:throw Error('unexpected request '+p.action);
  }
 };
 ipcRenderer.invoke=async(channel,p)=>{
  assert.equal(channel,'link:growth');
  calls.push(p.action);
  const result=respond(p);
  if(held[0]?.kind===p.action)return await held.shift().promise??result;
  return result;
 };
 // Exercise the production preload with in-memory IPC only.
 let api;
 const contextBridge={exposeInMainWorld(name,value){assert.equal(name,'linkDesktop');api=value}};
 runInNewContext(preload,{document:doc,process:{argv:['--aieyra-extension-kind=link','--aieyra-link-cloud']},
  require(name){assert.equal(name,'electron');return {contextBridge,ipcRenderer}}});
 bindGrowthOffice(api,doc,{closeStation(){},refreshStation(){}});
 await flush();
 const panel=doc.getElementById('growth-details'),editor=panel.querySelector('.gl-editor');
 const button=()=>editor.all().find(n=>n.tag==='button'&&n.textContent===labels[action]);
 const click=()=>{
  const b=button();assert(b?.isConnected&&!b.disabled);
  for(let n=b;n;n=n.parent)assert(!n.hidden&&!n.inert);
  return b.onclick();
 };
 const reveal=()=>scope.querySelector('[data-details]').onclick();
 const openReview=async()=>{
  reveal();await panel.all().find(n=>n.tag==='button'&&n.textContent==='查看改动').onclick();
  return editor.querySelector('textarea');
 };
 const note=await openReview();assert(note);
 note.value=evidence;note.focus();note.setSelectionRange(2,7,'backward');
 const preserved=()=>{
  assert(editor.querySelector('textarea')===note,'the original review field must stay mounted');
  assert.equal(note.value,evidence);
  assert.deepEqual([note.selectionStart,note.selectionEnd,note.selectionDirection],[2,7,'backward']);
 };
 const show=(kind,value)=>{
  if(kind==='details')return value?reveal():panel.querySelector('[data-close]').onclick();
  if(kind==='window')return ipcRenderer.emit('extension:visibility',{}, {visible:value});
  assert.equal(kind,'document');doc.hidden=!value;doc.visibility();
 };
 const notify=async()=>{
  ipcRenderer.emit('link:identity-changed',{},!!state.seat);
  await flush();
 };
 const poll=async()=>{
  assert.equal(timers.size,1);const [[key,fn]]=timers;timers.delete(key);await fn();
 };
 return {state,task,doc,writes,calls,hold,note,preserved,show,notify,poll,click,button,openReview,status:()=>panel.querySelector('footer').textContent};
}

for(const action of ['review','merge','return']){
 for(const channel of ['details','window','document']){
  for(const pending of ['inspect','agenda'])test(action+' / '+channel+' hides during '+pending,async()=>{
   const ui=await mount(action),release=ui.hold(pending);
   const result=ui.click();await flush();assert.equal(ui.calls.at(-1),pending);
   ui.show(channel,false);
   if(pending==='inspect')ui.show(channel,true);
   release();await result;await flush();
   if(pending==='agenda')ui.show(channel,true);
   await flush();
   assert.equal(ui.writes.length,0);ui.preserved();
   assert.match(ui.status(),/核对已中断/);
   await ui.click();
   assert.equal(ui.writes.length,1);
   const base={issue:70,revision:3,task:12,change:33,digest,seat:11,request:'local-1'};
   assert.deepEqual(ui.writes[0],action==='merge'?{...base,action}:{...base,action:'review',pass:action==='review',evidence});
  });
 }
}
for(const action of ['review','merge']){
 test(action+' / hiding after dispatch still accepts the existing receipt, double click cannot repeat it',async()=>{
  const ui=await mount(action),release=ui.hold(action);
  const first=ui.click();await flush();await ui.click();
  assert.equal(ui.writes.length,1);
  ui.show('window',false);release();await first;ui.show('window',true);await flush();
  assert.equal(ui.writes.length,1);assert.equal(ui.note.isConnected,false);
  assert.match(ui.status(),/已收到(复核|合并)回执/);
 });
 test(action+' / edits after dispatch survive a late success',async()=>{
  const ui=await mount(action),release=ui.hold(action);
  const first=ui.click();await flush();
  ui.note.value+='，追加';ui.show('document',false);release();await first;
  ui.show('document',true);await flush();
  assert.equal(ui.note.value,evidence+'，追加');assert(ui.note.isConnected);
  assert.match(ui.status(),/之后编辑的内容没有提交/);
  assert.equal(ui.writes.length,1);assert(ui.button().disabled);
 });
 test(action+' / interrupted preflight preserves an earlier request for explicit retry',async()=>{
  const ui=await mount(action),fail=ui.hold(action);
  const first=ui.click();await flush();fail({ok:false,error:'模拟断线'});await first;
  const hold=ui.hold('agenda'),retry=ui.click();await flush();
  ui.show('window',false);ui.show('window',true);hold();await retry;
  assert.equal(ui.writes.length,1);ui.preserved();
  await ui.click();assert.equal(ui.writes.length,2);assert.deepEqual(ui.writes[1],ui.writes[0]);
 });
 test(action+' / a sign-in notification before dispatch requires fresh consent',async()=>{
  const ui=await mount(action),release=ui.hold('agenda');
  const pending=ui.click();await flush();assert.equal(ui.calls.at(-1),'agenda');
  await ui.notify();release();await pending;ui.preserved();
  assert.deepEqual(ui.writes,[]);
  await ui.click();assert.equal(ui.writes.length,1);
 });
 test(action+' / a late receipt across a verified renewal only reuses its ID on explicit retry',async()=>{
  const ui=await mount(action),release=ui.hold(action);
  const pending=ui.click();await flush();assert.equal(ui.writes.length,1);
  await ui.notify();release();await pending;ui.preserved();
  assert.equal(ui.writes.length,1);
  await ui.click();assert.equal(ui.writes.length,2);assert.deepEqual(ui.writes[1],ui.writes[0]);
 });
 test(action+' / silent withdrawal disables consent and retains evidence',async()=>{
  const ui=await mount(action);ui.state.phase='withdrawn';ui.state.revision++;
  await ui.poll();assert.match(ui.status(),/议题已撤回/);
  assert(ui.button().disabled);assert.equal(ui.writes.length,0);ui.preserved();
 });
 for(const stage of ['agenda','inspect','directory','grants'])test(action+' / repeat identity during '+stage+' rechecks the same seat and selection',async()=>{
  const ui=await mount(action),old=ui.hold(stage);
  const renewal=ui.calls.length;
  await ui.notify();assert(ui.calls.slice(renewal).includes(stage));
  const start=ui.calls.length;
  await ui.notify();ui.preserved();
  assert.deepEqual(ui.calls.slice(start),['agenda','inspect','directory','grants']);
  assert.equal(ui.doc.activeElement,ui.note);
  old({ok:false,error:'迟到的旧回执'});await flush();ui.preserved();
  assert.equal(ui.writes.length,0);await ui.click();assert.equal(ui.writes.length,1);
 });
 for(const [change,value] of [['seat',0],['seat',31],['canMerge',false],['admin',false],['revision',4],['digest','b'.repeat(64)],['phase','withdrawn']]){
  test(action+' / second identity notification invalidates '+change+'='+String(value).slice(0,10),async()=>{
   const ui=await mount(action),old=ui.hold('inspect');
   await ui.notify();ui.state[change]=value;
   await ui.notify();old();await flush();
   assert(!ui.note.isConnected);assert(!ui.button());assert.equal(ui.writes.length,0);
  });
 }
}
for(const [field,value] of [['seat',32],['admin',false],['canMerge',false],['joined',false]]){
 test('a replacement identity check cannot accept inconsistent inspection metadata / '+field,async()=>{
  const ui=await mount('merge'),first=ui.hold('inspect');
  await ui.notify();
  const second=ui.hold('inspect');await ui.notify();
  second({ok:true,[field]:value,candidate:{digest,nova:{state:'approved'}}});
  await flush();first();await flush();
  assert(!ui.note.isConnected);assert(!ui.button());assert.deepEqual(ui.writes,[]);
 });
}
test('a late write after an account change cannot clear the new review',async()=>{
 const ui=await mount('review'),finish=ui.hold('review'),first=ui.click();
 await flush();assert.equal(ui.writes.length,1);
 ui.state.seat=31;await ui.notify();
 const next=await ui.openReview();next.value='新工位复核依据';
 finish();await first;await flush();
 assert(!ui.note.isConnected);assert(next.isConnected);assert.equal(next.value,'新工位复核依据');
 assert.equal(ui.writes.length,1);
 assert.doesNotMatch(ui.status(),/已收到复核回执/);
});

// A committed message can lose its first reply. The server deduplicates by
// submitting seat and request id, and rejects a changed payload under that id.
async function messageFixture(kind){
 const {doc,scope,timers}=dom(),writes=[],receipts=new Map();
 const state={seat:11,issue:101,revision:1};
 let identity;
 const api={
  onIdentityChanged(fn){identity=fn;},
  async growth(p){
   const {seat,issue,revision}=state;
   if(!seat)return {ok:false,state:'signedOut'};
   switch(p.action){
    case 'agenda':return {ok:true,seat,seq:issue,admin:true,canMerge:true,joined:true,issues:[
     {id:issue,title:'议题',phase:'open',revision,participants:[],tasks:[]}]};
    case 'directory':return {ok:true,seat,seats:[{id:22,name:'协作者',joined:true,updated:1}],edges:[]};
    case 'grants':return {ok:true,grants:[]};
    case 'room':case 'peers':return {ok:true,messages:[]};
    case 'peer_send':case 'discuss':{
     const key=seat+'/'+p.request;
     writes.push(structuredClone(p));
     if(receipts.has(key))assert.deepEqual(receipts.get(key),p);
     else receipts.set(key,structuredClone(p));
     return writes.length===1?{ok:false,error:'回执丢失'}:{ok:true};
    }
    default:throw Error(p.action);
   }
  }
 };
 const pane=doc.createElement('aside');doc.body.append(pane);
 const release=()=>scope.querySelector('.gl-desk')?.publicDetail.release();
 bindGrowthOffice(api,doc,{closeStation:release,refreshStation(){},createRoleRing:()=>doc.createElement('i'),paintRoleRing(){}});
 await flush();
 const panel=doc.getElementById('growth-details'),editor=panel.querySelector('.gl-editor');
 const open=()=>scope.querySelector('[data-details]').onclick();
 const close=()=>panel.querySelector('[data-close]').onclick();
 const button=label=>panel.all().find(n=>n.tag==='button'&&n.textContent===label);
 const poll=async()=>{assert.equal(timers.size,1);const [[id,fn]]=timers;timers.delete(id);await fn();await flush();};
 let input,submit;
 if(kind==='chat'||kind==='invite'){
  scope.querySelector('.gl-desk').publicDetail.mount(pane);await flush();
  const form=pane.querySelector('.gl-peer-form');
  input=form.querySelector('input');
  form.querySelector('.gl-check input').checked=kind==='invite';
  submit=()=>form.onsubmit({preventDefault(){}});
 }else{
  open();
  if(kind==='room')await panel.querySelector('[data-room]').onclick();
  else await button('工位讨论').onclick();
  input=editor.querySelector('textarea');
  submit=()=>button('发送').onclick();
 }
 input.value='仅发送一次';input.focus();input.setSelectionRange(1,4,'backward');
 return {doc,state,editor,input,panel,submit,open,close,poll,writes,receipts,renew:()=>identity(!!state.seat)};
}

for(const kind of ['chat','invite'])test(kind+' / a poll changes the selected issue before explicit retry',async()=>{
 const ui=await messageFixture(kind);
 await ui.submit();ui.state.issue=102;await ui.poll();
 assert.equal(ui.writes.length,1);await ui.submit();
 assert.equal(ui.writes.length,2);
 if(kind==='chat'){
  assert.equal(ui.receipts.size,1);
  assert.deepEqual(ui.writes[1],ui.writes[0]);assert.equal(ui.writes[0].issue,undefined);
 }else{
  assert.deepEqual(ui.writes.map(p=>p.issue),[101,102]);
  assert.notEqual(ui.writes[0].request,ui.writes[1].request);
 }
});
test('hidden discussion blocks a canvas replacement until its receipt is confirmed',async()=>{
 const ui=await messageFixture('discussion'),{doc,editor,panel}=ui;
 await ui.submit();ui.close();
 const renewing=ui.renew();ui.close();await renewing;await flush();
 doc.activeElement=null;doc.documentElement=doc.body;
 doc.querySelector=q=>q.includes('#growth-details .gl-editor:not(:empty)')&&editor.childElementCount?editor:null;
 const win={...doc.defaultView,getSelection:()=>null,removeEventListener(){}};
 let replacements=0;
 const update=createCanvasUpdate({doc,win,blocked:()=>false,wake(){},replace(){replacements++;},settle:0});
 assert(panel.hidden);
 update.observe('next');update.observe('next');assert.equal(replacements,0);
 ui.open();await ui.submit();ui.close();await flush();
 assert.equal(ui.receipts.size,1);
 update.observe('next');assert.equal(replacements,1);
 update.close();
});
for(const kind of ['discussion','room']){
 test(kind+' / hidden pending message survives repeated same-seat notices',async()=>{
  const ui=await messageFixture(kind);await ui.submit();ui.close();
  if(kind==='room')ui.state.issue=102;
  await Promise.all([ui.renew(),ui.renew()]);
  assert(ui.panel.hidden&&ui.editor.childElementCount>0);
  assert(ui.input.isConnected);assert.equal(ui.input.value,'仅发送一次');
  assert.deepEqual([ui.input.selectionStart,ui.input.selectionEnd,ui.input.selectionDirection],[1,4,'backward']);
  ui.open();assert.equal(ui.writes.length,1);await ui.submit();
  assert.deepEqual(ui.writes[1],ui.writes[0]);assert.equal(ui.receipts.size,1);
 });
 for(const next of [0,31])test(kind+' / hidden draft is removed on seat '+next,async()=>{
  const ui=await messageFixture(kind);await ui.submit();ui.close();
  ui.state.seat=next;await ui.renew();await flush();
  assert(!ui.input.isConnected);assert.equal(ui.writes.length,1);
 });
}
for(const key of ['issue','revision'])test('an issue discussion must not move to another '+key,async()=>{
 const ui=await messageFixture('discussion');await ui.submit();ui.close();
 ui.state[key]++;await ui.renew();await flush();
 assert(!ui.input.isConnected);assert.equal(ui.writes.length,1);
});

// SQLite commits the new stage and revision before the renderer sees its reply.
async function commitAndEdit(action){
 const ui=await mount(action),release=ui.hold(action==='merge'?'merge':'review');
 const sent=ui.click();await flush();assert.equal(ui.writes.length,1);
 ui.state.revision++;
 ui.state.phase=action==='merge'?'merged':action==='review'?'review':'development';
 ui.task.stage=action==='merge'?'merged':action==='review'?'verified':'returned';
 ui.task[action==='merge'?'mergedBy':'reviewer']=ui.state.seat;
 ui.note.value+='，仅在原单之后续写';ui.note.focus();ui.note.setSelectionRange(3,9,'backward');
 return {ui,finish:async()=>{release();await sent;await flush();}};
}
for(const action of ['review','return','merge']){
 for(const order of ['before','after'])test(action+' / keep edits on the same seat renewed '+order+' the receipt',async()=>{
  const {ui,finish}=await commitAndEdit(action);
  if(order==='after')await finish();
  await ui.notify();
  if(order==='before')await finish();
  for(let i=0;i<2;i++){
   assert(ui.note.isConnected&&ui.button().disabled);
   assert.equal(ui.note.value,evidence+'，仅在原单之后续写');
   assert.equal(ui.doc.activeElement,ui.note);
   assert.deepEqual([ui.note.selectionStart,ui.note.selectionEnd,ui.note.selectionDirection],[3,9,'backward']);
   assert.match(ui.status(),/没有提交/);
   assert.equal(ui.writes.length,1);
   if(!i){ui.show('window',false);ui.show('window',true);await ui.notify();}
  }
  if(action!=='merge')assert.equal(ui.writes[0].evidence,evidence);
 });
 for(const field of ['seat','admin','canMerge','joined','actor','digest','phase','change']){
  test(action+' / post-commit renewal must reject changed '+field,async()=>{
   const {ui,finish}=await commitAndEdit(action),late=ui.hold('inspect');
   await ui.notify();
   if(field==='actor')ui.task[action==='merge'?'mergedBy':'reviewer']=31;
   else if(field==='change')ui.task.change++;
   else ui.state[field]=({seat:31,digest:'b'.repeat(64),phase:'withdrawn'})[field]??false;
   await ui.notify();late();await finish();
   assert(!ui.note.isConnected&&!ui.button());assert.equal(ui.writes.length,1);
  });
 }
}

// A pointer click moves focus from the note to the submit button. Chromium
// keeps the textarea range but cannot copy it while the document body has focus.
async function clickedMerge(){
 const ui=await mount('merge'),release=ui.hold('merge');
 const local=evidence+'，未提交的不同意见';
 ui.note.value=local;ui.note.setSelectionRange(2,7,'backward');
 ui.button().focus();assert.equal(ui.doc.activeElement,ui.button());
 const result=ui.click();await flush();
 assert.equal(ui.writes.length,1);assert(!('evidence' in ui.writes[0]));
 ui.task.stage='merged';ui.task.mergedBy=ui.state.seat;
 ui.state.revision++;ui.state.phase='merged';
 return {ui,local,finish:async()=>{release();await result;await flush();}};
}

// A merge references the existing review. Its payload has no new evidence.
for(const renewal of ['none','before','after']){
 test('merge / preserve a pre-click edit through renewal '+renewal,async()=>{
  const {ui,local,finish}=await clickedMerge();
  if(renewal==='before')await ui.notify();
  await finish();
  if(renewal==='after')await ui.notify();
  assert.equal(ui.writes.length,1);assert(ui.note.isConnected);
  assert(ui.button().disabled);assert.match(ui.status(),/没有提交/);
  assert.equal(ui.note.value,local);
  assert.deepEqual([ui.note.selectionStart,ui.note.selectionEnd,ui.note.selectionDirection],[2,7,'backward']);
  assert(ui.doc.activeElement===ui.note,'the note must be focused for direct copy');
 });
}

test('merge / last renewal restores the note before either late reply arrives',async()=>{
 const {ui,finish}=await clickedMerge(),late=ui.hold('inspect');
 await ui.notify();await ui.notify();
 assert(ui.doc.activeElement===ui.note&&ui.button().disabled);
 assert.deepEqual([ui.note.selectionStart,ui.note.selectionEnd,ui.note.selectionDirection],[2,7,'backward']);
 const next=ui.doc.getElementById('growth-details').querySelector('[data-close]');
 next.focus();late();await finish();
 assert(ui.doc.activeElement===next);assert.equal(ui.writes.length,1);
});
for(const move of ['other','body','close','details','window','document','seat','logout','digest']){
 test('merge / interrupted focus restoration respects '+move,async()=>{
  const {ui,local,finish}=await clickedMerge(),late=ui.hold('inspect');
  await ui.notify();
  const panel=ui.doc.getElementById('growth-details');
  assert(panel.querySelector('footer').contains(ui.doc.activeElement));
  const invalid=['seat','logout','digest'].includes(move);
  let chosen;
  if(move==='other'){
   chosen=ui.doc.createElement('button');ui.doc.body.append(chosen);chosen.focus();
  }else if(move==='close'){chosen=panel.querySelector('[data-close]');chosen.focus();}
  else if(move==='body')ui.doc.activeElement=chosen=ui.doc.body;
  else if(invalid){
   if(move==='digest')ui.state.digest='b'.repeat(64);
   else ui.state.seat=move==='seat'?31:0;
   await ui.notify();
  }else ui.show(move,false);
  late();await flush();await finish();
  assert(ui.doc.activeElement!==ui.note);
  if(chosen)assert(ui.doc.activeElement===chosen);
  if(invalid)assert(!ui.note.isConnected);
  else{
   assert(ui.note.isConnected&&ui.button().disabled);assert.equal(ui.note.value,local);
   assert.deepEqual([ui.note.selectionStart,ui.note.selectionEnd,ui.note.selectionDirection],[2,7,'backward']);
  }
  assert.equal(ui.writes.length,1);
 });
}
for(const at of ['before','during']){
 for(const mutation of ['same','seat','logout','digest','revision','canMerge']){
  test('collapsed review / close '+at+' renewal, '+mutation,async()=>{
   const ui=await mount('review');
   if(at==='before')ui.show('details',false);
   const release=ui.hold('agenda');await ui.notify();
   if(at==='during')ui.show('details',false);
   if(mutation!=='same'){
    const [key,value]=({seat:['seat',47],logout:['seat',0],digest:['digest','d'.repeat(64)],revision:['revision',8],canMerge:['canMerge',false]})[mutation];
    ui.state[key]=value;
   }
   await ui.notify();release();await flush();await flush();
   if(mutation==='same'){
    ui.show('details',true);ui.preserved();
    assert(ui.calls.includes('inspect'));assert(!ui.button().disabled);
   }else assert(!ui.note.isConnected);
   assert.equal(ui.writes.length,0);
  });
 }
}



test('verified task / return sends edited evidence instead of the approved note',async()=>{
 const ui=await mount('merge');
 ui.note.value='需补充端到端复测';
 const editor=ui.doc.getElementById('growth-details').querySelector('.gl-editor');
 const reject=editor.all().find(n=>n.tag==='button'&&n.textContent===labels.return);
 await reject.onclick();await flush();
 assert.equal(ui.writes.length,1);
 const [p]=ui.writes;
 assert.equal(p.action,'review');assert.equal(p.pass,false);
 assert.equal(p.evidence,'需补充端到端复测');assert(!ui.note.isConnected);
});
test('collapsed review / one sign-in rechecks agenda and candidate before reopening',async()=>{
 const ui=await mount('review');
 ui.show('details',false);
 const start=ui.calls.length,release=ui.hold('inspect');
 await ui.notify();
 assert.deepEqual(ui.calls.slice(start),['agenda','inspect']);
 assert(ui.doc.getElementById('growth-details').hidden);
 release();await flush();await flush();
 assert(ui.doc.getElementById('growth-details').hidden);
 ui.show('details',true);ui.preserved();assert.equal(ui.writes.length,0);
});


