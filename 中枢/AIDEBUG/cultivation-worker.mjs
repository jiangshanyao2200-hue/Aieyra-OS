// Only a trusted desktop action creates a reviewer. The local submission
// protocol always uses the separate Agent entry point, never a caller flag.
import fs from 'node:fs';
import {parentPort,workerData} from 'node:worker_threads';
import {openCultivation} from './cultivation-store.mjs';
import {planNextWork,compactRecommendations} from './cultivation-policy.mjs';

function readNetwork(){
 try{return JSON.parse(fs.readFileSync(new URL('./network.json',import.meta.url),'utf8'));}
 catch{return null;} // The store only permits unscoped read-only snapshots without a graph.
}
function withNetworkNodePaths(network,context){
 const raw=context&&typeof context==='object'?context:{};
 const nodePaths={...(raw.nodePaths&&typeof raw.nodePaths==='object'?raw.nodePaths:{})};
 for(const node of Array.isArray(network?.nodes)?network.nodes:[]){
  if(node?.id&&node?.entry?.file){
   const existing=Array.isArray(nodePaths[node.id])?nodePaths[node.id]:[];
   nodePaths[node.id]=existing.includes(node.entry.file)?existing:[node.entry.file,...existing];
  }
 }
 return {...raw,nodePaths};
}
export function inbox(profile,params,extra={}){
 const network=readNetwork();
 const store=openCultivation(profile,{network});
 try{
  const req=params?.op==='next'?{...params,context:withNetworkNodePaths(network,params.context),quality:extra.quality}:params;
  const result=store.agent(req,extra.quality);
  if(params?.secret&&typeof params.secret==='string'&&JSON.stringify(result).includes(params.secret)){
   throw Error('公开工单内容包含注册凭据');
  }
  return result;
 }finally{store.close();}
}
// Authenticate first and release SQLite before reading potentially slow build
// evidence. The caller supplies handoff context, never the measured quality.
export async function cultivationRequest(profile,params,readQuality){
 if(params?.op==='parallel'){
  inbox(profile,params);
  const quality=await readQuality();
  if(!quality)throw Error('本机检查证据暂不可用');
  return inbox(profile,params,{quality});
 }
 if(params?.op!=='next'&&!(params?.op==='self'&&params.assignments===true))return inbox(profile,params);
 const self={...params,op:'self'},initial=inbox(profile,self);
 const context=withNetworkNodePaths(readNetwork(),params.context);
 const shouldRefresh=['pending','active'].includes(initial.status);
 const quality=shouldRefresh?await readQuality():null;
 const identity=shouldRefresh?inbox(profile,self):initial;
 const plan=planNextWork(identity,quality,context);
 const result=params.op==='next'?plan:{...identity,assignments:compactRecommendations(plan),resumable:plan.resumable};
 if(params?.secret&&typeof params.secret==='string'&&JSON.stringify(result).includes(params.secret)){
  throw Error('公开工单内容包含注册凭据');
 }
 return result;
}

if(parentPort&&workerData?.kind==='hub-cultivation'){
 let store;
 try{
  const {profile,request,evidence}=workerData;
  store=openCultivation(profile,{network:readNetwork(),readOnly:request.op==='snapshot'&&!request.refresh});
  const data=store.owner(request,evidence);
  parentPort.postMessage({ok:true,data});
 }catch(error){
  parentPort.postMessage({ok:false,error:/^[\u3400-\u9fff]/.test(error.message)?error.message:'本地栽培账本暂不可用，请检查版本和存储状态'});
 }finally{store?.close();}
}
