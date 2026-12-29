// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: eyraForm; bindDockReveal; setupDesktopShell
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/desktop-shell.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import * as motion from './motion.mjs';
const {motionAllowed}=motion;
import {workspaceStatus} from './status.mjs';
import {bindEyraGesture} from './eyra-state.mjs';
import {setupEyraFloat} from './eyra-float.mjs';
import {relocateHalo} from '../../../Halo/runtime/transition.mjs';

function playHomeFirework(ring,{motionAllowed,animateUI}){
 if(!ring||!motionAllowed(ring))return;
 const box=ring.getBoundingClientRect();
 if(!box.width||!box.height)return;
 const doc=ring.ownerDocument,win=doc.defaultView;
 const instrument=ring.querySelector('#presence');
 if(!instrument)return;
 const stroke=[...instrument.querySelectorAll('.halo-custom [stroke],.halo-edge')]
  .map(node=>win.getComputedStyle(node).stroke).find(value=>value&&value!=='none'&&value!=='transparent');
 const color=stroke||win.getComputedStyle(instrument).getPropertyValue('--eyra-light').trim()||'var(--eyra-ring)';
 const size=Math.min(box.width,box.height);
 const layer=doc.createElement('span');
 const origin=doc.createElement('span');
 layer.className='eyra-home-firework';
 origin.className='eyra-firework-origin';
 layer.setAttribute('aria-hidden','true');
 const top=doc.getElementById('status-anchor').getBoundingClientRect().bottom;
 const left=parseFloat(win.getComputedStyle(doc.body).getPropertyValue('--sd-push'))||0;
 layer.style.clipPath=`inset(${Math.max(0,top)}px 0 0 ${Math.max(0,left)}px)`;
 Object.assign(origin.style,{left:box.left+box.width/2+'px',top:box.top+box.height/2+'px',width:size+'px',height:size+'px',color});
 layer.append(origin);
 doc.body.append(layer);
 const animations=[];
 function animate(className,frames,options){
  const piece=doc.createElement('i');piece.className=className;origin.append(piece);
  const animation=animateUI(piece,frames,{easing:'cubic-bezier(.18,.7,.32,1)',fill:'both',...options});
  if(animation)animations.push(animation);
 }
 animate('eyra-firework-wave',[{scale:.87,opacity:0},{scale:1.04,opacity:.65,offset:.16},{scale:1.65,opacity:0}],{duration:700});
 animate('eyra-firework-wave',[{scale:.91,opacity:0},{scale:1.1,opacity:.35,offset:.23},{scale:1.98,opacity:0}],{duration:770,delay:58});
 for(let i=0;i<16;i++){
  const angle=i*22.5+(i%3-1)*3,reach=1.54+(i%5)*.105;
  const at=(distance,scale,fall=0)=>`translate(0,${fall}px) rotate(${angle}deg) translateY(${-size*distance/2}px) scale(${scale})`;
  animate('eyra-firework-spark',[
   {transform:at(.85,.48),opacity:0},
   {transform:at(1.04,1),opacity:.95,offset:.18},
   {transform:at(reach*.93,.71,size*.025),opacity:.63,offset:.59},
   {transform:at(reach,.23,size*.15),opacity:0}
  ],{duration:670+(i%5)*32,delay:(i%4)*19});
 }
 const stop=()=>{for(const animation of animations)animation.cancel();layer.remove();};
 return {stop,finished:Promise.allSettled(animations.map(a=>a.finished)).then(stop)};
}

// 团队仍沿共享聊天与 Eyra 操作区；team 映射为统一 work 形态。
export const eyraForm=({away=false,mode='chat'}={})=>away?'folded':['team','work'].includes(mode)?'work':'chat';

// One original circle, composer and CORE session on every page.
// Page, tab order and size can all change in the same turn. Measure the
// final selection once before paint, after aria-current has been updated.
export function bindDockReveal(doc){
 const dock=doc.getElementById('desktop-dock'),win=doc.defaultView;
 if(!dock)return ()=>{};
 let frame=null,pending=false,revealCurrent=false,stopped=false;
 const flush=()=>{
  frame=null;pending=false;
  const current=revealCurrent;revealCurrent=false;
  if(stopped||doc.body.classList.contains('module-dragging'))return;
  const active=doc.activeElement;
  const keyboard=dock.contains(active)&&active?.matches('button:not(#dock-sessions):focus-visible');
  const tab=keyboard?active:current?dock.querySelector('[aria-current=page]'):null;
  if(!tab||tab.hidden||!dock.contains(tab)||dock.scrollWidth<=dock.clientWidth)return;
  const selected=tab.getBoundingClientRect(),box=dock.getBoundingClientRect();
  if(selected.right>box.right)dock.scrollLeft+=Math.ceil(selected.right-box.right)+2;
  else {
   const menu=doc.getElementById('dock-sessions')?.getBoundingClientRect();
   const left=menu?.width?menu.right+5:box.left;
   if(selected.left<left)dock.scrollLeft-=Math.ceil(left-selected.left)+2;
  }
 };
 const schedule=()=>{
  if(pending||stopped)return;
  pending=true;
  if(typeof win.requestAnimationFrame==='function')frame=win.requestAnimationFrame(flush);
  else queueMicrotask(flush);
 };
 const selection=()=>{revealCurrent=true;schedule();};
 const focus=event=>{if(event.target===doc.activeElement)schedule();};
 const observer=new win.ResizeObserver(selection);
 const close=()=>{
  if(stopped)return;
  stopped=true;
  if(frame!==null)win.cancelAnimationFrame?.(frame);
  observer.disconnect();
  doc.removeEventListener('workspace-view-change',selection);
  dock.removeEventListener('module-order-ready',selection);
  dock.removeEventListener('focusin',focus);
  win.removeEventListener('pagehide',close);
 };
 observer.observe(dock);
 doc.addEventListener('workspace-view-change',selection);
 dock.addEventListener('module-order-ready',selection,{once:true});
 dock.addEventListener('focusin',focus);
 win.addEventListener('pagehide',close,{once:true});
 return close;
}

// AI-NODE: desktop.shell | 桌面壳层 | export function setupDesktopShell | contacts.eyra-home
export function setupDesktopShell(navigation,{openHome,openEyra,toggleChat,collapseEyra,onDesktopMode,desktopMode,onSessionFocus,openInput,closeInput,restoreInput,openHistory,toggleHistory,openSettings,canFold,foldInput,showInbox,nativeEyra,onError},doc=document){
  const $=id=>doc.getElementById(id),win=doc.defaultView;
  const get=(key,fallback)=>{try{return win.sessionStorage.getItem('desktop:'+key)||fallback;}catch{return fallback;}};
  const save=(key,value)=>{try{win.sessionStorage.setItem('desktop:'+key,value);}catch{}};
  const data=(node,key,value)=>{if(node.dataset[key]!==value)node.dataset[key]=value;};
  const hidden=(node,value)=>{if(node.hidden!==value)node.hidden=value;};
  const attr=(node,key,value)=>{if(node.getAttribute(key)!==value)node.setAttribute(key,value);};
  let ringBefore=null,stopRelocation=null,sessionFocus=null;
  let homeClicks=0,lastHomeClick=-Infinity,handlingHomeClick=false,revealHome=null;
  let stopFirework=null;
  const stopCelebration=()=>{stopFirework?.();stopFirework=null;};
  const isConversation=view=>view==='conversation-view'||view==='group-view'||view==='growth-room-view';
  const sameChatSurface=(from,to)=>doc.body.dataset.chatLayer==='true'&&['chat','work'].includes(from)&&['chat','work'].includes(to);
  const nativeOwner=()=>!!nativeEyra?.()||doc.body.classList.contains('native-eyra-overlay');
  const reducedMotion=()=>!motionAllowed(doc);
  const stopRingMotion=()=>{stopRelocation?.();stopRelocation=null;};
  const stopMotion=motion.observeMotion(doc,allowed=>{if(!allowed){stopRingMotion();stopCelebration();homeClicks=0;}});
  const beforeView=event=>{
   stopCelebration();if(!handlingHomeClick)homeClicks=0;
   const {from,to}=event.detail||{};if(!!from===!!to)return;
   const ring=$('eyra-trigger'),native=nativeOwner();
   const conversation=isConversation(from)||isConversation(to)||handlingHomeClick&&!to;
   if(ring)ringBefore={animations:$('emergence')?.getAnimations?.()||[],rect:native||conversation?null:ring.getBoundingClientRect(),at:win.performance.now(),native,conversation,navigation:true,history:from==='panel'||to==='panel'};
  };
  doc.addEventListener('workspace-view-before-change',beforeView);
  const restorePage=get('page','home');let compact=false,externalFloat=false,closed=false,previousAway=false,eyraMode='chat';
  function report(error){onError?.(error?.message||'页面暂时无法打开，请重试。');}
  function paint(){
    if(closed)return;
    const away=!!navigation.current;
    // 首页聊天形态里光圈在聊天列末尾；旧的"紧凑"摆放只留给折叠态和（F4 之前的）工作形态。
    // 换形态时光圈先在你看到的位置淡出，再在新位置淡入，而不是一帧瞬移（R4：工作→折叠单帧 +610px）。
    // 旧位置要在任何布局写入之前取：切页时用切页前一刻记下的位置（navigation 先隐藏首页再通知我们）。
    const ring=$('eyra-trigger'),oldForm=doc.body.dataset.form,nextForm=eyraForm({away:away||externalFloat,mode:eyraMode}),changing=!!ring&&!!oldForm&&oldForm!==nextForm,relocating=changing&&!sameChatSurface(oldForm,nextForm);
    const quiet=!!ringBefore?.history;
    const outgoing=relocating?(ringBefore?.animations||$('emergence')?.getAnimations?.()||[]):[];
    const nativeOrigin=ringBefore?.native??nativeOwner();
    const from=relocating&&!ringBefore?.conversation&&!isConversation(navigation.current)&&!nativeOrigin&&!nativeOwner()?(ringBefore?.rect&&win.performance.now()-ringBefore.at<300?ringBefore.rect:ring.getBoundingClientRect()):null;ringBefore=null;
    if(nativeOwner())stopRingMotion();
    if(relocating)doc.dispatchEvent(new win.CustomEvent('workspace-form-before-change',{detail:{from:oldForm,to:nextForm}}));
    data(doc.body,'eyraPlacement',away||externalFloat?'compact':['work','team'].includes(eyraMode)?'work':'chat');
    // 三种形态（docs/UI设计知识库.md 形态 §1）：其他页面是折叠态；首页按 Eyra 是否在干活分聊天与工作。
    data(doc.body,'form',nextForm);
    doc.body.classList.toggle('desktop-away',away);
    hidden($('screen'),false);hidden($('bottom-bar'),false);
    // The OS background owns the session drawer while other pages slide above it.
    hidden($('os-home'),false);
    if(away&&!previousAway&&canFold?.())foldInput?.();
    if(!away&&previousAway&&!compact&&!externalFloat)restoreInput?.();
    previousAway=away;
    // Home chat/work share one retained reader. Its layout motion owns this
    // handoff; the old page relocation would cancel it and draw a second halo.
    // Only an actual change of surface uses the page relocation below.
    if(relocating){
      // Take the visible origin before cancelling a previous navigation. A rapid
      // return must start there, without composing two ring translations.
      stopRingMotion();
      // 聊天列上一次的位移动画（祖先 FLIP）不能跨形态继续跑（AIDEBUG seq42）：先停掉，再让光圈从看到的位置淡出。
      for(const animation of outgoing)animation.cancel();
      // 先同步恢复新形态的聊天布局和滚动位置，再测终点；回首页不能用尚未展开的聊天列定位（seq78）。
      doc.dispatchEvent(new win.CustomEvent('workspace-form-settle',{detail:{form:nextForm}}));
      float.settle();
      const to=from&&ring.getBoundingClientRect(),dx=from&&from.left-to.left,dy=from&&from.top-to.top;
      // 换形态不滑行（脉冲星，用户 2026-10-16 夜）：原地散成光点淡出，光点飞到新位置再聚拢成形，最后放出一圈脉冲。
      // 进入 / 离开工作形态、切到其他页面再回来，都是这一套。
       if(from?.width&&to.width&&Math.hypot(dx,dy)>2&&ring.animate&&!reducedMotion()){
       // Reflow can put newly settled text under the old ring. In that case
       // appear at the destination; an old-position avatar or particle layer
       // would cover readable content while the new static avatar is visible.
       const obstructed=!away&&[...doc.querySelectorAll('#conversation-content .chat-main,#conversation-content .chat-avatar,#conversation-content .role-ring,#answer-stage')].some(node=>{
        if(!node.checkVisibility())return false;const r=node.getBoundingClientRect();
        const halo=from.width*.08;return r.bottom>0&&r.top<win.innerHeight&&from.right+halo>r.left&&from.left-halo<r.right&&from.bottom+halo>r.top&&from.top-halo<r.bottom;
       });
       stopRelocation=relocateHalo(ring,from,to,{motion,obstructed,quiet});
      }
    }
    const base=navigation.dockView||navigation.current||'home';
    const page=base==='home'?'home':['link-module-view','link-view','control-view'].includes(base)?'link':['onboarding','settings-view'].includes(base)?'settings':'detail';
    data(doc.body,'desktopPage',page);
    attr($('dock-home'),'aria-current',page==='home'?'page':'false');
    attr($('api-bubble'),'aria-current',page==='settings'?'page':'false');
    if(!externalFloat&&page!=='detail')save('page',page);
  }
  const call=fn=>()=>Promise.resolve().then(fn).catch(report);
  function goHome(returnToEyra=false){
   if(returnToEyra)openEyra();
   else if(navigation.desktop)navigation.desktop();
   else navigation.home();
   if(externalFloat&&!revealHome)revealHome=call(openHome)().finally(()=>{revealHome=null;});
  }
  const stopReveal=bindDockReveal(doc);
  const homeButton=$('dock-home');
  homeButton.onclick=event=>{
   const time=event.timeStamp;
   // Respect the native double-click even if opening Home delayed the second event.
   const paired=event.detail===2&&homeClicks===1;
   homeClicks=event.detail>0?(homeClicks&&(paired||time-lastHomeClick<=400)?homeClicks+1:1):0;
   lastHomeClick=time;
   handlingHomeClick=true;
   try{
    if(homeClicks<2)goHome();
    else if(homeClicks===2)goHome(true);
   }finally{handlingHomeClick=false;}
   if(homeClicks>=4&&!navigation.current&&!externalFloat&&!nativeOwner()&&!stopFirework){
    const effect=playHomeFirework($('eyra-trigger'),motion);
    if(effect){stopFirework=effect.stop;void effect.finished.then(()=>{if(stopFirework===effect.stop)stopFirework=null;});}
   }
  };
  win.addEventListener('resize',stopCelebration);
  $('api-bubble').onclick=openSettings;
  const float=setupEyraFloat({screen:$('screen'),body:doc.body,storage:win.sessionStorage,win});
  const folded=()=>doc.body.dataset.form==='folded';
  const unbind=bindEyraGesture($('eyra-trigger'),{
   delay:220,
   input:()=>{if(folded())goHome(true);else toggleChat();},
   history:()=>(toggleHistory||openHistory)?.(),
   drag:float.drag
  },win);
  function escape(event){
    if(event.key!=='Escape'||event.defaultPrevented||event.isComposing||event.keyCode===229)return;
    if(doc.querySelector('dialog[open], [popover]:popover-open, #composer-menu:not([hidden]):not([data-state=closing])'))return;
    // 历史面板或非首页视图打开时 Esc 交给对应面板/弹窗，不越过它们收起底层输入框。
    if($('panel')&&!$('panel').hidden)return;
    if(navigation.current)return;
    if(doc.body.classList.contains('composer-open')&&doc.body.dataset.chatLayer!=='true'){event.preventDefault();event.stopPropagation();closeInput();}
  }
  doc.addEventListener('keydown',escape,true);doc.addEventListener('workspace-view-change',paint);paint();
  const mode=value=>{if(closed)return;externalFloat=value?.mode==='float';paint();};
  const unsubscribe=onDesktopMode?.(mode),stopSessionFocus=onSessionFocus?.(value=>{sessionFocus=value;paint();});
  if(desktopMode)Promise.resolve().then(()=>desktopMode()).then(mode).catch(report);
  return {restorePage,
    // companion 算出下一形态后、写布局前捕获；同形态的流式更新不测几何。
    // AIDEBUG seq49：聊天→工作时 companion 先改了布局，旧位置再取就晚了，首帧跳 −404px。切页时记下的位置优先。
    rememberRing({mode}={}){if(mode!==undefined){const next=eyraForm({away:!!navigation.current||externalFloat,mode}),previous=doc.body.dataset.form;if(next===previous||sameChatSurface(previous,next))return;}const ring=$('eyra-trigger'),now=win.performance.now();if(!ring||ringBefore?.navigation&&now-ringBefore.at<300)return;const rect=ring.getBoundingClientRect();if(rect.width)ringBefore={rect,at:now,native:nativeOwner()};},
    showInbox,showEyra:()=>{openEyra();openInput();},collapseEyra:()=>externalFloat?call(collapseEyra)():undefined,
    update(snapshot,disconnected=false,options={}){
      if(closed)return;compact=!!options.compact;eyraMode=['work','team'].includes(options.mode)?options.mode:'chat';
      const status=workspaceStatus(snapshot,disconnected);data($('eyra-trigger'),'sessionId',snapshot?.session_id||'');data($('eyra-trigger'),'phase',status.phase);paint();
    },
    close(){closed=true;stopReveal();homeButton.onclick=null;stopCelebration();stopRingMotion();stopMotion();unsubscribe?.();stopSessionFocus?.();unbind();float.close();win.removeEventListener('resize',stopCelebration);doc.removeEventListener('keydown',escape,true);doc.removeEventListener('workspace-view-before-change',beforeView);doc.removeEventListener('workspace-view-change',paint);}
  };
}
