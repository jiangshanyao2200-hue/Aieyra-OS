import path from 'node:path';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';
import {liveSession} from './live.mjs';
import {diskBuild,sameBuild} from './launch-status.mjs';

// Operator-initiated only. Keep the existing host and office ownership protocols.
// Never print a profile, runtime identifier, message body or raw command output.
const run=promisify(execFile);
const id=x=>typeof x==='string'&&/^[0-9a-f]{32}$/.test(x);
const officeOK=o=>o?.service==='aieyra-together-link'&&o.origin==='http://127.0.0.1:17936'&&
 id(o.office_id)&&id(o.runtime_id)&&Number.isSafeInteger(o.pid)&&o.pid>0;
const online=l=>l?.online&&l.state!=='fail'&&Number.isSafeInteger(l.pid)&&l.pid>0&&l.identity?.hostPid===l.pid;
function launch(exe){
 return new Promise((resolve,reject)=>{
  const child=spawn(exe,['-restart'],{cwd:path.dirname(exe),windowsHide:true,detached:true,stdio:'ignore'});
  child.once('error',()=>reject(Error('无法启动研发版交接。')));
  child.once('spawn',()=>{child.unref();resolve();});
 });
}
async function office(exe,action,expected){
 try{
  const args=['office',action];if(expected)args.push(expected);
  const {stdout}=await run(path.join(path.dirname(exe),'Aieyra Link.exe'),args,
   {cwd:path.dirname(exe),encoding:'utf8',windowsHide:true,timeout:135000,maxBuffer:65536});
  return JSON.parse(stdout);
 }catch{
  throw Error(action==='restart'?'Link 预检或交接未完成，请查办公室状态，勿连续重启。':'无法核对常驻 Link 办公室。');
 }
}

export function hotTarget(args){
 const values=args.filter(x=>x!=='--json');
 if(values.length!==1||!['desktop','link'].includes(values[0])||args.length>2)
  throw Error('用法为 AIDEBUG.cmd hot desktop 或 AIDEBUG.cmd hot link，可附加 --json。');
 return values[0];
}

export async function handoff(target,exe,root,{probe=liveSession,read=diskBuild,open=launch,control=office,
 pause=delay,now=Date.now}={}){
 if(target!=='desktop'&&target!=='link')throw Error('未知交接目标');
 const start=now(),previous=await control(exe,'status');
 if(!officeOK(previous))throw Error('尚未确认常驻 Link 身份，未执行交接。');
 const before=await probe(exe,root,{lightweight:true});
 if(!online(before))throw Error('当前研发宿主未就绪，未执行交接。');
 const report={schema:'aieyra.hot/1',target,previousHost:before.pid,previousOffice:previous.pid};
 let next=previous,after=before,disk;
 if(target==='link'){
  // The launcher compares the expected runtime, probes a temporary profile,
  // drains the existing process and starts the successor on its original port.
  next=await control(exe,'restart',previous.runtime_id);
  if(!officeOK(next)||next.office_id!==previous.office_id||next.runtime_id===previous.runtime_id)
   throw Error('Link 交接结果与原办公室不匹配。');
  after=await probe(exe,root,{lightweight:true});
  if(!online(after)||after.pid!==before.pid||after.identity.startedAt!==before.identity.startedAt)
   throw Error('后台交接期间桌面已变化，请复核当前实例。');
 }else{
  if(['restoring','preparing','committed'].includes(before.identity.handoff))throw Error('桌面正在交接窗口，请稍后重试。');
  disk=read(exe);
  if(disk.state!=='pass')throw Error('磁盘构建与收据未能核合，已保留原窗口。');
  await open(exe);
  const limit=now()+45000;
  do{
   await pause(350);
   after=await probe(exe,root,{lightweight:true});
   if(online(after)&&after.pid===before.pid&&after.identity.startedAt===before.identity.startedAt&&
      after.identity.handoff==='blocked'&&after.identity.handoffAttempt>(before.identity.handoffAttempt??0))
    throw Error('桌面已保留原窗口，请检查 Link 未完成的编辑、草稿保存和窗口切换。');
   if(online(after)&&(after.pid!==before.pid||after.identity.startedAt!==before.identity.startedAt)&&
      sameBuild(after.build,disk.build)&&after.identity.reload?.enabled){
    if(after.identity.handoff==='partial')throw Error('桌面已切换，部分原窗口未能恢复。');
    if(after.identity.handoff==='complete')break;
   }
  }while(now()<limit);
  if(!online(after)||(after.pid===before.pid&&after.identity.startedAt===before.identity.startedAt)||
    after.identity.handoff!=='complete'||!sameBuild(after.build,disk.build)||!after.identity.reload?.enabled)
   throw Error('未能核实新宿主和热重载状态。请检查原窗口的草稿提示和 live 状态。');
 }
 const confirmed=await control(exe,'status');
 if(!officeOK(confirmed)||confirmed.office_id!==previous.office_id||
    confirmed.runtime_id!==next.runtime_id||confirmed.pid!==next.pid)
  throw Error('交接后无法确认常驻 Link 的连续性。');
 if(target==='desktop'){
  // An overlapping publish may supersede the build while its windows restore.
  const latest=read(exe);
  if(latest.state!=='pass'||!sameBuild(latest.build,disk.build)||latest.binarySHA!==disk.binarySHA||latest.receiptSHA!==disk.receiptSHA)
   throw Error('交接期间磁盘版本已变化，请复核当前实例，不要连续重启。');
 }
 return {...report,host:after.pid,office:next.pid,build:after.build.build_id,
  elapsedMs:now()-start,officePreserved:true,backendReplaced:target==='link',verified:true};
}
