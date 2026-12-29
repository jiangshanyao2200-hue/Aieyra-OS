import assert from 'node:assert/strict';
import test from 'node:test';
import {createGrowthRoom} from '../../核心/OS/Program/contacts/growth-room.mjs';

function makeRoomDOM(){
 const timers=new Map();
 const observers=new Set();
 const docListeners=new Map();
 let nextId=1;

 class FakeStyle{
  constructor(){this._props=new Map();}
  setProperty(k,v){this._props.set(k,String(v));}
  getPropertyValue(k){return this._props.get(k)||'';}
  removeProperty(k){this._props.delete(k);}
 }

 class FakeEl{
  constructor(tag,doc){
   this.tagName=tag.toUpperCase();
   this.nodeType=1;
   this.ownerDocument=doc;
   this.children=[];
   this.parentNode=null;
   this.dataset={};
   this.attrs=new Map();
   this.listeners=new Map();
   this.style=new FakeStyle();
   this._className='';
   this.hidden=false;
   this.disabled=false;
   this.readOnly=false;
   this.inert=false;
   this.value='';
   this.textContent='';
   this.scrollTop=0;
   this.scrollHeight=120;
   this.clientHeight=120;
   this.selectionStart=0;
   this.selectionEnd=0;
   this.selectionDirection='none';
   this.classList={
    add:(...cs)=>{const s=new Set(this._className.split(/\s+/).filter(Boolean));for(const c of cs)if(c)s.add(c);this._className=[...s].join(' ');},
    remove:(...cs)=>{const s=new Set(this._className.split(/\s+/).filter(Boolean));for(const c of cs)s.delete(c);this._className=[...s].join(' ');},
    toggle:(c,force)=>{const on=force===undefined?!this.classList.contains(c):!!force;if(on)this.classList.add(c);else this.classList.remove(c);return on;},
    contains:c=>this._className.split(/\s+/).includes(c),
   };
  }
  get childNodes(){return this.children;}
  get className(){return this._className;}
  set className(v){this._className=String(v||'');}
  get firstChild(){return this.children[0]||null;}
  get nextSibling(){if(!this.parentNode)return null;const i=this.parentNode.children.indexOf(this);return i>=0?this.parentNode.children[i+1]||null:null;}
  get innerHTML(){return '';}
  set innerHTML(html){
   // Parse the exact static room template created by createGrowthRoom so all querySelectors find real nodes.
   this.children=[];
   if(String(html).includes('gr-stage')){
    const add=(parent,tag,cls='',attrs={})=>{
     const el=new FakeEl(tag,this.ownerDocument);
     if(cls)el.className=cls;
     for(const [k,v] of Object.entries(attrs)){el.setAttribute(k,v);if(k==='id')el.id=v;}
     parent.append(el);
     return el;
    };
    const header=add(this,'header','gv-head gr-head');
    add(header,'button','gv-icon gr-back',{'data-close':''});
    const titleWrap=add(header,'div','gv-title');add(titleWrap,'h2');
    add(header,'button','gv-icon',{'data-members':''});
    const stage=add(this,'div','gr-stage');
    const main=add(stage,'div','gr-main');
    const empty=add(main,'div','gr-empty');
    add(empty,'span');
    const login=add(empty,'button','gr-login-btn',{'data-login':''});login.hidden=true;
    const retry=add(empty,'button','gr-retry',{'data-retry':''});retry.hidden=true;
    const scroll=add(main,'main','gv-scroll chat-viewport soft-scroll gr-scroll');
    const hist=add(scroll,'button','gr-history quiet');hist.hidden=true;
    add(scroll,'div','shared-chat-messages gr-messages');
    add(main,'small','gr-error');
    const conflict=add(main,'div','gr-conflict');conflict.hidden=true;
    add(conflict,'span');
    add(conflict,'button','',{'data-keep':''});
    add(conflict,'button','',{'data-restore':''});
    const form=add(main,'form','gv-composer');form.hidden=true;
    add(form,'textarea');
    const send=add(form,'button','gv-send');send.disabled=true;
    const dismiss=add(stage,'div','gr-dismiss');dismiss.hidden=true;
    const drawer=add(stage,'aside','gv-station gr-drawer',{id:'growth-members'});drawer.hidden=true;
    const dHead=add(drawer,'header');
    add(dHead,'h3','gr-drawer-title');
    add(dHead,'small','gr-drawer-sub');
    add(dHead,'button','gv-icon',{'data-drawer-close':''});
    const dBody=add(drawer,'div','gv-station-body soft-scroll gr-directory');
    add(dBody,'div','gr-members');
    const more=add(dBody,'button','gr-history quiet',{'data-more':''});more.hidden=true;
   }
  }
  append(...nodes){
   for(const n of nodes){
    if(n==null)continue;
    if(typeof n==='string'){this.textContent+=n;continue;}
    if(n.parentNode)n.remove();
    n.parentNode=this;
    this.children.push(n);
   }
  }
  insertBefore(n,ref){
   if(n.parentNode)n.remove();
   n.parentNode=this;
   const idx=ref?this.children.indexOf(ref):-1;
   if(idx<0)this.children.push(n);else this.children.splice(idx,0,n);
   return n;
  }
  replaceChildren(...nodes){for(const c of this.children)c.parentNode=null;this.children=[];this.append(...nodes);}
  remove(){if(!this.parentNode)return;this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}
  setAttribute(k,v){this.attrs.set(k,String(v));if(k==='id')this.id=String(v);}
  getAttribute(k){return this.attrs.get(k)??null;}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
  removeEventListener(type,fn){this.listeners.set(type,(this.listeners.get(type)||[]).filter(x=>x!==fn));}
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  querySelectorAll(sel){
   const out=[];
   const match=(el,s)=>{
    if(s.startsWith('#'))return el.id===s.slice(1);
    if(s.startsWith('.'))return el.classList.contains(s.slice(1));
    if(s.startsWith('['))return el.attrs.has(s.slice(1,-1).split('=')[0]);
    return el.tagName===s.toUpperCase();
   };
   const walk=node=>{for(const c of node.children){if(match(c,sel))out.push(c);walk(c);}};
   walk(this);
   return out;
  }
  focus(){this.ownerDocument.activeElement=this;}
  setSelectionRange(a,b,d){this.selectionStart=a;this.selectionEnd=b;this.selectionDirection=d||'none';}
  requestSubmit(){this.onsubmit?.({preventDefault(){}});}
  insertAdjacentHTML(){}
  insertAdjacentElement(pos,el){this.append(el);return el;}
  getBoundingClientRect(){return {left:0,top:0,width:400,height:300,right:400,bottom:300};}
  scrollIntoView(){}
  animate(){return {cancel(){},finished:Promise.resolve()};}
 }

 class FakeObserver{
  constructor(){observers.add(this);}
  observe(){}
  disconnect(){observers.delete(this);}
 }

 const winListeners=new Map();
 const win={
  ResizeObserver:FakeObserver,
  MutationObserver:FakeObserver,
  matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}}),
  getComputedStyle:()=>({getPropertyValue:()=>''}),
  addEventListener(type,fn){if(!winListeners.has(type))winListeners.set(type,[]);winListeners.get(type).push(fn);},
  removeEventListener(type,fn){winListeners.set(type,(winListeners.get(type)||[]).filter(x=>x!==fn));},
  setTimeout(cb,ms){const id=nextId++;timers.set(id,{cb,ms});return id;},
  clearTimeout(id){timers.delete(id);},
  requestAnimationFrame(cb){const id=nextId++;timers.set(id,{cb,ms:16});return id;},
  cancelAnimationFrame(id){timers.delete(id);},
  queueMicrotask(cb){globalThis.queueMicrotask(cb);},
  innerWidth:1280,
  innerHeight:800,
 };
 const doc={
  defaultView:win,
  hidden:false,
  createElement(tag){return new FakeEl(tag,doc);},
  createElementNS(ns,tag){const el=new FakeEl(tag,doc);el.namespaceURI=ns;return el;},
  createTextNode(text){const n=new FakeEl('#text',doc);n.nodeType=3;n.textContent=String(text??'');return n;},
  createDocumentFragment(){return new FakeEl('fragment',doc);},
  getElementById(){return null;},
  addEventListener(type,fn){if(!docListeners.has(type))docListeners.set(type,[]);docListeners.get(type).push(fn);},
  removeEventListener(type,fn){docListeners.set(type,(docListeners.get(type)||[]).filter(x=>x!==fn));},
 };
 doc.documentElement=new FakeEl('html',doc);
 doc.body=new FakeEl('body',doc);
 doc.activeElement=doc.body;
 win.document=doc;
 return {doc,win,timers,observers,docListeners};
}

const flush=()=>new Promise(r=>setTimeout(r,20));

test('createGrowthRoom handles live load, draft coalescing, ROOM_DRAFT_CONFLICT recovery, peer sending lock, seat switch and clean teardown',async()=>{
 const {doc,win,timers,observers,docListeners}=makeRoomDOM();
 const prevWin=globalThis.window,prevDoc=globalThis.document;
 globalThis.window=win;globalThis.document=doc;

 let growthChangedCb=null;
 let serverDraft={text:'',revision:1,sending:false};
 let draftSession='sess-1';
 let currentSeat=7;
 const saveCalls=[];
 let forceNextSaveError=null;
 const roomStates=[];

 const api={
  onGrowthChanged(cb){growthChangedCb=cb;return ()=>{growthChangedCb=null;};},
  async growthRoom(payload){
   if(payload.action==='room'){
    return {
     ok:true,seat:currentSeat,draftSession,draft:{...serverDraft},more:false,unchanged:false,
     messages:[{id:10,seat:7,name:'青禾',voice:'owner',kind:'message',content:'第一条共创消息',at:1760000000000,updated:1}],
    };
   }
   if(payload.action==='people'){
    return {ok:true,seat:currentSeat,more:false,seats:[{id:7,name:'青禾',updated:1}]};
   }
   if(payload.action==='draft_save'){
    saveCalls.push({...payload});
    if(forceNextSaveError){
     const err=forceNextSaveError;forceNextSaveError=null;
     return err;
    }
    serverDraft={text:payload.text,revision:payload.revision+1,sending:false};
    return {ok:true,draft:{...serverDraft}};
   }
   if(payload.action==='draft_session'){
    return {ok:true,draftSession};
   }
   if(payload.action==='discuss'){
    if(forceNextSaveError){
     const err=forceNextSaveError;forceNextSaveError=null;
     return err;
    }
    serverDraft={text:'',revision:payload.revision+1,sending:false};
    return {ok:true,draft:{...serverDraft}};
   }
   return {ok:true};
  },
 };

 try{
  const room=createGrowthRoom(api,doc,{onRoomState:s=>roomStates.push(s)});
  room.open();
  await flush();

  const page=doc.body.querySelector('#growth-room-view');
  const input=page.querySelector('textarea');
  const send=page.querySelector('.gv-send');
  const conflictBar=page.querySelector('.gr-conflict');
  const keepBtn=page.querySelector('[data-keep]');
  const restoreBtn=page.querySelector('[data-restore]');

  assert.equal(page.dataset.roomState,'live');
  assert.ok(roomStates.includes('live'));
  assert.equal(send.disabled,true,'empty composer keeps send disabled');

  // 1) Typing coalesces into monotonic revision draft_save.
  input.value='草稿第一版';
  input.oninput();
  await room.flushDraft();
  assert.equal(saveCalls.length,1);
  assert.equal(saveCalls[0].revision,1);
  assert.equal(serverDraft.revision,2);
  assert.equal(send.disabled,false);

  // 2) ROOM_DRAFT_CONFLICT shows conflict bar and disables send until resolved.
  forceNextSaveError={ok:false,code:'ROOM_DRAFT_CONFLICT',draft:{text:'另一窗口草稿',revision:5,sending:false}};
  input.value='本地并发修改';
  input.oninput();
  await flush();
  assert.equal(conflictBar.hidden,false,'conflict bar must become visible on ROOM_DRAFT_CONFLICT');
  assert.equal(send.disabled,true,'send must be disabled while conflict is unresolved');
  await assert.rejects(()=>room.flushDraft(),err=>err.code==='ROOM_DRAFT_CONFLICT');

  // Clicking data-keep adopts peer revision (5) and persists local text onto revision 6.
  keepBtn.onclick();
  await room.flushDraft();
  assert.equal(conflictBar.hidden,true);
  assert.equal(serverDraft.text,'本地并发修改');
  assert.equal(serverDraft.revision,6);

  // 3) Clicking data-restore adopts peer draft text and clears conflict.
  forceNextSaveError={ok:false,code:'ROOM_DRAFT_CONFLICT',draft:{text:'采用远端版本',revision:9,sending:false}};
  input.value='会被覆盖的编辑';
  input.oninput();
  await flush();
  assert.equal(conflictBar.hidden,false);
  restoreBtn.onclick();
  assert.equal(conflictBar.hidden,true);
  assert.equal(input.value,'采用远端版本');

  // 4) Peer sending lock on matching revision (!dirty) locks composer readOnly without false conflict.
  forceNextSaveError={ok:false,code:'ROOM_DRAFT_CONFLICT',draft:{text:'采用远端版本',revision:9,sending:true}};
  const form=page.querySelector('.gv-composer');
  form.requestSubmit();
  await flush();
  assert.equal(conflictBar.hidden,true,'peer lock on identical clean revision must not show conflict bar');
  assert.equal(input.readOnly,true,'peer sending lock must set composer readOnly');
  // Clear peer lock via a clean room reload.
  serverDraft={text:'采用远端版本',revision:10,sending:false};
  growthChangedCb();
  await flush();
  assert.equal(input.readOnly,false);

  // 5) onGrowthChanged seat/session refresh preserves unsaved local edit when server draft diverges.
  forceNextSaveError={ok:false,error:'temporary network drop'};
  input.value='切窗未保存内容';
  input.oninput();
  await flush();
  serverDraft={text:'服务端更新后的内容',revision:12,sending:false};
  growthChangedCb();
  await flush();
  assert.equal(conflictBar.hidden,false,'reloaded divergent draft must preserve unsaved local edit as conflict');
  assert.equal(input.value,'切窗未保存内容');

  // 6) destroy() cleanly disconnects all observers, removes doc listeners, and clears timers.
  room.destroy();
  assert.equal(room.isOpen,false);
  assert.equal(observers.size,0,'destroy must disconnect ResizeObserver and MutationObserver');
  assert.equal(timers.size,0,'destroy must clear all pending poll timers');
  assert.equal(growthChangedCb,null,'destroy must unsubscribe onGrowthChanged');
  for(const [ev,list] of docListeners){
   assert.equal(list.length,0,`destroy leaked document listener for ${ev}`);
  }
 }finally{
  globalThis.window=prevWin;
  globalThis.document=prevDoc;
 }
});
