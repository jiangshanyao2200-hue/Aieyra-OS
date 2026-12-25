// AI-CHAIN: hub.agent-bridge -> hub.desktop-host | 只在接入节点展示本机同一构建的联测计数
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

export function agentSummary(report){
 const rows=report?.results;
 if(report?.schema!=='aieyra.agent-test/1'||!report.stable||!Array.isArray(rows))return null;
 return {schema:'aieyra.agent-summary/1',build:report.build,started:report.started,passed:report.passed===true,
  total:Number.isSafeInteger(report.coverage?.total)&&Array.isArray(report.companions)?report.coverage.total+report.companions.length:null,
  completed:rows.filter(row=>row.ok&&row.confirmed).length,
  tools:rows.filter(row=>row.toolOK).length,
  peers:rows.filter(row=>row.peerAcknowledged).length};
}

export async function publishAgentSummary(root,report){
 const summary=agentSummary(report);
 if(!summary)return;
 const temp=path.join(root,'.agent-'+randomUUID()+'.tmp');
 await fs.writeFile(temp,JSON.stringify(summary),{flag:'wx'});
 await fs.rename(temp,path.join(root,'latest.json'));
}

export function agentFacts(summary,buildId){
 if(!buildId||summary?.schema!=='aieyra.agent-summary/1'||summary.build!==buildId)return [];
 const {completed,total,tools,peers,started}=summary;
 if(total===null&&summary.passed===false&&Number.isFinite(Date.parse(started))){
  return [['同一版本','联测未完成'],['联测时间',new Date(started).toLocaleString('zh-CN',{hour12:false})]];
 }
 if(![completed,total,tools,peers].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1024)||
  !total||completed>total||tools>total||peers>2||!Number.isFinite(Date.parse(started)))return [];
 const passed=summary.passed===true&&completed===total;
 return [['同一版本',passed?'联测通过':'待复核'],['完成往返',completed+' / '+total],
  ['工具已核对',String(tools)],...(peers?[['观察席回信',peers+' / 2']]:[]),
  ['联测时间',new Date(started).toLocaleString('zh-CN',{hour12:false})]];
}

export async function readAgentFacts(root,buildId){
 try{
  const file=path.join(root,'latest.json'),s=await fs.lstat(file);
  if(!s.isFile()||s.size>2048)return [];
  return agentFacts(JSON.parse(await fs.readFile(file,'utf8')),buildId);
 }catch{return [];}
}
