// AI-CHAIN: workspace.canvas -> lib.canvas | Live artwork bounds and directed placement links | studio | studio.assets, studio.persist
// A connection belongs to two visible objects. Nothing between them can
// move a socket or change the curve. Distances here are in world units.
const normals={left:[-1,0],right:[1,0],top:[0,-1],bottom:[0,1]};
const opposite={left:'right',right:'left'};
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const move=(p,[dx,dy],n)=>({x:p.x+dx*n,y:p.y+dy*n});
function anchor(box,side){
  const [dx,dy]=normals[side];
  return {x:box.x+dx*box.w/2,y:box.y+dy*box.h/2};
}

export function attachmentSides(a,b,k,fromSide,toSide){
  // Historical vertical pins remain in storage. Resolve them only for display.
  const from=fromSide==='left'||fromSide==='right'?fromSide:null;
  const to=toSide==='left'||toSide==='right'?toSide:null;
  const dx=b.x-a.x,face=dx<0?'left':'right';
  if(Math.abs(dx)<(a.w+b.w)/2){
    const rail=from||to||'right';
    return [from||rail,to||rail];
  }
  return [from||face,to||opposite[face]];
}

const bounds=(b,d)=>({left:b.x-b.w/2-d,right:b.x+b.w/2+d,top:b.y-b.h/2-d,bottom:b.y+b.h/2+d});
function blocked(p,q,boxes){
  const l=Math.min(p.x,q.x),r=Math.max(p.x,q.x),t=Math.min(p.y,q.y),b=Math.max(p.y,q.y);
  return boxes.some(box=>r>box.left&&l<box.right&&b>box.top&&t<box.bottom);
}
function compact(points){
  const result=[];
  for(const p of points){
    const b=result.at(-1),a=result.at(-2);
    if(b&&!distance(b,p))continue;
    // Remove straight-through points only. A covered handle can require a
    // return along the same axis; dropping that turn reverses its tangent.
    if(a&&(a.x===b.x&&b.x===p.x&&(b.y-a.y)*(p.y-b.y)>0||
           a.y===b.y&&b.y===p.y&&(b.x-a.x)*(p.x-b.x)>0))result.pop();
    result.push(p);
  }
  return result;
}

// Only a backwards pin or an obstructed same-side loop needs a return.
// Take the gap between vertically separated ends. Otherwise pass above
// the pair, never switching to the other side to save a few pixels.
function turn(p,q,from,to,a,b,k,free,frame,returning){
  const u=bounds(a,0),v=bounds(b,0);
  const top=Math.max(u.top,v.top),bottom=Math.min(u.bottom,v.bottom);
  const gap=top>bottom;
  const run=Math.min(42/k,Math.max(a.h,b.h)*.5,Math.max(10/k,Math.hypot(q.x-p.x,q.y-p.y)*.18));
  for(const size of [run,18/k,8/k,3/k,1/k,.25/k,.01/k]){
    let d=Math.min(size,run);
    if(gap)d=Math.min(d,(top-bottom)/2);
    if(frame)d=Math.min(d,frame.right-p.x,p.x-frame.left,frame.right-q.x,q.x-frame.left);
    if(d<=0)continue;
    const ends=free?[bounds(a,d)]:[bounds(a,d),bounds(b,d)];
    // Reuse exact boundary coordinates even at fractional zoom.
    const s={x:ends[0][from],y:p.y},t=free?q:{x:ends[1][to],y:q.y};
    const rails=gap?[(top+bottom)/2]:[Math.min(u.top,v.top)-d,Math.max(u.bottom,v.bottom)+d];
    if(returning)rails.reverse();
    for(const rail of rails){
      const points=[s,{x:s.x,y:rail},{x:t.x,y:rail},t];
      if(points.some((pt,i)=>i&&blocked(points[i-1],pt,ends)))continue;
      return {path:compact([p,...points,q]),radius:d};
    }
  }
  // Two endpoints can overlap while moving. Only their own silhouettes
  // can hide a socket. Stay attached until the endpoints separate again.
  const s=move(p,normals[from],12/k),t=free?q:move(q,normals[to],12/k);
  return {path:compact([p,s,{x:s.x,y:t.y},t,q]),radius:0};
}

const xy=p=>p.x+' '+p.y;
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const cubic=(a,b,q)=>' C'+xy(a)+' '+xy(b)+' '+xy(q);

// Check only the endpoints when a broad loop could cut across its own card.
function clear(p,a,b,q,boxes,depth=0){
  const l=Math.min(p.x,a.x,b.x,q.x),r=Math.max(p.x,a.x,b.x,q.x);
  const t=Math.min(p.y,a.y,b.y,q.y),d=Math.max(p.y,a.y,b.y,q.y);
  for(const box of boxes){
    if(r<=box.left||l>=box.right||d<=box.top||t>=box.bottom)continue;
    if(depth===7||p.x>box.left&&p.x<box.right&&p.y>box.top&&p.y<box.bottom)return false;
    const u=mid(p,a),v=mid(a,b),w=mid(b,q),s=mid(u,v),e=mid(v,w),m=mid(s,e);
    return clear(p,u,s,m,boxes,depth+1)&&clear(m,e,w,q,boxes,depth+1);
  }
  return true;
}

// Open space uses horizontal tangents at the actual sockets. Split only
// when sharing a socket: move both inner handles with the join so neither
// the arrow nor the tangent through the join changes direction.
function sweep(p,q,from,to,k,branch,boxes,returning){
  const sign=normals[from][0],dx=(q.x-p.x)*sign,dy=q.y-p.y;
  if(from===to){
    if(!dy)return;
    const reach=Math.min(88/k,Math.abs(dy)*.52)+branch*22/k;
    const x=p.x+sign*(Math.max(0,dx)+reach);
    const a={x,y:p.y},b={x,y:q.y};
    if(clear(p,a,b,q,boxes))return {curve:'M'+xy(p)+cubic(a,b,q),path:[p,a,b,q]};
    return;
  }
  if(dx<=0)return;
  const x=(p.x+q.x)/2,a={x,y:p.y},b={x,y:q.y};
  if(returning||branch&&dy){
    // Two different member pairs can project to opposing frame links.
    // Keep their hit strokes distinct even when the ports are level.
    const shift=returning?sign*Math.min(26/k,dx*.24):
      Math.sign(dy)*Math.min(22*branch/k,dx*.24,Math.abs(dy)*.65);
    const u=mid(p,a),v=mid(a,b),w=mid(b,q);
    for(const offset of returning?[shift,-shift]:[shift]){
      const s=mid(u,v),e=mid(v,w);
      s.y+=offset;e.y+=offset;
      const m=mid(s,e);
      if(clear(p,u,s,m,boxes)&&clear(m,e,w,q,boxes))
        return {curve:'M'+xy(p)+cubic(u,s,m)+cubic(e,w,q),path:[p,u,{x:u.x,y:m.y},{x:w.x,y:m.y},w,q]};
    }
  }
  if(clear(p,a,b,q,boxes))return {curve:'M'+xy(p)+cubic(a,b,q),path:[p,a,b,q]};
}

function rounded(points,radius,k,boxes){
  let path='M'+xy(points[0]);
  for(let i=1;i<points.length-1;i++){
    const p=points[i],a=points[i-1],b=points[i+1];
    const limit=Math.min(distance(p,a)*(i===1?.9:.49),distance(p,b)*(i===points.length-2?.9:.49));
    const cut=(v,r)=>({x:p.x+Math.sign(v.x-p.x)*r,y:p.y+Math.sign(v.y-p.y)*r});
    // Use spare room for a broad arc. Inside a tight aisle the smaller
    // radius is bounded by the padding that the search already reserved.
    let r=Math.min(82/k,limit);
    const safe=Math.min(radius*2.8,limit);
    if(r>safe&&!clear(cut(a,r),cut(a,r*.45),cut(b,r*.45),cut(b,r),boxes))r=safe;
    path+=' L'+xy(cut(a,r))+cubic(cut(a,r*.45),cut(b,r*.45),cut(b,r));
  }
  return path+' L'+xy(points.at(-1));
}

// Track actual sockets, not coordinates. Two different pictures can
// momentarily coincide. A preview reads the counters without changing them.
export function createWireRouter(cards,k){
  const sockets=new WeakMap();
  function socket(card,side){
    let ports=sockets.get(card);
    if(!ports)sockets.set(card,ports={});
    return ports[side]??={count:0,targets:new Set()};
  }
  function exposed(card,side,peer){
    const open=name=>{
      const p=anchor(card,name);
      const tip=move(p,normals[name],.0001);
      // Two overlapping silhouettes can trap *both* inward-facing pins
      // in opposite corners, even with their exact centres still exposed.
      return !(tip.x>peer.left&&tip.x<peer.right&&card.y+card.h/2>peer.top&&card.y-card.h/2<peer.bottom);
    };
    return !open(side)&&open(opposite[side])?opposite[side]:side;
  }
  return function route(a,b,fromSide,toSide,reserve=true){
    const free=!b.w&&!b.h;
    let [from,to]=attachmentSides(a,b,k,fromSide,toSide);
    const ends=[bounds(a,0)];
    if(!free){
      ends.push(bounds(b,0));
      from=exposed(a,from,ends[1]);
      to=exposed(b,to,ends[0]);
    }
    const p=anchor(a,from);
    if(!free&&!distance(p,anchor(b,to)))to=opposite[to];
    const q=anchor(b,to);
    const start=socket(a,from),end=free?null:socket(b,to);
    const branch=Math.min(4,Math.max(start.count,end?.count||0));
    const returning=!!end?.targets.has(start);
    if(reserve&&end){
      start.count++;end.count++;
      start.targets.add(end);
    }
    // Links between siblings are normally suppressed by the projection.
    const frame=a.member&&a.member===b.member&&cards.find(f=>f.folder===a.member);
    const direct=!frame&&sweep(p,q,from,free?opposite[from]:to,k,branch,ends,returning);
    const {path,curve,radius}=direct||turn(p,q,from,to,a,b,k,free,frame&&bounds(frame,0),returning);
    const v=path.at(-2)??p,angle=Math.atan2(q.y-v.y,q.x-v.x)*180/Math.PI;
    if(free)to=q.x===v.x?(q.y>v.y?'top':'bottom'):(q.x>v.x?'left':'right');
    return {path:curve||rounded(path,radius,k,ends),angle,x:p.x,y:p.y,u:q.x,v:q.y,fromSide:from,toSide:to};
  };
}

export function cable(a,b,k=1,fromSide,toSide,obstacles=[]){
  return createWireRouter(obstacles,k)(a,b,fromSide,toSide);
}
