// AI-CHAIN: workspace.canvas -> lib.canvas | Render visible coordinate labels without mounting a set of tiles on every threshold crossing.
import {unproject} from '../../../../中枢/UI/infinite-canvas.mjs';
import {cell,gridAt,gridPoint,layoutFolder,removeFromGroup} from './scene.mjs';

export function coordinates({viewport,doc,win,camera,active,signal,bounds,grid}){
  // The ruler is a screen-sized projection of the world. Screen-space
  // labels stay sharp and the DOM card tree does not move between parents.
  const layer=doc.createElement('canvas');
  layer.className='ws-ruler';layer.setAttribute('aria-hidden','true');
  layer.hidden=true;layer.width=layer.height=1;viewport.prepend(layer);
  const pen=layer.getContext('2d');
  // Zooming and dragging never opt the user in. G is a temporary preview.
  let enabled=false,held=false,drag=false,ink,font;
  function hide(){
    if(layer.hidden)return;
    layer.hidden=true;layer.width=layer.height=1;
  }
  function toggle(){
    grid.setAttribute('aria-pressed',String(enabled));
    grid.title=enabled?'隐藏画布坐标':'显示画布坐标';
    grid.setAttribute('aria-label',grid.title);
    paint();
  }
  grid.addEventListener('click',()=>{enabled=!enabled;held=false;toggle();},{signal});
  toggle();
  function paint(state=camera.state){
    const {width,height}=bounds,guide=held||drag,{x,y,scale}=state;
    if(!(enabled||held)||!active()||!width||!height)return hide();
    const dpr=Math.min(win.devicePixelRatio||1,Math.sqrt(12000000/(width*height)));
    const w=Math.ceil(width*dpr),h=Math.ceil(height*dpr);
    if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h;}
    if(!ink){
      const css=win.getComputedStyle(viewport);
      ink=css.color;font=css.fontFamily;
    }
    pen.clearRect(0,0,w,h);layer.hidden=false;
    const a=unproject({x:0,y:0},state);
    const i0=Math.floor(a.x/cell.width),j0=Math.floor(a.y/cell.height);
    const columns=Math.ceil(width/(cell.width*scale))+1,rows=Math.ceil(height/(cell.height*scale))+1;
    pen.save();
    pen.scale(dpr,dpr);pen.globalAlpha=guide ? .42 : .32;
    pen.strokeStyle=pen.fillStyle=ink;pen.lineWidth=Math.max(1/dpr,scale);
    pen.font='500 '+Math.max(11,Math.min(22,27*scale))+'px '+font;pen.textBaseline='top';
    if(guide)pen.beginPath();
    for(let j=j0;j<j0+rows;j++){
      const top=y+j*cell.height*scale;
      if(guide){pen.moveTo(0,top);pen.lineTo(width,top);}
      for(let i=i0;i<i0+columns;i++){
        const left=x+i*cell.width*scale;
        if(guide&&j===j0){pen.moveTo(left,0);pen.lineTo(left,height);}
        pen.fillText(gridAt({x:i*cell.width,y:j*cell.height}),left+21*scale,top+16*scale);
      }
    }
    if(guide)pen.stroke();
    pen.restore();
  }
  function reset(){held=drag=false;ink=null;hide();}
  doc.addEventListener('workspace-theme-change',()=>{ink=null;paint();},{signal});
  function editable(e){return !!e.target?.closest?.('input,textarea,[contenteditable],[data-canvas-modal],[data-canvas-input]');}
  doc.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||!active()||editable(e)||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.key.toLowerCase()!=='g')return;
    held=true;paint();
  },{signal});
  win.addEventListener('keyup',e=>{if(held&&e.key.toLowerCase()==='g'){held=false;paint();}},{signal});
  win.addEventListener('blur',()=>{if(held||drag){held=drag=false;paint();}},{signal});
  return {paint,reset,track(moving){drag=moving;paint();}};
}

export function shiftDomain(scene,dx,dy){
  for(const p of [scene.expert,...scene.placements.filter(p=>p.domainId===scene.expert.id),...scene.folders.filter(f=>f.domainId===scene.expert.id)]){
    p.x+=dx;p.y+=dy;
  }
}
export function moveToCell(scene,object,label){
  const point=gridPoint(label);
  if(!point)throw Error('请输入画布坐标，如 C2');
  if(object===scene.expert){
    shiftDomain(scene,point.x-48-object.x,point.y-38-object.y);
  }else{
    if(object.placementId){
      if(object.containerId)removeFromGroup(scene,object);
      scene.selected=[object.placementId];
    }
    object.x=point.x-93;object.y=point.y-96;
    object.domainId=scene.fullCanvas?scene.expert.id:'';
    if(object.ids){layoutFolder(scene,object);scene.selected=[];}
  }
  return point;
}
