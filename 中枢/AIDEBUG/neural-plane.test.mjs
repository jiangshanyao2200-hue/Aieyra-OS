import test from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {bindCanvasPan,createCanvasCamera} from '../UI/infinite-canvas.mjs';
import {reframeViews} from './neural-scene.mjs';
import {branchSymbol} from './branch-symbols.mjs';
import assert from 'node:assert/strict';
import {layoutSpace,layoutCodeCity,heartId,board,boardForSize,growthLayout,fitTerritories,createFibreRouter,layoutRouter,fibrePath} from './neural-space.mjs';
import {packNetwork,pickBuilding,intersectsViewport,trailingPadding,createNeuralRenderer} from './neural-renderer.mjs';
import {createCircuitLayer,examineBoard} from './board-observer.mjs';
import {buildBankFileList} from './map.mjs';
import {spaceLens} from './neural-space.mjs';
import {memberLayout} from './growth.mjs';
import {cityIndex} from './city-index.mjs';

const json=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));

// Run the real local handlers against a small, isolated stage. No desktop,
// telemetry or production navigation is mounted for gesture recovery tests.
function mapHandler(name,stage){
 const source=readFileSync(new URL('./map.mjs',import.meta.url),'utf8');
 const start=source.indexOf(' function '+name+'('),end=source.indexOf('\n }',start);
 assert(start>=0&&end>start,name+' must be a map handler');
 return runInNewContext('('+source.slice(start,end+3)+')',stage);
}

test('a held press cannot zoom away from its drag baseline, and releasing it allows anchored wheel zoom',()=>{
 const stageEl=new EventTarget();
 stageEl.ownerDocument=Object.assign(new EventTarget(),{defaultView:new EventTarget()});
 stageEl.dataset={};
 const camera=createCanvasCamera({min:.26,max:72,reduced:()=>true,paint(){}});
 const pan=bindCanvasPan(stageEl,camera,{point:p=>p,onMove(){stageEl.dataset.dragging='true';},onEnd(){delete stageEl.dataset.dragging;}});
 const zoom=mapHandler('zoomCanvas',{stageEl,camera,pan,panelDrag:{},page:{},hover:null,wheelCommit:false,markMoving(){}});
 const pointer=(type,x)=>stageEl.dispatchEvent(Object.assign(new Event(type),
  {pointerId:1,pointerType:'mouse',buttons:type==='pointerup'?0:1,button:0,clientX:x,clientY:100}));
 try{
  pointer('pointerdown',100);
  pointer('pointermove',103);
  zoom(-120,{x:100,y:100});
  assert.equal(camera.state.scale,1);
  pointer('pointermove',112);
  assert.deepEqual(camera.state,{x:12,y:0,scale:1});
  pointer('pointerup',112);
  zoom(-120,{x:112,y:100});
  assert(camera.state.scale>1);
  assert(Math.abs(camera.state.x+100*camera.state.scale-112)<1e-9);
 }finally{pan.destroy();}
});

test('resizing while inspecting or tracing preserves each return location and its own WASD pose',()=>{
 const layout=plane=>({plane,physical:new Map([['hub.growth',plane.growth],['hub.sensing',plane.sensing]]),
  files:new Map([['code:demo',plane.banks[0][4]]])});
 const wide=layout(boardForSize(1600,900)),narrow=layout(boardForSize(720,900));
 const project=(scene,id,pose)=>{
  const {viewW,viewH}=scene.plane;
  return spaceLens(viewW/2,viewH/2,pose).point(scene.physical.get(id)||scene.files.get(id));
 };
 const remember=(id,scale,orientation)=>{
  const p=project(wide,id,orientation);
  return {x:wide.plane.viewW/2+5-p.x*scale,y:wide.plane.viewH/2-3-p.y*scale,scale,orientation};
 };
 const current=remember('hub.sensing',4,{x:52,y:-9,dolly:420});
 const areaOrigin=remember('hub.growth',8);
 const inspectionOrigin=remember('code:demo',25,{x:-79,y:2,dolly:135});
 const trace=remember('hub.sensing',9,{x:40,y:20,dolly:-120});
 const state={last:{},metrics:{plane:narrow.plane},plane:wide.plane,physical:wide.physical,codeCityLayout:{buildings:wide.files},
  orbit:{tracing:{from:trace}},areaOrigin,inspectionOrigin,rememberView:()=>current,reframeViews,pan:{active:false},stopCamAnim(){},
  draw(){state.plane=narrow.plane;state.physical=narrow.physical;state.codeCityLayout={buildings:narrow.files};},
  camera:{set(value){Object.assign(current,value);}}};
 const entries=[[current,'hub.sensing'],[areaOrigin,'hub.growth'],[inspectionOrigin,'code:demo'],[trace,'hub.sensing']];
 const check=scene=>{
  for(const [view,id] of entries){
   const p=project(scene,id,view.orientation);
   assert(Math.abs(view.x+p.x*view.scale-scene.plane.viewW/2-5)<1e-8,id+' x');
   assert(Math.abs(view.y+p.y*view.scale-scene.plane.viewH/2+3)<1e-8,id+' y');
  }
 };
 mapHandler('reflow',state)();
 check(narrow);
 const origin={x:0,y:0,scale:1};
 reframeViews([origin,...entries.map(([view])=>view),trace,null],narrow,wide);
 check(wide);
 assert.deepEqual(origin,{x:0,y:0,scale:1});
});

test('returning to an unchanged graph restores the selected relationship layer exactly once',()=>{
 const element=tag=>({tag,children:[],attrs:{},style:{setProperty(){}},setAttribute(k,v){this.attrs[k]=v;},
  replaceChildren(){this.children=[];},append(...nodes){for(const n of nodes)this.children.push(...(n.tag==='fragment'?n.children:[n]));}});
 const doc={defaultView:{},createElementNS:(_,tag)=>element(tag),createDocumentFragment:()=>element('fragment')};
 const layer=createCircuitLayer({ownerDocument:doc},()=>true);
 const a={x:5,y:10,radius:10},b={x:75,y:10,radius:10};
 const sample=new Map([[0,{from:'a',to:'b',out:true,path:[a,{x:20,y:12},{x:45,y:9},b]}]]);
 layer.bind(new Map([['a',a],['b',b]]));layer.project(spaceLens(320,190));
 const lines=()=>layer.layer.children[0].children.filter(item=>item.attrs.class==='hub-inspected-line').length;
 let updates=0;
 const state={doc,page:{id:'hub-view'},navigation:{is:()=>true},focusId:'a',revision:'wide',
  applyFocusGraph(id){assert.equal(id,'a');updates++;layer.show({origin:a,sample},true);},
  measureCanvas(){},reflow(){},camera:{repaint(){}},resize:{observe(){}},attachTelemetry(){},generation:1,
  refresh(){},inspected:{mount(){}},growth:{start(){}}};
 const resume=mapHandler('startMap',state);
 state.applyFocusGraph('a');assert.equal(lines(),1);
 layer.clear();assert.equal(lines(),0);
 resume();assert.equal(lines(),1);assert.equal(updates,2);
 layer.clear();
 state.reflow=()=>{state.revision='narrow';state.applyFocusGraph('a');};
 resume();assert.equal(lines(),1);assert.equal(updates,3);
});

test('unpainted file pads cannot capture a click while the canvas context is lost',()=>{
 const canvas=Object.assign(new EventTarget(),{style:{},dataset:{},getContext:()=>({})});
 const renderer=createNeuralRenderer(canvas,()=>{});
 const file={id:'code:a.mjs',x:32,y:64,radius:10};
 renderer.load(new Map(),[],{codeCity:{buildings:new Map([[file.id,file]])}});
 const pick=mapHandler('pickBuilding',{renderer,lens:spaceLens(320,190),metrics:{},svgPoint:p=>p,camera:{state:{x:0,y:0,scale:1}}});
 const event={clientX:file.x,clientY:file.y};
 assert.equal(pick(event)?.id,file.id);
 canvas.dispatchEvent(new Event('contextlost',{cancelable:true}));
 assert.equal(pick(event),null);
 canvas.dispatchEvent(new Event('contextrestored'));
 assert.equal(pick(event)?.id,file.id);
 renderer.dispose();
});

function arrange(reverse=false,plane=board){
 const net=json('network.json'),city=json('code-city.json');
 const nodes=net.nodes.slice();
 for(const c of city.components)nodes.push({id:c.id,zone:'dev.library',kind:'lib-comp'});
 for(const d of json('知识库/素材库/全量索引.json').chapters)nodes.push({id:'kb:'+d.rel,kind:'kb-doc',zone:d.kind==='logic'?'dev.functions':'dev.library'});
 for(let i=0;i<10;i++)nodes.push({id:'kb:功能素材库/'+i+'.md',zone:'dev.functions',kind:'kb-doc'});
 for(let i=0;i<52;i++)nodes.push({id:'kb:'+i,zone:'dev.knowledge',kind:'kb-doc'});
 if(reverse)nodes.reverse();
 const roots=new Map(),areas=new Map();
 for(const n of nodes){if(!areas.has(n.zone))areas.set(n.zone,[]);areas.get(n.zone).push(n);}
 for(const [zone,list] of areas){
  const root=list.find(n=>n.id===({'dev.library':'hub.library','dev.functions':'hub.functions','dev.knowledge':'hub.knowledge','runtime.immune':'runtime.immune'})[zone])||{id:zone,zone};
  if(!list.includes(root))list.push(root);
  roots.set(zone,root);
 }
 const space=layoutSpace(areas,roots,new Map(),{},net.edges,plane);
 return {...space,city,nodes};
}
test('live growth retains existing seats and every inter-area dependency through a thousand leaves',()=>{
 const zone='runtime.immune',a={id:zone,zone},b={id:'runtime.core',zone:'runtime.core'};
 const roots=new Map([[a.zone,a],[b.zone,b]]);
 const leaves=Array.from({length:1000},(_,i)=>({id:['desktop','contacts','workspace','matrix'][i%4]+'.'+i,zone}));
 for(const plane of [board,boardForSize(390,700)]){
  let previous;
  for(const n of [17,18,50,250,1000,250,17]){
   const members=leaves.slice(0,n),edges=members.map(({id},i)=>({from:id,to:i%7?a.id:b.id}));
   const areas=new Map([[zone,[a,...members]],[b.zone,[b]]]);
   const {physical}=layoutSpace(areas,roots,new Map(),{},edges,plane,previous);
   assert.equal(physical.size,n+2);
   const points=members.map(m=>physical.get(m.id));
   assert.equal(new Set(points.map(p=>p.seat)).size,n);
   for(const e of edges)assert(physical.has(e.from)&&physical.has(e.to));
   for(const [i,p] of points.entries()){
    assert(p.family&&p.radius>1,p.id);
    if(n===18&&previous.has(p.id)){
     const old=previous.get(p.id);
     assert.equal(p.seat,old.seat);
     assert(Math.hypot(p.x-old.x,p.y-old.y)<5,p.id);
    }
    for(let j=0;j<i;j++){
     const q=points[j],r=p.radius+q.radius;
     if(Math.abs(q.x-p.x)<r)assert(Math.hypot(q.x-p.x,q.y-p.y)>r,p.id+' '+q.id);
    }
   }
   previous=physical;
  }
 }
});
test('growth anchors the center while sensing keeps an independent target',()=>{
 const {physical,regions}=arrange(),p=physical.get('hub.growth'),heart=physical.get(heartId);
 assert.ok(p?.growth);assert.equal([...physical.values()].filter(node=>node.growth).length,1);
 assert.equal(p.x,board.viewW/2);assert.equal(p.y,board.viewH/2);assert.equal(p.y,growthLayout.y);assert.ok(p.x-p.radius>heart.x+heart.radius);
 for(const district of regions.values())assert.ok(p.radius>=district.center.radius);
 for(const other of physical.values()){
  if(other===p)continue;
  assert.ok(Math.hypot(p.x-other.x,p.y-other.y)>p.radius+other.radius+8,other.id);
 }
});
test('all 27 map proportions keep growth centered and the overview clear of both bottom corners',()=>{
 for(let level=15;level<=41;level++){
  const width=level*24,height=600,plane=boardForSize(width,height);
  const {physical,city}=arrange(false,plane),growth=physical.get('hub.growth');
  assert.equal(growth.x,plane.viewW/2);
  assert.equal(growth.y,plane.viewH/2);
  const dock={width:128,y:height-128},tools={x:width-174,y:height-52};
  const fit=fitTerritories(plane,width,height,dock,tools);
  assert(Math.abs(fit.x+growth.x*fit.scale-width/2)<.01,'screen centre at '+level);
  const clear=(point,r,id)=>{
   const x=fit.x+point.x*fit.scale,y=fit.y+point.y*fit.scale,pad=r*fit.scale;
   assert(x>=pad&&x+pad<=width&&y>=pad&&y+pad<=height,id+' at '+level);
   assert(x-pad>=dock.width||y+pad<=dock.y,'dock '+id+' at '+level);
   assert(x+pad<=tools.x||y+pad<=tools.y,'tools '+id+' at '+level);
  };
  for(const p of physical.values())clear(p,p.radius,p.id);
  for(const block of layoutCodeCity(city,physical,plane).blocks)clear(block.center,block.extent,block.id);
  for(const count of [3,50,100,200]){
   for(const {point} of memberLayout(count,plane.growth,3)){
    clear(point,point.step/2,'growth');
    for(const p of physical.values())assert(Math.hypot(point.x-p.x,point.y-p.y)>p.radius+point.step/2,p.id+' at '+level);
   }
  }
 }
});

test('growth stays at the screen centre with a full-size portrait and fractional DPI',()=>{
 for(const [width,height] of [[1281.6,666.4],[1280,664],[1440,820],[1920,960]]){
  const plane=boardForSize(width,height),dock={width:190.86,y:height-190.86};
  const fit=fitTerritories(plane,width,height,dock,{x:width-204,y:height-52});
  assert(Math.abs(fit.x+plane.growth.x*fit.scale-width/2)<.01);
  assert(Math.abs(fit.y+plane.growth.y*fit.scale-height/2)<4);
  assert(fit.scale>.95*Math.min((width-12)/plane.viewW,(height-44)/plane.viewH));
 }
});

test('reuse bends on a status update only while every obstacle and reverse edge agree',()=>{
 const a={id:'a',x:0,y:0,radius:12},b={id:'b',x:540,y:0,radius:12};
 const obstacle={id:'region',x:260,y:-89,radius:43,region:true};
 const points=new Map([a,b,obstacle].map(p=>[p.id,p]));
 const path=createFibreRouter(points.values())(a,b);
 const edges=new Map([['a->b',{path}]]);
 const next=structuredClone(points),from=next.get('a'),to=next.get('b');
 from.state='working';
 const router=layoutRouter(next,points,edges),warm=router(from,to);
 assert.equal(warm[1],path[1]);assert.equal(warm[2],path[2]);
 assert.equal(warm[0],from);assert.equal(warm[3],to);
 assert.deepEqual(router(from,to,true),createFibreRouter(next.values())(from,to,true));
 assert.notEqual(router(from,to,true)[1],path[1]);
 for(const change of [{x:210},{radius:55},{region:false},{heart:true},{growth:true}]){
  next.set('region',{...obstacle,...change});
  const changed=layoutRouter(next,points,edges)(from,to);
  assert.notEqual(changed[1],path[1]);
  assert.deepEqual(changed,createFibreRouter(next.values())(from,to));
 }
});

test('secondary branches are real dependencies and every source center keeps its files outside the icon',()=>{
 const real=new Set(json('network.json').edges.map(e=>e.from+'|'+e.to));
 for(const plane of [board,boardForSize(640,665),boardForSize(390,700)]){
  const {physical,city}=arrange(false,plane),code=layoutCodeCity(city,physical,plane);
  const children=[...physical.values()].filter(p=>p.parent);
  assert(children.some(p=>p.zone==='dev.aidebug'));
  for(const p of children){
   const owner=physical.get(p.parent);
   assert(owner.branch&&owner.zone===p.zone&&real.has(owner.id+'|'+p.id),p.id);
  }
  for(const block of code.blocks){
   const sites=[...code.buildings.values()].filter(p=>p.block===block.id);
   assert.equal(sites.length,block.count);
   for(const [i,p] of sites.entries()){
    const d=Math.hypot(p.x-block.center.x,p.y-block.center.y);
    assert(d>Math.SQRT2*(block.radius+p.radius)&&d+p.radius<block.extent,p.id);
    for(let j=0;j<i;j++){
     const q=sites[j],rr=p.radius+q.radius;
     assert(Math.abs(p.x-q.x)>rr||Math.abs(p.y-q.y)>rr,p.id+' '+q.id);
    }
   }
  }
 }
});
for(const plane of [boardForSize(1180,666),boardForSize(640,665)]){
const mode=plane.vertical?'portrait':'landscape';
test(mode+' growth sectors conserve every member and stay clear of all centers at group boundaries',()=>{
 const {physical,viewW,viewH}=arrange(false,plane),center=plane.growth;
 for(const count of [0,1,2,3,4,8,11,12,13,31,32,60,61,119,120,121,160,201,300,1000,2048,5000]){
  const occupied=new Set(),sectors=memberLayout(count,center);
  let cursor=0;
  assert.ok(sectors.length<=12);
  for(const {point,start,end,points} of sectors){
   assert.equal(start,cursor);assert.equal(end-start,points.length);cursor=end;
   const dx=(point.x-center.x)/center.rx,dy=(point.y-center.y)/center.ry;
   assert.ok(Math.abs(dx*dx+dy*dy-1)<1e-8);
   for(const q of sectors)if(q.point!==point)
    assert.ok(Math.hypot(point.x-q.point.x,point.y-q.point.y)>point.step);
   for(const {x,y,step} of points){
    assert.ok([x,y,step].every(Number.isFinite)&&step>0);
    assert.ok(x-step/2>230&&x+step/2<viewW-230);
    assert.ok(y-step/2>230&&y+step/2<viewH-230);
    assert.ok(Math.hypot(x-point.x,y-point.y)+step*.5<=point.step*.51);
    assert.ok(!occupied.has(x+','+y));occupied.add(x+','+y);
    for(const p of physical.values())assert(Math.hypot(x-p.x,y-p.y)>step*.3+p.radius,p.id);
   }
  }
  assert.equal(cursor,count);assert.equal(occupied.size,count);
  if(count>2){
   assert(sectors.some(s=>s.point.x<center.x)&&sectors.some(s=>s.point.x>center.x));
  }
 }
});
test(mode+' territories preserve ownership while sensing, growth and source files have their own space',()=>{
 const {physical,viewW,viewH,regions,city}=arrange(false,plane),heart=physical.get(heartId),growth=physical.get('hub.growth');
 assert.equal(regions.size,9);
 assert.equal(regions.get('dev.functions').root.id,'hub.functions');
 assert.equal(regions.get('dev.library').root.id,'hub.library');
 assert(heart.heart&&growth.growth);
 assert.equal(heart.radius,growth.radius);
 const centers=[...regions.values()].map(r=>r.center);
 assert.deepEqual(centers.map(p=>p.zone).sort(),json('network.json').zones.map(z=>z.id).sort());
 assert(new Set(centers.map(p=>p.x)).size>4&&new Set(centers.map(p=>p.y)).size>4);
 for(const p of physical.values()){
  if(p===growth||p===heart)continue;
  const {bounds:t}=regions.get(p.zone);
  assert(p.x-p.radius>t.minU&&p.x+p.radius<t.maxU&&p.y-p.radius>t.minV&&p.y+p.radius<t.maxV,p.id);
  assert(Math.hypot(p.x-heart.x,p.y-heart.y)>heart.radius+p.radius+48,p.id);
 }
 const code=layoutCodeCity(city,physical,plane);
 assert.equal(code.buildings.size,city.buildings.length);
 for(const p of code.buildings.values()){
  assert(p.x>0&&p.x<viewW&&p.y>0&&p.y<viewH);
  for(const q of physical.values())assert(Math.hypot(p.x-q.x,p.y-q.y)>p.radius+q.radius,p.id+' '+q.id);
 }
 assert(heart.radius>43&&viewW>2000&&viewH>1200);
 const reversed=arrange(true,plane).physical;
 for(const [id,p] of physical){
  const copy=reversed.get(id);
  assert.deepEqual([p.x,p.y],[copy.x,copy.y],id);
  for(const [other,q] of physical){
   if(id===other)continue;
   assert(Math.hypot(p.x-q.x,p.y-q.y)>p.radius+q.radius+3,id+' '+other);
  }
 }
});
}
test('routes share a layout index and preserve caption clearance across cell boundaries',()=>{
 const a={x:0,y:0,radius:10},b={x:640,y:0,radius:16};
 const root={x:320,y:-89,radius:43,region:true};
 const route=createFibreRouter([a,root,b].values());
 assert.equal(route(a,b)[1].y,152*.32);
 assert.equal(route(a,b,true)[1].y,152*.42);
 // The reverse path also has to clear the body above the caption.
 assert.equal(route(b,a,true)[1].y,152*.34);
 const start={...a,region:true},end={x:150,y:480,radius:9};
 assert.notDeepEqual(createFibreRouter([start,end])(start,end),fibrePath(start,end));
 const heart={x:320,y:-115,radius:76,heart:true};
 assert(createFibreRouter([a,heart,b])(a,b)[1].y<0,'clear stacked readings');
 const far={...heart,x:790,y:0};
 assert.deepEqual(createFibreRouter([a,far,b])(a,b),fibrePath(a,b));
});
test('one real component has a single searchable entry and render target with source connections',()=>{
 const {physical,nodes,city}=arrange(),placed=layoutCodeCity(city,physical);
 const mesh=packNetwork(physical,[],{codeCity:placed}),index=cityIndex(city,nodes);
 assert(!placed.campus);
 const orphan=layoutCodeCity(city,new Map());
 assert(!orphan.campus);
 assert.equal(orphan.components.size,0);
 assert.equal(orphan.reuse.length,0);
 assert.equal(mesh.files.length,placed.buildings.size);
 for(const c of city.components){
  assert.equal(index.rows.filter(r=>r.id===c.id).length,1);
  assert.equal(index.byId.get(c.id).type,'元件');
  assert.equal(mesh.items[mesh.lookup.get(c.id)].p,physical.get(c.id));
  assert.equal(placed.components.get(c.id).x,physical.get(c.id).x);
  assert(mesh.connectors.some(e=>e.reuse?.component===c.id),c.id);
 }
});
test('Existing UI components and manuals have compact accessible map identities',()=>{
 const root=new URL('./知识库/',import.meta.url);
 const {components}=JSON.parse(readFileSync(new URL('素材库/registry.json',root),'utf8'));
 const paths=new Set(),titles=new Set();
 const verify=entry=>{
  const [name,d]=branchSymbol(entry)||[];
  assert(name&&[...name].length<=12,entry.component?.id||entry.docPath);
  assert.match(d,/^M[-0-9. MHVQLACSZ]+$/);
  return {name,d};
 };
 for(const component of components){
  const {name,d}=verify({kind:'lib-comp',component});
  assert(!paths.has(d)&&!titles.has(name),name);paths.add(d);titles.add(name);
 }
 const books=new Set();
 for(const prefix of ['','共识/','共识/模块/']){
  for(const f of readdirSync(new URL(prefix||'.',root)).filter(x=>x.endsWith('.md'))){
   const {name}=verify({kind:'kb-doc',docPath:prefix+f});
   assert(!books.has(name),name);books.add(name);
  }
 }
 assert(books.size>=30&&paths.size>=41);
 assert.equal(branchSymbol({kind:'lib-comp',component:{id:'toString'}}),undefined);
 assert.equal(branchSymbol({kind:'kb-doc',docPath:'新增文档.md'}),undefined);
});

import {signalTiming,cornerRatio} from './neural-space.mjs';

test('screen distance and event age govern a single bounded interval for links and endpoints',()=>{
 const a=signalTiming(600*.5),b=signalTiming(1200*.25);
 assert.deepEqual(a,b);
 for(const length of [0,1,490,1010,30000]){
  const clock=signalTiming(length);
  assert(clock.travel>=340&&clock.travel<=480);
  assert(clock.total===clock.arrival+clock.tail&&clock.total<=668);
  assert.equal(signalTiming(length,clock.total),null);
  assert.equal(signalTiming(length,5000),null);
  const late=signalTiming(length,clock.total-1);
  assert.equal(late.total-late.age,1);
 }
 assert.equal(cornerRatio({heart:true}),cornerRatio({heart:true},1));
 assert.equal(cornerRatio({region:true}),cornerRatio({region:true},1));
 assert.equal(cornerRatio({}),1);assert(cornerRatio({},1)<.4);
});

import energyProbe from './neural-energy.cjs';

test('energy probe distinguishes a living foreground portrait from a sleeping ring',()=>{
 const read=(mode,before,after,changes={})=>energyProbe.correctWake({mode,before,after,resting:true,restAfter:false,reduced:false,...changes});
 assert.equal(read('live',4,4),true);
 assert.equal(read('idle',0,4),true);
 assert.equal(read('static',0,0),true);
 assert.equal(read('live',0,4),false);
 assert.equal(read('live',4,0),false);
 assert.equal(read('idle',4,4),false);
 assert.equal(read('idle',0,0),false);
 assert.equal(read('static',0,4),false);
 assert.equal(read('idle',0,4,{resting:false}),false);
 assert.equal(read('live',4,4,{restAfter:true}),false);
});

test('reduced motion keeps both foreground and waking halo instruments still',()=>{
 for(const mode of ['live','static','idle']){
  const result={resting:true,restAfter:false,mode,reduced:true,before:0,after:0};
  assert.equal(energyProbe.correctWake(result),true);
  assert.equal(energyProbe.correctWake({...result,before:1}),false);
  assert.equal(energyProbe.correctWake({...result,after:1}),false);
 }
});

test('culling keeps curved fibres crossing the view when both terminals are offscreen',()=>{
 const point=(x,y)=>({x,y}),visible=path=>intersectsViewport(path,-20,-10,100,90);
 assert.equal(visible([point(-30,0),point(32,78),point(80,44),point(120,40)]),true);
 assert.equal(visible([point(-21,0),point(96,50),point(94,60),point(-40,40)]),true);
 assert.equal(visible([point(100,4),point(102,16),point(130,88),point(200,115)]),true);
 for(const [x,y] of [[-23,13],[101,0],[4,-11],[19,100]])assert.equal(visible(Array(4).fill(point(x,y))),false);
});

test('the moving atlas leads a pan without increasing its requested area or losing the return margin',()=>{
 const lead=trailingPadding(-2,98,0,120),back=trailingPadding(24,124,0,120);
 assert.equal(lead,.51);assert.equal(back,.15);
 assert.equal(lead+back,.66);
 assert.equal(trailingPadding(-1,121,0,120),.33);
 assert.equal(trailingPadding(0,120,0,120),.33);
 for(const start of [-24,-1,0,20,42,98]){
  const lo=trailingPadding(start,start+100,0,120),hi=.66-lo;
  assert(lo>=.149&&hi>=.149);
  assert.equal((start+100+hi*100)-(start-lo*100),166);
 }
});

test('continuous wheel zoom-out reuses the moving atlas within budget and culls offscreen terminals and pads',()=>{
 const counts={arc:0,roundRect:0,rect:0};
 const make=()=>{
  const listeners=new Map();
  const c={style:{},dataset:{},width:0,height:0,ownerDocument:{createElement:make},after(el){this.overlay=el;},setAttribute(){},
   getContext:()=>ctx,addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k),remove(){}};
  const ctx=new Proxy({canvas:c,arc(x,y){
   if(x===135&&y===115)counts.source=(counts.source||0)+1;
   else counts.arc++;
  },roundRect(){counts.roundRect++;},rect(){counts.rect++;}},{
   get:(o,k)=>o[k]??(()=>{})
  });
  return c;
 };
 const points=new Map([
  ['near',{id:'near',x:120,y:100,radius:14,color:'#6ab6ff'}],
  ['nearRegion',{id:'nearRegion',x:180,y:140,radius:26,region:true,color:'#6ab6ff'}],
  ['farNode',{id:'farNode',x:3400,y:2600,radius:14,color:'#efa85f'}],
  ['farRegion',{id:'farRegion',x:3600,y:2700,radius:28,region:true,color:'#efa85f'}],
 ]);
 const buildings=new Map([
  ['code:near.mjs',{id:'code:near.mjs',x:135,y:115,radius:3,color:'#6ab6ff',form:'module'}],
  ['code:far.mjs',{id:'code:far.mjs',x:3450,y:2650,radius:3,color:'#efa85f',form:'module'}],
 ]);
 const canvas=make(),lens=spaceLens(640,380);
 const renderer=createNeuralRenderer(canvas,()=>{});
 renderer.load(points,[{from:'near',to:'farNode',path:[points.get('near'),points.get('near'),points.get('farNode'),points.get('farNode')]}],{
  codeCity:{buildings,components:new Map(),edges:[],reuse:[],bridges:[]}
 });
 // Focused quadrant paint: offscreen farNode, farRegion and far.mjs pad batch must be culled.
 renderer.paint(lens,{width:1280,height:760,x:0,y:0,scale:1.1,relative:1.1,ratio:2},{focus:'near'});
 const focusedArcs=counts.arc;
 assert.equal(counts.source,2,'the visible source emits one outline and one fill');
 assert.equal(counts.rect,0,'the source is a circular terminal on the overview');
 assert(focusedArcs<=3,'offscreen terminals and selection halos must not emit arc paths');

 // 6-step continuous wheel zoom-out at 2x DPR wide viewport keeps pixel budget < 2.32M without cascading base redraws.
 const startBase=+canvas.dataset.baseFrame;
 for(const scale of [2.1,1.68,1.32,1.02,0.76,0.54]){
  renderer.paint(lens,{width:1280,height:760,x:-scale*80,y:-scale*50,scale,relative:scale,ratio:2},{moving:true});
  assert(canvas.width*canvas.height<2320000,`atlas pixel budget exceeded at scale ${scale}: ${canvas.width}x${canvas.height}`);
 }
 const zoomOutRedraws=+canvas.dataset.baseFrame-startBase;
 assert(zoomOutRedraws<=3,`expected bounded atlas reallocations across 6 zoom-out steps, got ${zoomOutRedraws}`);
 renderer.dispose();
});

test('signal overlay uses GPU context without willReadFrequently, pickBuilding matches low-zoom circle and nearest site, and suspend retains zoom',()=>{
 const overlayContexts=[];
 const make=(isOverlay=false)=>{
  const listeners=new Map();
  const c={style:{},dataset:{},width:0,height:0,ownerDocument:{createElement:()=>make(true)},after(el){this.overlay=el;},setAttribute(){},
   getContext:(kind,opts)=>{
    if(isOverlay)overlayContexts.push({kind,opts});
    return ctx;
   },
   addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k),remove(){}};
  const ctx=new Proxy({canvas:c},{get:(o,k)=>o[k]??(()=>{})});
  return c;
 };
 // 1. Signal overlay must NOT force software rasterization with willReadFrequently:true
 const canvas=make(false),lens=spaceLens(640,380);
 const a={id:'code:a.mjs',x:32,y:64,radius:10,color:'#6ab6ff',form:'module'};
 const b={id:'code:b.mjs',x:44,y:64,radius:10,color:'#82e6db',form:'module'};
 const buildings=new Map([[a.id,a],[b.id,b]]);
 const renderer=createNeuralRenderer(canvas,()=>{});
 renderer.load(new Map([['n',{id:'n',x:100,y:100,radius:14,color:'#6ab6ff'}]]),[],{
  codeCity:{buildings,components:new Map(),edges:[],reuse:[],bridges:[]}
 });
 renderer.paint(lens,{width:640,height:380,x:0,y:0,scale:0.4,relative:0.4,ratio:1},{
  moving:true,now:100,
  ripples:[{target:'n',start:0,duration:500,kind:'nav'}]
 });
 assert.equal(overlayContexts.length,1);
 assert.notEqual(overlayContexts[0].opts?.willReadFrequently,true,'signal overlay must not request willReadFrequently:true');

 // 2. Low-zoom circle hit test: radius=10, zoom=0.4 => drawn circle radius r=8.
 // Corner (32+6.5, 64+6.5) has dist=9.19 > 8 (outside circle, inside rounded-rect) -> must NOT hit!
 const mesh=packNetwork(new Map(),[],{codeCity:{buildings}});
 assert.equal(pickBuilding(mesh,{x:38.5,y:70.5},0.4),null,'low-zoom corner outside circle must not hit');
 assert.equal(pickBuilding(mesh,{x:37.5,y:69.5},0.4)?.id,'code:a.mjs','point inside low-zoom circle must hit');
 // Overlapping candidates at high zoom: point (42,64) is dist=2 from b(44,64) vs dist=10 from a(32,64) -> must pick nearest (b).
 assert.equal(pickBuilding(mesh,{x:42,y:64},2)?.id,'code:b.mjs','overlapping pads must pick nearest site');

 // 3. After suspend() clears moving atlas, renderer.pick must retain lastZoom (0.4*lens.zoom) instead of degrading to 1.
 // Point (23,64) is dist=9 from a(32,64): outside r=8 (zoom=0.4) but inside r=10 (zoom=1).
 renderer.suspend();
 assert.equal(renderer.pick({x:23,y:64}),null,'suspend must not reset pick zoom to 1');
 const viewport={width:640,height:380,x:0,y:0,scale:.4,relative:.4,ratio:1};
 renderer.paint(lens,viewport,{codeFocus:a.id});
 assert.equal(renderer.pick({x:23,y:64}),a,'selected square covers its visible side');
 assert.equal(renderer.pick({x:41,y:64}),a,'selected mark sits above adjacent small circles');
 assert.equal(renderer.pick({x:22,y:54}),null,'rounded corners stay outside');
 renderer.paint(lens,{...viewport,scale:.08},{codeFocus:a.id});
 assert.equal(renderer.pick({x:78,y:64}),a,'the four-pixel dot extends beyond the grid cell');
 renderer.paint(lens,viewport,{});
 assert.equal(renderer.pick({x:23,y:64}),null,'clearing focus restores the small circle');
 renderer.dispose();
});

test('examineBoard bank inspection uses indexed edges and matches full-scan results exactly',()=>{
 const {physical,regions,city,nodes}=arrange(false,board);
 const code=layoutCodeCity(city,physical,board);
 const nodesMap=new Map(nodes.map(n=>[n.id,n]));
 const meta=Object.fromEntries([...regions.keys()].map(z=>[z,{label:z,domainLabel:'域',accent:'#88d6ff',desc:''}]));
 const target=code.blocks[0];
 assert.ok(target,'expected at least one code block');
 const res=examineBoard({id:target.id,type:'bank'},{regions,points:physical,city:code,nodes:nodesMap,edges:json('network.json').edges,meta});
 assert.ok(res);
 // Independently compute exact incoming/outgoing cross-bank counts
 const sites=new Set([...code.buildings.values()].filter(b=>b.block===target.id).map(b=>b.id));
 const banks=new Map(code.blocks.map(b=>[b.id,b]));
 const seen=new Set();let expectedCross=0;
 const peerOf=k=>{const pt=physical.get(k),st=code.buildings.get(k)||code.components.get(k);return pt?regions.get(pt.zone)?.center:banks.get(st?.block)?.center;};
 for(const list of [code.edges,code.reuse,code.bridges]){
  for(const e of list||[]){
   const from=sites.has(e.from),to=sites.has(e.to);
   if(from===to||e.membership)continue;
   const other=peerOf(from?e.to:e.from);
   if(!other||other===target.center)continue;
   const pair=e.from+'>'+e.to;
   if(seen.has(pair))continue;
   seen.add(pair);expectedCross++;
  }
 }
 const crossEntry=res.readout.find(([k])=>k==='跨区连接');
 assert.equal(crossEntry[1],expectedCross);
});

test('buildBankFileList batches all bank files in one DocumentFragment with exact replay-compatible markup and map.mjs cleans pendingPreview/scrollTop',()=>{
 const city=json('code-city.json');
 const sites=city.buildings.filter(b=>b.block==='desktop');
 assert(sites.length>50,'expected large desktop bank');
 let listAppendCalls=0;
 const mk=tag=>{
  const node={
   tagName:tag.toUpperCase(),className:'',dataset:{},children:[],_text:'',
   get textContent(){return this.children.length?this.children.map(c=>typeof c==='string'?c:c.textContent).join(''):this._text;},
   set textContent(v){this._text=String(v);this.children=[];},
   append(...items){
    if(this.tagName==='OL')listAppendCalls++;
    for(const item of items){
     if(item?.tagName==='FRAGMENT')this.children.push(...item.children);
     else this.children.push(item);
    }
   },
   replaceChildren(...items){this.children=[];this.append(...items);},
   querySelector(sel){
    for(const c of this.children){
     if(typeof c==='string')continue;
     if((sel.startsWith('.')&&c.className===sel.slice(1))||c.tagName===sel.toUpperCase())return c;
     const nested=c.querySelector(sel);if(nested)return nested;
    }
    return null;
   }
  };
  return node;
 };
 const doc={createElement:mk,createDocumentFragment:()=>mk('fragment')};
 const list=buildBankFileList(doc,sites);
 assert.equal(listAppendCalls,1,'all <li> items must be appended to <ol> via a single DocumentFragment');
 assert.equal(list.children.length,sites.length);
 for(let i=0;i<sites.length;i++){
  const row=list.children[i],file=sites[i];
  assert.equal(row.dataset.bankFile,file.id);
  assert.equal(row.dataset.path,file.path);
  const shown=(row.querySelector('small')?.textContent||'')+row.querySelector('strong')?.textContent;
  assert.equal(shown,file.path);
  if(Number.isFinite(file.lines)){
   assert.equal(Number(row.dataset.lines),file.lines);
   assert.equal(row.querySelector('.hub-bank-lines')?.textContent,file.lines.toLocaleString('zh-CN')+' 行');
  }
 }
 // Verify map.mjs clears pendingPreview in detachBrief and resets scrollTop only after clearing docViewEl.
 const mapSrc=readFileSync(new URL('./map.mjs',import.meta.url),'utf8');
 assert.match(mapSrc,/function detachBrief\(\)\{[\s\S]*?win\.clearTimeout\(pendingPreview\)/);
 assert.match(mapSrc,/docViewEl\.replaceChildren\(\);\r?\n\s*if\(docViewEl\.scrollTop\)docViewEl\.scrollTop=0;/);
});
