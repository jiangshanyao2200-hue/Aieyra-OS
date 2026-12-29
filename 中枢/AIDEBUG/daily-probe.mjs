// AI-CHAIN: hub.engine -> hub.sensing | 隔离测试只读上次日用核对的脱敏摘要 | center | center.module-evidence
import fs from 'node:fs';
import {snapshotFile} from './desktop-status.mjs';
import {sameBuild,digestPattern,reloadReady,settledHandoff} from './launch-status.mjs';
import {dailyApplies,dailyTarget,dailyFromSense,safeDaily,noDaily} from './daily-evidence.mjs';

export function hostProblem(live,{strict=false}={}){
 if(!live?.online)return live?.code&&live.code!=='instance-offline'?'unavailable':'offline';
 if(live.code||['fail','blocked'].includes(live.state))return 'unavailable';
 const i=live.identity,reload=i?.reload;
 if(strict&&(!i||!Number.isSafeInteger(live.pid)||live.pid<=0||live.pid!==i.hostPid||!i.startedAt||
    !sameBuild(i.build,live.build)))return 'unavailable';
 if(((strict||i?.handoff!=null)&&!settledHandoff(i?.handoff))||((strict||reload)&&!reloadReady(reload)))return 'pending';
 return null;
}

// Only the explicit, non-isolated check/launch/observe commands may use this path.
export async function collectDaily({live,disk,runtime,sense}){
 const problem=hostProblem(live,{strict:true});
 if(problem)return noDaily(problem);
 if(disk?.state!=='pass'||!sameBuild(disk.build,live.build)||!digestPattern.test(runtime??'')||
    runtime!==disk.build.runtime_digest||runtime!==disk.build.runtime)return noDaily('mismatch');
 try{
  const sample=await sense();
  if(!sample?.online||!sameBuild(sample.build,live.build)||sample.hostStartedAt!==Date.parse(live.identity.startedAt))
   return noDaily('unavailable');
  return dailyFromSense(sample);
 }catch{return noDaily('unavailable');}
}

// No connection to the desktop, profile, or model from a test. The published
// snapshot is historical even when the build and time window match.
export function dailyReference({buildId,runtime,nodes,scene,stable=true}={},read=readSnapshot,now=Date.now()){
 const scope=new Set(Array.isArray(nodes)?nodes.filter(dailyTarget):[]);
 const reference={basis:'last-check',scene:typeof scene==='string'&&/^[a-z][a-z0-9.-]{0,63}$/.test(scene)?scene:null,
  scope:[...scope],state:'unavailable',operations:[]};
 if(!stable)return {...reference,state:'unstable'};
 if(!/^[a-f0-9]{32}$/.test(buildId??'')||!digestPattern.test(runtime??''))return reference;
 try{
  const snap=read();
  if(snap?.schema!=='aieyra.hub.desktop/2'||snap.collection?.state!=='pass')return reference;
  if(snap.buildId!==buildId||snap.sources?.runtime!==runtime||snap.build?.runtime_digest!==runtime)
   return {...reference,state:'mismatch'};
  const d=safeDaily(snap.daily,{now,buildId,runtime});
  if(d.state!=='matched')return {...reference,state:d.state};
  if(!scope.size)return {...reference,state:'unscoped'};
  const operations=d.operations.filter(r=>reference.scope.some(id=>dailyApplies(id,r)));
  return {...reference,state:'matched',at:d.at,buildId,runtime,operations,alerts:operations.filter(r=>r.result!=='ok').length};
 }catch{return reference;}
}
function readSnapshot(){
 const file=snapshotFile();
 const stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.nlink!==1||stat.size>16*1024*1024)return null;
 return JSON.parse(fs.readFileSync(file,'utf8'));
}
