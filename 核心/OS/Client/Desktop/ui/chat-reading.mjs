// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: chat, native-chat
// Regions: createChatReadingIntent; createChatLayoutMotion; blocks; captureChatReading; serializeChatReading; restoreChatReading
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/chat-reading.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Capture a visible paragraph before a layout change. Pixel scrollTop alone
// cannot identify the same text after the work column becomes wider.
import {animateUI,cancelMotion,motionAllowed} from './motion.mjs';

// Only a reading gesture can detach the tail. Sending starts a fresh intent:
// queued scroll events from the previous gesture must not detach it again.
// Native views reset the same owner when the upstream reading revision changes.
// AI-SPEC: chat.reading-vs-follow | 只有纵向阅读意图暂停追尾；发送开始新的读位代次 | 知识库/共识/模块/M03-首页Eyra与历史搜索.md
export function createChatReadingIntent({following=true,now=()=>performance.now(),grace=800}={}){
 let until=-Infinity,upward=false,drag;
 function endDrag(){drag?.abort();drag=null;}
 function hold(event){
   const doc=event.target?.ownerDocument,view=doc?.defaultView;
   if(!view||event.pointerId==null)return;
   drag=new AbortController();
   const finish=e=>{
     if(e.pointerId!=null&&e.pointerId!==event.pointerId)return;
     endDrag();until=now()+Math.min(grace,200);
   };
   const hide=()=>{if(doc?.hidden){endDrag();until=-Infinity;}};
   for(const type of ['pointerup','pointercancel','blur'])view.addEventListener(type,finish,{signal:drag.signal});
   doc?.addEventListener?.('visibilitychange',hide,{signal:drag.signal});
 }
 return {
  get following(){return following;},
  set following(value){following=value!==false;},
  input(event){
   if(event?.type==='aieyra:brief-reading'){endDrag();following=false;until=-Infinity;return true;}
   if(event?.target?.closest?.('.work-transcript,.brief-content,.raw-receipt pre,.aieyra-tool-stream,input,textarea,select,button,a[href],summary'))return false;
   if(event?.type==='keydown'&&!['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes(event.key))return false;
   if(event?.type==='wheel'&&!event.deltaY)return false;
   endDrag();
   if(event?.type==='pointerdown')hold(event);
   until=now()+grace;
   upward=event?.type==='wheel'&&event.deltaY<0||event?.type==='keydown'&&['PageUp','Home','ArrowUp'].includes(event.key);
   if(upward)following=false;
   return true;
  },
  scrolled(atTail){
   // A pending follow frame may still report the old bottom after wheel-up.
   // Only a later gesture toward the tail can resume following.
   if(!drag&&now()>=until||upward&&atTail)return false;
   following=!!atTail;return true;
  },
  reset(value=true){endDrag();following=value!==false;until=-Infinity;upward=false;},
  close(){endDrag();},
 };
}

// AI-NODE: lib.chat-reading | 共用对话阅读位置与并行回复 | createChatLayoutMotion | reading.anchor, reading.lifecycle, eyra.execution-turn
// One shared owner for identity handoff and scrolling, used by Home and its
// native chat document. Keys identify content; a reused DOM node is not an
// identity and must never fly from its previous turn to the new one.
import {createChatViewport} from './chat-viewport.mjs';
export function createChatLayoutMotion(root,{live=()=>null,liveRuns=new Map(),persistentLive=false,following=()=>true,onSettled=()=>{},returnToTail,onUnread}={}){
 const doc=root.ownerDocument,win=doc.defaultView,active=new Set(),marked=new Set(),reveals=new Map();
 // A relocated Halo contributes visual overflow to scrollHeight. Following
 // that temporary range would scroll the retained text under its own avatar.
 const canFollow=()=>reader.active&&following()&&doc.body?.dataset?.chatTransition!=='playing';
 const room=doc.createElement('div');room.className='chat-follow-space';room.setAttribute('aria-hidden','true');root.append(room);
 let revision=0,closed=false,scrollFrame=0,target=null,velocity=0,lastTime=0,scrollPosition=null,viewport='';
 // The legacy viewport has CSS smooth scrolling. An explicit instant write
 // lets this one rAF owner control time, rather than restarting a second
 // browser animation on every frame (which makes identities creep for seconds).
 const scroll=top=>root.scrollTo({top,behavior:'instant'});
 const rows=()=>[...root.querySelectorAll('.chat-entry,#emergence')];
 const key=node=>node?.dataset.id||node?.dataset.readingId||'';
 const avatar=node=>node?.querySelector('.role-ring,#eyra-trigger');
 const name=node=>node?.querySelector('.chat-name,.presence-identity');
 const rect=node=>node?.getBoundingClientRect();
 root.classList?.add('chat-bottom-flow');
 const prepare=()=>{if(room.style.height!=='0px')room.style.height='0px';return 0;};
 const stopRows=()=>{revision++;for(const stop of reveals.values())stop();for(const node of active)cancelMotion(node,'chat-layout');for(const node of marked)delete node.dataset.chatMoving;active.clear();marked.clear();};
 function stopScroll(){if(scrollFrame)win.cancelAnimationFrame(scrollFrame);scrollFrame=0;target=null;velocity=0;lastTime=0;scrollPosition=null;}
 const reader=createChatViewport(root,{following,remember:captureChatReading,restore:restoreChatReading,stop:stopScroll,liveRuns,returnToTail,onUnread,onSuspend:stopRows});
 const retainedRun=node=>!!node&&(node.dataset.runId?liveRuns.get(node.dataset.runId)===node:liveRuns.get(key(node))===node);
 function tick(now){
  scrollFrame=0;if(closed||!canFollow()){stopScroll();return;}
  const dt=Math.min(.035,lastTime?(now-lastTime)/1000:1/60);lastTime=now;
  const max=Math.max(0,root.scrollHeight-root.clientHeight),goal=Math.min(max,target??root.scrollTop),position=Math.min(max,scrollPosition??root.scrollTop);
  velocity+=((goal-position)*144-velocity*24)*dt;
  const step=position+velocity*dt,next=goal>=position?Math.min(goal,Math.max(position,step)):Math.max(goal,Math.min(position,step));scrollPosition=next;scroll(next);
  // Scroll offsets are quantized at the display scale; finish at the requested
  // destination instead of integrating an unrepresentable subpixel forever.
  // Integrate the fractional position, not the quantized DOM offset. At high
  // refresh rates small steps otherwise round to zero and never converge.
  if(Math.abs(goal-next)>.2||Math.abs(velocity)>.8)scrollFrame=win.requestAnimationFrame(tick);
  else{scroll(goal);velocity=0;lastTime=0;scrollPosition=null;onSettled();}
 }
 function follow({snap=false}={}){
  if(closed||!canFollow()){stopScroll();return;}
  const extra=prepare(),max=Math.max(0,root.scrollHeight-root.clientHeight);
  let desired=Math.max(0,max-extra);
  reader.clear();
  const current=live()||[...liveRuns.values()].at(-1),size=root.clientWidth+':'+root.clientHeight+':'+(current?.dataset.work==='true'?current.offsetHeight:'history'),refit=viewport!==size;viewport=size;
  if(refit)stopScroll();
  target=Math.min(max,refit?desired:Math.max(root.scrollTop,target??0,desired));
  // Disabling motion changes how we reach the already resolved target; it
  // must not reverse a stable reading position. Explicit reset still refits.
  if(snap||!motionAllowed(root)){const destination=snap&&!extra?root.scrollHeight:snap?Math.min(max,desired):target;stopScroll();scroll(destination);return;}
  if(!scrollFrame&&Math.abs(target-root.scrollTop)>.25)scrollFrame=win.requestAnimationFrame(tick);
 }
 function animate(node,frames,options={}){
  if(!node)return;const a=animateUI(node,frames,{kind:'move',key:'chat-layout',...options});
  if(a){active.add(node);return a.finished;}
 }
 function reveal(node,before,after){
  let animation=null,stopped=false,resizeFrame=0,resolve;const done=new Promise(finish=>{resolve=finish;}),deadline=win.performance.now()+560,sizes=new Map();
  const stop=()=>{if(stopped)return;stopped=true;if(resizeFrame)win.cancelAnimationFrame(resizeFrame);resizeFrame=0;observer?.disconnect();reveals.delete(node);resolve();};
  const play=(from,to,duration)=>{
   const a=animateUI(node,[{'--chat-row-height':from.height+'px',overflow:'clip',translate:`${from.x-to.x}px ${from.y-to.y}px`},{'--chat-row-height':to.height+'px',overflow:'clip',translate:'none'}],{kind:'move',key:'chat-layout',duration});
   animation=a;if(!a){stop();return;}active.add(node);
   void a.finished.then(()=>{
    if(stopped||animation!==a)return;
    // A font/image/viewport change can precede ResizeObserver delivery in this
    // very frame. Recheck the actual natural row before dropping the clip.
    const natural=rect(node);
    if(motionAllowed(node)&&natural.width&&natural.height&&Math.abs(natural.height-to.height)>.25)play({...natural,height:to.height},natural,160);
    else stop();
   },()=>{if(animation===a)stop();});
  };
  const observer=win.ResizeObserver?new win.ResizeObserver(entries=>{
   let changed=false;
   for(const entry of entries){const box=entry.borderBoxSize?.[0],r=box?{width:box.inlineSize,height:box.blockSize}:rect(entry.target),old=sizes.get(entry.target);
    if(!old||Math.abs(r.width-old.width)>.1||Math.abs(r.height-old.height)>.1){sizes.set(entry.target,r);changed=true;}
   }
   if(!changed||stopped||resizeFrame||!animation||animation.playState!=='running')return;
   // Native resize may deliver sizes with the preceding animation timestamp.
   // Join the next render frame, retaining the old effect until then. Measure
   // and replace it in that same callback so natural height is never painted.
   resizeFrame=win.requestAnimationFrame(()=>{
    resizeFrame=0;if(stopped||!animation||animation.playState!=='running')return;
    const current=rect(node);animation=null;cancelMotion(node,'chat-layout');const natural=rect(node);
    if(!natural.width||!natural.height||!motionAllowed(node)){stop();return;}
    play(current,natural,Math.max(160,deadline-win.performance.now()));follow();
   });
  }):null;
  reveals.set(node,stop);
  // These contents keep their natural size while the outer row is clipped;
  // observing the animated row or stretched main would feed back every frame.
  for(const content of [node.querySelector('.chat-text,#voice'),avatar(node)])if(content&&observer){sizes.set(content,rect(content));observer.observe(content,{box:'border-box'});}
  play(before,after,560);return done;
 }
 return {
  captureIdentity(row){
   if(closed||!reader.active||!motionAllowed(root))return null;
   const ring=rect(avatar(row)),clip=rect(root);
   if(!ring?.width||ring.bottom<=clip.top||ring.top>=clip.bottom)return null;
   return ring;
  },
  moveIdentity(row,origin){
   if(closed||!reader.active||!motionAllowed(root))return;
   const ring=avatar(row),label=name(row);
   stopRows();stopScroll();
   const dest=rect(ring);if(!dest?.width)return;
   const dx=origin.x-dest.x,dy=origin.y-dest.y;
   if(Math.hypot(dx,dy)<1)return;
   // Preserve the current ring and label. Tool output and its controls can
   // already occupy their final locations while the identity moves into place.
   const token=revision;
   for(const node of [ring,label])if(node){
    const move=animate(node,[{translate:dx+'px '+dy+'px'},{translate:'none'}]);
    const finish=()=>{if(token===revision)active.delete(node);};
    move?.then(finish,finish);
   }
  },
  capture(){
   if(!reader.active)return null;
   if(!following()){stopRows();reader.pin();return null;}
   if(closed||!motionAllowed(root))return null;
   const clip=rect(root),snapshot=new Map();
   const current=persistentLive?live():null;
   for(const node of rows()){
    const r=rect(node);
    if(r.width<=0||r.height<=0||r.bottom<=clip.top||r.top>=clip.bottom)continue;
    const position={node,rect:r,avatar:rect(avatar(node)),name:rect(name(node))};
    snapshot.set(key(node),position);
    if(node===current||retainedRun(node))snapshot.set(node,position);
   }
   // Capture an interrupted animation's real position before cancelling it.
   stopRows();return snapshot;
  },
  commit(snapshot,{kind='insert',returningIdentity=null}={}){
   if(!following()){reader.settle();return;}
   if(closed||!snapshot||!motionAllowed(root)){onSettled();return;}
   prepare();const token=++revision,current=live(),pending=[];
   const add=value=>{if(value)pending.push(value);};
   for(const node of rows()){
    const r=rect(node);
    if(!r.width||!r.height)continue;
    const retained=node===current&&persistentLive||retainedRun(node);
    let before=snapshot.get(key(node))||(retained?snapshot.get(node):null);
    if(node===current&&returningIdentity){
     // The live work key can become an archived key in the same paint.
     // Move the answer row as one piece so its name and ring stay aligned.
     const a=rect(avatar(node));
     if(a?.width)before={rect:{x:r.x+returningIdentity.x-a.x,y:r.y+returningIdentity.y-a.y,
       height:before?.node===node?before.rect.height:r.height}};
    }
    if(!before){
     // New content starts locally. Existing user text never fades or scales.
     if(node===current&&!retained&&!node.classList.contains('user')){
      node.dataset.chatMoving='true';marked.add(node);
      const entry=kind==='send'?580:420;
      add(animate(avatar(node),[{transform:'translateY(18px) scale(.76)',opacity:0},{transform:'translateY(3px) scale(.96)',opacity:1,offset:.55},{transform:'none',opacity:1}],{duration:entry}));
      add(animate(name(node),[{transform:'translateY(8px)',opacity:0},{transform:'none',opacity:1}],{duration:360,delay:kind==='send'?180:90,fill:'backwards'}));
      add(animate(node.querySelector('.chat-text,#voice'),[{transform:'translateY(6px)',opacity:0},{transform:'none',opacity:1}],{duration:360,delay:kind==='send'?320:180,fill:'backwards'}));
     }
     else if(node.classList.contains('user'))add(animate(node,[{transform:'translateY(12px)'},{transform:'none'}],{duration:300}));
     continue;
    }
    const dx=before.rect.x-r.x,dy=before.rect.y-r.y;
    if(node.dataset.response==='true'&&node.dataset.work!=='true'&&Math.abs(r.height-before.rect.height)>1){
     // The finished answer becomes natural history. Reveal its real height
     // without scaling text or retaining the work reader's inner scrollbar.
     add(reveal(node,before.rect,r));
    }else if(Math.abs(dx)+Math.abs(dy)>.25)add(animate(node,[{translate:`${dx}px ${dy}px`},{translate:'none'}]));
    // A Brief receives the previous live key. Shrink its actual original
    // identity while leaving text unscaled and the history node in place.
    if(node.dataset.brief==='true'&&before.avatar){
     const ring=avatar(node),a=rect(ring),main=node.querySelector('.chat-main'),n=rect(name(node));
     if(a?.width&&a.height){const x=before.avatar.x-a.x-dx,y=before.avatar.y-a.y-dy;
      add(animate(ring,[{transformOrigin:'0 0',transform:`translate(${x}px,${y}px) scale(${before.avatar.width/a.width},${before.avatar.height/a.height})`},{transformOrigin:'0 0',transform:'none'}],{duration:360}));}
     if(main&&n&&before.name)add(animate(main,[{transform:`translate(${before.name.x-n.x-dx}px,${before.name.y-n.y-dy}px)`},{transform:'none'}],{duration:360}));
    }
   }
   follow({reserve:kind==='send'});
   if(!pending.length){for(const node of marked)delete node.dataset.chatMoving;marked.clear();onSettled();return;}
   void Promise.allSettled(pending).then(()=>{
    if(closed||token!==revision)return;
    for(const node of marked)delete node.dataset.chatMoving;marked.clear();active.clear();
    // Row expansion changes scrollHeight after the initial follow measured it.
    // Reuse the same scroll owner and current reader intent at the natural end;
    // native program chats do not have Home's additional layout observer.
    follow();onSettled();
   });
  },
  follow,liveRuns,suspend:reader.suspend,resume:reader.resume,
  detach(){stopRows();stopScroll();reader.pin();},
  reset(){stopRows();stopScroll();reader.clear();},
  get active(){return active.size>0||!!scrollFrame;},
  close(){if(closed)return;closed=true;reader.close();stopRows();stopScroll();room.remove();},
 };
}

function blocks(root){
 return [...root.querySelectorAll('.chat-text, #voice')].flatMap(n=>n.children.length?[...n.children]:[n]);
}
export function captureChatReading(root){
 // Navigation can fire another layout event after the home surface is hidden.
 // Its zero geometry is not a new reading position.
 if(root.checkVisibility?.({checkVisibilityCSS:true})===false)return null;
 const box=root.getBoundingClientRect();if(box.width<=0||box.height<=0)return null;
 const candidates=blocks(root);
 // Rows are in reading order. Avoid forcing layout on every archived block.
 let lo=0,hi=candidates.length;
 while(lo<hi){
  const i=(lo+hi)>>>1,rect=candidates[i].getBoundingClientRect();
  if(!rect.height){lo=0;break;}
  if(rect.bottom<=box.top+16)lo=i+1;else hi=i;
 }
 let node;
 for(let i=lo;i<candidates.length;i++){
  const n=candidates[i],rect=n.getBoundingClientRect();
  if(rect.top>=box.bottom)break;
  if(!rect.height||rect.bottom<=box.top+16)continue;
  if(rect.top>=box.top+16){node=n;break;}
  node??=n;
 }
 const row=node?.closest?.('.chat-entry,[data-reading-id]');
 const blockIndex=node&&row?blocks(row).indexOf(node):-1;
 return {node,row:row?.dataset.id||row?.dataset.readingId||'',blockIndex,text:node?.textContent?.slice(0,120)||'',offset:node?node.getBoundingClientRect().top-box.top:0,top:root.scrollTop};
}
export function serializeChatReading(anchor){if(!anchor)return null;const {row='',text='',blockIndex=-1,offset=0,top=0}=anchor;return {row,blockIndex,text,offset,top};}
export function restoreChatReading(root,anchor){
 if(!anchor)return;
 let node=anchor.node;
 if(!node?.isConnected||root.contains?.(node)===false||node.checkVisibility?.({checkVisibilityCSS:true})===false){
  const row=anchor.row&&[...root.querySelectorAll('.chat-entry,[data-reading-id]')].find(r=>r.dataset.id===anchor.row||r.dataset.readingId===anchor.row);
  const list=row?blocks(row):anchor.row||!anchor.text?[]:blocks(root);
  const indexed=list[anchor.blockIndex];
  node=indexed&&(!anchor.text||indexed.textContent?.startsWith(anchor.text))?indexed:
    (anchor.text&&list.find(n=>n.textContent?.startsWith(anchor.text)))||indexed;
 }
 const top=node?root.scrollTop+node.getBoundingClientRect().top-root.getBoundingClientRect().top-anchor.offset:anchor.top;
 // An instant scroll to the current offset can cancel a compositor wheel
 // animation before it delivers its first movement. Only correct real drift.
 if(Math.abs(top-root.scrollTop)>.01)root.scrollTo({top,behavior:'instant'});
}
