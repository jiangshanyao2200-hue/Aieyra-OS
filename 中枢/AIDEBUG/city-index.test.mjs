import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cityIndex} from './city-index.mjs';
import {functionCards} from './function-cards.mjs';
import {materialNodes,materialLinks} from './material-shelf.mjs';
import {motionSamples} from './motion-samples.mjs';
import {visibleCircuit,dwellGate,bindBoardHover,createBoardReadout,examineBoard,verificationDisplay,flowSummary} from './board-observer.mjs';
import {HUB_ZONES} from './zones.mjs';
import {componentSymbol,componentForm} from './city-architecture.mjs';
import {alongRoute,routeFibre,layoutSpace,layoutCodeCity,spaceLens,defaultPose,board} from './neural-space.mjs';
import {packNetwork,pickBuilding,writeStyles,createNeuralRenderer} from './neural-renderer.mjs';

const json=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const city=json('code-city.json'),network=json('network.json'),reg=json('知识库/素材库/registry.json');
const index=cityIndex(city,network.nodes);
test('real shelf titles beat related roles, category names and usage examples',()=>{
 const catalog=json('知识库/功能素材库/catalog.json');
 const cards=functionCards(catalog);
 const docs=catalog.categories.map(c=>({rel:'功能素材库/'+c.label+'.md',title:c.label}));
 const samples=reg.components.map(component=>({id:'lib:comp:'+component.id,kind:'lib-comp',component,
  label:component.name,zone:'dev.library',categoryLabel:reg.categories.find(c=>c.id===component.category)?.label}));
 const shelf=cityIndex(city,[...samples,...motionSamples(),...materialNodes({functions:{cards,docs}})]);
 for(const role of catalog.roles){
  for(const term of [role.name,'角色 '+role.name]){
   assert.equal(shelf.find(term,1)[0]?.id,'fn-card:role:'+role.id,term);
  }
 }
 for(const doc of docs)assert.equal(shelf.find(doc.title,1)[0]?.id,'kb:'+doc.rel,doc.title);
 assert.equal(shelf.find('exec_command')[0].title,'terminal');
 for(const [type,total] of [['角色',catalog.roles.length],['工具包',catalog.tools.length],
  ['功能模板',catalog.components.length],['动效样件',motionSamples().length],['元件',city.components.length]]){
   const results=shelf.find(type,Infinity);
   assert.equal(results.length,total,type);
   assert(results.every(row=>row.type===type));
 }
 const controls=reg.components.filter(c=>c.category==='controls');
 assert.equal(shelf.find('基础交互控件',Infinity).length,controls.length);
 assert(materialLinks(cards,new Map()).some(e=>e.from==='fn-card:role:iris'&&e.kind==='example'&&e.to==='fn-card:template:fn.canvas'));
});
test('plain English searches use boundaries, symbol suffixes stay searchable, file locators are exact',()=>{
 const building=(path,decls=[])=>({id:'code:'+path,path,name:path.split('/').at(-1),block:'hub',lines:42,decls});
 const dir=cityIndex({blocks:[],components:[],buildings:[building('Aieyra/build_queue.py'),
  building('os/suite.mjs'),building('ui/eyra.mjs',['mountUIElement','readFile']),building('os/preeyra.mjs')]});
 assert.deepEqual(dir.find('Eyra').map(r=>r.title),['eyra.mjs']);
 assert.deepEqual(dir.find('UI').map(r=>r.title),['eyra.mjs']);
 assert.equal(dir.find('Element')[0].title,'eyra.mjs');
 assert.equal(dir.find('file')[0].title,'eyra.mjs');
 assert.deepEqual(dir.find('eyra.mjs:22').map(r=>r.title),['eyra.mjs']);
 assert.equal(dir.find('wrong/eyra.mjs#L2').length,0);
});
const groups=new Map(network.zones.map(z=>[z.id,network.nodes.filter(n=>n.zone===z.id)]));
groups.get('dev.library').push(...city.components.map(({id})=>({id,kind:'lib-comp',zone:'dev.library'})));
const roots=new Map([...groups].map(([zone,members])=>[zone,members[0]]));
const {physical,regions}=layoutSpace(groups,roots,new Map());
for(const p of physical.values())p.color='#74aafa';
const code=layoutCodeCity(city,physical);
const mesh=packNetwork(physical,[],{regions,codeCity:code});

test('real impulses update a separate damage layer and idle draws are suppressed',()=>{
 const context=c=>new Proxy({canvas:c,clears:[],clearRect(...a){this.clears.push(a);}},{
  get:(o,k)=>o[k]??(()=>{})
 });
 const make=()=>{
  const listeners=new Map();
  const c={style:{},dataset:{},ownerDocument:{createElement:make},after(el){this.overlay=el;},setAttribute(){},
   getContext:()=>ctx,addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k),
   emit:k=>listeners.get(k)?.({preventDefault(){}}),remove(){this.removed=true;}};
  const ctx=context(c);return c;
 };
 const a={x:40,y:40,radius:8},b={x:240,y:80,radius:8},canvas=make(),changes=[];
 const edge={from:'a',to:'b',path:[a,a,b,b]},lens=spaceLens(160,120);
 const view={width:320,height:240,x:0,y:0,scale:1,ratio:2};
 const render=createNeuralRenderer(canvas,next=>changes.push(next));
 render.load(new Map([['a',a],['b',b]]),[edge]);
 const frame=(options={})=>render.paint(lens,view,options);
 frame();frame();
 assert.equal(canvas.dataset.frame,'1');assert(!canvas.overlay);
 frame({overlayFocus:'b'});assert.equal(canvas.dataset.selection,'b');
 frame({overlayFocus:'a'});assert.equal(canvas.dataset.selection,'a');
 frame();assert.equal(canvas.dataset.selection,'');
 assert.equal(canvas.dataset.baseFrame,'1');
 const event={target:edge,start:0,duration:100};
 for(const now of [10,55])frame({pulses:[event,{...event,reverse:true}],now,ripples:[{...event,target:'a',kind:'error'}]});
 assert.equal(canvas.dataset.baseFrame,'1');
 assert.equal(canvas.dataset.frame,'3');assert.equal(canvas.overlay.hidden,false);
 frame();frame();assert(canvas.overlay.hidden);
 assert.equal(canvas.dataset.frame,'4');
 const cleared=canvas.overlay.getContext().clears;
 assert.equal(cleared.length,6);assert(cleared.every(([, ,w])=>w<canvas.width));
 frame({focus:'b'});assert.equal(canvas.dataset.baseFrame,'2');
 canvas.emit('contextlost');frame();assert.equal(canvas.dataset.baseFrame,'2');
 canvas.emit('contextrestored');frame();assert.equal(canvas.dataset.baseFrame,'3');
 // Both high-DPI and ordinary gestures use the bounded layer until rest.
 frame({moving:true});
 assert(canvas.style.transform.startsWith('matrix('));assert.equal(canvas.dataset.baseFrame,'4');
 view.scale=.5;frame({moving:true});
 const start=canvas.style.transform;
 const cached=canvas.dataset.baseFrame;
 frame({moving:true});
 render.paint(lens,{...view,scale:.16,relative:.16},{moving:true});
 assert.equal(canvas.dataset.baseFrame,cached,'a fully cached overview can zoom out without regenerating');
 render.paint(spaceLens(160,120,{x:25}),view,{moving:true});
 assert.notEqual(canvas.style.transform,start);assert.equal(canvas.dataset.baseFrame,'4');
 for(let i=0;i<60;i++){
  const scale=3.2+i*.02;
  render.paint(lens,{...view,scale,x:-scale*120,y:-scale*65,relative:scale},{moving:true});
  assert(canvas.width*canvas.height<2320000);
 }
 assert(+canvas.dataset.baseFrame<=7);
 const beforeRest=+canvas.dataset.baseFrame;
 render.suspend();assert.equal(canvas.style.transform,'');assert(canvas.overlay.hidden&&canvas.overlay.width===1);
 frame();assert.equal(+canvas.dataset.baseFrame,beforeRest+1);
 frame();assert.equal(+canvas.dataset.baseFrame,beforeRest+1);
 render.dispose();canvas.emit('contextrestored');
 assert(canvas.overlay.removed);assert.deepEqual(changes,[true,false,true]);
});
test('readout preserves measured counts and keeps empty directions unfilled',()=>{
 assert.deepEqual(flowSummary(0,0),{total:0,incoming:0,outgoing:0,portion:0});
 assert.equal(flowSummary(1,3).portion,25);
 assert.equal(flowSummary(3,0).portion,100);
});
test('weighted placement follows actual dependencies, separates modules and stays deterministic',()=>{
 const solve=edges=>layoutSpace(groups,roots,new Map(),{},edges);
 const first=solve(network.edges),again=solve(network.edges);
 const centers=s=>[...s.regions.values()].map(r=>[r.center.zone,r.center.x,r.center.y]).sort();
 assert.deepEqual(centers(first),centers(again));
 assert.notDeepEqual(centers(first),centers(solve([])));
 const layout=layoutCodeCity(city,first.physical);
 for(const [zone,{center,list}] of first.regions){
  assert.equal(center.id,roots.get(zone).id);
  for(const node of list)assert.equal(first.physical.get(node.id).zone,zone);
 }
 for(const bank of layout.blocks)assert.equal(bank.owner,first.regions.get(bank.hubZone)?.center);
 const areas=[...first.regions.values(),...layout.blocks];
 for(let i=0;i<areas.length;i++){
  const {center:a,bounds}=areas[i];
  for(const {bounds:other} of areas.slice(i+1))
   assert(bounds.maxU<other.minU||other.maxU<bounds.minU||bounds.maxV<other.minV||other.maxV<bounds.minV,a.id);
 }
 for(const b of [...layout.components.values(),...layout.buildings.values()]){
  const {bounds:t}=b.component?first.regions.get('dev.library'):layout.blocks.find(p=>p.id===b.block);
  assert(b.x-b.radius>t.minU&&b.x+b.radius<t.maxU&&b.y-b.radius>t.minV&&b.y+b.radius<t.maxV,b.id);
 }
});

test('a stationary pointer opens once after half a second and cancels across regions or release',()=>{
 let now=0,id=0;const timers=new Map(),seen=[];
 const clock={setTimeout(fn,delay){timers.set(++id,{fn,at:now+delay});return id;},clearTimeout(id){timers.delete(id);}};
 const tick=ms=>{now+=ms;for(const [key,t] of timers)if(t.at<=now){timers.delete(key);t.fn();}};
 const gate=dwellGate(clock,x=>seen.push(x.key),()=>seen.push('clear'));
 gate.move({key:'a'});tick(475);gate.move({key:'b'});tick(250);gate.move({key:'b'});tick(249);
 assert.deepEqual(seen,[]);tick(1);assert.deepEqual(seen,['b']);
 gate.move({key:'b'});tick(2000);gate.move({key:'c'});tick(499);gate.cancel();tick(5);
 assert.deepEqual(seen,['b','clear']);assert(!timers.size);
});
test('inspection groups source and UI links without inventing runtime activity',()=>{
 const data={city:code,nodes:new Map(network.nodes.map(n=>[n.id,n])),points:physical,regions,edges:network.edges,meta:HUB_ZONES};
 const dev=examineBoard({type:'zone',id:'dev.library'},data);
 const sample=examineBoard({type:'component',id:'lib:comp:box.infinite-canvas'},data);
 const bank=examineBoard({type:'bank',id:'desktop'},data);
 assert.equal(dev.sites.size,groups.get('dev.library').length);
 assert.equal(bank.sites.size,city.blocks.find(b=>b.id==='desktop').totalFiles);
 assert(dev.links.size&&bank.links.size);
 assert(sample.component.named.every(p=>sample.peers.has('code:'+p)));
 const out=new Float32Array(mesh.items.length*8);
 writeStyles(mesh,out,{inspection:dev});
 for(const key of dev.sites)assert.equal(out[mesh.lookup.get(key)*8+4],1);
 for(let i=5;i<out.length;i+=8)assert.equal(out[i],0);
});

test('registered, pending, partial and stale evidence remain distinct from errors',()=>{
 for(const [item,expected] of [
  [{state:'declared'},'declared'],[{state:'unknown',checkIds:['ui']},'unknown'],
  [{health:'unknown',total:4,passed:2},'partial'],[{health:'expired',passed:1,total:2},'expired'],
  [{state:'pass',issues:1},'notice'],[{state:'fail',issues:2},'fail'],[{state:'blocked'},'blocked'],
 ]){
  const result=verificationDisplay(item);
  assert.equal(result.state,expected);
  assert(result.detail&&result.label);
 }
});
test('hover and focus retain context, reset restores every original color and active orders stay visible',()=>{
 const out=new Float32Array(mesh.items.length*8);
 writeStyles(mesh,out,{});
 const initial=out.slice();
 const opacity=id=>out[mesh.lookup.get(id)*8+3];
 const item=code.components.values().next().value;
 writeStyles(mesh,out,{focus:'hub.library',status:'进行中'});
 assert.equal(opacity('core.image-service'),1);
 assert(opacity(item.id)>.35&&opacity(item.id)<1);
 writeStyles(mesh,out,{codeFocus:item.id});
 assert.equal(opacity(item.id),1);
 assert(opacity('core.image-service')>.35);
 writeStyles(mesh,out,{});
 assert.deepEqual(out,initial);
});
test('every source, node bridge and registered component has one resolvable address',()=>{
 assert.equal(city.schema,2);
 assert.equal(city.totalFiles,code.buildings.size);
 assert.equal(code.components.size,reg.components.length);
 assert.equal(new Set(index.rows.map(r=>r.id)).size,index.rows.length);
 for(const item of reg.components){
  const row=index.byId.get('lib:comp:'+item.id);
  assert(row&&code.components.has(row.id),item.id);
  assert.equal(row.data.source,item.source);
  assert.deepEqual(row.data.missing,[]);
  assert(index.find(item.id).some(n=>n.id===row.id));
 }
 assert.equal(code.bridges.length,network.nodes.length);
 for(const bridge of code.bridges){
  const n=index.byId.get(bridge.to).data;
  assert.equal(bridge.from,'code:'+(code.buildings.has('code:'+n.target)?n.target:n.entry.file));
 }
 assert.equal(index.find('核心\\OS\\Program\\os\\app.mjs')[0].data.block,'home');
 assert.equal(index.find('核心/OS/Program/settings/look.mjs')[0].data.block,'settings');
 assert.equal(index.find('  box.INFINITE-canvas ')[0].id,'lib:comp:box.infinite-canvas');
 assert.equal(index.find('无限画布')[0].type,'元件');
 assert.equal(index.find('infinite-canvas.mjs')[0].type,'源码');
});
test('an exact RPC search lands on its declaration or matching literal, including the host',()=>{
 const route=city.workspaceRPC.find(r=>r.name==='workspace.snapshot');
 const ids=index.find(route.name).map(row=>row.id);
 assert(route.mentions.some(r=>r.file.endsWith('/host/main.cjs')));
 for(const ref of [route.dispatch,route.catalog,...route.mentions]){
  const id='code:'+ref.file;
  assert(ids.includes(id),id);
  assert.equal(index.rpcLine(id,' WORKSPACE.SNAPSHOT '),ref.line);
  assert.equal(index.rpcLine(id,'workspace.snap'),undefined);
  assert(index.describe(id).rpc.includes(route));
 }
 const sample=city.buildings.find(b=>b.otherDecls?.length);
 assert(index.find(sample.otherDecls[0],Infinity).some(row=>row.id===sample.id));
});
test('registered consumers, named imports and reachable roots stay independently verifiable',()=>{
 const c=index.describe('lib:comp:box.infinite-canvas');
 assert(c.named.includes('中枢/AIDEBUG/map.mjs'));
 assert(c.entries.some(file=>file.endsWith('/hub-window.html')));
 assert(c.entries.some(file=>file.endsWith('/office/web/index.html')));
 assert.deepEqual(c.registered,reg.components.find(item=>item.id==='box.infinite-canvas').consumers);
 for(const row of c.refs){
  const source=readFileSync(new URL('../../'+row.from,import.meta.url),'utf8').split(/\r?\n/);
  assert(row.lines.length&&row.lines.every(line=>/\b(import|export)\b/.test(source[line-1])),row.from);
 }
 const css=index.describe('lib:comp:ctrl.round-icon');
 assert(css.registered.length>0);
 assert.deepEqual(css.named,[]);assert.deepEqual(css.entries,[]);
 for(const e of city.edges){
  const a=code.buildings.get(e.from),b=code.buildings.get(e.to);
  assert(a.imports.includes(b.path)&&b.consumers.includes(a.path)&&e.refs.length);
  assert.notEqual(a.ext,'go');
 }
 for(const pkg of city.goPackages)for(const member of pkg.files)
  assert.equal(index.describe('code:'+member).package.id,pkg.id);
});
test('distinct landmarks and repeatable component models survive zoom and projection',()=>{
 assert.equal(new Set([...regions.values()].map(r=>r.center.form)).size,network.zones.length);
 assert.notEqual(regions.get('dev.functions').center.form,regions.get('dev.library').center.form);
 const forms=new Map();
 for(const c of code.components.values()){
  if(!forms.has(c.form))forms.set(c.form,componentSymbol(c));
  assert.equal(componentSymbol(c),forms.get(c.form));
  assert.equal(componentSymbol(c),componentSymbol({...c,radius:4,height:3}));
  for(const sym of c.exports){
   if(index.bySource.get(c.source).filter(item=>item.exports.includes(sym)).length===1)
    assert.equal(componentForm({target:sym,path:c.source},index),c.form);
  }
 }
 assert.equal(new Set([...code.components.values()].map(c=>c.category)).size,reg.categories.length);
 assert.equal(new Set(forms.values()).size,reg.components.length);
 const c=code.components.get('lib:comp:box.infinite-canvas');
 assert.equal(componentForm(code.buildings.get('code:'+c.source),index),c.form);
 assert.equal(componentForm(index.byId.get('lib.canvas').data,index),c.form);
 const lens=spaceLens(board.viewW/2,board.viewH/2);
 for(const p of [...code.buildings.values(),...code.components.values()]){
  const q=lens.point(p);
  assert(!('clipped' in q)&&q.x>=0&&q.x<=board.viewW&&q.y>=0&&q.y<=board.viewH,p.id);
 }
});
test('the picking index rejects empty space, clipped corners and unrelated terminals',()=>{
 const point={id:'beacon',x:32,y:64,radius:10};
 const sample=packNetwork(new Map([['other',{x:44,y:32,radius:5}]]),[],{
  codeCity:{buildings:new Map([[point.id,point]])}
 });
 const pick=(x,y)=>pickBuilding(sample,{x,y})?.id;
 assert.equal(pick(32,64),'beacon');
 assert.equal(pick(24,64),'beacon');
 assert.equal(pick(41.8,73.8),undefined);
 assert.equal(pick(44,32),undefined);
 assert.equal(pick(32,44),undefined);
 assert.equal(pickBuilding(sample,{x:41,y:64},.4),null);
 assert.equal(pickBuilding(sample,{x:41,y:64},2)?.id,'beacon');
});
test('all source pads and reused component marks resolve to their own identity',()=>{
 assert(new Set([...code.buildings.values()].map(componentSymbol)).size>=4);
 assert.equal(mesh.index.size>0,true);
 assert.equal(mesh.files.length,code.buildings.size);
 for(const c of code.components.values()){
  assert.equal(mesh.items[mesh.lookup.get(c.id)].p,physical.get(c.id));
  assert.equal(pickBuilding(mesh,c),null,c.id);
 }
 for(const {id,p} of mesh.files)assert.equal(pickBuilding(mesh,p)?.id,id);
});
test('the correct source is selectable in every bank at multiple zoom levels',()=>{
 for(const pose of [defaultPose,{dolly:520},{x:430,y:710,dolly:-220}]){
  const lens=spaceLens(1000,600,pose);
  for(const block of code.blocks){
   const b=[...code.buildings.values()].find(b=>b.block===block.id);
   if(!b)continue;
   const p=lens.point(b);
   assert.equal(pickBuilding(mesh,lens.inverse(p.x,p.y))?.id,b.id);
  }
 }
});
test('planar camera keeps horizontal and vertical axes during translation and zoom',()=>{
 for(const dolly of [-322,56,640,0]){
  const lens=spaceLens(1000,600,{x:13,y:37,dolly});
  const a=lens.point({x:123,y:567});
  assert.equal(lens.point({x:623,y:567}).y,a.y);
  assert.equal(lens.point({x:123,y:56}).x,a.x);
 }
});
test('trace lights only the selected component and real same-shape import markers',()=>{
 const c=code.components.get('lib:comp:box.infinite-canvas');
 const out=new Float32Array(mesh.items.length*8);
 const markers=()=>mesh.items.filter((e,i)=>e.marker&&out[i*8+3]>0);
 writeStyles(mesh,out,{});
 assert.deepEqual(markers(),[]);
 const codeTrace=new Set([c.id,...[c.source,...c.named,...c.registered].map(f=>'code:'+f)]);
 writeStyles(mesh,out,{codeTrace,trace:new Set()});
 assert.equal(markers().length,c.named.length);
 assert(markers().every(item=>item.marker.component===c.id));
 for(const id of codeTrace)assert.equal(out[mesh.lookup.get(id)*8+3],1,id);
 assert(out.every(Number.isFinite));
});

test('semantic hover counts directed pairs once, never a parent link or a layout spoke',()=>{
 const a={id:'a',x:0,y:40,zone:'one',radius:8},b={id:'b',x:220,y:35,zone:'two',radius:10};
 const e={from:'a',to:'b',cross:true},spoke={from:'a',to:'root',membership:true};
 const points=new Map([['a',a],['b',b]]),nodes=new Map([['a',{label:'a'}]]);
 const city={blocks:[],components:new Map(),buildings:new Map(),bridges:[]};
 const data=examineBoard({type:'node',id:'a'},{regions:new Map(),points,city,nodes,
  edges:[e,e,spoke,{from:'b',to:'a'}],meta:{one:{label:'一区'}}});
 assert.equal(data.incoming,1);assert.equal(data.outgoing,1);
 assert.deepEqual(data.routes.map(r=>[r.path[0].id,r.path[3].id]),[['a','b'],['b','a']]);
 assert.deepEqual([...packNetwork(points,[e]).overview],[e]);
});

test('directed previews stop at the sockets and follow the original stroke',()=>{
 const a={x:0,y:0,radius:13},b={x:280,y:120,radius:38,region:true};
 const path=routeFibre(a,b,[a,b],true),back=routeFibre(b,a,[a,b],true);
 assert.notDeepEqual(alongRoute(path,.5),alongRoute(back,.5));
 const preview=visibleCircuit(path),end=preview[3];
 assert(Math.hypot(preview[0].x,preview[0].y)>11);
 assert(Math.max(Math.abs(b.x-end.x),Math.abs(b.y-end.y))>=39);
 for(const f of [.05,.4,.8,.96]){
  const p=alongRoute(preview,f);
  let lo=0,hi=1;
  for(let i=0;i<25;i++){
   const t=(lo+hi)/2;
   if(alongRoute(path,t).x<p.x)lo=t;else hi=t;
  }
  assert(Math.abs(alongRoute(path,hi).y-p.y)<.01);
 }
});
test('sibling groups are compact without adding fictitious calls',()=>{
 const zone='runtime.shell',root={id:'desktop.shell'};
 const names=['workspace.a','link.a','browser.a','link.b','browser.b','workspace.b'];
 const items=[root,...names.map(id=>({id}))];
 const data=layoutSpace(new Map([[zone,items]]),new Map([[zone,root]]),new Map());
 for(const family of ['link','browser','workspace']){
  const a=data.physical.get(family+'.a'),b=data.physical.get(family+'.b');
  assert.equal(a.family,b.family);
  assert(Math.hypot(a.x-b.x,a.y-b.y)<190);
 }
 assert.equal(packNetwork(data.physical,[]).edgeCount,0);
});

test('file:line and #Lline queries resolve exact source lines and infer unannotated UI owners',()=>{
 const mapRow=index.find('中枢/AIDEBUG/map.mjs:42')[0];
 assert.equal(mapRow?.id,'code:中枢/AIDEBUG/map.mjs');
 assert.equal(index.rpcLine(mapRow.id,'map.mjs:42'),42);
 assert.equal(index.rpcLine(mapRow.id,'中枢/AIDEBUG/map.mjs#L999999'),mapRow.data.lines);
 assert.equal(index.rpcLine(mapRow.id,'map.mjs:0'),undefined);
 assert.equal(index.rpcLine(mapRow.id,'map.mjs:'),undefined);

 const customCity={
  blocks:[{id:'desktop',label:'桌面宿主'}],
  components:[],
  goPackages:[],
  workspaceRPC:[],
  bridges:[{from:'code:host/ext.cjs',to:'desktop.extensions'}],
  buildings:[
   {id:'code:host/ext.cjs',path:'host/ext.cjs',name:'ext.cjs',block:'desktop',lines:30,decls:[],imports:['ui/hub.html'],consumers:[],nodes:['desktop.extensions'],entries:[]},
   {id:'code:ui/hub.html',path:'ui/hub.html',name:'hub.html',block:'desktop',lines:12,decls:[],imports:['ui/hub.mjs'],consumers:['host/ext.cjs'],nodes:[],entries:[]},
   {id:'code:ui/hub.mjs',path:'ui/hub.mjs',name:'hub.mjs',block:'desktop',lines:85,decls:['boot'],imports:[],consumers:['ui/hub.html'],nodes:[],entries:[]},
   {id:'code:tool/style.css',path:'tool/style.css',name:'style.css',block:'desktop',lines:20,decls:[],imports:[],consumers:[],nodes:[],entries:[]},
  ],
  edges:[
   {from:'code:host/ext.cjs',to:'code:ui/hub.html',cross:false,refs:[{kind:'host',line:8}]},
   {from:'code:ui/hub.html',to:'code:ui/hub.mjs',cross:false,refs:[{kind:'script',line:4}]},
  ],
  resourceLinks:[
   {from:'host/ext.cjs',to:'tool/manifest.json',kind:'manifest',line:1},
   {from:'tool/manifest.json',to:'tool/style.css',kind:'manifest-file',line:1},
  ],
 };
 const ci=cityIndex(customCity,[{id:'desktop.extensions',label:'扩展窗口',zone:'runtime.shell'}]);
 assert.deepEqual(ci.describe('code:ui/hub.mjs').owners,['desktop.extensions']);
 assert.deepEqual(ci.describe('code:tool/style.css').owners,['desktop.extensions']);
});

test('hover deduplicates identical pointer coordinates, cancels on hide and readout clear leaves zero residue',()=>{
 let rafCb=null,timerCb=null,hitCalls=0,shown=0,hidden=0;
 const stageHandlers=new Map(),docHandlers=new Map();
 const targetEl={};
 const doc={
  hidden:false,
  defaultView:{
   requestAnimationFrame(fn){rafCb=fn;return 1;},
   cancelAnimationFrame(){rafCb=null;},
   setTimeout(fn){timerCb=fn;return 7;},
   clearTimeout(){timerCb=null;},
   addEventListener(){},
  },
  elementFromPoint(){hitCalls++;return targetEl;},
  addEventListener(k,fn){docHandlers.set(k,fn);},
 };
 const stage={
  ownerDocument:doc,
  contains:el=>el===targetEl,
  addEventListener(k,fn){stageHandlers.set(k,fn);},
 };
 bindBoardHover(stage,{
  locate:()=>({key:'node:hub.map'}),
  show:()=>shown++,
  hide:()=>hidden++,
 });
 const onMove=stageHandlers.get('pointermove');
 onMove({buttons:0,pointerType:'mouse',isPrimary:true,clientX:120,clientY:180});
 assert(rafCb);rafCb();rafCb=null;
 assert.equal(hitCalls,1);
 // Stationary duplicate pointermove frames at identical coordinates are ignored before scheduling RAF.
 onMove({buttons:0,pointerType:'mouse',isPrimary:true,clientX:120,clientY:180});
 assert.equal(rafCb,null);
 assert.equal(hitCalls,1);
 assert(timerCb);timerCb();
 assert.equal(shown,1);
 assert.equal(hitCalls,2,'dwell expiry re-verifies target once');
 doc.hidden=true;
 docHandlers.get('visibilitychange')();
 assert.equal(hidden,1);

 // Minimal DOM harness for createBoardReadout residue-free teardown check.
 const makeEl=tag=>{
  const attrs=new Map(),props=new Map(),dataset={};
  const children=[];
  const el={
   tag,dataset,hidden:false,inert:false,textContent:'',children,
   style:{
    width:'',
    setProperty(k,v){props.set(k,v);},
    removeProperty(k){props.delete(k);},
    getPropertyValue(k){return props.get(k)||'';},
   },
   setAttribute(k,v){attrs.set(k,String(v));},
   toggleAttribute(k,force){if(force)attrs.set(k,'');else attrs.delete(k);},
   append(...els){children.push(...els);},
   replaceChildren(...els){children.length=0;children.push(...els);},
   querySelector(sel){
    if(sel==='svg')return svgEl;
    if(sel==='.hub-flow-in b')return flowInB;
    if(sel==='.hub-flow-out b')return flowOutB;
    if(sel==='circle.hub-in')return circleIn;
    if(sel==='text')return textEl;
    return makeEl('span');
   },
   set innerHTML(_){
    const head=makeEl('div');head.append(makeEl('svg'),makeEl('span'),makeEl('span'));
    children.length=0;
    children.push(head,makeEl('h2'),makeEl('p'),makeEl('div'),makeEl('dl'),barEl,makeEl('div'));
   },
  };
  return el;
 };
 const svgEl=makeEl('svg'),flowInB=makeEl('b'),flowOutB=makeEl('b'),circleIn=makeEl('circle'),textEl=makeEl('text');
 const barEl=makeEl('div');barEl.append(makeEl('i'),makeEl('i'));
 const readoutStage={ownerDocument:{createElement:makeEl},append(el){this.panel=el;}};
 const readout=createBoardReadout(readoutStage);
 readout.show({
  id:'hub.map',type:'node',kind:'诊断工具',name:'工程主板',accent:'#b89bf9',detail:'中枢/AIDEBUG/map.mjs',
  incoming:3,outgoing:2,readout:[],verification:{state:'pass',label:'已通过',detail:''},
 });
 assert.equal(readoutStage.panel.dataset.target,'hub.map');
 assert.equal(readoutStage.panel.dataset.state,'pass');
 assert.equal(readoutStage.panel.style.getPropertyValue('--zone-ink'),'#b89bf9');
 readout.clear();
 assert.equal(readoutStage.panel.hidden,true);
 assert.equal('target' in readoutStage.panel.dataset,false);
 assert.equal('state' in readoutStage.panel.dataset,false);
 assert.equal(readoutStage.panel.style.getPropertyValue('--zone-ink'),'');
});
