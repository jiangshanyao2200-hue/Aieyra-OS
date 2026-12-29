'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const modulePath='../../../Program/official/link/product/office/web/project-board.mjs';
const settle=()=>new Promise(resolve=>setImmediate(resolve));

// Exercise the actual panel controller and feed using a small, local DOM.
// Use the same public projections and tab controls as the application.
class Element {
  constructor(tag){this.tag=tag;this.dataset={};this.children=[];this.style={setProperty(){}};this.scrollTop=0;}
  append(...nodes){for(const node of nodes)this.children.push(...(node.tag==='fragment'?node.children:[node]));}
  replaceChildren(...nodes){
    this.children=[];this.append(...nodes);
    if(this.tag==='share-project')this.value=this.children[0]?.value||'';
  }
  set textContent(v){this.replaceChildren(String(v));}
  get textContent(){return this.children.map(n=>typeof n==='string'?n:n.textContent).join(' ');}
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
      events:[{actor:'a',seq:1,action:'begin',brief:'旧认领'},
        {actor:'a',seq:2,action:'finish',brief:'已交回旧文件',at:Date.now(),paths:['old.mjs'],private_body:'私信'}],
      task_claims:[{actor:'a',name:'测试席',task:'job',status:'doing',brief:title,paths:['file.mjs']}]};
  }
  const board=setupProjectBoard({read,source:()=>state.source,visible:()=>!state.hidden});
  board.track(live);
  byId('station-board').open=true;
  const select=byId('share-project'),list=byId('share-list'),banner=byId('share-banner');
  await board.refresh();
  select.value='qa';select.onchange();await settle();
  const row=()=>list.children.find(n=>n.dataset?.feed==='task:job');
  assert.match(row().textContent,/核验单/);
  list.scrollTop=79;
  return {state,board,select,list,banner,row,byId,
    text:()=>list.textContent+' '+byId('collaboration-inbox').textContent};
}

test('feed and inbox show public read-only activities with separate scroll positions',async t=>{
  const {state,board,list,row,byId,text}=await fixture(t);
  const inbox=byId('collaboration-inbox');
  const active=row();
  assert.equal(active.tag,'article');
  assert.equal(active.dataset.kind,'working');
  assert.equal(active.children[0].dataset.icon,'radio');
  assert.equal(active.textContent.trim(),'测试席 核验单');
  assert.deepEqual(list.children.filter(n=>n.dataset.section==='history').map(n=>n.dataset.kind),['released','owned']);
  const calls=state.calls;
  byId('inbox-view').onclick();
  assert.equal(list.hidden,true);
  assert.equal(inbox.hidden,false);
  assert.deepEqual(inbox.children.map(n=>n.dataset.kind),['owned','released']);
  assert.match(inbox.textContent,/测试席.*file\.mjs.*已释放.*old\.mjs/);
  assert.doesNotMatch(text(),/私信|来源|最后确认步骤|工位工作中|请重新|仅显示|刚刚|\d\d:\d\d/);
  assert.equal(state.calls,calls);
  inbox.scrollTop=35;
  byId('feed-view').onclick();
  await board.refresh();
  assert.equal(row(),active,'new report time alone does not rebuild the visible list');
  assert.equal(list.hidden,false);
  assert.equal(inbox.hidden,true);
  assert.equal(list.scrollTop,79);
  byId('inbox-view').onclick();
  assert.equal(inbox.scrollTop,35);
  state.mode=403;
  await board.refresh();
  assert.doesNotMatch(text(),/核验单|测试席|file\.mjs|old\.mjs/);
});

test('latest issue follow-up appears once while earlier notes and current conflicts stay visible',async()=>{
  const {buildProjectFeed,feedActivity}=await import('../../../Program/official/link/product/office/web/project-feed.mjs');
  const old={actor:'a',name:'甲',seq:2,action:'note',ref:1,brief:'第一次核对'};
  const latest={...old,seq:3,brief:'复查布局'};
  const feed=buildProjectFeed({project:'os',data:{
    stations:[{name:'甲',actor:'a',traffic:{unread:2}}],
    issues:[{seq:1,brief:'检查工位',latest_note:latest}],events:[old,latest],
    task_claims:[{actor:'a',task:'t',status:'blocked',brief:'验证交接'}]
  }});
  const rows=feed.items.map(feedActivity);
  assert.equal(rows.filter(r=>r.text==='复查布局').length,1);
  assert.equal(rows.find(r=>r.id==='event:2').text,'第一次核对');
  assert.match(rows.find(r=>r.id==='task:t').text,/受阻.*验证交接/);
  assert.equal(rows.find(r=>r.id==='station:a').kind,'mail');
  assert.equal(feed.latestSeq,3);
});

test('hiding an open panel aborts the request and parks polling until it is visible',async t=>{
  const {state,board,select,list,text,byId}=await fixture(t);
  const timers=new Set();
  t.mock.method(globalThis,'setInterval',(fn,ms)=>{
    assert.equal(ms,3000);
    timers.add(fn);return fn;
  });
  t.mock.method(globalThis,'clearInterval',id=>timers.delete(id));
  state.mode='slow';
  board.syncVisibility();
  assert.equal(timers.size,1);
  assert.ok(state.release);
  const before=state.calls;
  state.hidden=true;
  board.syncVisibility();
  assert.equal(timers.size,0);
  assert.equal(state.signal.aborted,true);
  state.release();await settle();
  assert.doesNotMatch(text(),/迟到的回执/);
  assert.equal(state.calls,before);
  state.mode='ok';state.hidden=false;
  board.syncVisibility();await settle();
  assert.equal(timers.size,1);
  assert.equal(state.calls,before+1);
  assert.equal(select.value,'qa');
  assert.equal(list.scrollTop,79);
  byId('station-board').open=false;
  board.syncVisibility();
  assert.equal(timers.size,0);
});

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
  assert.notEqual(row().dataset.kind,'working');
  assert.equal(list.scrollTop,79);
  assert.match(banner.textContent,/显示上次记录/);
  assert.match(text(),/核验单/);
  assert.doesNotMatch(text(),/正在推进|工作中|本轮简报|迟到的回执/);
  state.mode='ok';state.source=state.live;board.track(state.live);await settle();
  assert.equal(select.value,'qa');
  assert.equal(select.disabled,false);
  assert.equal(row().dataset.kind,'working');
  assert.equal(list.scrollTop,79);
  assert.match(text(),/核验单/);
  assert.equal(banner.hidden,true);
});

test('a board-only outage does not declare a station lost, working or idle',async t=>{
  const {state,board,select,banner,text,row}=await fixture(t);
  for(const mode of [503,'incomplete']){
    state.mode=mode;await board.refresh();
    assert.equal(select.value,'qa');
    assert.match(banner.textContent,/显示上次记录/);
    assert.notEqual(row().dataset.kind,'working');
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

