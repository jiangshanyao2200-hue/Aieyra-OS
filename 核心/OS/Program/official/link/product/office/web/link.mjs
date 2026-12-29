import {createCanvasUpdate} from './canvas-update.mjs';
import {createLinoSteps} from './lino-steps.mjs';
import {showPair,setupPairDetail} from './partners.mjs';
import {setupProjectBoard,officeViewDenied} from './project-board.mjs';
import {pairEvents} from './station-priority.mjs';
import {createStationNote, createBriefLines, deskBrief, stationGlance, stationNoteData} from './station-glance.mjs';
import {clearSpeech, setSpeechVisible, positionSpeech, presentSpeech, speechOffice, refreshSpeech} from './station-speech.mjs';
import {clearDeliveries, positionDeliveries, refreshDeliveries, pauseDeliveries, restoreDeliveryCaption} from './delivery-activity.mjs';
import {createStationElement, appearanceOf, deskArt, groupDeskArt, pixelImage} from './desk-art.mjs';
import {stationColor, deviceKind} from './station-status.mjs';
import {createStationProof} from './station-proof.mjs';
import {stationScope,stationSlots,applyStationOrder,stationMap, layout, createDeskRouter, stationRoutes, deskGroups, groupStatus, groupGrid, teamFootprint, officeViewport, overviewLevels} from './station-map.mjs';
import {simulation, fullTeam, demoUtterance} from './simulation.mjs';
import {setupAccessCopy} from './access-guide.mjs';
import {bindCloudOffice} from './cloud-office.mjs';
import {bindGrowthOffice} from './growth-office.mjs';
import {createRoleRing,paintRoleRing} from './role-identity.mjs';
import {bindCanvasPan, createCanvasCamera, createCanvasToolbar, createLevelReveal, frameBounds, levelAt, wheelPixels} from './infinite-canvas.mjs';
import {setControlIcon} from './interaction.mjs';
import {mountWallpaper} from './program-wallpaper.mjs';
import {applyAppearance} from './Theme/runtime/appearance.mjs';

const $ = id => document.getElementById(id);
// AI-NODE: link.canvas | Link 实时工位 | #canvas | link.team, link.focus, link.reading, link.arrival, link.program-chat, link.zoom
// AI-CHAIN: link.canvas -> lib.canvas | 工位呈现实时公开简报，悬停不改变镜头 | link | link.entry, link.focus
const canvas = $('canvas'), surface = $('surface'), d3 = window.d3;
const popup=$('station-note');
const briefs=createBriefLines();
const world = $('world');
world.style.setProperty('--team-width',teamFootprint.width+'px');
world.style.setProperty('--team-height',teamFootprint.height+'px');
const corner={width:224,height:64,panels:[$('station-board')]};
const wallpaper=mountWallpaper({api:window.linkDesktop,kind:'link',native:true,corner});
const unbindAppearance = window.linkDesktop?.onAppearance?.(value => {
  if (value?.settings && value.fields) applyAppearance(document.body,value.settings,value.fields);
});
window.addEventListener('pagehide',()=>unbindAppearance?.(),{once:true});
const zoomTools=document.querySelector('.zoom-tools');
// Only standalone pages need a fallback. Two timers writing the same
// visibility state made the left end of the project toolbar unreliable.
if(!wallpaper){
  const boardPop = $('station-board');
  let cornerTimer = 0, cornerHover = false;
  const popoverOpen = () => Boolean(boardPop?.matches(':popover-open'));
  const showCorner = () => {
    clearTimeout(cornerTimer);
    zoomTools.dataset.corner = 'shown';
  };
  const hideCorner = (ms = 240) => {
    clearTimeout(cornerTimer);
    if (cornerHover || popoverOpen() || zoomTools.contains(document.activeElement)) return;
    cornerTimer = setTimeout(() => {
      if (cornerHover || popoverOpen() || zoomTools.contains(document.activeElement)) return;
      zoomTools.dataset.corner = 'idle';
    }, ms);
  };
  zoomTools.dataset.corner = 'idle';
  const senseCorner = event => {
    if (event.buttons && event.type !== 'pointerdown') return;
    const dx = window.innerWidth - event.clientX;
    const dy = window.innerHeight - event.clientY;
    const inBar = dx <= corner.width + 14 && dy <= corner.height + 14;
    const inPop = Boolean(boardPop?.contains(event.target));
    const hit = inBar || inPop || zoomTools.contains(event.target);
    if (hit && !cornerHover) { cornerHover = true; showCorner(); }
    else if (!hit && cornerHover) { cornerHover = false; hideCorner(); }
  };
  document.addEventListener('pointermove', senseCorner, {passive: true, capture: true});
  document.addEventListener('pointerdown', senseCorner, {passive: true, capture: true});
  document.addEventListener('focusin', event => { if (zoomTools.contains(event.target)) showCorner(); });
  document.addEventListener('focusout', () => queueMicrotask(() => { if (!zoomTools.contains(document.activeElement)) hideCorner(); }));
  boardPop?.addEventListener('toggle',()=>{if(popoverOpen())showCorner();else hideCorner(180);});
  document.documentElement.addEventListener('pointerleave', () => { cornerHover = false; hideCorner(); });
}
const glance=seat=>stationGlance(seat.operator||seat,demo||online);
const note=createStationNote(surface,popup,seat=>{
  const data=stationNoteData(seat,demo||online,seat.rows?groupStatus(seat):stationStatus(seat));
  const links=scopeLinks.get(seat.id);
  if(links?.length && !seat.rows && !seat.team){
    const rows=links.slice(0,3).map(edge=>{
      const desk=seatNode(edge.a===seat.id?edge.b:edge.a)?.__data__;
      const peer=desk?.occupantName||desk?.name||'项目工位';
      const path=edge.paths[0], file=path==='*'?'整个项目':path.length>48?'…'+path.slice(-47):path;
      return '与 '+peer+' 范围相交 · '+file+(edge.paths.length>1?' 等 '+edge.paths.length+' 项':'');
    });
    data.facts=[...rows,...(links.length>3?['其余 '+(links.length-3)+' 席见协作收件箱']:[]),...(data.facts||[data.channel])];
  }
  return data;
});
if (!window.linkDesktop?.osSeats) bindCloudOffice(window.linkDesktop);
const publicArea=$('growth-office');
let publicBounds=null,publicFrame=0;
const publicOffice=bindGrowthOffice(window.linkDesktop,document,{
 createRoleRing,paintRoleRing,briefs,
 overviewChanged(){if(overview&&map)drawGroups();},
 viewport:()=>layoutViewport||{width:surface.clientWidth-28,height:surface.clientHeight-130},
 closeStation:()=>pairs.close(true),refreshStation:()=>pairs.refresh(),resized(){
   // A login, a resized page and an incoming roster may land in one frame.
   // Measuring the public office inside draw never posts another resize.
   if(publicFrame)return;
   publicFrame=requestAnimationFrame(()=>{
     publicFrame=0;
     if(map)draw(undefined,undefined,false);
   });
 }
});
const documentRelease = document.documentElement.dataset.release;
const documentRevision = document.documentElement.dataset.canvasRevision || '';
const viewKey = 'link.canvas.view';
function readSavedView() {
  for(const storage of [sessionStorage,localStorage]){
    try{
      const value=storage.getItem(viewKey);
      if(value)return JSON.parse(value);
    }catch{try{storage.removeItem(viewKey);}catch{}}
  }
  return null;
}
const savedView = readSavedView();
sessionStorage.removeItem(viewKey);
let live = {seats:[], tasks:[], projects:[], governance:[],fixed_stations:[]}, online = false, first = true;
let demo = false, playing = true, step = 1, count = fullTeam;
let follow=true,map,positions=new Map(),zones=[];
let regions=[], overview=false, depth=2, clusterPose=null, mapCenter={x:0,y:0};
let ordering = new Map((savedView?.order || []).map(([key,order,weights])=>[key,{order,weights:new Map(weights)}]));
let layoutBasis='', pendingResize=false, layoutViewport;
const projectLayout='collaboration',scopeLinks=new Map();
surface.dataset.projectLayout=projectLayout;
let inFlight = false, nextFrame = 0;
let utterances=[], utteranceIndex=0, nextSpeech=0, lastFit='';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 720px)');
const demoContacts = new Map();

const stationLabels = {working:'工作中', idle:'待命', waiting:'等待确认', error:'需要关注',
  expired:'联络过期', revoked:'已撤权',
  offline:'连接已断开', lost:'失联', sync:'正在探测',deferred:'待回报',paused:'已暂停',unconfigured:'待配置'};
const motionReduced=()=>reduced.matches||document.body.classList.contains('reduce-motion');
let observedStations=null, activityTimer=0;
// This index follows the local keyed join only. Public seats have a separate
// identity space and may share the same account number.
const seatElements=new Map();
const seatNode=id=>seatElements.get(id);
const stationProof=createStationProof(()=>({
  snapshot:live,desks:map?.seats,nodes:seatElements,surface,online,demo,
  visible:isVisible(),
  stable:surface.dataset.view==='stations'&&!lift&&!camera.moving&&
    !surface.matches('[data-stale],[data-moving],[data-dragging],[data-arranging]'),
}));
Object.defineProperty(window,Symbol.for('aieyra.link.station-proof'),{value:stationProof.read});
window.addEventListener('pagehide',stationProof.clear,{once:true});
// Preserve each mark's motion phase when it leaves the viewport.
const visibleSeats=new IntersectionObserver(entries=>{
  for(const entry of entries)entry.target.toggleAttribute('data-offscreen',!entry.isIntersecting);
},{root:surface});

function stationStatus(seat) {
  if (!online && !demo) return '失联';
  if (seat.operator) return stationStatus(seat.operator);
  if (seat.osSeat) return seat.osSeat.notice || stationLabels[seat.state] || stationLabels.sync;
  if (seat.binding_invalid || seat.liveDetail?.contactKind==='binding_invalid') return '绑定已失效';
  if (seat.liveDetail?.executionKind==='repurposed') return '窗口另用中';
  if (seat.runtime?.session_state==='closed') return '主动断开';
  if (seat.membership_state === 'standby') return '备用';
  if (seat.permanent && !seat.actor_id) return '等待接岗';
  if (seat.task?.status === 'blocked' && ['working','idle'].includes(seat.state)) return '任务受阻';
  return stationLabels[seat.state] || stationLabels.sync;
}

function cardFor(seat){
  const title=seat.name||'工位';
  const name=seat.occupantName||seat.name;
  const glanceData=glance(seat);
  const status=seat.retainedDesk?'已离线':seat.state==='idle'&&glanceData.statusDetail?.isRealFinish?'已收工':stationStatus(seat);
  const anchor=seat.treeRole==='root' ? (['core','leader'].includes(seat.role)?'项目领导':'共创主工位') : '';
  return {title:name||title,role:anchor||seat.duty||(name&&name!==title?title:''),status,
    brief:glanceData.visibleTitle,detail:glanceData.brief,assigned:glanceData.assigned?glanceData.title:'',
    statusDetail:glanceData.statusDetail};
}

function rememberDemoContact(source, target, reason, project = '') {
  if (!source || !target || source === target) return;
  const key = JSON.stringify([[source,target].sort(), project, reason]);
  demoContacts.set(key, {source,target,reason,project,at:Date.now()});
}

const minScale=.09, maxScale=4;
const toolbar=createCanvasToolbar(zoomTools,{setControlIcon,min:minScale,max:maxScale,
  zoom:scaleBy,fit:()=>fit(true),fitLabel:'居中查看全部工位'});
for(const [id,control] of Object.entries(toolbar.controls))control.id=id;
let projectLevels=overviewLevels(1,minScale);
const reveal=createLevelReveal(motionReduced);
let lastScale, cachedSurfaceRect = null, moveSettleTimer = 0, lastInReach;
function markMoving() {
  if (surface.dataset.moving !== 'true') surface.dataset.moving = 'true';
  if(moveSettleTimer)return;
  const settle=()=>{
    moveSettleTimer = 0;
    if (camera.moving || surface.dataset.dragging === 'true') { moveSettleTimer=setTimeout(settle,90);return; }
    delete surface.dataset.moving;
    note.refresh();
    stationProof.settled();
  };
  moveSettleTimer=setTimeout(settle,150);
}
const pairs=setupPairDetail(surface,note,motionReduced,{points:()=>positions,camera:()=>camera.state,portrait:()=>faceRect});
// Update the camera for every input, but only paint the latest translation
// in a frame. Release flushes synchronously before the next hit test.
let panFrame=0;
function flushPan(){
  if(!panFrame)return;
  cancelAnimationFrame(panFrame);
  panFrame=0;
  paintCamera(camera.state);
}
const camera=createCanvasCamera({min:minScale,max:maxScale,reduced:motionReduced,constrain:keepInReach,
  paint(pose){
    if(surface.dataset.dragging==='true'&&!camera.moving&&pose.scale===lastScale){
      if(!panFrame)panFrame=requestAnimationFrame(flushPan);
      return;
    }
    if(panFrame){cancelAnimationFrame(panFrame);panFrame=0;}
    paintCamera(pose);
  },
});
function paintCamera({x,y,scale}){
    world.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${scale.toFixed(5)})`;
    if (camera.moving || surface.dataset.dragging === 'true') markMoving();
    const previous=depth;
    depth=follow&&!camera.moving?2:levelAt(scale,depth,projectLevels);
    const viewChanged = surface.dataset.view!==['link','projects','stations'][depth];
    if (viewChanged) {
      reveal.stop();
      const focused=surface.contains(document.activeElement)&&document.activeElement.closest('.seat,.desk-group');
      overview=depth!==2;
      surface.dataset.view=['link','projects','stations'][depth];
      $('project-names').hidden=!overview;
      $('nodes').inert=overview;
      publicArea.inert=overview;
      setSpeechVisible(!overview);
      if(overview)drawGroups(previous);
      else if(previous!==2){
        const anchors=clusterPose?.anchors;
        reveal.enter(world.querySelectorAll('#nodes .seat-art,#growth-office .gl-desk .seat-art'),true,el=>{
          const desk=el.closest('.seat');
          const id=(desk.classList.contains('gl-desk')?'public:':'')+desk.dataset.seat;
          const p=positions.get(id)||clusterPose?.publicPoints?.get(id)||mapCenter;
          const anchor=anchors?.get(id);
          return {x:mapCenter.x+(anchor?.x||0)*(clusterPose?.k||1)/scale-p.x,y:mapCenter.y+(anchor?.y||0)*(clusterPose?.k||1)/scale-p.y};
        });
      }
      if(focused)surface.focus({preventScroll:true});
    }
    if(!$('connection').hidden)placeConnection({x,y,scale});
    if(overview){if(viewChanged)pairs.close(true);positionGroups({x,y,scale});}
    else if(pairs.open)pairs.track();

    if(scale!==lastScale || viewChanged){
      toolbar.update(scale);
      lastScale=scale;
    }
    if (!surface.hasAttribute('data-moving'))note.refresh();
}
const point=({x,y})=>{
  const rect=cachedSurfaceRect || (cachedSurfaceRect = surface.getBoundingClientRect());
  return {x:x-rect.left,y:y-rect.top};
};
// Store only a permutation of real slots. Current membership is checked
// twice and a project/roster change aborts any in-flight mouse gesture.
const stationOrders=new Map(),demoOrders=new Map(),orderKey='link.canvas.orders.v1';
try{
 const pairs=JSON.parse(localStorage.getItem(orderKey)||'[]');
 if(Array.isArray(pairs))for(const row of pairs.slice(-120)){
  if(Array.isArray(row)&&typeof row[0]==='string'&&Array.isArray(row[1]))stationOrders.set(row[0],row[1]);
 }
}catch{}
let lift=null,consumed=false;
function reorderSeat(id,to,scope){
 const ids=stationSlots(map.seats,positions,scope),i=ids.indexOf(id),j=ids.indexOf(to);
 if(i<0||j<0||i===j)return false;
 [ids[i],ids[j]]=[ids[j],ids[i]];
 const orders=demo?demoOrders:stationOrders;
 orders.delete(scope);orders.set(scope,ids);
 if(!demo)try{localStorage.setItem(orderKey,JSON.stringify([...orders].slice(-120)));}catch{}
 layoutBasis='';draw();return true;
}
function finishSeat(commit){
 if(!lift)return;
 const g=lift;lift=null;g.events.abort();
 if(g.node.hasPointerCapture(g.id))g.node.releasePointerCapture(g.id);
 // A cancelled press may still produce a native click on release.
 consumed=g.moved||!commit;
 if(!g.moved)return;
 cancelAnimationFrame(g.tick);
 delete g.node.dataset.lifting;
 for(const t of g.targets)if(t.allowed)delete t.el.dataset.target;
 const p=positions.get(g.seat);
 if(p)g.node.style.transform=deskTransform(p);
 visiblePoints=null;
 $('lines').style.removeProperty('clip-path');
 placeRoutes(stableRouter);
 if(commit&&g.target&&g.basis===layoutBasis&&g.demo===demo&&g.node.isConnected&&
  stationScope(g.node.__data__)===g.scope&&stationScope(g.target.el.__data__)===g.scope){
  reorderSeat(g.seat,g.target.id,g.scope);
 }
}
surface.addEventListener('click',e=>{
 if(consumed&&e.detail){e.preventDefault();e.stopImmediatePropagation();consumed=false;}
},true);
surface.addEventListener('pointerdown',e=>{
 // A new press can be the first event after release outside the window.
 if(lift&&e.pointerId===lift.id&&e.button===0)finishSeat(false);
 consumed=false;
 const node=e.target.closest('#nodes .seat');
 if(!node||lift||overview||e.button!==0||e.isPrimary===false||e.target.closest('.pair-detail'))return;
 // A seat press takes over from any pending fit or zoom at its current frame.
 camera.cancel();
 const scope=stationScope(node.__data__),seat=node.dataset.seat;
 if(!scope||!positions.has(seat))return;
 const events=new AbortController(),{signal}=events;
 const g=lift={node,id:e.pointerId,events,scope,seat,basis:layoutBasis,demo,x:e.clientX,y:e.clientY,targets:[],k:camera.state.scale};
 const cancel=()=>finishSeat(false);
 const cancelPointer=ev=>{if(ev.pointerId===g.id)cancel();};
 function move(ev){
  if(lift!==g||g.id!==ev.pointerId)return;
  if(ev.type==='pointermove'&&ev.pointerType!=='touch'&&!(ev.buttons&1)){cancel();return;}
  const dx=ev.clientX-g.x,dy=ev.clientY-g.y;
  if(!g.moved){
   if(Math.hypot(dx,dy)<6)return;
   g.moved=true;camera.cancel();pairs.close(true);finishArrangement();note.hide();
   g.k=camera.state.scale;
   if(ev.type==='pointermove'){
    try{node.setPointerCapture(g.id);}catch{cancel();return;}
   }
   g.start=positions.get(g.seat);
   for(const s of map.seats){
    const el=seatNode(s.id),pos=positions.get(s.id);
    if(!el||!pos||s.id===seat)continue;
    const allowed=stationScope(s)===scope;
    g.targets.push({id:s.id,pos,allowed,el,w:el.offsetWidth,h:el.offsetHeight});
   }
   // Read every hit box before styling targets. The outline is decorative.
   for(const t of g.targets)if(t.allowed)t.el.dataset.target='open';
  }
  g.pos={x:g.start.x+dx/g.k,y:g.start.y+dy/g.k};
  const target=g.targets.find(t=>Math.abs(g.pos.x-t.pos.x)<=t.w/2&&Math.abs(g.pos.y-t.pos.y)<=t.h/2);
  const next=target?.allowed?target:null;
  if(g.target!==next){
   if(g.target)g.target.el.dataset.target='open';
   g.target=next;
   if(next)next.el.dataset.target='selected';
  }
  const state=target&&!target.allowed?'blocked':'true';
  if(node.dataset.lifting!==state)node.dataset.lifting=state;
  if(!g.tick)g.tick=requestAnimationFrame(()=>{
   g.tick=0;if(lift!==g)return;
   node.style.transform=deskTransform(g.pos);
   visiblePoints??=new Map(positions);
   visiblePoints.set(g.seat,g.pos);
   // Other paths keep their lanes during a lift. A moving world-space
   // cutout protects the portrait without routing the entire graph.
   $('route-drag').firstElementChild.setAttribute('transform','translate('+g.pos.x+' '+g.pos.y+')');
   $('lines').style.clipPath='url(#route-drag)';
   placeRoutes(createDeskRouter(visiblePoints,publicDesks),g.seat);
  });
 }
 window.addEventListener('pointermove',move,{signal});
 window.addEventListener('pointerup',ev=>{if(ev.pointerId===g.id){move(ev);finishSeat(true);}},{signal});
 window.addEventListener('pointercancel',cancelPointer,{signal});
 window.addEventListener('blur',cancel,{signal});
 surface.addEventListener('pointerleave',ev=>{if(!node.hasPointerCapture(g.id))cancelPointer(ev);},{signal});
 node.addEventListener('lostpointercapture',ev=>{
  if(ev.target===node||!node.hasPointerCapture(g.id))cancelPointer(ev);
 },{signal});
 document.addEventListener('visibilitychange',cancel,{signal});
 window.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();cancel();}},{signal,capture:true});
},true);
surface.addEventListener('keydown',e=>{
 if(!e.altKey||e.ctrlKey||e.metaKey||e.isComposing||overview||lift)return;
 const node=e.target.closest('#nodes .seat');
 if(!node||!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;
 e.preventDefault();e.stopPropagation();pairs.close(true);
 const scope=stationScope(node.__data__),id=node.dataset.seat;
 if(e.key==='Home'){
  const orders=demo?demoOrders:stationOrders;
  orders.delete(scope);
  if(!demo)try{localStorage.setItem(orderKey,JSON.stringify([...orders].slice(-120)));}catch{}
  layoutBasis='';draw();return;
 }
 const ids=stationSlots(map.seats,positions,scope);
 reorderSeat(id,ids[ids.indexOf(id)+(e.key==='ArrowLeft'?-1:1)],scope);
});
const pan=bindCanvasPan(surface,camera,{point,screenPixels:true,
  blocked:e=>!!e.target?.closest?.('.pair-detail,.seat,#growth-office button'),
  onStart(){cachedSurfaceRect = surface.getBoundingClientRect();},
  onMove(){follow=false;surface.dataset.dragging='true';markMoving();},
  onEnd(){flushPan();delete surface.dataset.dragging;},
});
// Link has one zoom target across the map, floating details and form controls.
canvas.addEventListener('wheel',event=>{
  if(event.target.closest('#station-board'))return;
  const detail=event.target.closest('.gl-pop-body');
  if(detail&&detail.scrollHeight>detail.clientHeight)return;
  // Docking, focus and global UI zoom can move the surface without resizing it.
  cachedSurfaceRect=surface.getBoundingClientRect();
  const delta=wheelPixels(event,cachedSurfaceRect.height||surface.clientHeight);
  if(!delta)return;
  event.preventDefault();
  if(lift)finishSeat(false);
  follow=false;
  markMoving();
  camera.zoom(Math.exp(-Math.max(-320,Math.min(320,delta))*.0016),
    point({x:event.clientX,y:event.clientY}),Math.abs(delta)<40 ? 58 : 110);
},{passive:false,capture:true});
camera.repaint();
// The floating portrait lives on a different native layer. Reserve its
// actual footprint for auto-fit and popovers without moving a manual camera.
const portrait=$('portrait-space');
let faceRect=null,portraitRequest=0,portraitFrame=0;
// A fold changes the native hit area without resizing the Link viewport.
// Invalidate a pending read immediately and coalesce layout signals. The
// office refresh remains a fallback for older hosts, not the layout clock.
function cancelPortraitRead(){
  portraitRequest++;
  if(portraitFrame)cancelAnimationFrame(portraitFrame);
  portraitFrame=0;
}
function placeTools(){
  const style=getComputedStyle(zoomTools),inset=parseFloat(style.right)||14;
  const base=zoomTools.hasAttribute('data-corner')?14:inset;
  const w=surface.clientWidth,h=surface.clientHeight;
  const near=faceRect&&faceRect.bottom>h-inset-zoomTools.querySelector('.canvas-zoom').offsetHeight;
  const available=w-inset-(near?faceRect.right:inset);
  toolbar.fitWidth(available);
  const tw=zoomTools.offsetWidth,th=zoomTools.offsetHeight;
  let lift=near&&tw>available ? Math.max(0,h-base-faceRect.top) : 0;
  // Measure when the controls or the portrait change, never on pointermove.
  corner.width=Math.max(224,tw+28);
  corner.height=Math.max(64,th+28)+lift;
  if(zoomTools.style.getPropertyValue('--tools-lift')!==lift+'px')zoomTools.style.setProperty('--tools-lift',lift+'px');
  canvas.style.setProperty('--tools-height',(th+lift)+'px');
}
let toolSizeFrame=0;
const schedulePlaceTools=()=>{
  if(typeof requestAnimationFrame!=='function'){placeTools();return;}
  if(!toolSizeFrame)toolSizeFrame=requestAnimationFrame(()=>{toolSizeFrame=0;placeTools();});
};
const toolSize=new ResizeObserver(schedulePlaceTools);
for(const group of zoomTools.children)toolSize.observe(group);
const captionLayout=new MutationObserver(()=>{
  restoreDeliveryCaption();
  schedulePlaceTools();
});
captionLayout.observe($('activity'),{childList:true,characterData:true,subtree:true});
captionLayout.observe(zoomTools,{attributes:true,attributeFilter:['style']});
async function syncPortrait(){
  if(!window.linkDesktop?.avatarBounds||document.hidden)return;
  const ticket=++portraitRequest;
  const rect=await window.linkDesktop.avatarBounds().catch(()=>null);
  if(ticket!==portraitRequest)return;
  if(!rect){
    if(faceRect){faceRect=null;portrait.hidden=true;placeTools();note.refresh();pairs.track();}
    return;
  }
  const left=Math.max(0,Math.floor(rect.hitLeft??rect.left)-6),right=Math.ceil(rect.hitRight??rect.right)+6;
  const top=Math.max(0,Math.floor(rect.top)-19),bottom=Math.ceil(rect.bottom)+19;
  if(faceRect&&faceRect.left===left&&faceRect.right===right&&faceRect.top===top&&faceRect.bottom===bottom)return;
  faceRect={left,right,top,bottom};portrait.hidden=false;
  placeTools();
  Object.assign(portrait.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
  if(follow&&map&&!pairs.open)fit(false);
  pairs.track();
  note.refresh();
}
function measureFrame() {
  const points = [...positions.values()];
  const compact = narrow.matches;
  const w = surface.clientWidth, h = surface.clientHeight;
  if (w <= 0 || h <= 0) return;
  if(publicBounds){
    const {left,right,top,bottom}=publicBounds;
    // Include all loaded rows and the optional paging control in a fit.
    points.push({x:left+96,y:(publicBounds.treeTop??top)+78},{x:right-96,y:bottom-85});
  }
  if(!points.length)return;
  const [x0,x1] = d3.extent([...points.flatMap(p=>[p.x-96,p.x+96]), ...zones.flatMap(z=>[z.left,z.left+z.width])]);
  const [y0,y1] = d3.extent([...points.flatMap(p=>[p.y-78,p.y+85]), ...zones.map(z=>z.top)]);
  // The expanded public exchange includes a second line. Keep its bottom
  // clear of the team icons when more projects force a smaller fit scale.
  const top = compact ? 48 : zones.length>1 ? 98 : 78, bottom = zoomTools.offsetHeight + (compact ? 32 : 54);
  const frame=(left,up,right,down)=>frameBounds({left:x0,top:y0,right:x1,bottom:y1},
    {left,top:up,width:right-left,height:down-up},{min:minScale,max:1.28});
  let target=frame(14,top,w-14,h-bottom);
  if(faceRect){
    const {left,right,top:y,bottom:end}=faceRect;
    const rows=points.filter(p=>{
      const cy=target.y+p.y*target.scale;
      return cy+85*target.scale>y&&cy-87*target.scale<end;
    });
    // A short last row can clear the portrait with a small nudge. Don't
    // reserve the entire left column when the upper desks are already clear.
    const intersects=rows.some(p=>{
      const x=target.x+p.x*target.scale;
      return x+96*target.scale>left&&x-96*target.scale<right;
    });
    if(intersects&&compact&&zones.length===1&&zones[0].team){
      const x=left+right<w ? right+6-(Math.min(...rows.map(p=>p.x))-96)*target.scale
        : left-6-(Math.max(...rows.map(p=>p.x))+96)*target.scale;
      if(x+x0*target.scale>=14&&x+x1*target.scale<=w-14){
        return {...target,x};
      }
    }
    if(intersects){
      const above=frame(14,top,w-14,Math.min(h-bottom,y-6)),below=frame(14,Math.max(top,end+6),w-14,h-bottom);
      const beside=left+right<w?frame(right+6,top,w-14,h-bottom):frame(14,top,left-6,h-bottom);
      target=[above,below,beside].sort((a,b)=>b.scale-a.scale)[0];
    }
  }
  return target;
}
function fit(animate=false) {
  if(pairs.open)pairs.close(true);
  if(!follow&&pendingResize&&map){pendingResize=false;draw();}
  follow=true;
  const target=measureFrame();
  if(!target)return;
  projectLevels=overviewLevels(target.scale,minScale);
  camera.go(target,animate?260:0);
}
function scaleBy(factor) {
  follow=false;
  camera.zoom(factor,{x:surface.clientWidth/2,y:surface.clientHeight/2},180);
}
let surfaceSizeFrame=0;
const applySurfaceResize=()=>{
  surfaceSizeFrame=0;
  const previous=cachedSurfaceRect;
  cachedSurfaceRect = surface.getBoundingClientRect();
  const {width,height}=cachedSurfaceRect;
  if(!width||!height)return;
  placeTools();
  void syncPortrait();
  if (follow&&!pairs.open) {
    if (map) draw(undefined,undefined,false);
  } else if(previous?.width&&previous.height&&(width!==previous.width||height!==previous.height)) {
    // Detaching the window must preserve a manual camera. Keep its columns
    // until explicit fit and only recover a view that is completely offscreen.
    pendingResize=true;
    if(!camera.moving)camera.set(camera.state);
    if(overview)drawGroups();
    note.refresh();
  }
};
const surfaceSize=new ResizeObserver(()=>{
  if(typeof requestAnimationFrame!=='function'){applySurfaceResize();return;}
  if(!surfaceSizeFrame)surfaceSizeFrame=requestAnimationFrame(applySurfaceResize);
});
surfaceSize.observe(surface);
surface.addEventListener('keydown', e=>{

  if (e.defaultPrevented||e.isComposing||e.altKey||e.target.closest('.pair-detail')) return;
  const move = {ArrowLeft:[70,0],ArrowRight:[-70,0],ArrowUp:[0,70],ArrowDown:[0,-70]}[e.key];
  if (move) {e.preventDefault(); follow=false;const {x,y,scale}=camera.state;camera.set({x:x+move[0],y:y+move[1],scale});}
  else if (e.key==='+'||e.key==='=') {e.preventDefault();scaleBy(1.25);}
  else if (e.key==='-') {e.preventDefault();scaleBy(.8);}
  else if (e.key==='0') {e.preventDefault();fit(true);}
});
// AI-SPEC: link.station-observe | 点击悬浮详情，工位与镜头保持原位，整图响应滚轮 | 知识库/03-无限画布基建与Link融合执行计划.md
window.addEventListener('pagehide', () => {
  cancelAnimationFrame(publicFrame);
  reveal.stop();camera.cancel();finishSeat(false);pan.reset();note.hide();visibleSeats.disconnect();briefs.disconnect();
  captionLayout.disconnect();toolSize.disconnect();toolbar.destroy();
  if(toolSizeFrame)cancelAnimationFrame(toolSizeFrame);
  if (demo) return;
  const order = [...ordering].map(([key,item])=>[key,item.order,[...item.weights]]);
  const {x,y,scale:k}=camera.state;
  const state=JSON.stringify({office:live.office_id,version:2,follow,zoom:{x,y,k,depth},order});
  try{sessionStorage.setItem(viewKey,state);localStorage.setItem(viewKey,state);}catch{}
});

// Drive stations and their SVG paths from one frame. An interrupted
// arrangement resumes at the last painted coordinates and never snaps back.
let movingLayout=0,visiblePoints=null,stableRouter,publicDesks=[];
function placeRoutes(router,only){
 d3.select('#lines').selectAll('path').each(function(e){
  if(only&&e.a!==only&&e.b!==only)return;
  const d=router(e.a,e.b);
  if(this.getAttribute('d')!==d)this.setAttribute('d',d);
 });
}

const signals=new Set();
let routesPending=false;
function scheduleRoutes(){
 if(routesPending)return;
 routesPending=true;
 queueMicrotask(()=>{if(routesPending)renderRoutes();});
}
function markInteraction(a,b,at,phase){
 const age=Date.now()-at;
 // Old captions stay readable without pretending the event just occurred.
 if(age < -5000||age>=12000)return;
 const signal={a,b,at,phase};
 const recipient=phase!=='speech'&&seatNode(b);
 if(recipient)recipient.dataset.receipt=phase;
 if(a){signals.add(signal);scheduleRoutes();}
 let ended=false;
 function release(){
  if(ended)return;
  ended=true;
  clearTimeout(timer);
  if(recipient&&recipient.dataset.receipt===phase)delete recipient.dataset.receipt;
  if(signals.delete(signal))scheduleRoutes();
 }
 const timer=setTimeout(release,Math.min(4200,12000-age));
 return release;
}
function renderRoutes(){
 routesPending=false;
 if(!stableRouter)return;
 const paths=stationRoutes(map.routes,signals);
 d3.select('#lines').selectAll('path').data(paths,e=>JSON.stringify([e.a,e.b].sort())).join('path')
   .each(function(e){
     if(this.getAttribute('class')!==e.kind)this.setAttribute('class',e.kind);
     if(e.phase){
       if(this.dataset.phase!==e.phase)this.dataset.phase=e.phase;
     }else if(this.dataset.phase)delete this.dataset.phase;
   });
 placeRoutes(visiblePoints?createDeskRouter(visiblePoints,publicDesks):stableRouter);
}
function finishArrangement(){
 if(!movingLayout)return;
 cancelAnimationFrame(movingLayout);movingLayout=0;visiblePoints=null;
 d3.select('#nodes').selectAll('.seat').each(function(s){
  const p=positions.get(s.id);if(p)this.style.transform=deskTransform(p);
 });
 placeRoutes(stableRouter);
 delete surface.dataset.arranging;
 stationProof.settled();
}
function deskTransform(p){return 'translate('+p.x+'px,'+p.y+'px) translate(-50%,-50%)';}
function arrange(from,buttons){
 if(movingLayout)cancelAnimationFrame(movingLayout);
 movingLayout=0;visiblePoints=null;delete surface.dataset.arranging;
 if(!from.size||overview||motionReduced()||!isVisible()||positions.size>72||map.routes.length>64)return;
 const moving=[];
 buttons.each(function(s){
  const start=from.get(s.id),end=positions.get(s.id);
  if(start&&(start.x!==end.x||start.y!==end.y))moving.push({id:s.id,node:this,start,end});
 });
 if(!moving.length)return;
 surface.dataset.arranging='true';
 const startAt=performance.now();
 visiblePoints=new Map(positions);
 function frame(now){
  const progress=Math.max(0,Math.min(1,(now-startAt)/260));
  const t=1-(1-progress)**3;
  for(const {id,node,start,end} of moving){
   const p=progress===1?end:{...end,x:start.x+t*(end.x-start.x),y:start.y+t*(end.y-start.y)};
   visiblePoints.set(id,p);node.style.transform=deskTransform(p);
  }
  // A third portrait can cross either of two stationary desks' paths.
  placeRoutes(progress===1?stableRouter:createDeskRouter(visiblePoints,publicDesks));
  if(progress<1){movingLayout=requestAnimationFrame(frame);return;}
  movingLayout=0;visiblePoints=null;delete surface.dataset.arranging;note.refresh();stationProof.settled();
 }
 frame(startAt);
}
// Cut a small hole in the vector routes under each label. World-space
// geometry is stable during pan and zoom. No solid canvas background,
// per-frame text measurements or clipping of the stations themselves.
let routeGapsFrame=0;
const applyRouteGaps=()=>{
  routeGapsFrame=0;
  const path=$('route-labels')?.firstElementChild;
  if(!path)return;
  let left=0,top=0,right=0,bottom=0;
  for(const {x,y} of positions.values()){
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  let holes='';
  $('zones').querySelectorAll('h2').forEach(el=>{
   const z=el.__data__,title=el.firstElementChild;
   if(!title?.offsetWidth||!z)return;
   const x=z.left+z.width/2,r=Math.ceil(title.offsetWidth/2)+8;
   holes+='M'+(x-r)+' '+(z.top-4)+'h'+(r*2)+'v'+(title.offsetHeight+8)+'h-'+(r*2)+'Z';
  });
  path.setAttribute('d','M'+(left-500)+' '+(top-500)+'H'+(right+500)+'V'+(bottom+500)+'H'+(left-500)+'Z'+holes);
};
const routeGaps=new ResizeObserver(()=>{
  if(typeof requestAnimationFrame!=='function'){applyRouteGaps();return;}
  if(!routeGapsFrame)routeGapsFrame=requestAnimationFrame(applyRouteGaps);
});
const linoSteps=createLinoSteps(document);
// Overview and station centres must use the *same* projection. Pulling an
// overview towards screen centre made the visible Link icon point at empty
// space when zooming back in. Guard the edges when recovering old views or
// zooming through a gap, without interfering with an anchor over a desk.
function keepInReach(pose){
  const {width:w,height:h}=cachedSurfaceRect||surface.getBoundingClientRect();
  if(follow||(!positions.size&&!publicBounds)||!w||!h)return pose;
  const {x,y,scale}=pose;
  const level=levelAt(scale,depth,projectLevels);
  const edge=(v,length,pad)=>Math.min(length-pad,Math.max(pad,v))-v;
  if(level<2){
    const dx=edge(x+mapCenter.x*scale,w,Math.min(w*.25,88));
    const dy=edge(y+mapCenter.y*scale,h,Math.min(h*.25,96));
    return {x:x+dx,y:y+dy,scale};
  }
  if(publicBounds&&x+publicBounds.left*scale<w-20&&x+publicBounds.right*scale>20&&
     y+publicBounds.top*scale<h-20&&y+publicBounds.bottom*scale>20)return pose;
  // Clamp continuously against the nearest mark. Waiting until its
  // last pixel disappears would make a slow drag jump back at the edge.
  const pad=Math.min(w*.12,h*.12,16*scale);
  // One still-visible station is sufficient. Validate it in the current
  // layout and fall back to the exact nearest-mark scan at the boundary.
  const previous=positions.get(lastInReach);
  if(previous&&!edge(x+previous.x*scale,w,pad)&&!edge(y+(previous.y-36)*scale,h,pad))return pose;
  let best=Infinity,nearest=pose;
  for(const [id,p] of positions){
    const cx=x+p.x*scale,cy=y+(p.y-36)*scale;
    const dx=edge(cx,w,pad),dy=edge(cy,h,pad);
    if(!dx&&!dy){lastInReach=id;return pose;}
    const distance=dx*dx+dy*dy;
    if(distance<best){best=distance;nearest={x:x+dx,y:y+dy,scale};}
  }
  return nearest;
}

// The overlay uses screen pixels. Transforms stay on the wrapper, so text and
// SVG outlines never inherit the low raster scale of the distant world.
function drawGroups(previous=depth) {
  const holder=$('project-names');
  if(!overview||!map)return;
  const whole=depth===0;
  const community=publicOffice.overviewRows();
  const groups=deskGroups(regions,map.seats,whole,community);
  const publicPoints=new Map(community.map(row=>[row.id,{
    x:(publicBounds.left+publicBounds.right)/2+row.point.x,
    y:publicBounds.top+row.point.y
  }]));
  const layer=d3.select(holder).selectAll('article').data(groups,g=>JSON.stringify([g.whole,g.id])).join(enter=>{
    const node=enter.append('article').attr('class','desk-group').attr('tabindex','0').attr('role','listitem');
    node.each(function(g){
      const art=document.createElement('div');
      art.className='group-face';art.innerHTML=groupDeskArt(g);
      art.append(document.createElement('strong'),document.createElement('span'),document.createElement('small'));
      this.append(art);note.attach(this);
    });
    return node;
  });
  layer.each(function(g) {
    const id=g.whole?'whole':g.community?'community':g.team?'team':'project';
    const status=groupStatus(g);
    const retained=g.rows.filter(s=>s.retainedDesk).length;
    const count=retained?(g.count-retained)+' 个工位 · '+retained+' 离线':g.count+' 个工位';
    const text=[g.name,count,status];
    const stamp=JSON.stringify([id,g.id,g.state,...text]);
    if(this.dataset.stamp===stamp)return;
    this.dataset.stamp=stamp;
    this.dataset.project=g.id;this.dataset.kind=id;this.dataset.state=g.state;
    if(g.whole)this.dataset.program='link';
    else if(g.team)this.dataset.program='core';
    else delete this.dataset.program;
    this.setAttribute('aria-label',text.join('，'));
    this.querySelector('strong').textContent=g.name;
    this.querySelector('span').textContent=count;
    this.querySelector('small').textContent=status;
  });
  const {width,height}=cachedSurfaceRect||surface.getBoundingClientRect();
  const grid=groupGrid(groups.length,width,height,whole);
  if(!grid.length){clusterPose=null;return;}
  clusterPose={whole,wrapper:holder,anchors:new Map(),publicPoints};
  layer.each(function(g,i){
    const {dx,dy,size}=grid[i];
    const anchor={x:dx,y:dy};
    for(const row of g.rows)clusterPose.anchors.set(row.id,anchor);
    this.style.setProperty('--desk-size',size.toFixed(2)+'px');
    this.style.left=dx.toFixed(2)+'px';this.style.top=dy.toFixed(2)+'px';
  });
  positionGroups(camera.state);
  if(previous!==depth){
    reveal.enter(holder.querySelectorAll('.group-face'),depth>previous,face=>{
      const group=d3.select(face.parentElement).datum();
      const anchor=clusterPose.anchors.get(group.rows[0].id);
      if(previous===0)return {x:-anchor.x,y:-anchor.y};
      let x=0,y=0;
      for(const seat of group.rows){
        const p=positions.get(seat.id)||publicPoints.get(seat.id)||mapCenter;
        x+=p.x-mapCenter.x;y+=p.y-mapCenter.y;
      }
      const factor=camera.state.scale/(clusterPose.k*group.count);
      return {x:x*factor-anchor.x,y:y*factor-anchor.y};
    });
  }
}
function positionGroups({x,y,scale}) {
  if(!clusterPose)return;
  const {whole,wrapper}=clusterPose;
  const tx=x+mapCenter.x*scale,ty=y+mapCenter.y*scale;
  const [low,high]=whole?[minScale,projectLevels[0][1]]:[projectLevels[0][0],projectLevels[1][1]];
  const t=Math.max(0,Math.min(1,(scale-low)/Math.max(.001,high-low)));
  // The two aggregate levels meet at a similar apparent size. Derive the
  // starting positions from this same transform, without measuring the DOM.
  const k=whole ? .58+.12*t : .73+.27*t;
  clusterPose.k=k;
  wrapper.style.transform='translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) scale('+k.toFixed(4)+')';
}
function geometryBasis(map,projects,organizations,viewport,office){
  return JSON.stringify([
    viewport,office,projectLayout,
    map.seats.map(s=>[s.id,s.permanent,s.role,s.actor_id,s.project_id,s.project,s.branch_id,s.fixed?.id,s.treeRole,s.retainedDesk]),
    map.edges.map(e=>[e.a,e.b,e.kind,e.paths,e.dependencies,e.sharedTasks]),
    map.routes.map(e=>[e.a,e.b,e.kind]),
    projects.map(p=>[p.id,p.name]),
    (organizations||[]).map(o=>[o.id,o.name,o.core_actor,o.domains.map(d=>d.project)]),
  ]);
}
function draw(data = demo ? simulation(step,count) : live, restore, animateFit=true) {
  if(demo) data.contacts=demoContacts.values();
  map=stationMap(data,demo||online,Date.now(),!demo,false,false,publicOffice.hasMemberRoot(),!demo);
  scopeLinks.clear();
  let intersections=0;
  if(online&&!demo)for(const edge of map.edges){
    if(!edge.paths?.length)continue;
    intersections++;
    for(const id of [edge.a,edge.b]){
      if(!scopeLinks.has(id))scopeLinks.set(id,[]);
      scopeLinks.get(id).push(edge);
    }
  }
  const inbox=$('open-inbox');
  const inboxTitle=intersections?'协作收件箱 · '+intersections+' 组工位范围相交':'协作收件箱';
  inbox.toggleAttribute('data-attention',intersections>0);
  if(inbox.title!==inboxTitle)inbox.title=inboxTitle;
  surface.toggleAttribute('data-stale',!online&&!demo);
  const joined=map.seats.filter(s=>s.treeRole);
  publicOffice.setTreeSummary(joined.length,joined.filter(s=>s.state==='working').length,0);
  surface.classList.toggle('large-team', map.seats.length >= 20);
  if(!pendingResize||!layoutViewport){
    layoutViewport=officeViewport(surface.clientWidth-28,surface.clientHeight-(narrow.matches ? 83 : 130),map.seats.length);
  }
  const viewport=layoutViewport;
  const office=publicOffice.layout(joined.length);
  const officeChanged=!publicBounds||publicBounds.bottom-publicBounds.top!==office.height||
    publicBounds.right-publicBounds.left!==office.width;
  const basis=geometryBasis(map,data.projects,data.organizations,viewport,office);
  const recoverOrder=!ordering.size&&map.history.length;
  const geometryChanged=basis!==layoutBasis||recoverOrder;
  const previousPoints=visiblePoints||positions;
  if(geometryChanged){
    finishSeat(false);
    if(recoverOrder){
      ordering=layout({...map,edges:map.history},data.projects,viewport,data.organizations,undefined,office,projectLayout).ordering;
      // The initial order recalls past neighbors; current links take priority on the first draw.
      for(const item of ordering.values())item.weights.clear();
    }
    if(officeChanged)finishArrangement();
    ({positions,zones,regions,ordering,publicBounds}=layout(map,data.projects,viewport,data.organizations,ordering,office,projectLayout));
    applyStationOrder(map.seats,positions,demo?demoOrders:stationOrders);
    publicDesks=[];
    if(publicBounds)for(const row of publicOffice.overviewRows()){
      publicDesks.push({x:(publicBounds.left+publicBounds.right)/2+row.point.x,y:publicBounds.top+row.point.y,
        half:row.point.half,rail:row.point.rail});
    }
    const points=[...positions.values(),...publicDesks];
    stableRouter=createDeskRouter(positions,publicDesks);
    const mid=key=>points.length?(Math.min(...points.map(p=>p[key]))+Math.max(...points.map(p=>p[key])))/2:0;
    mapCenter={x:mid('x'),y:mid('y')};
    publicArea.style.left=((publicBounds.left+publicBounds.right)/2)+'px';
    publicArea.style.top=publicBounds.top+'px';
    publicArea.toggleAttribute('data-tree',publicBounds.treeTop!=null);
    publicArea.style.setProperty('--tree-offset',((publicBounds.treeTop??publicBounds.top)-publicBounds.top)+'px');
    layoutBasis=basis;
    routeGaps.disconnect();
    d3.select('#zones').selectAll('h2').data(zones,zone=>JSON.stringify([!!zone.organization,zone.id])).join('h2')
      .attr('class',zone=>zone.team?'project-zone team-zone':zone.branch?'project-zone branch-zone':'project-zone')
      .style('transform',zone=>'translate('+zone.left+'px,'+zone.top+'px)')
      .style('width',zone=>zone.width+'px').each(function(zone){
        const label=this.firstElementChild||this.appendChild(document.createElement('span'));
        if(label.textContent!==zone.name)label.textContent=zone.name;
        routeGaps.observe(label);
      });
    // A tree-only office has no separate project label to trigger ResizeObserver.
    if(!routeGapsFrame)routeGapsFrame=requestAnimationFrame(applyRouteGaps);
  }
  $('empty').toggleAttribute('hidden',demo||map.seats.length>0||office.ids.length>0||!online);
  const buttons=d3.select('#nodes').selectAll('.seat').data(map.seats,s=>s.id).join(enter=>{
    const b=enter.append(()=>createStationElement(document));
    return b.each(function(s){seatElements.set(s.id,this);note.attach(this);visibleSeats.observe(this);});
  },update=>update,exit=>exit.each(function(){
    seatElements.delete(this.__data__.id);
    visibleSeats.unobserve(this);briefs.release(this.querySelector('.seat-brief'));
  }).remove());
  buttons.each(function(s){
    const b=this, pos=positions.get(s.id);
    const card=cardFor(s),status=card.status;
    const style=appearanceOf(s);
    const sig=JSON.stringify(s.program?[s.program,!!s.osSeat?.members]:[s.fixed?.id||s.permanent,deviceKind(s.agent,s.name),style]);
    const displayedState=status==='失联'?'lost':status==='任务受阻'?'waiting':(s.operator||s).state;
    const summary=deskBrief(s,displayedState,card.brief);
    const brief=summary===card.title||summary===card.role?'':summary;
    const line=card.assigned?'已派发　'+card.assigned:'';
    const peerCount=!s.team&&scopeLinks.get(s.id)?.length||0;
    const worker=!brief&&displayedState==='working'&&s.osSeat?.members?s.osSeat.summary||'':'';
    // Swapping desks changes their anchors without changing their contents.
    if(geometryChanged||!b.stationVisual)b.style.transform=deskTransform(pos);
    const visual=JSON.stringify([s.id,s.role,s.permanent,s.fixed?.id,s.actor_id,s.project_id,s.project,s.branch_id,
      displayedState,s.treeRole,s.retainedDesk,sig,card.title,card.role,status,brief,worker,line,peerCount,s.osSeat?.members,s.positions?.map(p=>[p.id,p.name])]);
    if(b.stationVisual===visual)return;
    b.stationVisual=visual;
    b.dataset.seat=s.id;
    if(peerCount)b.dataset.sharedWith=String(peerCount);else delete b.dataset.sharedWith;
    if(s.treeRole)b.dataset.treeRole=s.treeRole;else delete b.dataset.treeRole;
    b.toggleAttribute('data-retained',!!s.retainedDesk);
    if(stationScope(s)){
      b.setAttribute('aria-keyshortcuts','Alt+ArrowLeft Alt+ArrowRight Alt+Home');
      b.setAttribute('aria-description','同项目拖动换位，Alt 加左右键换位，Alt 加 Home 复位本组');
    }else{
      b.removeAttribute('aria-keyshortcuts');b.removeAttribute('aria-description');
    }
    if(s.positions)b.dataset.duties=s.positions.map(p=>p.id).join(' ');
    else delete b.dataset.duties;
    if(s.permanent==null)delete b.dataset.permanent;else b.dataset.permanent=s.permanent;
    if(s.fixed?.id==null)delete b.dataset.duty;else b.dataset.duty=s.fixed.id;
    b.dataset.role=s.role;
    b.dataset.actor=s.actor_id || '';
    if(s.program)b.dataset.program=s.program;else delete b.dataset.program;
    b.dataset.project=s.project_id || s.project;
    b.dataset.branch=s.branch_id || '';
    b.dataset.state=displayedState;
    b.style.setProperty('--station-accent',s.program?'var(--work-color,#8ac6ff)':s.fixed ? 'var(--duty-accent,#8ac6ff)' : stationColor(s.id));
    if(style.template)b.dataset.artTemplate=style.template;
    else delete b.dataset.artTemplate;
    const art=b.querySelector('.art');
    if(art.dataset.sig!==sig){art.innerHTML=deskArt(s);art.dataset.sig=sig;}
    showPair(b,s);
    const icon=b.querySelector('.name i');
    const maintainer=s.fixed?.id==='maintainer';
    if(style.icon) {
      delete icon.dataset.icon;
      if(icon.dataset.generation!==sig) icon.innerHTML=pixelImage(style.icon,style.palette);
      icon.dataset.generation=sig;
    } else {
      if(icon.firstChild) icon.replaceChildren();
      delete icon.dataset.generation;
      icon.dataset.icon=s.role==='deputy' && !maintainer ? 'shield-check' : 'crown';
    }
    icon.hidden=!style.icon && s.role==='member' && !maintainer;
    b.querySelector('.name span').style.color=displayedState==='lost'?'':style.color || '';
    b.querySelector('.name span').textContent=card.title;
    b.querySelector('.name small').textContent=card.role;
    b.querySelector('.seat-state-label').textContent=status;
    b.querySelector('.seat-worker').textContent=worker;
    briefs.set(b.querySelector('.seat-brief'),brief);
    b.querySelector('.seat-project').textContent=line;
    b.toggleAttribute('data-assigned',!!card.assigned);
    b.setAttribute('aria-label',[card.title,s.positions?.map(p=>p.name).join('、')||card.role,status,worker,brief,line,
      peerCount&&'与 '+peerCount+' 席文件范围相交'].filter(Boolean).join('，'));
  });
  if(!demo)positionDeliveries(map.seats,markInteraction);
  positionSpeech(map.seats,markInteraction,seatElements);
  if(geometryChanged)visiblePoints=null;
  if(geometryChanged||routesPending)renderRoutes();
  if(geometryChanged&&!officeChanged)arrange(previousPoints,buttons);
  if(overview)drawGroups();
  note.refresh();
  pairs.refresh();
  if(!demo && online && !overview)presentSpeech(pairEvents(data.os_seats||[],map.seats));
  const bounds=geometryChanged?JSON.stringify([[...positions.values()],zones,publicBounds]):lastFit;
  if (restore?.version===2 && restore.follow===false && restore.zoom) {
    const {x,y,k,depth:savedDepth}=restore.zoom;
    const frame=measureFrame();
    if(frame&&[x,y,k].every(Number.isFinite)&&k>0){
      projectLevels=overviewLevels(frame.scale,minScale);
      follow=false;
      if([0,1,2].includes(savedDepth))depth=savedDepth;
      const restored={x,y,scale:camera.limit(k)};
      // Legacy zoom saved the distant overlay at a different point from its
      // desks. If that left the entire office offscreen, reopen on the team.
      const recovered=keepInReach(restored);
      if(Math.abs(recovered.x-x)>surface.clientWidth*.5||Math.abs(recovered.y-y)>surface.clientHeight*.5)fit();
      else camera.set(restored);
    }else fit();
  } else if(follow && !pairs.open && (!animateFit || bounds!==lastFit)) fit(animateFit&&Boolean(lastFit));
  lastFit=bounds;
  if(surface.dataset.ready!=='true')surface.dataset.ready='true';
}
function showStationEvents(stations, previous) {
  if (!previous) return;
  const groups=new Map();
  for (const seat of stations) {
    if (!seat.actor_id || seat.osSeat) continue;
    const before=previous.get(seat.id);
    if (before?.actor_id===seat.actor_id &&
        before.station_binding?.version===seat.station_binding?.version &&
        !seat.positions?.some(p=>!before.positions?.some(old=>old.id===p.id))) continue;
    if (!groups.has(seat.actor_id)) groups.set(seat.actor_id,[]);
    groups.get(seat.actor_id).push(seat);
    const flash=seatNode(seat.id)?.querySelector('.seat-arrival');
    if (flash && !motionReduced()) {
      flash.getAnimations().forEach(a=>a.cancel());
      flash.animate([{opacity:.95,transform:'translateY(4px)'},{opacity:0,transform:'translateY(-28px)'}],
      {duration:1050,easing:'cubic-bezier(.2,.75,.3,1)'});
    }
  }
  const messages=[...groups.values()].map(seats=>{
    const titles=seats.flatMap(s=>s.positions?.map(p=>p.name)||[]);
    const name=seats[0].occupantName || seats[0].name;
    return titles.length ? name+' 已接任 '+titles.join('、') : name+' 已接入';
  });
  if (!messages.length) return;
  const activity=$('activity');
  activity.textContent=messages.length>2 ? messages.slice(0,2).join('；')+' 等 '+messages.length+' 个工位' : messages.join('；');
  clearTimeout(activityTimer);
  activity.classList.remove('away');
  const shown=activity.textContent;
  activityTimer=setTimeout(()=>{
    if(activity.textContent!==shown)return;
    if(motionReduced()){activity.textContent='';return;}
    activity.classList.add('away');
    activityTimer=setTimeout(()=>{
      if(activity.textContent===shown)activity.textContent='';
      activity.classList.remove('away');
    },200);
  },6300);
}
function controls() {
  $('demo-bar').hidden=!demo;
  $('simulate').setAttribute('aria-pressed',String(demo));
  $('play').querySelector('i').dataset.icon=playing?'pause':'play';
  $('play').title=playing?'暂停模拟':'继续模拟';$('play').setAttribute('aria-label',$('play').title);
}
let demoTimer=0;
function syncDemoTimer(){
 if(demo && playing && isVisible()){
  if(!demoTimer)demoTimer=setInterval(demoTick,200);
 }else if(demoTimer){
  clearInterval(demoTimer);demoTimer=0;
 }
}
function changeMode(on) {
  if(on && !live.aidebug) return;
  stationProof.clear();
  demo=on;note.hide();follow=true;pendingResize=false;step=1;playing=true;observedStations=null;
  projectBoard.reset();
  clearTimeout(activityTimer);
  $('activity').classList.remove('away');
  localStorage.setItem('link.aidebug.view',on?'simulation':'live');
  utterances=[];utteranceIndex=0;nextSpeech=0;lastFit='';clearSpeech();speechOffice(on?'':live.office_id);clearDeliveries();
  demoContacts.clear(); ordering=new Map();layoutBasis='';
  nextFrame=performance.now()+750;
  $('activity').textContent=on?'模拟 · 总控工位已加入':'';
  controls();draw();syncDemoTimer();
}
function exitSimulation(){changeMode(false);}
$('simulate').onclick=()=>{if(demo) exitSimulation();else changeMode(true);};
$('exit-demo').onclick=exitSimulation;
$('replay').onclick=()=>changeMode(true);
$('size').onchange=()=>{count=Number($('size').value);changeMode(true);};
$('play').onclick=()=>{playing=!playing;nextFrame=performance.now()+650;controls();syncDemoTimer();};
document.addEventListener('visibilitychange',syncDemoTimer);
function demoTick(){
  if(!demo||!playing||!isVisible()||performance.now()<nextFrame) return;
  const was=step; step+=count>8&&step<count?Math.min(4,count-step):1;
  const frame=simulation(step,count);
  const joined=frame.seats.at(-1);
  if(was<count) $('activity').textContent='模拟 · '+joined.name+'已加入';
  else if((step-count)%2===0) $('activity').textContent='模拟 · 接口验证的任务依赖已更新';
  nextFrame=performance.now()+(step<count?700:1600);
  let message;
  if(performance.now()>=nextSpeech) {
    message=demoUtterance(utteranceIndex++,frame.seats,utterances);
    if(message) {
      for(const target of message.mentions) rememberDemoContact(message.sender,target,'群聊提及');
      const parent=message.reply_to && utterances.find(p=>p.id===message.reply_to);
      if(parent) rememberDemoContact(message.sender,parent.sender,'群聊回复');
      utterances.push(message);
      if(utterances.length>400) utterances.shift();
    }
    nextSpeech=performance.now()+(step<count?1350:2700);
  }
  draw(frame);
  if(message) {
    presentSpeech([{id:message.id,actor:message.sender,targets:message.mentions,toName:message.reply_name,project:message.project,text:message.brief,at:message.created*1000}]);

  }
}

async function read(path, {signal}={}) {
  const timeout=AbortSignal.timeout(10000);
  const response=await fetch(path,{cache:'no-store',signal:signal?AbortSignal.any([signal,timeout]):timeout});
  if(!response.ok) throw Object.assign(new Error('本机服务返回 '+response.status),{status:response.status});
  return response.json();
}
// An unresponsive desktop sample must not hold up the office or accumulate
// IPC calls. Discard a late result and start fresh on the next office poll.
let pendingSeats=false;
async function readProgramSeats(){
  if(!window.linkDesktop?.osSeats||pendingSeats)return null;
  pendingSeats=true;
  let timer;
  const sample=Promise.resolve().then(()=>window.linkDesktop.osSeats())
    .catch(()=>null).finally(()=>{pendingSeats=false;});
  try{
    return await Promise.race([sample,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1500);})]);
  }finally{clearTimeout(timer);}
}
// Keep recovery reachable when the title is panned away or the world is grouped.
function placeConnection({x,y,scale}){
  const node=$('connection'),title=publicArea.querySelector('.gl-title');
  const cx=publicBounds&&x+(publicBounds.left+publicBounds.right)*scale/2;
  const top=publicBounds&&y+(publicBounds.treeTop??publicBounds.top)*scale;
  const inline=title&&publicBounds&&!overview&&scale>=.76&&
    cx>=144*scale&&cx<=(cachedSurfaceRect?.width||surface.clientWidth)-144*scale&&top>=0&&
    top+70*scale<(cachedSurfaceRect?.height||surface.clientHeight);
  const host=inline?title:$('board');
  if(node.parentElement!==host){
    const focused=document.activeElement===$('retry');
    host.append(node);
    if(focused)$('retry').focus({preventScroll:true});
  }
}
function connection(ok, label = '') {
  const node=$('connection');
  node.hidden=ok && !label;
  node.dataset.state=ok?'notice':'retrying';
  const message=label||'本机 Link 正在重连';
  const line=node.querySelector('span');
  if(line.textContent!==message)line.textContent=message;
  $('retry').hidden=ok;
  if(!node.hidden)placeConnection(camera.state);
}

// Attachment and placement are properties of this live canvas. An update
// must not retire it while an interaction still owns the current document.
const updates=createCanvasUpdate({doc:document,win:window,
 blocked:()=>!!(lift||surface.dataset.dragging||surface.dataset.moving||surface.dataset.arranging||!isVisible()),
 wake:()=>{if(isVisible())void refresh();},replace:()=>location.reload()});
async function refresh() {
  if(inFlight)return;
  inFlight=true;
  void syncPortrait();
  try {
    const [{next,receivedAt},osSeats]=await Promise.all([
      read('/api/local-stations?view=canvas'+(documentRevision ? '&revision='+encodeURIComponent(documentRevision) : ''))
        .then(next=>{stationProof.clear();return {next,receivedAt:Date.now()};}),
      readProgramSeats(),
    ]);
    if(!['seats','projects','tasks','governance'].every(key=>Array.isArray(next?.[key])))
      throw Error('Link 画布数据不完整');
    online=true;
    if(live.office_id && live.office_id!==next.office_id){
      // Never render another office's snapshot into the previous workspace.
      clearDeliveries();
      projectBoard.disconnect(true);
      location.reload();return;
    }
    const changed=(documentRelease && next.release && next.release!==documentRelease) ||
      (documentRevision && next.canvas_revision && next.canvas_revision!==documentRevision);
    if(updates.observe(changed?JSON.stringify([next.release,next.canvas_revision]):''))return;
    // Continue delivering presence and activity even with a draft or dialog open.
    live=window.linkDesktop?.osSeats?{...next,os_seats:Array.isArray(osSeats)?osSeats:
      (live.os_seats||[]).filter(s=>s.source!=='internal_link').map(s=>({...s,state:'lost',actor:'',summary:'',events:[],areas:[],running:0,assignment:''}))}:next;
    if(!demo)speechOffice(live.office_id);
    projectBoard.track(live);
    $('simulate').hidden=!live.aidebug;
    if(live.aidebug && (location.hash==='#simulation' || first && localStorage.getItem('link.aidebug.view')==='simulation'))
      changeMode(true);
    if(location.hash==='#simulation') history.replaceState(null,'',location.pathname);
    const restore = first && (!savedView?.office || savedView.office===live.office_id) ? savedView : null;
    if(first && savedView && !restore){ordering.clear();}
    first=false;
    connection(true,live.release ? '' : '请重开 Link 窗口完成升级');
    if(live.aidebug) {
      document.title='Aieyra Link AIDEBUG · 工位画布';
      const d=live.aidebug, labels={startup:'启动中',enroll:'正在接入',discovery:'检查工位发现',self:'检查自收',
        peer:'检查跨工位收发',routing:'检查消息路由',canvas:'核对画布状态',online:'调试工位在线',worker:'调试进程',
        publish:'派工与接手',handoffs:'工位间交接',deliver:'交付与通知',review:'负责人验收'};
      const phase=labels[d.stage] || d.stage;
      connection(true,d.state==='failed'?phase+'失败':phase);
      $('connection').title=d.error || '';
    }
    if(!demo) {
      draw(live, restore);
      if(isVisible())linoSteps.update(live);
      if (isVisible()) {
        showStationEvents(map.seats,observedStations);
        if(!overview)void refreshSpeech(read);
        observedStations=new Map(map.seats.map(seat=>[seat.id,seat]));
      }
      canvas.dataset.runtimeId = live.runtime_id || '';
      canvas.dataset.lastPollAt = String(Date.now());
      if(isVisible())stationProof.accept(receivedAt);
      if(isVisible())void refreshDeliveries(read);

    }
  } catch (error) {
    stationProof.clear();
    console.error('Link refresh',error.stack||error.message);
    delete canvas.dataset.runtimeId;
    online=false;connection(false);
    const denied=officeViewDenied(error);
    if(denied)clearDeliveries();
    if(denied)live={office_id:live.office_id,seats:[],tasks:[],projects:[],governance:[],fixed_stations:[]};
    projectBoard.disconnect(denied);
    if(!demo) draw();
  } finally {inFlight=false;}
}
setupAccessCopy({
  button:$('copy-access'), emptyButton:$('empty-copy'), panel:$('access-fallback'), field:$('access-command'),
  close:$('close-access'), status:$('activity'), selection:()=>null,
  readGuide:()=>read('/api/office/guide'), nativeCopy:window.linkDesktop?.copyAccess,
  writeText:text=>navigator.clipboard.writeText(text),
});
function openSimulation() {
  if(live.aidebug && location.hash==='#simulation'){
    history.replaceState(null,'',location.pathname);
    changeMode(true);
  }
}
$('retry').onclick=async()=>{
  $('retry').disabled=true;
  try {
    await window.linkDesktop?.recoverOffice();
    await refresh();
  } catch {
    connection(false,'Link 服务尚未恢复');
  } finally {
    $('retry').disabled=false;
  }
};
window.addEventListener('hashchange',openSimulation);
if (document.documentElement.dataset.sharedControls === 'true') {
  void import('./motion.mjs').then(({setupMotion})=>setupMotion(document)).catch(()=>{});
  void import('./tooltip.mjs').then(({setupTooltips,configureTooltips})=>{
    const tips=setupTooltips(document);
    configureTooltips(document,{skip:node=>!!node.popoverTargetElement?.matches(':popover-open')});
    for(const button of document.querySelectorAll('.zoom-tools [popovertarget]')){
      button.popoverTargetElement?.addEventListener('beforetoggle',event=>{
        if(event.newState==='open')tips?.hide(true);
      });
    }
  }).catch(()=>{});
}
let hostedVisible=true, refreshTimer=0;
const isVisible=()=>hostedVisible&&!document.hidden;
const projectBoard=setupProjectBoard({read,source:()=>online?live:null,labels:stationLabels,visible:isVisible,isDemo:()=>demo});
const stopPortraitSync=window.linkDesktop?.onWallpaper?.(message=>{
  if(message?.action!=='corner'||message.inside===true||!isVisible())return;
  portraitRequest++;
  if(!portraitFrame)portraitFrame=requestAnimationFrame(()=>{
    portraitFrame=0;
    if(isVisible())void syncPortrait();
  });
});
openSimulation();
function visibilityChanged(){
  document.body.dataset.visible=String(isVisible());
  syncDemoTimer();
  projectBoard.syncVisibility();
  clearInterval(refreshTimer);refreshTimer=0;
  if(isVisible()){
    void refresh();
    refreshTimer=setInterval(refresh,3000);
  }else{cancelPortraitRead();finishSeat(false);linoSteps.stop();
    pairs.close(true);
    pauseDeliveries();finishArrangement();reveal.stop();note.hide();camera.cancel();pan.reset();delete surface.dataset.dragging;
    for(const flash of document.querySelectorAll('.seat-arrival'))flash.getAnimations().forEach(a=>a.cancel());}
}
visibilityChanged();
document.addEventListener('visibilitychange',visibilityChanged);
const stopVisibility=window.linkDesktop?.onVisibility?.(visible=>{
  hostedVisible=visible;visibilityChanged();
});
window.addEventListener('pagehide',()=>{updates.close();stopPortraitSync?.();cancelPortraitRead();linoSteps.stop();clearDeliveries();if(toolSizeFrame){cancelAnimationFrame(toolSizeFrame);toolSizeFrame=0;}if(surfaceSizeFrame){cancelAnimationFrame(surfaceSizeFrame);surfaceSizeFrame=0;}if(routeGapsFrame){cancelAnimationFrame(routeGapsFrame);routeGapsFrame=0;}toolSize.disconnect();surfaceSize.disconnect();routeGaps.disconnect();clearInterval(refreshTimer);clearInterval(demoTimer);clearTimeout(moveSettleTimer);clearTimeout(activityTimer);stopVisibility?.();},{once:true});
// Mark successful module initialization separately from the first office poll.
document.documentElement.dataset.linkReady='true';
