// AI-CHAIN: hub.map -> lib.domain | A single plane for layout, pointer inversion, routes and cursor zoom. | center | center.neural
import {packageForm} from './city-architecture.mjs';

const tau=Math.PI*2;
export const heartId='hub.sensing',growthId='hub.growth';
// Fraction of the half-width. Reuse for Canvas, SVG focus and hover.
export const cornerRatio=(p,detail=0)=>p.region||p.growth ? .27 : p.heart ? .3 : 1-.71*detail;
// An implicit oval has room for two inward channels, a denser southern
// arc and a perimeter of source districts. The anchors are geographical
// preferences. Actual links and population determine the settled centers.
const territories={
 // Keep the busiest dependency chain on one arc. The inner column
 // west of growth is reserved for sensing and its two live readings.
 'dev.aidebug':[856,457,185], 'runtime.core':[1262,355,176],
 'runtime.shell':[1684,367,216], 'runtime.chat':[2002,684,179],
 'dev.library':[2020,1118,226], 'runtime.settings':[1872,1545,172],
 'dev.functions':[1518,1620,158],
 'runtime.immune':[1164,1666,157], 'dev.knowledge':[774,1476,206],
};
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
function plane(level){
 const aspect=level/25,t=clamp((aspect-.6)/1.04,0,1);
 const sx=.8+.42*t,sy=1.39-.39*t;
 const viewW=2780*sx,viewH=2060*sy;
 // Bend the lower source arc away from the native portrait. Coordinates
 // change in small increments as a tall viewport grows into a wide one.
 const narrow=clamp((1.4-aspect)/.55,0,1),slim=clamp((.9-aspect)/.27,0,1);
 const lower=[553+467*narrow+482*slim,1614+266*narrow-63*slim];
 const foot=[887+555*narrow+291*slim,1840+80*narrow];
 const left=[[704,152],[363,311],[208,639],[214,971],[263,1289],lower,foot];
 const right=[[2118,159],[2400,364],[2552,686],[2571,1061],[2501,1364],[2213,1654-81*narrow],[1937+268*slim,1846]];
 const banks=[left,right].map(row=>row.map(([x,y])=>({x:x*sx,y:y*sy})));
 const sensing={x:753*sx,y:890*sy,radius:76};
 const growth={x:viewW/2,y:viewH/2,radius:76,rx:222*Math.min(1.09,sx),ry:346};
 return Object.freeze({level,vertical:sx<1,viewW,viewH,sx,sy,width:viewW-80,depth:viewH-88,
  banks,sensing:Object.freeze(sensing),growth:Object.freeze(growth)});
}
const maps=Array.from({length:27},(_,i)=>plane(i+15));
export const board=maps.at(-1);
export const growthLayout=board.growth;
export const boardForSize=(width,height)=>maps[clamp(Math.round(25*width/Math.max(1,height)),15,41)-15];

// Fit occupied space instead of shrinking the entire map to a rectangle
// above the agent. The two lower corners may be used independently.
export function fitTerritories(plane,width,height,dock,tools){
 const {viewW:w,viewH:h,sx,sy,growth,sensing,banks}=plane;
 const obstacles=banks.flat().map(({x,y})=>({x,bottom:y+132,half:137,bank:true}));
 for(const [x,y,r] of Object.values(territories)){
  obstacles.push({x:x*sx,bottom:y*sy+r+23,half:r*Math.min(1.08,sx)+18});
 }
 obstacles.push({x:sensing.x,bottom:sensing.y+466,half:229},
  {x:growth.x,bottom:growth.y+growth.ry+78,half:growth.rx+74});
 const inset=Math.min(22,height*.035),ideal=Math.min((width-12)/w,(height-inset*2)/h);
 // Keep the projected growth node centred, not only its world coordinate.
 // Spend the same search budget on scale instead of shifting the whole map
 // to the right to clear a lower corner. Short windows may still move up.
 let result,score=-Infinity;
 for(let i=0;i<=225;i++){
  const scale=Math.max(.0001,ideal*(1-i*.004));
  if(scale/ideal<score)break;
  const x=(width-w*scale)/2,centerY=(height-h*scale)/2;
  let y=centerY;
  for(const thing of obstacles){
   const half=Math.max(thing.half*scale,thing.bank?0:44);
   const edge=thing.bottom*scale+(thing.bank?(thing.half*scale<29?5:20):21);
   const mx=x+thing.x*scale;
   if(mx-half<dock.width+8)y=Math.min(y,dock.y-8-edge);
   if(mx+half>tools.x-4)y=Math.min(y,tools.y-4-edge);
  }
  if(y<inset-1)continue;
  const fit=scale/ideal-1.6*(centerY-y)/height;
  if(fit>score){score=fit;result={scale,x,y};}
 }
 if(result)return result;
 const scale=Math.max(.0001,Math.min((dock.y-10)/h,ideal));
 return {scale,x:(width-w*scale)/2,y:3};
}
export const defaultPose=Object.freeze({dolly:0,x:0,y:0});
const bounds=(p,w,h)=>({minU:p.x-w/2,maxU:p.x+w/2,minV:p.y-h/2,maxV:p.y+h/2,r:w/2});
const gain=pose=>Math.exp((pose.dolly||0)/970);
const weight=(map,key,n)=>map.set(key,(map.get(key)||0)+n);

// Connect owner territories using real, non-membership dependencies.
function stations(byZone,roots,edges,plane){
 const groups=[],owner=new Map();
 for(const [zone,list] of byZone){
  if(!roots.has(zone))continue;
  const g={zone,list,links:new Map(),external:new Map(),children:new Map()};
  groups.push(g);for(const n of list)owner.set(n.id,g);
 }
 for(const e of edges){
  const a=owner.get(e.from),b=owner.get(e.to);
  if(!a||!b||e.membership)continue;
  if(a===b){
   if(!a.children.has(e.from))a.children.set(e.from,new Set());
   a.children.get(e.from).add(e.to);continue;
  }
  for(const [u,v,id] of [[a,b,e.from],[b,a,e.to]]){
   weight(u.links,v,e.mult||1);
   if(!u.external.has(id))u.external.set(id,new Map());
   weight(u.external.get(id),v,1);
  }
 }
 const {sx,sy}=plane;
 groups.sort((a,b)=>a.zone.localeCompare(b.zone,'en'));
 for(const [i,g] of groups.entries()){
  const t=i*2.399963;
  const [x,y,cap]=territories[g.zone]||[1390+740*Math.cos(t),1030+638*Math.sin(t),162];
  const amount=g.list.filter(n=>n.id!==heartId&&n.id!==growthId&&n!==roots.get(g.zone)).length;
  const radius=Math.min(cap,94+17*Math.sqrt(amount));
  g.home={x:x*sx,y:y*sy};
  g.center={...g.home};g.rx=radius*Math.min(1.09,sx);g.ry=radius;
 }
 // The springs are bounded by the local population envelope. A single
 // newly registered connection cannot send unrelated hubs across the map.
 for(let pass=0;pass<12;pass++){
  for(const g of groups){
   let dx=(g.home.x-g.center.x)*.38,dy=(g.home.y-g.center.y)*.38;
   for(const [h,n] of g.links){
    const x=h.center.x-g.center.x,y=h.center.y-g.center.y;
    const force=2.4*Math.log1p(n)/Math.max(1,Math.hypot(x,y));
    dx+=x*force;dy+=y*force;
   }
   g.center.x=g.home.x+clamp(g.center.x+dx-g.home.x,-20*sx,20*sx);
   g.center.y=g.home.y+clamp(g.center.y+dy-g.home.y,-20,20);
  }
  for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
   const a=groups[i],b=groups[j],dx=a.center.x-b.center.x,dy=a.center.y-b.center.y;
   const u=a.rx+b.rx+16-Math.abs(dx),v=a.ry+b.ry+28-Math.abs(dy);
   if(u<0||v<0)continue;
   const axis=u<v?'x':'y',shift=(Math.sign(u<v?dx:dy)||1)*Math.min(u,v)/2;
   a.center[axis]+=shift;b.center[axis]-=shift;
  }
 }
 return groups;
}
export function moduleFamily(id){
 const prefix=id.split(/[.:]/,1)[0];
 return ({topbar:'顶栏',desktop:'桌面',browser:'浏览器',link:'Link',workspace:'工作区',
  operations:'运营',matrix:'Matrix',contacts:'联系人',eyra:'Eyra',settings:'设置',api:'模型',os:'首页'})[prefix]||'';
}
// Fill the annulus by area. There is no count at which the inner ring
// suddenly replaces the outer one. Hit radii are constrained locally.
const bearing=(x,y)=>(Math.atan2(y,x)+tau)%tau;
function phase(key){
 let hash=2166136261;
 for(let i=0;i<key.length;i++)hash=Math.imul(hash^key.charCodeAt(i),16777619);
 return ((hash^(hash>>>16))>>>0)*tau/4294967296;
}
// Query undeleted neighbors in angular order. Path compression avoids a
// shrinking array and a full scan for every socket in a very dense hub.
function available(count){
 const parent=Int32Array.from({length:count+1},(_,i)=>i);
 function find(i){
  while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
  return i;
 }
 return {next:i=>find(i)===count?find(0):find(i),take:i=>{parent[i]=find(i+1);}};
}
function spread(g,members,previous){
 const count=members.length;
 if(!count)return [];
 const turn=phase(g.zone),spots=[],cells=new Map();
 const pitch=Math.min(44,Math.max(3,4*g.rx/Math.sqrt(count)));
 const key=(x,y)=>x*4096+y;
 const radius=(edge,q)=>Math.sqrt(68*68+(Math.max(69,edge-17)**2-68*68)*q);
 for(let i=0;i<count;i++){
  const angle=turn+(count<6?i*tau/count:i*2.399963229728653);
  const q=(i+.55)/count;
  const wave=.95+.045*Math.sin(angle*3+turn)+.027*Math.sin(angle*5);
  const x=radius(g.rx,q)*Math.cos(angle)*wave;
  const y=radius(g.ry,q)*Math.sin(angle)*wave;
  const a=Math.floor(x/pitch),b=Math.floor(y/pitch);
  const spot={x,y,seat:i,angle:bearing(x,y),r:Math.min(18,pitch*.41)};
  for(let j=a-1;j<=a+1;j++)for(let k=b-1;k<=b+1;k++){
   const bucket=cells.get(key(j,k));if(!bucket)continue;
   for(const other of bucket){
    const d=Math.hypot(x-other.x,y-other.y),limit=Math.max(d*.32,(d-4)/2);
    spot.r=Math.min(spot.r,limit);other.r=Math.min(other.r,limit);
   }
  }
  const id=key(a,b);
  if(!cells.has(id))cells.set(id,[]);
  cells.get(id).push(spot);spots.push(spot);
 }
 // Retain occupied seats on a live refresh. New members and any displaced
 // by a contraction use the free positions closest to their dependencies.
 const seated=new Map(),ranked=[];
 for(const node of members){
  const old=previous?.get(node.id),family=moduleFamily(node.id);
  if(old?.zone===g.zone&&old.seat<count&&!seated.has(old.seat)){
   seated.set(old.seat,{node,family});continue;
  }
  let x=0,y=0;
  for(const [other,n] of g.external.get(node.id)||[]){
   const u=other.center.x-g.center.x,v=other.center.y-g.center.y;
   const weight=n/Math.max(1,Math.hypot(u,v));x+=u*weight;y+=v*weight;
  }
  const angle=x||y?bearing(x,y):family?(phase(family)+phase(node.id)*.28)%tau:phase(node.id);
  ranked.push({node,family,angle});
 }
 ranked.sort((a,b)=>a.angle-b.angle||a.node.id.localeCompare(b.node.id,'en'));
 const size=ranked.length,ahead=available(size),behind=available(size);
 const assigned=spots.map(spot=>{
  const resident=seated.get(spot.seat);
  if(resident)return {...resident,spot};
  let lo=0,hi=size;
  while(lo<hi){
   const mid=(lo+hi)>>1;
   if(ranked[mid].angle<spot.angle)lo=mid+1;else hi=mid;
  }
  const u=ahead.next(lo),v=size-1-behind.next(size-lo);
  const i=(ranked[u].angle-spot.angle+tau)%tau<(spot.angle-ranked[v].angle+tau)%tau?u:v;
  ahead.take(i);behind.take(size-1-i);
  return {...ranked[i],spot};
 });
 // Expose a second level only where a real outgoing edge exists. A
 // program with multiple dependencies can own a smaller branch. Preserve
 // all other edges, and keep the original seat of each returning item.
 const local=new Map(assigned.map(p=>[p.node.id,p]));
 const parents=[...g.children].filter(([id,deps])=>local.has(id)&&deps.size>1);
 parents.sort(([a,p],[b,q])=>q.size-p.size||a.localeCompare(b,'en'));
 const occupied=new Set(parents.map(([id])=>id));
 for(const [id,deps] of parents){
  const source=local.get(id);
  const distance=({spot:p})=>Math.hypot(p.x-source.spot.x,p.y-source.spot.y);
  const children=[...deps].filter(to=>local.has(to)&&!occupied.has(to)).sort();
  // The capped local rearrangement is for small groups only. Larger
  // groups use the angular index and keep the same real relationships.
  const nearby=count<96&&!seated.size?assigned.filter(p=>!occupied.has(p.node.id)).sort((a,b)=>distance(a)-distance(b)):[];
  for(const to of children){
   const child=local.get(to),other=nearby.find(p=>!occupied.has(p.node.id));
   if(other)[child.spot,other.spot]=[other.spot,child.spot];
   child.parent=id;source.branch=true;occupied.add(to);
  }
 }
 return assigned.sort((a,b)=>a.spot.seat-b.spot.seat);
}
export function layoutSpace(byZone,roots,degree,boost={},edges=[],plane=board,previous){
 const physical=new Map(),regions=new Map();
 for(const g of stations(byZone,roots,edges,plane)){
  const {zone,list,center}=g,root=roots.get(zone);
  const members=list.filter(n=>n.id!==root.id&&n.id!==heartId&&n.id!==growthId);
  function register(n,pos,radius,region=false){
   const p={id:n.id,x:pos.x,y:pos.y,radius,zone,region,kind:n.kind,form:region?zone:n.form||''};
   physical.set(n.id,p);return p;
  }
  const main=register(root,center,43,true);
  main.extent=Math.max(g.rx,g.ry);
  regions.set(zone,{list,root,center:main,legend:{x:center.x,y:center.y+g.ry+6},bounds:bounds(center,g.rx*2,g.ry*2)});
  const heart=list.find(n=>n.id===heartId);
  if(heart)register(heart,plane.sensing,plane.sensing.radius).heart=true;
  const growth=list.find(n=>n.id===growthId);
  if(growth)register(growth,plane.growth,plane.growth.radius).growth=true;
  for(const {node,family,spot:p,parent,branch} of spread(g,members,previous)){
   const size=Math.min(p.r,12+Math.log2(1+(degree.get(node.id)||0))*1.65+(boost[node.id]||0)+(node.kind==='kb-doc'||node.kind==='lib-comp'?4:0))*(parent?.77:1);
   const point=register(node,{x:center.x+p.x,y:center.y+p.y},size);
   point.family=family;point.seat=p.seat;point.parent=parent;point.branch=branch;
  }
 }
 return {physical,regions,viewW:plane.viewW,viewH:plane.viewH};
}

// Source districts follow two staggered outer arcs. Match each to a
// nearby owner, preserving the address of every individual source file.
function bankLocations(city,physical,{banks,viewW,viewH,growth}){
 const hubs=new Map([...physical.values()].filter(p=>p.region).map(p=>[p.zone,p]));
 const areas=city.blocks.map(b=>({id:b.id,owner:hubs.get(b.hubZone)}));
 const places=[],result=new Map();
 for(let i=0;i<areas.length;i++){
  const right=i%2,n=Math.ceil((areas.length-right)/2),arc=banks[right];
  const t=Math.floor(i/2)*(arc.length-1)/Math.max(1,n-1),j=Math.floor(t);
  const a=arc[j],b=arc[Math.min(j+1,arc.length-1)];
  const ref=board.banks[right][j];
  places.push({x:a.x+(b.x-a.x)*(t-j),y:a.y+(b.y-a.y)*(t-j),ref});
 }
 const all=places.slice();
 areas.sort((a,b)=>a.id.localeCompare(b.id,'en'));
 for(const a of areas){
  let best=0,cost=Infinity;
  if(a.owner)for(let i=0;i<places.length;i++){
   const p=places[i],home=territories[a.owner.zone];
   const d=home?Math.hypot(p.ref.x-home[0]*board.sx,p.ref.y-home[1]*board.sy):Math.hypot(p.x-a.owner.x,p.y-a.owner.y);
   if(d<cost){best=i;cost=d;}
  }
  const [center]=places.splice(best,1);
  // Every source district has a real owner and an independent core.
  // Leave room for adjacent districts, programs, readers and avatars.
  const {x,y}=center;
  let cap=Math.min(132,x-10,y-10,viewW-x-10,viewH-y-10);
  for(const p of all)if(p!==center)cap=Math.min(cap,Math.max(Math.abs(x-p.x),Math.abs(y-p.y))*.5-12);
  for(const p of hubs.values())cap=Math.min(cap,Math.max(Math.abs(x-p.x),Math.abs(y-p.y))-p.extent-14);
  cap=Math.min(cap,Math.max(Math.abs(x-growth.x)-growth.rx,Math.abs(y-growth.y)-growth.ry)-78);
  const extent=Math.max(56,cap),radius=Math.min(32,extent*.27);
  result.set(a.id,{center,owner:a.owner,extent,radius,width:extent*2,height:extent*2,
   caption:{x,y:y+extent+14}});
 }
 return result;
}
// A fine-grained address remains unique at every zoom. Sort angularly
// so siblings from the same directory share a sector. The empty core is
// reserved for the district itself, including when there is only one file.
function bankSlot(area,count,id){
 const {center,extent,radius}=area,turn=phase(id);
 const size=Math.min(11,extent*.325/Math.sqrt(Math.max(1,count)));
 const inner=radius*1.48+size+4,outer=extent-size-3,slots=[];
 const mix=(i,n)=>(i+.5)/n;
 for(let i=0;i<count;i++){
  const theta=turn+i*2.399963229728653,angle=theta%tau;
  const q=mix(i,count),d=Math.sqrt(inner*inner+(outer*outer-inner*inner)*q);
  const r=d*(.964+.022*Math.sin(theta*3+turn)+.014*Math.cos(theta*5));
  slots.push({angle,x:center.x+r*Math.cos(theta),y:center.y+r*Math.sin(theta),radius:size});
 }
 slots.sort((a,b)=>a.angle-b.angle);
 return i=>slots[i];
}
export function layoutCodeCity(city,physical=new Map(),plane=board){
 const buildings=new Map(),components=new Map(),blocks=[],edges=[],bridges=[],reuse=[];
 const result={blocks,buildings,components,edges,bridges,reuse};
 if(!city?.blocks?.length)return result;
 const byBlock=new Map(city.blocks.map(block=>[block.id,[]]));
 for(const item of city.buildings)byBlock.get(item.block)?.push(item);
 const locations=bankLocations(city,physical,plane);
 function bank(id,count){
  const a=locations.get(id);
  return {...a,count,bounds:bounds(a.center,a.width+18,a.height+16)};
 }
 for(const block of city.blocks){
  const list=byBlock.get(block.id),area=bank(block.id,list.length),slot=bankSlot(area,list.length,block.id);
  list.sort((a,b)=>a.path.localeCompare(b.path,'en'));
  for(const [i,item] of list.entries()){
   buildings.set(item.id,{...item,...slot(i),color:block.color,blockLabel:block.label,hubZone:block.hubZone,isCode:true});
  }
  blocks.push({...block,...area});
 }
 // Thousands of file links are queried only when inspecting a source.
 // Store endpoints and materialize curves on demand, never on initial load.
 for(const e of city.edges)if(buildings.has(e.from)&&buildings.has(e.to))edges.push(e);
 for(const e of city.bridges||[]){
  const from=buildings.get(e.from);
  if(from&&physical.has(e.to))bridges.push({...e,color:from.color});
 }
 if(city.components?.length){
  const list=[...city.components].sort((a,b)=>a.category.localeCompare(b.category,'en')||a.key.localeCompare(b.key,'en'));
  for(const c of list){
   const point=physical.get(c.id);
   if(!point)continue;
   const item={...c,x:point.x,y:point.y,radius:point.radius,form:packageForm(c),component:true,color:'#80dfd1',hubZone:'dev.library'};
   const routes=new Set([c.source,...c.named,...c.registered]);
   item.owners=[...new Set([...routes].flatMap(file=>buildings.get('code:'+file)?.nodes||[]))];
   // The searchable source record and the SVG hit target share one terminal.
   Object.assign(point,{component:true,source:c.source,owners:item.owners,named:c.named,registered:c.registered,form:item.form});
   components.set(item.id,item);
   for(const file of routes){
    const other=buildings.get('code:'+file);if(!other)continue;
    const kind=file===c.source?'source':c.named.includes(file)?'named':'registered';
    const [from,to]=kind==='source'?[item,other]:[other,item];
    reuse.push({from:from.id,to:to.id,kind,component:c.id});
   }
  }
 }
 return result;
}
export function advanceCamera(pose,right,forward,aim={x:0,y:0}){
 const prev=gain(pose);
 pose.dolly=Math.max(-1140,Math.min(1570,pose.dolly+forward));
 const diff=1/prev-1/gain(pose),dx=right+aim.x*diff,dy=aim.y*diff;
 pose.x+=dx;pose.y+=dy;
 const k=Math.max(1,Math.hypot(pose.x,pose.y)/4200);
 pose.x/=k;pose.y/=k;
}

export function spaceLens(cx,cy,params=defaultPose){
 const pose={...defaultPose,...params},zoom=gain(pose);
 const tx=cx-zoom*(cx+pose.x),ty=cy-zoom*(cy+pose.y);
 function point(p,out={}){
  out.x=zoom*p.x+tx;out.y=zoom*p.y+ty;
  out.scale=zoom;out.radius=p.radius;return out;
 }
 function project(points,result=new Map()){
  for(const [id,p] of points)result.set(id,point(p,result.get(id)));
  return result;
 }
 function inverse(x,y){
  return {x:(x-tx)/zoom,y:(y-ty)/zoom};
 }
 return {point,project,inverse,aim:(x,y)=>({x:x-cx,y:y-cy}),zoom,tx,ty};
}

// The renderer, pointer layer and glyphs share one reversible transition.
export function detailProgress(scale){
 const t=Math.min(1,Math.max(0,(scale-1.22)/.52));
 return t*t*(3-2*t);
}

// Canvas traffic, SVG strokes and endpoint glows share one event clock.
// Use the visual distance at dispatch so enlarging the board does not
// lengthen every motion. A queued event can only play its remaining time.
export function signalTiming(cssLength,elapsed=0){
 const travel=Math.min(480,Math.max(340,Math.round(320+cssLength*.25)));
 const arrival=travel-32,tail=220,total=arrival+tail;
 const age=Math.max(0,elapsed);
 return age>=total?null:{age,travel,arrival,tail,total};
}

// Shared Bézier geometry. The same handles drive strokes, selection and signals.
export function fibrePath(a,b,membership=false){
 const dx=b.x-a.x,dy=b.y-a.y,along=Math.abs(dx)>=Math.abs(dy);
 const u=membership?dx/3:dx*(along?.42:.09),v=membership?dy/3:dy*(along?.09:.42);
 return [a,{x:a.x+u,y:a.y+v},{x:b.x-u,y:b.y-v},b];
}

// Build once per layout. Index the entire footprint so a sample on the
// other side of a cell boundary still sees the terminal or its caption.
export function createFibreRouter(terminals){
 const rows=new Map(),cell=v=>Math.floor(v/64);
 function add(p,w,h){
  for(let y=cell(p.y-h);y<=cell(p.y+h);y++){
   if(!rows.has(y))rows.set(y,new Map());
   const row=rows.get(y);
   for(let x=cell(p.x-w);x<=cell(p.x+w);x++){
    if(!row.has(x))row.set(x,[]);
    row.get(x).push(p);
   }
  }
 }
 const caption=(x,y,w,h)=>add({x,y,w,h,caption:true},w,h);
 for(const p of terminals){
  // A route may touch its own socket but must avoid its separate title.
  if(p.region)caption(p.x,p.y+89,89,29);
  if(p.heart){
   caption(p.x,p.y-142,138,43);
   caption(p.x,p.y+228,225,142);
  }
  if(p.growth){
   caption(p.x,p.y-116,90,29);
   caption(p.x,p.y+170,170,66);
  }
  const r=p.radius+7;
  add(p,r,r);
 }
 const near=(x,y)=>rows.get(cell(y))?.get(cell(x));
 return (a,b,paired=false)=>planFibre(a,b,paired,near);
}

// A status-only redraw replaces the SVG nodes, but often leaves the entire
// routing plane untouched. Reuse handles only when *all* obstacles match,
// including labels, and the reverse edge still has the same pairing.
// Keep the fresh endpoints so a route never retains an old node or its DOM.
export function layoutRouter(points,previous,edges){
 let reuse=previous?.size===points.size&&edges?.size>0;
 if(reuse)for(const [id,p] of points){
  const q=previous.get(id);
  if(!q||p.x!==q.x||p.y!==q.y||p.radius!==q.radius||p.region!==q.region||
   p.heart!==q.heart||p.growth!==q.growth){reuse=false;break;}
 }
 let route;
 return (a,b,paired=false)=>{
  if(reuse){
   const old=edges.get(a.id+'->'+b.id);
   if(old&&edges.has(b.id+'->'+a.id)===paired)return [a,old.path[1],old.path[2],b];
  }
  route??=createFibreRouter(points.values());
  return route(a,b,paired);
 };
}

export function routeFibre(a,b,terminals,paired=false){
 return createFibreRouter(terminals)(a,b,paired);
}

// Prefer the shortest smooth route, then try shallow detours.
function planFibre(a,b,paired,near){
 const line=fibrePath(a,b),dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
 if(length<42)return line;
 const nx=-dy/length,ny=dx/length,reach=Math.min(152,length*.48);
 const padding=reach+62;
 const left=Math.min(a.x,b.x)-padding,right=Math.max(a.x,b.x)+padding;
 const top=Math.min(a.y,b.y)-padding,bottom=Math.max(a.y,b.y)+padding;
 const steps=Math.min(76,Math.max(10,Math.ceil(length/18)));
 const sample={x:0,y:0};
 let best=line,score=Infinity;
 for(const step of paired?[.17,.42,.73,1,-.34,-.76]:[0,.32,-.32,.64,-.64,1,-1]){
  const offset=step*reach;
  const shift=p=>({x:p.x+offset*nx,y:p.y+offset*ny});
  const path=step?[a,shift(line[1]),shift(line[2]),b]:line;
  let cost=Math.abs(step)+(paired&&step<0?.4:0);
  for(let i=1;i<steps&&cost<score;i++){
   const {x,y}=sampleCurve(path,i/steps,sample);
   const candidates=near(x,y);
   if(!candidates)continue;
   for(const p of candidates){
    const ux=x-p.x,uy=y-p.y;
    if(p.caption){
     if(Math.abs(ux)<p.w&&Math.abs(uy)<p.h)cost+=6;
     continue;
    }
    if(p===a||p===b||p.x<left||p.x>right||p.y<top||p.y>bottom)continue;
    const r=p.radius+7;
    if(ux*ux+uy*uy<r*r)cost+=(p.region||p.heart||p.growth)?7:1;
   }
  }
  if(cost<score){score=cost;best=path;}
  if(score<1)break;
 }
 return best;
}

// Sampling arc length keeps packets moving at an even speed through bends.
export function measureRoute(path){
 let last=path[0],distance=0;
 const samples=new Float32Array(25);
 for(let i=1;i<samples.length;i++){
  const p=alongRoute(path,i/(samples.length-1));
  distance+=Math.hypot(p.x-last.x,p.y-last.y);samples[i]=distance;last=p;
 }
 return samples;
}
export function routePoint(path,samples,progress){
 const last=samples.length-1,distance=samples[last]*progress;
 if(progress<=0||!distance)return path[0];
 if(progress>=1)return path[3];
 let lo=0,hi=last;
 while(hi-lo>1){
  const m=(lo+hi)>>1;
  if(samples[m]<distance)lo=m;else hi=m;
 }
 return alongRoute(path,(lo+(distance-samples[lo])/(samples[hi]-samples[lo]))/last);
}
// A routing pass reuses one point across all candidate curves. The
// public sampler always returns an independent coordinate to its callers.
function sampleCurve(path,t,out){
 const a=path[0],b=path[1],c=path[2],d=path[3];
 const v=1-t,f=v*v*v,g=3*t*v*v,h=3*t*t*v,i=t*t*t;
 out.x=a.x*f+b.x*g+c.x*h+d.x*i;
 out.y=a.y*f+b.y*g+c.y*h+d.y*i;
 return out;
}
export function alongRoute(path,t){return sampleCurve(path,t,{});}

// Counts alone miss a rewired edge. Empty optional fields must never turn
// the accumulator into NaN and erase preceding identities.
export function networkSignature(nodes,edges,zones){
 let hash=2166136261;
 function fold(value){
  const s=String(value??'');
  for(let i=0;i<s.length;i++)hash=Math.imul(hash^s.charCodeAt(i),16777619);
  hash=Math.imul(hash^0xffff,16777619);
 }
 for(const n of nodes){
  fold(n.id);fold(n.zone);fold(n.kind);fold(n.label);fold(n.module);fold(n.state);
  fold(n.review?.kind);fold(n.issues);fold(n.passed);fold(n.total);
 }
 for(const e of edges){
  fold(e.from);fold(e.to);fold(e.state);fold(e.membership);fold(e.kind);fold(e.mult);
 }
 for(const z of zones){fold(z.id);fold(z.label);}
 return hash>>>0;
}
