// AI-CHAIN: code.entry -> code.canvas | The camera is local. Only agents change the board. | workspace,partners | workspace.guard, partners.navigation
import {mountProgramIcon} from '../../Client/Desktop/ui/program-icons.mjs';
import {motionAllowed} from '../../Client/Desktop/ui/motion.mjs';
import {bindCanvasPan,canvasWheelFactor,createCanvasCamera,frameBounds} from '../../../../中枢/UI/infinite-canvas.mjs';
import {paintMap,receiptKey,portraitMap} from './project-map.mjs';
import {canvasData,createActivityFlow} from './activity-flow.mjs';
import {setupMapInspection} from './map-inspection.mjs';

const min=.045,max=3.6;
export function setupCodeProgram(navigation,doc,api){
  const win=doc.defaultView,root=doc.getElementById('code-module-view'),entry=doc.getElementById('dock-code');
  const world=root.querySelector('.code-world'),viewport=root.querySelector('.code-viewport'),note=root.querySelector('.code-notice');
  const events=new AbortController(),{signal}=events;
  const active=()=>navigation.current===root.id&&!doc.hidden&&doc.body.dataset.visible!=='false'&&!signal.aborted;
  const open=()=>navigation.open(root.id,'Code',{viewKey:'code'});
  navigation.register(root.id);mountProgramIcon(entry,'code');
  entry.addEventListener('click',open,{signal});
  let epoch=0,shown=false,timer,cursor='',stalled=0,last,model,manual=false,loading=false,requested=false;
  let live=null,pendingLive=null,lastWriteStamp='';
  let animationTimer,resizeFrame,previousSize,queue=[],animated='';
  const cameras=new Map();
  const motion=()=>motionAllowed(doc)&&active();
  const tools=root.querySelector('.code-nav');
  if(tools)tools.hidden=true;
  const flow=createActivityFlow(viewport);
  const inspection=setupMapInspection(viewport,()=>model,()=>active()&&!!model,signal,{onFocus:(f,pin)=>flow.highlight(f,pin)});
  viewport.dataset.localZoom='';viewport.tabIndex=0;
  viewport.setAttribute('aria-label','Agent 协作与项目地图，只读');
  const camera=createCanvasCamera({min,max,clock:win,reduced:()=>!motion(),paint({x,y,scale}){
    if(!model)return;
    model.graph.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
    model.detail(scale);inspection.schedule();
  }});
  const center=()=>({x:(model?.stage.clientWidth||0)/2,y:(model?.stage.clientHeight||0)/2});
  function fit(animate=false){
    if(!model||!active())return;
    const staleLayout=model.scene&&(Math.abs(model.scene.width-Math.max(282,model.stage.clientWidth))>1||
      Math.abs(model.scene.height-Math.max(410,model.stage.clientHeight))>1);
    if(model.portrait!==portraitMap(world)||manual&&staleLayout){
      manual=false;render(last);return;
    }
    const {stage,bounds}=model,w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    manual=false;previousSize={w,h};
    flow.measure(w,h);
    const frame=frameBounds(bounds,{width:w,height:h},{min,max:1.24});
    model.fitScale=frame.scale;
    // Feed width can change without a camera transition.
    model.detail(frame.scale);
    camera.go(frame,animate?320:0);
  }
  function zoom(k,anchor){
    if(!model||!active())return;
    manual=true;camera.zoom(k,anchor,145);
  }
  function resize(){
    win.cancelAnimationFrame(resizeFrame);
    resizeFrame=win.requestAnimationFrame(()=>{
      if(!active()||!model)return;
      const {clientWidth:width,clientHeight:height}=model.stage;
      // Ignore transient 0x0 collapsed/minimized frames so manual pan & saved camera stay intact.
      if(!width||!height)return;
      if(!manual){
        // Re-evaluate the spacing of a wide graph on a narrow viewport.
        // An unchanged projection reuses every node and its selection.
        const before=model;render(last);
        if(before===model)fit();
        return;
      }
      if(!previousSize)return fit();
      flow.measure(width,height);
      const {w,h}=previousSize;
      if(width===w&&height===h)return;
      previousSize={w:width,h:height};
      const p=camera.state;
      camera.set({...p,x:p.x+(width-w)/2,y:p.y+(height-h)/2});
    });
  }
  const observer=new win.ResizeObserver(resize);
  function local({x,y}){
    const r=(model?.stage||viewport).getBoundingClientRect();return {x:x-r.left,y:y-r.top};
  }
  const blocked=e=>!active()||!model||(e.target!==viewport&&!world.contains(e.target))||!!e.target.closest?.('[data-canvas-input],input,button,textarea');
  const pan=bindCanvasPan(viewport,camera,{screenPixels:true,point:local,blocked,
    onStart(){viewport.focus({preventScroll:true});},
    onMove(){manual=true;viewport.dataset.moving='true';},
    onEnd(){delete viewport.dataset.moving;}
  });
  viewport.addEventListener('wheel',e=>{
    if(blocked(e)||e.defaultPrevented||pan.active||e.buttons||doc.querySelector('dialog:modal'))return;
    // Scroll a long receipt history independently. Modified wheels still
    // operate the camera, and a short list never captures the wheel.
    const stream=e.target.closest?.('.flow-list,.flow-center');
    if(!e.ctrlKey&&!e.metaKey&&stream&&stream.scrollHeight>stream.clientHeight+1){
      e.stopPropagation();return;
    }
    e.preventDefault();e.stopPropagation();
    zoom(canvasWheelFactor(e,viewport.clientHeight),local({x:e.clientX,y:e.clientY}));
  },{signal,passive:false,capture:true});
  viewport.addEventListener('dblclick',e=>{if(!blocked(e)&&!e.target.closest?.('[data-inspect],[data-trace]'))fit(true);},{signal});
  viewport.addEventListener('keydown',e=>{
    if(blocked(e)||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.target.closest?.('.flow-list,.flow-center')&&['PageDown','PageUp','End','Home','ArrowUp','ArrowDown'].includes(e.key))return;
    const offset={w:[0,88],a:[88,0],s:[0,-88],d:[-88,0]}[e.key.toLowerCase()];
    if(offset){
      manual=true;
      const p=camera.state;camera.go({...p,x:p.x+offset[0],y:p.y+offset[1]},135);
    }else if(e.key==='0')fit(true);
    else if(['=','+','-'].includes(e.key))zoom(e.key==='-'?.8:1.25,center());
    else return;
    e.preventDefault();e.stopPropagation();
  },{signal});
  function warn(message){
    if(note.textContent===message)return;
    note.textContent=message;note.hidden=!message;
  }
  function clear({preserveLive=false}={}){
    if(!preserveLive)live=null;
    if(!signal.aborted)inspection.reset();
    flow.clear();delete world.dataset.working;delete root.dataset.viewMode;
    if(model&&manual&&previousSize&&root.dataset.projectId){
      cameras.set(root.dataset.projectId,{key:model.key,pos:camera.state,...previousSize});
      if(cameras.size>16)cameras.delete(cameras.keys().next().value);
    }
    observer.disconnect();camera.cancel();pan.reset();win.cancelAnimationFrame(resizeFrame);
    clearTimeout(animationTimer);queue=[];animated='';manual=false;previousSize=null;
    model=null;last=null;cursor='';world.replaceChildren();root.removeAttribute('data-mapped');
  }
  function assign(id){
    if((root.dataset.projectId||null)===id){
      if(id&&pendingLive?.id===id){live=pendingLive;render(last);}
      pendingLive=null;
      return;
    }
    clear();
    live=id&&pendingLive?.id===id?pendingLive:null;
    pendingLive=null;lastWriteStamp='';
    if(id)root.dataset.projectId=id;else delete root.dataset.projectId;
    doc.dispatchEvent(new win.CustomEvent('code-project-change',{detail:{projectId:id}}));
    if(id)render(null);
  }
  function light(step){
    if(!model)return;
    const target=step?.path;
    model.showReceipt(step);
    for(const [p,n] of model.elements)n.toggleAttribute('data-current',p===target);
    for(const row of model.graph.querySelectorAll('.map-step')){
      row.toggleAttribute('data-current',!!step&&step.role===row.dataset.author&&step.path===row.dataset.file);
    }
  }
  function advance(){
    clearTimeout(animationTimer);
    const step=motion()?queue.shift():null;
    if(!step)queue=[];
    animated=receiptKey(step);light(step);
    if(step)animationTimer=setTimeout(advance,queue.length?650:1550);
  }
  function render(board){
    if(!active())return;
    const current=live?.id===root.dataset.projectId?live:null;
    const data=canvasData(board,current);
    const prev=model,previous=prev?.data.steps||[];
    const keys=new Set(previous.map(receiptKey));
    const newest=previous[0]?.at||0;
    const fresh=prev?.data.connected?data.steps.filter(s=>s.at>=newest&&!keys.has(receiptKey(s))).slice(0,6).reverse():[];
    if(prev&&(prev.data.connected!==data.connected||!!prev.data.standby!==!!data.standby)){
      inspection.reset();clearTimeout(animationTimer);queue=[];animated='';
      manual=false;previousSize=null;
    }
    last=board;
    model=paintMap(world,data,prev||{},manual);
    if(prev!==model)observer.disconnect();
    world.dataset.working=String(data.snapshot.working);
    root.dataset.viewMode='map';
    if(data.connected)root.dataset.mapped='true';else delete root.dataset.mapped;
    model.setLive(current,data.snapshot);
    flow.update(model,data.snapshot,motion());
    const {clientWidth:width,clientHeight:height}=model.stage;
    flow.measure(width,height);
    const resized=!!prev&&(prev.scene?.width!==model.scene?.width||prev.scene?.height!==model.scene?.height);
    if(prev?.fitScale&&!model.fitScale)model.fitScale=prev.fitScale;
    inspection.refresh(prev===model);
    // The identity-only graph can mount before the first board response.
    // It must not consume a linked project's saved camera.
    const saved=(!prev||data.connected&&!prev.data.connected)&&cameras.get(root.dataset.projectId);
    if(saved&&saved.key===model.key){
      const {clientWidth:w,clientHeight:h}=model.stage;
      manual=true;
      if(w>0&&h>0){
        previousSize={w,h};
        camera.set({...saved.pos,x:saved.pos.x+(w-saved.w)/2,y:saved.pos.y+(h-saved.h)/2});
      }else{
        previousSize={w:saved.w,h:saved.h};
        camera.set({...saved.pos});
      }
    }else if(!prev||(!model.same||resized)&&!manual)fit(!!prev&&!resized);
    // set/go skip an unchanged camera. A replaced graph still needs its
    // first transform, even at the same zoom or while the camera eases.
    if(!model.graph.style.transform)camera.repaint();
    if(prev!==model)observer.observe(model.stage);
    if(fresh.length&&motion()){
      queue=[...queue,...fresh].slice(-6);
      if(!animated)advance();else light(data.steps?.find(s=>receiptKey(s)===animated));
    }else if(animated)light(data.steps?.find(s=>receiptKey(s)===animated));
  }
  async function refresh(ticket){
    if(ticket!==epoch||!active())return;
    if(loading){requested=true;return;}
    loading=true;requested=false;
    try{
      if(!root.dataset.projectId||!cursor||pendingLive&&pendingLive.id!==root.dataset.projectId){
        const result=await api.codeProject();
        if(ticket!==epoch||!active())return;
        if(!result?.ok||!result.value?.id){assign(null);render(null);warn(result?.ok?'':'项目信息暂时不可用');return;}
        assign(result.value.id);
      }
      // Continue only while this visible project makes progress. A blocked
      // scan stops advancing, but regular cursor reads can wake it again.
      const more=last?.pending>0&&stalled<2;
      const data=await api.codeMap({id:root.dataset.projectId,cursor:more?'':cursor,more});
      if(ticket!==epoch||!active())return;
      if(data?.ok===false)throw Error(data.error?.message||data.error||'暂时无法读取项目');
      if(!data?.unchanged){
        stalled=more&&last.pending===data.pending&&last.listed===data.listed&&last.files===data.files?stalled+1:0;
        render(data);cursor=data?.stamp||'';
      }else if(more)stalled++;
      warn('');
    }catch(error){
      if(ticket!==epoch||!active())return;
      if(String(error.message).includes('切换'))assign(null);
      clear({preserveLive:true});render(null);warn('项目地图暂时不可用，正在自动重试');
    }finally{
      if(ticket===epoch){
        loading=false;
        if(active())schedule(requested?60:live?.working?660:last?.pending&&stalled<2?950:note.hidden?3600:6200);
      }
    }
  }
  function schedule(ms){
    clearTimeout(timer);
    const ticket=epoch;timer=setTimeout(()=>refresh(ticket),ms);
  }
  function start(){
    clearTimeout(timer);epoch++;loading=false;requested=false;
    if(!active())return;
    stalled=0;cursor='';void refresh(epoch);
  }
  function show(){
    if((navigation.dockView||navigation.current)===root.id)entry.setAttribute('aria-current','page');
    else entry.removeAttribute('aria-current');
    if(shown===active())return;
    shown=active();
    if(shown)start();
    else{epoch++;loading=false;live=null;clearTimeout(timer);clear();}
  }
  doc.addEventListener('code-activity',e=>{
    if(!e.detail?.id)return;
    pendingLive=e.detail;
    if(!active())return;
    if(e.detail.id!==root.dataset.projectId){
      if(!loading)start();else{cursor='';requested=true;}
      return;
    }
    const changed=!!live?.working!==!!e.detail.working;
    live=e.detail;pendingLive=null;
    render(last);
    const nextWrite=String(live.writeStamp||'');
    const written=!!nextWrite&&nextWrite!==lastWriteStamp;
    if(written){lastWriteStamp=nextWrite;cursor='';}
    if(written||changed){
      if(loading)requested=true;else schedule(180);
    }
  },{signal});
  // The shared portrait can be dragged to either side. Keep this event
  // independent from the camera and the user's saved pan/zoom.
  doc.addEventListener('code-overlay-bounds',event=>{
    if(event.detail?.program!=='workspace')return;
    const next=!!event.detail.visible;
    viewport.toggleAttribute('data-overlay',next);
    if(flow.setOverlay(next?event.detail.bounds:null)&&active()&&model)resize();
  },{signal});
  // A folded native window may still be a visible browser document.
  function syncMotion(){
    show();
    if(!active())return;
    if(!motion()){
      queue=[];advance();
      for(const a of viewport.getAnimations({subtree:true}))if(a.animationName?.startsWith('code-'))a.cancel();
    }
    render(last);
  }
  win.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',syncMotion,{signal});
  const visibility=new win.MutationObserver(syncMotion);
  visibility.observe(doc.body,{attributes:true,attributeFilter:['data-visible','class']});
  doc.addEventListener('workspace-view-change',show,{signal});
  doc.addEventListener('visibilitychange',show,{signal});
  doc.addEventListener('code-map-refresh',start,{signal});
  show();
  // The surrounding shell calls these hooks for every program. Coding has no local drafts.
  return {open,checkDrafts(){},
    holdEditor(){root.inert=true;},
    resumeEditor(){root.inert=false;},
    close(){epoch++;visibility.disconnect();events.abort();clearTimeout(timer);clear();flow.destroy();pan.destroy();}};
}
