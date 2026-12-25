// AI-CHAIN: workspace.canvas -> lib.canvas | Live artwork bounds and directed placement links | studio | studio.assets, studio.persist
// Geometry stays in world coordinates. Clearances, bend costs and hit sizes
// are screen distances. A port's vector always points OUT of its own card.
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

// Charge a crossing once and make tracing along another wire expensive.
// A common stem is still legal where several links leave the same port.
function congestion(a,b,lanes,k){
  let cost=0;
  const h=a.y===b.y,lo=h?Math.min(a.x,b.x):Math.min(a.y,b.y),
    hi=h?Math.max(a.x,b.x):Math.max(a.y,b.y),at=h?a.y:a.x;
  for(const s of lanes){
    if(h===s.h){
      if(Math.abs(at-s.at)*k<6)cost+=Math.max(0,Math.min(hi,s.hi)-Math.max(lo,s.lo))*1.7;
    }else if(s.at>lo&&s.at<=hi&&at>s.lo&&at<s.hi)cost+=72/k;
  }
  return cost;
}

// A* on the padded rectangle boundaries. Build only visited intersections,
// never a full width × height bitmap or a grid proportional to canvas size.
function detour(start,end,boxes,lanes,k,first,last,margin,room){
  const xs=new Set([start.x,end.x]),ys=new Set([start.y,end.y]);
  const l=Math.min(start.x,end.x)-margin,r=Math.max(start.x,end.x)+margin,
    t=Math.min(start.y,end.y)-margin,b=Math.max(start.y,end.y)+margin;
  // Distant cards must not split a short hop into hundreds of grid cells.
  // If this corridor is sealed, the caller retries on the full canvas.
  boxes=boxes.filter(box=>box.right>=l&&box.left<=r&&box.bottom>=t&&box.top<=b);
  lanes=lanes.filter(s=>s.h?s.hi>=l&&s.lo<=r&&s.at>=t&&s.at<=b:s.hi>=t&&s.lo<=b&&s.at>=l&&s.at<=r);
  for(const box of boxes){
    if(box.left>=l)xs.add(box.left);
    if(box.right<=r)xs.add(box.right);
    if(box.top>=t)ys.add(box.top);
    if(box.bottom<=b)ys.add(box.bottom);
  }
  // Offer adjacent lanes for recent runs. All prior runs still affect costs,
  // but the search grid does not grow by two new axes per wire segment.
  for(const s of lanes.slice(-12)){
    const axis=s.h?ys:xs;
    if(s.at-10/k>(s.h?t:l))axis.add(s.at-10/k);
    if(s.at+10/k<(s.h?b:r))axis.add(s.at+10/k);
  }
  if(room){
    for(const u of xs)if(u<room.left||u>room.right)xs.delete(u);
    for(const v of ys)if(v<room.top||v>room.bottom)ys.delete(v);
    xs.add(Math.max(l,room.left)).add(Math.min(r,room.right));
    ys.add(Math.max(t,room.top)).add(Math.min(b,room.bottom));
  }
  const sorted=s=>[...s].sort((a,b)=>a-b),x=sorted(xs),y=sorted(ys);
  const best=new Map(),open=[],rows=new Map(),cols=new Map();
  function queue(i,j,h,prev,cost){
    const key=(j*x.length+i)*2+Number(h);
    if(best.get(key)<=cost)return;
    best.set(key,cost);
    const n={x:x[i],y:y[j],i,j,h,key,cost,prev};
    n.rank=cost+distance(n,end);
    // Min-heap, with no dependence on obstacle insertion or DOM order.
    let at=open.length;
    while(at){
      const parent=(at-1)>>1;
      if(open[parent].rank<=n.rank)break;
      open[at]=open[parent];at=parent;
    }
    open[at]=n;
  }
  queue(x.indexOf(start.x),y.indexOf(start.y),first,null,0);
  while(open.length){
    const n=open[0],tail=open.pop();
    if(open.length){
      let at=0;
      while(2*at+1<open.length){
        let child=2*at+1;
        if(child+1<open.length&&open[child+1].rank<open[child].rank)child++;
        if(tail.rank<=open[child].rank)break;
        open[at]=open[child];at=child;
      }
      open[at]=tail;
    }
    if(n.cost!==best.get(n.key))continue;
    if(n.x===end.x&&n.y===end.y){
      const points=[];
      for(let p=n;p;p=p.prev)points.push(p);
      return points.reverse();
    }
    function visit(i,j,h){
      if(i<0||i>=x.length||j<0||j>=y.length)return;
      const next={x:x[i],y:y[j]};
      const strip=h?rows.get(j):cols.get(i);
      if(blocked(n,next,strip.boxes))return;
      const bend=Number(n.h!==h)+Number(next.x===end.x&&next.y===end.y&&h!==last);
      queue(i,j,h,n,n.cost+distance(n,next)+bend*22/k+congestion(n,next,strip.lanes,k));
    }
    if(!rows.has(n.j))rows.set(n.j,{boxes:boxes.filter(r=>n.y>r.top&&n.y<r.bottom),
      lanes:lanes.filter(s=>s.h?Math.abs(s.at-n.y)*k<6:n.y>s.lo&&n.y<s.hi)});
    if(!cols.has(n.i))cols.set(n.i,{boxes:boxes.filter(r=>n.x>r.left&&n.x<r.right),
      lanes:lanes.filter(s=>!s.h?Math.abs(s.at-n.x)*k<6:n.x>s.lo&&n.x<s.hi)});
    visit(n.i,n.j-1,false);visit(n.i,n.j+1,false);
    visit(n.i-1,n.j,true);visit(n.i+1,n.j,true);
  }
}

function trace(p,q,from,to,boxes,lanes,k,d,free,room){
  const s=move(p,normals[from],d),t=free?q:move(q,normals[to],d);
  if(room&&[s,t].some(v=>v.x<room.left||v.x>room.right||v.y<room.top||v.y>room.bottom))return;
  if(blocked(s,s,boxes)||blocked(t,t,boxes))return;
  const h=!!normals[from][0],last=!!normals[to][0];
  // Straight and gently stepped runs avoid constructing a search graph.
  const mid=h?(s.x+t.x)/2:(s.y+t.y)/2;
  const direct=h!==last?[s,h?{x:t.x,y:s.y}:{x:s.x,y:t.y},t]:
    h?[s,{x:mid,y:s.y},{x:mid,y:t.y},t]:[s,{x:s.x,y:mid},{x:t.x,y:mid},t];
  if(direct.every((v,i)=>i===0||!blocked(direct[i-1],v,boxes)&&!congestion(direct[i-1],v,lanes,k)))return direct;
  // A dense mosaic usually has a clear row or column between the cards.
  // Compare several local gutters before doing a full intersection search.
  if(boxes.length>16&&h===last){
    const center=h?(s.y+t.y)/2:(s.x+t.x)/2,rails=new Set();
    for(const r of boxes)rails.add(h?r.top:r.left).add(h?r.bottom:r.right);
    let best,minimum=Infinity,clear=0;
    for(const line of [...rails].sort((a,b)=>Math.abs(a-center)-Math.abs(b-center)||a-b)){
      if(room&&(h?line<room.top||line>room.bottom:line<room.left||line>room.right))continue;
      const u=h?{x:s.x,y:line}:{x:line,y:s.y},v=h?{x:t.x,y:line}:{x:line,y:t.y};
      if(blocked(s,u,boxes)||blocked(u,v,boxes)||blocked(v,t,boxes))continue;
      const cost=distance(s,u)+distance(v,t)+congestion(s,u,lanes,k)+congestion(u,v,lanes,k)+congestion(v,t,lanes,k);
      if(cost<minimum){minimum=cost;best=[s,u,v,t];}
      if(++clear===4)break;
    }
    if(best)return best;
  }
  return detour(s,t,boxes,lanes,k,h,last,96/k,room)??detour(s,t,boxes,lanes,k,h,last,Infinity,room);
}

function rounded(points,radius){
  const xy=p=>p.x+' '+p.y;
  let path='M'+xy(points[0]);
  for(let i=1;i<points.length-1;i++){
    const p=points[i],a=points[i-1],b=points[i+1];
    // A quadratic bend cuts at most one quarter of its radius off the
    // nearest straight. Stay inside the reserved clearance at obstacles.
    const r=Math.min(radius*2.8,distance(p,a)*(i===1?.84:.49),
      distance(p,b)*(i===points.length-2?.84:.49));
    const cut=v=>({x:p.x+Math.sign(v.x-p.x)*r,y:p.y+Math.sign(v.y-p.y)*r});
    path+=' L'+xy(cut(a))+' Q'+xy(p)+' '+xy(cut(b));
  }
  return path+' L'+xy(points.at(-1));
}

// A frame reuses its obstacle bounds and reserves lanes in scene order.
// The draft comes last, so moving the pointer cannot disturb existing wires.
export function createWireRouter(cards,k){
  const margins=new Map(),lanes=[];
  const frames=cards.filter(c=>c.folder),solids=frames.length?cards.filter(c=>!c.folder):cards;
  const outlines=solids.filter(c=>!c.grip).map(c=>bounds(c,0));
  const grips=solids.filter(c=>c.grip).map(c=>bounds(c,7/k));
  function exposed(card,side){
    // Temporary overlap during a drag must not rewrite the saved handle.
    // Prefer an uncovered edge until the original one is accessible again.
    const open=name=>{
      const p=anchor(card,name);
      return !blocked(p,move(p,normals[name],.0001),outlines);
    };
    return !open(side)&&open(opposite[side])?opposite[side]:side;
  }
  function route(a,b,fromSide,toSide,reserve=true){
    const free=!b.w&&!b.h;
    let [from,to]=attachmentSides(a,b,k,fromSide,toSide);
    from=exposed(a,from);
    if(!free)to=exposed(b,to);
    // A side is a single physical socket. Shared links may branch only
    // beyond the edge, never by shifting the socket along it.
    const p=anchor(a,from);
    if(!free&&!distance(p,anchor(b,to)))to=opposite[to];
    const q=anchor(b,to);
    // During a drag a tile can leave its old frame before the drop commits.
    const frame=a.member&&a.member===b.member&&frames.find(f=>f.folder===a.member&&
      [a,b].every(c=>Math.abs(c.x-f.x)*2+c.w<=f.w&&Math.abs(c.y-f.y)*2+c.h<=f.h));
    const outside=frames.filter(f=>f.folder!==a.member&&f.folder!==b.member);
    let path,radius,curve;
    // A horizontal S curve remains inside this clear rectangle. Keep the
    // obstacle-aware lanes for crowded runs, backtracking and tight turns.
    if(!free&&from===to&&p.x===q.x&&!frame&&Math.abs(q.y-p.y)>30/k){
      const reach=Math.min(54/k,Math.abs(q.y-p.y)*.34);
      const x=p.x+normals[from][0]*reach;
      const run={x,y:q.y};
      if(!blocked(p,run,outlines)&&!blocked(p,run,grips)&&!blocked(p,run,outside.map(f=>bounds(f,0)))){
        path=[p,{x,y:p.y},run,q];
        curve='M'+p.x+' '+p.y+' C'+x+' '+p.y+' '+x+' '+q.y+' '+q.x+' '+q.y;
      }
    }
    if(!free&&from!==to&&(q.x-p.x)*normals[from][0]>13/k&&p.y!==q.y&&
        !blocked(p,q,outlines)&&!blocked(p,q,outside.map(f=>bounds(f,0)))&&
        !blocked(p,q,grips)){
      const x=(p.x+q.x)/2;
      // Reserve the control polygon as the guide for subsequent routes.
      path=[p,{x,y:p.y},{x,y:q.y},q];
      curve='M'+p.x+' '+p.y+' C'+x+' '+p.y+' '+x+' '+q.y+' '+q.x+' '+q.y;
    }
    const pads=from===to?[32,18,8,3,1,.25,.01]:[18,8,3,1,.25,.01];
    let penalty=Infinity,attempts=0;
    for(const pad of pads){
      if(curve)break;
      const d=pad/k;
      if(!margins.has(d))margins.set(d,solids.map(c=>bounds(c,d)));
      // Members may cross their own frame. Keep unrelated frames, even
      // their empty regions, clear of passing wires.
      let boxes=margins.get(d);
      if(outside.length)boxes=boxes.concat(outside.map(f=>bounds(f,d)));
      // Prefer the narrow internal aisles to leaving a common container.
      const run=trace(p,q,from,to,boxes,lanes,k,d,free,frame&&bounds(frame,-d));
      if(run){
        // Sharing the pin is intentional, sharing an entire flight or
        // crossing a parallel approach is not. Try two closer clearances
        // only on a conflict. Never change a previously placed wire.
        const points=compact([p,...run,q]);
        let cost=0;
        for(let i=2;i<points.length-1;i++)cost+=congestion(points[i-1],points[i],lanes,k);
        if(cost<penalty){path=points;radius=d;penalty=cost;}
        if(!cost||++attempts===3)break;
      }
    }
    // A dragged card can temporarily cover a port. Hidden segments are
    // masked by the artwork layer. Keep both endpoints bound to the cards.
    if(!path){
      const s=move(p,normals[from],12/k),t=free?q:move(q,normals[to],12/k);
      path=compact([p,s,{x:s.x,y:t.y},t,q]);
    }
    for(let i=1;reserve&&i<path.length;i++){
      const a=path[i-1],b=path[i],h=a.y===b.y;
      lanes.push({h,at:h?a.y:a.x,lo:h?Math.min(a.x,b.x):Math.min(a.y,b.y),hi:h?Math.max(a.x,b.x):Math.max(a.y,b.y)});
    }
    const v=path.at(-2)??p,angle=Math.atan2(q.y-v.y,q.x-v.x)*180/Math.PI;
    // A free cursor has no receiving port. The last unobstructed approach
    // can change as the pointer passes a corner of an intervening card.
    if(free)to=q.x===v.x?(q.y>v.y?'top':'bottom'):(q.x>v.x?'left':'right');
    return {path:curve||rounded(path,radius||0),angle,x:p.x,y:p.y,u:q.x,v:q.y,fromSide:from,toSide:to};
  }
  return route;
}

export function cable(a,b,k=1,fromSide,toSide,obstacles=[]){
  return createWireRouter(b.w||b.h?[a,b,...obstacles]:[a,...obstacles],k)(a,b,fromSide,toSide);
}
