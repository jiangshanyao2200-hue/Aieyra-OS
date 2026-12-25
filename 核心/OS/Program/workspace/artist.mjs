// AI-NODE: workspace.artist | Iris · Workspace 绘图 Agent | .ws-artist | studio.entry, studio.orders
// AI-CHAIN: workspace.canvas -> workspace.artist | Fixed folded identity, independent canvas | studio | studio.entry
// AI-CHAIN: workspace.artist -> core.image-service | Project-scoped Iris turns and order grants | studio | studio.orders
import {createFoldedIdentity} from '../../Client/Desktop/ui/folded-identity.mjs';
import {ChatLayerState,chatLayerPreferences,chatCompactPlacement,chatLayerMovePosition,chatMiniPosition} from '../../Client/Desktop/ui/layered-chat.mjs';
import {gesture} from './gesture.mjs';
import {motionAllowed} from '../../Client/Desktop/ui/motion.mjs';
import {el} from './elements.mjs';
import {artistId as domainId,artistAlias,artistIdentity,artistPhase} from './artist-identity.mjs';
import {paintRoleRing} from '../../../../中枢/UI/role-identity.mjs';
import {orderLabel} from './studio-status.mjs';
import {reference,resolveReference,slot,underway,uncertain} from './scene.mjs';
import {checkRefs} from './image-workflow.mjs';
import {createStudio} from './studio.mjs';

// The fixed layer owns just the conversation. Neither its visibility nor its
// measurements are persisted into the world or used to decide image access.
export function createArtist(ctx){
  const {overlay,viewport,mark}=ctx;
  const host=el('div','iris-chat-layer');host.dataset.canvasInput='';
  const studio=createStudio(ctx);
  const layer=new ChatLayerState(false),preferences=chatLayerPreferences(ctx.api.chatLayerPreference);
  let clock,work,blink,painted,scope,dragging=false,flight;

  const portrait=createFoldedIdentity(ctx.doc,artistIdentity,{containerClass:'ws-mini chat-layer-mini',liveRing:true});
  const {mini,avatar,ring,details,name:title,status:sub,live}=portrait;
  const badge=el('span','ws-badge'),elapsed=el('span','ws-elapsed');
  elapsed.setAttribute('aria-hidden','true');sub.after(elapsed);live.hidden=true;
  avatar.classList.add('ws-artist');avatar.append(badge);

  function geometry(){
    return {width:viewport.clientWidth,height:viewport.clientHeight,
      avatarSize:Math.max(1,avatar.offsetWidth-16),position:preferences.position(scope)};
  }
  function position(){
    if(layer.open||!host.isConnected||ctx.suspended)return;
    const area=geometry(),layout=chatCompactPlacement(area);
    const pos=chatMiniPosition(layout,{x:0,y:0,...area});
    if(pos.x<64&&layout.anchor.y<64)pos.x=64;
    host.style.left=pos.x+'px';host.style.bottom=pos.bottom+'px';
    mini.dataset.captionSide=pos.flipped?'left':'right';
    mini.style.setProperty('--caption-room',pos.room+'px');
  }
  function bindScope(){
    const next='program:iris:'+(ctx.irisContact.id||domainId);
    if(next===scope)return;
    scope=next;
    void preferences.read(scope,false).then(()=>{if(scope===next&&!dragging)position();});
  }
  function transition(opened){
    flight?.cancel();
    const before=avatar.getBoundingClientRect();
    layer.set(opened);preferences.write(scope,opened);
    layer.syncFlags(host.dataset,true);
    host.dataset.open=String(opened);
    return ()=>{
      position();
      const token=layer.transition;
      const settle=()=>{if(layer.settle(token))layer.syncFlags(host.dataset,true);};
      if(!before.width||!motionAllowed(ctx.doc)){settle();return;}
      const after=avatar.getBoundingClientRect();
      if(!after.width){settle();return;}
      const dx=before.left-after.left+(before.width-after.width)/2,dy=before.top-after.top+(before.height-after.height)/2;
      flight=avatar.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+before.width/after.width+')'},{transform:'none'}],
        {duration:210,easing:'cubic-bezier(.2,.78,.24,1)'});
      flight.onfinish=flight.oncancel=settle;
    };
  }
  avatar.addEventListener('click',()=>layer.open?collapse():open());
  avatar.addEventListener('contextmenu',e=>{
    if(!ctx.irisContact.id)return;
    e.preventDefault();e.stopPropagation();
    ctx.popup(ctx.eventPoint(e),[['编辑联系人资料',ctx.irisContact.edit]]);
  });
  avatar.addEventListener('pointerdown',e=>{
    if(e.button||layer.open||ctx.suspended)return;
    const origin=geometry(),key=scope;
    function move(d,save){
      preferences.move(key,chatLayerMovePosition(origin,d.x,d.y),{save});position();
    }
    function done(){dragging=false;delete mini.dataset.dragging;}
    gesture(e,{
      start(){flight?.cancel();dragging=true;mini.dataset.dragging='true';},
      move:d=>move(d,false),end(d){move(d,true);done();},
      cancel(){if(dragging)move({x:0,y:0},false);done();}
    });
  });
  const resize=new ResizeObserver(position);
  ctx.signal.addEventListener('abort',()=>resize.disconnect(),{once:true});
  ring.setAttribute('aria-hidden','true');
  // Rest the shared ring when idle or hidden.
  let idleTimer,visible=false;
  function wake(){
    clearTimeout(idleTimer);
    const active=visible&&!ctx.suspended&&motionAllowed(ctx.doc);
    avatar.toggleAttribute('data-rest',!active);
    if(active&&ring.dataset.state==='idle'){
      idleTimer=setTimeout(()=>avatar.setAttribute('data-rest',''),5200);
    }
  }
  const visibility=new IntersectionObserver(rows=>{
    if(ctx.suspended||!avatar.isConnected)return;
    visible=rows.at(-1).isIntersecting;wake();
  },{root:viewport});
  avatar.addEventListener('pointerenter',wake);
  avatar.addEventListener('focus',wake);
  avatar.addEventListener('click',wake);
  avatar.dataset.canvasObject='artist';avatar.dataset.surface='artist';

  // The full-size backdrop never occupies drawing space. Only the reading
  // column can obscure art. Use the larger free side, or the whole world
  // behind the conversation if neither side can show even one card.
  function canvasArea(){
    const width=viewport.clientWidth,dock=studio.dock;
    let left=0,right=width;
    if(layer.open&&dock?.offsetWidth){
      const before=dock.offsetLeft,after=width-before-dock.offsetWidth;
      if(Math.max(before,after)>=244){
        if(before>after)right=before-12;
        else left=width-after+12;
      }
    }
    return {left,right,width:right-left,shift:left+right-width};
  }
  function firstSlot(){
    const middle=ctx.middle(),scale=ctx.camera.state.scale;
    const space=canvasArea().shift;
    return slot(ctx.scene,{x:Math.round(middle.x+space/(2*scale)-93),y:Math.round(middle.y-96)});
  }
  function status(label,time=''){
    if(sub.textContent!==label)sub.textContent=label;
    sub.dataset.state=avatar.dataset.state;sub.title=label;
    if(elapsed.textContent!==time)elapsed.textContent=time;
  }
  function updateTime(){
    if(!work)return;
    const seconds=Math.max(0,Math.floor((Date.now()-(work.started||work.changed||Date.now()))/1000));
    const queued=work.state==='queued',stopping=work.state==='cancelling';
    status(stopping?'停止中':queued?'排队中':'生成中',queued||stopping?'':seconds+'s');
    studio.elapsed(work.id,seconds);
  }
  function render(){
    const s=ctx.scene;
    if(!s||ctx.suspended)return;

    if(!host.isConnected)overlay.append(host);
    if(!mini.isConnected)host.append(mini);
    const opened=layer.open;
    bindScope();layer.syncFlags(host.dataset,true);
    host.dataset.open=String(opened);
    host.toggleAttribute('data-artwork',opened&&!!(s.placements.length||s.folders.length));
    avatar.dataset.phase=opened?'expanded':'collapsed';
    avatar.setAttribute('aria-expanded',String(opened));
    if(ring.parentElement!==avatar)avatar.prepend(ring);
    work=s.jobs.find(underway);
    const warning=s.jobs.find(j=>uncertain(j)&&!s.ignored?.[j.id]);
    const inbox=s.jobs.filter(j=>j.output&&!s.placed[j.id]).length;
    const draft=Object.values(s.drafts).some(v=>!!v.trim())||!!s.reference&&!s.jobs.some(j=>j.reference?.versionId===s.reference.versionId&&j.reference?.artifactId===s.reference.artifactId);
    studio.render();
    const blocked=opened&&studio.blocked;
    avatar.dataset.state=work?.state==='cancelling'?'stopping':work||studio.thinking?'active':warning||blocked?'warn':inbox||s.unseen?'ready':'idle';
    avatar.dataset.issue=warning?.state||'';
    avatar.dataset.draft=String(draft);
    const identity=ctx.irisContact.identity;
    const alias=ctx.irisContact.id?identity.name:artistAlias(studio.name);
    const phase=artistPhase(avatar.dataset.state);
    if(painted!==identity||ring.dataset.state!==phase||title.textContent!==alias){
      painted=identity;
      paintRoleRing(ring,{...identity,name:alias},phase,ctx.doc,{live:true,toolEffect:'editor'});
      wake();
    }
    if(title.textContent!==alias)title.textContent=alias;
    avatar.title=alias+(opened?' · 收起对话':' · 展开对话');
    avatar.setAttribute('aria-label',(opened?'收起':'展开')+alias+' 对话');
    ctx.artistName=alias;
    badge.textContent=warning?(warning.state==='unknown'?'?':'!'):inbox?String(inbox):s.unseen||'';
    badge.hidden=!badge.textContent;
    if(work){
      updateTime();clock??=setInterval(updateTime,1000);
    }else{
      clearInterval(clock);clock=undefined;
      status(studio.thinking?'思考中':warning?orderLabel(warning):inbox?'待放置 '+inbox:s.unseen?'新版本 '+s.unseen:blocked?'暂不可发送':'就绪');
    }
    if(s.unseen&&blink!==s.unseen&&motionAllowed(ctx.doc)){
      blink=s.unseen;avatar.animate([{outlineColor:'#62e3bc',outlineWidth:'3px'},{outlineColor:'transparent',outlineWidth:'0'}],{duration:720});
    }
    details.hidden=!opened&&avatar.dataset.state==='idle';
    title.hidden=opened;
    if(!opened&&!dragging)position();

  }
  function open(focus=true,_reveal=true,refresh=false){
    if(!ctx.scene||ctx.suspended)return;
    if(!layer.open){
      const settle=transition(true);
      studio.mount(host,portrait);settle();
      if(ctx.scene.unseen){delete ctx.scene.unseen;mark();}
    }else if(refresh)studio.refresh();
    render();ctx.queueNotice();if(focus)studio.focus();wake();
  }
  function collapse(){
    if(!layer.open)return;
    const settle=transition(false);
    host.append(mini);studio.release();
    render();settle();ctx.queueNotice();avatar.focus({preventScroll:true});wake();
  }
  function bind(ref,focus=true){
    const s=ctx.scene;
    if(!ref){
      if(studio.dock)studio.bind(null,false);
      else if(s.reference){s.reference=null;mark();}
      return;
    }
    if(!resolveReference(s,ref)||!s.placements.some(p=>p.placementId===ref.placementId&&p.domainId===domainId)){
      ctx.tell('图片不在当前画布，请重新选择');return;
    }
    if(!layer.open)open(false);
    try{studio.bind(ref,focus,focus);}catch(e){ctx.tell(e);}
  }
  function rest(){
    clearInterval(clock);clock=undefined;clearTimeout(idleTimer);visibility.disconnect();resize.disconnect();flight?.cancel();visible=false;
    avatar.setAttribute('data-rest','');
  }
  return {render,position,open,collapse,canvasArea,toggleChat(show){if(show)open();else collapse();},bind,firstSlot,
    refresh:studio.refresh,
    get moving(){return dragging;},
    useTemplate(t){open(false,true);studio.applyTemplate(t);},
    attachImages(ids){
      const s=ctx.scene;
      if(!ids.length||ids.length>8)throw Error('请先选择 1 到 8 张图片');
      const refs=ids.map(id=>reference(s,s.placements.find(p=>p.placementId===id)));
      const ref=checkRefs(s,refs);
      open(false,true);studio.bind(ref,true);
    },
    get chat(){return studio.dock;},
    acknowledge:studio.acknowledge,

    escape(){
      if(studio.escape())return true;
      if(layer.open){collapse();return true;}
      return false;
    },
    suspend(){rest();},
    resume(){render();visibility.observe(avatar);resize.observe(avatar);},
    reset(){rest();work=blink=null;layer.set(false);layer.settle(layer.transition);studio.reset();host.remove();host.replaceChildren(mini);}
  };
}
