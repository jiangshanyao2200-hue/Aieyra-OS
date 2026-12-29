import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {packNetwork,writeStyles,createNeuralRenderer} from './neural-renderer.mjs';
import {spaceLens} from './neural-space.mjs';
import {diagnoseBoard} from './cockpit-board.mjs';

function makeMockCanvas(onOp){
 const listeners=new Map();
 const make=(isOverlay=false)=>{
  const el={
   style:{},dataset:{},width:0,height:0,hidden:false,
   ownerDocument:{createElement:()=>make(true)},
   after(node){this.overlay=node;},
   setAttribute(){},
   getContext:()=>ctx,
   addEventListener:(k,fn)=>listeners.set(k,fn),
   removeEventListener:k=>listeners.delete(k),
   remove(){this.removed=true;},
  };
  const ctx=new Proxy({
   canvas:el,
   arc(x,y,r){onOp?.('arc',{x,y,r,isOverlay});},
   bezierCurveTo(cp1x,cp1y,cp2x,cp2y,x,y){onOp?.('bezier',{cp1x,cp1y,cp2x,cp2y,x,y,isOverlay});},
   roundRect(x,y,w,h){onOp?.('roundRect',{x,y,w,h,isOverlay});},
  },{get:(o,k)=>o[k]??(()=>{})});
  return el;
 };
 return {canvas:make(false),listeners};
}

test('neural-renderer culls offscreen overview batches and bank owner paths at low zoom (< 0.6) and refreshes AABBs on invalidateLayout(true)',()=>{
 const arcs=[],beziers=[];
 const {canvas,listeners}=makeMockCanvas((kind,ev)=>{
  if(kind==='arc'&&!ev.isOverlay)arcs.push(ev);
  if(kind==='bezier'&&!ev.isOverlay)beziers.push(ev);
 });
 const modes=[];
 const renderer=createNeuralRenderer(canvas,ok=>modes.push(ok));
 const nearNode={id:'near',x:120,y:120,radius:14,color:'#6ab6ff',zone:'runtime.core'};
 const farNode={id:'far',x:9500,y:8500,radius:14,color:'#6ab6ff',zone:'dev.aidebug'};
 const nearFile={id:'code:near.mjs',path:'near.mjs',block:'b-near',x:160,y:140,radius:4,color:'#6ab6ff',form:'module',degree:2};
 const farFile={id:'code:far.mjs',path:'far.mjs',block:'b-far',x:9600,y:8600,radius:4,color:'#6ab6ff',form:'module',degree:2};
 const points=new Map([['near',nearNode],['far',farNode]]);
 const buildings=new Map([[nearFile.id,nearFile],[farFile.id,farFile]]);
 const blocks=[
  {id:'b-near',center:{x:150,y:135},owner:nearNode,color:'#6ab6ff',extent:40},
  {id:'b-far',center:{x:9550,y:8550},owner:farNode,color:'#6ab6ff',extent:40},
 ];
 renderer.load(points,[],{codeCity:{buildings,blocks,components:new Map(),edges:[],reuse:[],bridges:[]}});
 assert.deepEqual(modes,[true]);

 const lens=spaceLens(640,380);
 const vp={width:640,height:380,x:0,y:0,scale:0.35,relative:0.35,ratio:1};
 renderer.paint(lens,vp,{});
 assert.equal(arcs.some(a=>a.x===160&&a.y===140),true,'visible low-zoom overview batch must draw');
 assert.equal(arcs.some(a=>a.x===9600&&a.y===8600),false,'offscreen low-zoom overview batch must be culled');
 assert.equal(beziers.some(b=>b.x===150&&b.y===135),true,'visible bank ownerPath must draw');
 assert.equal(beziers.some(b=>b.x===9550&&b.y===8550),false,'offscreen bank ownerPath must be culled');

 // Identical paint call should no-op without incrementing frame counter.
 const frameAfterFirst=canvas.dataset.frame;
 renderer.paint(lens,vp,{});
 assert.equal(canvas.dataset.frame,frameAfterFirst,'identical paint state must skip redraw');

 // Relocate farFile into viewport and verify invalidateLayout(true) refreshes batch AABB and spatial pick grid.
 farFile.x=220;farFile.y=180;
 arcs.length=0;
 renderer.invalidateLayout(true);
 renderer.paint(lens,vp,{});
 assert.equal(arcs.some(a=>a.x===220&&a.y===180),true,'moved file must draw after invalidateLayout(true)');
 assert.equal(renderer.pick({x:220,y:180})?.id,'code:far.mjs','spatial index must pick moved file');

 // Context loss and restore lifecycle.
 let prevented=false;
 listeners.get('contextlost')({preventDefault(){prevented=true;}});
 assert.equal(prevented,true);
 assert.equal(renderer.available,false);
 listeners.get('contextrestored')();
 assert.equal(renderer.available,true);
 assert.deepEqual(modes,[true,false,true]);
 renderer.dispose();
 assert.equal(renderer.available,false);
});

test('writeStyles encodes focus, wireSignal, image-service status, alarms, and district inspection accurately',()=>{
 const a={id:'core.launch',x:100,y:100,radius:14,color:'#6ab6ff',zone:'runtime.core',neighbors:new Set(['core.image-service'])};
 const b={id:'core.image-service',x:260,y:100,radius:14,color:'#6ab6ff',zone:'runtime.core',neighbors:new Set(['core.launch'])};
 const c={id:'hub.map',x:420,y:260,radius:14,color:'#6ab6ff',zone:'dev.aidebug',neighbors:new Set()};
 const f={id:'code:a.mjs',path:'a.mjs',x:120,y:130,radius:4,color:'#94bdec',nodes:['core.launch'],hubZone:'runtime.core',imports:[],consumers:[],named:[],registered:[],source:'a.mjs'};
 const eAlarm={from:'core.launch',to:'core.image-service',state:'fail',path:[a,a,b,b]};
 const eExpired={from:'core.launch',to:'hub.map',state:'expired',cross:true,path:[a,a,c,c]};
 const mesh=packNetwork(new Map([[a.id,a],[b.id,b],[c.id,c]]),[eAlarm,eExpired],{
  codeCity:{buildings:new Map([[f.id,f]]),blocks:[],edges:[],reuse:[],bridges:[]},
 });
 const out=new Float32Array(mesh.items.length*8);

 writeStyles(mesh,out,{
  focus:'core.launch',
  status:'已完成',
  wireSignal:{nodeIds:['hub.map'],state:'fail'},
 });
 const slot=id=>mesh.lookup.get(id)*8;
 // Unrelated node gets wireSignal fail override (hot=1, red channel dominant).
 assert.equal(out[slot('hub.map')+4],1);
 assert.ok(out[slot('hub.map')]>0.9&&out[slot('hub.map')+1]<0.6,'wireSignal fail uses red accent');
 // core.image-service status='已完成' forces mint hot highlight.
 assert.equal(out[slot('core.image-service')+4],1);
 assert.equal(out[slot('core.image-service')+3],1);
 // Alarm edge is dashed and opacity >= 0.64; expired edge is dashed.
 const alarmOff=mesh.lines[0].offset,expiredOff=mesh.lines[1].offset;
 assert.equal(out[alarmOff+7],1,'alarm edge must be dashed');
 assert.ok(out[alarmOff+3]>=0.64);
 assert.equal(out[expiredOff+7],1,'expired edge must be dashed');

 // District inspection boosts sites & sampled edges while preserving non-alarm direction color.
 const sample=new Map([[eExpired,{out:true}]]);
 writeStyles(mesh,out,{
  inspection:{district:true,sites:new Set(['core.launch']),peers:new Set(['core.image-service']),sample},
 });
 assert.equal(out[slot('core.launch')+4],1);
 assert.equal(out[slot('core.launch')+3],1);
 assert.equal(out[slot('core.image-service')+3],Math.fround(0.9));
 assert.equal(out[expiredOff+4],1);
 assert.equal(out[expiredOff+3],Math.fround(0.86));
});

test('cockpit-board diagnoseBoard handles inspect, search, trace, reset, viewport culling, text truncation, and unknown node errors',async()=>{
 const nodes=new Map([
  ['hub.map',{id:'hub.map',label:'中枢主板',target:'center',zone:'dev.aidebug',state:'pass',summary:'主板总览',entry:{file:'中枢/AIDEBUG/map.mjs'}}],
  ['hub.map.extra',{id:'hub.map.extra',label:'主板扩展',target:'center',zone:'dev.aidebug',state:'expired',summary:'扩展视图',entry:{file:'中枢/AIDEBUG/extra.mjs'}}],
  ['core.launch',{id:'core.launch',label:'核心启动',target:'core',zone:'runtime.core',state:'fail',summary:'核心进程',entry:{file:'核心/OS/Core/main.go'}}],
  ['ui.offscreen',{id:'ui.offscreen',label:'屏外节点',target:'ui',zone:'ui.kit',state:'broken',summary:'屏外'}],
  ['ui.clipped',{id:'ui.clipped',label:'裁剪节点',target:'ui',zone:'ui.kit',state:'failed',summary:'裁剪'}],
 ]);
 const positions=new Map([
  ['hub.map',{x:100,y:100}],
  ['hub.map.extra',{x:200,y:150}],
  ['core.launch',{x:300,y:200}],
  ['ui.offscreen',{x:5000,y:5000}],
  ['ui.clipped',{x:120,y:120,clipped:true}],
 ]);
 const state={selected:null,loading:false,signals:{live:true},tracing:null,station:''};
 const calls=[];
 const longText='A'.repeat(9000);
 const card={
  hidden:false,inert:false,
  querySelector(sel){
   if(sel==='.hub-card-name')return {textContent:nodes.get(state.selected)?.label||''};
   if(sel==='#hub-doc-view')return {innerText:'  '+longText+'  '};
   return null;
  },
 };
 const board={
  stage:{get dataset(){return {station:state.station};},getBoundingClientRect:()=>({width:1000,height:600})},
  card,nodes,positions,
  camera:{moving:false,state:{x:0,y:0,scale:1}},
  orbit:{get tracing(){return state.tracing;}},
  metrics:{x:0,y:0,scale:1},
  view:()=>({selected:state.selected,loading:state.loading,signals:state.signals}),
  focus(id){calls.push(['focus',id]);state.selected=id;state.tracing=null;},
  trace(id){calls.push(['trace',id]);state.selected=id;state.tracing={ids:[id,'core.launch']};},
  reset(){calls.push(['reset']);state.selected=null;state.tracing=null;},
  zoneOf:n=>n.zone,
 };

 // 1. Overview inspect counts all attention states while excluding clipped & offscreen from visibleNodes.
 const overview=await diagnoseBoard({action:'inspect'},board);
 assert.equal(overview.mode,'overview');
 assert.equal(overview.totalNodes,5);
 assert.equal(overview.visibleNodes,3);
 assert.equal(overview.visibleRegions,2);
 assert.deepEqual(overview.attention,{failed:2,expired:1,broken:1});
 assert.equal(overview.detail,false);
 assert.equal(overview.detailCard,null);

 // 2. Search prefers exact ID match ('hub.map' over 'hub.map.extra') and truncates includeText at 8192 chars.
 const searched=await diagnoseBoard({action:'search',query:'HUB.MAP',includeText:true},board);
 assert.equal(searched.selected,'hub.map');
 assert.equal(searched.mode,'focus');
 assert.equal(searched.matches.length,2);
 assert.equal(searched.detail,true);
 assert.equal(searched.detailCard.title,'中枢主板');
 assert.equal(searched.detailCard.text.length,8192);

 // 3. Trace switches mode to 'trace' and waits asynchronously until camera stops moving.
 board.camera.moving=true;
 setTimeout(()=>{board.camera.moving=false;},20);
 const traced=await diagnoseBoard({action:'trace',id:'core.launch'},board);
 assert.equal(traced.mode,'trace');
 assert.deepEqual(traced.trace,['core.launch','core.launch']);
 assert.equal(traced.detailCard.text,undefined,'includeText omitted must not return text field');

 // 4. Hidden card reports detail=false even when a node is selected.
 card.hidden=true;
 const hiddenRes=await diagnoseBoard({action:'inspect'},board);
 assert.equal(hiddenRes.detail,false);
 assert.equal(hiddenRes.detailCard,null);
 card.hidden=false;

 // 5. Reset returns to overview; unknown node ID rejects with actionable message.
 const resetRes=await diagnoseBoard({action:'reset'},board);
 assert.equal(resetRes.mode,'overview');
 assert.equal(resetRes.selected,null);
 await assert.rejects(()=>diagnoseBoard({action:'focus',id:'nonexistent.node'},board),/未知主板节点/);
});

function createMiniDom(){
 const makeClassList=el=>({
  add(...names){
   const cur=new Set((el.className||'').split(/\s+/).filter(Boolean));
   for(const n of names)cur.add(n);
   el.className=[...cur].join(' ');
  },
 });
 class El{
  constructor(tag,ownerDocument){
   this.tagName=tag.toUpperCase();this.ownerDocument=ownerDocument;
   this.id='';this.className='';this.dataset={};this.attributes={};this.children=[];
   this._text='';this.hidden=false;this.disabled=false;this.open=false;this.value='';
   this.scrollTop=0;this.listeners=new Map();this.classList=makeClassList(this);
  }
  get textContent(){
   if(this.children.length)return this.children.map(c=>typeof c==='string'?c:c.textContent).join('');
   return this._text;
  }
  set textContent(v){this._text=String(v);this.children=[];}
  set innerHTML(html){
   // Mount minimal structure expected by map-inspector.mjs
   this.children=[];
   const add=(tag,id,parent)=>{const e=this.ownerDocument.createElement(tag);if(id)e.id=id;parent.append(e);return e;};
   const header=add('header','',this);
   add('h1','hub-title',header);add('input','hub-search',header);add('small','hub-build',header);
   const ov=add('div','hub-overview',this);ov.hidden=true;
   add('dl','hub-scores',ov);const rk=add('div','hub-risk',ov);rk.hidden=true;
   add('nav','hub-index',ov);add('article','hub-detail',ov);
   const dlg=add('dialog','hub-dialog',this);
   add('h2','hub-dialog-title',dlg);add('span','hub-file-action',dlg);add('div','hub-file',dlg);
  }
  append(...items){for(const x of items)this.children.push(x);}
  replaceChildren(...items){this.children=[];this.append(...items);}
  setAttribute(k,v){this.attributes[k]=String(v);}
  getAttribute(k){return this.attributes[k]??null;}
  addEventListener(type,fn){
   if(!this.listeners.has(type))this.listeners.set(type,[]);
   this.listeners.get(type).push(fn);
  }
  dispatch(type,ev={}){for(const fn of this.listeners.get(type)||[])fn(ev);}
  focus(){this.ownerDocument.activeElement=this;}
  scrollIntoView(){this.scrolled=true;}
  showModal(){this.open=true;}
  close(){this.open=false;}
  querySelector(sel){
   for(const c of this.children){
    if(typeof c==='string')continue;
    if(sel.startsWith('#')&&c.id===sel.slice(1))return c;
    if(sel.startsWith('.')&&c.className.split(/\s+/).includes(sel.slice(1)))return c;
    if(/^[a-z0-9]+$/i.test(sel)&&c.tagName===sel.toUpperCase())return c;
    const hit=c.querySelector(sel);
    if(hit)return hit;
   }
   return null;
  }
  querySelectorAll(sel,out=[]){
   for(const c of this.children){
    if(typeof c==='string')continue;
    if(sel.startsWith('#')&&c.id===sel.slice(1))out.push(c);
    else if(sel.startsWith('.')&&c.className.split(/\s+/).includes(sel.slice(1)))out.push(c);
    else if(/^[a-z0-9]+$/i.test(sel)&&c.tagName===sel.toUpperCase())out.push(c);
    c.querySelectorAll(sel,out);
   }
   return out;
  }
 }
 const winListeners=new Map();
 const selection={ranges:[],removeAllRanges(){this.ranges=[];},addRange(r){this.ranges.push(r);}};
 const win={
  location:{hash:''},
  history:{
   pushed:[],
   pushState(_s,_t,url){this.pushed.push(url);win.location.hash=url;},
  },
  matchMedia:()=>({matches:false}),
  getSelection(){return selection;},
  navigator:{clipboard:{writeText:async()=>{throw new Error('denied');}}},
  addEventListener(type,fn){
   if(!winListeners.has(type))winListeners.set(type,[]);
   winListeners.get(type).push(fn);
  },
  dispatch(type,ev={}){for(const fn of winListeners.get(type)||[])fn(ev);},
 };
 const doc={
  defaultView:win,
  activeElement:null,
  _byId:new Map(),
  createElement(tag){return new El(tag,doc);},
  getElementById(id){return this._byId.get(id)||null;},
  createRange(){return {node:null,selectNodeContents(n){this.node=n;}};},
  getSelection(){return selection;},
 };
 return {doc,win,selection};
}

test('map-inspector mounts standalone payload, selects failing risk node, filters search, opens snippet dialog, handles Escape and popstate',async()=>{
 const src=readFileSync(new URL('./map-inspector.mjs',import.meta.url),'utf8');
 const {doc,win,selection}=createMiniDom();
 const root=doc.createElement('main');root.id='aidebug-standalone';
 const dataScript=doc.createElement('script');dataScript.id='aidebug-data';
 const payload={
  root:'D:\\Projects\\Aieyra OS',
  build:{build_id:'abcdef1234567890',built_at:'2026-12-26T20:00:00Z'},
  editions:[{id:'research',title:'研究版',product:'Aieyra OS'}],
  ratings:[{label:'实窗验证',score:92,decided:11,applicable:12},{label:'待评项',score:null,decided:0,applicable:3}],
  risks:[{id:'chk.fail',status:'fail',risk:'blocking',detail:'断言失败'}],
  problems:[],evidenceErrors:[],unresolved:[{from:'a.mjs',line:10,to:'missing.mjs'}],notes:[],
  nodes:{
   'core.launch':{id:'core.launch',label:'核心启动',target:'core',module:'core',moduleTitle:'Core',editions:['research'],
    source:{file:'核心/OS/Core/main.go',line:12,url:'file:///main.go'},checks:['chk.fail']},
   'topbar.account':{id:'topbar.account',label:'账号入口',target:'desktop',module:'topbar',moduleTitle:'顶栏',editions:['research'],
    source:{file:'核心/OS/Desktop/topbar.mjs',line:8,url:'file:///topbar.mjs'},checks:['chk.ok']},
  },
  nodeRatings:{'core.launch':[{label:'核心',score:80,decided:4,applicable:5}]},
  edges:[{from:'topbar.account',to:'core.launch',binding:'IPC',status:'pass',source:{file:'核心/OS/Desktop/topbar.mjs',line:9,url:'file:///topbar.mjs'},scenes:['core.boot']}],
  impact:{'core.launch':{direct:[{source:{file:'核心/OS/Desktop/topbar.mjs',line:9,url:'file:///topbar.mjs'},reachable:true}],activeEntries:['main.js']}},
  go:{packages:[{id:'core',files:['核心/OS/Core/main.go'],imports:[]},{id:'cli',files:['核心/OS/Core/cli.go'],imports:['core']}]},
  snippets:{'核心/OS/Core/main.go:12':{start:11,lines:['package main','func main() {}','// end']}},
  rows:[
   {id:'chk.ok',status:'pass',risk:'low',scene:'core.boot',source:{file:'s.mjs',line:1,url:'file:///s.mjs'},captures:[]},
   {id:'chk.fail',status:'fail',risk:'blocking',scene:'core.boot',detail:'boom',basis:'static',
    source:{file:'f.mjs',line:2,url:'file:///f.mjs'},run:'r1',observation:'obs.json',actions:[1,3],trace:'trace.json',captures:[{url:'cap1.png'}]},
  ],
  runs:[{id:'r1',scene:'core.boot',finished:'2026-12-26T20:01:00Z',build:{build_id:'abcdef1234567890'},fault:true,firstBreak:'chk.fail',
   observation:'obs.json',trace:'trace.json',reasons:['预期故障'],checks:[{id:'chk.fail',actions:[1,1],detail:'fault'}]}],
 };
 dataScript.textContent=JSON.stringify(payload);
 doc._byId.set('aidebug-standalone',root);
 doc._byId.set('aidebug-data',dataScript);

 vm.runInNewContext(src,{document:doc,globalThis:{document:doc},JSON,Date,Map,Set,Object,Array,String,Number,Boolean});

 assert.equal(root.querySelector('#hub-overview').hidden,false);
 assert.equal(root.querySelector('#hub-build').textContent,'构建 abcdef123456');
 // Automatically picks the failing risk node ('core.launch') on initial paint.
 assert.equal(root.querySelector('#hub-detail').querySelector('h2').textContent,'核心启动');
 // Risk panel is visible and open because failed.length > 0.
 const riskEl=root.querySelector('#hub-risk');
 assert.equal(riskEl.hidden,false);
 assert.equal(riskEl.querySelector('details').open,true);
 // Evidence rows sorted with fail before pass.
 const rows=root.querySelector('#hub-detail').querySelectorAll('.hub-row').filter(r=>r.dataset.check);
 assert.deepEqual(rows.map(r=>r.dataset.check),['chk.fail','chk.ok']);

 // Click source snippet link -> opens modal dialog with line 12 marked here='true'.
 const snippetBtn=root.querySelector('#hub-detail').querySelectorAll('.hub-link').find(b=>b.textContent==='核心/OS/Core/main.go:12');
 assert.ok(snippetBtn);
 snippetBtn.onclick();
 const dialog=root.querySelector('#hub-dialog');
 assert.equal(dialog.open,true);
 const lines=root.querySelector('#hub-file').querySelectorAll('.hub-line');
 assert.equal(lines.length,3);
 assert.equal(lines[1].dataset.here,'true');
 // Escape during IME composition must NOT close; plain Escape closes dialog.
 dialog.dispatch('keydown',{key:'Escape',isComposing:true,preventDefault(){},stopPropagation(){}});
 assert.equal(dialog.open,true);
 dialog.dispatch('keydown',{key:'Escape',isComposing:false,preventDefault(){},stopPropagation(){}});
 assert.equal(dialog.open,false);

 // Copy replay command falls back to Range selection when clipboard rejects.
 const copyBtn=root.querySelector('#hub-detail').querySelectorAll('button').find(b=>b.textContent==='复制命令');
 assert.ok(copyBtn);
 await copyBtn.onclick();
 assert.equal(selection.ranges.length,1);

 // Search filtering + Enter selects matching node and pushes hash.
 const search=root.querySelector('#hub-search');
 search.value='账号';
 search.oninput();
 assert.equal(root.querySelector('#hub-index').querySelectorAll('button').length,1);
 search.onkeydown({key:'Enter'});
 assert.equal(root.querySelector('#hub-detail').querySelector('h2').textContent,'账号入口');
 assert.deepEqual(win.history.pushed,['#topbar.account']);

 // Empty search miss renders quiet empty message.
 search.value='definitely-no-match-xyz';
 search.oninput();
 assert.match(root.querySelector('#hub-index').textContent,/没有匹配节点/);

 // Popstate with unknown hash restores initial selected node ('core.launch').
 win.location.hash='#unknown.id';
 win.dispatch('popstate');
 assert.equal(root.querySelector('#hub-detail').querySelector('h2').textContent,'核心启动');
});
