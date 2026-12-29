// AI-CHAIN: hub.replays -> link.sharing | 保护同版回放到快照发布，按工程索引给出复验建议 | link | link.sharing
import {claimOrphanedCollected,recordReplay} from './link-queue.mjs';
import {changedFiles} from './workspace-impact.mjs';

export function replayScope(graph,scene,build,scenario,files){
 const checks=Object.values(graph.checks).filter(c=>c.scene===scene).map(c=>c.id).sort();
 const ids=new Set(checks),paths=new Set();
 const collect=entry=>{if(entry?.file&&Object.hasOwn(files,entry.file))paths.add(entry.file);};
 for(const id of checks)collect(graph.checks[id].source);
 for(const item of [...Object.values(graph.nodes),...graph.edges]){
  if(item.checks?.some(id=>ids.has(id)))collect(item.source);
 }
 return {build,scenario,checks,sourceCount:Object.keys(files).length,scope:[...paths].sort().slice(0,32)};
}

export function changeNotice(before,after,lookup,scene){
 const changed=changedFiles(before,after);
 const files=changed.slice(0,64).map(row=>row.file);
 let scope;
 if(files.length){
  try{scope=lookup(files);}catch{/* A second edit can invalidate the index itself. */}
 }
 const byFile=new Map((scope?.scope?.files||[]).map(f=>[f.file,f.checks||[]]));
 const scenes=new Map((scope?.verification||[]).map(c=>[c.id,c.scene]));
 const changes=files.map(file=>({file,scenes:[...new Set([scene,...(byFile.get(file)||[]).map(id=>scenes.get(id)).filter(Boolean)])]}));
 return {changes,changedCount:changed.length};
}

export async function finishReplay(ticket,info,collect,publish){
 if(recordReplay(ticket,{...info,phase:'ready'})!=='publishing')return 'collected';
 try{
  const result=await collect();
  if(!result.stable){
   recordReplay(ticket,{...info,...result.notice,phase:'expired'});
   return 'expired';
  }
  publish(result);
  recordReplay(ticket,{...info,phase:'published',publishedAt:Date.now()});
  return 'published';
 }catch(error){
  recordReplay(ticket,{...info,phase:'failed'});
  throw error;
 }
}

export async function publishOrphanedCollected(ticket,info,collect,publish){
 if(!claimOrphanedCollected(ticket,info))return 'none';
 try{
  const result=await collect();
  if(!result.stable){
   recordReplay(ticket,{...info,...result.notice,phase:'expired'});
   return 'expired';
  }
  publish(result);
  recordReplay(ticket,{...info,phase:'published',publishedAt:Date.now()});
  return 'published';
 }catch(error){
  recordReplay(ticket,{...info,phase:'failed'});
  throw error;
 }
}
