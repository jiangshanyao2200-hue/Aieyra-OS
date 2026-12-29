// Read-only per-node view of assessQuality. This module never runs a probe
// or infers measurements from an edge, a neighbouring node or a scene name.
import {replayScene} from './repair-check.mjs';
import {assessQuality,ratingRequirements,staticOnly} from './node-quality.mjs';

const hub='node ./中枢/AIDEBUG/hub.mjs';
const stateOrder=['fail','blocked','expired','unknown','pass'];
const decided=state=>state==='pass'||state==='fail';
const ids=list=>list.map(r=>r.id);
const unique=list=>[...new Set(list)];
const byId=(a,b)=>a.id.localeCompare(b.id);
const byState=(a,b)=>stateOrder.indexOf(a.state)-stateOrder.indexOf(b.state)||byId(a,b);
const counts=()=>({nodes:0,verified:0,failed:0,partial:0,unmeasured:0,alerts:0,
 noChecks:0,unmapped:0,pending:0,missingScenes:0,missingAxes:0,needsScenes:0,needsAxes:0});

// All counters refer to nodes. A shared check may belong to multiple nodes,
// so summing the checks in the matrix would not give a system check count.
function tally(out,node){
 const g=node.gaps;
 out.nodes++;
 out[node.credibility]++;
 out.alerts+=Number(node.alert);
 out.noChecks+=Number(!node.checks.length);
 for(const key of ['pending','unmapped'])out[key]+=Number(g[key].length>0);
 for(const key of ['missingScenes','missingAxes','needsScenes','needsAxes'])out[key]+=Number(g[key]>0);
}

function location(row){
 const {file,line}=row?.source||{};
 if(typeof file!=='string'||!file||file.length>330||file.startsWith('/')||file.includes('..')||
    /[\\:\x00-\x1f]/.test(file)||!Number.isSafeInteger(line)||line<1)return null;
 return {file,line};
}

// Like hub.mjs, take the scene only from the registered AI-CHECK. Missing
// bindings and malformed names need repair, never a guessed shell command.
function minimumAxes(applicable){
 // Confidence rounds to integer percent. This floor assumes that all
 // pending checks will eventually be decided, not that any will pass.
 let n=0;
 while(n<applicable&&Math.round(100*n/applicable)<ratingRequirements.coverage)n++;
 return n;
}

function actions(node){
 const {checks,scenes,gaps:g,alert}=node;
 const next=[];
 const add=(kind,guide,detail={})=>next.push({kind,guide,...detail});
 const applicable=checks.filter(r=>r.state!=='pass');
 // Scenes are already ordered by their most urgent check. Issue only one
 // command for a scene even when several distinct assertions need work.
 const seen=new Set(),byScene=new Map(scenes.map(s=>[s.id,s]));
 for(const check of applicable){
  if(check.static){
   if(seen.has(null))continue;
   seen.add(null);
   add('static','核对构建身份、依赖与登记后复查静态结果。',{
    checks:ids(applicable.filter(r=>r.static)),command:hub+' quality --json'});
  }else if(check.scene){
   if(seen.has(check.scene))continue;
   seen.add(check.scene);
   const {id,command,pending,failed}=byScene.get(check.scene);
   add('replay',failed.length?'先修复失败断言，再在当前构建隔离复测。':'在当前构建隔离复测，核对各项回执。',{
    scene:id,checks:[...failed,...pending],command});
  }else if(!seen.has('')){
   seen.add('');
   add('map','核对该节点 AI-NODE 的检查编号，在对应隔离场景登记 AI-CHECK 和实际断言，再刷新矩阵。',{checks:g.unmapped});
  }
 }
 if(g.unmapped.length&&!seen.has(''))add('map','补齐检查与已登记隔离场景的对应关系，再刷新矩阵。',{checks:g.unmapped});
 if(!checks.length)add('register','从节点入口编写可判定的隔离样本，将 AI-CHECK 直接绑定至该节点的 AI-NODE。');
 if(alert)add('alert','按告警出现时的输入和操作复现该入口，并核对恢复样本。');
 if(g.needsScenes)add('scenes','在不同入口或操作路径新增独立隔离场景和直接断言，绑定后再回放。',{minimum:g.needsScenes});
 if(g.needsAxes)add('axes','按候选维度的 guide 补可判定断言，在 node-quality.mjs 登记实际测到的维度并复测。',{
  minimum:g.needsAxes,candidates:g.unmappedAxes});
 return next;
}

// Some registered checks test a chain only. Keep them discoverable, but do
// not award their evidence to either endpoint without a direct assertion.
function inventoryFor(graph,all,quality){
 const registered=Object.values(graph.checks||{}).filter(c=>!staticOnly(c));
 const owned=new Set(all.flatMap(n=>n.checkIds||n.checks||[]));
 const chains=new Map();
 for(const edge of Object.values(graph.edges||{}))for(const id of edge.checks||[]){
  if(!chains.has(id))chains.set(id,[]);
  chains.get(id).push({from:edge.from,to:edge.to});
 }
 const registeredScenes=new Set(),directScenes=new Set(),unassignedChecks=[];
 for(const check of registered){
  const {id}=check,scene=replayScene(check,id);
  if(scene)registeredScenes.add(scene);
  if(owned.has(id)){
   if(scene)directScenes.add(scene);
   continue;
  }
  const edges=chains.get(id)||[];
  unassignedChecks.push({id,state:quality.evidence[id]?.state||'unknown',scene,edges,
   source:location(check),command:scene?hub+' replay '+scene+' --isolated':null,
   recheck:scene&&Object.hasOwn(graph.checks,id)&&graph.checks[id]===check?hub+' repair-check check:'+id+' --isolated':null,
   guide:edges.length?'核对链路断言，若需证明节点行为，另补该入口的直接断言并绑定 AI-NODE。':
    '核对实际断言对象，将检查编号登记到对应 AI-NODE 或 AI-CHAIN 后复验。'});
 }
 const edgeOnly=unassignedChecks.filter(c=>c.edges.length).length;
 const inventory={registeredChecks:registered.length,directChecks:registered.length-unassignedChecks.length,
  edgeOnly,withoutOwner:unassignedChecks.length-edgeOnly,
  edgeFailures:unassignedChecks.filter(c=>c.edges.length&&c.state==='fail').length,
  unownedFailures:unassignedChecks.filter(c=>!c.edges.length&&c.state==='fail').length,
  registeredScenes:registeredScenes.size,directScenes:directScenes.size,
  withoutNodeScenes:[...registeredScenes].filter(id=>!directScenes.has(id)).sort()};
 return {inventory,unassignedChecks:unassignedChecks.sort(byState)};
}

function nodeCoverage(node,q,graph){
 const direct=unique(node.checkIds||node.checks||[]);
 // assessQuality excludes only NA checks from node.evidence. In particular,
 // absent receipts still have an explicit unknown state.
 const notApplicable=direct.filter(id=>!Object.hasOwn(q.evidence,id));
 const checks=direct.filter(id=>Object.hasOwn(q.evidence,id)).map(id=>{
  const evidence=q.evidence[id];
  const def=graph.checks?.[id];
  const structural=staticOnly({id,source:evidence.source});
  return {id,state:evidence.state,at:evidence.at,static:structural,
   scene:structural?null:replayScene(def,id),source:location(def)};
 }).sort(byState);
 const groups=new Map();
 for(const check of checks){
  if(!check.scene)continue;
  if(!groups.has(check.scene))groups.set(check.scene,[]);
  groups.get(check.scene).push(check);
 }
 const scenes=Array.from(groups,([id,list])=>({
  id,checks:ids(list),measured:list.some(r=>decided(r.state)),
  failed:ids(list.filter(r=>r.state==='fail')),pending:ids(list.filter(r=>!decided(r.state))),
  command:hub+' replay '+id+' --isolated'
 }));
 const axes=q.dimensions.filter(d=>d.id!=='evidence'&&d.state!=='na').map(d=>({
  id:d.id,label:d.label,state:d.state,checks:d.checks,measured:d.n>0,...(d.n?{}:{guide:d.guide})
 }));
 const required=minimumAxes(axes.length);
 const unmeasuredAxes=ids(axes.filter(a=>!a.measured));
 const unmappedAxes=ids(axes.filter(a=>!a.checks.length));
 const gaps={
  failed:ids(checks.filter(r=>r.state==='fail')),
  pending:ids(checks.filter(r=>!decided(r.state))),
  unmapped:ids(checks.filter(r=>!r.static&&!r.scene)),
  unmeasuredAxes,unmappedAxes,
  missingScenes:Math.max(0,ratingRequirements.scenes-q.scenes),
  missingAxes:Math.max(0,required-(axes.length-unmeasuredAxes.length)),
  needsScenes:Math.max(0,ratingRequirements.scenes-q.design.scenes),
  needsAxes:Math.max(0,required-q.design.coveredAxes)
 };
 const result={id:node.id,label:node.label,module:q.module,source:location(graph.nodes?.[node.id]),
  credibility:q.credibility,confidence:q.confidence,alert:q.alert,critical:q.critical,
  checks,notApplicable,scenes,measuredScenes:q.scenes,axes,gaps};
 return {...result,next:actions(result)};
}

export function verificationCoverage({graph={},quality,network={},rows=[],buildId=null,limit=10}={}){
 // networkOf also attaches the build and edition checks to their true
 // owners. Keep graph-only entries visible if a partial view is supplied.
 const catalog=new Map(Object.values(graph.nodes||{}).map(n=>[n.id,n]));
 for(const node of Object.values(network.nodes||{}))catalog.set(node.id,node);
 const all=[...catalog.values()];
 const stale=quality&&quality.buildId!==buildId;
 // The normal path uses the existing assessment, including its ordering of
 // duplicate receipts and owner selection. Never reuse a foreign assessment.
 if(!quality||!buildId||stale||all.some(n=>!Object.hasOwn(quality.nodes,n.id))){
  const input=stale||!buildId?Object.values(rows).map(r=>({
   ...r,status:stale?'expired':(r.status??r.state)==='pass'?'unknown':r.status??r.state
  })):rows;
  quality=assessQuality({...network,nodes:all},input,{buildId});
 }
 const totals=counts();
 const modules=new Map(quality.modules.map(m=>[m.id,{id:m.id,label:m.label,...counts()}]));
 const nodes=all.map(node=>{
  const result=nodeCoverage(node,quality.nodes[node.id],graph);
  if(!buildId||stale)result.next.unshift({kind:'build',guide:'先确认磁盘构建身份，再重新读取同版证据。',command:hub+' quality --json'});
  tally(totals,result);
  if(!modules.has(result.module))modules.set(result.module,{id:result.module,label:result.module,...counts()});
  tally(modules.get(result.module),result);
  return result;
 });
 const rank=new Map(quality.queue.map((id,i)=>[id,i]));
 nodes.sort((a,b)=>rank.get(a.id)-rank.get(b.id)||byId(a,b));
 const maximum=Number.isSafeInteger(limit)&&limit>=0?limit:10;
 const priority=ids(nodes.filter(n=>n.next.length).slice(0,maximum));
 return {schema:'aieyra.hub.verification-coverage/1',buildId,requirements:ratingRequirements,
  totals,modules:[...modules.values()],nodes,priority,...inventoryFor(graph,all,quality)};
}
