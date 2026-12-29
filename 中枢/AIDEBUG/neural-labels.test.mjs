import test from 'node:test';
import assert from 'node:assert/strict';
import {chipMode,readingBounds,readingLines} from './neural-chip.mjs';
import {placeRouteLabels,placeNames,stateShape,createNeuralNames,bankLabelMode} from './neural-labels.mjs';
import {imagePath,traceMembers} from './neural-scene.mjs';
import {layoutSpace,layoutCodeCity,spaceLens,fibrePath,alongRoute,measureRoute,routePoint,routeFibre,networkSignature,detailProgress,advanceCamera,defaultPose,board} from './neural-space.mjs';
import {readCityGraph} from './hub.mjs';
import {packNetwork} from './neural-renderer.mjs';


test('directional dependency paths do not truncate at four hops or jump containment',()=>{
 const edges=['tap:0','0:1','1:2','2:3','3:4','4:5','5:6','6:7','7:1','branch:6','other:4','tap:peer','7:next'].map(edge=>{
  const [from,to]=edge.split(':');return {from,to};
 });
 const nodes=new Map(edges.flatMap(e=>[[e.from,{}],[e.to,{}]]));nodes.set('region',{});
 edges.push({from:'1',to:'region',membership:true},{from:'1',to:'private'});
 const trace=traceMembers('1',nodes,edges);
 assert.deepEqual(trace.slice().sort(),['0','1','2','3','4','5','6','7','branch','next','other','tap']);
 assert.deepEqual(traceMembers(imagePath[2],new Map(imagePath.slice(1).map(id=>[id,{}])),edges),imagePath.slice(1));
});

function assertSeparate(rects,w,h){
 for(const [i,a] of rects.entries()){
  assert(a.x>=0&&a.y>=0&&a.x+a.w<=w&&a.y+a.h<=h,JSON.stringify(a));
  for(const b of rects.slice(i+1))
   assert(a.x+a.w<=b.x||a.y+a.h<=b.y||b.x+b.w<=a.x||b.y+b.h<=a.y,JSON.stringify({a,b}));
 }
}
test('source banks follow available screen space at overview and in a dense selection',()=>{
 const width=360;
 assert.equal(bankLabelMode(width*.279,1180,1,2,false),'bank');
 assert.equal(bankLabelMode(width*.134,640,1,1,false),'');
 assert.equal(bankLabelMode(width*2.844,1180,10.18,7.99,true),'files');
 assert.equal(bankLabelMode(width*2.844,1180,10.18,7.99,false),'bank');
 assert.equal(bankLabelMode(430,640,6,2,true),'files');
 assert.equal(bankLabelMode(330,640,6,2,true),'bank');
 assert.equal(bankLabelMode(660,1180,7,16,false),'files');
});
test('a persistent service status finds a distant clear row without moving the growth label',()=>{
 const width=756,height=746;
 const point={id:'core.image-service',x:436,y:341,r:8,width:142,status:true};
 const keep=[{x:0,y:0,w:width,h:300},{x:0,y:380,w:width,h:305}];
 const names=[{x:0,y:300,w:width,h:80}];
 const [status]=placeRouteLabels([point],[point],{width,height,keep,names});
 assertSeparate([...keep,...names,status.box],width,height);
 assert.equal(status.box.w,point.width);
 assert(status.length>300&&status.angle>0);
 assert.equal(keep.length,2);
});
test('the compact service status fits beside the native dock even with a count',()=>{
 const width=320,height=594;
 const keep=[{x:0,y:0,w:width,h:403},{x:0,y:403,w:190.86,h:191},{x:191,y:550,w:129,h:44}];
 for(const w of [142,190]){
  const point={id:'core.image-service',x:169,y:209,r:6,width:w,status:true};
  const [status]=placeRouteLabels([point],[point],{width,height,keep});
  assertSeparate([...keep,status.box],width,height);
  assert(status.box.w>=120&&status.box.w<w&&status.box.h===26);
 }
});
test('seven route stops share no hit boxes and expose status beyond color',()=>{
 const width=550,height=350;
 const points=Array.from({length:7},(_,i)=>({id:imagePath[i],width:i===3?108:90,x:188+Math.cos(i)*55,y:176+Math.sin(i)*55,r:10}));
 const keep=[{x:width/2-96,y:8,w:192,h:37}];
 const boxes=placeRouteLabels(points,points,{width,height,keep});
 assert.equal(boxes.length,7);
 assertSeparate([...keep,...boxes.map(x=>x.box)],width,height);
 assert.deepEqual(boxes,placeRouteLabels(points,points,{width,height,keep}));
 assert.equal(stateShape(''), '');
 assert.notEqual(stateShape('等待核对'),stateShape('已完成'));
});

test('overview titles leave source cores clickable before any keyboard interaction',()=>{
 const hub={id:'hub.library',x:70,y:220,r:17,width:104,lines:1,region:true,priority:6000};
 const bounds={w:320,h:594},zoom=.12;
 const [defaultTitle]=placeNames([hub],zoom,bounds);
 const core={x:63,y:defaultTitle.box.y+2,w:8,h:8};
 const [title]=placeNames([hub],zoom,{...bounds,cores:[core]});
 assert(title.visible);
 assertSeparate([title.box,core],bounds.w,bounds.h);
});
test('labels adapt to the lens at rest, retaining every identity and a minimum font size',()=>{
 const w=1620,h=900;
 const nodes=Array.from({length:10*6},(_,i)=>['node-'+i,{x:90+150*(i%10),y:95+139*Math.floor(i/10),radius:16}]);
 const before=JSON.stringify(nodes),data=new Map(nodes);
 for(const x of [-46,-18,0,18,46]){
  const projected=[...spaceLens(w/2,h/2,{x}).project(data)];
  for(const zoom of [.2,.38,.65,.8,1.3]){
   const points=projected.map(([id,t],i)=>({id,width:65,lines:1,priority:i%9,r:t.radius*t.scale*zoom,x:t.x*zoom,y:t.y*zoom,region:i%9===8}));
   const names=placeNames(points,zoom,{w:w*zoom,h:h*zoom});
   assert.equal(names.length,nodes.length);
   const shown=names.filter(n=>n.visible);
   assert(shown.length>8);
   for(const v of shown){
    assert(v.font>=10);
    const {box:b}=v;
    for(const p of points){
     const dx=p.x-Math.max(b.x,Math.min(b.x+b.w,p.x)),dy=p.y-Math.max(b.y,Math.min(b.y+b.h,p.y));
     assert(dx*dx+dy*dy>=p.r*p.r,'label hides a ring');
    }
   }
   assertSeparate(shown.map(n=>n.box),w*zoom,h*zoom);
  }
 }
 assert.equal(JSON.stringify(nodes),before);
});

test('region names stay clear of the local search and return controls',()=>{
 const menu={x:490,y:648,w:280,h:64};
 const point={id:'runtime.immune',region:true,priority:9001,lines:1,width:66,x:614,y:649,r:20};
 const [label]=placeNames([point],.59,{w:1260,h:712,controls:menu});
 assert(label.visible);
 assertSeparate([menu,label.box],1260,712);
});

test('all terminals are distinct, invertible, centered and aligned to the axes',()=>{
 const zones=new Map(Object.entries({'dev.aidebug':11,'dev.library':19,'dev.knowledge':4,'runtime.core':13,
  'runtime.shell':27,'runtime.immune':1,'runtime.settings':7,'runtime.chat':16}).map(([zone,n])=>
   [zone,Array.from({length:n+1},(_,i)=>({id:zone+i}))]));
 const roots=new Map([...zones].map(([id,[first]])=>[id,first]));
 const {physical,regions,viewW,viewH}=layoutSpace(zones,roots,new Map(),{});
 const before=structuredClone(physical),w=viewW/2,h=viewH/2;
 const base=spaceLens(w,h).project(physical);
 assert.equal(base.size,106);
 for(const dolly of [-179,45,90,180]){
  const lens=spaceLens(w,h,{x:-327.25,y:384,dolly});
  for(const p of physical.values()){
   const q=lens.point(p),r=lens.inverse(q.x,q.y);
   assert(Math.hypot(p.x-r.x,p.y-r.y)<1e-9);
   assert.equal(q.scale,lens.zoom);
  }
 }
 const points=[...base.values()];
 for(const [i,p] of points.entries())for(const q of points.slice(i+1)){
  assert(Math.hypot(p.x-q.x,p.y-q.y)>p.radius*p.scale+q.radius*q.scale);
 }
 for(const {root,center,list} of regions.values()){
  const members=list.filter(n=>n!==root).map(n=>base.get(n.id));
  if(members.length>=3)for(const axis of ['x','y']){
   const value=base.get(root.id)[axis];
   assert(members.some(p=>p[axis]<value)&&members.some(p=>p[axis]>value),root.id+' off center on '+axis);
  }
  const q=spaceLens(w,h).point(center);
  assert(Math.hypot(q.x-center.x,q.y-center.y)<1e-9);
 }
 assert.deepEqual(physical,before);
});
test('all route directions and event paths use the same cubic and terminate at their nodes',()=>{
 const a={x:50,y:260},b={x:231,y:120};
 for(const membership of [true,false]){
  const f=fibrePath(a,b,membership),r=fibrePath(b,a,membership);
  assert.deepEqual(alongRoute(f,0),a);
  assert.deepEqual(alongRoute(f,1),b);
  for(let i=0;i<=40;i++){
   const t=i/40,u=alongRoute(f,t),v=alongRoute(r,1-t);
   assert(Math.hypot(u.x-v.x,u.y-v.y)<1e-9);
   if(membership)assert(Math.hypot(u.x-a.x-t*(b.x-a.x),u.y-a.y-t*(b.y-a.y))<1e-9);
  }
 }
});
test('planar translation and cursor zoom reverse at different offsets without drift',()=>{
 for(const x of [-170,-45,0,90,170]){
  const pose={...defaultPose},anchor={x,y:-283};
  const origin=spaceLens(1000,600,pose).inverse(1000+anchor.x,600+anchor.y);
  advanceCamera(pose,0,384,anchor);
  const zoomed=spaceLens(1000,600,pose).point(origin);
  assert(Math.hypot(zoomed.x-1000-anchor.x,zoomed.y-600-anchor.y)<1e-8);
  advanceCamera(pose,30,0);advanceCamera(pose,-30,0);advanceCamera(pose,0,-384,anchor);
  assert(Math.hypot(pose.x,pose.y,pose.dolly)<1e-8);
  advanceCamera(pose,100000,100000);
  assert(Math.hypot(pose.x,pose.y)<=4200.001&&pose.dolly===1570);
  advanceCamera(pose,0,-100000);assert.equal(pose.dolly,-1140);
 }
});
test('overview contains the complete network with fixed axes',()=>{
 const cx=board.viewW/2,cy=board.viewH/2,lens=spaceLens(cx,cy);
 for(const x of [-1,1])for(const y of [-1,1]){
  const p=lens.point({x:cx+x*board.width/2,y:cy+y*board.depth/2});
  assert(p.x>=0&&p.x<=board.viewW&&p.y>=0&&p.y<=board.viewH);
 }
});
test('board maps real source pads, connectors and their registered consumers',()=>{
 const city=readCityGraph();
 assert(city.totalFiles>200&&city.totalLines>10000&&city.blocks.length>=6&&city.buildings.length>=60&&city.edges.length>20);
 const zones=new Map(Object.entries({'dev.aidebug':4,'dev.library':4,'dev.knowledge':2,'runtime.core':4,'runtime.shell':6,'runtime.immune':2,'runtime.settings':3,'runtime.chat':4})
  .map(([zone,n])=>[zone,Array.from({length:n},(_,i)=>({id:zone+i}))]));
 zones.get('dev.library').push(...city.components.map(({id})=>({id,kind:'lib-comp'})));
 const roots=new Map([...zones].map(([id,[first]])=>[id,first]));
 const {physical,regions}=layoutSpace(zones,roots,new Map(),{});
 for(const p of physical.values())p.color='#88ddff';
 // Source bridges terminate only at declared nodes. Synthetic districts
 // with no registered IDs must never produce invented dependencies.
 const laid=layoutCodeCity(city,physical);
 assert.equal(laid.buildings.size,city.buildings.length);
 assert.equal(laid.blocks.length,city.blocks.length);
 assert.equal(laid.bridges.length,0);
 assert.equal(laid.components.size,city.components.length);
 assert.equal(laid.buildings.size,city.totalFiles);
 assert(laid.reuse.length>city.components.length);
 for(const e of laid.edges){
  const a=laid.buildings.get(e.from),b=laid.buildings.get(e.to);
  assert(a&&b);
  assert(!e.path,'unselected links must remain unmaterialized');
 }
 const mesh=packNetwork(physical,[],{regions,codeCity:laid});
 assert.equal(mesh.codeCount,laid.buildings.size);
 assert.equal(mesh.files.length,laid.buildings.size);
 assert.equal(mesh.connectors.length,laid.edges.length+laid.reuse.length);
 assert(mesh.connectors.every(item=>item.a&&item.b&&!item.path));
});

test('a rewire or a state change invalidates the network even with empty review fields',()=>{
 const nodes=[{id:'x'},{id:'y'},{id:'z'}],edges=[{from:'x',to:'y'}];
 const sign=(n=nodes,e=edges)=>networkSignature(n,e,[]);
 assert.notEqual(sign(),sign(nodes,[{from:'x',to:'z'}]));
 assert.notEqual(sign(),sign(nodes,[{from:'y',to:'x'}]));
 assert.notEqual(sign(),sign([{...nodes[0],state:'fail'},...nodes.slice(1)]));
 assert.equal(sign(),sign(structuredClone(nodes),structuredClone(edges)));
});
test('curves bypass a third terminal and packets use nearly uniform travel distance',()=>{
 const a={x:0,y:0,radius:10},b={x:360,y:0,radius:12},center={x:180,y:0,radius:44};
 const path=routeFibre(a,b,[a,center,b]),samples=measureRoute(path);
 assert.equal(routePoint(path,samples,0),a);
 assert.equal(routePoint(path,samples,1),b);
 const intervals=[];
 let prev=a;
 for(let i=1;i<=80;i++){
  const q=routePoint(path,samples,i/80);
  assert(Math.hypot(q.x-center.x,q.y-center.y)>center.radius);
  intervals.push(Math.hypot(q.x-prev.x,q.y-prev.y));
  prev=q;
 }
 assert(Math.max(...intervals)/Math.min(...intervals)<1.09);
});

test('detail expands and retracts continuously with the same scale curve',()=>{
 const steps=Array.from({length:101},(_,i)=>detailProgress(1+i/100));
 assert.equal(steps[0],0);assert.equal(steps.at(-1),1);
 assert(steps.every((t,i)=>!i||t>=steps[i-1]&&t-steps[i-1]<=.03));
 assert(Math.abs(detailProgress(1.48)-.5)<1e-8);
});
test('a pinned reading surface excludes partly covered text without moving its node',()=>{
 const controls={x:76,y:36,w:208,h:300};
 const node={x:48,y:110,r:12,priority:20000,region:false,width:96,lines:1};
 const [result]=placeNames([node],1,{w:480,h:360,controls});
 const b=result.box;
 assert(!result.visible||b.x+b.w<=controls.x||b.x>=controls.x+controls.w||b.y+b.h<=controls.y||b.y>=controls.y+controls.h);
});

test('unnamed points reserve their discs without measuring a label',()=>{
 const label={x:100,y:60,r:8,priority:1,lines:1,width:40};
 const disc={x:100,y:80,r:8,priority:0,omit:true,get width(){throw Error('hidden title measured');}};
 const [shown,hidden]=placeNames([label,disc],1,{w:200,h:150});
 assert(shown.visible&&shown.box.y<60);
 assert.equal(hidden.visible,false);
 assert.equal(hidden.leader,null);
});

test('negative screen coordinates do not collide in spatial bins and abbreviated titles keep a focus-safe resting transform',()=>{
 const negItems=[
  {id:'neg-a',x:-240,y:-180,r:14,priority:50,lines:1,width:72,region:false},
  {id:'neg-b',x:-236,y:-176,r:14,priority:40,lines:1,width:72,region:false},
  {id:'pos-a',x:240,y:180,r:14,priority:50,lines:1,width:72,region:false},
 ];
 const placed=placeNames(negItems,1,{w:600,h:500,padX:400,padY:400});
 const vis=placed.filter(p=>p.visible);
 assert(vis.length>=2);
 for(const [i,a] of vis.entries())for(const b of vis.slice(i+1)){
  assert(a.box.x+a.box.w<=b.box.x||a.box.y+a.box.h<=b.box.y||b.box.x+b.box.w<=a.box.x||b.box.y+b.box.h<=a.box.y);
 }

 const makeTitleEl=()=>{
  const attrs=new Map();
  let writes=0;
  const parent={querySelector:()=>null};
  return {
   namespaceURI:'http://www.w3.org/2000/svg',
   parentNode:parent,
   before(){},after(){},
   ownerDocument:{defaultView:{devicePixelRatio:2},createElementNS:()=>({setAttribute(){}})},
   setAttribute(k,v){attrs.set(k,String(v));if(k==='transform')writes++;},
   removeAttribute(k){attrs.delete(k);},
   hasAttribute(k){return attrs.has(k);},
   getAttribute(k){return attrs.get(k);},
   get transformWrites(){return writes;},
  };
 };
 const shownEl=makeTitleEl(),abbrEl=makeTitleEl();
 const pts=new Map([
  ['root',{x:200,y:160,radius:22,region:true,zone:'runtime.core',neuralTitle:{el:shownEl,region:true,priority:9000,lines:1,width:68}}],
  ['leaf',{x:240,y:190,radius:12,region:false,zone:'runtime.core',neuralTitle:{el:abbrEl,region:false,priority:10,lines:1,width:64}}],
 ]);
 const names=createNeuralNames();
 const cam={x:0,y:0,scale:0.75},metrics={x:0,y:0,scale:1,width:800,height:600};
 let prepared=0;
 const leaf=pts.get('leaf').neuralTitle;
 delete leaf.lines;delete leaf.width;
 leaf.prepare=title=>{prepared++;title.lines=1;title.width=64;title.prepare=null;};
 names.update(pts,0.75,'',cam,'',metrics,null);
 assert.equal(prepared,0,'an omitted title must not measure text');
 assert.equal(shownEl.hasAttribute('data-abbreviated'),false);
 assert.equal(abbrEl.hasAttribute('data-abbreviated'),true);
 const guard={x:146,y:151,w:70,h:20};
 names.update(pts,.75,'',cam,'',metrics,null,'leaf',[guard]);
 assert.equal(prepared,1,'keyboard focus prepares width before placing the title');
 assert(!abbrEl.hasAttribute('data-abbreviated'),'focused leaf receives a visible, measured label');
 const hit=pts.get('leaf').neuralTitle.box;
 assert(hit.x>=guard.x+guard.w||hit.x+hit.w<=guard.x||hit.y>=guard.y+guard.h||hit.y+hit.h<=guard.y);
 names.update(pts,.75,'',cam,'',metrics,null);
 assert(abbrEl.hasAttribute('data-abbreviated'),'leaving the focused leaf releases its label');
 const writesAfterFirst=shownEl.transformWrites;
 names.invalidate();
 names.update(pts,0.75,'',cam,'',metrics,null);
 assert.equal(shownEl.transformWrites,writesAfterFirst,'identical DPR-snapped transform skips redundant DOM setAttribute');
 assert.equal(prepared,1,'a prepared caption is reused across camera invalidation');
 const overview={...metrics,scale:.076,x:320,y:240};
 names.update(pts,.076,'',{...cam,scale:1},'',overview,null);
 assert(!shownEl.hasAttribute('data-abbreviated'),'keep headings on small initial overviews');
 names.update(pts,.076*.26,'',{...cam,scale:.26},'',overview,null);
 assert(shownEl.hasAttribute('data-abbreviated'),'far zoom-out leaves room for the activity marker');
 names.update(pts,.076,'',{...cam,scale:1},'',overview,null);
 assert(!shownEl.hasAttribute('data-abbreviated'),'reset restores the heading');
});


test('the sensing heading has room between the chip and either live reading at every compact breakpoint',()=>{
 const names=createNeuralNames();
 const el={setAttribute(){},removeAttribute(){},before(){},after(){},parentNode:{querySelector:()=>null},
  ownerDocument:{defaultView:{devicePixelRatio:1.25},createElementNS:()=>({setAttribute(){},remove(){}})}};
 const title={el,region:true,priority:14000,lines:1,width:60};
 const points=new Map([['hub.sensing',{x:0,y:0,heart:true,region:false,radius:board.sensing.radius,neuralTitle:title}]]);
 for(const k of [.08,.107,.108,.139,.14,.183,.184,.192,.23,.249,.25,.28,.31,.314,.315,.319,.32,.409,.41,.6,1]){
  const mode=chipMode(k);
  names.update(points,k,'',{scale:1,x:0,y:0},'',{x:320,y:240,width:640,height:480,scale:k});
  const b=title.box;
  assert(b,'missing title at '+k);
  assert.equal(b.x+b.w/2,0);
  assert(b.y+b.h< -board.sensing.radius*k,'title above chip at '+k);
  const words=readingBounds(0,0,k);
  if(k<.108){assert.equal(mode,'far');assert.equal(words,null);continue;}
  assert(words&&words.y>board.sensing.radius*k,'both readings below chip at '+k);
  assert.equal(words.x+words.w/2,0);
  assert(words.w/2<board.sensing.x*k);
 }
});
test('compact readings keep each number with its unit and avoid splitting the status',()=>{
 assert.deepEqual(readingLines('近 15 分钟',5),['近15分钟']);
 assert.deepEqual(readingLines('近 15 分钟',7),['近 15 分钟']);
 assert.deepEqual(readingLines('123 条留存',5),['123条','留存']);
 assert.deepEqual(readingLines('1 项结果待核对',5),['1项结果','待核对']);
 assert.deepEqual(readingLines('4 个工位待命',5),['4个工位','待命']);
 assert.deepEqual(readingLines('1 个工位在工作',6),['1个工位','在工作']);
 assert.deepEqual(readingLines('100 个工位工作中',5),['100个','工位工作中']);
 for(const limit of [5,6,7,9,11,14])for(const n of [1,12,123,1234]){
  for(const label of [' 条留存',' 个工位待确认',' 项结果待核对',' 席工作中',' 项正在处理']){
   const text=n+label,lines=readingLines(text,limit);
   assert.equal(lines.join('').replaceAll(' ',''),text.replaceAll(' ',''));
   assert(lines.length<=2&&lines.every(line=>[...line].length<=limit));
   assert(!/^\d+$/.test(lines[0]));
  }
 }
});
test('live readings fit a bounded pair of lines, including long status counts',()=>{
 const counts='2 席异常 · 1 席失联 · 1 席待确认';
 assert.deepEqual(readingLines(counts,9),['2席异常·1席失联','1席待确认']);
 assert.deepEqual(readingLines(counts,5),['2席异常','1席失联…']);
 for(const limit of [5,6,7,9,11,14]){
  assert.deepEqual(readingLines('办公室',limit),['办公室']);
  for(const phrase of ['工作电脑刚才有点忙','1 席异常 · 2 席失联 · 3 席待确认','我会继续留意这次操作']){
   const lines=readingLines(phrase,limit);
   assert(lines.length<=2&&lines.every(line=>line.trim()&&[...line].length<=limit));
  }
 }
});

function densityFixture(){
 let ratio=1,reads=0;
 const doc={defaultView:{get devicePixelRatio(){reads++;return ratio;}},createElementNS:()=>({setAttribute(){}})};
 const label=()=>({parentNode:{querySelector(){return null;}},ownerDocument:doc,before(){},after(){},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}});
 const points=new Map(Array.from({length:30},(_,i)=>[String(i),{x:122.37+(i%6)*88,y:111.17+Math.floor(i/6)*90,radius:9,region:!i,neuralTitle:{lines:1,width:45,priority:!i?9000:10,region:!i,el:label()}}]));
 const camera={x:0,y:0,scale:1},metrics={width:850,height:700,scale:1,x:0,y:0};
 const names=createNeuralNames();
 const draw=(handle=names)=>{handle.update(points,1,'',camera,'',metrics,null);return points.get('0').neuralTitle.el.transform;};
 return {draw,metrics,ratio:k=>ratio=k,reads:()=>reads};
}
test('one DPR read per pass on an ordinary 1x desktop',()=>{
 const f=densityFixture();f.draw();assert.equal(f.reads(),1);
});
test('a new display density at identical CSS size uses the same glyph position as a fresh launch',()=>{
 const f=densityFixture();const first=f.draw();f.ratio(1.5);const switched=f.draw();const fresh=f.draw(createNeuralNames());
 assert.notEqual(first,fresh);assert.equal(switched,fresh);
});
test('a fractional scene inset at unchanged size repositions titles',()=>{
 const f=densityFixture();const first=f.draw();f.metrics.x=.41;f.metrics.y=.76;const shifted=f.draw();const fresh=f.draw(createNeuralNames());
 assert.notEqual(first,fresh);assert.equal(shifted,fresh);
});
