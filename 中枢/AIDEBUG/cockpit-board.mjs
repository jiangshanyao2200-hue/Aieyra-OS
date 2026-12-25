// AI-CHAIN: hub.desktop-host -> hub.map | 通过实际镜头、投影点与详情卡读取主板 | center | center.map
export async function diagnoseBoard({action,id,query,includeText},board){
 const {stage,card,nodes,positions,camera,orbit,metrics,view,focus,trace,reset,zoneOf}=board;
 let matches;
 if(action==='search'){
  const q=query.toLowerCase();
  matches=[...nodes.values()].filter(n=>[n.id,n.label,n.target,n.entry?.file].some(x=>x?.toLowerCase().includes(q)))
   .map(n=>({id:n.id,label:n.label,zone:zoneOf(n),state:n.state})).slice(0,60);
  id=matches.find(n=>n.id.toLowerCase()===q)?.id||matches[0]?.id;
 }
 if(id){
  const node=nodes.get(id);
  if(!node||!positions.has(id))throw Error('未知主板节点，请用 search 查询节点 ID');
  if(action==='trace')trace(id);
  else if(view().selected!==id)focus(id);
 }else if(action==='reset')reset();
 if(action!=='inspect'){
  const end=performance.now()+2700;
  while(performance.now()<end&&(camera.moving||id&&action!=='trace'&&view().loading))
   await new Promise(done=>setTimeout(done,32));
 }
 const {selected,signals}=view(),region=stage.dataset.station||'',cam=camera.state;
 const route=orbit.tracing?.ids||[],mode=route.length?'trace':selected||region?'focus':'overview';
 const rect=stage.getBoundingClientRect(),viewport={width:Math.round(rect.width),height:Math.round(rect.height)};
 const zones=new Set(),attention={failed:0,expired:0,broken:0};
 let visibleNodes=0;
 for(const [key,node] of nodes){
  if(node.state==='fail'||node.state==='failed')attention.failed++;
  if(node.state==='expired')attention.expired++;
  if(node.state==='broken')attention.broken++;
  const p=positions.get(key);
  if(!p||p.clipped)continue;
  const x=metrics.x+(cam.x+p.x*cam.scale)*metrics.scale,y=metrics.y+(cam.y+p.y*cam.scale)*metrics.scale;
  if(x<0||x>rect.width||y<0||y>rect.height)continue;
  visibleNodes++;
  zones.add(zoneOf(node));
 }
 const detail=!!selected&&!card.hidden&&!card.inert;
 const detailCard=detail?{id:selected,title:card.querySelector('.hub-card-name')?.textContent,summary:nodes.get(selected)?.summary,
  ...includeText&&{text:(card.querySelector('#hub-doc-view')?.innerText||'').trim().slice(0,8192)}}:null;
 return {view:'hub-view',mode,selected,region,trace:route,visibleNodes,visibleRegions:zones.size,totalNodes:nodes.size,
  detail,detailCard,attention,viewport,zoom:cam.scale,pan:[cam.x,cam.y],matches,telemetry:signals};
}
