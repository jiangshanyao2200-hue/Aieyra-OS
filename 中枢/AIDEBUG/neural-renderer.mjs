// AI-CHAIN: hub.map -> lib.domain | Canvas 2D over one indexed network, independent signal layer. | center | center.neural
import {componentSymbol} from './city-architecture.mjs';
import {indexSites,coversMotion,motionImages} from './neural-zoom.mjs';
import {fibrePath,measureRoute,routePoint,detailProgress,cornerRatio} from './neural-space.mjs';

const rgb=value=>{
 const n=parseInt(value.slice(1),16);return [(n>>16)/255,((n>>8)&255)/255,(n&255)/255];
};
const ink=(s,k)=>'rgb('+Math.round(s[k]*255)+' '+Math.round(s[k+1]*255)+' '+Math.round(s[k+2]*255)+')';
const colorCss=c=>'rgb('+Math.round(c[0]*255)+' '+Math.round(c[1]*255)+' '+Math.round(c[2]*255)+')';
const sameColor=(s,k,c)=>Math.abs(s[k]-c[0])<1e-5&&Math.abs(s[k+1]-c[1])<1e-5&&Math.abs(s[k+2]-c[2])<1e-5;
const styleInk=(s,k,entry)=>entry?.cssColor&&sameColor(s,k,entry.color)?entry.cssColor:ink(s,k);

export function packNetwork(points,edges,{codeCity:city}={}){
 const items=[],lookup=new Map(),lines=[],trunks=new Map(),index=new Map(),files=[],connectors=[],markers=[];
 const colorCache=new Map(),byBlock=new Map();
 const parseColor=hex=>{
  let hit=colorCache.get(hex);
  if(!hit){const c=rgb(hex);hit={c,css:colorCss(c)};colorCache.set(hex,hit);}
  return hit;
 };
 const add=(entry,key)=>{
  entry.offset=items.length*8;
  if(entry.color&&!entry.cssColor)entry.cssColor=colorCss(entry.color);
  if(key!==undefined)lookup.set(key,items.length);
  items.push(entry);return entry;
 };
 for(const [id,p] of points){
  const {c,css}=parseColor(p.color||'#9fcaff');
  add({id,node:true,p,color:c,cssColor:css},id);
 }
 for(const edge of edges){
  const a=points.get(edge.from),b=points.get(edge.to);
  if(!a||!b)continue;
  const {c,css}=parseColor(a.color||'#9fcaff');
  lines.push(add({edge,color:c,cssColor:css,alarm:['fail','broken'].includes(edge.state)},edge));
  // Keep one real representative per corridor in the overview. It must
  // meet the actual terminals even if neither one is a district root.
  if(edge.cross&&!edge.membership){
   const key=[a.zone,b.zone].sort().join('/');
   const cost=Math.hypot(a.x-b.x,a.y-b.y);
   if(!trunks.has(key)||cost<trunks.get(key).cost)trunks.set(key,{cost,edge});
  }
 }
 for(const [id,p] of city?.buildings||[]){
  if(points.has(id))continue;
  const {c,css}=parseColor(p.color||'#94bdec');
  const entry=add({id,p,codeNode:true,color:c,cssColor:css},id);files.push(entry);
  if(!byBlock.has(p.block))byBlock.set(p.block,[]);
  byBlock.get(p.block).push(p);
  const key=Math.floor(p.x/32)+','+Math.floor(p.y/32);
  if(!index.has(key))index.set(key,[]);
  index.get(key).push(p);
 }
 for(const [key,list] of [['codeEdge',city?.edges],['bridge',city?.bridges],['reuse',city?.reuse]]){
  for(const e of list||[]){
   const a=items[lookup.get(e.from)]?.p,b=items[lookup.get(e.to)]?.p;
   if(!a||!b)continue;
   const c=e.kind==='named'?mint:e.kind==='registered'?amber:ice;
   const cssColor=e.kind==='named'?mintCss:e.kind==='registered'?amberCss:iceCss;
   connectors.push(add({[key]:e,a,b,color:c,cssColor}));
   if(e.kind==='named')markers.push(add({marker:e,pad:a,symbol:b,color:mint,cssColor:mintCss}));
  }
 }
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 for(const {p} of items)if(p){
  const r=p.radius+24;
  left=Math.min(left,p.x-r);right=Math.max(right,p.x+r);
  top=Math.min(top,p.y-r);bottom=Math.max(bottom,p.y+r);
 }
 const bounds={x:left,y:top,width:right-left,height:bottom-top};
 // A few real files represent each directory at low magnification.
 // More local paths emerge as the symbols separate on the screen.
 const banks=(city?.blocks||[]).map(block=>{
  const paths=byBlock.get(block.id)||[],folders=new Map();
  for(const p of paths){
   const folder=p.path.slice(0,p.path.lastIndexOf('/')),prior=folders.get(folder);
   if(!prior||p.degree>prior.degree)folders.set(folder,p);
  }
  const primary=[...folders.values()].sort((a,b)=>b.degree-a.degree).slice(0,12);
  if(primary.length<5)for(const p of paths.slice().sort((a,b)=>b.degree-a.degree)){
   if(!primary.includes(p))primary.push(p);
   if(primary.length>=5)break;
  }
  return {block,primary,paths,ownerPath:block.owner?fibrePath(block.owner,block.center):null};
 });
 return {banks,fields:[...points.values()].filter(p=>p.region||p.heart||p.growth),items,lookup,points,files,lines,connectors,markers,index,bounds,overview:new Set([...trunks.values()].map(t=>t.edge)),
  count:points.size,edgeCount:lines.length,codeCount:city?.buildings.size||0,codeEdgeCount:connectors.length};
}
const fileDetail=6.8,markPixels=4;
export function pickBuilding(mesh,point,zoom=Infinity){
 // Keyboard nodes live in the SVG. This grid only owns the source file marks.
 if(!(zoom>0))return null;
 const ix=Math.floor(point.x/32),iy=Math.floor(point.y/32);
 let best=null,bestDist=Infinity,layer=0;
 const markRadius=markPixels/zoom;
 function consider(p){
  const rank=mesh.markLayers?.get(p)||0;
  if(rank<layer)return;
  const dx=Math.abs(p.x-point.x),dy=Math.abs(p.y-point.y);
  const small=p.radius*zoom<fileDetail;
  const d=dx*dx+dy*dy;
  // Small ordinary files are circles. A selected file retains its rounded
  // square and centre dot. An import marker is painted above both.
  if(!rank&&small){
   if(d>(p.radius*.8)**2+1e-7)return;
  }else if(!(rank===1&&small&&d<=markRadius*markRadius)){
   const r=rank===2?Math.max(p.radius,markRadius):p.radius;
   if(Math.max(dx,dy)>r)return;
   const corner=r*(rank===2?.2:.23);
   if(Math.hypot(Math.max(0,dx-r+corner),Math.max(0,dy-r+corner))>corner+1e-7)return;
  }
  if(rank>layer||d<bestDist){bestDist=d;best=p;layer=rank;}
 }
 for(let x=ix-1;x<=ix+1;x++)for(let y=iy-1;y<=iy+1;y++){
  const bucket=mesh.index.get(x+','+y);
  if(bucket)for(const p of bucket)consider(p);
 }
 if(markRadius>32&&mesh.markLayers)for(const p of mesh.markLayers.keys())consider(p);
 return best;
}

const amber=rgb('#ffc384'),mint=rgb('#67f1ce'),ice=rgb('#88d6ff'),red=rgb('#ff7968');
const amberCss=colorCss(amber),mintCss=colorCss(mint),iceCss=colorCss(ice);
export function writeStyles(mesh,out,{focus,codeFocus,station,trace,codeTrace,status,wireSignal,inspection,}){
 if(inspection?.file||inspection?.component)codeFocus=inspection.id;
 if(inspection?.type==='node')focus=inspection.id;
 const {items,lookup}=mesh;
 const neighbors=focus ? items[lookup.get(focus)]?.p?.neighbors : null;
 const codeItem=codeFocus ? items[lookup.get(codeFocus)]?.p : null;
 const codePeers=codeItem ? new Set([
  ...(codeItem.imports||[]).map(p=>'code:'+p),
  ...(codeItem.consumers||[]).map(p=>'code:'+p),
  ...(codeItem.named||[]).map(p=>'code:'+p),...(codeItem.registered||[]).map(p=>'code:'+p),
  'code:'+codeItem.source,
 ]) : null;
 const subject=codeTrace?.values().next().value;
 const selected=codeFocus||subject,chosen=items[lookup.get(selected)]?.p;
 const activeAny=!!(focus||codeFocus||trace||codeTrace);

 for(let i=0;i<items.length;i++){
  const {id,p,edge,codeNode,codeEdge,bridge,reuse,marker,color,alarm}=items[i],k=i*8;
  let c=color,opacity=1,hot=0,dashed=0;
  if(codeNode){
   hot=Number(id===selected||!!codeTrace?.has(id)||!!codePeers?.has(id));
   if(hot&&chosen?.component)c=id==='code:'+chosen.source?ice:chosen.named.includes(p.path)?mint:
    chosen.registered.includes(p.path)?amber:color;
   if(!hot){
    if(codeFocus||codeTrace)opacity=codeTrace?.26:.42;
    else if(focus||trace)opacity=p.nodes?.includes(focus)||p.nodes?.some(key=>trace?.has(key))?1:trace?.25:.45;
    else if(station&&station!=='dev.aidebug'&&p.hubZone!==station)opacity=.48;
   }
  }else if(marker){
   hot=Number(marker.component===selected);opacity=hot;
  }else if(reuse){
   const related=reuse.from===codeFocus||reuse.to===codeFocus||codeTrace?.has(reuse.component)&&codeTrace.has(reuse.from)&&codeTrace.has(reuse.to);
   hot=Number(!!related);opacity=related?.94:0;
  }else if(codeEdge){
   const self=codeFocus&&(codeEdge.from===codeFocus||codeEdge.to===codeFocus);
   const related=subject&&(subject===codeEdge.from||subject===codeEdge.to);
   opacity=0;
   if(self||related){
    hot=1;opacity=1;
    c=related||codeEdge.to===codeFocus?ice:mint;
   }
  }else if(bridge){
   const related=bridge.from===codeFocus||bridge.to===focus||trace?.has(bridge.to)||bridge.from===subject;
   opacity=related?.86:0;
   hot=related?1:0;
   if(related)c=bridge.from===codeFocus?mint:ice;
  }else if(p){
   hot=Number(id===focus||!!trace?.has(id)||id===codeFocus||!!codeTrace?.has(id));
   if(focus&&!hot&&!neighbors?.has(id))opacity=.46;
   else if(!hot&&(codeFocus||codeTrace))opacity=chosen?.nodes?.includes(id)||chosen?.owners?.includes(id)?1:codeTrace?.28:.44;
   else if(trace&&!hot)opacity=.26;
   else if(station&&!hot&&p.zone!==station)opacity=.48;
   if(wireSignal?.nodeIds.includes(id)){
    c=wireSignal.state==='fail'?red:wireSignal.state==='pass'?mint:amber;
    hot=1;
   }
   if(id==='core.image-service'&&status){
    c=status==='已完成'?mint:status==='进行中'?ice:amber;
    hot=1;opacity=1;
   }
  }else if(edge){
   const self=focus&&(edge.from===focus||edge.to===focus);
   const related=trace?.has(edge.from)&&trace.has(edge.to)&&!edge.membership;
   const local=station&&items[lookup.get(edge.from)].p.zone===station&&items[lookup.get(edge.to)].p.zone===station;
   opacity=edge.indirect?.055:edge.branch?.42:edge.membership ? .19 : edge.cross ? .24 : .34;
   if(self||related){
    hot=1;opacity=edge.membership ? .19 : .86;
    if(!edge.membership)c=related||edge.to===focus?ice:mint;
   }else if(activeAny)opacity*=.10;
   else if(station)opacity*=local?1.35:.14;
   if(alarm){c=red;dashed=1;opacity=Math.max(.64,opacity);}
   else if(edge.state==='expired'){dashed=1;c=amber;opacity*=.62;}
  }
  if(inspection?.district){
   const {sites,peers}=inspection;
   const shown=inspection.sample.get(edge||codeEdge||reuse||bridge);
   if(shown){
    hot=1;opacity=.86;
    if(!alarm&&!dashed)c=shown.out?mint:ice;
   }else if(id&&sites.has(id)){hot=1;opacity=1;}
   else if(id&&peers.has(id))opacity=.9;
   else if(id)opacity=Math.min(opacity,.62);
   else if(edge){
    const both=sites.has(edge.from)&&sites.has(edge.to);
    opacity*=both?1.22:.22;
   }
  }
  out[k]=c[0];out[k+1]=c[1];out[k+2]=c[2];out[k+3]=opacity;
  out[k+4]=hot;out[k+5]=0;out[k+6]=0;out[k+7]=dashed;
 }

}

// The network and overlay have independent invalidation. No frame clock is
// owned by this renderer. An event can redraw just its dirty rectangles.
function route(ctx,path){
 const [a,p,q,b]=path;
 ctx.moveTo(a.x,a.y);ctx.bezierCurveTo(p.x,p.y,q.x,q.y,b.x,b.y);
}
function square(ctx,x,y,r,round){
 ctx.beginPath();ctx.roundRect(x-r,y-r,r*2,r*2,round);
}
function circle(ctx,x,y,r){
 ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
}
function vectors(ctx,lens,v){
 const {ratio,scale,x,y}=v,a=lens.zoom*scale*ratio;
 ctx.setTransform(a,0,0,a,(x+lens.tx*scale)*ratio,(y+lens.ty*scale)*ratio);
 ctx.lineJoin=ctx.lineCap='round';
}
const icons=new Map();
function symbol(ctx,p,x,y,r,color){
 const d=componentSymbol(p);
 if(!icons.has(d))icons.set(d,typeof Path2D==='function'?new Path2D(d):d);
 ctx.save();ctx.translate(x,y);ctx.scale(r/8,r/8);
 ctx.lineWidth=1.05;ctx.strokeStyle=color;ctx.stroke(icons.get(d));ctx.restore();
}
export function intersectsViewport(path,x0,y0,x1,y1){
  const [a,b,c,d]=path;
  return !(a.x<x0&&b.x<x0&&c.x<x0&&d.x<x0||a.x>x1&&b.x>x1&&c.x>x1&&d.x>x1||
    a.y<y0&&b.y<y0&&c.y<y0&&d.y<y0||a.y>y1&&b.y>y1&&c.y>y1&&d.y>y1);
}
const visibleSites=[],microSites=[];
function drawBase(ctx,mesh,s,lens,v,options){
 const zoom=lens.zoom*v.scale,unit=1/zoom;
 const reveal=detailProgress(lens.zoom*v.relative);
 const {width,height}=v,ox=v.x+v.scale*lens.tx,oy=v.y+v.scale*lens.ty;
 const baseX0=-ox*unit,baseX1=(width-ox)*unit,baseY0=-oy*unit,baseY1=(height-oy)*unit;
 function visible(p,r){
  const padW=r*unit;
  return p.x>=baseX0-padW&&p.x<=baseX1+padW&&p.y>=baseY0-padW&&p.y<=baseY1+padW;
 }
 ctx.resetTransform();ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);vectors(ctx,lens,v);
 // A soft falloff belongs to each territory, in the cached static layer.
 // It adds no hit region, outline, persistent animation or extra canvas.
 if(reveal<1)for(const p of mesh.fields){
  const radius=(p.extent||(p.growth?295:180))*1.48;
  if(!visible(p,radius*zoom))continue;
  const glow=ctx.createRadialGradient?.(p.x,p.y,1,p.x,p.y,radius);
  if(!glow)continue;
  glow.addColorStop(0,p.color||'#84caff');glow.addColorStop(1,'transparent');
  ctx.globalAlpha=.095*(1-reveal);ctx.fillStyle=glow;
  ctx.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);
 }
 ctx.globalAlpha=1;
 // Cull with the cubic control hull, not just endpoints. A wire with both
 // ends outside the screen can still cross the visible board.
 const pad=48;
 const x0=baseX0-pad*unit,x1=baseX1+pad*unit,y0=baseY0-pad*unit,y1=baseY1+pad*unit;
 const onScreen=path=>intersectsViewport(path,x0,y0,x1,y1);
 for(const group of reveal?mesh.detailLines:mesh.mapLines){
  if(group.maxX<x0||group.minX>x1||group.maxY<y0||group.minY>y1)continue;
  // Keep the full cached path at rest. During close travel a single spoke
  // in view shouldn't tessellate the other hundred offscreen curves.
  const clipped=options.moving&&group.paths.length>24&&
   (group.maxX-group.minX>x1-x0||group.maxY-group.minY>y1-y0);
  if(!group.paths.some(onScreen))continue;
  const alpha=group.alpha*(group.detail?reveal:1);
  if(group.dash)ctx.setLineDash([3*unit,4*unit]);
  // Control points stay in world units. Cache only a visible batch and
  // let the current transform move it. A new style group owns a new path.
  let stroke=clipped?null:group.stroke;
  if(!stroke){
   if(typeof Path2D==='function')stroke=new Path2D();
   else ctx.beginPath();
   for(const path of group.paths)if(!clipped||onScreen(path))route(stroke||ctx,path);
   if(!clipped)group.stroke=stroke;
  }
  // Local contrast on a bright image without tinting the wallpaper. Reuse
  // the batched paths for both strokes and leave signal colours intact.
  ctx.globalAlpha=alpha*.78;ctx.lineWidth=(group.width+.95)*unit;ctx.strokeStyle='#061226';
  if(stroke)ctx.stroke(stroke);else ctx.stroke();
  ctx.globalAlpha=alpha;ctx.lineWidth=group.width*unit;ctx.strokeStyle=group.color;
  if(stroke)ctx.stroke(stroke);else ctx.stroke();
  if(group.dash)ctx.setLineDash([]);
 }
 for(const item of mesh.activeLinks){
  const k=item.offset,path=item.path??=fibrePath(item.a,item.b);
  if(!onScreen(path))continue;
  ctx.strokeStyle=styleInk(s,k,item);ctx.globalAlpha=s[k+3]*.75;ctx.lineWidth=1.05*unit;
  ctx.beginPath();route(ctx,path);ctx.stroke();
 }
 // Ownership is separate from dependency or activity telemetry.
 for(const {block,primary,paths,ownerPath} of mesh.banks){
  const {center:c,color,extent}=block;
  if(ownerPath&&reveal<1&&onScreen(ownerPath)){
   ctx.globalAlpha=.16*(1-reveal);ctx.lineWidth=unit*.8;ctx.strokeStyle=color;
   ctx.beginPath();route(ctx,ownerPath);ctx.stroke();
  }
  if(!visible(c,extent*zoom+8))continue;
  const full=zoom*extent>120;
  ctx.globalAlpha=full?Math.min(.16,2/Math.sqrt(paths.length)):.24;
  ctx.lineWidth=.8*unit;ctx.strokeStyle=color;ctx.beginPath();
  for(const p of full?paths:primary){ctx.moveTo(c.x,c.y);ctx.lineTo(p.x,p.y);}
  ctx.stroke();
 }
 // Batch the small overview marks. At inspection zoom each package unfolds
 // into the same line symbol at its declaration and actual import sites.
 const batch=mesh.batches;
 for(const group of batch){
  if(group.radius*zoom>=fileDetail)continue;
  // Independent small circular pads avoid tessellating thousands of
  // subpixel corner arcs on every selection, even in software mode.
  const r=group.side,edge=r+Math.min(.46*unit,r*.23);
  const padW=edge+pad*unit,bx0=baseX0-padW,bx1=baseX1+padW,by0=baseY0-padW,by1=baseY1+padW;
  if(group.maxX<bx0||group.minX>bx1||group.maxY<by0||group.minY>by1)continue;
  let sites=group.sites;
  if(group.minX<bx0||group.maxX>bx1||group.minY<by0||group.maxY>by1){
   visibleSites.length=0;
   const candidates=group.cells?.(bx0,by0,bx1,by1)??group.sites;
   for(const p of candidates)if(p.x>=bx0&&p.x<=bx1&&p.y>=by0&&p.y<=by1)visibleSites.push(p);
   if(!visibleSites.length)continue;
   sites=visibleSites;
  }
  ctx.globalAlpha=group.alpha*.88;ctx.fillStyle='#091729';
  ctx.beginPath();
  for(const p of sites){ctx.moveTo(p.x+edge,p.y);ctx.arc(p.x,p.y,edge,0,2*Math.PI);}
  ctx.fill();
  ctx.globalAlpha=group.alpha;ctx.fillStyle=group.color;
  ctx.beginPath();
  for(const p of sites){ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,2*Math.PI);}
  ctx.fill();
 }
 const margin=mesh.maxRadius+6*unit;
 const files=zoom*mesh.maxRadius<fileDetail?mesh.hotFiles:
  mesh.fileCells?.(baseX0-margin,baseY0-margin,baseX1+margin,baseY1+margin)??mesh.files;
 for(const f of files){
  const {p,offset:k}=f,r=p.radius,px=r*zoom,hot=s[k+4];
  if(!hot&&px<fileDetail||!visible(p,px+6))continue;
  const color=styleInk(s,k,f),side=r;
  ctx.globalAlpha=s[k+3];square(ctx,p.x,p.y,side,side*.23);
  ctx.fillStyle='#101b2a';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=(hot?1.7:1)*unit;ctx.stroke();
  if(px>=fileDetail)symbol(ctx,p,p.x,p.y,side*.89,color);
  else if(hot){circle(ctx,p.x,p.y,markPixels*unit);ctx.fillStyle=color;ctx.fill();}
 }
 for(const item of mesh.activeMarkers){
  const {offset:k,pad,symbol:p}=item;
  if(!s[k+3]||!visible(pad,pad.radius*zoom+5))continue;
  ctx.globalAlpha=1;const r=Math.max(markPixels*unit,pad.radius);
  square(ctx,pad.x,pad.y,r,r*.2);ctx.fillStyle='#112836';ctx.fill();
  ctx.strokeStyle='#83e9d8';ctx.lineWidth=unit;ctx.stroke();symbol(ctx,p,pad.x,pad.y,r,'#adfff1');
 }
 for(const group of mesh.terminals){
  const {color,alpha,hot,region,special,sites}=group;
  visibleSites.length=microSites.length=0;
  const reach=group.maxRadius+11+7*unit;
  const candidates=group.cells?.(baseX0-reach,baseY0-reach,baseX1+reach,baseY1+reach)??sites;
  for(const p of candidates)if(visible(p,p.radius*zoom+11*zoom+7)){
   if(!hot&&!special&&!region&&p.radius*zoom<1.7)microSites.push(p);
   else visibleSites.push(p);
  }
  // At subpixel sizes the outline and fixed-size center would erase
  // every gap in a dense group. Keep one mark at every true center.
  if(microSites.length){
   ctx.globalAlpha=alpha*.79;ctx.fillStyle=color;ctx.beginPath();
   for(const p of microSites){
    const r=Math.max(.36*unit,p.radius*.88);
    ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,2*Math.PI);
   }
   ctx.fill();
  }
  if(!visibleSites.length)continue;
  const phase=special||region?1:reveal;
  ctx.globalAlpha=alpha;ctx.fillStyle='#101928';ctx.strokeStyle=color;
  ctx.beginPath();
  for(const p of visibleSites){
   if(phase){
    const r=p.radius*(.69+.31*phase);
    ctx.roundRect(p.x-r,p.y-r,r*2,r*2,r*cornerRatio(p,phase));
   }else{
    const r=p.radius*.69;
    ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,2*Math.PI);
   }
  }
  ctx.fill();
  if(region){
   ctx.globalAlpha=.11*alpha;ctx.fillStyle=color;ctx.fill();
   ctx.globalAlpha=alpha;ctx.lineWidth=(hot?1.65:1.12)*unit;ctx.stroke();
   ctx.beginPath();
   for(const {x,y,radius:r} of visibleSites)for(const side of [-1,1])for(const axis of [0,1]){
    const d=side*(r+5),end=side*(r+10);
    ctx.moveTo(x+(axis?d:0),y+(axis?0:d));ctx.lineTo(x+(axis?end:0),y+(axis?0:end));
   }
   ctx.lineWidth=.95*unit;ctx.stroke();
  }else{
   ctx.globalAlpha=alpha*(hot?1:.88);ctx.lineWidth=(hot?1.52:1)*unit;ctx.stroke();
   if(phase<1){
    ctx.globalAlpha*=1-phase;
    ctx.beginPath();ctx.fillStyle=color;
    for(const p of visibleSites){
     const r=Math.max(p.radius*.235,1.3*unit);
     ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,2*Math.PI);
    }
    ctx.fill();
   }
  }
  // Reserve the selection halo for a single terminal. District hover
  // brightens its members without putting a second outline around each.
  if(hot&&phase<1&&!options.inspection?.district){
   ctx.globalAlpha=.34*(1-phase);ctx.lineWidth=unit;
   ctx.beginPath();
   for(const {x,y,radius} of visibleSites){
    const r=radius*.69+4*unit;
    ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,2*Math.PI);
   }
   ctx.stroke();
  }
 }
 visibleSites.length=microSites.length=0;
 ctx.globalAlpha=1;ctx.resetTransform();
}

// Pre-group stable styles once per selection/status change. A pan or zoom
// never needs to parse colors or change the pen for every wire.
function groupNetwork(mesh,s){
 const lines=new Map(),nodes=new Map();
 for(const item of mesh.lines){
  const {edge,alarm,offset:k}=item;
  const active=s[k+4],color=styleInk(s,k,item),dash=s[k+7];
  const overview=mesh.overview.has(edge);
  const detail=!active&&!alarm&&!overview&&!edge.membership&&!edge.branch&&(edge.cross||!edge.path.some(p=>p.region));
  const alpha=Math.min(1,s[k+3]*(active||alarm?1:overview?1.46:edge.membership?1:.74));
  const width=alarm?1.32:edge.membership?.83:active?1.32:overview?1.05:.87;
  const key=color+'/'+alpha+'/'+width+'/'+dash+'/'+detail;
  let group=lines.get(key);
  if(!group){
   group={color,alpha,width,dash,detail,paths:[],minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity};
   lines.set(key,group);
  }
  const path=edge.path;
  group.paths.push(path);
  for(let j=0;j<4;j++){
   const pt=path[j];
   if(pt.x<group.minX)group.minX=pt.x;
   if(pt.x>group.maxX)group.maxX=pt.x;
   if(pt.y<group.minY)group.minY=pt.y;
   if(pt.y>group.maxY)group.maxY=pt.y;
  }
 }
 for(let i=0;i<mesh.count;i++){
  const item=mesh.items[i],{p,offset:k}=item,color=styleInk(s,k,item),alpha=s[k+3],hot=s[k+4];
  const region=!!p.region,special=p.heart;
  const key=color+'/'+alpha+'/'+hot+'/'+region+'/'+special;
  if(!nodes.has(key))nodes.set(key,{color,alpha,hot,region,special,sites:[],maxRadius:0});
  const group=nodes.get(key);
  group.sites.push(p);group.maxRadius=Math.max(group.maxRadius,p.radius);
 }
 mesh.terminals=[...nodes.values()];
 for(const group of mesh.terminals)group.cells=indexSites(group.sites);
 mesh.detailLines=[...lines.values()].sort((a,b)=>a.width-b.width);
 mesh.mapLines=mesh.detailLines.filter(g=>!g.detail);
}
function cacheMarks(mesh,styles){
 groupNetwork(mesh,styles);
 const groups=new Map();
 mesh.hotFiles=[];mesh.maxRadius=0;
 for(const f of mesh.files){
  const {p,offset:k}=f,hot=styles[k+4];
  const color=styleInk(styles,k,f),level=p.degree>=12?.94:p.degree?.76:.56;
  if(hot)mesh.hotFiles.push(f);
  else{
   const alpha=styles[k+3]*level,key=color+'/'+alpha+'/'+p.radius;
   let group=groups.get(key);
   if(!group){
    group={color,alpha,radius:p.radius,side:p.radius*.8,sites:[],minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity};
    groups.set(key,group);
   }
   group.sites.push(p);
   if(p.x<group.minX)group.minX=p.x;
   if(p.x>group.maxX)group.maxX=p.x;
   if(p.y<group.minY)group.minY=p.y;
   if(p.y>group.maxY)group.maxY=p.y;
  }
  if(p.radius>mesh.maxRadius)mesh.maxRadius=p.radius;
 }
 mesh.batches=[...groups.values()];
 for(const group of mesh.batches)group.cells=indexSites(group.sites);
 if(mesh.fileCells===undefined)mesh.fileCells=indexSites(mesh.files,item=>item.p);
 mesh.activeMarkers=mesh.markers.filter(item=>styles[item.offset+3]>0);
 mesh.markLayers=new Map(mesh.hotFiles.map(file=>[file.p,1]));
 for(const {pad} of mesh.activeMarkers)mesh.markLayers.set(pad,2);
 mesh.activeLinks=mesh.connectors.filter(item=>styles[item.offset+3]>0);
}
function renderSignals(ctx,mesh,options,lens,v,damage){
 ctx.resetTransform();
 for(const [x,y,w] of damage)ctx.clearRect(x,y,w,w);
 damage.length=0;
 const scale=v.scale*v.ratio,zoom=lens.zoom*scale;
 function project(p,margin=0){
  const q=lens.point(p),x=v.ratio*v.x+scale*q.x,y=v.ratio*v.y+scale*q.y;
  if(margin){
   const size=Math.ceil(margin)+2;damage.push([Math.floor(x-size),Math.floor(y-size),size*2+2]);
  }
  return {x,y};
 }
 for(const ev of options.pulses||[]){
  const t=(options.now-ev.start)/ev.duration;
  if(t<0||t>1)continue;
  const {path}=ev.target,lengths=ev.target.lengths??=measureRoute(path);
  const at=f=>project(routePoint(path,lengths,ev.reverse?1-f:f));
  const a=at(t),r=v.ratio*1.92,length=lengths.at(-1)*zoom;
  const color=ev.kind==='error'?'#ff8d83':ev.kind==='link'?'#b2caff':ev.kind==='nav'?'#8bd9ff':'#7ff1d8';
  const span=Math.min(.24,46*v.ratio/Math.max(1,length),t);
  const alpha=Math.min(1,t*10,(1-t)*9);
  let tail=at(t-span),x=a.x,y=a.y,right=x,bottom=y;
  ctx.lineCap='round';ctx.strokeStyle=color;
  // A short tapered trail follows the very same curve as the static wire.
  for(let i=1;i<=8;i++){
   const k=i/8,q=i===8?a:at(t-span*(1-k));
   x=Math.min(x,tail.x);y=Math.min(y,tail.y);
   right=Math.max(right,tail.x);bottom=Math.max(bottom,tail.y);
   ctx.globalAlpha=alpha*k*.86;ctx.lineWidth=r*(.42+k*.86);
   ctx.beginPath();ctx.moveTo(tail.x,tail.y);ctx.lineTo(q.x,q.y);ctx.stroke();
   tail=q;
  }
  const margin=Math.ceil(r*3+2);
  damage.push([Math.floor(x)-margin,Math.floor(y)-margin,Math.ceil(Math.max(right-x,bottom-y))+margin*2+2]);
  ctx.globalAlpha=.17*alpha;circle(ctx,a.x,a.y,r*2.8);ctx.fillStyle=color;ctx.fill();
  ctx.globalAlpha=alpha;circle(ctx,a.x,a.y,r);ctx.fillStyle='#f6ffff';ctx.fill();
 }
 for(const ev of options.ripples||[]){
  const t=(options.now-ev.start)/ev.duration,p=mesh.points.get(ev.target);
  if(!p||t<0||t>1)continue;
  const phase=p.region||p.heart?1:detailProgress(lens.zoom*v.relative);
  const large=phase>.5;
  const r=p.radius*(.69+.31*phase)*zoom+(2+15*(1-(1-t)**2))*v.ratio,a=project(p,r*(large?1.42:1)+2*v.ratio);
  if(large){
   square(ctx,a.x,a.y,r,r*cornerRatio(p,phase));
  }else circle(ctx,a.x,a.y,r);
  ctx.lineWidth=1.45*v.ratio;
  ctx.strokeStyle=ev.kind==='error'?'#ff8d83':'#b4f8ff';ctx.globalAlpha=(1-t)**2;ctx.stroke();
 }
 ctx.globalAlpha=1;
}
const stateKeys=['station','trace','codeTrace','focus','codeFocus','status','wireSignal','inspection'];
// Redistribute a fixed overscan budget toward the newly exposed edge.
// During a zoom that exposes both edges retain a symmetric reserve.
export function trailingPadding(start,end,priorStart,priorEnd){
 if(start<priorStart&&end<=priorEnd)return .51;
 if(end>priorEnd&&start>=priorStart)return .15;
 return .33;
}
export function createNeuralRenderer(canvas,onMode){
 let ctx,signals,overlay,mesh,styles,prior,previous,lastZoom=1,frame=0,redraws=0;
 const damage=[];
 const images=motionImages(canvas);
 let atlas;
 function releaseAtlas(){
  if(!atlas)return;
  canvas.style.width=canvas.style.height=canvas.style.transform=canvas.style.willChange='';
  atlas=null;
 }
 // One bounded image moves with the hit layer. At high zoom keep only a
 // padded viewport rather than allocating the full magnified graph. A
 // direction change inside the padding reuses the same backing store.
 function movePlane(lens,v,options){
  const k=lens.zoom*v.scale,px=k*v.ratio,detail=lens.zoom*v.relative;
  const ox=v.x+lens.tx*v.scale,oy=v.y+lens.ty*v.scale;
  const b=mesh.bounds;
  const left=Math.max(b.x,-ox/k),top=Math.max(b.y,-oy/k);
  const right=Math.min(b.x+b.width,(v.width-ox)/k),bottom=Math.min(b.y+b.height,(v.height-oy)/k);
  const visible=left<right&&top<bottom;
  // An inward first wheel step can composite the resting image directly.
  // Never reuse it across a selection, a resize or a change of density.
  const p=previous;
  if(!atlas&&p&&!p.moving&&p.lens===lens&&p.ratio===v.ratio&&p.width===v.width&&p.height===v.height&&k>p.scale*lens.zoom){
   const unit=p.scale*lens.zoom,scale=unit*v.ratio;
   const x=-(p.x+lens.tx*p.scale)/unit,y=-(p.y+lens.ty*p.scale)/unit;
   if(left>=x&&top>=y&&right<=x+p.width/unit&&bottom<=y+p.height/unit){
    canvas.style.width=canvas.width+'px';canvas.style.height=canvas.height+'px';canvas.style.willChange='transform';
    atlas={x,y,endX:x+p.width/unit,endY:y+p.height/unit,scale,level:p.relative*lens.zoom>=1.55?1:0,demand:scale,full:false};
   }
  }
  const level=detail>=(atlas?.level?1.35:1.61)?1:0;
  const fullScale=Math.min(1.18,Math.sqrt(1850000/(b.width*b.height)));
  if(!Number.isFinite(fullScale)||fullScale<.12)return false;
  if(!coversMotion(atlas,level,px,left,top,right,bottom)){
   const cached=visible&&images.restore(ctx,level,px,left,top,right,bottom);
   if(cached){
    atlas=cached;
   }else{
    const full=px<fullScale*2.24;
    const bias=visible&&atlas&&!atlas.full;
    const zoomingOut=bias&&px<atlas.demand*.96;
    const backX=bias?trailingPadding(left,right,atlas.x,atlas.endX):.33;
    const backY=bias?trailingPadding(top,bottom,atlas.y,atlas.endY):.33;
    const span=zoomingOut?.92:.66;
    const padLeftX=zoomingOut?.46:backX,padTopY=zoomingOut?.46:backY;
    const x=full||!visible?b.x:Math.max(b.x,left-v.width*padLeftX/k);
    const y=full||!visible?b.y:Math.max(b.y,top-v.height*padTopY/k);
    const endX=full||!visible?b.x+b.width:Math.min(b.x+b.width,right+v.width*(span-padLeftX)/k);
    const endY=full||!visible?b.y+b.height:Math.min(b.y+b.height,bottom+v.height*(span-padTopY)/k);
    const scale=full?Math.min(fullScale,Math.max(.32,px*1.35)):
     Math.min(px,Math.sqrt(2300000/((endX-x)*(endY-y))));
    const w=Math.ceil((endX-x)*scale),h=Math.ceil((endY-y)*scale);
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    const base={zoom:1,tx:-x,ty:-y};
    drawBase(ctx,mesh,styles,base,{x:0,y:0,scale,width:w,height:h,relative:level?1.74:1,ratio:1},options);
    atlas={x,y,endX,endY,scale,level,demand:px,full};
    images.remember(atlas);
   }
   canvas.style.width=canvas.width+'px';canvas.style.height=canvas.height+'px';
   canvas.style.willChange='transform';
   canvas.dataset.baseFrame=String(++redraws);
  }
  const a=k/atlas.scale;
  canvas.style.transform='matrix('+[a,0,0,a,ox+k*atlas.x,oy+k*atlas.y].join(',')+')';
  return true;
 }
 function load(points,edges,extra={}){
  // This surface is only painted and composited. Readback is confined
  // to isolated diagnostics, so allow the browser's accelerated path.
  images.clear();releaseAtlas();ctx=canvas.getContext('2d',{alpha:true});
  mesh=packNetwork(points,edges,extra);styles=new Float32Array(mesh.items.length*8);
  prior=previous=null;
  Object.assign(canvas.dataset,{components:extra.codeCity?.components?.size||0,cells:mesh.count,
   fibres:mesh.edgeCount,codeBuildings:mesh.codeCount,codeStreets:mesh.codeEdgeCount});
  onMode(!!ctx);
 }
 function lost(e){e.preventDefault();suspend();ctx=null;onMode(false);}
 function restore(){
  ctx=canvas.getContext('2d');previous=prior=null;
  onMode(!!ctx);
 }
 canvas.addEventListener('contextlost',lost);
 canvas.addEventListener('contextrestored',restore);
 function paint(lens,viewport,options={}){
  if(!ctx||!mesh||!lens||!viewport||!mesh.count||!(viewport.width>0&&viewport.height>0))return;
  const {width,height,x,y,scale}=viewport;
  const ratio=Math.min(Math.max(1,viewport.ratio||1),Math.sqrt(5300000/(width*height)));
  const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
  // A flat selection changes only the SVG inspection layer. Keep selection
  // metadata synchronous, even when the backing canvas stays untouched.
  const selected=options.overlayFocus||options.focus||options.codeFocus||'';
  if(canvas.dataset.selection!==selected)canvas.dataset.selection=selected;
  const changed=!prior||stateKeys.some(k=>prior[k]!==options[k]);
  const moving=!!options.moving;
  const moved=previous?.moving!==moving||previous.lens!==lens||previous.w!==w||previous.h!==h||previous.x!==x||
   previous.y!==y||previous.scale!==scale||previous.width!==width||previous.height!==height;
  const animating=options.pulses?.length||options.ripples?.length;
  if(!changed&&!moved&&!animating&&!damage.length)return;
  const v={...viewport,ratio,relative:viewport.relative??1};
  if(changed){
   prior=Object.fromEntries(stateKeys.map(key=>[key,options[key]]));
   images.clear();releaseAtlas();previous=null;writeStyles(mesh,styles,prior);cacheMarks(mesh,styles);
  }
  if(moved||changed){
   if(!moving||!movePlane(lens,v,options)){
    releaseAtlas();
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    drawBase(ctx,mesh,styles,lens,v,options);
    canvas.dataset.baseFrame=String(++redraws);
   }
   previous={lens,w,h,x,y,scale,width,height,moving,ratio,relative:v.relative};
   lastZoom=scale*lens.zoom;
  }
  if(animating&&!overlay){
   overlay=canvas.ownerDocument.createElement('canvas');overlay.className='hub-signal-plane';
   overlay.setAttribute('aria-hidden','true');canvas.after(overlay);
   signals=overlay.getContext('2d',{alpha:true});
  }
  if(signals&&(animating||damage.length)){
   overlay.hidden=!animating;
   if(overlay.width!==w)overlay.width=w;
   if(overlay.height!==h)overlay.height=h;
   renderSignals(signals,mesh,options,lens,v,damage);
  }
  canvas.dataset.frame=String(++frame);
 }
 function suspend(){
  images.clear();releaseAtlas();damage.length=0;
  if(overlay){
   overlay.hidden=true;
   overlay.width=overlay.height=1;
  }
  if(previous?.moving)previous=null;
 }
 function dispose(){
  canvas.removeEventListener('contextlost',lost);canvas.removeEventListener('contextrestored',restore);
  images.clear();releaseAtlas();overlay?.remove();damage.length=0;previous=prior=ctx=signals=overlay=styles=mesh=null;
 }
 return {load,paint,suspend,dispose,invalidateLayout(reindex=false){
  images.clear();releaseAtlas();previous=null;
  if(!reindex||!mesh)return;
  mesh.fileCells=undefined;
  prior=null;
  mesh.index.clear();
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const {p} of mesh.items)if(p){
   const r=p.radius+24;
   left=Math.min(left,p.x-r);right=Math.max(right,p.x+r);
   top=Math.min(top,p.y-r);bottom=Math.max(bottom,p.y+r);
  }
  mesh.bounds={x:left,y:top,width:right-left,height:bottom-top};
  for(const item of mesh.connectors)item.path=undefined;
  for(const {p} of mesh.files){
   const key=Math.floor(p.x/32)+','+Math.floor(p.y/32);
   if(!mesh.index.has(key))mesh.index.set(key,[]);
   mesh.index.get(key).push(p);
  }
 },pick:point=>ctx&&mesh?pickBuilding(mesh,point,previous?previous.scale*previous.lens.zoom:lastZoom):null,get available(){return !!ctx;}};
}
