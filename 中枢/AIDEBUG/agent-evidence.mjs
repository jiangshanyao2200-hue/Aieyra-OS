// AI-CHAIN: hub.agent-bridge -> hub.desktop-host | 程序联测结果按同构建供接入节点和生长总览只读核对
import fs from 'node:fs/promises';
import {constants as fsConstants} from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

import {proofFailure,publicAgentRole} from './agent-observation.mjs';

// Persist bounded, public role identifiers and first failed steps only.
// The role list comes from the same catalog as the local observation page.
const stages={startup:'启动隔离桌面',office:'准备隔离工位',canvas:'准备画布',browser:'准备浏览器',programs:'程序接入',
 open:'打开程序',surface:'定位程序界面',before:'读取操作前画面',read:'读取程序状态',working:'核对工作状态',
 peer:'等待协作回信',tool:'核对工具回执',confirmed:'回到原会话',after:'核对操作结果',coverage:'核对登记与覆盖',
 close:'退出隔离桌面',duplicate:'核对重复回执',review:'复核本次联测',pass:'已完成'};
const failedStep=k=>k==='pass'?'review':stepKey(k);
const stepKey=k=>typeof k==='string'&&Object.hasOwn(stages,k)?k:'review';
function completeDetail(summary){
 const d=summary.detail;
 // Legacy aggregate receipts did not record identities. Never fabricate a role list for them.
 if(d===undefined)return true;
 if(!Array.isArray(d?.items)||d.partial||d.stage||summary.tools!==summary.total||
  d.items.length!==summary.total||d.items.length>32)return false;
 const ids=new Set();
 for(const entry of d.items){
  if(!Array.isArray(entry))return false;
  const [id,step]=entry;
  if(step!=='pass'||!publicAgentRole(id)||ids.has(id))return false;
  ids.add(id);
 }
 return true;
}
function roleDetail(report){
 const rows=report.results,seen=new Set(),items=[];
 for(const row of rows.slice(0,32)){
  const id=publicAgentRole(row?.id)?.id||'extension';
  const failed=row.failed||proofFailure(report,row.id);
  const key=failed?failedStep(failed):row?.open!==true?'open':row?.read!==true?'read':row?.toolOK!==true?'tool':
   row?.response!==true||row?.confirmed!==true?'confirmed':row.ok===true?'pass':'review';
  const step=seen.has(id)&&id!=='extension'?'duplicate':key;
  seen.add(id);
  items.push([id,step,Number.isSafeInteger(row?.ms)&&row.ms>=0&&row.ms<=3600000?row.ms:null]);
 }
 return {items,stage:report.failed?failedStep(report.failed):null,partial:rows.length>items.length};
}
export function agentGrowth(summary,buildId,now=Date.now()){
 const empty=state=>({state,items:[]});
 if(!buildId||summary?.schema!=='aieyra.agent-summary/1'||!summary.build)return empty('missing');
 if(summary.build!==buildId)return empty('other-build');
 const at=Date.parse(summary.started);
 if(!Number.isFinite(at)||at>now)return empty('missing');
 if(now-at>=86400000)return empty('stale');
 if(!agentFacts(summary,buildId,now).length)return empty('missing');
 const detail=summary.detail;
 if(!Array.isArray(detail?.items)||detail.items.length>32)return empty('missing');
 const items=[],seen=new Set();
 for(const row of detail.items){
  if(!Array.isArray(row))return empty('missing');
  const [id,key,ms]=row;
  const role=publicAgentRole(id);
  const status=role&&seen.has(id)?'duplicate':!role&&key==='pass'?'review':stepKey(key);
  seen.add(id);
  items.push({name:role?.name||'扩展程序',app:role?.app||'扩展',stage:stages[status],passed:status==='pass',
   ms:Number.isSafeInteger(ms)&&ms>=0&&ms<=3600000?ms:null});
 }
 const first=items.find(r=>!r.passed);
 const passed=summary.passed===true&&!first&&completeDetail(summary)&&items.length>0&&
  summary.completed===summary.total&&items.length===summary.total;
 return {state:passed?'passed':'review',at,completed:items.filter(r=>r.passed).length,total:summary.total,
  stage:first?.stage||stages[passed?'pass':stepKey(detail.stage)],items};
}
export async function readAgentGrowth(root,buildId){
 return agentGrowth(await readAgentSummary(root),buildId);
}
async function readAgentSummary(root){
 let handle;
 try{
  const file=path.join(root,'latest.json');
  const pre=await fs.lstat(file,{bigint:true});
  if(!pre.isFile()||pre.isSymbolicLink()||pre.size>8192n)return null;
  handle=await fs.open(file,fsConstants.O_RDONLY|(fsConstants.O_NOFOLLOW||0));
  const st=await handle.stat({bigint:true});
  if(!st.isFile()||st.size>8192n||st.dev!==pre.dev||st.ino!==pre.ino)return null;
  const len=Number(st.size);
  const buf=Buffer.allocUnsafe(len);
  let off=0;
  while(off<len){
   const {bytesRead}=await handle.read(buf,off,len-off,off);
   if(bytesRead<=0)break;
   off+=bytesRead;
  }
  if(off!==len)return null;
  const probe=Buffer.allocUnsafe(1);
  if((await handle.read(probe,0,1,off)).bytesRead>0)return null;
  return JSON.parse(buf.toString('utf8'));
 }catch{return null;}
 finally{await handle?.close().catch(()=>{});}
}


export function agentSummary(report){
 const rows=report?.results;
 if(report?.schema!=='aieyra.agent-test/1'||report.stable!==true||!Array.isArray(rows)||rows.some(r=>!r||typeof r!=='object'))return null;
 const detail=rows.length&&rows.every(r=>r.id===undefined)?null:roleDetail(report);
 return {schema:'aieyra.agent-summary/1',build:report.build,started:report.started,passed:report.passed===true,
  ...(detail?{detail}:{}),
  total:Number.isSafeInteger(report.coverage?.total)&&Array.isArray(report.companions)?report.coverage.total+report.companions.length:null,
  completed:detail?detail.items.filter(([,step])=>step==='pass').length:rows.filter(row=>row.ok&&row.confirmed).length,
  tools:rows.filter(row=>row.toolOK).length,
  peers:rows.filter(row=>row.peerAcknowledged).length};
}

export async function publishAgentSummary(root,report){
 const summary=agentSummary(report);
 if(!summary)return;
 const temp=path.join(root,'.agent-'+randomUUID()+'.tmp');
 let handle;
 let renamed=false;
 try{
  handle=await fs.open(temp,fsConstants.O_CREAT|fsConstants.O_EXCL|fsConstants.O_WRONLY|(fsConstants.O_NOFOLLOW||0),0o600);
  await handle.writeFile(JSON.stringify(summary),'utf8');
  await handle.sync();
  await handle.close();
  handle=null;
  await fs.rename(temp,path.join(root,'latest.json'));
  renamed=true;
 }finally{
  await handle?.close().catch(()=>{});
  if(!renamed)await fs.unlink(temp).catch(()=>{});
 }
}

export function agentFacts(summary,buildId,now=Date.now()){
 if(!buildId||summary?.schema!=='aieyra.agent-summary/1'||summary.build!==buildId)return [];
 const {completed,total,tools,peers,started}=summary;
 const at=typeof started==='string'?Date.parse(started):NaN;
 if(!Number.isFinite(at)||at>now||now-at>=86400000)return [];
 if(total===null&&summary.passed===false){
  return [['同一版本','联测未完成'],['联测时间',new Date(started).toLocaleString('zh-CN',{hour12:false})]];
 }
 if(![completed,total,tools,peers].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1024)||
  !total||completed>total||tools>total||peers>2)return [];
 const passed=summary.passed===true&&completed===total&&completeDetail(summary);
 return [['同一版本',passed?'联测通过':'待复核'],['完成往返',completed+' / '+total],
  ['工具已核对',String(tools)],...(peers?[['观察席回信',peers+' / 2']]:[]),
  ['联测时间',new Date(started).toLocaleString('zh-CN',{hour12:false})]];
}

export async function readAgentFacts(root,buildId){
 return agentFacts(await readAgentSummary(root),buildId);
}
