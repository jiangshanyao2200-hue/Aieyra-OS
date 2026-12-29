// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: chat, native-chat
// Regions: chatLayerPreferences; compactWorkRows; compactLiveRows; ChatLayerState; chatLayerBounds; chatLayerMovePosition; chatCompactTextMetrics; chatCompactPlacement; chatBriefPreviewHeight; setupChatLayer
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/layered-chat.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import * as motion from './motion.mjs';
const {animateUI,motionAllowed}=motion;
import {relocateHalo} from '../../../Halo/runtime/transition.mjs';
import {createFoldedIdentity} from './folded-identity.mjs';
import {paintRoleRing,applyContactEffects} from '../../../../../中枢/UI/role-identity.mjs';
import {createWorkTranscript} from './work-transcript.mjs';
import {setupChatColumn} from './chat-column.mjs';
import {bindEyraGesture} from './eyra-state.mjs';
import {bindChatBottomRoom} from './chat-layout.mjs';
import {summarizeToolTicker} from '../../../../../中枢/UI/chat-tool-stream.mjs';

// The host persists these booleans outside its per-launch Chromium profile.
export function chatLayerPreferences(call){
 const memory=new Map(),positions=new Map(),moves=new Map();
 return {async read(id,fallback){if(!id)return fallback;const version=moves.get(id);try{const value=await call?.({key:id});if(value?.ok!==false){if(value.position&&version===moves.get(id))positions.set(id,value.position);if(typeof value.open==='boolean'){memory.set(id,value.open);return value.open;}}}catch{}return memory.get(id)??fallback;},write(id,open){if(!id)return;memory.set(id,!!open);try{void Promise.resolve(call?.({key:id,open:!!open})).catch(()=>{});}catch{}},position:id=>positions.get(id),move(id,position,{save=true}={}){if(!id)return;positions.set(id,{...position});moves.set(id,(moves.get(id)||0)+1);if(save)try{void Promise.resolve(call?.({key:id,position})).catch(()=>{});}catch{}}};
}

// This is a bounded projection of current work, never another history reader.
// Chain chat -> native-chat: reduce the active generation's visible Brief
// window, retaining semantic rows/identity for the original chat-column.
// Current body is partitioned separately below; this is not another history.
export function compactWorkRows(messages,generation){
 const rows=[];
 const brief=(row,parent)=>({id:row.id,kind:'brief',from:'eyra',role:parent.role,identity:parent.identity,to:parent.to,talk:!!parent.talk,brief:true,text:row.text});
 for(const m of messages||[]){
  if(m.generation!==generation&&m.turnID!==generation||m.from==='user')continue;
  if((m.brief||m.talk)&&m.text)rows.push(brief(m,m));
  else if(m.work?.rounds)rows.push(...m.work.rounds.map(r=>brief({id:r.key,text:r.calls.map(c=>c.text).join(' · ')},m)));
  else if(m.work?.journal)rows.push(...m.work.journal.rows.filter(r=>r.kind==='brief').map(r=>brief(r,m)));
 }
 return [...new Map(rows.filter(r=>r.text?.trim()).map(r=>[r.id,r])).values()].slice(-3).map(r=>({...r,text:r.text.slice(-700)}));
}
export function compactLiveRows(messages,generation){
 const current=(messages||[]).findLast(m=>(m.generation===generation||m.turnID===generation)&&m.from!=='user'&&!m.brief&&(m.work?.journal||m.response&&m.text));
 const rows=current?.work?.journal?.rows|| (current?.text?[{id:current.id,kind:'body',text:current.text}]:[]);
 return rows.filter(r=>['thinking','body'].includes(r.kind)&&r.text?.trim()).slice(-2).map(r=>({id:r.id,kind:r.kind,text:r.text.slice(-1600)}));
}

// Parent and native renderer share this transition protocol. A stale close
// acknowledgement cannot shrink a surface which has already reopened.
export class ChatLayerState {
 constructor(open=true){this.open=open;this.transition=0;this.closing=false;}
 set(open){open=!!open;if(open===this.open)return false;this.open=open;this.closing=!open;this.transition++;return true;}
 settle(token){if(Number(token)!==this.transition||!this.closing)return false;this.closing=false;return true;}
 // A redundant attribute write emits a mutation even when its value is
 // unchanged. It must not schedule a reading restore on each stream update.
 syncFlags(data,enabled){
  if(data.chatLayer!==String(enabled))data.chatLayer=String(enabled);
  if(data.chatExpanded!==String(this.open))data.chatExpanded=String(this.open);
  if(data.chatClosing!==String(this.closing))data.chatClosing=String(this.closing);
 }
 get full(){return this.open||this.closing;}
}
// The saved number is an avatar anchor over the entire usable rectangle.
// Text, live rows and briefs may change sides without moving that anchor.
const unit=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
function area({width,height,left=0,top=0}){
 const x=Math.max(0,Math.min(left,width-1)),y=Math.max(0,Math.min(top,height-1));
 return {x,y,width:Math.max(1,width-x),height:Math.max(1,height-y)};
}
function travel(geometry,full=area(geometry)){
 const outer=Math.max(1,Number(geometry.avatarSize)||110)+48;
 return {x:Math.max(0,full.width-outer),y:Math.max(0,full.height-outer)};
}
export function chatLayerBounds(geometry){
 return geometry.full?area(geometry):chatCompactPlacement(geometry).bounds;
}
export function chatLayerMovePosition(geometry,dx,dy){
 const range=travel(geometry),p=geometry.position;
 return {x:range.x?unit(unit(p?.x)+dx/range.x):unit(p?.x),y:range.y?unit(unit(p?.y??1)+dy/range.y):unit(p?.y??1)};
}

// A compact view changes how much is shown, never the user's font recipe.
// Reserve one complete line of either body or thought after the real identity
// row. Extra room grows around the same avatar anchor, including near the top.
export function chatCompactTextMetrics(style){
 const value=(name,fallback)=>parseFloat(style.getPropertyValue?.(name))||fallback;
 const line=(name,size,fallback)=>{const raw=style.getPropertyValue?.(name)||'',n=parseFloat(raw);return Math.max(size*1.2,Number.isFinite(n)?raw.trim().endsWith('px')?n:size*n:size*fallback);};
 const avatarSize=value('--eyra-avatar',110),body=value('--os-assistant-size',value('--chat-text',16)),thought=value('--os-thinking-size',14);
 const identity=Math.max(value('--chat-name',25)*1.5,value('--os-status-size',14)*1.5);
 const text=Math.max(line('--os-assistant-line',body,value('--chat-leading',1.3)),line('--os-thinking-line',thought,1.6));
 return {avatarSize,contentExtra:Math.max(0,Math.ceil(avatarSize*.2+identity+4+text+2-(avatarSize+16)))};
}
export function chatCompactToolLineMetrics(style={}){
 const value=(name,fallback)=>parseFloat(style?.getPropertyValue?.(name))||fallback;
 const base=Math.max(12,Math.round(value('--os-assistant-size',value('--chat-text',15))*0.78));
 const lineHeight=Math.max(22,Math.ceil(base*1.35+6));
 const gap=4,safeBottom=6;
 return {lineHeight,gap,safeBottom,total:lineHeight+gap+safeBottom};
}
export function chatCompactPlacement(geometry){
 const full=area(geometry),range=travel(geometry,full),{position,details=true}=geometry;
 const left=range.x*unit(position?.x),right=range.x-left,above=range.y*unit(position?.y??1);
 // Only the text column grows. Starting or finishing a tool must never
 // displace the portrait or enlarge the hit target below its lower edge.
 const anchor={x:full.x+left,y:full.y+above,width:full.width-range.x,height:full.height-range.y};
 const flipped=left>right,room=details?Math.min(332,Math.max(left,right)):0;
 const contentExtra=details?Math.min(range.y,Math.max(0,geometry.contentExtra||0)+Math.max(0,geometry.toolLineHeight||0)):0;
 const contentRise=Math.min(contentExtra,above);
 const previewHeight=details?Math.min(Math.max(0,geometry.previewHeight||0),above-contentRise):0;
 const bounds={x:anchor.x-(flipped?room:0),y:anchor.y-contentRise-previewHeight,width:anchor.width+room,height:anchor.height+contentExtra+previewHeight};
 return {anchor,bounds,flipped,room,contentExtra,contentRise,previewHeight};
}
// The expanded native view and its compact successor share the same target.
export function chatMiniPosition({anchor,flipped,room},bounds){
 return {x:anchor.x-bounds.x+16,bottom:bounds.y+bounds.height-anchor.y-anchor.height+16,flipped,room};
}

// Reserve the same recent Brief rows the shared renderer will draw. Native
// bounds may clamp this to the space above the avatar, without moving it.
export function chatBriefPreviewHeight(style,count){
 const value=(name,fallback)=>parseFloat(style.getPropertyValue(name))||fallback;
 return count?Math.ceil(Math.min(3,count)*(Math.max(value('--eyra-avatar',110)*.5,value('--chat-name',25)*1.45+3+(value('--chat-text',16)-1)*1.65*2)+8)+16):0;
}

// Keeps the real nodes, IME, selection, attachments and reading position alive.
// The same control and compositor animation are used by home, programs and Coding.
// Sole expanded/compact geometry owner. Reading/composer layout must settle
// before target measurement; external native surfaces additionally acknowledge
// the matching viewport. Reversal, hidden and close release this same motion,
// rather than restarting a parallel avatar/particle animation in each host.
export function setupChatLayer({nodes,doc=document,container=doc.body,onChange=()=>{},onSettled=()=>{},onBeforeOpen=()=>{},onMove,onHistory,portraitRoot,initialOpen=true,initialIdentity,external=false,deferMotion=false,preference,content,collapsible=true,allowFold=()=>true}={}){
 const win=doc.defaultView,body=doc.body,state=new ChatLayerState(!collapsible||initialOpen),make=(tag,cls)=>{const n=doc.createElement(tag);n.className=cls;return n;};
 const veil=make('div','chat-layer-veil'),fold=make('button','chat-layer-fold ui-icon-button');
 veil.setAttribute('aria-hidden','true');fold.type='button';fold.setAttribute('aria-label','折叠对话');
 fold.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/></svg>';
 const identity=initialIdentity||{role:'matrix',name:'Eyra',avatar:'',ring:'pulse',glyph:''};
 const {mini,avatar,ring,details,summary,name,status,live}=createFoldedIdentity(doc,identity);
 const ticker=make('div','chat-layer-tool-ticker'),tickerLine=make('span','chat-layer-tool-ticker-line'),tickerDot=make('span','chat-layer-tool-ticker-dot'),tickerText=make('span','chat-layer-tool-ticker-text');
 ticker.hidden=true;ticker.setAttribute('role','status');ticker.setAttribute('aria-live','polite');ticker.setAttribute('aria-atomic','true');
 tickerLine.tabIndex=0;tickerDot.setAttribute('aria-hidden','true');
 const tickerCopy=make('span','chat-layer-tool-copy');
 tickerText.append(tickerCopy);tickerLine.append(tickerDot,tickerText);ticker.append(tickerLine);details.append(ticker);
 container.append(veil,fold,mini);
 let feed=null,feedView=null,feedKey='',feedAnimations=[],liveView=null,liveKey='',liveRevision=0,compactActive=false;
 let tickerKey='',tickerScope='',tickerLast=null,tickerAnim,scrollAnim,rollFrame=0;
 function stopRoll(){
  win.cancelAnimationFrame(rollFrame);rollFrame=0;
  scrollAnim?.cancel();scrollAnim=null;
 }
 function followTool(){
  stopRoll();
  if(ticker.hidden||!motionAllowed(doc)||doc.hidden||body.dataset.visible==='false')return;
  rollFrame=win.requestAnimationFrame(()=>{
   rollFrame=0;
   if(ticker.hidden||!tickerText.clientWidth||!motionAllowed(doc))return;
   const dx=tickerCopy.scrollWidth-tickerText.clientWidth;
   if(dx<=2)return;
   const end='translate3d('+(-dx)+'px,0,0)';
   scrollAnim=animateUI(tickerCopy,[{transform:'none',offset:0},{transform:end,offset:.8},{transform:end}],
    {duration:Math.min(13000,1500+dx*20),delay:820,easing:'linear',fill:'forwards',key:'tool-scroll'});
  });
 }
 const tickerObserver=typeof win.ResizeObserver==='function'?new win.ResizeObserver(followTool):null;
 tickerObserver?.observe(tickerText);
 function hideTicker(){
  stopRoll();tickerAnim?.cancel();tickerAnim=null;
  ticker.hidden=true;delete ticker.dataset.state;tickerKey='';tickerLast=null;
  tickerCopy.textContent='';tickerLine.removeAttribute('title');tickerLine.removeAttribute('aria-label');
 }
 function paintTicker(tools=[],workScope=scope,active=compactActive,projected){
  if(workScope!==tickerScope){tickerScope=workScope;hideTicker();}
  const next=active?(projected||summarizeToolTicker(tools)):null;
  if(!next){if(tickerLast)hideTicker();return;}
  const visible=!state.open&&enabled&&!mini.dataset.flight;
  ticker.hidden=!visible;
  if(tickerKey===next.key)return;
  tickerAnim?.cancel();stopRoll();
  const advance=tickerLast?.id!==next.id;
  tickerLast=next;tickerKey=next.key;ticker.dataset.state=next.state;
  tickerCopy.textContent=(next.fullText||next.text).slice(0,220);
  tickerLine.removeAttribute('title');tickerLine.setAttribute('aria-label',next.fullText);
  if(visible&&advance&&motionAllowed(doc)&&!doc.hidden&&body.dataset.visible!=='false'){
   tickerAnim=animateUI(tickerLine,[{transform:'translateY(85%)',opacity:0},{transform:'none',opacity:1}],
    {duration:215,easing:'cubic-bezier(.2,.84,.24,1)',key:'tool-ticker'});
  }
  followTool();
 }
 const paintLive=(rows=[],workScope=scope)=>{
  live.hidden=!compactActive||!rows.length;
  if(live.hidden){liveView?.visibility(false);return;}
  if(!liveView){liveView=createWorkTranscript(live,{wholeLines:true});live.removeAttribute?.('tabindex');}
  liveView.visibility(!state.open&&enabled);
  const next=JSON.stringify([workScope,rows]);if(next===liveKey)return;liveKey=next;const key='compact-live:'+workScope;
  liveView.update({key,phase:rows.at(-1)?.kind||'waiting',journal:{key,revision:++liveRevision,rows}});
 };
 const paintFeed=(rows=[],workScope=scope)=>{
  if(!rows.length){if(feed)feed.hidden=true;feedView?.clear();feedKey='';return;}
  if(!feed){feed=make('div','chat-layer-feed shared-chat-messages');mini.append(feed);observer.observe(feed);feedView=setupChatColumn(feed,{getProfile:()=>({}),compact:true});}
  feed.hidden=false;feedView.visibility(!state.open&&enabled);
  const entries=rows.map(r=>({...r,from:'eyra',brief:true,identity:r.identity||currentIdentity,role:r.role||r.identity?.role||currentIdentity.role}));
  const next=JSON.stringify([workScope,entries]),structure=entries.map(r=>r.id).join('|');if(next===feedKey)return;
  const old=new Map(structure!==feed.dataset.structure?[...feed.children].map(n=>[n.dataset.id,n.getBoundingClientRect().top]):[]);
  feedKey=next;feed.dataset.structure=structure;feedView.paint(entries,{motion:false});
  if(old.size&&motionAllowed(doc)){for(const a of feedAnimations)a.cancel();feedAnimations=[];for(const node of feed.children){const previous=old.get(node.dataset.id),dy=previous===undefined?10:previous-node.getBoundingClientRect().top;const a=animateUI(node,[{transform:`translateY(${dy}px)`,opacity:previous===undefined?0:1},{transform:'none',opacity:1}],{key:'compact-work'});if(a)feedAnimations.push(a);}}
 };
 const reading=content||doc.getElementById('conversation')||doc.getElementById('chat-scroll')||doc.querySelector('.program-recent'),composer=doc.getElementById('bottom-bar');
 const hadViewport=reading?.classList.contains('chat-viewport');
 reading?.classList.add('layered-chat-content','chat-viewport');composer?.classList.add('layered-chat-composer');
 if(reading?.id==='chat-scroll')bindChatBottomRoom(doc);
 // Keep changing footer geometry on the reading surface. Writing an inherited
 // property on body invalidates every unrelated tool, rail and observer too.
 const stage=doc.getElementById('stage');
 const layoutRoots=[reading,stage,veil].filter(Boolean);
 const previousHeights=new Map(layoutRoots.map(node=>[node,node.style.getPropertyValue?.('--layer-input-height')||'']));
 const reserveFoldedRoom=()=>{
  if(mini.hidden||!(stage?.classList.contains('recent-projections')||stage?.classList.contains('coding-flow')))return;
  const area=stage.getBoundingClientRect(),anchor=mini.getBoundingClientRect();
  if(!area.height||!anchor.height)return;
  const rects=[anchor];
  for(const part of [details,feed,ticker])if(part&&!part.hidden)rects.push(part.getBoundingClientRect());
  const above=Math.min(...rects.map(r=>r.top))-area.top,below=area.bottom-Math.max(...rects.map(r=>r.bottom));
  const edge=above>=below?'bottom':'top',room=Math.ceil(area.height-Math.max(above,below)+8)+'px';
  if(stage.dataset.compactEdge!==edge)stage.dataset.compactEdge=edge;
  if(stage.style.getPropertyValue('--compact-projection-room')!==room)stage.style.setProperty('--compact-projection-room',room);
 };
 const measure=()=>{const height=composer&&!composer.hidden?composer.getBoundingClientRect().height:0,value=height+'px';for(const node of layoutRoots)if(node.style.getPropertyValue?.('--layer-input-height')!==value)node.style.setProperty('--layer-input-height',value);reserveFoldedRoom();};
 // The reader and its children are observed too. Do not resize them inside
 // the same ResizeObserver delivery that reports a composer change.
 let measureFrame=0;
 const observer=new win.ResizeObserver(()=>{
  if(!measureFrame)measureFrame=win.requestAnimationFrame(()=>{measureFrame=0;if(!closed)measure();});
 });
 if(composer)observer.observe(composer);observer.observe(mini);observer.observe(details);measure();
 const surfaces=[veil,...nodes,fold];for(const node of surfaces)node.classList.add('chat-layer-surface');
 let enabled=true,closed=false,animations=[],savedFocus=null,currentIdentity=identity,animationRun=0,scope='',preferenceVersion=0,unboundChoice=false,pendingMotion=null,relocation=null,hiddenSource=null,presentationFrame=0;const preferences=chatLayerPreferences(preference);
 const transitionState=value=>{mini.dataset.motion=value;body.dataset.chatTransition=value;};transitionState('idle');
 function controls(){state.syncFlags(body.dataset,enabled);mini.hidden=!enabled||(state.open&&!mini.dataset.flight);details.hidden=!compactActive;if(!enabled||state.open||mini.dataset.flight)ticker.hidden=true;else if(tickerLast&&tickerKey)ticker.hidden=false;fold.hidden=!enabled||!collapsible||!allowFold();veil.hidden=!enabled;for(const node of surfaces)node.inert=enabled&&!state.open;avatar.setAttribute('aria-expanded',String(state.open));feedView?.visibility(enabled&&!state.open&&compactActive);liveView?.visibility(enabled&&!state.open&&compactActive);}
 function maskPortrait(row){
  if(hiddenSource){hiddenSource.node.style.visibility=hiddenSource.visibility;hiddenSource=null;}
  if(row?.isConnected&&row!==ring){hiddenSource={node:row,visibility:row.style.visibility};row.style.visibility='hidden';}
 }
 function cancelTransition(){
  win.cancelAnimationFrame(presentationFrame);presentationFrame=0;
  for(const a of animations)a.cancel();
  animations=[];relocation?.();relocation=null;
  if(mini.dataset.flight){delete mini.dataset.flight;mini.hidden=!enabled||state.open;mini.inert=false;}
  maskPortrait(null);
 }
 function finish(token,run){if(closed||token!==state.transition||run!==animationRun)return;state.settle(token);state.syncFlags(body.dataset,enabled);transitionState('idle');cancelTransition();onSettled(token);}
 const fullRing=()=>{
  const candidates=reading?.querySelectorAll?.('.chat-entry.eyra:not(.brief) .role-ring, .program-empty-identity:not([hidden]) > .role-ring, #eyra-trigger > .role-ring, #eyra-trigger')||[];
  return [...candidates].findLast(n=>n.getBoundingClientRect().width>0&&(!n.checkVisibility||n.checkVisibility({checkVisibilityCSS:true})))||null;
 };
 function playPresented({empty=false}={}){
  const pending=pendingMotion;if(!pending||closed||!enabled||deferMotion&&(body.dataset.frameReady!=='true'||body.dataset.portalPresented!=='true'))return;
  // A composer can become visible before its ResizeObserver is delivered.
  // Resolve its real occupied height before measuring the bottom-aligned row.
  if(!state.open)applyPosition();
  measure();
  // Restore the retained reading position after the real composer reserve is
  // applied, while no relocated avatar can inflate its scroll range yet.
  if(state.open)onBeforeOpen();
  const {token,run,start,source}=pending;if(token!==state.transition||run!==animationRun)return;
  let from=pending.from;
  // A native opening replaces the compact viewport. Its new mini position
  // cannot be measured in the retiring viewport, even if that old rect is
  // nonzero. Measure both endpoints here, after the real viewport is ready.
  // Temporarily laying out the hidden mini is synchronous and never painted.
  if(pending.measureSource){const hidden=mini.hidden;mini.hidden=false;try{from=source.getBoundingClientRect();}finally{mini.hidden=hidden;}}
  const target=state.open?fullRing():ring,to=target?.getBoundingClientRect();
  // Program history is read asynchronously. Keep the one transition until its
  // real retained avatar exists, rather than silently dropping the first entry.
  if(!empty&&state.open&&motionAllowed(doc)&&source&&from?.width&&!to?.width){
   // The viewport is confirmed, only the first history page is outstanding.
   // Keep this same portrait visible and inert until its destination exists.
   if(deferMotion&&source===ring){mini.dataset.flight='holding';mini.hidden=false;mini.inert=true;}
   return;
  }
  pendingMotion=null;transitionState('playing');
  if(motionAllowed(doc)){
   const surfaceDur=state.open?260:220,surfaceEase='cubic-bezier(.2,.84,.24,1)';
   for(let i=0;i<surfaces.length;i++){
    const isContent=surfaces[i]===composer;
    const frames=state.open
     ?(isContent?[{opacity:Number(start[i])||0,transform:'translateY(14px) scale(.99)'},{opacity:1,transform:'none'}]:[{opacity:Number(start[i])||0},{opacity:1}])
     :(isContent?[{opacity:Number(start[i]),transform:'none'},{opacity:0,transform:'translateY(10px) scale(.992)'}]:[{opacity:Number(start[i])},{opacity:0}]);
    if(body.dataset.programPage==='workspace'){
     const edge=state.open?0:1;
     frames[edge].clipPath='inset(0 100% 0 0)';
     frames[1-edge].clipPath='inset(0 0 0 0)';
     frames[edge].transform='none';
    }
    const a=animateUI(surfaces[i],frames,{duration:surfaceDur,easing:surfaceEase,key:'chat-layer',fill:'both'});
    if(a)animations.push(a);
   }
   if(source&&from?.width&&to?.width){
    // Move the compact portrait both ways, outside the scrolling reader's
    // clip. Keep the real row in layout so its final centre stays fixed.
    // On reversal the source is already the moving mini. The restored
    // reader still owns a second portrait at the opposite endpoint.
    const row=state.open?target:source===ring?fullRing():source;
    maskPortrait(row);
    mini.dataset.flight='true';mini.hidden=false;mini.inert=state.open;
    applyPosition();
    relocation=relocateHalo(ring,from,to,{motion,anchor:ring.getBoundingClientRect(),duration:320,ringDuration:100});
   }
  }
  const waits=[...animations.map(a=>a.finished),relocation?.finished].filter(Boolean);
  if(waits.length)void Promise.allSettled(waits).then(()=>finish(token,run));else finish(token,run);
 }
 function presented(options={}){
  if(closed||!enabled)return;
  // A first reply can replace the empty row mid-flight. Transfer the mask
  // in this same paint, preserving earlier visible history and the flight.
  if(relocation&&(!hiddenSource?.node.isConnected||hiddenSource.node.closest?.('[hidden]')))maskPortrait(fullRing());
  if(!pendingMotion)return;
  pendingMotion.empty=options.empty??pendingMotion.empty??false;
  if(!deferMotion){playPresented(pendingMotion);return;}
  // History callbacks may fire inside the incoming paint, before its editor
  // and profile are applied. Join the next layout once, without a polling loop.
  if(!presentationFrame)presentationFrame=win.requestAnimationFrame(()=>{presentationFrame=0;playPresented(pendingMotion||{});});
 }
 function suspend(){const closing=state.closing;pendingMotion=null;transitionState('idle');animationRun++;cancelTransition();tickerAnim?.cancel?.();tickerAnim=null;feedView?.visibility(false);liveView?.visibility(false);if(closing){state.settle(state.transition);controls();onSettled(state.transition);}}
 const stopMotion=motion.observeMotion(doc,allowed=>{if(!allowed)suspend();});
 function set(open,{animate=true,token,notify=true,reset=false}={}){
  if(closed||!collapsible)return;
  // A reversal can arrive before the next native presentation. Carry the
  // measured flight forward across that gap, not a hidden mini or a new row.
  // A keyboard open goes straight to focus. Sampling the avatar or opacity
  // here would force layout once before, and again after, revealing the editor.
  const moving=animate&&enabled&&state.open!==!!open,previous=moving&&!reset?pendingMotion:null;
  const source=moving?(state.open&&!relocation&&!previous?fullRing():ring):null;
  const from=previous?.from?.width?previous.from:source?.getBoundingClientRect?.();
  const measureSource=deferMotion&&source===ring&&!relocation&&(!previous||previous.measureSource);
  const changed=state.set(open);if(token!==undefined)state.transition=token;
  if(state.open||reset)releaseDrag();
  if(reset){animationRun++;pendingMotion=null;transitionState('idle');cancelTransition();savedFocus=null;state.closing=false;}
  if(!changed){controls();if(reset)onSettled(state.transition);return;}
  const hadChatFocus=surfaces.some(n=>n.contains(doc.activeElement));
  if(!state.open&&hadChatFocus)savedFocus=doc.activeElement;
  // Sample before cancelling so an immediate reversal starts at the visible frame.
  const start=moving?surfaces.map(n=>win.getComputedStyle(n).opacity):null;
  cancelTransition();controls();
  const own=state.transition,run=++animationRun;
  pendingMotion=moving?{token:own,run,start,source,from,measureSource}:null;transitionState(pendingMotion?'waiting':'idle');
  if(notify){preferenceVersion++;if(!scope)unboundChoice=true;preferences.write(scope,state.open);onChange(state.open,own);}
  if(pendingMotion){if(!deferMotion)presented();}else finish(own,run);
  // Dock actions retain keyboard ownership even when the same button is
  // pressed twice before the first animation frame. A chat-local reopen
  // can still restore its editor or its fold control.
  const fromDock=doc.activeElement?.closest?.('#desktop-dock');
  if(fromDock)return;
  if(state.open&&savedFocus?.isConnected){
   const target=savedFocus,sourceFocus=doc.activeElement;
   win.requestAnimationFrame(()=>{if(run===animationRun&&state.open&&enabled&&target.isConnected&&doc.activeElement===sourceFocus)target.focus({preventScroll:true});});
  }
  else if(!state.open&&enabled&&(!reset||hadChatFocus))avatar.focus({preventScroll:true});
 }
 const request=open=>{
  if(!collapsible||!enabled||!open&&!allowFold())return;
  if(external)onChange(open,state.transition+1);else set(open);
 };
 let drag=null,dragFrame=0,suppressClick=false;
 // Only a native overlay moves its own viewport under the pointer. In the
 // main renderer client coordinates already have the correct DPI and zoom.
 const pointer=e=>onMove?{x:e.screenX,y:e.screenY}:{x:e.clientX,y:e.clientY};
 const localGeometry=()=>{
  const r=container===body?{width:win.innerWidth,height:win.innerHeight}:container.getBoundingClientRect();
  const size=avatar.offsetWidth?avatar.offsetWidth-16:parseFloat(win.getComputedStyle(body).getPropertyValue?.('--eyra-avatar'))||110;
  const toolMetrics=chatCompactToolLineMetrics(win.getComputedStyle(body));
  return {width:r.width,height:r.height,avatarSize:size,position:preferences.position(scope),details:compactActive||!ticker.hidden,toolLineHeight:(compactActive||!ticker.hidden)&&tickerLast?toolMetrics.total:0};
 };
 function alignText(p){
  const side=p.flipped?'left':'right';
  if(mini.dataset.captionSide!==side)mini.dataset.captionSide=side;
  const room=Math.max(0,Math.floor(p.room||0))+'px';
  if(mini.style.getPropertyValue('--caption-room')!==room)mini.style.setProperty('--caption-room',room);
 }
 let renderedOffset='';
 function positionLocal(geometry){
  const {anchor,flipped,room}=chatCompactPlacement(geometry);
  const x=Math.round(anchor.x*100)/100,y=Math.round((anchor.y+anchor.height-geometry.height)*100)/100;
  const transform='translate3d('+x+'px,'+y+'px,0)';
  if(renderedOffset!==transform){
   mini.style.transform=transform;renderedOffset=transform;
   if(!drag&&container.id==='screen')doc.dispatchEvent(new win.Event('workspace-portrait-settled'));
  }
  if(geometry.details)alignText({flipped,room});
 }
 function applyPosition(){
  if(closed||drag||onMove||!enabled||mini.hidden)return;
  positionLocal(localGeometry());reserveFoldedRoom();
 }
 function moved(){
  dragFrame=0;
  if(!drag?.active)return;
  const dx=(drag.x-drag.startX)/drag.scale,dy=(drag.y-drag.startY)/drag.scale;
  if(onMove){onMove({dx,dy,done:false});return;}
  const position=chatLayerMovePosition(drag.geometry,dx,dy);
  // This is the only hot-path write while idle. No preference broadcasts,
  // viewport reads, or left/bottom layout changes during the gesture.
  positionLocal({...drag.geometry,details:compactActive,position});
 }
 function releaseDrag(){
  const current=drag;if(!current)return;
  drag=null;win.cancelAnimationFrame(dragFrame);dragFrame=0;
  if(current.active){
   preferenceVersion++;suppressClick=true;delete mini.dataset.dragging;
   if(onMove)onMove({dx:(current.x-current.startX)/current.scale,dy:(current.y-current.startY)/current.scale,done:true});
   else {
    const position=chatLayerMovePosition(current.geometry,current.x-current.startX,current.y-current.startY);
    preferences.move(scope,position);positionLocal({...current.geometry,details:compactActive,position});
    if(!closed&&enabled)win.requestAnimationFrame(applyPosition);
   }
  }
  if(current.capture.hasPointerCapture?.(current.id))current.capture.releasePointerCapture(current.id);
 }
 const down=e=>{
  if(drag||e.button!==0||e.isPrimary===false||state.open||!enabled||e.target.closest?.('.chat-layer-feed, .chat-layer-live, .chat-layer-tool-ticker'))return;
  const {x,y}=pointer(e),capture=avatar.contains(e.target)?avatar:mini;
  suppressClick=false;
  drag={id:e.pointerId,startX:x,startY:y,x,y,capture,scale:onMove?(Number(mini.dataset.surfaceScale)||1):1,geometry:onMove?null:localGeometry(),active:false};
  capture.setPointerCapture?.(e.pointerId);
 };
 const move=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  Object.assign(drag,pointer(e));
  if(!drag.active){
   if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)<4)return;
   mini.dataset.dragging='true';drag.active=true;
  }
  e.preventDefault();if(!dragFrame)dragFrame=win.requestAnimationFrame(moved);
 };
 const up=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(e.type==='pointerup'&&drag.active)Object.assign(drag,pointer(e));
  releaseDrag();
 };
 // Portrait images otherwise start a native file drag, which cancels our pointer after the first movement.
 avatar.addEventListener('dragstart',event=>event.preventDefault());
 mini.addEventListener('pointerdown',down);mini.addEventListener('pointermove',move);mini.addEventListener('pointerup',up);mini.addEventListener('pointercancel',up);mini.addEventListener('lostpointercapture',up);
 let regionFrame=0;
 const schedulePosition=()=>{
  if(closed||drag||onMove||!enabled||mini.hidden||regionFrame)return;
  if(typeof win.requestAnimationFrame==='function'){
   regionFrame=win.requestAnimationFrame(()=>{regionFrame=0;applyPosition();});
  }else applyPosition();
 };
 const regionObserver=onMove?null:new win.ResizeObserver(schedulePosition);
 regionObserver?.observe(container);regionObserver?.observe(avatar);
 win.addEventListener?.('resize',schedulePosition);
 fold.onclick=()=>request(false);
 const ignoreDragClick=()=>{const ignore=suppressClick;suppressClick=false;return ignore;};
 // Native portals may change the window under the mouse. Local layers retain
 // both endpoints, so the history gesture can undo its first click in place.
 function previewInput(open){
  if(external)return undefined;
  return event=>{
   const previous=state.open,owner=scope,role=event.target.closest?.('.role-ring')?.dataset.role||currentIdentity.role;
   set(open);
   const token=state.transition;
   return {
    current:()=>!closed&&enabled&&!doc.hidden&&owner===scope&&token===state.transition,
    history(){set(previous,{animate:false});onHistory(event,role);}
   };
  };
 }
 const unbindAvatar=onHistory?bindEyraGesture(avatar,{input:()=>request(true),previewInput:previewInput(true),history:onHistory,ignoreClick:ignoreDragClick},win):null;
 const unbindPortrait=onHistory&&portraitRoot?bindEyraGesture(portraitRoot,{
  accept:e=>enabled&&state.open&&portraitRoot.contains(e.target)&&!!e.target.closest?.('.role-ring')&&!e.target.closest('button:not(.role-ring),.chat-entry.user'),
  input:()=>request(false),
  history:onHistory
 },win):null;
 if(!onHistory)avatar.onclick=e=>{if(ignoreDragClick()){e?.preventDefault();return;}request(true);};
 controls();
 return {set,presented,suspend,scope(id){
  if(!collapsible||!id||scope===id)return;
  releaseDrag();
  const adopt=!scope&&unboundChoice;scope=id;const own=++preferenceVersion;
  mini.style.left='';mini.style.top='';mini.style.bottom='';renderedOffset='';mini.style.transform='';applyPosition();
  // Initial binding may arrive after a user's click. Preserve and save that
  // choice for this first scope; a real session switch still loads its own state.
  if(adopt){unboundChoice=false;preferences.write(id,state.open);return;}
  set(initialOpen,{animate:false,notify:false,reset:true});
  void preferences.read(id,initialOpen).then(open=>{if(!closed&&own===preferenceVersion&&scope===id){if(!drag&&allowFold()){set(open,{animate:false,notify:false,reset:true});applyPosition();}}});
 },toggleFromTab(){
  if(!collapsible||!allowFold())return;
  request(!state.open);
 },toggle:()=>request(!state.open),get expanded(){return state.open;},enable(value){enabled=!!value;if(!enabled){releaseDrag();suspend();}controls();},
  get position(){return preferences.position(scope);},move(position,options){preferences.move(scope,position,options);applyPosition();},
  update({identity=currentIdentity,state:phase='idle',toolEffect='generic',recent=null,label='',active=false,rows=[],liveRows=[],compactTools=[],compactTicker,workScope=scope,surfaceScale=1,miniPosition,previewHeight,contentExtra,contentRise}={}){
  if(!collapsible)return;
   const toolMetrics=chatCompactToolLineMetrics(win.getComputedStyle(body));
   if(!active)contentExtra=contentRise=0;
   else if(!Number.isFinite(contentExtra)||!Number.isFinite(contentRise)){const geometry={...localGeometry(),...chatCompactTextMetrics(win.getComputedStyle(body)),toolLineHeight:compactTicker||compactTools?.length?toolMetrics.total:0};({contentExtra,contentRise}=chatCompactPlacement(geometry));}
   currentIdentity=identity;compactActive=!!active;applyContactEffects(mini,identity?.effects);
   // Stopping the work transcript must not reset a pending decision or an
   // error to idle. The shared Halo can show these without enlarging the view.
   const ringPhase=compactActive||phase==='waiting_user'||phase==='error'?phase:'idle';
   paintRoleRing(ring,identity,ringPhase,doc,{toolEffect,recent:compactActive?recent:null,live:true});
   if(name.textContent!==identity.name)name.textContent=identity.name;if(status.textContent!==label)status.textContent=label;status.hidden=!compactActive||!label;mini.dataset.active=String(compactActive);mini.dataset.surfaceScale=String(surfaceScale);
   mini.style.setProperty('--chat-tool-ticker-height',toolMetrics.lineHeight+'px');
   mini.style.setProperty('--chat-tool-ticker-gap',toolMetrics.gap+'px');
   for(const [key,value]of [['--chat-compact-extra',contentExtra],['--chat-compact-rise',contentRise]])if(mini.style.getPropertyValue?.(key)!==value+'px')mini.style.setProperty(key,value+'px');
   if(Number.isFinite(previewHeight))mini.style.setProperty('--chat-brief-preview-height',Math.max(0,previewHeight-16)+'px');if(miniPosition){alignText(miniPosition);mini.style.left=miniPosition.x+'px';mini.style.bottom=miniPosition.bottom+'px';mini.style.top='auto';}paintFeed(compactActive?rows:[],workScope);paintLive(compactActive?liveRows:[],workScope);paintTicker(compactTools,workScope,compactActive,compactTicker);controls();if(!onMove&&(compactActive||!ticker.hidden))applyPosition();avatar.setAttribute('aria-label','展开 '+identity.name+' 的对话');
  },
  close(){closed=true;tickerObserver?.disconnect();hideTicker();win.cancelAnimationFrame(measureFrame);if(regionFrame){win.cancelAnimationFrame?.(regionFrame);regionFrame=0;}unbindAvatar?.();unbindPortrait?.();pendingMotion=null;cancelTransition();stopMotion?.();observer.disconnect();regionObserver?.disconnect();win.removeEventListener?.('resize',schedulePosition);win.cancelAnimationFrame(dragFrame);drag=null;for(const a of feedAnimations)a.cancel();feedView?.close();liveView?.close();for(const [node,previous]of previousHeights){if(previous)node.style.setProperty('--layer-input-height',previous);else node.style.removeProperty?.('--layer-input-height');}reading?.classList.remove('layered-chat-content');if(!hadViewport)reading?.classList.remove('chat-viewport');composer?.classList.remove('layered-chat-composer');for(const n of surfaces){n.classList.remove('chat-layer-surface');n.inert=false;}veil.remove();fold.remove();mini.remove();delete body.dataset.chatLayer;delete body.dataset.chatExpanded;delete body.dataset.chatClosing;delete body.dataset.chatTransition;}
 };
}
