// AI-CHAIN: hub.engine -> hub.map | Track working tree changes, consumers and registered replay checks. | center | center.map
import {reviewRoute} from './review-routes.mjs';
// Scope is advisory. Only snapshotValidity and verified receipts can attest a build.
export function changedFiles(before,after){
 return [...new Set([...Object.keys(before),...Object.keys(after)])].sort()
  .filter(file=>before[file]!==after[file])
  .map(file=>({file,kind:before[file]==null?'added':after[file]==null?'removed':'modified'}));
}

function add(table,key,value){
 if(!key||!value)return;
 let set=table.get(key);
 if(!set)table.set(key,set=new Set());
 set.add(value);
}
const sorted=set=>[...set].sort();
export function dependencyIndex(city,network){
 const consumers=new Map(),owners=new Map(),members=new Map(),known=new Set(),byId=new Map();
 for(const file of city.buildings){
  known.add(file.path);
  for(const id of file.nodes)add(owners,file.path,id);
  for(const other of file.consumers)add(consumers,file.path,other);
 }
 for(const link of city.resourceLinks||[]){
  known.add(link.from);known.add(link.to);
  add(consumers,link.to,link.from);
 }
 for(const component of city.components||[]){
  for(const file of component.registered||[])add(consumers,component.source,file);
  for(const id of [component.key,component.id])if(component.source)byId.set(id,component.source);
 }
 for(const pkg of city.goPackages||[]){
  for(const file of pkg.files){add(members,pkg.id,file);add(consumers,file,pkg.id);}
  for(const id of pkg.imports)add(consumers,id,pkg.id);
 }
 for(const [id,files] of members)for(const file of files)add(consumers,id,file);
 for(const node of network.nodes){
  const path=known.has(node.target)?node.target:node.entry?.file;
  if(!path)continue;
  byId.set(node.id,path);
  add(owners,path,node.id);
  if(node.target&&node.target!==path&&known.has(node.target))add(owners,node.target,node.id);
 }
 // Resolve all declarations first. A file without its own node can be
 // shared by multiple edge sources. Never let traversal order pick a winner.
 const inferred=new Map();
 for(const edge of network.edges) add(inferred,edge.source?.file,edge.from);
 const declared=new Set(owners.keys());
 for(const [file,ids] of inferred)if(!declared.has(file))owners.set(file,ids);
 const provenance={};
 const ownership={};
 for(const file of sorted(owners.keys())){
  const ids=sorted(owners.get(file));
  ownership[file]=ids;
  provenance[file]={basis:declared.has(file)?'node':'edge',primary:ids.length===1?ids[0]:null,
   joint:ids.length>1?ids:[],edgeSources:sorted(inferred.get(file)||[])};
 }
 // Keep the previous index readable across deletions and older snapshots.
 return {owners:ownership,provenance,
  consumers:Object.fromEntries([...consumers].map(([k,v])=>[k,sorted(v)])),
  byId:Object.fromEntries(byId)};
}

export function impactOf({changes,network,index,prior,checks={},requested=[]}){
 const nodes=new Map(network.nodes.map(n=>[n.id,n]));
 const byCheck=new Map(),filesByNode=new Map(),checksByFile=new Map();
 for(const n of nodes.values())for(const id of n.checkIds||[])add(byCheck,id,n.id);
 for(const [id,check] of Object.entries(checks))add(checksByFile,check.source?.file,id);
 const lookup=(key,field)=>[index,prior].flatMap(t=>Object.hasOwn(t?.[field]||{},key)?t[field][key]:[]);
 const seeds=requested.length?[...new Set(requested.map(key=>lookup(key,'byId')[0]||key.replace(/^code:/,'')))].map(file=>({file,kind:'query'})):changes;
 const files=[],allChecks=new Set(),allConsumers=new Set(),allScenes=new Set();
 for(const {file,kind} of seeds){
  const ids=new Set(),seen=new Set([file]),localChecks=new Set(checksByFile.get(file)||[]);
  // Keep the complete reverse closure for inspection. Stop assigning tests at
  // the nearest declared module on each branch, before shared app bootstraps.
  const boundary=new Set([file]);
  for(const path of boundary){
   const owned=lookup(path,'owners').filter(id=>nodes.has(id));
   if(owned.length)for(const id of owned)ids.add(id);
   else for(const ref of lookup(path,'consumers'))boundary.add(ref);
  }
  for(const path of seen)for(const ref of lookup(path,'consumers'))seen.add(ref);
  for(const check of localChecks)for(const id of byCheck.get(check)||[])ids.add(id);
  for(const id of ids){
   add(filesByNode,id,file);
   for(const check of nodes.get(id).checkIds||[])localChecks.add(check);
  }
  for(const check of localChecks)allChecks.add(check);
  seen.delete(file);
  for(const consumer of seen)allConsumers.add(consumer);
  const ownership=index.provenance?.[file]||prior?.provenance?.[file];
  const review=ids.size||localChecks.size?null:reviewRoute(file,kind);
  files.push({file,kind,...(review?{review}:{}),nodes:sorted(ids),...(ownership?{ownership}:{}),direct:sorted(new Set(lookup(file,'consumers'))),checks:sorted(localChecks)});
 }
 const links=network.edges.filter(e=>filesByNode.has(e.from)||filesByNode.has(e.to));
 for(const edge of links){
  for(const id of edge.checks||[])allChecks.add(id);
  for(const scene of edge.scenes||[])allScenes.add(scene);
 }
 for(const id of allChecks)if(checks[id]?.scene)allScenes.add(checks[id].scene);
 const affected=sorted(filesByNode.keys()).map(id=>{
  const n=nodes.get(id);
  return {id,label:n.label,module:n.module,entry:n.entry&&{file:n.entry.file,line:n.entry.line},
   paths:sorted(filesByNode.get(id)),checks:n.checkIds||[]};
 });
 return {files,consumers:sorted(allConsumers),nodes:affected,checks:sorted(allChecks),scenes:sorted(allScenes),
  gaps:{unmapped:files.filter(f=>!f.nodes.length&&!f.checks.length).map(f=>f.file),
   unchecked:affected.filter(n=>!n.checks.length).map(n=>n.id)}};
}

const reviews={
 changed:['改动待验','改动涉及此处，尚无当前版本的完整结果'],
 previousFailure:['上次未通过','上次检查失败，需在当前版本核对'],
 reference:['历史记录','可查阅上次记录，当前版本尚未验证'],
 uncovered:['未覆盖','没有登记独立检查'],
};
export function reviewStatus(data,impact,previousRows={}){
 const affected=new Map(impact.nodes.map(n=>[n.id,n.paths]));
 const counts={changed:0,previousFailure:0,reference:0,uncovered:0};
 const describe=kind=>({kind,label:reviews[kind][0],detail:reviews[kind][1]});
 for(const n of data.network.nodes){
  const ids=n.checkIds||[],paths=affected.get(n.id);
  if(paths)n.changedPaths=paths;
  const history=ids.some(id=>data.checkRows?.[id]?.state==='expired');
  const failure=ids.some(id=>data.checkRows?.[id]?.state==='expired'&&
    [previousRows[id]?.state,previousRows[id]?.observedState].includes('fail'));
  if(['fail','blocked','pass','broken'].includes(n.state)||n.issues)continue;
  const kind=failure?'previousFailure':paths?'changed':history?'reference':!ids.length?'uncovered':null;
  if(!kind)continue;
  counts[kind]++;
  n.review=describe(kind);n.summary=n.review.detail;
 }
 for(const zone of data.network.zones||[]){
  if(['fail','blocked','pass'].includes(zone.health))continue;
  const kinds=new Set(data.network.nodes.filter(n=>n.zone===zone.id).map(n=>n.review?.kind));
  const kind=['previousFailure','changed','reference'].find(k=>kinds.has(k));
  if(kind)zone.review=describe(kind);
 }
 return counts;
}
