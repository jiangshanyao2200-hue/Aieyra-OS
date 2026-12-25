// AI-NODE: os.desktop | OS 应用桌面 | #os-launcher | contacts.session, workspace.entry, workspace.servers
// AI-CHAIN: os.home -> os.desktop | 折叠 Eyra 后显示公共工具 | contacts, workspace | contacts.session, workspace.entry
// AI-CHAIN: os.desktop -> os.matrix | 打开环境与 Windows 终端 | workspace | workspace.computer
// AI-CHAIN: os.desktop -> os.matrix-library | 查阅授权与成果 | workspace | workspace.library
// AI-CHAIN: os.desktop -> lib.canvas | Desktop icons use a single camera below the OS chrome. | workspace | workspace.entry
import {gesture,cancelGesture} from '../workspace/gesture.mjs';
import {mountProgramIcon} from '../../Client/Desktop/ui/program-icons.mjs';
import {canvasControl,onCanvasScrollbar,bindCanvasFocus,bindCanvasPan,canvasWheelFactor,createCanvasCamera,createCanvasToolbar,unproject} from '../../../../中枢/UI/infinite-canvas.mjs';
import {setControlIcon} from '../../Client/Desktop/ui/interaction.mjs';
import {motionAllowed,animateUI,cancelMotion} from '../../Client/Desktop/ui/motion.mjs';
// Applications keep their existing entry points, user grants and native views.
const artwork={
 terminal:['终端','#a8edc6'],environment:['环境','#c1b2ff'],library:['工具库','#ffcf88'],servers:['服务器管理','#b3c6ff']
};
export function desktopIcon(id){
 const [label,tint]=artwork[id],host=document.createElement('span');
 mountProgramIcon(host,id);
 return {svg:host.firstElementChild,label,tint};
}
// The navigation strip never enters the camera transform. Only objects the
// user has opened have world coordinates. A pan is never undone by folding.
export function desktopDrop(view,cam,size,peers=[]){
 const k=cam.scale,w=view.width/k,h=view.height/k;
 const left=-cam.x/k,top=-cam.y/k;
 const dx=Math.max(0,(w-size.width)/2),dy=Math.max(0,(h-size.height)/2);
 const x=left+Math.max(10/k,dx),y=top+Math.max(10/k,dy*.85);
 let best;
 // Prefer an unoccupied slot. If a window fills the view, stagger the
 // headings instead of pushing existing work out of the way.
 for(const [i,j] of [[0,0],[1,1],[-1,-1],[1,-1],[-1,1],[0,1],[0,-1],[1,0],[-1,0]]){
  const px=x+i*Math.max(0,dx-12/k),py=y+j*Math.max(0,dy*.85-10/k);
  let score=0;
  for(const p of peers){
   const overlap=Math.max(0,Math.min(px+size.width,p.x+p.width)-Math.max(px,p.x))*
    Math.max(0,Math.min(py+size.height,p.y+p.height)-Math.max(py,p.y));
   score+=overlap/Math.max(1,size.width*size.height);
   if(Math.hypot(px-p.x,py-p.y)*k<38)score+=4;
  }
  if(!best||score<best.score)best={x:px,y:py,score};
  if(!score)break;
 }
 return {x:best.x,y:best.y};
}

// 在捕获阶段处理纵向滚轮，避免终端、输入框或可滚动面板仅凭悬停抢走画布。
export function bindDesktopZoom(root,{camera,point,controls=[],blocked=()=>false,signal}){
 const active=()=>!root.inert&&!root.ownerDocument.querySelector('dialog:modal');
 const cursor=event=>point({x:event.clientX,y:event.clientY});
 const focus=bindCanvasFocus(root,{active,signal,
  resolve(target,event){
   const frame=target.closest('.os-float[data-window]');
   if(!frame||target.closest('.os-caption-control,.os-caption-icon'))return null;
   if(canvasControl(target)||target.closest('.os-window-grip,[data-folding],[inert]')||onCanvasScrollbar(event))return;
   return frame;
  },
  onChange(frame){if(frame)camera.cancel();},
  onZoom(frame,k,event){frame.zoomCard(k,unproject(cursor(event),camera.state));}
 });
 function wheel(event){
  if(event.defaultPrevented||!active()||blocked())return;
  const k=canvasWheelFactor({deltaY:event.deltaY||event.deltaX,deltaMode:event.deltaMode},event.deltaY?root.clientHeight:root.clientWidth);
  if(k===1)return;
  event.preventDefault();event.stopPropagation();
  if(focus.target?.hasAttribute('data-folding'))focus.clear();
  if(!focus.zoom(k,event))camera.zoom(k,cursor(event),125);
 }
 for(const node of [root,...controls])node.addEventListener('wheel',wheel,{capture:true,passive:false,signal});
 return focus;
}

function desktopCanvas(root,clock,toggle){
 const view=document.createElement('div'),world=document.createElement('div'),tools=document.createElement('nav');
 const pane=document.getElementById('system-windows');
 view.className='os-viewport';world.className='os-world';
 world.append(clock,pane);view.append(world);root.append(view);
 tools.className='os-camera';tools.setAttribute('aria-label','首页画布');
 document.body.append(tools);
 const abort=new AbortController(),{signal}=abort;
 const origin={x:0,y:0,scale:1},min=.3,max=3;
 const center=()=>({x:view.clientWidth/2,y:view.clientHeight/2});
 const point=({x,y})=>{const r=view.getBoundingClientRect();return {x:x-r.left,y:y-r.top};};
 const bar=createCanvasToolbar(tools,{min,max,setControlIcon,zoom:k=>camera.zoom(k,center(),150),
  fit:reset,fitLabel:'查看全部'});
 const camera=createCanvasCamera({min,max,clock:window,reduced:()=>!motionAllowed(document),paint({x,y,scale}){
  world.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
  pane.canvasScale=scale;bar.update(scale);
 }});
 root.classList.add('canvas-surface');root.dataset.localZoom='';root.tabIndex=-1;
 let moving=false,clockAt=null;
 const size=()=>({width:view.clientWidth,height:view.clientHeight});
 const frames=()=>[...pane.querySelectorAll('.os-float-layer:not([hidden]) .os-float[data-window]')];
 const box=node=>node.cardBox?.()||{x:node.offsetLeft,y:node.offsetTop,width:node.offsetWidth,height:node.offsetHeight};
 const focus=bindDesktopZoom(root,{camera,point,controls:[toggle.parentElement,tools],signal,
  blocked:()=>moving||root.dataset.dragging||pane.querySelector('[data-moving]')});
 function placeClock(at){
  clock.style.left=at.x+'px';clock.style.top=at.y+'px';
 }
 function placement(dimensions,skip){
  const peers=frames().filter(el=>el!==skip&&el.dataset.maximized!=='true').map(box);
  if(!clock.hidden&&skip!==clock)peers.push(box(clock));
  return desktopDrop(size(),camera.state,dimensions,peers);
 }
 pane.dropCard=placement;
 pane.centerCard=()=>pane.querySelector('.os-float-layer:not([hidden]) .os-float[data-maximized=true]')?camera.set(origin):camera.go(origin,185);
 pane.canReach=node=>{
  const r=node.getBoundingClientRect(),v=view.getBoundingClientRect();
  if(!r.width||!v.width)return false;
  const reachX=r.left>=v.left-3&&(r.right<=v.right+3||(r.width>v.width-16&&r.left<=v.left+24));
  const reachY=r.top>=v.top-3&&r.top<v.bottom-Math.min(44,r.height)&&(r.bottom<=v.bottom+3||(r.height>v.height-16&&r.top<=v.top+24));
  return reachX&&reachY;
 };
 pane.frameCard=frame=>{
  camera.cancel();
  const r=view.getBoundingClientRect(),f=frame.getBoundingClientRect();
  if(!r.width||!f.width)return;
  const {x,y,scale}=camera.state;
  const shift=(a,b,c,d)=>a<c?c-a:b>d?Math.max(c-a,d-b):0;
  const dx=shift(f.left,f.right,r.left+8,r.right-8),dy=shift(f.top,f.bottom,r.top+8,r.bottom-8);
  if(Math.abs(dx)+Math.abs(dy)>1)camera.go({scale,x:x+dx,y:y+dy},205);
 };
 function reset(){
  if(moving)cancelGesture(document);
  focus.clear();
  for(const frame of pane.querySelectorAll('.os-float[data-window]'))frame.zoomCard();
  const items=frames().map(box);
  if(!clock.hidden)items.push(box(clock));
  if(!items.length||pane.querySelector('[data-active][data-maximized=true]'))return pane.centerCard();
  if(view.clientWidth<=0||view.clientHeight<=0)return;
  const l=Math.min(...items.map(p=>p.x)),r=Math.max(...items.map(p=>p.x+p.width));
  const t=Math.min(...items.map(p=>p.y)),b=Math.max(...items.map(p=>p.y+p.height));
  const scale=Math.max(min,Math.min(1,Math.max(1,view.clientWidth-28)/Math.max(1,r-l),Math.max(1,view.clientHeight-28)/Math.max(1,b-t)));
  const c=center();
  camera.go({scale,x:c.x-(l+r)*scale/2,y:c.y-(t+b)*scale/2},220);
 }
 function clockVisible(on){
  if(moving)cancelGesture(document);
  const existing=getComputedStyle(clock).opacity;
  cancelMotion(clock,'clock');
  toggle.setAttribute('aria-expanded',String(on));
  clock.inert=!on;clock.toggleAttribute('data-raised',on);
  if(on){
   const first=clock.hidden;
   clock.hidden=false;
   if(!clockAt)clockAt=placement(box(clock),clock);
   placeClock(clockAt);
   pane.frameCard(clock);
   animateUI(clock,[{opacity:first?0:existing,translate:'0 -9px'},{opacity:1,translate:'0 0'}],{key:'clock',duration:210});
  }else{
   const a=animateUI(clock,[{opacity:existing},{opacity:0,translate:'0 -7px'}],{key:'clock',duration:155});
   const done=()=>{if(clock.inert)clock.hidden=true;};
   if(a)a.finished.then(done,done);else done();
  }
 }
 toggle.addEventListener('click',e=>{
  if(!clock.inert&&!clock.hidden&&!pane.canReach(clock)){
   pane.frameCard(clock);
   if(e.detail===0)clock.focus({preventScroll:true});
   return;
  }
  const opening=toggle.getAttribute('aria-expanded')!=='true';
  clockVisible(opening);
  if(opening&&e.detail===0)clock.focus({preventScroll:true});
 },{signal});
 clock.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();clockVisible(false);toggle.focus({preventScroll:true});return;}
  const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(!d||!clockAt)return;
  e.preventDefault();const step=(e.shiftKey?48:8)/camera.state.scale;
  placeClock(clockAt={x:clockAt.x+d[0]*step,y:clockAt.y+d[1]*step});
 },{signal});
 clock.addEventListener('pointerdown',e=>{
  if(e.button||!e.isPrimary||root.inert||!clockAt)return;
  camera.cancel();cancelMotion(clock,'clock');clock.dataset.raised='';
  const k=camera.state.scale,start=clockAt;
  const at=d=>({x:start.x+d.x/k,y:start.y+d.y/k});
  const finish=()=>{moving=false;delete clock.dataset.moving;};
  gesture(e,{start(){moving=true;clock.dataset.moving='';},move:d=>placeClock(at(d)),
   end(d){placeClock(clockAt=at(d));finish();},cancel(){placeClock(start);finish();}});
 },{signal});
 const lowerClock=()=>clock.removeAttribute('data-raised');
 pane.addEventListener('pointerdown',lowerClock,{capture:true,signal});
 document.getElementById('os-launcher').addEventListener('click',lowerClock,{capture:true,signal});
 pane.addEventListener('pointerdown',e=>{if(e.target.closest('.os-caption,.os-caption-icon,.os-window-grip'))camera.cancel();},
  {capture:true,signal});
 const pan=bindCanvasPan(root,camera,{point,screenPixels:true,
  blocked:e=>root.inert||canvasControl(e.target)||!!e.target.closest('.os-clock,.os-float'),
  onMove:()=>{root.dataset.dragging='true';},onEnd:()=>{delete root.dataset.dragging;}});
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.key!=='Escape'||root.inert||clock.inert||clock.hidden||
     pane.querySelector('.os-float-layer:not([hidden])')||document.querySelector('dialog[open],:popover-open'))return;
  e.preventDefault();clockVisible(false);toggle.focus({preventScroll:true});
 },{signal});
 return {show(visible){
  tools.hidden=!visible;
  if(!visible){if(moving)cancelGesture(document);focus.clear();pan.reset();camera.cancel();}
 },close(){abort.abort();pan.destroy();camera.cancel();bar.destroy();tools.remove();}};
}

export function setupLauncher(api,actions,report){
 const root=document.getElementById('os-home'),bar=document.getElementById('os-tasks');
 const dock=document.createElement('div'),toggle=document.createElement('button');
 bar.setAttribute('aria-label','首页时钟和程序');
 const clock=document.createElement('time');
 clock.className='os-clock';clock.id='os-clock';clock.hidden=true;clock.inert=true;clock.tabIndex=0;
 clock.title='拖动时钟，方向键微调，Esc 收起';
 toggle.id='os-time';toggle.type='button';toggle.title='画布时钟';
 toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',clock.id);
 for(const el of [toggle,clock])el.append(document.createElement('span'),document.createElement('span'));
 dock.id='os-launcher';bar.append(toggle,dock);
 const canvas=desktopCanvas(root,clock,toggle);
 void api.computer({action:'public_tools'}).then(result=>{
  if(!result.ok)throw Error(result.error);
  for(const {id,name} of result.tools){
   const open=actions[id];if(!open)continue;
   const {svg,tint}=desktopIcon(id);
   const button=document.createElement('button'),icon=document.createElement('span');
   button.type='button';button.id='launch-'+id;button.dataset.app=id;icon.append(svg);
   button.setAttribute('aria-label',name);button.dataset.label=name;
   button.style.setProperty('--launch-color',tint);button.setAttribute('aria-expanded','false');
   button.append(icon);
   button.onclick=async()=>{try{await open();}catch(e){report(e.message);}};
   dock.append(button);
  }
  bar.dispatchEvent(new Event('launcher-ready'));
 }).catch(e=>report(e.message));
 const format=new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'short'});
 let timer;
 const tick=()=>{
  clearTimeout(timer);
  if(root.inert||document.hidden||document.body.dataset.visible==='false')return;
  const now=new Date(),time=now.toTimeString().slice(0,5),date=format.format(now);
  for(const el of [clock,toggle]){
   if(el.firstChild.textContent!==time)el.firstChild.textContent=time;
   if(el.lastChild.textContent!==date)el.lastChild.textContent=date;
  }
  clock.dateTime=now.toISOString();
  toggle.setAttribute('aria-label',time+' '+date+'，画布时钟');
  timer=setTimeout(tick,60020-now.getTime()%60000);
 };
 const update=()=>{
  const visible=document.body.dataset.view==='home'&&document.body.dataset.chatExpanded==='false';
  const enter=visible&&root.dataset.desktopVisible!=='true';
  root.inert=!visible;bar.hidden=!visible;canvas.show(visible);root.dataset.desktopVisible=String(visible);
  if(enter)animateUI(bar,[{opacity:0},{opacity:1}],{key:'desktop-enter',duration:190});
  tick();
 };
 const observer=new MutationObserver(update);
 observer.observe(document.body,{attributes:true,attributeFilter:['data-view','data-chat-expanded','data-visible']});
 document.addEventListener('visibilitychange',update);update();
 return ()=>{canvas.close();clearTimeout(timer);observer.disconnect();document.removeEventListener('visibilitychange',update);};
}
