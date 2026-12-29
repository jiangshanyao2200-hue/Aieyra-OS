// AI-NODE: lib.os-window | OS 内窗与焦点恢复 | OSWindowShell | workspace.canvas, studio.viewer, center.library
const modalInertLocks=new WeakMap();
const suspendedLayers=new WeakSet();
function syncInertState(node){
 const lock=modalInertLocks.get(node);
 if(suspendedLayers.has(node)||lock){node.inert=true;return;}
 node.inert=false;
}
export function OSWindowShell({parent,className='',label,modal=false,restore,requestClose,reduced=()=>false}){
  const doc=parent.ownerDocument;
  const win=doc.defaultView;
  const prior=doc.activeElement;
  const layer=doc.createElement('div'),frame=doc.createElement('section');
  layer.className='os-window-layer'+(modal?' os-window-shade':'');
  frame.className='os-window-frame '+className;frame.tabIndex=-1;
  frame.setAttribute('role','dialog');frame.setAttribute('aria-label',label);
  if(modal){frame.setAttribute('aria-modal','true');layer.dataset.canvasModal='';}
  layer.append(frame);parent.append(layer);
  const guarded=new Set();
  let siblingObserver=null;
  function guardNode(node){
    if(!node||node===layer||guarded.has(node))return;
    guarded.add(node);
    const lock=modalInertLocks.get(node);
    if(lock)lock.count++;
    else modalInertLocks.set(node,{count:1,original:Boolean(node.inert)&&!suspendedLayers.has(node)});
    node.inert=true;
  }
  function unguardNode(node){
    if(!guarded.delete(node))return;
    const lock=modalInertLocks.get(node);
    if(lock){
      lock.count--;
      if(lock.count<=0){
        modalInertLocks.delete(node);
        node.inert=suspendedLayers.has(node)?true:lock.original;
      }
    }
  }
  function guard(on){
    if(!modal)return;
    if(on){
      for(const node of parent.children)guardNode(node);
      if(!siblingObserver&&typeof win?.MutationObserver==='function'){
        siblingObserver=new win.MutationObserver(records=>{
          for(const rec of records){
            for(const added of rec.addedNodes){
              if(added.nodeType===1&&added.parentNode===parent&&added!==layer&&!(added.dataset&&Object.hasOwn(added.dataset,'canvasModal'))&&!added.hasAttribute?.('data-canvas-modal'))guardNode(added);
            }
          }
        });
        siblingObserver.observe(parent,{childList:true});
      }
    }else{
      siblingObserver?.disconnect();siblingObserver=null;
      for(const node of [...guarded])unguardNode(node);
    }
  }
  guard(true);
  layer.addEventListener('pointerdown',event=>{if(modal&&event.target===layer)requestClose?.();});
  frame.addEventListener('keydown',event=>{
    if(!modal||event.key!=='Tab')return;
    const nodes=[...frame.querySelectorAll('button,input,select,textarea,a[href],[tabindex]')].filter(n=>!n.disabled&&n.tabIndex>=0&&!n.closest('[hidden],[inert]')&&n.getClientRects().length);
    if(!nodes.length){event.preventDefault();return;}
    const next=event.shiftKey?nodes.at(-1):nodes[0];
    if(!frame.contains(doc.activeElement)||doc.activeElement===frame||doc.activeElement===(event.shiftKey?nodes[0]:nodes.at(-1))){event.preventDefault();next.focus();}
  });
  let last;
  // A top-bar pointer press transfers focus before the application's suspend
  // callback. Remember the last modal control as it was actually reached.
  if(modal)frame.addEventListener('focusin',event=>{last=event.target;});
  const canFocus=el=>!!(el?.isConnected&&!el.disabled&&!el.inert&&!el.closest?.('[hidden],[inert]'));
  function suspend(){
    if(frame.contains(doc.activeElement))last=doc.activeElement;
    suspendedLayers.add(layer);
    syncInertState(layer);
  }
  function resume(){
    suspendedLayers.delete(layer);
    syncInertState(layer);
    if(layer.inert)return;
    const target=frame.contains(last)&&canFocus(last)?last:modal&&canFocus(frame)?frame:null;
    target?.focus({preventScroll:true});
  }
  return {frame,layer,suspend,resume,
    show(source){
      frame.focus({preventScroll:true});
      if(reduced()||!frame.animate)return;
      const r=frame.getBoundingClientRect(),p=source?.getBoundingClientRect();
      if(p)frame.style.transformOrigin=(p.x+p.width/2-r.x)+'px '+(p.y+p.height/2-r.y)+'px';
      frame.animate([{scale:'.91'},{scale:'1'}],{duration:180,easing:'cubic-bezier(.16,.78,.18,1)'});
    },
    destroy(focus=true){
      suspendedLayers.delete(layer);
      guard(false);layer.remove();
      if(focus)(canFocus(prior)?prior:canFocus(restore)?restore:null)?.focus({preventScroll:true});
    }
  };
}

// Floating surfaces use local coordinates within the host's available region.
// No app router or native window ownership enters the geometry layer.
// Only plain geometry is durable. A restored record never authorizes an
// application launch, a project switch or a process reconnect.
export function savedWindow(record){
 if(!record||record.version!==1||typeof record.maximized!=='boolean')return null;
 const {left,top,width,height}=record.free||{};
 if(![left,top,width,height].every(v=>Number.isFinite(v)&&v>=0&&v<=131072)||width<1||height<1)return null;
 return {version:1,free:{left,top,width,height},maximized:record.maximized};
}
const standardMinimum={width:360,height:230};
export function windowBounds(rect,area,maximized=false,minimum=standardMinimum){
 const w=Number.isFinite(area?.width)?Math.max(0,area.width):0;
 const h=Number.isFinite(area?.height)?Math.max(0,area.height):0;
 if(maximized)return {left:0,top:0,width:w,height:h};
 const rl=Number.isFinite(rect?.left)?rect.left:0,rt=Number.isFinite(rect?.top)?rect.top:0;
 const rw=Number.isFinite(rect?.width)?rect.width:minimum.width,rh=Number.isFinite(rect?.height)?rect.height:minimum.height;
 const width=Math.min(Math.max(minimum.width,rw),w),height=Math.min(Math.max(minimum.height,rh),h);
 if(area.infinite)return {width,height,left:rl,top:rt};
 return {width,height,left:Math.min(Math.max(0,rl),w-width),top:Math.min(Math.max(0,rt),h-height)};
}

// Always measure from the original press. A window dragged against an
// edge can travel back without accumulating rounding or clamping errors.
export function moveWindow(g,dx,dy,area,minimum=standardMinimum){
 const b={...g.start},edge=g.edge,k=g.localScale||1;
 if(g.maximized){
  const threshold=Number.isFinite(g.scale)&&g.scale>0?4/g.scale:4;
  if(edge||!g.changed&&Math.hypot(dx,dy)<threshold)return null;
  b.left=g.anchorX+dx-g.ratio*b.width*k;
  b.top=g.anchorY+dy-g.grabY;
 }else if(!edge){b.left+=dx;b.top+=dy;}
 // 指针位移已换算到画布。位置按画布单位移动，宽高按程序内部单位改变。
 if(edge){dx/=k;dy/=k;}
 if(edge.includes('e'))b.width=Math.min(area.infinite?area.width:area.width-b.left,b.width+dx);
 if(edge.includes('s'))b.height=Math.min(area.infinite?area.height:area.height-b.top,b.height+dy);
 if(edge.includes('w')){const x=Math.max(area.infinite?b.width-area.width:-b.left,Math.min(b.width-Math.min(minimum.width,area.width),dx));b.left+=x*k;b.width-=x;}
 if(edge.includes('n')){const y=Math.max(area.infinite?b.height-area.height:-b.top,Math.min(b.height-Math.min(minimum.height,area.height),dy));b.top+=y*k;b.height-=y;}
 return windowBounds(b,area,false,minimum);
}
// An expanded application occupies the original slot. Coordinates may be
// negative and the canvas may be much larger than the current viewport.
export function expandedCard(area,anchor,size,minimum=standardMinimum){
 const width=Math.max(minimum.width,size.width),height=Math.max(minimum.height,size.height);
 if(anchor.direction)return {left:anchor.x,top:anchor.y,width,height};
 return {left:anchor.x-width/2,top:anchor.top-height,width,height};
}
// Untouched launcher cards use current pane dimensions. A manual size
// belongs to the canvas, including when it is larger than the visible pane.
export function defaultCardSize({width,height},minimum=standardMinimum){
 return {
  width:Math.min(940,Math.max(minimum.width,Math.min(width-20,Math.max(680,width*.658)))),
  height:Math.max(minimum.height,Math.min(690,height*.86,height-124))
 };
}
export function floatingWindow({parent,label,content,icon,anchor,offset=0,activate,minimize,close,animate,menu,minimum=standardMinimum,previous,save,stopMotion,refocus,canvasScale,area=()=>({width:parent.clientWidth,height:parent.clientHeight})}){
 const initial=area();
 const shell=OSWindowShell({parent,label,className:'os-float'}),{frame,layer}=shell;
 layer.classList.add('os-float-layer');
 if(anchor){
  frame.setAttribute('role','region');frame.dataset.canvasObject='application';frame.dataset.spatialCard='';
  layer.classList.add('os-card-layer');
 }
 const doc=parent.ownerDocument,win=doc.defaultView;
 const make=(tag,cls,text='')=>{const n=doc.createElement(tag);n.className=cls;n.textContent=text;return n;};
 const head=make('header','os-caption'),badge=make('span','os-caption-icon'),name=make('strong','',label),project=make('span','os-caption-project');
 badge.append(icon);
 let surface=null;
 if(anchor){
  surface=make('div','os-card-surface');
  head.append(name,project);
  surface.append(head,content);
  frame.append(badge,surface);
 }else{
  head.append(badge,name,project);
  frame.append(head,content);
 }
 if(canvasScale){
  badge.setAttribute('role','button');badge.tabIndex=0;badge.title='收起'+label;badge.setAttribute('aria-label',badge.title);
  badge.style.cursor='grab';badge.onclick=e=>{clearBadgeSuppress();if(e.detail&&suppressBadgeClick){suppressBadgeClick=false;e.preventDefault();return;}suppressBadgeClick=false;minimize();};
  badge.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();minimize();}};
 }
 const validArea=a=>!!a&&Number.isFinite(a.width)&&Number.isFinite(a.height)&&a.width>0&&a.height>0;
 const layoutInitial=validArea(initial)?initial:{width:Math.max(960,minimum.width),height:Math.max(640,minimum.height)};
 const w=Math.min(996,Math.max(590,layoutInitial.width*.78));
 const room=canvasScale?Math.max(minimum.height,layoutInitial.height-108):layoutInitial.height;
 const h=Math.min(744,room,Math.max(390,layoutInitial.height*.84));
 const saved=savedWindow(previous);
 let restoreRect=saved?.free||{left:(layoutInitial.width-w)/2+offset*24,top:(room-h)/2+offset*18,width:w,height:h};
 const freeArea=()=>canvasScale?{width:8192,height:8192,infinite:true}:area();
 const boundsArea=()=>canvasScale&&!max?{width:8192,height:8192,infinite:true}:area();
 if(canvasScale&&validArea(initial)){
  restoreRect=windowBounds(restoreRect,initial,false,minimum);
  if(!saved)restoreRect.top=Math.max(0,Math.min(restoreRect.top,room-restoreRect.height));
 }
 let max=false,drag,render=0,attached=!!anchor,suppressBadgeClick=false,suppressBadgeTimer=0;
 const clearBadgeSuppress=()=>{if(suppressBadgeTimer){(win.clearTimeout||clearTimeout)(suppressBadgeTimer);suppressBadgeTimer=0;}};
 const appliedStyle={left:'',top:'',width:'',height:''};
 let appliedAttached=null;
 const preferred=saved?{...saved.free}:defaultCardSize(layoutInitial,minimum);
 let autoSize=!!(anchor&&canvasScale&&!saved);
 let positioned=false;
 const remember=()=>save?.({version:1,free:canvasScale?{...restoreRect,left:0,top:0}:{...restoreRect},maximized:max});
 // 不改程序布局和持久化尺寸。单独用 transform，避免覆盖收放动画的 scale / translate。
 const unit={x:0,y:0,scale:1};
 let normal=unit,expanded=unit;
 const local=()=>max?expanded:normal;
 function cardBox(){
  const {left,top,width,height}=max?windowBounds(restoreRect,area(),true):restoreRect;
  if(!anchor||!canvasScale)return {x:left,y:top,width,height};
  const {x,y,scale}=local();
  return {x:Math.round(left)+x,y:Math.round(top)+y,width:Math.round(width)*scale,height:Math.round(height)*scale};
 }
 function applyZoom(){
  const {x,y,scale}=local();
  frame.dataset.windowScale=String(scale);
  frame.style.transform=x||y||scale!==1?'translate('+x+'px,'+y+'px) scale('+scale+')':'';
 }
 if(anchor&&canvasScale){
  frame.cardBox=cardBox;
  frame.zoomCard=(factor,at)=>{
   if(drag)return;
   if(factor===undefined){normal=expanded=unit;applyZoom();return;}
   if(!Number.isFinite(factor)||factor<=0||!Number.isFinite(at?.x)||!Number.isFinite(at?.y))return;
   const old=local(),box=cardBox();
   const clamped=Math.max(.55,Math.min(2.3,old.scale*factor));
   const scale=Math.abs(clamped-1)<1e-8?1:clamped,delta=1-scale/old.scale;
   if(!delta)return;
   // 移出窗口后仍缩放选中的程序，锚点落在该程序边界以内。
   const next={scale,x:old.x+Math.max(0,Math.min(box.width,at.x-box.x))*delta,
    y:old.y+Math.max(0,Math.min(box.height,at.y-box.y))*delta};
   if(Math.abs(next.x)<1e-8)next.x=0;
   if(Math.abs(next.y)<1e-8)next.y=0;
   if(max)expanded=next;else normal=next;
   applyZoom();
  };
 }
 function place(rect=restoreRect){
  const currentArea=area();
  if(autoSize&&attached&&!max&&!drag&&rect===restoreRect&&validArea(currentArea)){
   const size=defaultCardSize(currentArea,minimum);
   if(size.width!==preferred.width||size.height!==preferred.height){
    Object.assign(preferred,size);
    rect=restoreRect={...restoreRect,...size};
   }
  }
  if(attached&&!max&&!drag&&!positioned&&validArea(currentArea)){
   const pin=anchor?.(preferred);
   if(pin){
    rect=restoreRect=expandedCard(currentArea,pin,preferred,minimum);
    frame.dataset.direction=pin.direction||'down';
    if(pin.variant)frame.dataset.cardVariant=pin.variant;
    positioned=!!frame.dataset.window;
   }
  }
  const shouldAttach=attached&&!max;
  if(appliedAttached!==shouldAttach){appliedAttached=shouldAttach;frame.toggleAttribute('data-attached',shouldAttach);}
  const targetArea=drag&&!max?drag.area:boundsArea();
  // Skip writing 0x0 frame dimensions when the host collapses/minimizes so
  // saved/restored geometry and inner surfaces survive transient zero-size layout.
  if(!validArea(targetArea))return rect;
  const bounds=windowBounds(rect,targetArea,max,minimum);
  for(const [k,v] of Object.entries(bounds)){
   const px=Math.round(v)+'px';
   if(appliedStyle[k]!==px){appliedStyle[k]=px;frame.style[k]=px;}
  }
  return bounds;
 }
 function mode(value){
  max=value;frame.dataset.maximized=String(max);
  if(frame.zoomCard)applyZoom();
  zoomButton.title=max?'还原':'最大化';zoomButton.setAttribute('aria-label',zoomButton.title);
  zoomButton.firstElementChild.firstElementChild.setAttribute('d',max?'M7 5V2h7v8h-3M2 5h9v9H2z':'M2 2h12v12H2z');
 }
 const pinNode=()=>doc.getElementById('launch-'+frame.dataset.window);
 function zoom(){
  if(drag)return;
  const from=frame.getBoundingClientRect();
  if(!max)expanded=unit;
  stopMotion?.(frame,surface);mode(!max);place();remember();
  if(anchor){if(max)parent.centerCard?.();else if(attached)parent.frameCard?.(frame,pinNode());}
  const to=frame.getBoundingClientRect(),scale=canvasScale?.()||1;
  if(from.width&&to.width&&from.height&&to.height)animate?.(frame,[{translate:(from.x-to.x)/scale+'px '+(from.y-to.y)/scale+'px',scale:(from.width/to.width)+' '+(from.height/to.height)},{translate:'0 0',scale:'1 1'}]);
  refocus?.();
 }
 function control(name,action,d,fn){
  const b=make('button','os-caption-control');b.type='button';b.title=name;b.dataset.windowAction=action;
  b.setAttribute('aria-label',name);b.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="'+d+'"/></svg>';b.onclick=fn;
  head.append(b);return b;
 }
 control(anchor?'收起':'最小化','minimize',anchor?'M3 6l5 5 5-5':'M2 8h12',minimize);
 const zoomButton=control('最大化','maximize','M2 2h12v12H2z',zoom);
 control('关闭','close','M3 3l10 10M3 13L13 3',close);
 head.ondblclick=e=>{if(!e.target.closest('button,[role=button]'))zoom();};
 if(menu)head.oncontextmenu=menu;
 function finish(commit){
  if(!drag)return;
  const g=drag;drag=null;
  win.cancelAnimationFrame(render);render=0;
  frame.removeAttribute('data-moving');
  if(!commit){restoreRect=g.free;attached=g.attached;mode(g.maximized);}
  else if(g.changed&&g.edge&&anchor){autoSize=false;preferred.width=restoreRect.width;preferred.height=restoreRect.height;}
  // Only suppress the synthetic click that follows a committed drag started on the
  // collapse badge itself; clear on the next macrotask if no synthetic click fires.
  clearBadgeSuppress();
  suppressBadgeClick=!!(commit&&g.changed&&g.capture===badge);
  if(suppressBadgeClick){
   const schedule=win.setTimeout||setTimeout;
   suppressBadgeTimer=schedule(()=>{suppressBadgeTimer=0;suppressBadgeClick=false;},0);
  }
  place();
  try{if(g.capture.hasPointerCapture?.(g.id))g.capture.releasePointerCapture(g.id);}catch{}
  g.events.abort();
  if(commit&&g.changed){
   remember();
   if(anchor)parent.dispatchEvent(new win.Event('canvas-layout'));
  }
 }
 const start=(handle,edge='')=>{
  handle.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary||max&&edge||e.target.closest('button,[role=button]')&&!badge.contains(e.target)||drag)return;
   clearBadgeSuppress();
   suppressBadgeClick=false;
   e.preventDefault();
   const r=frame.getBoundingClientRect(),a=freeArea();
   if(!r.width||!a.width||!a.height)return;
   const scale=canvasScale?.()||1,anchorX=(e.clientX-r.left)/scale,anchorY=(e.clientY-r.top)/scale;
   const capture=badge.contains(e.target)?badge:handle;
   try{capture.setPointerCapture?.(e.pointerId);}catch{}
   const events=new win.AbortController(),{signal}=events;
   drag={start:canvasScale?{...restoreRect}:windowBounds(restoreRect,a,false,minimum),area:a,x:e.clientX,y:e.clientY,id:e.pointerId,
    edge,events,handle,capture,scale,localScale:normal.scale,free:restoreRect,maximized:max,attached,
    anchorX:anchorX+local().x-normal.x,anchorY:anchorY+local().y-normal.y,
    ratio:Math.max(0,Math.min(1,anchorX*scale/r.width)),grabY:Math.max(1,Math.min(37,anchorY))};
   const cancel=()=>finish(false);
   // Scope listeners to the gesture, including its cancellation. Tab
   // changes and host blur cannot leave a stale capture behind.
   win.addEventListener('resize',()=>{if(drag)drag.area=freeArea();},{passive:true,signal});
   win.addEventListener('blur',cancel,{signal});
   win.addEventListener('pagehide',cancel,{signal});
   doc.addEventListener('visibilitychange',()=>{if(doc.hidden)cancel();},{signal});
   doc.addEventListener('workspace-view-before-change',cancel,{signal});
   doc.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();cancel();}
   },{capture:true,signal});
  });
  handle.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId||drag.handle!==handle)return;
   const next=moveWindow(drag,(e.clientX-drag.x)/drag.scale,(e.clientY-drag.y)/drag.scale,drag.area,minimum);
   if(!next)return;
   if(!drag.changed){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
    if(anchor)attached=false;
    stopMotion?.(frame,surface);frame.toggleAttribute('data-moving',true);drag.changed=true;
    if(max){
     // The free card has an inset caption around the round badge. Offset
     // the restored frame once so the title stays under the original grab.
     const topGap=()=>head.getBoundingClientRect().top-frame.getBoundingClientRect().top;
     const was=anchor?topGap():0;
     mode(false);
     if(anchor){
      const delta=(topGap()-was)/drag.scale;
      drag.grabY+=delta;next.top-=delta;
     }
    }
   }
   restoreRect=next;
   if(!render)render=win.requestAnimationFrame(()=>{render=0;place();});
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(type,e=>{
   if(drag?.id===e.pointerId&&drag.handle===handle)finish(type==='pointerup');
  });
 };
 start(head);
 if(anchor)start(badge);
 for(const edge of ['e','s','w','n','se','sw','ne','nw']){
  const grip=make('i','os-window-grip');grip.dataset.edge=edge;grip.style.cursor=edge+'-resize';
  (surface||frame).append(grip);start(grip,edge);
 }
 frame.addEventListener('pointerdown',activate,true);
 frame.addEventListener('focusin',activate);
 mode(!anchor&&!!saved?.maximized);place();
 // Reopening a card after a long pan must leave a reachable title bar.
 function reveal(reset=false){
  if(!canvasScale||max||drag)return;
  if(anchor&&(attached||reset)){attached=true;positioned=false;place();return;}
  const a=area();
  if(reset){
   if(!validArea(a))return;
   restoreRect=windowBounds(restoreRect,a,false,minimum);place();return;
  }
  const rect=parent.getBoundingClientRect(),k=canvasScale(),view=parent.closest('.canvas-surface')?.getBoundingClientRect();
  if(!view||!rect.width||!(view.width>0)||!(view.height>0)||!(k>0))return;
  const left=(view.left-rect.left)/k,top=(view.top+64-rect.top)/k,width=view.width/k,height=(view.height-64)/k;
  if(restoreRect.left+restoreRect.width<left+48||restoreRect.left>left+width-48||restoreRect.top<top-2||restoreRect.top>top+height-48){
   if(anchor){attached=true;positioned=false;place();return;}
   restoreRect={...restoreRect,left:left+(width-restoreRect.width)/2,top:top+Math.max(0,(height-restoreRect.height-96)/2)};
   place();
  }
 }
 return {...shell,suspend(){finish(false);shell.suspend();},surface,badge,place,project,head,zoom,reveal,get rect(){return cardBox();},cancelGesture:()=>finish(false),destroy(){
  finish(false);
  clearBadgeSuppress();suppressBadgeClick=false;
  win.cancelAnimationFrame(render);shell.destroy(false);
 }};
}
