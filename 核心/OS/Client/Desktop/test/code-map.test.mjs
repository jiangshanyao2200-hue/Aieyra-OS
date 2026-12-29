import test from 'node:test';
import assert from 'node:assert/strict';
import {mapLayout,paintMap,inspectMap,receiptKey,indexState} from '../../../Program/code/project-map.mjs';

import {canvasData} from '../../../Program/code/activity-flow.mjs';

function mockWorld(){
  const node=()=>({dataset:{},style:{},children:[],set textContent(s){this.text=String(s);},get textContent(){return this.text;},setAttribute(){},append(...list){this.children.push(...list);},
    replaceChildren(...list){this.children=list;}});
  const world=node();
  world.ownerDocument={createDocumentFragment:node,createElement:node,createElementNS:node};
  return world;
}
test('Code clears all map content on detach, failed grant and empty index',()=>{
  const world=mockWorld();
  for(const data of [null,{connected:false},{connected:true,files:0}]){
    world.append('previous');
    paintMap(world,data);
    assert.deepEqual(world.children,[]);
  }
});
test('map layout projects real edges only and stays bounded',()=>{
  const nodes=Array.from({length:100},(_,i)=>({path:'folder/file'+i+'.mjs'}));
  const {cards,links}=mapLayout(nodes,[[0,1],[0,0],[0,20],[7,8],[0,-1]]);
  assert.equal(cards.length,48);assert.equal(links.length,3);
  assert.equal(new Set(cards.map(c=>[c.x,c.y].join(','))).size,cards.length);
  assert.deepEqual(links.map(l=>[l.from.path,l.to.path]),[[nodes[0].path,nodes[1].path],[nodes[0].path,nodes[20].path],[nodes[7].path,nodes[8].path]]);
});
test('project notes remain text and only appear in the corresponding detail',()=>{
  const world=mockWorld(),unsafe='<img src=x>';
  const model=paintMap(world,{connected:true,name:'Sample',files:2,links:1,documents:1,revision:3,
    docs:['guide.md'],notes:[{path:'app.mjs',author:'workspace',text:unsafe}],
    steps:[{at:1000,action:'edit_file',role:'executor',path:'app.mjs',receipt:'abc12345',line:2,added:1}],
    nodes:[{path:'app.mjs',links:1,kind:'code'}],edges:[]});
  const flatten=n=>[n,...n.children.flatMap(flatten)];
  const all=flatten(world);
  const details=inspectMap(model,'file:app.mjs');
  assert(details.blocks.some(b=>b.rows.some(r=>r.includes(unsafe))));
  assert(!all.some(n=>n.textContent===unsafe));
  assert.equal(model.targets.size,4);
  assert.equal(inspectMap(model,'file:removed.mjs'),null);
  assert.equal(inspectMap(model,'project').blocks[0].rows[0][1],'guide.md');
  assert(!all.some(n=>n.innerHTML?.includes(unsafe)));
  assert(all.some(n=>n.textContent==='app.mjs  L2'));
  assert(all.some(n=>n.textContent?.includes('Aria')));
  assert(all.some(n=>n.textContent?.includes('Mira')));
});

test('the camera preserves positions across activity ranking and exposes all seven source files',()=>{
 for(let count=1;count<=48;count++){
  const nodes=Array.from({length:count},(_,i)=>({path:'src/'+i+'.mjs',kind:'code',links:i%8}));
  const edges=nodes.slice(1).map((_,i)=>[0,i+1]);
  const a=mapLayout(nodes,edges),b=mapLayout(nodes.reverse(),[]);
  assert.equal(a.cards.length,count);
  for(const c of a.cards){
   assert.deepEqual(b.positions.get(c.path),[c.x,c.y]);
   for(const d of a.cards)if(c!==d)assert.ok(Math.abs(c.x-d.x)>=190||Math.abs(c.y-d.y)>=108);
  }
 }
});
test('folder, project and role details separate the agreement from compact hover and isolate the author',()=>{
 const world=mockWorld();
 const nodes=Array.from({length:16},(_,i)=>({path:'src/'+i+'.mjs',kind:'code'}));
 const model=paintMap(world,{connected:true,files:16,nodes,edges:[[1,2],[8,11]],
  agreement:[{section:'criteria',text:'先联测再提交',needs_recheck:true}],
  steps:[{role:'workspace',action:'note',path:nodes[0].path},{role:'executor',action:'edit_file',path:nodes[1].path,added:2,removed:1}]});
 for(const key of model.targets.keys()){
  const info=inspectMap(model,key);
  assert(info.moments.length<=3);
  assert(!JSON.stringify(info.moments).includes('先联测再提交'));
  if(key.startsWith('folder:'))assert(info.blocks.some(b=>b.title==='目录成员'));
 }
 const facts=k=>JSON.stringify(inspectMap(model,k).blocks);
 assert(facts('project').includes('先联测再提交')&&facts('project').includes('待复核'));
 assert(facts('role:executor').includes('+2')&&!facts('role:workspace').includes('+2'));
});

test('same structure refreshes both roles and highlights without replacing targets',()=>{
 const world=mockWorld(),nodes=[{path:'index.js',imports:1},{path:'item.js',users:1}];
 const step={role:'executor',action:'patch',receipt:'one',path:'item.js',at:1000,added:4};
 const initial={connected:true,files:2,name:'demo',nodes,edges:[[0,1]],steps:[step]};
 const first=paintMap(world,initial),graph=first.graph,file=first.targets.get('file:item.js'),role=first.targets.get('role:executor');
 assert.equal(file.dataset.actors,'executor');
 const updated={...initial,nodes:[...nodes].reverse(),edges:[[1,0]],steps:[
  {...step,role:'workspace',action:'read_file',receipt:'two',line:31},
  {...step,receipt:'three',path:'index.js'}
 ]};
 const next=paintMap(world,updated,first);
 assert.equal(next.graph,graph);
 assert.equal(next.targets.get('file:item.js'),file);
 assert.equal(next.targets.get('role:executor'),role);
 assert.equal(file.dataset.actors,'workspace');
 assert.equal(file.dataset.edit,undefined);
 assert.equal(role.dataset.file,'index.js');
 assert.ok(JSON.stringify(inspectMap(next,'file:item.js')).includes('31'));
 const changed=paintMap(world,{...updated,edges:[]},next);
 assert.notEqual(changed.graph,graph);
 assert.deepEqual(changed.positions,next.positions);
 assert.equal(changed.links.length,0);
});
test('a miss has no borrowed path, timestamps and identities refer to the right person',()=>{
 const world=mockWorld(),one={action:'probe',at:1000,role:'workspace',receipt:'empty'};
 const model=paintMap(world,{connected:true,files:1,steps:[one],
  notes:[{path:'index.js',author:'workspace',text:'older'}],nodes:[{path:'index.js'}]});
 assert.equal(model.targets.get('role:workspace').dataset.file,undefined);
 assert.equal(model.elements.get('index.js').dataset.actors,undefined);
 assert.notEqual(receiptKey(one),receiptKey({...one,role:'executor'}));
 assert.match(JSON.stringify(inspectMap(model,'role:workspace')),/未命中/);
 assert.match(indexState({gaps:4,pending:5,limited:true}),/待索引 5.*待复核 4.*部分索引/);
});
test('large portrait overviews preserve active work and every file remains accessible',()=>{
 const world=mockWorld(),nodes=Array.from({length:48},(_,i)=>({path:'src/file'+i+'.js'}));
 Object.assign(world,{clientWidth:390,clientHeight:740});
 const model=paintMap(world,{connected:true,files:200,steps:[
  {role:'executor',path:nodes[42].path,action:'patch',receipt:'a'},
  {role:'workspace',path:nodes[34].path,action:'read_file',receipt:'b'}],nodes});
 model.detail(.14);
 assert.ok(model.portrait);
 for(const i of [42,34])assert.equal(model.elements.get(nodes[i].path).dataset.condensed,undefined);
 assert.equal(new Set(model.groups.map(g=>g.x)).size,2);
 assert.equal(model.graph.dataset.level,'overview');
 assert.equal(model.elements.size,48);
 for(const n of nodes)assert.equal(model.targets.get('file:'+n.path),model.elements.get(n.path));
 const redraw=paintMap(world,{...model.data,edges:[[0,1]]},model);
 for(const g of redraw.groups)for(const f of g.files)assert.ok(Number.isFinite(f.x)&&Number.isFinite(f.y));
 model.detail(.64);assert.equal(model.graph.dataset.level,'detail');
 assert.deepEqual(redraw.positions,model.positions);
 for(const g of model.groups){
  assert.ok(g.files.length<=8);
  for(const n of g.files){
   assert.ok(Math.abs(n.y-g.y)<=180&&Math.abs(n.x-g.x)<=280);
   assert.ok(Math.hypot(n.x-g.x,n.y-g.y)>160);
   assert.ok(n.x>model.bounds.left&&n.x<model.bounds.right&&n.y>model.bounds.top&&n.y<model.bounds.bottom);
  }
 }
});

test('setLive coordinates Mira and Aria live phase, safe avatar and target file highlight on background IDE map',()=>{
 const attrs=new WeakMap();
 const mk=()=>({
  dataset:{},style:{},children:[],
  classList:{_s:new Set(),toggle(k,on){on?this._s.add(k):this._s.delete(k);},contains(k){return this._s.has(k);}},
  set textContent(s){this.text=String(s);},get textContent(){return this.text||'';},
  setAttribute(k,v){const m=attrs.get(this)||new Map();m.set(k,String(v));attrs.set(this,m);},
  toggleAttribute(k,on){const m=attrs.get(this)||new Map();if(on)m.set(k,'');else m.delete(k);attrs.set(this,m);},
  hasAttribute(k){return (attrs.get(this)||new Map()).has(k);},
  append(...list){this.children.push(...list);},
  replaceChildren(...list){this.children=list;},
 });
 const world=mk();
 world.ownerDocument={createDocumentFragment:mk,createElement:mk,createElementNS:mk};
 const model=paintMap(world,{connected:true,name:'Demo',files:1,nodes:[{path:'src/pelican.html',kind:'code'}],edges:[],steps:[]});
 model.setLive({
  working:true,observer:true,executor:true,
  observerName:'Mira',observerStep:'委派执行 · 鹈鹕动画',
  executorName:'Aria',executorPhase:'thinking',executorStep:'编写 pelican.html',
  executorAvatar:'data:image/png;base64,iVBORw0KGgo=',
  executorFile:'src/pelican.html',
 });
 const execNode=model.targets.get('role:executor');
 const fileNode=model.elements.get('src/pelican.html');
 assert.equal(execNode.hasAttribute('data-busy'),true);
 assert.equal(fileNode.hasAttribute('data-live-target'),true);
 const flatten=n=>[n,...(n.children||[]).flatMap(flatten)];
 assert.ok(flatten(execNode).some(n=>n.textContent==='思考构思中'));
 assert.ok(flatten(execNode).some(n=>n.src==='data:image/png;base64,iVBORw0KGgo='));

 // Unsafe avatar URI must be rejected and fall back cleanly to icon.
 model.setLive({working:true,observer:false,executor:true,executorAvatar:'javascript:alert(1)',executorFile:''});
 assert.equal(fileNode.hasAttribute('data-live-target'),false);
 assert.ok(!flatten(execNode).some(n=>n.src==='javascript:alert(1)'));
});

test('outside targets extend the granted map without dropped files or invented index links',()=>{
 const board={connected:true,name:'光影排期',files:2,nodes:[{path:'src/schedule.mjs'},{path:'src/address.mjs'}],
  edges:[[0,1]],docs:['README.md'],steps:[{at:1000,role:'executor',path:'src/schedule.mjs',action:'edit_file'}]};
 const world=mockWorld();
 const live={working:true,executor:true,turnStartedAt:50000,steps:[
  {role:'workspace',tool:'link',action:'dispatch',state:'completed'},
  {role:'executor',tool:'edit_file',target:'Desktop/pelican-bike.html',state:'running'}]};
 const first=paintMap(world,canvasData(board,null));
 const extra=paintMap(world,canvasData(board,live),first);
 assert.equal(extra.data.name,'光影排期');assert.equal(extra.elements.size,3);
 assert.equal(extra.elements.get('Desktop/pelican-bike.html').dataset.activity,'true');
 assert.deepEqual(extra.positions.get('src/address.mjs'),first.positions.get('src/address.mjs'));
 assert.equal(extra.links.length,1);
 for(const step of [{tool:'edit_file',target:'src/address.mjs'},{tool:'project_map',action:'note'},{tool:'terminal',target:'unrelated.py'}]){
  const map=paintMap(world,canvasData(board,{...live,steps:[{...step,role:'executor',state:'running'}]}),extra);
  assert.deepEqual(map.positions,first.positions);
 }
});

test('unindexed live work uses the same graph and never renders raw titles, commands or unsafe avatars',()=>{
 const stage=mockWorld(),unsafe='<img src=x onerror=alert(1)>';
 const live={working:true,observer:true,executor:true,taskTitle:unsafe,
  observerName:'Mira',observerAvatar:'data:image/png;base64,AAAA',observerStep:unsafe,
  executorName:'Aria',executorAvatar:'javascript:alert(1)',executorPhase:'tool',executorStep:unsafe,
  steps:[
   {id:'1',role:'workspace',tool:'link',action:'dispatch',brief:unsafe,state:'completed'},
   {id:'2',role:'executor',tool:'terminal',brief:unsafe,state:'completed'},
   {id:'3',role:'executor',tool:'terminal',brief:unsafe,state:'completed'},
   {id:'4',role:'executor',tool:'edit_file',target:'Desktop/pelican-bike.html',state:'running'},
  ]};
 const data=canvasData(null,live),model=paintMap(stage,data);
 model.setLive(live,data.snapshot);
 assert.equal(data.snapshot.callCount,4);
 assert.equal(data.connected,false);assert.equal(model.graph.className,'map-network');
 const flatten=n=>[n,...n.children.flatMap(flatten)];
 const all=flatten(stage);
 assert.ok(all.some(n=>n.src==='data:image/png;base64,AAAA'));
 assert.ok(!all.some(n=>n.src==='javascript:alert(1)'));
 assert.ok(all.some(n=>n.textContent?.includes('pelican-bike.html')));
 assert.ok(!all.some(n=>n.innerHTML?.includes(unsafe)||n.textContent?.includes(unsafe)));
 assert.equal(inspectMap(model,'role:executor').blocks.find(b=>b.title==='本轮操作').rows.length,3);
});
