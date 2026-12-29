// AI-NODE: lib.domain | 共用画布展开、收起和位置避让 | createSpatialDomain | workspace.tasks, workspace.canvas, studio.entry, center.map, center.library, link.team, operations.canvas
// Canvas detail planes share a lifecycle. A reversal samples the current
// presentation before cancelling animations, so an interrupted exit never hides a new entry.
export function createSpatialDomain({nodes, mount, release, state, revealRight=false, revealMotion, reduced=()=>false}){
  let expanded=false,phase='collapsed',motions=[],ticket=0;
  const edge=visible=>visible?'inset(-8% -4% -8% -4%)':'inset(-8% 98% -8% -4% round 18px)';
  function mark(next){phase=next;state?.(phase);}
  function cancel(){for(const motion of motions)motion.cancel();motions=[];}
  function finish(){
    ++ticket;cancel();
    if(!expanded)release();
    mark(expanded?'expanded':'collapsed');
  }
  function set(open,instant=false){
    if(expanded===open){if(instant&&motions.length)finish();return;}
    const stamp=++ticket;
    expanded=open;
    if(open&&phase==='collapsed')mount();
    const targets=nodes().filter(Boolean);
    const skip=instant||reduced()||targets.some(node=>!node.animate||node.ownerDocument?.hidden||node.ownerDocument?.body?.dataset?.visible==='false');
    const interrupted=!skip&&motions.length>0;
    const current=skip?[]:targets.map(node=>{
      const live=interrupted?node.ownerDocument.defaultView.getComputedStyle(node):null;
      const start=revealRight
        ?{opacity:interrupted?live.opacity:open?0:1,clipPath:interrupted?live.clipPath:edge(!open)}
        :interrupted?{opacity:live.opacity,scale:live.scale==='none'?'1':live.scale}:
          {opacity:open?0:1,scale:open?'.74':'1'};
      return {node,start};
    });
    cancel();mark(open?'expanding':'collapsing');
    if(skip){finish();return;}
    motions=current.map(({node,start})=>node.animate([start,revealRight?{opacity:open?1:0,clipPath:edge(open)}:{opacity:open?1:0,scale:open?'1':'.74'}],{
      duration:revealMotion?.duration(open)??(revealRight?(open?285:210):(open?220:180)),fill:'both',
      easing:revealMotion?.easing??(open?'cubic-bezier(.16,.78,.18,1)':'cubic-bezier(.4,0,.2,1)')
    }));
    Promise.allSettled(motions.map(m=>m.finished)).then(()=>{if(ticket===stamp)finish();});
  }
  return {set,finish,get open(){return expanded;},get phase(){return phase;},destroy(){ticket++;cancel();expanded=false;release();mark('collapsed');}};
}

// Avoidance changes the projection only. Persistent coordinates and history
// remain identical when a neighbouring panel closes.
export function yieldOffset(r,area,pad=16){
  const left=r.x+r.width-area.x+pad,right=area.x+area.width-r.x+pad;
  const up=r.y+r.height-area.y+pad,down=area.y+area.height-r.y+pad;
  if(Math.min(left,right,up,down)<=0)return {x:0,y:0};
  const v=Math.min(left,right,up,down);
  if(v===left||v===right)return {x:v===left?-v:v,y:0};
  return {x:0,y:v===up?-v:v};
}
export function keepInside(anchor,size,viewport,margin=12){
  return {x:Math.max(margin,Math.min(anchor.x,viewport.width-size.width-margin)),
    y:Math.max(margin,Math.min(anchor.y,viewport.height-size.height-margin))};
}
const clippedLength=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
function overlapArea(a,b,gap=0){
 return clippedLength(a.x,a.x+a.width,b.x-gap,b.x+b.width+gap)*clippedLength(a.y,a.y+a.height,b.y-gap,b.y+b.height+gap);
}
// All inputs share world units. Edges can extend beyond the viewport.
// Preserve contact with the anchor, try sliding along it before moving peers.
export function expansionPlacement(anchor,size,view,items=[],{gap=12,inset=0,prefer='right',reserved=[]}={}){
 let winner=null;
 const {width,height}=size,total=Math.max(1,width*height);
 const cx=anchor.x+anchor.width/2,cy=anchor.y+anchor.height/2;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 for(const direction of new Set([prefer,'right','left','down','up'])){
  const side=direction==='right'||direction==='left';
  const a=side?cy:cx,length=side?height:width,min=side?view.y:view.x,max=min+(side?view.height:view.width);
  const range=Math.max(0,length/2-Math.min(32,length/2));
  const middle=a-length/2,lo=middle-range,hi=middle+range;
  const starts=new Set([clamp(middle,Math.min(min,max-length),Math.max(min,max-length)),middle,side?anchor.y:anchor.x,lo,hi]);
  for(const start of starts){
   const cross=clamp(start,lo,hi);
   const x=side?(direction==='right'?anchor.x+anchor.width+gap-inset:anchor.x-width-gap+inset):cross;
   const y=side?cross:(direction==='down'?anchor.y+anchor.height+gap-inset:anchor.y-height-gap+inset);
   const rect={x,y,width,height};
   const spill=Math.max(0,1-overlapArea(rect,view)/total);
   let cost=6*spill+.12*Math.abs(cross-middle)/Math.max(1,length);
   let obstruction=0;
   for(const r of items){
    const hit=overlapArea(rect,r,gap);
    if(hit)obstruction+=.04+.25*Math.min(1,hit/Math.max(1,r.width*r.height));
   }
   // Dense maps may have hundreds of neighbours. A clear side that fits
   // must beat a sparse side that would cover its own source after clamping.
   cost+=2*obstruction/(2+obstruction);
   if(spill>.0001)cost+=2.5;
   for(const r of reserved)if(overlapArea(rect,r,gap))cost+=20;
   if(direction!==prefer)cost+=.035;
   if(!winner||cost<winner.cost-1e-6)winner={...rect,direction,cost};
  }
 }
 return winner;
}
// Shift only the neighbours in the occupied strip. A second row or an
// untouched column never moves simply because the card grew on one side.
export function spreadAlong(items,area,direction,gap=10){
 const xAxis=direction==='left'||direction==='right',axis=xAxis?'x':'y',length=xAxis?'width':'height';
 const sign=direction==='left'||direction==='up'?-1:1;
 const placed=[area],offsets=new Map();
 for(const r of [...items].sort((a,b)=>sign*(a[axis]-b[axis]))){
  const probe={...r};
  let changed=false;
  for(const p of placed){
   if(!overlapArea(probe,p,gap))continue;
   probe[axis]=p[axis]+(sign>0?p[length]+gap:-probe[length]-gap);
   changed=true;
  }
  if(changed){
   placed.push(probe);
   offsets.set(r.id,{x:probe.x-r.x,y:probe.y-r.y});
  }
 }
 return offsets;
}
// Spatial projection is recalculated from source rectangles on every resize.
// Only newly introduced collisions propagate. Existing clusters keep their shape.
export function spreadRects(items,area,gap=12,reserved=[]){
  const offsets=new Map(),fixed=[area,...reserved],waiting=[];
  const hit=(r,p)=>r.x<p.x+p.width+gap&&r.y<p.y+p.height+gap&&p.x<r.x+r.width+gap&&p.y<r.y+r.height+gap;
  for(const r of items)if(hit(r,area))waiting.push(r);else fixed.push(r);
  waiting.sort((a,b)=>a.y-b.y||a.x-b.x);
  for(const r of waiting){
    const first=yieldOffset(r,area,gap);
    // Walk past occupied neighbours along each axis, then take the shortest exit.
    let best=null,dist=Infinity;
    for(const [axis,sign] of [['x',-1],['x',1],['y',-1],['y',1]]){
      const dim=axis==='x'?'width':'height',probe={...r};
      for(let n=0;n<=fixed.length;n++){
        const obstacle=fixed.find(p=>hit(probe,p));
        if(!obstacle){
          const delta=probe[axis]-r[axis],cost=Math.abs(delta)+(first[axis]*sign>0?0:.01);
          if(cost<dist){dist=cost;best=probe;}
          break;
        }
        probe[axis]=obstacle[axis]+(sign>0?obstacle[dim]+gap+.01:-r[dim]-gap-.01);
        if(Math.abs(probe[axis]-r[axis])>dist)break;
      }
    }
    best??={...r,x:r.x+first.x,y:r.y+first.y};
    fixed.push(best);offsets.set(r.id,{x:best.x-r.x,y:best.y-r.y});
  }
  return offsets;
}

// The grip owns its pointer until release. Preview stays local and only a
// completed gesture commits. All deltas use the scale captured on press.
export function attachPanelResize(node,{scale=()=>1,apply,limits=()=>({}),label='调整大小',axis='both',className=''}){
  const doc=node.ownerDocument,win=doc.defaultView,grip=doc.createElement('button');
  grip.type='button';grip.className=('canvas-resize '+className).trim();grip.dataset.axis=axis;
  grip.dataset.canvasObject='resize';grip.setAttribute('aria-label',label);
  grip.title=label+' · 方向键微调，双击恢复';
  node.append(grip);
  const read=()=>({width:node.offsetWidth,height:node.offsetHeight});
  function next(start,x,y){
    const {minWidth=260,maxWidth=2200,minHeight=150,maxHeight=1800}=limits();
    const clamp=(v,min,max)=>{
      const hi=Math.max(0,max),lo=Math.min(min,hi);
      return Math.max(lo,Math.min(hi,Math.round(v)));
    };
    return {width:axis==='y'?start.width:clamp(start.width+x,minWidth,maxWidth),
      height:axis==='x'?start.height:clamp(start.height+y,minHeight,maxHeight)};
  }
  let g=null,tick=0;
  function finish(ok){
    if(!g)return;
    const cur=g;g=null;win.cancelAnimationFrame(tick);tick=0;cur.events.abort();
    node.removeAttribute('data-resizing');
    try{if(grip.hasPointerCapture?.(cur.id))grip.releasePointerCapture(cur.id);}catch{}
    if(cur.value)apply(ok?cur.value:cur.start,ok,!ok);
  }
  function move(e){
    if(!g||e.pointerId!==g.id)return;
    const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(!g.value&&Math.hypot(dx,dy)<2)return;
    g.value=next(g.start,(grip.hasAttribute('data-left')?-dx:dx)/g.k,(grip.hasAttribute('data-top')?-dy:dy)/g.k);
    if(!tick)tick=win.requestAnimationFrame(()=>{tick=0;if(g)apply(g.value,false);});
  }
  grip.onpointerdown=e=>{
    e.stopPropagation();if(g||e.button!==0||e.isPrimary===false)return;
    e.preventDefault();try{grip.setPointerCapture?.(e.pointerId);}catch{}
    const rawScale=Number(scale());
    g={id:e.pointerId,x:e.clientX,y:e.clientY,k:Number.isFinite(rawScale)&&rawScale>0?rawScale:1,start:read(),events:new win.AbortController()};
    node.dataset.resizing='';
    const signal=g.events.signal,cancel=()=>finish(false);
    win.addEventListener('blur',cancel,{signal});
    win.addEventListener('pagehide',cancel,{signal});
    doc.addEventListener('visibilitychange',()=>{if(doc.hidden)cancel();},{signal});
    doc.addEventListener('workspace-view-before-change',cancel,{signal});
    win.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();cancel();}},{capture:true,signal});
  };
  grip.onpointermove=move;
  grip.onpointerup=e=>{if(g?.id===e.pointerId){move(e);finish(true);}};
  grip.onlostpointercapture=grip.onpointercancel=e=>{if(g?.id===e.pointerId)finish(false);};
  grip.onclick=e=>e.stopPropagation();
  grip.ondblclick=e=>{e.stopPropagation();apply(null,true);};
  grip.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
    const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(d&&((axis==='x'&&d[0]===0)||(axis==='y'&&d[1]===0)))return;
    if(!d&&e.key!=='Home')return;
    e.preventDefault();e.stopPropagation();
    const step=e.shiftKey?48:8;
    const dx=d?(grip.hasAttribute?.('data-left')?-d[0]:d[0])*step:0;
    const dy=d?(grip.hasAttribute?.('data-top')?-d[1]:d[1])*step:0;
    apply(d?next(read(),dx,dy):null,true);
  };
  return {grip,cancel:()=>finish(false),destroy(){finish(false);grip.remove();}};
}
