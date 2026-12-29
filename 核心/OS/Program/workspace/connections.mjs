// AI-CHAIN: workspace.canvas -> lib.canvas | Placement links use displayed image bounds, including local zoom and live reflow | studio | studio.assets
import {gesture} from './gesture.mjs';
import {button} from './elements.mjs';
import {connectCards,reconnectCard,linkEndpoint,linkConflict,reference} from './scene.mjs';
import {cardAddress} from './address.mjs';
import {projectWires,sameWires} from './wire-projection.mjs';
import {attachmentSides,createWireRouter} from './wire-routing.mjs';
export {cable} from './wire-routing.mjs';

const ns='http://www.w3.org/2000/svg',empty=[];
function box(node,origin,k){
  const r=node.getBoundingClientRect();
  return {x:(r.left-origin.left+r.width/2)/k,y:(r.top-origin.top+r.height/2)/k,w:r.width/k,h:r.height/k,
    member:node.dataset.member,folder:node.dataset.folder,number:node.dataset.number};
}
const endpoint='.ws-card[data-placement],.ws-folder[data-folder]';
const endpointId=node=>node?.dataset.placement||node?.dataset.folder;
const hitSide=target=>target.closest('.ws-link-port')?.dataset.side;

export function createConnections(ctx,item,projectedCard){
  const {world,viewport,doc,signal,camera}=ctx;
  const svg=(tag,cls)=>{const el=doc.createElementNS(ns,tag);el.setAttribute('class',cls);return el;};
  const edges=new Map();
  let layer,group,front,markers,bridge,source,over,pointer,startSide,endSide,frame,until=0,lastZoom;
  let geometry,rendered,route,graph,dirty=true,measure=true,editing,primed;
  function rebuild(){dirty=true;sync(220);}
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
    showBridge();
    if(a)a.dataset.wireEndpoint='from';
    if(b)b.dataset.wireEndpoint='to';
  }
  function release(line){
    if(traced===line)highlight([...edges.values()].find(other=>other!==line&&other.link&&other.g.matches(':focus-visible,:hover')));
  }
  function clearLayers(){
    layer?.remove();front?.remove();
    layer=group=front=markers=bridge=geometry=rendered=route=null;
  }
  // Keep the interactive stroke behind cards, titles and resize handles.
  // Only the traced curve and short arrowheads need to cross the artwork.
  // This second layer never participates in pointing or keyboard navigation.
  function overlay(){
    if(!front){
      front=svg('svg','ws-wires is-front');
      front.setAttribute('aria-hidden','true');
      markers=svg('g','ws-wire-markers');
      front.append(markers);world.append(front);
      front.style.transform=layer.style.transform;
      markers.setAttribute('transform',group.getAttribute('transform')||'scale(1)');
    }
    return markers;
  }
  function showBridge(){
    const draft=edges.get('draft'),line=draft||traced;
    if(!line){
      if(bridge){bridge.remove();bridge=null;}
      return;
    }
    if(!bridge){
      bridge=svg('g','ws-wire-bridge');
      bridge.append(svg('path','ws-bridge-halo'),svg('path','ws-bridge-line'),svg('path','ws-wire-pulse'));
      overlay().append(bridge);
    }
    if(bridge.path!==line.path){
      for(const path of bridge.children)path.setAttribute('d',line.path);
      bridge.path=line.path;
    }
    bridge.classList.toggle('is-draft',!!draft);
  }
  function shortArrow(line,short,marker){
    if(!short){line.cap?.remove();line.cap=null;return;}
    if(!line.cap){
      line.cap=svg('g','ws-wire-cap');
      line.cap.append(line.back.cloneNode(false),line.end.cloneNode(false));
      overlay().append(line.cap);
    }
    for(const part of line.cap.children)part.setAttribute('transform',marker);
  }
  function caption(id){
    const model=graph?.nodes.get(id);
    return item(id)?.dataset.number||model&&cardAddress(ctx.scene,model)||'未知端点';
  }
  // Preserve the original IDs in the menu. A grouped curve can have members
  // in both frames, including cards currently culled from the viewport.
  function actions(edge,run){
    const {from,to}=edge;
    const jump=id=>run(()=>{
      const p=linkEndpoint(ctx.scene,id);
      if(p?.placementId)ctx.locate(reference(ctx.scene,p),{reveal:true});
      else if(p)ctx.gallery.frameContainer(p);
      if(p)ctx.tell('已定位 '+caption(id));
    });
    const changeEnd=end=>run(()=>{
      const fixed=end==='from'?to:from;
      const id=graph.owner(fixed);
      if(!item(id))return ctx.tell('请先将保留的端点移到画面内');
      const side=end==='from'?edge.toSide:edge.fromSide;
      viewport.focus?.({preventScroll:true});
      begin(fixed,side,{edge,end});
    });
    return [
      ['改接起点',changeEnd('from')],['改接终点',changeEnd('to')],
      ['定位起点 '+caption(from),jump(from)],['定位终点 '+caption(to),jump(to)],
      ['断开连线',run(()=>cut(new Set([edge])))]
    ];
  }
  function cut(links){
    const scene=ctx.scene;
    const remaining=scene.links.filter(edge=>!links.has(edge));
    if(remaining.length!==scene.links.length-links.size)return;
    highlight(null);
    // The remaining member may keep the same focused SVG group. Return
    // shortcuts to the canvas before removing any branch of a shared lane.
    viewport.focus?.({preventScroll:true});
    ctx.change(()=>{scene.links=remaining;});
    ctx.wireRemoved?.(links.size);
  }
  function openLine(line,event){
    event.preventDefault();event.stopPropagation();
    if(ctx.busy||ctx.suspended||source)return;
    const {link,g}=line,scene=ctx.scene,view=graph;
    const run=fn=>()=>{
      if(source||ctx.busy||ctx.suspended||ctx.scene!==scene)return;
      if(!g.isConnected||!sameWires(view,scene,link.members))return ctx.tell('连线已变化，请重新选择');
      fn();
    };
    const rows=link.members.length===1?actions(link.members[0],run):
      link.members.map(edge=>[caption(edge.from)+' → '+caption(edge.to),null,'','',actions(edge,run)]);
    ctx.popup(event.type==='keydown'?g:ctx.eventPoint(event),rows);
  }
  function selection(){
    const ids=new Set(ctx.scene?.selected||[]);
    const focused=world.querySelector?.('.ws-folder[data-canvas-focus]')?.dataset.folder;
    if(focused)ids.add(focused);
    for(const line of edges.values()){
      const lane=line.link;
      if(!lane)continue;
      const related=ids.size>0&&(ids.has(lane.from)||ids.has(lane.to)||
        lane.members.some(e=>ids.has(e.from)||ids.has(e.to)));
      line.g.classList.toggle('is-related',related);
      line.g.classList.toggle('is-muted',!!ids.size&&!related);
    }
  }

  // The shared camera can clear a folder focus after idle without
  // changing selection, geometry or the scene. Only watch that attribute.
  if(ctx.win?.MutationObserver){
    const focus=new ctx.win.MutationObserver(records=>{
      if(records.some(r=>r.target.dataset.folder))selection();
    });
    focus.observe(world,{subtree:true,attributes:true,attributeFilter:['data-canvas-focus']});
    signal.addEventListener('abort',()=>focus.disconnect(),{once:true});
  }
  function makeEdge(link){
    if(!layer){
      layer=svg('svg','ws-wires');
      group=svg('g','ws-wire-group');layer.append(group);
      layer.setAttribute('aria-label','工作流连线');world.append(layer);
    }
    const g=svg('g','ws-wire'+(link?'':' is-draft'));
    const paths=['halo','line','hit'].map(cls=>svg('path','ws-wire-'+cls));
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
      g.onpointerenter=e=>{if(!e.buttons&&e.pointerType!=='touch')highlight(line);};
      g.onpointerleave=()=>{if(!g.matches(':focus-visible'))release(line);};
      g.onfocus=()=>{if(g.matches(':focus-visible'))highlight(line);};
      g.onblur=()=>{if(!g.matches(':hover'))release(line);};
      const menu=e=>openLine(line,e);
      g.onclick=g.oncontextmenu=menu;
      g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '||e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey)menu(e);};
    }
    return line;
  }
  function draw(){
    if(!ctx.scene){close();return;}
    const links=ctx.scene?.links||empty;
    if(!links.length&&!source&&!primed&&!layer)return;
    // Bounds are in world coordinates. A settled zoom only changes the
    // screen-sized sockets and routing. A drag, reflow or remount queued
    // before this frame still wins, including the last frame of a tween.
    const reuse=geometry&&!measure&&!dirty&&!until&&!source&&!primed&&!pointer&&rendered===links;
    const k=camera.state.scale,origin=reuse?null:world.getBoundingClientRect(),boxes=reuse?geometry:new Map();
    measure=false;
    let changed=dirty||rendered!==links||k!==lastZoom;
    // Read visible endpoints once. Moving a title or grip cannot change a curve.
    function include(key,r){
      const prev=geometry?.get(key);
      boxes.set(key,r);
      if(prev&&prev.member!==r.member)dirty=true;
      if(!prev||prev.x!==r.x||prev.y!==r.y||prev.w!==r.w||prev.h!==r.h||prev.member!==r.member)changed=true;
    }
    if(!reuse)for(const node of world.querySelectorAll('.ws-card,.ws-folder'))include(node,box(node,origin,k));
    // Project before culling. Offscreen members must not produce orphan
    // paths and a visible frame must not depend on its children being mounted.
    if(!graph||dirty||rendered!==links)graph=projectWires(ctx.scene);
    dirty=false;
    if(!reuse&&projectedCard)for(const {from,to} of graph.lanes.values()){
      const a=item(from),b=item(to);
      if(!!a===!!b)continue;
      const id=a?to:from;
      if(!boxes.has(id))include(id,projectedCard(graph.nodes.get(id)));
    }
    const badges=[];
    let portsChanged=!reuse;
    function edge(id,result,link){
      const {path,x,y,u,v,angle,fromSide,toSide}=result;
      const line=edges.get(id)||makeEdge(link);edges.set(id,line);
      line.link=link;
      if(link){
        const count=link.members.length;
        const label=caption(link.from)+' 连至 '+caption(link.to)+(count>1?'，共 '+count+' 条关系':'');
        if(line.label!==label){
          line.label=label;line.g.setAttribute('aria-label',label);
          line.g.dataset.count=String(count);
          line.g.classList.toggle('is-bundled',count>1);
        }
      }
      const same=line.path===path&&line.scale===k;
      const count=link?.members.length||0;
      if(count>1&&(!same||count!==line.count))badges.push(line);
      if(count<=1&&line.badge){line.badge.remove();line.badge=null;}
      line.count=count;
      if(same)return;
      if(line.g.dataset.fromSide!==fromSide||line.g.dataset.toSide!==toSide){
        line.g.dataset.fromSide=fromSide;line.g.dataset.toSide=toSide;
        portsChanged=true;
      }
      line.path=path;line.scale=k;
      for(const p of line.paths)p.setAttribute('d',path);
      line.start.setAttribute('cx',x);line.start.setAttribute('cy',y);line.start.setAttribute('r',3.6/k);
      const marker='translate('+u+' '+v+') rotate('+angle+') scale('+1/k+')';
      const short=Math.hypot(u-x,v-y)*k<18;
      shortArrow(line,short,marker);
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
      route=createWireRouter([...boxes.values()],k);
      for(const link of graph.lanes.values()){
        const a=boxes.get(item(link.from)||link.from),b=boxes.get(item(link.to)||link.to);
        // A projected offscreen endpoint carries the same member ID as a mounted card.
        if(!a||!b||a.member&&a.member===b.member)continue;
        const id=link.key;
        const wire=route(a,b,link.fromSide,link.toSide);
        seen.add(id);edge(id,wire,link);
        const prior=(used.get(link.from)||0)|(used.get(link.to)||0);
        let tone=tones.findIndex((_,i)=>!(prior&(1<<i)));
        if(tone<0)tone=seen.size%tones.length;
        for(const owner of [link.from,link.to])used.set(owner,(used.get(owner)||0)|(1<<tone));
        const line=edges.get(id);
        if(line.cap)line.cap.style.setProperty('--wire-tint',tones[tone]);
        if(line.tone!==tone){line.g.style.setProperty('--wire-tint',tones[tone]);line.tone=tone;}
      }
      // Batch path measurements. Only changed bundles need them. A short
      // gap still exposes its full count to the menu and screen readers.
      for(const line of badges){
        const path=line.paths[1],length=path.getTotalLength?.()||0;
        line.mid=length*k>=48?path.getPointAtLength(length/2):null;
      }
      for(const line of badges){
        if(!line.mid){line.badge?.remove();line.badge=null;continue;}
        if(!line.badge){
          line.badge=svg('text','ws-wire-count');
          line.badge.setAttribute('aria-hidden','true');
          line.g.append(line.badge);
        }
        line.badge.textContent='×'+line.count;
        line.badge.setAttribute('transform','translate('+line.mid.x+' '+line.mid.y+') scale('+1/k+')');
      }
      for(const [id,line] of edges)if(id!=='draft'&&!seen.has(id)){
        edges.delete(id);line.cap?.remove();line.g.remove();release(line);
      }
      if(portsChanged)syncPorts();
      if(!reuse)selection();
      if(traced)highlight(traced);
    }
    // Drag the real image ID but preview the same frame anchor as the saved lane.
    const active=source||primed?.id,node=active&&item(graph.owner(active));
    const a=geometry.get(node),b=over&&geometry.get(item(graph.owner(endpointId(over))));
    if(source&&!a)cancel();
    const side=startSide||primed?.side;
    const target=b||(pointer?{x:(pointer.x-origin.left)/k,y:(pointer.y-origin.top)/k,w:0,h:0}:
      a&&{x:a.x+(side==='left'?-1:1)*(a.w/2+90/k),y:a.y,w:0,h:0});
    if(a&&target&&!world.hasAttribute("data-link-rejected")&&(b||Math.abs(target.x-a.x)>a.w/2||Math.abs(target.y-a.y)>a.h/2)){
      const flip=b&&editing?.end==='from';
      const pin=!b||node===item(active)?side:undefined;
      const other=b&&item(graph.owner(endpointId(over)))===over?endSide:undefined;
      const result=flip?route(b,a,other,pin,false):route(a,target,pin,other,false);
      if(source){
        arm.node.dataset.linkSide=flip?result.toSide:result.fromSide;
        if(b)over.dataset.linkSide=flip?result.fromSide:result.toSide;
      }
      edge('draft',result);
    }else if(edges.has('draft')){
      edges.get('draft').cap?.remove();edges.get('draft').g.remove();edges.delete('draft');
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
    if(layer)showBridge();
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
  function schedule(duration=0){
    if(!source&&!primed&&!ctx.scene?.links?.length&&!layer)return;
    if(duration>0)until=performance.now()+duration;
    if(!frame)frame=requestAnimationFrame(tick);
  }
  function sync(duration=0){measure=true;schedule(duration);}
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
    return {scene,id,graph,node:item(id),links:scene?.links,count:scene?.links?.length};
  }
  function current(token){
    return !!token&&!ctx.busy&&!ctx.suspended&&token.scene===ctx.scene&&
      token.links===ctx.scene?.links&&token.count===ctx.scene?.links?.length&&
      token.node?.isConnected&&item(token.id)===token.node;
  }
  function cancel(silent=false){
    if(primed){primed=null;sync();}
    if(!source)return false;
    const node=arm.node;
    node.classList.remove('is-link-source');delete node.dataset.linkSide;
    if(over){over.classList.remove('is-link-target');delete over.dataset.linkSide;}
    refuse(null);delete world.dataset.linking;delete world.dataset.linkRejected;
    if(editing&&!silent&&!ctx.suspended&&ctx.scene===arm.scene)ctx.tell('已取消改接');
    source=arm=over=pointer=startSide=endSide=editing=null;
    delete world.dataset.reconnecting;sync();return true;
  }
  function begin(id,side,edit){
    cancel();
    if(!graph||dirty||rendered!==(ctx.scene?.links||empty))graph=projectWires(ctx.scene);
    const token=snapshot(item(id)?id:graph?.owner(id));
    if(!current(token)||!linkEndpoint(ctx.scene,id))return;
    ctx.releaseZoom?.();camera.cancel();highlight(null);arm=token;source=id;startSide=side;world.dataset.linking='';
    if(edit){
      editing=edit;world.dataset.reconnecting=edit.end;
      ctx.tell(edit.end==='from'?'选择新的起点，Esc 取消':'选择新的终点，Esc 取消');
    }
    token.node.classList.add('is-link-source');
    if(side)token.node.dataset.linkSide=side;
    sync();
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
    const from=source,fromSide=startSide,{node,id,side,conflict}=hit,edit=editing;
    const ok=current(arm)&&node&&item(id)===node&&!conflict&&!linkConflict(ctx.scene,from,id)&&
      (!edit||sameWires(arm.graph,ctx.scene,[edit.edge]));
    cancel(ok);
    if(!ok){explain(conflict);return;}
    let toSide=side;
    // Match the preview. A member pin belongs to its original picture,
    // not to the visible frame used to choose the other end's socket.
    if(fromSide&&!toSide&&graph.owner(from)===from){
      const origin=world.getBoundingClientRect(),k=camera.state.scale;
      const start=item(graph.owner(from)),end=item(graph.owner(id));
      if(!start||!end)return;
      const a=box(start,origin,k),b=box(end,origin,k);
      toSide=edit?.end==='from'?attachmentSides(b,a,k,undefined,fromSide)[0]:attachmentSides(a,b,k,fromSide)[1];
    }
    const changed=ctx.change(()=>edit?reconnectCard(ctx.scene,edit.edge,edit.end,id,toSide):connectCards(ctx.scene,from,id,fromSide,toSide));
    if(edit)ctx.tell(changed?(edit.end==='from'?'已改接起点':'已改接终点'):'连线已变化，请重新选择');
  }
  function explain(reason){
    if(reason==='duplicate')ctx.tell('这两个对象已有连线，无需重复或反向连接');
    if(reason==='siblings')ctx.tell('同一容器内的图片无需连线');
    if(reason==='contained')ctx.tell('图片不能与所在容器连线，请选择其他目标');
    if(reason==='self')ctx.tell('不能连接自身，请选择其他目标');
  }
  function hitAt(ev){
    const target=doc.elementFromPoint(ev.clientX,ev.clientY),hit=destination(target);
    if(hit.node||!target||!viewport.contains(target)||target.closest('button,input,textarea,select,a,[role=button],.workspace-overlay'))return hit;
    // A small screen-space magnet helps at low zoom. Never steal a control
    // or resolve an exact tie by the painting order of overlapping sockets.
    if(!geometry)return hit;
    const rect=world.getBoundingClientRect(),k=camera.state.scale;
    let best=14*14,near;
    for(const [node,r] of geometry){
      if(!node.dataset||!endpointId(node)||node===arm.node)continue;
      const dy=rect.top+r.y*k-ev.clientY;
      if(dy*dy>best)continue;
      for(const side of ['left','right']){
        const dx=rect.left+(r.x+(side==='left'?-1:1)*r.w/2)*k-ev.clientX;
        const d=dx*dx+dy*dy;
        if(d===best){near=null;continue;}
        if(d<best){best=d;near={node,side};}
      }
    }
    return near?destination(near.node.querySelector('.ws-link-port[data-side="'+near.side+'"]')):hit;
  }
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
  // An automatic wire can change sides during a layout transition without
  // changing the scene or the link array. A press only owns its original set.
  function unchanged(port,before){
    const now=occupied.get(port);
    return before===now||!!before&&before.size===now?.size&&[...before].every(link=>now.has(link));
  }
  function describe(port,count){
    if(Number(port.dataset.connected||0)===count&&port.title)return;
    if(count)port.dataset.connected=String(count);
    else delete port.dataset.connected;
    const instruction=count?(count===1?'点击断开':'点击断开此点的全部 '+count+' 条线')+
      '，按住拖出新线，右键或 Shift+F10 逐条选择':'点击后选择目标，或按住拉线';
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
      for(const edge of line.link.members){
        mark(line.link.from,line.g.dataset.fromSide,edge);
        mark(line.link.to,line.g.dataset.toSide,edge);
      }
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
    if(dirty||rendered!==(scene.links||empty))draw();
    const wires=occupied.get(node);
    if(event.detail&&!unchanged(node,token.wires)){
      ctx.tell('连接点已变化，请重新选择');return;
    }
    if(!wires?.size){begin(id,side);return;}
    if(!sameWires(token?.press.graph||graph,scene,wires)){ctx.tell('连接点已变化，请重新选择');return;}
    cut(wires);
  }
  function port(id,side){
    const node=button('',event=>usePort(node,id,side,event),'ws-link-port');
    node.dataset.side=side;
    describe(node,0);
    function choose(e){
      e.preventDefault();e.stopPropagation();
      if(ctx.busy||ctx.suspended||source||!node.isConnected)return;
      const token=snapshot(id),wires=occupied.get(node);
      if(!wires?.size||!current(token))return;
      const select=fn=>()=>{
        if(source||ctx.suspended||ctx.busy||ctx.scene!==token.scene)return;
        if(!current(token)||!node.isConnected||!unchanged(node,wires)||!sameWires(token.graph,ctx.scene,wires)){
          ctx.tell('连接点已变化，请重新选择');return;
        }
        fn();
      };
      const number=caption;
      const rows=[['从此点新建连线',select(()=>begin(id,side))]];
      for(const link of wires){
        const {from,to}=link;
        const label='断开 '+number(from)+' → '+number(to);
        rows.push([label,select(()=>{
          cut(new Set([link]));
        }),'',label]);
      }
      ctx.popup(node,rows);
    }
    node.onkeydown=e=>{
      if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();
      if(e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey)choose(e);
    };
    node.oncontextmenu=choose;
    node.setAttribute('aria-label',(side==='left'?'左侧':'右侧')+'连接点');
    node.onpointerdown=e=>{
      if(ctx.busy||ctx.suspended||e.button||source||e.isPrimary===false)return;
      e.stopPropagation();
      const press=snapshot(id),wires=occupied.get(node);
      // Paint immediately on press. Only the existing tap/hold threshold
      // can commit a disconnect or create a drag.
      primed={id,side};sync();
      gesture(e,{holdMs:240,
        tap(ev){
          primed=null;sync();
          if(current(press)&&doc.elementFromPoint(ev.clientX,ev.clientY)?.closest('.ws-link-port')===node)
            tap={press,node,pointer:ev.pointerId,wires};
        },
        start(){if(current(press))begin(id,side);else cancel();},
        move:(_,ev)=>aim(ev),cancel,
        end(_,ev){
          if(!source)return;
          const hit=hitAt(ev);
          // Captured release can land on a replacement card after layout.
          if(!over||hit.node!==over||hit.side!==endSide){
            if(hit.node===rejected)explain(hit.conflict);
            cancel();return;
          }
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
    if(e.button){cancel();return false;}
    down=e.target.closest(endpoint)?destination(e.target):hitAt(e);
    if(!down.node){cancel();return false;}
    e.preventDefault();e.stopPropagation();return true;
  }
  viewport.addEventListener('click',e=>{
    if(!source)return;
    const hit=e.detail?hitAt(e):destination(e.target);
    e.preventDefault();e.stopPropagation();
    if(e.detail&&(!down||down.node!==hit.node||down.side!==hit.side)){cancel();return;}
    if(e.detail&&down.conflict){cancel();explain(down.conflict);return;}
    complete(hit);
  },{capture:true,signal});
  viewport.addEventListener('keydown',e=>{
    if(!source||e.isComposing||!['Enter',' '].includes(e.key)||!e.target.matches(endpoint))return;
    e.preventDefault();e.stopPropagation();complete(destination(e.target));
  },{capture:true,signal});
  ctx.win?.addEventListener('blur',cancel,{signal});
  function close(){
    cancel(true);highlight(null);if(frame)cancelAnimationFrame(frame);
    frame=until=0;clearLayers();edges.clear();
    for(const port of occupied.keys())describe(port,0);
    occupied.clear();graph=primed=null;dirty=true;
  }
  return {port,begin,sync,cancel,close,intercept,selection,rebuild,paint(k){if(source||layer&&k!==lastZoom)schedule();}};
}
