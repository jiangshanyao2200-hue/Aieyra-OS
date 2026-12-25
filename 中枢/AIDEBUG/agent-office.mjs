// AI-CHAIN: hub.agent-bridge -> link.channel | 新建隔离办公室，按原工位和投递编号核对双向签收
import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {until} from '../Agent/program-driver.mjs';
import {project,osRoot} from './project-sources.mjs';

const invoke=promisify(execFile);
export async function prepareOffice(driver,timing={}){
 const {profileDir,scratch}=driver;
 const root=path.join(profileDir,'Programs','Link Office');
 if(path.dirname(profileDir)!==scratch||!/^aieyra-foreground-\d+$/.test(path.basename(profileDir))||
  !fs.lstatSync(path.join(profileDir,'.agent-bound')).isFile())throw Error('仅供本轮启动的隔离办公室');
 fs.mkdirSync(path.join(root,'config'),{recursive:true});
 fs.writeFileSync(path.join(root,'config/control.json'),JSON.stringify({
  coordination_mode:'local',foreground_only:true,
  local_projects:[{id:'os',name:'OS',root:path.join(profileDir,'Project'),source:'AGENTS.md'}]
 }),{flag:'wx'});
 // Only store timings and a fixed phase name, never the runtime record.
 async function timed(phase,run){
  const start=performance.now();
  try{return await run();}
  catch(error){
   timing.failed=phase;
   if(phase==='open'&&error?.message==='模块没有及时响应')timing.reason='module_timeout';
   throw error;
  }
  finally{timing[phase+'Ms']=Math.round(performance.now()-start);}
 }
 await timed('open',()=>driver.desktop.moduleAction({module:'link',action:'open'},{isolatedLinkStart:true}));
 const session=await timed('health',()=>until(async()=>{
  const file=path.join(root,'runtime','office.json');
  if(!fs.existsSync(file))return;
  const v=JSON.parse(fs.readFileSync(file,'utf8'));
  if(v.state!=='ready')return;
  if(!Number.isInteger(v.port)||v.port<1025||v.port>65535||[17930,17932,17935,17936].includes(v.port))
   throw Error('隔离办公室端口无效');
  const origin='http://127.0.0.1:'+v.port;
  const result=await fetch(origin+'/api/health',{redirect:'error',signal:AbortSignal.timeout(2500)});
  const {office_id,runtime_id,pid}=await result.json();
  if(!result.ok||!office_id||!runtime_id||runtime_id!==v.runtime_id||pid!==v.pid)throw Error('隔离服务身份不一致');
  return {scratch,root,origin,office_id,runtime_id};
 },'隔离办公室没有就绪',45000));
 fs.writeFileSync(path.join(scratch,'agent-session.json'),JSON.stringify(session),{flag:'wx'});
 async function call(...args){
  const cli=project(osRoot+'/AIDEBUG/ui-probe/link-peer.py');
  try{
   const {stdout}=await invoke('python',['-B','-X','utf8',cli,'--scratch',scratch,'--peer','root',...args],{windowsHide:true,timeout:72000});
   const r=JSON.parse(stdout);
   if(r.ok!==true||r.peer!=='root')throw Error();
   return r;
  }catch(e){
   let code;
   try{code=JSON.parse(e.stderr).error;}catch{}
   throw Error('隔离 Link '+args[0]+' '+(/^[a-zA-Z0-9_-]{1,80}$/.test(code||'')?code:'调用失败'));
  }
 }
 const leader=await timed('join',async()=>{
  const joined=await call('join');
  if(joined.self_test!=='acknowledged')throw Error('领导席未自收');
  return joined;
 });
 return {
  async wait(){
   const roster=await until(async()=>{
    const row=await call('observe');
    return row.count===3&&row.peers;
   },'等待两个观察席超时',160000);
   if(new Set(roster.map(row=>row.actor)).size!==3)throw Error('观察席身份重复');
   return Object.fromEntries(roster.map(row=>[row.peer,row.actor]));
  },
  async discuss(actors,peer,prompt){
   const request='check-'+randomUUID().slice(0,12);
   const sent=await call('send','--to',peer,'--text',prompt,'--request-id',request);
   if(sent.source!==leader.actor||sent.target!==actors[peer])throw Error('投递对象不符');
   const answer=await call('read','--wait','60');
   if(answer.source!==actors[peer]||answer.request_id!==request+'-reply'||!answer.body?.trim()||answer.body.length>320)
    throw Error('回信工位、编号或内容不符');
   const received=await call('lookup','--id',sent.id);
   if(!received.read_at||received.recipient!==actors[peer])throw Error('观察席未签收原信');
   const ack=await call('ack','--id',answer.id);
   if(ack.state!=='acknowledged'||ack.id!==answer.id)throw Error('回信签收失败');
   // Treat the participant's observation as plain reply text. No commands, paths
   // or tool arguments are taken from the message or written into the report.
   return answer.body.trim();
  }
 };
}
