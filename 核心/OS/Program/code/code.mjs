// AI-CHAIN: code.entry -> code.canvas | The camera is local. Only agents change the board. | workspace,partners | workspace.guard, partners.navigation
import {mountProgramIcon} from '../../Client/Desktop/ui/program-icons.mjs';
import {setControlIcon} from '../../Client/Desktop/ui/interaction.mjs';
import {motionAllowed} from '../../Client/Desktop/ui/motion.mjs';
import {bindCanvasPan,canvasWheelFactor,createCanvasCamera,createCanvasToolbar,frameBounds} from '../../../../中枢/UI/infinite-canvas.mjs';
import {paintMap,receiptKey,indexState,portraitMap} from './project-map.mjs';
import {setupMapInspection} from './map-inspection.mjs';
import {setupProjectMenu} from './project-menu.mjs';

const min=.045,max=3.6;
export function setupCodeProgram(navigation,doc,api){
  const win=doc.defaultView,root=doc.getElementById('code-module-view'),entry=doc.getElementById('dock-code');
  const world=root.querySelector('.code-world'),viewport=root.querySelector('.code-viewport'),note=root.querySelector('.code-notice');
  const events=new AbortController(),{signal}=events;
  const active=()=>navigation.current===root.id&&!doc.hidden&&!signal.aborted;
  const open=()=>navigation.open(root.id,'Code',{viewKey:'code'});
  navigation.register(root.id);mountProgramIcon(entry,'code');
  entry.addEventListener('click',open,{signal});
  let epoch=0,shown=false,timer,cursor='',stalled=0,last,model,manual=false,loading=false,requested=false;
  let live=null,animationTimer,resizeFrame,previousSize,queue=[],animated='';
  const cameras=new Map();
  const inspection=setupMapInspection(viewport,()=>model,active,signal);
  const projects=setupProjectMenu(root,api,{active,signal,warn,refresh:start,select:id=>{
    assign(id);start();
  }});
  const motion=()=>motionAllowed(doc)&&active();
  const tools=root.querySelector('.code-nav');
  viewport.dataset.localZoom='';viewport.tabIndex=0;
  viewport.setAttribute('aria-label','项目地图。拖动平移，滚轮缩放，双击空白或按 0 适配全图。');
  const bar=createCanvasToolbar(tools,{setControlIcon,min,max,zoom:factor=>zoom(factor,center()),fit:()=>fit(true),fitLabel:'适配项目地图'});
  const camera=createCanvasCamera({min,max,clock:win,reduced:()=>!motion(),paint({x,y,scale}){
    if(!model)return;
    model.graph.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
    model.detail(scale);bar.update(scale);inspection.schedule();
  }});
  const center=()=>({x:(model?.stage.clientWidth||0)/2,y:(model?.stage.clientHeight||0)/2});
  function fit(animate=false){
    if(!model||!active())return;
    if(model.portrait!==portraitMap(world,last.nodes?.length)){
      manual=false;render(last);return;
    }
    const {stage,bounds}=model,w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    bar.fitWidth(Math.max(0,w-36));
    manual=false;previousSize={w,h};
    const frame=frameBounds(bounds,{width:w,height:h},{min,max:1.24});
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
      bar.fitWidth(Math.max(0,width-36));
      if(!manual&&model.portrait!==portraitMap(world,last.nodes?.length)){
        render(last);return;
      }
      if(!manual||!previousSize)return fit();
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
  const fileAt=n=>n?.closest?.('.map-file,.map-step')?.dataset.file;
  viewport.addEventListener('pointerover',e=>{
    if(!e.buttons&&active()&&!inspection.selected)model?.trace(fileAt(e.target));
  },{signal});
  viewport.addEventListener('pointerout',e=>{
    if(!inspection.selected&&!e.buttons&&fileAt(e.target)!==fileAt(e.relatedTarget))model?.trace(fileAt(e.relatedTarget));
  },{signal});
  const blocked=e=>!active()||!model||!!e.target.closest?.('[data-canvas-input],input,button,textarea');
  const pan=bindCanvasPan(viewport,camera,{screenPixels:true,point:local,blocked,
    onStart(){viewport.focus({preventScroll:true});},
    onMove(){manual=true;viewport.dataset.moving='true';},
    onEnd(){delete viewport.dataset.moving;}
  });
  viewport.addEventListener('wheel',e=>{
    if(blocked(e)||e.defaultPrevented||pan.active||e.buttons||doc.querySelector('dialog:modal'))return;
    e.preventDefault();e.stopPropagation();
    zoom(canvasWheelFactor(e,viewport.clientHeight),local({x:e.clientX,y:e.clientY}));
  },{signal,passive:false,capture:true});
  viewport.addEventListener('dblclick',e=>{if(!blocked(e)&&!e.target.closest('[data-inspect]'))fit(true);},{signal});
  viewport.addEventListener('keydown',e=>{
    if(blocked(e)||e.ctrlKey||e.metaKey||e.altKey||e.target!==viewport)return;
    const offset={w:[0,88],a:[88,0],s:[0,-88],d:[-88,0]}[e.key.toLowerCase()];
    if(offset){
      manual=true;
      const p=camera.state;camera.go({...p,x:p.x+offset[0],y:p.y+offset[1]},135);
    }else if(e.key==='0')fit(true);
    else if(['=','+','-'].includes(e.key))zoom(e.key==='-'?.8:1.25,center());
    else return;
    e.preventDefault();e.stopPropagation();
  },{signal});
  function warn(message){note.textContent=message;note.hidden=!message;}
  function clear(){
    inspection.reset();projects.close();
    if(model&&manual&&previousSize&&root.dataset.projectId){
      cameras.set(root.dataset.projectId,{key:model.key,pos:camera.state,...previousSize});
      if(cameras.size>16)cameras.delete(cameras.keys().next().value);
    }
    observer.disconnect();camera.cancel();pan.reset();win.cancelAnimationFrame(resizeFrame);
    clearTimeout(animationTimer);queue=[];animated='';manual=false;previousSize=null;
    model=null;last=null;cursor='';world.replaceChildren();root.removeAttribute('data-mapped');
    delete world.dataset.working;
  }
  function assign(id){
    if((root.dataset.projectId||null)===id)return;
    clear();live=null;
    if(id)root.dataset.projectId=id;else delete root.dataset.projectId;
    doc.dispatchEvent(new win.CustomEvent('code-project-change',{detail:{projectId:id}}));
  }
  function presence(){
    if(!model)return;
    const busy=live?.working&&live?.id===root.dataset.projectId;
    world.dataset.working=String(!!busy);
    // Presence is transient. Do not hide outstanding review or indexing work.
    const text=indexState(last);
    if(model.status.textContent!==text)model.status.textContent=text;
    for(const row of model.scroll.querySelectorAll('.map-step')){
      const working=!!(busy&&(row.dataset.author==='executor'?live.executor:live.observer));
      row.toggleAttribute('data-busy',working);
      const phase=row.querySelector('.map-phase');
      const label=working?'工作中':phase.dataset.at;
      if(phase.textContent!==label)phase.textContent=label;
    }
  }
  function light(step){
    if(!model)return;
    const target=step?.path;
    for(const [p,n] of model.elements)n.toggleAttribute('data-current',p===target);
    for(const w of model.wires){
      const lit=target&&w.ends.has(target);
      w.path.classList.toggle('lit',!!lit);w.pulse.classList.toggle('lit',!!lit);
      w.path.setAttribute('marker-end','url(#code-arrow-'+(lit?'lit':w.type)+')');
    }
    for(const row of model.graph.querySelectorAll('.map-step,.map-branch.activity')){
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
  function render(data){
    if(!data?.connected||!(data.files||data.steps?.length||data.documents||data.pending)){clear();return;}
    const prev=model,previous=last?.steps||[],focus=doc.activeElement?.dataset.inspect;
    const keys=new Set(previous.map(receiptKey));
    const newest=previous[0]?.at||0;
    const fresh=prev?(data.steps||[]).filter(s=>s.at>=newest&&!keys.has(receiptKey(s))).slice(0,6).reverse():[];
    model=paintMap(world,data,prev||{});last=data;
    if(prev!==model)observer.disconnect();
    root.dataset.mapped='true';presence();
    const saved=!prev&&cameras.get(root.dataset.projectId);
    if(saved&&saved.key===model.key){
      const {clientWidth:w,clientHeight:h}=model.stage;
      manual=true;
      if(w>0&&h>0){
        bar.fitWidth(Math.max(0,w-36));
        previousSize={w,h};
        camera.set({...saved.pos,x:saved.pos.x+(w-saved.w)/2,y:saved.pos.y+(h-saved.h)/2});
      }else{
        previousSize={w:saved.w,h:saved.h};
        camera.set({...saved.pos});
      }
    }else if(!prev||!model.same&&!manual)fit(!!prev);
    // set/go skip an unchanged camera. A replaced graph still needs its
    // first transform, even at the same zoom or while the camera eases.
    if(!model.graph.style.transform)camera.repaint();
    if(focus&&prev!==model)model.targets.get(focus)?.focus({preventScroll:true});
    inspection.refresh(prev===model);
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
      if(!root.dataset.projectId||!cursor){
        const result=await api.codeProject();
        if(ticket!==epoch||!active())return;
        if(!result?.ok||!result.value?.id)throw Error(result?.error?.message||'无法打开项目');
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
        if(data?.connected||last?.connected!==false)render(data);
        last=data;cursor=data?.stamp||'';
      }else if(more)stalled++;
      warn('');
    }catch(error){
      if(ticket!==epoch||!active())return;
      if(String(error.message).includes('切换'))assign(null);
      clear();warn(error.message);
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
    if(!active()||!e.detail?.id||e.detail.id!==root.dataset.projectId)return;
    live=e.detail;presence();
    if(loading)requested=true;else schedule(70);
  },{signal});
  doc.addEventListener('workspace-view-change',show,{signal});
  doc.addEventListener('visibilitychange',show,{signal});
  doc.addEventListener('code-map-refresh',start,{signal});
  show();
  return {open,close(){epoch++;events.abort();clearTimeout(timer);clear();bar.destroy();pan.destroy();}};
}
