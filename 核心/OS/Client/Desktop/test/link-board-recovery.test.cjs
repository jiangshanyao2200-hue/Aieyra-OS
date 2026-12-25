'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const modulePath='../../../Program/official/link/product/office/web/project-board.mjs';
const settle=()=>new Promise(resolve=>setImmediate(resolve));

// Exercise the actual panel controller and feed using a small, local DOM.
// Selection, open details and the scroll offset survive only if the view does.
class Element {
  constructor(tag){this.tag=tag;this.dataset={};this.children=[];this.style={setProperty(){}};this.scrollTop=0;}
  append(...nodes){for(const node of nodes)this.children.push(...(node.tag==='fragment'?node.children:[node]));}
  replaceChildren(...nodes){
    this.children=[];this.append(...nodes);
    if(this.tag==='share-project')this.value=this.children[0]?.value||'';
  }
  set textContent(v){this.replaceChildren(String(v));}
  get textContent(){return this.children.map(n=>typeof n==='string'?n:n.textContent).join(' ');}
  querySelectorAll(selector){
    assert.equal(selector,'details[data-feed][open]');
    return this.children.filter(n=>n.tag==='details'&&n.dataset.feed&&n.open);
  }
  matches(selector){return selector===':popover-open'&&this.open;}
  setAttribute(){}
  addEventListener(){}
}
async function fixture(t){
  const {setupProjectBoard}=await import(modulePath);
  const nodes={};
  const byId=id=>nodes[id]??=new Element(id);
  const shims={
    document:{getElementById:byId,createElement:tag=>new Element(tag),createDocumentFragment:()=>new Element('fragment')},
    window:{addEventListener(){}},Option:class extends Element {constructor(text,value){super('option');this.textContent=text;this.value=value;}},
  };
  for(const [name,value] of Object.entries(shims)){
    const before=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    t.after(()=>before?Object.defineProperty(globalThis,name,before):delete globalThis[name]);
  }
  const live={office_id:'a',projects:[{id:'os',name:'默认项目'},{id:'qa',name:'核验项目'}]};
  const state={live,source:live,calls:0,mode:'ok'};
  async function read(url,options){
    if(url==='/api/office/guide')return {project_board:true};
    const project=url.split('=')[1];
    const mode=state.mode;
    state.calls++;
    if(mode==='slow'){
      state.signal=options?.signal;
      await new Promise(resolve=>state.release=resolve);
    }
    if(typeof mode==='number')throw Object.assign(Error('simulated'),{status:mode});
    if(mode==='incomplete')return {project,stations:[null]};
    const title=mode==='slow'?'迟到的回执':project==='qa'?'核验单':'默认单';
    return {project:mode==='mismatch'?'other':project,
      stations:[{actor:'a',name:'测试席',state:'running',reported:true,reported_task:'job',reported_at:Date.now(),transport:'connected',brief:'本轮简报'}],
      task_claims:[{actor:'a',name:'测试席',task:'job',status:'doing',brief:title,paths:['file.mjs']}]};
  }
  const board=setupProjectBoard({read,source:()=>state.source,visible:()=>true});
  board.track(live);
  byId('station-board').open=true;
  const select=byId('share-project'),list=byId('share-list'),banner=byId('share-banner');
  await board.refresh();
  select.value='qa';select.onchange();await settle();
  const row=()=>list.children.find(n=>n.dataset?.feed==='task:job');
  assert.match(row().textContent,/核验单/);
  row().open=true;list.scrollTop=79;
  return {state,board,select,list,banner,row,summary:byId('share-summary'),
    text:()=>['share-summary','share-members','share-list','share-presence'].map(id=>byId(id).textContent).join(' ')};
}

test('canvas loss cancels a late board read and restores the same selected project',async t=>{
  const {state,board,select,list,banner,row,text}=await fixture(t);
  state.mode='slow';
  const late=board.refresh();
  assert.ok(state.release);
  state.source=null;board.track(null);
  state.release();await late;
  const calls=state.calls;
  for(let i=0;i<2;i++)await board.refresh();
  assert.equal(state.calls,calls);
  assert.equal(select.value,'qa');
  assert.equal(select.disabled,true);
  assert.equal(state.signal.aborted,true);
  assert.equal(row().open,true);
  assert.equal(list.scrollTop,79);
  assert.match(banner.textContent,/项目动态未更新.*\d\d:\d\d/);
  assert.match(text(),/核验单/);
  assert.doesNotMatch(text(),/正在推进|工作中|本轮简报|迟到的回执/);
  state.mode='ok';state.source=state.live;board.track(state.live);await settle();
  assert.equal(select.value,'qa');
  assert.equal(select.disabled,false);
  assert.equal(row().open,true);
  assert.equal(list.scrollTop,79);
  assert.match(text(),/正在推进/);
  assert.equal(banner.hidden,true);
});

test('a board-only outage does not declare a station lost, working or idle',async t=>{
  const {state,board,select,banner,text}=await fixture(t);
  for(const mode of [503,'incomplete']){
    state.mode=mode;await board.refresh();
    assert.equal(select.value,'qa');
    assert.match(banner.textContent,/项目动态未更新.*\d\d:\d\d/);
    assert.match(text(),/核验单/);
    assert.doesNotMatch(text(),/失联|正在推进|工作中|本轮简报|待命/);
  }
});

test('an access refusal or mismatched project retires its cached public view',async t=>{
  const {state,board,text}=await fixture(t);
  for(const mode of [401,403,404,410,'mismatch']){
    state.mode='ok';await board.refresh();assert.match(text(),/核验单/);
    state.mode=mode;await board.refresh();assert.doesNotMatch(text(),/核验单|测试席|本轮简报/);
    state.mode=503;await board.refresh();assert.doesNotMatch(text(),/核验单|测试席|本轮简报/);
  }
});

test('removed projects and another office invalidate outstanding responses',async t=>{
  const {state,board,text,select}=await fixture(t);
  state.mode='slow';const pending=board.refresh();
  state.mode='ok';state.source={...state.live,projects:[state.live.projects[0]]};
  board.track(state.source);
  state.release();await pending;await settle();
  assert.doesNotMatch(text(),/迟到的回执|核验单/);
  assert.equal(select.value,'os');
  assert.match(text(),/默认单/);
  state.mode=503;state.source={...state.live,office_id:'b'};
  board.track(state.source);await settle();
  assert.doesNotMatch(text(),/默认单|核验单|测试席/);
});

