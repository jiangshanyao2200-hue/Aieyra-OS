// AI-CHAIN: workspace.artist -> workspace.canvas | Read-only saved layout evidence for Iris | studio | studio.assets
import {cardSize} from './scene.mjs';
import {projectWires} from './wire-projection.mjs';
import {createWireRouter} from './wire-routing.mjs';

// Only paths emitted by wire-routing.mjs enter this function. Sample its
// actual M/L/C geometry, including rounded corners and split branch curves.
function trace(path){
  const values=path.replace(/[MLC]/g,' $& ').trim().split(/\s+/);
  const points=[];
  let corners=0;
  for(let i=0;i<values.length;){
    const op=values[i++];
    if(op==='M'||op==='L'){
      points.push([Number(values[i++]),Number(values[i++])]);
      if(op==='L')corners++;
      continue;
    }
    if(op!=='C')throw Error('无法核对当前连线路径');
    const p=points.at(-1),c=values.slice(i,i+6).map(Number);
    i+=6;
    for(let j=1;j<=16;j++){
      const t=j/16,u=1-t;
      points.push([0,1].map(k=>u*u*u*p[k]+3*u*u*t*c[k]+3*u*t*t*c[k+2]+t*t*t*c[k+4]));
    }
  }
  const distances=[0];
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i],p=points[i-1];
    distances.push(distances[i-1]+Math.hypot(x-p[0],y-p[1]));
  }
  return {points,distances,length:distances.at(-1),turns:Math.max(0,corners-1)};
}

// Return first approximate crossing along a polyline. A crossed box is
// evidence only. It cannot change either the renderer or alternative routes.
function crossing({points,distances,length},box){
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y;
    let lo=0,hi=1;
    for(const [center,r,pos,d] of [[box.x,box.w/2,x,dx],[box.y,box.h/2,y,dy]]){
      if(!d){if(Math.abs(pos-center)>=r)hi=-1;continue;}
      const a=(center-r-pos)/d,b=(center+r-pos)/d;
      lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
    }
    if(hi>lo)return Math.round(100*(distances[i-1]+lo*(distances[i]-distances[i-1]))/(length||1));
  }
}
function measure(wire,boxes,from,to){
  const geometry=trace(wire.path),samples=geometry.points,overlaps=[];
  const xs=samples.map(p=>p[0]),ys=samples.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
  const right=Math.max(...xs),bottom=Math.max(...ys);
  let unlisted=0;
  for(const box of boxes.values()){
    if(box===from||box===to)continue;
    // Most of a large board is outside this sampled polyline's bounds.
    if(box.x+box.w/2<=x||box.x-box.w/2>=right||box.y+box.h/2<=y||box.y-box.h/2>=bottom)continue;
    const at=crossing(geometry,box);
    if(at===undefined)continue;
    if(!box.code){unlisted++;continue;}
    overlaps.push({code:box.code,at_percent:at});
  }
  overlaps.sort((a,b)=>a.at_percent-b.at_percent);
  // Miniature outline, relative to the route's rectangle. The origin,
  // private placement IDs, native file paths and raw pixels never leave the host.
  const k=100/Math.max(1,right-x,bottom-y);
  const steps=Math.min(8,samples.length-1);
  const outline=Array.from({length:steps+1},(_,i)=>{
    const p=samples[Math.round(i*(samples.length-1)/steps)];
    return [Math.round((p[0]-x)*k),Math.round((p[1]-y)*k)];
  });
  return {ports:[wire.fromSide,wire.toSide],turns:geometry.turns,length:Math.round(geometry.length),
    direct:Math.round(Math.hypot(wire.u-wire.x,wire.v-wire.y)),overlaps:overlaps.slice(0,4),
    overlaps_count:overlaps.length+unlisted,unlisted_overlaps:unlisted,outline};
}

// projectView supplies an irisScene already restricted to the current domain.
// The reply window limits named objects, not the geometry of this scene.
export function inspectWires(scene,codes,requested){
  const graph=projectWires(scene),boxes=new Map(),bindings=[];
  const zoom=Number.isFinite(scene.camera?.scale)&&scene.camera.scale>0?scene.camera.scale:1;
  for(const [id,p] of graph.nodes){
    if(graph.owner(id)!==id)continue;
    const {width:w,height:h}=cardSize(scene,p);
    if(![p.x,p.y,w,h].every(Number.isFinite)||w<=0||h<=0)continue;
    boxes.set(id,{code:codes.get(id),x:p.x+w/2,y:p.y+h/2,w,h,folder:p.ids?id:undefined});
  }
  const known=new Set(codes.values()),missing=requested.filter(code=>!known.has(code));
  const targets=new Set(requested);
  const related=(from,to,edges)=>!targets.size||[...targets].every(code=>
    code===from||code===to||edges.some(e=>codes.get(e.from)===code||codes.get(e.to)===code));
  const route=createWireRouter([...boxes.values()],zoom);
  const lanes=[];
  let hidden=0,more=false,omitted=codes.size<scene.placements.length+scene.folders.length;
  for(const e of scene.links||[]){
    const a=graph.owner(e.from),b=graph.owner(e.to);
    if(a&&a===b&&codes.has(e.from)&&codes.has(e.to)&&related(codes.get(a),codes.get(b),[e]))hidden++;
  }
  for(const link of graph.lanes.values()){
    const from=codes.get(link.from),to=codes.get(link.to),a=boxes.get(link.from),b=boxes.get(link.to);
    if(!a||!b){omitted=true;continue;}
    const members=link.members.filter(e=>codes.has(e.from)&&codes.has(e.to));
    if(!from||!to||!members.length||members.length!==link.members.length){
      omitted=true;
      // Allocate the existing branch in renderer order, without naming it.
      route(a,b,link.fromSide,link.toSide);continue;
    }
    if(missing.length||!related(from,to,members)){
      route(a,b,link.fromSide,link.toSide);continue;
    }
    if(lanes.length>=4){more=true;break;}
    // Trial calls do not consume sockets. Commit the existing lane to the
    // temporary router exactly once, preserving its real branch order.
    const options=[];
    for(const left of ['left','right'])for(const right of ['left','right'])
      options.push(measure(route(a,b,left,right,false),boxes,a,b));
    const current=measure(route(a,b,link.fromSide,link.toSide),boxes,a,b);
    const changes=v=>v.ports.reduce((n,s,i)=>n+Number(s!==current.ports[i]),0);
    const best=[current,...options].sort((x,y)=>x.turns-y.turns||x.length-y.length||changes(x)-changes(y))[0];
    const edges=members.slice(0,4).map(e=>({from:codes.get(e.from),to:codes.get(e.to),pins:[e.fromSide??null,e.toSide??null]}));
    if(edges.length!==members.length)omitted=true;
    lanes.push({from,to,edges,edge_count:members.length,current,...(best!==current?{alternative:best}:{})});
    const binding=id=>{
      const p=graph.nodes.get(id);
      return [id,p.x,p.y,p.width,p.height,p.ids,p.containerId,p.activeVersionId,p.imageScale];
    };
    bindings.push([binding(link.from),binding(link.to),members.map(e=>[e.from,e.to,e.fromSide,e.toSide])]);
  }
  const report={source:'saved_canvas_geometry',read_only:true,focus:requested,missing,zoom,
    measurements:'按已保存画布估算，长度为画布单位，转折为圆角折点数。穿越总数含当前列表外对象，按路径顺序列出最多四个已知编号。轮廓和候选为只读预演，未核验截图和临时局部缩放。',
    hidden_internal:hidden,partial:more||omitted||missing.length>0,lanes};
  return {report,stamp:JSON.stringify([scene.projectId,bindings,report])};
}
