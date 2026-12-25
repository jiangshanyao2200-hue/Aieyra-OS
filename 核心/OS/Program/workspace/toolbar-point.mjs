// Screen-space controls stay at 1:1. Never move a world object, the camera or
// an expert's saved dimensions to make a selection toolbar fit.
import {keepInside} from '../../../../中枢/UI/spatial-domain.mjs';
const gap=7;
const overlap=(p,size,r)=>Math.max(0,Math.min(p.x+size.width,r.x+r.width+gap)-Math.max(p.x,r.x-gap))*
  Math.max(0,Math.min(p.y+size.height,r.y+r.height+gap)-Math.max(p.y,r.y-gap));

export function toolbarPoint(card,size,bounds,edges){
  const x=card.x+(card.width-size.width)/2;
  const below=card.y+card.height+gap,above=card.y-size.height-gap;
  const rows=below+size.height+gap>bounds.height?[above,below]:[below,above];
  const clamp=(x,y)=>keepInside({x,y},size,bounds,gap);
  const first=clamp(x,rows[0]);
  const score=p=>{
    const controls=edges.reduce((sum,e)=>sum+overlap(p,size,e),0);
    // Prefer a small lateral slide over moving across the entire card.
    return controls*1e6+overlap(p,size,card)*100+Math.hypot(p.x-first.x,3*(p.y-first.y));
  };
  let best=first,cost=score(first);
  if(!cost)return first;
  function tryPoint(xx,yy){
    const p=clamp(xx,yy),value=score(p);
    if(value<cost){best=p;cost=value;}
  }
  for(const y of rows){
    tryPoint(x,y);
    for(const e of edges){
      tryPoint(e.x-size.width-gap,y);
      tryPoint(e.x+e.width+gap,y);
    }
  }
  for(const e of edges){
    tryPoint(x,e.y-size.height-gap);
    tryPoint(x,e.y+e.height+gap);
  }
  return best;
}

// Toasts share the screen layer. A history jump may show both a selected
// toolbar and a link to a previous version, even on a narrow display.
export function noticePoint(size,bounds,controls,card){
  const anchor=(bounds.width-size.width)/2;
  const first={x:anchor,y:Math.max(gap,bounds.height-16-size.height)};
  const score=p=>{
    const cover=controls.reduce((n,r)=>n+overlap(p,size,r),0);
    return cover*1e6+(card?overlap(p,size,card):0)*100+Math.hypot(p.x-first.x,p.y-first.y);
  };
  let best=first,cost=score(first);
  if(!cost)return first;
  const ys=[first.y,gap];
  for(const e of card?[...controls,card]:controls)ys.push(e.y-gap-size.height,e.y+e.height+gap);
  for(const y of ys)for(const x of [anchor,gap,bounds.width-size.width-gap]){
    const p=keepInside({x,y},size,bounds,gap),value=score(p);
    if(value<cost){best=p;cost=value;}
  }
  return best;
}

export function positionNotice(node,root,viewer){
  if(node.hidden||!root.clientWidth)return;
  const base=root.getBoundingClientRect(),controls=[];
  let card,dock;
  const width=base.width;
  if(!viewer)for(const el of root.querySelectorAll('.ws-nav,.ws-toolbar,.ws-studio,.ws-fold,.ws-map:not([hidden]),.ws-menu,.ws-card.is-selected')){
    if(el.inert||el.style.visibility==='hidden')continue;
    const r=el.getBoundingClientRect();
    if(!r.width||!r.height)continue;
    const b={x:r.left-base.left,y:r.top-base.top,width:r.width,height:r.height};
    if(el.classList.contains('is-selected'))card??=b;
    else{
      controls.push(b);
      if(el.classList.contains('ws-studio'))dock=b;
    }
  }
  const room=dock?Math.max(dock.x,width-dock.x-dock.width):width;
  const max=Math.min(600,width-gap*2,Math.max(220,room-gap*2))+'px';
  if(node.style.maxWidth!==max)node.style.maxWidth=max;
  const pos=noticePoint(node.getBoundingClientRect(),base,controls,card);
  if(node.style.left!==pos.x+'px')node.style.left=pos.x+'px';
  if(node.style.top!==pos.y+'px')node.style.top=pos.y+'px';
}
