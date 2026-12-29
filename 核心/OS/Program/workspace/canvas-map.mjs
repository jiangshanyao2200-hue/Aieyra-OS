// AI-CHAIN: workspace.canvas -> lib.canvas | The overview draws geometry only, independently of Iris's context.
import {button,el} from './elements.mjs';
import {gesture} from './gesture.mjs';
import {cardSize,domainId} from './scene.mjs';

export function overview(rects){
  if(!rects.length)return null;
  let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity;
  for(const r of rects){
    x=Math.min(x,r.x);y=Math.min(y,r.y);
    right=Math.max(right,r.x+r.width);bottom=Math.max(bottom,r.y+r.height);
  }
  const width=Math.max(1,right-x),height=Math.max(1,bottom-y);
  const scale=Math.min(216/width,122/height);
  return {x,y,width,height,scale,left:116-(x+width/2)*scale,top:69-(y+height/2)*scale};
}

// Keep all four sides inside the map even when a wide view surrounds the
// entire project. Pin a small marker to the nearest edge when far away.
export function mapWindow(model,{x,y,scale},bounds){
  const k=model.scale/scale;
  const left=model.left-x*k,top=model.top-y*k;
  const right=left+bounds.width*k,bottom=top+bounds.height*k;
  const x1=Math.max(3,Math.min(left,223)),y1=Math.max(3,Math.min(top,129));
  return [x1,y1,Math.max(6,Math.min(right,229)-x1),Math.max(6,Math.min(bottom,135)-y1)];
}

export function createCanvasMap(ctx,nav,offsetFor){
  const panel=el('section','ws-map ws-glass'),drawing=el('canvas'),foot=el('footer');
  const trigger=button('',()=>show(panel.hidden),'ws-map-button');
  trigger.title='画布地图';trigger.setAttribute('aria-label',trigger.title);
  trigger.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15"/></svg>';
  nav?.insertBefore(trigger,nav.querySelector('.ws-find'));
  const all=button('全图',()=>{
    if(!model)return;
    const {x,y,width,height}=model;
    ctx.center({x:x+width/2,y:y+height/2},{scale:Math.max(.25,Math.min(1.4,(ctx.bounds.width-66)/width,(ctx.bounds.height-96)/height))});
  });
  const count=el('small');
  // The shared corner toolbar fades while the pointer is over the map.
  // Keep a close control on the panel itself and restore canvas shortcuts.
  function dismiss(){
    show(false);
    ctx.viewport.focus({preventScroll:true});
  }
  const close=button('',dismiss,'ws-map-close');
  close.title='收起画布地图';close.setAttribute('aria-label',close.title);
  close.innerHTML='<svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14"><path d="M4 4l8 8m0-8-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  foot.append(count,all,close);
  drawing.width=464;drawing.height=276;drawing.tabIndex=0;
  drawing.setAttribute('aria-label','画布地图，点按定位，方向键平移');
  drawing.title='点击定位，拖动平移';
  panel.dataset.canvasInput='';panel.setAttribute('aria-label','画布地图');
  panel.append(drawing,foot);ctx.overlay.append(panel);
  const plane=el('canvas');plane.width=drawing.width;plane.height=drawing.height;
  let model;
  function show(on){
    panel.hidden=!on;trigger.setAttribute('aria-expanded',String(on));
    if(on)refresh();else model=null;
    ctx.queueNotice();
  }
  function refresh(){
    if(panel.hidden||!ctx.scene||ctx.suspended)return;
    const s=ctx.scene,rects=[];
    for(const p of [...s.folders,...s.placements]){
      const off=offsetFor(p),k=ctx.lens.scale(p),size=cardSize(s,p);
      rects.push({x:p.x+off.x,y:p.y+off.y,width:size.width*k,height:size.height*k,
        kind:!p.artifactId?'container':p.domainId===domainId?'image':'outer'});
    }
    model=overview(rects.length?rects:[{x:0,y:0,width:ctx.bounds.width,height:ctx.bounds.height}]);
    count.textContent=s.placements.length+' 张';
    const c=plane.getContext('2d'),{left,top,scale}=model;
    c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,232,138);
    for(const r of rects){
      const x=left+r.x*scale,y=top+r.y*scale,w=Math.max(2,r.width*scale),h=Math.max(2,r.height*scale);
      c.fillStyle=({domain:'#7dabff30',container:'#95c9ff30',image:'#add7ff',outer:'#ded9c8'})[r.kind];
      c.fillRect(x,y,w,h);
      if(r.kind==='domain'||r.kind==='container'){
        c.strokeStyle=r.kind==='domain'?'#79a5f7':'#cce7ff90';c.strokeRect(x,y,w,h);
      }
    }
    paint(ctx.camera.state);
  }
  function paint({x,y,scale}){
    if(!model)return;
    const c=drawing.getContext('2d');
    c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,232,138);c.drawImage(plane,0,0,232,138);
    const viewport=mapWindow(model,ctx.storedCamera({x,y,scale}),{width:ctx.bounds.width-ctx.bounds.left,height:ctx.bounds.height});
    c.fillStyle='#f6fbff12';c.fillRect(...viewport);c.strokeStyle='#fff';c.lineWidth=1.3;c.strokeRect(...viewport);
  }
  drawing.onpointerdown=e=>{
    if(!model||e.button!==0)return;
    const scene=ctx.scene,r=drawing.getBoundingClientRect(),before={...ctx.camera.state};
    const point=event=>({x:((event.clientX-r.left)*232/r.width-model.left)/model.scale,
      y:((event.clientY-r.top)*138/r.height-model.top)/model.scale});
    const move=event=>{
      if(!model||ctx.scene!==scene)return;
      const p=point(event),scale=before.scale;
      ctx.camera.set({x:ctx.middlePoint().x-p.x*scale,y:ctx.bounds.height/2-p.y*scale,scale});
    };
    gesture(e,{
      start(){ctx.camera.cancel();drawing.classList.add('is-panning');},
      move(_,event){move(event);},
      tap(event){if(model&&scene===ctx.scene)ctx.center(point(event));},
      end(_,event){
        drawing.classList.remove('is-panning');
        if(!model||ctx.scene!==scene)return;
        move(event);
        scene.history.push(ctx.storedCamera(before));if(scene.history.length>48)scene.history.shift();ctx.mark();
      },
      cancel(){
        drawing.classList.remove('is-panning');
        if(ctx.scene===scene)ctx.camera.set(before);
      }
    });
  };
  panel.onkeydown=e=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
    if(!delta&&e.key!=='Escape')return;
    e.preventDefault();e.stopPropagation();
    if(!delta){dismiss();return;}
    const p=ctx.middle(),step=120/ctx.camera.state.scale;
    ctx.center({x:p.x+delta[0]*step,y:p.y+delta[1]*step},{remember:!e.repeat});
  };
  show(false);
  return {paint,refresh,close:()=>show(false)};
}
