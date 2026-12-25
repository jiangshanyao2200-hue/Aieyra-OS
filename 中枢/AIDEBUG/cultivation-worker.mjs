// Only a trusted desktop action creates a reviewer. The local submission
// protocol always uses the separate Agent entry point, never a caller flag.
import fs from 'node:fs';
import {parentPort,workerData} from 'node:worker_threads';
import {openCultivation} from './cultivation-store.mjs';
import {planNextWork,recommend} from './cultivation-policy.mjs';

export function inbox(profile,params,extra={}){
 const network=JSON.parse(fs.readFileSync(new URL('./network.json',import.meta.url),'utf8'));
 const store=openCultivation(profile,{network});
 try{
  const req=params?.op==='next'?{...params,quality:extra.quality}:params;
  return store.agent(req,extra.quality);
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
 const context=params.context&&typeof params.context==='object'?params.context:{};
 const quality=['pending','active'].includes(initial.status)?await readQuality():null;
 const identity=quality?inbox(profile,self):initial;
 if(params.op==='next')return planNextWork(identity,quality,context);
 return {...identity,assignments:recommend(identity,quality,context)};
}

if(parentPort&&workerData?.kind==='hub-cultivation'){
 let store;
 try{
  const {profile,request,evidence}=workerData;
  const network=JSON.parse(fs.readFileSync(new URL('./network.json',import.meta.url),'utf8'));
  store=openCultivation(profile,{network,readOnly:request.op==='snapshot'&&!request.refresh});
  const data=store.owner(request,evidence);
  parentPort.postMessage({ok:true,data});
 }catch(error){
  parentPort.postMessage({ok:false,error:/^[\u3400-\u9fff]/.test(error.message)?error.message:'本地栽培账本暂不可用，请检查版本和存储状态'});
 }finally{store?.close();}
}
