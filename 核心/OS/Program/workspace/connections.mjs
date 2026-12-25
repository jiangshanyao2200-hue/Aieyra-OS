// AI-CHAIN: workspace.canvas -> lib.canvas | Placement links use displayed image bounds, including local zoom and live reflow | studio | studio.assets
import {gesture} from './gesture.mjs';
import {button} from './elements.mjs';
import {connectCards,disconnectCards,linkEndpoint,linkConflict} from './scene.mjs';
import {attachmentSides,createWireRouter} from './wire-routing.mjs';
export {cable} from './wire-routing.mjs';

const ns='http://www.w3.org/2000/svg',empty=[];
let areaId=0;
function box(node,origin,k){
  const r=node.getBoundingClientRect();
  return {x:(r.left-origin.left+r.width/2)/k,y:(r.top-origin.top+r.height/2)/k,w:r.width/k,h:r.height/k,
    member:node.dataset.member,folder:node.dataset.folder,grip:node.dataset.axis,number:node.dataset.number};
}
// The 13px hit stroke can extend past a correctly routed line. Cut the
// actual button rectangles out of pointer picking, even in a tiny gutter.
function hitArea(boxes,k){
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity,holes='';
  const rect=(x,y,w,h)=>'M'+x+' '+y+'h'+w+'v'+h+'h'+(-w)+'Z';
  for(const box of boxes){
    const x=box.x-box.w/2,y=box.y-box.h/2;
    l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+box.w);b=Math.max(b,y+box.h);
    if(box.grip)holes+=rect(x,y,box.w,box.h);
    if(box.folder){
      const d=Math.min(12/k,box.w/2);
      holes+=rect(x-d,box.y-12/k,2*d,24/k)+rect(x+box.w-d,box.y-12/k,2*d,24/k);
    }
  }
  const pad=96/k;
  return holes&&rect(l-pad,t-pad,r-l+2*pad,b-t+2*pad)+holes;
}
const endpoint='.ws-card[data-placement],.ws-folder[data-folder]';
const endpointId=node=>node?.dataset.placement||node?.dataset.folder;
const hitSide=target=>target.closest('.ws-link-port')?.dataset.side;

export function createConnections(ctx,item,projectedCard){
  const {world,viewport,doc,signal,camera}=ctx;
  const svg=(tag,cls)=>{const el=doc.createElementNS(ns,tag);el.setAttribute('class',cls);return el;};
  const edges=new Map();
  let layer,group,front,markers,mask,source,over,pointer,startSide,endSide,frame,until=0,lastZoom;
  let geometry,rendered,route;
  let traced,originCard,targetCard;
  // Hover and keyboard focus share one trace, independent of the gallery
  // selection. Rebind the highlights when a visible card is remounted.
  function highlight(line){
    if(source)line=null;
    const a=line&&item(line.link.from),b=line&&item(line.link.to);
    if(line===traced&&a===originCard&&b===targetCard)return;
    traced?.g.classList.remove('is-traced');
    if(originCard)delete originCard.dataset.wireEndpoint;
    if(targetCard)delete targetCard.dataset.wireEndpoint;
    traced=line;originCard=a;targetCard=b;
    traced?.g.classList.add('is-traced');
    if(a)a.dataset.wireEndpoint='from';
    if(b)b.dataset.wireEndpoint='to';
  }
  function release(line){
    if(traced===line)highlight([...edges.values()].find(other=>other!==line&&other.link&&other.g.matches(':focus-visible,:hover')));
  }
  function clearLayers(){
    layer?.remove();front?.remove();
    layer=group=front=markers=mask=geometry=rendered=route=null;
  }
  function protectGrips(objects,k){
    if(!group)return;
    const area=hitArea(objects,k);
    if(area&&!mask){
      const clip=svg('clipPath','ws-wire-clip');
      clip.id='ws-wire-clip-'+(++areaId);
      mask=svg('path','ws-wire-area');
      mask.setAttribute('clip-rule','evenodd');
      clip.append(mask);layer.append(clip);
    }
    if(area)mask.setAttribute('d',area);
    const url=area?'url(#'+mask.parentNode.id+')':'none';
    group.style.setProperty('--ws-wire-hit-area',url);
    markers?.style.setProperty('--ws-wire-hit-area',url);
  }
  // Elevate just the short arrows. Other wires stay behind the pictures,
  // including while a dragged picture temporarily covers their handles.
  function place(line,short){
    if(short&&!front){
      front=layer.cloneNode(false);front.classList.add('is-short');
      markers=group.cloneNode(false);front.append(markers);layer.before(front);
    }
    const parent=short?markers:group;
    if(line.g.parentNode===parent)return;
    if(parent.moveBefore)parent.moveBefore(line.g,null);
    else{
      const focused=line.g===doc.activeElement;
      parent.append(line.g);
      if(focused)line.g.focus({preventScroll:true});
    }
  }
  function makeEdge(link){
    if(!layer){
      layer=svg('svg','ws-wires');
      group=svg('g','ws-wire-group');layer.append(group);
      layer.setAttribute('aria-label','工作流连线');world.append(layer);
    }
    const g=svg('g','ws-wire'+(link?'':' is-draft'));
    const paths=['halo','line','pulse','hit'].map(cls=>svg('path','ws-wire-'+cls));
    const start=svg('circle','ws-wire-start'),back=svg('circle','ws-wire-back'),end=svg('path','ws-wire-end');
    back.setAttribute('cx',-5);back.setAttribute('r',8);
    end.setAttribute('d','M-11 -5.5 L0 0 -11 5.5 -9 0 Z');
    g.append(...paths,start,back,end);group.append(g);
    const line={g,paths,start,back,end,link};
    if(link){
      const {from,to}=link;
      g.dataset.from=from;g.dataset.to=to;
      g.setAttribute('data-canvas-input','');
      g.setAttribute('role','button');g.setAttribute('tabindex','0');
      g.setAttribute('aria-label',geometry.get(item(from)||from).number+' 连至 '+geometry.get(item(to)||to).number);
      g.onpointerenter=e=>{if(!e.buttons&&e.pointerType!=='touch')highlight(line);};
      g.onpointerleave=()=>{if(!g.matches(':focus-visible'))release(line);};
      g.onfocus=()=>{if(g.matches(':focus-visible'))highlight(line);};
      g.onblur=()=>{if(!g.matches(':hover'))release(line);};
      const menu=e=>{
        e.preventDefault();e.stopPropagation();
        if(ctx.busy||source)return;
        const edge=line.link,scene=ctx.scene;
        const disconnect=()=>{
          if(ctx.busy||ctx.suspended||source||scene!==ctx.scene||!scene.links?.includes(edge))return;
          ctx.change(()=>disconnectCards(scene,from,to));ctx.wireRemoved?.(1);viewport.focus({preventScroll:true});
        };
        ctx.popup(e.type==='keydown'?g:ctx.eventPoint(e),[['断开连线',disconnect]]);
      };
      g.onclick=g.oncontextmenu=menu;
      g.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')menu(e);};
    }
    return line;
  }
  function draw(){
    const links=ctx.scene?.links||empty;
    if(!links.length&&!source&&!layer)return;
    const k=camera.state.scale,origin=world.getBoundingClientRect(),boxes=new Map();
    let changed=rendered!==links||k!==lastZoom;
    // Batch layout reads before any SVG writes. Unlinked pictures and
    // generation placeholders are obstacles too, including during a drag.
    function include(key,r){
      const prev=geometry?.get(key);
      boxes.set(key,r);
      if(!prev||prev.x!==r.x||prev.y!==r.y||prev.w!==r.w||prev.h!==r.h||prev.member!==r.member)changed=true;
    }
    for(const node of world.querySelectorAll('.ws-card,.ws-folder,.ws-folder-title,.ws-folder-grip'))include(node,box(node,origin,k));
    let placements;
    for(const {from,to} of links){
      const a=item(from),b=item(to);
      if(!projectedCard||!!a===!!b)continue;
      const id=a?to:from;
      if(boxes.has(id))continue;
      placements??=new Map([...ctx.scene.placements,...ctx.scene.folders].map(p=>[p.placementId||p.containerId,p]));
      const p=placements.get(id);
      if(p)include(id,projectedCard(p));
    }
    function edge(id,result,link){
      const {path,x,y,u,v,angle,fromSide,toSide}=result;
      const line=edges.get(id)||makeEdge(link);edges.set(id,line);
      line.link=link;
      if(line.path===path&&line.scale===k)return;
      line.g.dataset.fromSide=fromSide;line.g.dataset.toSide=toSide;
      line.path=path;line.scale=k;
      for(const p of line.paths)p.setAttribute('d',path);
      line.start.setAttribute('cx',x);line.start.setAttribute('cy',y);line.start.setAttribute('r',3.6/k);
      const marker='translate('+u+' '+v+') rotate('+angle+') scale('+1/k+')';
      const short=Math.hypot(u-x,v-y)*k<18;
      place(line,short);
      line.g.classList.toggle('is-short',short);
      if(short)line.back.setAttribute('transform',marker);
      line.end.setAttribute('transform',marker);
    }
    if(changed||geometry?.size!==boxes.size){
      const seen=new Set();
      // Use a stable small palette per path. A pair sharing either end
      // needs contrast even before hover reveals the two linked objects.
      const tones=['#91dbff','#c2b4ff','#7fe6d8','#ffd79b'];
      const used=new Map();
      geometry=boxes;lastZoom=k;rendered=links;
      const objects=[...boxes.values()];
      route=createWireRouter(objects,k);
      for(const link of links){
        const a=boxes.get(item(link.from)||link.from),b=boxes.get(item(link.to)||link.to);
        if(!a||!b)continue;
        const id=JSON.stringify([link.from,link.to]);
        const wire=route(a,b,link.fromSide,link.toSide);
        seen.add(id);edge(id,wire,link);
        const prior=(used.get(link.from)||0)|(used.get(link.to)||0);
        let tone=tones.findIndex((_,i)=>!(prior&(1<<i)));
        if(tone<0)tone=seen.size%tones.length;
        for(const owner of [link.from,link.to])used.set(owner,(used.get(owner)||0)|(1<<tone));
        const line=edges.get(id);
        if(line.tone!==tone){line.g.style.setProperty('--wire-tint',tones[tone]);line.tone=tone;}
      }
      protectGrips(objects,k);
      for(const [id,line] of edges)if(id!=='draft'&&!seen.has(id)){
        edges.delete(id);line.g.remove();release(line);
      }
      syncPorts();
      if(traced)highlight(traced);
    }
    const node=source&&item(source),a=geometry.get(node),b=geometry.get(over);
    if(source&&!a)cancel();
    const target=b||pointer&&{x:(pointer.x-origin.left)/k,y:(pointer.y-origin.top)/k,w:0,h:0};
    if(a&&target&&!world.hasAttribute("data-link-rejected")&&(b||Math.abs(target.x-a.x)>a.w/2||Math.abs(target.y-a.y)>a.h/2)){
      const result=route(a,target,startSide,b?endSide:undefined,false);
      node.dataset.linkSide=result.fromSide;
      if(b)over.dataset.linkSide=result.toSide;
      edge('draft',result);
    }else if(edges.has('draft')){
      edges.get('draft').g.remove();edges.delete('draft');
    }
    if(!edges.size)clearLayers();
    else if(group.getAttribute('transform')!=='scale('+k+')'){
      // vector-effect sees the SVG transform but not the CSS camera outside
      // the SVG. Cancel that outer scale and reapply it inside the viewport.
      layer.style.transform='scale('+1/k+')';
      group.setAttribute('transform','scale('+k+')');
      if(front){
        front.style.transform=layer.style.transform;
        markers.setAttribute('transform',group.getAttribute('transform'));
      }
    }
    if(layer?.nextElementSibling&&!layer.contains(doc.activeElement))world.append(layer);
  }
  function tick(now){
    frame=0;draw();
    if(!layer)return;
    // A busy first paint can start a CSS transition after the gallery's
    // estimate. Follow the actual card reflow, never an infinite wire pulse.
    const shifting=until&&now>=until&&now<until+750&&world.getAnimations?.({subtree:true}).some(a=>
      a.playState==='running'&&a.effect?.target?.matches('.ws-card,.ws-folder')&&
      a.effect.getKeyframes().some(k=>k.translate||k.transform));
    if(now<until||shifting)frame=requestAnimationFrame(tick);
    else until=0;
  }
  function sync(duration=0){
    if(!source&&!ctx.scene?.links?.length&&!layer)return;
    if(duration>0)until=performance.now()+duration;
    if(!frame)frame=requestAnimationFrame(tick);
  }
  // A pointer press describes one scene generation. Never reinterpret a press
  // on an empty socket as permission to delete a later, unrelated connection.
  let arm,tap,down,rejected;
  function refuse(node){
    if(node===rejected)return;
    rejected?.classList.remove('is-link-rejected');
    rejected=node;node?.classList.add('is-link-rejected');
  }
  function snapshot(id){
    const scene=ctx.scene;
    return {scene,id,node:item(id),links:scene?.links,count:scene?.links?.length};
  }
  function current(token){
    return !!token&&!ctx.busy&&!ctx.suspended&&token.scene===ctx.scene&&
      token.links===ctx.scene?.links&&token.count===ctx.scene?.links?.length&&
      token.node?.isConnected&&item(token.id)===token.node;
  }
  function cancel(){
    if(!source)return false;
    const node=arm.node;
    node.classList.remove('is-link-source');delete node.dataset.linkSide;
    if(over){over.classList.remove('is-link-target');delete over.dataset.linkSide;}
    refuse(null);delete world.dataset.linking;delete world.dataset.linkRejected;
    source=arm=over=pointer=startSide=endSide=null;sync();return true;
  }
  function begin(id,side){
    cancel();
    const token=snapshot(id);
    if(!current(token)||!linkEndpoint(ctx.scene,id))return;
    ctx.releaseZoom?.();camera.cancel();highlight(null);arm=token;source=id;startSide=side;world.dataset.linking='';
    token.node.classList.add('is-link-source');
    if(side)token.node.dataset.linkSide=side;
  }
  // Body, title and sockets are legitimate destinations. A card's actions,
  // rating and resize handles must never turn into a drop on their owner.
  function destination(target){
    const node=target?.closest(endpoint),side=target&&hitSide(target);
    if(!node||!world.contains(node))return {};
    const id=endpointId(node);
    const conflict=!side&&target.closest('button,input,textarea,select,a,[role=button]')?'control':
      item(id)!==node?'missing':linkConflict(ctx.scene,source,id);
    return {node,id,side,conflict};
  }
  function complete(hit){
    const from=source,fromSide=startSide,{node,id,side,conflict}=hit;
    const ok=current(arm)&&node&&item(id)===node&&!conflict&&!linkConflict(ctx.scene,from,id);
    cancel();
    if(!ok)return;
    let toSide=side;
    if(fromSide&&!toSide){
      const origin=world.getBoundingClientRect(),k=camera.state.scale;
      toSide=attachmentSides(box(item(from),origin,k),box(node,origin,k),k,fromSide)[1];
    }
    ctx.change(()=>connectCards(ctx.scene,from,id,fromSide,toSide));
  }
  function hitAt(ev){return destination(doc.elementFromPoint(ev.clientX,ev.clientY));}
  function aim(ev){
    if(!source)return;
    if(!current(arm)){cancel();return;}
    pointer={x:ev.clientX,y:ev.clientY};
    const hit=hitAt(ev);
    const next=hit.conflict?null:hit.node||null;
    refuse(hit.conflict&&hit.node!==arm.node?hit.node:null);
    if(hit.conflict)world.dataset.linkRejected=hit.conflict;
    else delete world.dataset.linkRejected;
    endSide=next?hit.side:undefined;
    if(next!==over){
      if(over){over.classList.remove('is-link-target');delete over.dataset.linkSide;}
      over=next;over?.classList.add('is-link-target');
    }
    sync();
  }
  // Read the rendered side, not just the optional saved pin. Older projects
  // can use automatic anchors and a covered side can temporarily move.
  let occupied=new Map();
  function describe(port,count){
    if(Number(port.dataset.connected||0)===count&&port.title)return;
    if(count)port.dataset.connected=String(count);
    else delete port.dataset.connected;
    const instruction=count?(count===1?'点击断开':'点击断开此点的 '+count+' 条线')+'，按住拖出新线':'点击后选择目标，或按住拉线';
    port.title=instruction;
    port.setAttribute('aria-description',instruction);
  }
  function syncPorts(){
    const next=new Map();
    function mark(id,side,link){
      const owner=item(id);
      if(!owner)return;
      const port=owner.querySelector('.ws-link-port[data-side="'+side+'"]');
      if(!port||port.closest(endpoint)!==owner)return;
      if(!next.has(port))next.set(port,new Set());
      next.get(port).add(link);
    }
    for(const line of edges.values()){
      if(!line.link)continue;
      mark(line.link.from,line.g.dataset.fromSide,line.link);
      mark(line.link.to,line.g.dataset.toSide,line.link);
    }
    for(const [port,links] of next)describe(port,links.size);
    for(const port of occupied.keys())if(!next.has(port))describe(port,0);
    occupied=next;
  }
  function usePort(node,id,side,event){
    if(ctx.busy||ctx.suspended||!node.isConnected)return;
    const token=tap;tap=null;
    if(source||event.detail>1)return;
    if(event.detail&&(!token||token.node!==node||!current(token.press)||
        event.pointerId!=null&&token.pointer!==event.pointerId))return;
    const scene=ctx.scene;
    if(!scene||!item(id))return;
    if(rendered!==(scene.links||empty))draw();
    const cut=occupied.get(node);
    if(!cut?.size){begin(id,side);return;}
    const remaining=scene.links.filter(edge=>!cut.has(edge));
    if(remaining.length===scene.links.length)return;
    highlight(null);
    ctx.change(()=>{scene.links=remaining;});
    ctx.wireRemoved?.(cut.size);
  }
  function port(id,side){
    const node=button('',event=>usePort(node,id,side,event),'ws-link-port');
    node.dataset.side=side;
    describe(node,0);
    node.onkeydown=e=>{if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();};
    node.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();};
    node.setAttribute('aria-label',(side==='left'?'左侧':'右侧')+'连接点');
    node.onpointerdown=e=>{
      if(ctx.busy||ctx.suspended||e.button||source||e.isPrimary===false)return;
      e.stopPropagation();
      const press=snapshot(id);
      gesture(e,{holdMs:240,
        tap(ev){
          if(current(press)&&doc.elementFromPoint(ev.clientX,ev.clientY)?.closest('.ws-link-port')===node)
            tap={press,node,pointer:ev.pointerId};
        },
        start(){if(current(press))begin(id,side);},
        move:(_,ev)=>aim(ev),cancel,
        end(_,ev){
          if(!source)return;
          const hit=hitAt(ev);
          // Captured release can land on a replacement card after layout.
          if(!over||hit.node!==over||hit.side!==endSide){cancel();return;}
          complete(hit);
        }});
    };
    return node;
  }
  viewport.addEventListener('pointermove',e=>{if(source&&!e.buttons)aim(e);},{capture:true,signal});
  function intercept(e){
    if(e.isPrimary===false)return !!source;
    tap=down=null;
    if(!source)return false;
    if(e.button||!e.target.closest(endpoint)){cancel();return false;}
    down=destination(e.target);
    e.preventDefault();e.stopPropagation();return true;
  }
  viewport.addEventListener('click',e=>{
    if(!source)return;
    const hit=e.detail?hitAt(e):destination(e.target);
    e.preventDefault();e.stopPropagation();
    if(e.detail&&(!down||down.node!==hit.node||down.side!==hit.side||down.conflict)){cancel();return;}
    complete(hit);
  },{capture:true,signal});
  viewport.addEventListener('keydown',e=>{
    if(!source||e.isComposing||!['Enter',' '].includes(e.key)||!e.target.matches(endpoint))return;
    e.preventDefault();e.stopPropagation();complete(destination(e.target));
  },{capture:true,signal});
  ctx.win?.addEventListener('blur',cancel,{signal});
  function close(){
    cancel();highlight(null);if(frame)cancelAnimationFrame(frame);
    frame=until=0;clearLayers();edges.clear();
    for(const port of occupied.keys())describe(port,0);
    occupied.clear();
  }
  return {port,begin,sync,cancel,close,intercept,paint(k){if(source||layer&&k!==lastZoom)sync();}};
}
