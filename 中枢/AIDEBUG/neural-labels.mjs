import {readingBounds} from './neural-chip.mjs';
import {orderBadge} from './order-telemetry.mjs';
// AI-CHAIN: hub.map -> lib.domain | Give a traced path readable stops at the current camera scale. | center | center.neural
// Plan in screen coordinates. The world position is still owned by the same
// neuron. Labels neither add graph nodes nor change camera geometry.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const overlaps=(a,b,pad=4)=>a.x<b.x+b.w+pad&&a.x+a.w+pad>b.x&&a.y<b.y+b.h+pad&&a.y+a.h+pad>b.y;
// All distances here are in CSS pixels. A six-character bank caption needs
// room for its padding and gap. A selected bank can contain hundreds of
// small files, so its visible width determines when to expose file names.
export function bankLabelMode(width,viewport,zoom,radius,focused,height=Infinity){
 if(width<92)return '';
 if(zoom>1.6&&(radius>15||focused&&width>=Math.min(450,viewport*.59,height*.57)))return 'files';
 return 'bank';
}
function hits(rect,point){
 const dx=point.x-clamp(point.x,rect.x,rect.x+rect.w),dy=point.y-clamp(point.y,rect.y,rect.y+rect.h);
 return dx*dx+dy*dy<(point.r+4)**2;
}
const aboveCandidates=[[0,-1],[0,1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1],[.56,1],[-.56,1],[.56,-1],[-.56,-1]];
const belowCandidates=[[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1],[.56,1],[-.56,1],[.56,-1],[-.56,-1]];
const routeSpaces=[5,20,43,72,102];
// If every nearby position is blocked, the nearest free row either
// contains the anchor or touches an obstacle edge. Use projected bounds,
// never DOM measurements, and only run this search on a settled camera.
function freeLabelBox(item,width,height,blocks,compact=false){
 const w=compact?123:item.width,h=26,pad=compact?2:4,edge=compact?3:8,ex=width-w-edge,ey=height-h-edge;
 if(ex<edge||ey<edge)return;
 const x=item.x-w/2,y=item.y-h/2;
 const rows=new Set([clamp(y,edge,ey),edge,ey]);
 for(const b of blocks){
  rows.add(b.y-pad-h);
  rows.add(b.y+b.h+pad);
 }
 let best,minimum=Infinity;
 for(const top of rows){
  if(top<edge||top>ey||Math.abs(top-y)>=minimum)continue;
  let left=edge;
  function gap(right){
   if(right<left)return;
   const px=clamp(x,left,right),distance=Math.hypot(px-x,top-y);
   if(distance<minimum){best={x:px,y:top,w,h};minimum=distance;}
  }
  for(const b of blocks){
   if(b.y+b.h+pad<=top||b.y-pad-h>=top)continue;
   gap(Math.min(ex,b.x-pad-w));
   left=Math.max(left,b.x+b.w+pad);
   if(left>ex)break;
  }
  gap(ex);
 }
 return best;
}
export function placeRouteLabels(subjects,points,{width,height,keep=[],names=[]}){
 const occupied=keep.concat(names),matched=[];
 for(const item of subjects){
  const {x,y,r}=item,w=item.width,h=26;
  if(x<0||x>width||y<0||y>height)continue;
  let choice,minimum=Infinity;
  // Try the four close directions before allowing a longer leader. Retain
  // the first equal score to make a return to the same view deterministic.
  const candidates=item.above?aboveCandidates:belowCandidates;
  for(const space of routeSpaces){
   for(const [dx,dy] of candidates){
    const ax=x+dx*(r+space+w/2)-w/2,ay=y+dy*(r+space+h/2)-h/2;
    const bx=clamp(ax,8,width-w-8),by=clamp(ay,8,height-h-8);
    let score=space+Math.abs(ax-bx)+Math.abs(ay-by);
    if(score>=minimum)continue;
    const box={x:bx,y:by,w,h};
    for(let i=0;i<occupied.length&&score<minimum;i++)if(overlaps(occupied[i],box))score+=5000;
    for(let i=0;i<points.length&&score<minimum;i++)if(hits(box,points[i]))score+=3000;
    if(score<minimum){choice=box;minimum=score;}
   }
   if(minimum<=space)break;
  }
  if(minimum>=3000){
   const blocks=occupied.concat(points.map(p=>({x:p.x-p.r,y:p.y-p.r,w:p.r*2,h:p.r*2})));
   blocks.sort((a,b)=>a.x-b.x);
   const free=freeLabelBox(item,width,height,blocks);
   choice=free||item.status&&freeLabelBox(item,width,height,blocks,true)||choice;
  }
  const targetX=clamp(x,choice.x+8,choice.x+choice.w-8),targetY=clamp(y,choice.y+4,choice.y+h-4);
  const dx=targetX-x,dy=targetY-y,angle=Math.atan2(dy,dx);
  matched.push({...item,box:choice,angle,length:Math.max(0,Math.hypot(dx,dy)-r)});
  occupied.push(choice);
 }
 return matched;
}

const stopNames={
 'os.matrix':'工作电脑','workspace.canvas':'项目画布','workspace.artist':'Iris · 绘图专家',
 'core.image-service':'图像服务','workspace.receipt':'回执记录',
 'workspace.original':'作品原版','hub.knowledge':'开发知识库'
};
export const stateShape=state=>({
 '已移出':'M5 12h14',
 '验图异常':'M12 4v10m0 5v1',
 '已完成':'M4 12l5 5L20 6',
 '进行中':'M8 5l11 7-11 7z',
 '已取消':'M6 6l12 12M18 6 6 18',
 '失败':'M12 4v10m0 5v1',
 '记录待核验':'M12 4v10m0 5v1',
 '等待核对':'M12 7v5l4 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0'
})[state]||'';

// Reuse DOM between camera settles. No interval or animation clock is
// installed here. During a gesture the world carries its labels with it.
export function createRouteLabels({world,open}){
 const doc=world.ownerDocument,layer=doc.createElement('div');
 layer.className='hub-route-labels';layer.hidden=true;
 world.append(layer);
 const buttons=new Map();
 function item(id){
  if(buttons.has(id))return buttons.get(id);
  const button=doc.createElement('button'),lead=doc.createElement('span');
  lead.className='hub-route-lead';
  button.type='button';button.className='hub-route-stop';button.tabIndex=-1;
  button.dataset.orbitControl='';button.dataset.forNode=id;
  button.innerHTML='<b></b><svg aria-hidden="true" viewBox="0 0 24 24"><path/></svg><span></span>';
  button.onclick=e=>{e.stopPropagation();open(id);};
  button.ondblclick=e=>e.stopPropagation();
  layer.prepend(lead);layer.append(button);
  const pair={button,lead};buttons.set(id,pair);return pair;
 }
 function hide(){
  if(!layer.hidden)layer.hidden=true;
  if(world.hasAttribute('data-route'))world.removeAttribute('data-route');
 }
 function update({metrics,cam,route,points,order,active,occupied=[]}){
  const status=order?.state||'';
  const warn=['记录待核验','等待核对','失败'].includes(status);
  if(!active||!metrics||!route&&!warn&&status!=='进行中'){hide();return;}
  const zoom=metrics.scale*cam.scale,tx=metrics.x+metrics.scale*cam.x,ty=metrics.y+metrics.scale*cam.y;
  if(!Number.isFinite(zoom)||zoom<=0){hide();return;}
  const subjects=[];
  const ids=route||['core.image-service'];
  for(const [i,id] of ids.entries()){
   const p=points.get(id);if(!p)continue;
   const node={id,x:tx+p.x*zoom,y:ty+p.y*zoom,r:(p.radius||16)*(p.magnification||1)*zoom};
   const name=route?stopNames[id]:status;
   const isService=id==='core.image-service';
   const badge=isService?orderBadge(order):'';
   const title=!route&&order.waiting>1?name+' '+(order.waiting>99?'99+':order.waiting):name;
   subjects.push({...node,index:i+1,name:title,badge,status:!route,width:title.length*12+20+(route?22:56)+(badge?18:0)});
  }
  const {width,height}=metrics;
  // Normal view shares the projected map, including the entire growth
  // orbit and live readings. Tracing only names the highlighted stops.
  const keep=route?[{x:width/2-99,y:8,w:198,h:38},{x:width-185,y:height-58,w:185,h:58}]:occupied;
  const positions=placeRouteLabels(subjects,subjects,{width,height,keep});
  const transform=(x,y)=>'translate3d('+((x-tx)/zoom).toFixed(3)+'px,'+((y-ty)/zoom).toFixed(3)+'px,0) scale('+(1/zoom).toFixed(6)+')';
  const live=new Set();
  for(const {id,name,index,badge,box,x,y,r,length,angle,width} of positions){
   live.add(id);
   const {lead,button}=item(id);
   const title=(route?'第 '+index+' 步，':'')+(route?name:'图像服务')+(badge?'，'+badge:'')+
    (id==='core.image-service'&&order.waiting?'，'+order.waiting+' 单':'');
   const key=title+'|'+name+'|'+box.w;
   if(button.dataset.caption!==key){
    button.dataset.caption=key;
    button.dataset.status=badge;
    if(box.w<width)button.dataset.compact=name.length>4?'small':'normal';
    else delete button.dataset.compact;
    button.setAttribute('aria-label',title);
    button.querySelector('b').textContent=route?String(index):'';
    button.querySelector('path').setAttribute('d',stateShape(badge));
    button.querySelector('span').textContent=name;
    button.style.width=box.w+'px';
   }
   button.style.transform=transform(box.x,box.y);
   lead.style.transform=transform(x+r*Math.cos(angle),y+r*Math.sin(angle))+' rotate('+angle+'rad)';
   lead.style.width=length.toFixed(1)+'px';
   lead.hidden=length<2;button.hidden=false;
  }
  for(const [key,{button,lead}] of buttons)if(!live.has(key))button.hidden=lead.hidden=true;
  layer.hidden=!live.size;world.toggleAttribute('data-route',!!route&&live.size>0);
 }
 return {update,hide};
}

// At overview scale the original 15-unit SVG label can be under six
// CSS pixels. Allocate readable names in screen units after the camera
// settles. Keep all keyboard targets in place.
const regionSteps=[5,10,14,19,24,30,38,46,56,66,78,90,104,116,126];
const zoneSteps=[4,12,21,34,46,58,72];
const denseSteps=[4,10,16,24];
const lateralOffsets=[0,-.25,.25,-.55,.55,-.84,.84];
export function placeNames(items,zoom,bounds){
 const boxes=[],size=56,bins=new Map();
 const cellKey=(a,b)=>((a+16384)<<15)|((b+16384)&32767);
 function insert(box){
  const x=Math.floor((box.x-3)/size),y=Math.floor((box.y-3)/size);
  const right=Math.floor((box.x+box.w+3)/size),bottom=Math.floor((box.y+box.h+3)/size);
  for(let a=x;a<=right;a++)for(let b=y;b<=bottom;b++){
   const k=cellKey(a,b);
   let bucket=bins.get(k);
   if(!bucket){bucket=[];bins.set(k,bucket);}
   bucket.push(box);
  }
 }
 function blocked(box){
  const x=Math.floor((box.x-3)/size),y=Math.floor((box.y-3)/size);
  const right=Math.floor((box.x+box.w+3)/size),bottom=Math.floor((box.y+box.h+3)/size);
  const bw=box.w,bh=box.h;
  for(let a=x;a<=right;a++)for(let b=y;b<=bottom;b++){
   const bucket=bins.get(cellKey(a,b));
   if(!bucket)continue;
   for(let i=0;i<bucket.length;i++){
    const old=bucket[i];
    if(!old.circle){
     if(overlaps(box,old,1.6))return true;
    }else{
     const c=old.circle,dx=c.x-clamp(c.x,box.x,box.x+bw),dy=c.y-clamp(c.y,box.y,box.y+bh);
     if(dx*dx+dy*dy<(c.r+1.8)**2)return true;
    }
   }
  }
  return false;
 }
 if(bounds?.controls)insert(bounds.controls);
 if(bounds?.tools)insert(bounds.tools);
 // All titles must leave source cores clickable, including at overview.
 for(const core of bounds?.cores||[])insert(core);
 for(const {x,y,r,voice} of items){
  insert({x:x-r,y:y-r,w:2*r,h:2*r,circle:{x,y,r}});
  if(voice)insert(voice);
 }
 const minX=bounds?2-(bounds.padX||0):-Infinity,minY=bounds?2-(bounds.padY||0):-Infinity;
 const maxX=bounds?bounds.w+(bounds.padX||0)-2:Infinity,maxY=bounds?bounds.h+(bounds.padY||0)-2:Infinity;
 const clear=box=>box.x>=minX&&box.y>=minY&&box.x+box.w<maxX&&box.y+box.h<maxY&&!blocked(box);
 let used=0;
 for(const n of items.slice().sort((a,b)=>b.priority-a.priority)){
  // Every disc already occupies its cells. A hidden label has no box to size.
  if(n.omit){boxes.push({item:n,visible:false,leader:null});continue;}
  if(n.keyboard){
   if(bounds?.dock)insert({x:0,y:bounds.dock.y,w:bounds.dock.width,h:bounds.h-bounds.dock.y});
   for(const box of bounds?.keep||[])insert(box);
  }
  const {x,y,r,region,lines,width}=n;
  const font=region?clamp(22*zoom,zoom<.145?10:zoom<.19?11:zoom<.42?12:14,19):clamp(16*zoom,zoom<.31?11:13,16);
  const w=Math.max(width*font/15+5,n.caption?font*5.5:0),h=font*(1.24*lines+(n.caption?1:0))+2;
  const down={x:x-w/2,y:y+r+3,w,h},up={x:x-w/2,y:y-r-3-h,w,h};
  const options=[down,up];
  if(region&&n.legend)options.unshift({x:n.legend.x-w/2,y:n.legend.y-h/2,w,h,legend:true});
  if(zoom<.72||n.inZone){
   const ax=r+4,ay=y-h/2;
   options.push({x:x+ax,y:ay,w,h},{x:x-ax-w,y:ay,w,h});
   for(const box of [down,up])for(const sign of [1,-1])options.push({x:box.x+sign*(w/2-5),y:box.y,w,h});
  }
  // On a narrow overview a distant caption can appear to belong to the
  // neighbouring hub. Stay on its own vertical axis, then use a short lead.
  const compact=region&&zoom<.32&&!n.inZone;
  let pick;
  if(n.heart){
   const crown={...up,y:y-Math.max(r+4+h,115*n.unit+font+1),legend:true};
   pick=[crown,up].find(clear);
  }else if(region&&n.legend&&!n.inZone){
   const below={x:n.legend.x-w/2,y:n.legend.y+3,w,h};
   if(clear(below))pick=below;
   if(!pick&&compact)for(let delta=3;delta<w*.42&&!pick;delta+=3){
    pick=[{...below,x:below.x+delta},{...below,x:below.x-delta}].find(clear);
   }
  }
  if(!pick&&compact){
   const left=clamp(x-w/2,minX+1,maxX-w-1);
   for(let gap=3;gap<=(zoom<.16?68:Math.min(54,zoom*230+10))&&!pick;gap+=2){
    for(const top of [y+r+gap,y-r-gap-h]){
     const b={x:left,y:top,w,h};
     if(clear(b)){pick=b;break;}
    }
   }
  }else if(!pick)pick=options.find(clear);
  // Keep the most important names legible on narrow and highly scaled
  // viewports. A thin leader still ties displaced names to their exact ring.
  if(!pick&&(region||n.inZone||n.keyboard||zoom<.5||n.priority>10000)){
   for(const d of region?regionSteps:(n.inZone?zoneSteps:denseSteps)){
    choose:for(const sign of [1,-1])for(const offset of lateralOffsets){
     const candidate={x:x-w/2+offset*(w+d),y:y+sign*(r+3+d+h/2)-h/2,w,h};
     if(clear(candidate)){pick=candidate;break choose;}
    }
    if(pick)break;
   }
  }
  // Extremely dense views leave only small diagonal gaps. Search
  // those gaps only for the first few names, after the usual placements fail.
  if(!pick&&(n.keyboard||zoom<.31&&(region||used<9))){
   search:for(let step=6;step<=(n.keyboard?204:96);step+=6){
    for(let side=-step;side<=step;side+=6)for(const [dx,dy] of [[step,side],[-step,side],[side,step],[side,-step]]){
     const box={x:x+dx-w/2,y:y+dy-h/2,w,h};
     if(clear(box)){pick=box;break search;}
    }
   }
  }
  // A complete keyboard title can be taller than a nearby gap on
  // portrait screens. Try the remaining margins with the same hit guards.
  if(!pick&&n.keyboard&&lines>2&&bounds){
   let nearest=Infinity;
   const stride=Math.max(6,Math.ceil(Math.max(bounds.w,bounds.h)/100));
   for(let top=minY;top+h<maxY;top+=stride)for(let left=minX;left+w<maxX;left+=stride){
    const distance=(left+w/2-x)**2+(top+h/2-y)**2;
    if(distance>=nearest)continue;
    const candidate={x:left,y:top,w,h};
    if(clear(candidate)){nearest=distance;pick=candidate;}
   }
  }
  const chosen=pick||down,visible=!!pick;
  if(visible){insert(chosen);used++;}
  const dx=clamp(x,chosen.x+4,chosen.x+w-4)-x,dy=clamp(y,chosen.y+1,chosen.y+h-1)-y;
  const distance=Math.hypot(dx,dy);
  const leader=!chosen.legend&&visible&&distance>r+7?{x1:r*dx/distance,y1:r*dy/distance,x2:dx,y2:dy}:null;
  boxes.push({item:n,font,x:chosen.x+w/2-x,y:chosen.y+1+font-y,visible,box:chosen,leader});
 }
 return boxes;
}

export function createNeuralNames(){
 let revision=0,cached='';
 function update(points,zoom,station,cam,focus,metrics,controls,keyboard='',keep=[],cores=[]){
  if(!points.size||!(zoom>0))return;
  const {scale}=cam;
  // Resolve collisions in the visible viewport, including after free flight.
  // CSS dimensions can stay unchanged when a window moves to another
  // display. Sample its actual ratio once, including the normal 1x case.
  let dpi=1;
  for(const p of points.values()){
   const view=p.neuralTitle?.el?.ownerDocument?.defaultView;
   if(view){dpi=view.devicePixelRatio||1;break;}
  }
  const key=[revision,keyboard,dpi,metrics.x,metrics.y,metrics.dock?.y,metrics.dock?.width,zoom.toFixed(5),station,scale.toFixed(4),focus,metrics.width,metrics.height,metrics.toolsBox?.x,metrics.toolsBox?.y,metrics.toolsBox?.w,metrics.toolsBox?.h,controls?.x,controls?.y,controls?.w,controls?.h,cam.x,cam.y].join(':');
  if(cached===key)return;
  cached=key;
  const visible=[],near=points.get(focus)?.neighbors;
  const tx=metrics.x+cam.x*metrics.scale,ty=metrics.y+cam.y*metrics.scale;

  // Reserve space for every cell, including those named only on focus. A
  // station visit reveals the whole local vocabulary even in a short window.
  const budget=scale>1.86?points.size:Math.round(Math.max(0,scale-1.09)*24);
  const ranked=budget&&!station&&!focus?[...points].filter(([,p])=>!p.region&&p.neuralTitle)
   .sort(([,a],[,b])=>b.neuralTitle.priority-a.neuralTitle.priority):[];
  const named=new Set(ranked.slice(0,budget).map(([id])=>id));
  for(const [id,p] of points){
   const title=p.neuralTitle;if(!title)continue;
   const unit=zoom*(p.magnification||1);
   const x=tx+p.x*zoom,y=ty+p.y*zoom,r=p.radius*unit+2;
   if(x+r<0||y+r<0||x-r>metrics.width||y-r>metrics.height||r>metrics.height){
    if(!title.abbreviated){title.el.setAttribute('data-abbreviated','');title.abbreviated=true;}
    if(title.lead){title.el.parentNode.querySelector('.hub-name-lead')?.remove();title.el.parentNode.querySelector('.hub-node-port')?.remove();title.lead=false;}
    title.box=null;continue;
   }
   // Only a manual zoom-out can abbreviate the eight district names.
   // Preserve their actual rings and keyboard targets at all distances.
   const distant=p.region&&unit<.08&&scale*(p.magnification||1)<1;
   const omit=focus?focus!==id&&!near?.has(id):station?station!==p.zone:
    distant||!p.region&&!named.has(id)&&title.priority<4000&&unit<1.14;
   const inZone=!!station&&station===p.zone;
   const legend=p.legend?{x:tx+p.legend.x*zoom,y:ty+p.legend.y*zoom}:null;
   const caption=!!title.meta&&!focus&&!station&&zoom>=.49&&zoom<1.1&&metrics.width>=940;
   if(title.meta&&title.metaHidden!==!caption){title.meta.toggleAttribute('data-hidden',!caption);title.metaHidden=!caption;}
   if(caption&&legend)legend.y+=9;
   const orbit=p.growth&&metrics.plane?.growth;
   const voice=p.heart?readingBounds(x,y,unit):orbit?{
    x:x-(orbit.rx+68)*unit,y:y-(orbit.ry+72)*unit,
    w:2*(orbit.rx+68)*unit,h:(2*orbit.ry+144)*unit+16
   }:null;
   const keyTarget=id===keyboard&&!p.growth;
   if(!omit||keyTarget)title.prepare?.(title);
   const priority=focus===id?20000:keyTarget?Math.max(8500,title.priority):title.priority;
   visible.push({...title,heart:p.heart,caption,legend,voice,keyboard:keyTarget,omit:omit&&!keyTarget,inZone,priority,source:title,x,y,r,unit});
  }
  for(const {item,font,x,y,box,visible:show,leader} of placeNames(visible,zoom,{w:metrics.width,h:metrics.height,dock:metrics.dock,keep,cores,controls,tools:metrics.toolsBox})){
   const src=item.source;
   src.box=show?{...box,x:box.x-tx,y:box.y-ty}:null;
   const {el,unit,region}=item;
   if(leader||src.lead){
    const line=el.parentNode.querySelector('.hub-name-lead');
    if(leader){
     const part=line||el.ownerDocument.createElementNS(el.namespaceURI,'line');
     if(!line){part.setAttribute('class','hub-name-lead');el.before(part);}
     for(const [attr,v] of Object.entries(leader))part.setAttribute(attr,(v/unit).toFixed(3));
    }else line?.remove();
    src.lead=!!leader;
    if(region){
     let dot=el.parentNode.querySelector('.hub-node-port');
     if(leader&&show){
      if(!dot){dot=el.ownerDocument.createElementNS(el.namespaceURI,'circle');dot.setAttribute('class','hub-node-port');el.after(dot);}
      dot.setAttribute('cx',leader.x1/unit);dot.setAttribute('cy',leader.y1/unit);dot.setAttribute('r',2.6/unit);
     }else dot?.remove();
    }
   }
   if(!show){
    // An invisible name has no hit box. Keyboard focus requests a fresh
    // collision-free label instead of revealing a stale transform.
    if(!src.abbreviated){el.setAttribute('data-abbreviated','');src.abbreviated=true;}
    continue;
   }
   const scale=font/(region?18:15)/unit;
   const px=Math.round((x+item.x)*dpi)/dpi-item.x,py=Math.round((y+item.y)*dpi)/dpi-item.y;
   const transform='translate('+(px/unit).toFixed(3)+' '+(py/unit).toFixed(3)+') scale('+scale.toFixed(6)+')';
   if(src.lastTransform!==transform){el.setAttribute('transform',transform);src.lastTransform=transform;}
   if(src.abbreviated){el.removeAttribute('data-abbreviated');src.abbreviated=false;}
  }
 }
 return {update,invalidate:()=>{revision++;}};
}
