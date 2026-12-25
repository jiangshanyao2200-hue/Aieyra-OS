// AI-CHAIN: settings.main -> lib.canvas | Wheel zooms the entire settings canvas. Tab may pan a field into view without changing its scale. | appearance | appearance.corners
import {createCanvasCamera,bindCanvasPan,createCanvasToolbar,canvasWheelFactor,canvasControl,onCanvasScrollbar} from '../../../../中枢/UI/infinite-canvas.mjs';
import {setControlIcon} from '../../Client/Desktop/ui/interaction.mjs';
import {motionAllowed} from '../../Client/Desktop/ui/motion.mjs';

const popups='[popover],.glass-select-list,.glass-color-panel,dialog[open]:not(#onboarding),[role=listbox],[role=menu]';
const editing='input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox],[role=slider],[role=spinbutton],.paper-quick';
const origin={x:0,y:0,scale:1};
const homePose=({x,y,scale})=>Math.abs(x)<1e-7&&Math.abs(y)<1e-7&&Math.abs(scale-1)<1e-12;

export function mountSettingsCanvas(doc){
 const win=doc.defaultView,viewport=doc.getElementById('view-content'),pane=doc.getElementById('onboarding');
 const abort=new win.AbortController(),signal=abort.signal;
 viewport.dataset.settingsCanvas='';viewport.dataset.localZoom='';viewport.tabIndex=-1;
 viewport.setAttribute('aria-label','设置画布。拖动空白平移，滚轮缩放全图。按加减键缩放，按 0 复位。');
 const tools=doc.createElement('nav');tools.className='settings-camera';
 tools.setAttribute('aria-label','设置画布操作');viewport.parentElement.append(tools);
 const min=.26,max=2.5;
 let x0=0,y0=0,w=0,h=0,paneW=0,paneH=0,focusFrame=0;
 const center=()=>({x:w/2,y:h/2});
 const point=({x,y})=>{const b=viewport.getBoundingClientRect();return {x:x-b.left,y:y-b.top};};
 const bar=createCanvasToolbar(tools,{min,max,setControlIcon,zoom,fit:home,fitLabel:'复位设置画布'});
 const camera=createCanvasCamera({min,max,clock:win,reduced:()=>!motionAllowed(doc),
  constrain:pose=>homePose(pose)?origin:pose,
  paint:({x,y,scale})=>{
   // Avoid transforming the fixed editor at 1:1. Native menus and text stay
   // on their original device pixel grid, with no remount or scroll reset.
   const base=x===0&&y===0&&scale===1;
   const left=x+x0*scale,top=y+y0*scale;
   pane.style.transform=base?'':'translate('+(left-x0)+'px,'+(top-y0)+'px) scale('+scale+')';
   const offscreen=left+paneW*scale<2||left>w||top+paneH*scale<2||top>h;
   if(pane.inert!==offscreen)pane.inert=offscreen;
   viewport.toggleAttribute('data-zooming',camera.moving);
   viewport.dataset.camera=[x.toFixed(1),y.toFixed(1),scale.toFixed(4)].join(',');
   bar.update(scale);
 }});
 function cancelFocus(){if(focusFrame)win.cancelAnimationFrame(focusFrame);focusFrame=0;}
 function zoom(amount){cancelFocus();camera.zoom(amount,center(),138);}
 function home(){cancelFocus();camera.go(origin,184);}
 function stop(){cancelFocus();camera.cancel();viewport.removeAttribute('data-zooming');}
 function layout(){
  if(!viewport.clientWidth||!viewport.clientHeight)return;
  const {x,y,scale}=camera.state;
  const dw=w?viewport.clientWidth-w:0,dh=h?viewport.clientHeight-h:0;
  w=viewport.clientWidth;h=viewport.clientHeight;
  // The centred editor can start at a half pixel. Remove the last camera
  // translation from the measured box rather than rounding its offset.
  const box=pane.getBoundingClientRect(),view=viewport.getBoundingClientRect();
  x0=box.left-view.left-x-x0*(scale-1);y0=box.top-view.top-y-y0*(scale-1);
  paneW=box.width/scale;paneH=box.height/scale;
  if((dw||dh)&&scale!==1&&!camera.moving){
   camera.set({x:x+dw*(1-scale)/2,y:y+dh*(1-scale)/2,scale});
   return;
  }
  camera.repaint();
 }
 // Freeze the displayed geometry before an editor, slider or button takes
 // the press. A control must not slide out from under a pending click.
 viewport.addEventListener('pointerdown',stop,{capture:true,signal});
 const pan=bindCanvasPan(viewport,camera,{
  point,screenPixels:true,accept:e=>e.button===0||e.button===1,
  blocked:e=>canvasControl(e.target)||!!e.target.closest(popups)||onCanvasScrollbar(e)||!!doc.querySelector('dialog:modal,.glass-select[aria-expanded=true]'),
  onMove(){viewport.dataset.dragging='true';},
  onEnd(){delete viewport.dataset.dragging;}
 });
 viewport.addEventListener('dragstart',e=>{if(pan.active)e.preventDefault();},{signal});
 // The viewport is deliberately clipped. After Tab and native field scrolling,
 // pan only the missing distance so the focused control stays on screen.
 pane.addEventListener('focusin',e=>{
  if(doc.body.dataset.inputMode!=='keys'||pan.active||e.target.closest(popups)||homePose(camera.state))return;
  stop();
  focusFrame=win.requestAnimationFrame(()=>{
   focusFrame=0;
   if(doc.activeElement!==e.target||doc.hidden||pan.active)return;
   const r=e.target.getBoundingClientRect(),v=viewport.getBoundingClientRect();
   const reveal=(start,end,size)=>start<0?12-start:end>size?Math.max(12-start,size-12-end):0;
   const dx=reveal(r.left-v.left,r.right-v.left,w),dy=reveal(r.top-v.top,r.bottom-v.top,h);
   if(dx||dy){
    const {x,y,scale}=camera.state;
    camera.go({x:x+dx,y:y+dy,scale},115);
   }
  });
 },{signal});
 viewport.addEventListener('wheel',e=>{
  if(e.defaultPrevented||doc.querySelector('dialog:modal'))return;
  cancelFocus();
  // Chromium may keep the original target for a whole trackpad burst. Hit
  // test once; during zoom the editor can move underneath a stationary cursor.
  const under=doc.elementFromPoint(e.clientX,e.clientY);
  if(!under||!viewport.contains(under)||pan.active||e.buttons){if(camera.moving)stop();e.preventDefault();return;}
  if(under.closest(popups)){
   if(camera.moving)stop();
   if(e.ctrlKey||e.metaKey||!e.target.closest(popups))e.preventDefault();
   return;
  }
  if(doc.querySelector('.glass-select[aria-expanded=true]')){if(camera.moving)stop();e.preventDefault();return;}
  e.preventDefault();e.stopPropagation();
  const factor=canvasWheelFactor({deltaY:e.deltaY||e.deltaX,deltaMode:e.deltaMode},e.deltaY?h:w);
  if(factor===1)return;
  camera.zoom(factor,point({x:e.clientX,y:e.clientY}),Math.min(130,48+Math.abs(Math.log(factor))*270));
 },{capture:true,signal,passive:false});
 doc.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||pan.active||
    !e.target.closest||e.target.closest(editing)||e.target.closest(popups)||doc.querySelector('dialog:modal,.glass-select[aria-expanded=true]'))return;
  if(e.key==='0'||e.key==='Escape'&&(camera.moving||!homePose(camera.state)))home();
  else if(e.key==='+'||e.key==='=')zoom(1.25);
  else if(e.key==='-')zoom(.8);
  else return;
  e.preventDefault();e.stopPropagation();
 },{capture:true,signal});
 const resize=new win.ResizeObserver(layout);resize.observe(viewport);resize.observe(pane);
 layout();
 return {hide(){pan.reset();stop();},close(){
  resize.disconnect();pan.destroy();stop();abort.abort();bar.destroy();tools.remove();delete viewport.dataset.localZoom;delete viewport.dataset.settingsCanvas;pane.style.transform='';pane.inert=false;
 }};
}
