// AI-CHAIN: hub.agent-bridge -> code.canvas | Real operator input, interactive local turns and captured Code workspace.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomUUID, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { launchIsolatedShell } from '../Agent/sandbox-runner.mjs';
import { BrainGatewayClient } from '../Agent/brain-gateway.mjs';
import { verifyReceipt, matchesReply, assignmentInput } from '../Agent/program-driver.mjs';
import { frameHasContent } from './frame-content.mjs';
import { atom, describeTurn, writeReview } from './coding-observation.mjs';

const dir=fileURLToPath(new URL('../../核心/OS/Program/code/',import.meta.url));
const hash=data=>createHash('sha256').update(data).digest('hex');
const json=file=>JSON.parse(fs.readFileSync(file,'utf8'));
function write(file,value){
 atom(file,JSON.stringify(value,null,2));
}
const stateFile=key=>{
 if(!/^[0-9a-f-]{36}$/.test(key))throw Error('联测编号错误');
 return path.join(os.tmpdir(),'aieyra-interactive-'+key+'.json');
};
const pick=t=>t.parsed.messages.filter(m=>m.role==='user'&&!m.text?.startsWith('[Aieyra runtime context]')&&!m.text?.startsWith('[Progress observation]')).at(-1)?.text||'';
export function seatFor(t){
 const s=pick(t);
 if(s.startsWith('Mira 委派 · 仅处理当前项目，完成后返回改动、验证依据和未验项。\n'))return 'aria';
 if(t.parsed.toolNames.includes('project_map')&&!t.parsed.toolNames.includes('edit_file'))return 'mira';
 return 'program';
}
export function seatTurn(turns,seat,seq){
 const found=turns.filter(t=>seatFor(t)===seat&&(seq==null||t.seq===Number(seq)));
 if(found.length>1)throw Error('存在并发来信，请指定唯一轮号');
 return found[0];
}
async function assertInteractive(client){
 const health=await client.health();
 if(health.mode!=='interactive'||health.upstream||health.scriptQueueLength!==0)throw Error('只接受本机手动应答模式');
 return health;
}
function receipt(t){
 const r=t.parsed.lastToolResult;
 if(!r)return;
 const raw=r.text??r.content;
 try{return JSON.parse(raw)}catch{return raw}
}
// Resolve only an explicit project alias. Ordinary files still use the OS tool's own working directory.
export function projectPath(root,file){
 const segments=file.slice('@project/'.length).split('/');
 if(!file.startsWith('@project/')||segments.some(s=>!s||s==='.'||s==='..'||/[\\:\0]|[. ]$/.test(s)))throw Error('项目路径无效');
 let current=fs.realpathSync(root);
 for(const name of segments){
  current=path.join(current,name);
  const st=fs.lstatSync(current);
  if(st.isSymbolicLink()||(!st.isDirectory()&&(!st.isFile()||st.nlink!==1)))throw Error('不支持项目链接');
 }
 if(!fs.statSync(current).isFile())throw Error('请选择项目文件');
 return current;
}
// Keep provider state and raw bodies out of the evidence.
async function peer(out,seat,op='wait',number,name,...args){
 const run=json(path.join(out,'run.json'));
 if(run.finished)throw Error('联测已结束');
 const client=BrainGatewayClient.fromStateFile(stateFile(run.key));
 const h=await assertInteractive(client);
 if(h.pid!==run.pid)throw Error('实例已变化');
 const until=Date.now()+(op==='wait'?55000:0);
 let t;
 do{
  const {turns}=await client.turns({pending:true,raw:true});
  t=seatTurn(turns,seat,number);
  if(t||op!=='wait')break;
  await sleep(390);
 }while(Date.now()<until);
 if(!t){
  if(op==='wait'||op==='peek')return {waiting:true,seat};
  throw Error('来信已处理或角色、轮号不符');
 }
 const p=t.parsed;
 if(op==='wait'||op==='peek'){
  const status=json(path.join(out,'status.json'));
  return {seat,seq:t.seq,input:pick(t),tools:p.toolNames,receipt:receipt(t),protocol:p.protocol,model:p.model,
   project:status.project,target:run.target,content:status.board.content,
   mapAccess:status.board.content===false?'地图只读结构。读写凭据看 project_map，交接看 edits / sources，按版本或引用 verify 可用 operation=brief。expand 需要正文授权。':undefined,
   hint:'read_file、edit_file、view_image 的 path 可用 @project/ 加已有文件名，project_map 用项目相对路径'};
 }
 if(op==='schema')return t.tools.filter(a=>!name||(a.name??a.function?.name)===name);
 if(!number||!name)throw Error('请指定轮号与工具或答复');
 let spec;
 if(op==='call'){
  if(!p.toolNames.includes(name))throw Error('当前程序没有给出此工具');
  const params=JSON.parse(args[0]==='-'?fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''):args[0]||'{}');
  if(['read_file','edit_file','view_image'].includes(name)&&typeof params?.path==='string'&&params.path.startsWith('@project/')){
   params.path=projectPath(json(stateFile(run.key)+'.project').root,params.path);
  }
  const call='call_'+randomUUID().replaceAll('-','');
  spec={text:args[1]||'',tool_calls:[{id:call,name,arguments:params}]};
 }else if(op==='reply'&&name.trim())spec={text:name};
 else throw Error('可用 wait、peek、schema、call、reply');
 const ack=await client.replyTurn(t.id,spec);
 if(ack.id!==t.id||ack.accepted!==true)throw Error('本轮未签收');
 return {seat,seq:t.seq,accepted:true,action:op==='call'?name:'reply',callId:spec.tool_calls?.[0]?.id};
}
export function summarizeBoard(b,view){
 const v=view?.codeDesk||{};
 const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
 const lane=s=>({rows:count(s?.rows),visible:count(s?.visible),scrollable:s?.scrollable===true,
  belowAvatar:s?.belowAvatar===true,locatable:count(s?.locatable)});
 const layout=v.layout;
 return {connected:b?.connected===true,content:b?.connected&&typeof b.content==='boolean'?b.content:undefined,visible:!!view?.codeDesk?.observer,
  seats:v.seats,portraits:v.portraits,standby:v.standby,mapped:v.mapped,drawnFiles:v.files,receipts:v.receipts,
  ...(layout&&{layout:{workspace:lane(layout.workspace),executor:lane(layout.executor),
   overlaps:count(layout.overlaps),dependencies:count(layout.dependencies),
   ...(typeof layout.compared==='boolean'&&{compared:layout.compared}),
   ...(typeof layout.ready==='boolean'&&{checkedFiles:count(layout.checkedFiles),ready:layout.ready,focusRows:count(layout.focusRows),ranges:count(layout.ranges)})}}),
  expanded:typeof v.folded==='boolean'?!v.folded:undefined,
  files:b?.files??0,links:b?.links??0,pending:b?.pending??0,steps:b?.steps?.length??0,
  focus:b?.focus||'',actions:(b?.steps||[]).slice(0,10).map(s=>[s.role,s.action])};
}
export function pairReceipts(turns){
 const calls=[],seen=new Set();
 for(const t of turns){
  const seat=seatFor(t);
  for(const tc of t.reply?.tool_calls??[]){
   if(seen.has(tc.id))throw Error('检测到重复的工具编号');
   seen.add(tc.id);
   const next=turns.find(v=>v.seq>t.seq&&seatFor(v)===seat&&
    (v.parsed.lastToolResult?.toolCallId??v.parsed.lastToolResult?.tool_call_id??v.parsed.lastToolResult?.call_id)===tc.id);
   let r;
   if(next)r=verifyReceipt(next,tc.id);
   const data=r?.data??r;
   let args=tc.arguments;
   if(typeof args==='string')args=JSON.parse(args);
   const action=tc.name==='toolbox'&&args?.action==='call'?args.arguments?.action:args?.action;
   const ok=next!=null&&data!=null&&r?.ok!==false&&data?.ok!==false&&!r?.error&&!data?.error&&data?.tool_ok!==false&&
    data?.accepted!==false&&data?.stale!==true&&(action!=='verify'||data?.verified===true)&&!['failed','cancelled','rejected','timed_out'].includes(data?.state);
   const gap=next&&Date.parse(next.receivedAt)-Date.parse(t.completedAt);
   const version=action==='verify'&&data?.verified===true&&!data.stale&&typeof data.source?.sha256==='string';
   calls.push({seat,seq:t.seq,tool:tc.name,action,received:next?.seq,ok,call:tc.id,
    ...(version&&{viaReceipt:typeof args?.receipt==='string'&&/^[a-f0-9]{16}$/.test(args.receipt),verifyBytes:Buffer.byteLength(JSON.stringify(data)),brief:args?.operation==='brief'&&
     !('root' in data)&&Object.keys(data.source).length===1}),
    returnMs:Number.isFinite(gap)&&gap>=0?gap:null});
  }
 }
 return calls;
}
function fixture(root,html,seed){
 const st=fs.lstatSync(root);
 if(!st.isDirectory()||st.isSymbolicLink())throw Error('隔离项目不可用');
 const dest=path.join(root,'Coding');
 fs.mkdirSync(dest);
 const originals=new Map();
 for(const file of ['code.mjs','code.css','activity-flow.mjs','project-map.mjs','map-inspection.mjs']){
  const source=path.join(dir,file);
  const data=fs.readFileSync(source);
  const copy=path.join(dest,file);
  fs.writeFileSync(copy,data,{flag:'wx'});originals.set(source,hash(data));originals.set(copy,hash(data));
 }
 const name=html?'index.html':'check.md',log=path.join(root,name);
 fs.writeFileSync(log,html?'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>鹈鹕骑自行车</title></head><body><!--SCENE--></body></html>':'# Coding\n\n待核验\n',{flag:'wx'});
 if(seed){
  const prev=path.resolve(seed);
  const item=projectPath(prev,'@project/index.html');
  if(!html||!json(path.join(prev,'proof.json')).passed||!json(path.join(prev,'run.json')).isolated||
    fs.statSync(item).size>2*1024*1024)throw Error('仅能接续已验证的隔离 HTML 样件');
  fs.copyFileSync(item,log);
 }
 const before=hash(fs.readFileSync(log));
 return {name,log,before,unchanged:()=>[...originals].every(([src,sha])=>hash(fs.readFileSync(src))===sha)};
}
async function capture(run,out,name,privateDesktop,stream){
 const file=path.join(out,name+'.png');
 if(!run.visible&&!privateDesktop)throw Error('隔离桌面身份缺失');
 if(stream?.exitCode===null){
  atom(path.join(out,'live.jpg.sample'),name);
  const deadline=Date.now()+5200;
  while(!fs.existsSync(file)&&Date.now()<deadline&&stream.exitCode===null)await sleep(30);
  if(!fs.existsSync(file))throw Error('实况取帧超时');
 }else{
  await promisify(execFile)('python',['-B','-X','utf8',fileURLToPath(new URL('./coding-window.py',import.meta.url)),
   String(run.host),file,...(run.visible?[]:[privateDesktop])],{windowsHide:true,timeout:6500});
 }
 const bytes=fs.readFileSync(file);
 if(!frameHasContent(bytes))throw Error('空白截图');
 return {file:name+'.png',sha256:hash(bytes),source:run.visible?'visible':'private-desktop'};
}


// The renderer's probe stops after 30 seconds. Rotate it from the existing
// polling loop, leaving headroom for a native checkpoint. No per-frame IPC.
const knownScripts=new Set(['code.mjs','project-map.mjs','map-inspection.mjs','activity-flow.mjs',
 'infinite-canvas.mjs','program-agent-surface.mjs','layered-chat.mjs','folded-overlay.mjs','program-agent-overlay.mjs']);
const duration=v=>Number.isFinite(v)&&v>=0?v:null;
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
function slowFrames(sample,segment){
 if(!Array.isArray(sample.longFrames))return [];
 return sample.longFrames.slice(0,8).filter(f=>duration(f?.ms)!=null).map(f=>({
  segment,ms:f.ms,blockingMs:duration(f.blockingMs),renderMs:duration(f.renderMs),styleLayoutTailMs:duration(f.styleLayoutTailMs),
  scripts:(Array.isArray(f.scripts)?f.scripts:[]).slice(0,4).map(s=>({
   module:knownScripts.has(s?.module)?s.module:'unattributed',ms:duration(s?.ms),forcedLayoutMs:duration(s?.forcedLayoutMs)}))
 }));
}
export function createFrameProbe(desktop,now=()=>performance.now()){
 const start=now(),windows=[],ranges=[];
 let attempt=0;
 let active=null,next=start,closed=false,missing=0,truncated=0,finishedAt;
 async function request(action){
  try{const r=await desktop.uiAct({action});return r?.ok===false?null:r;}
  catch{return null;} // Diagnostics must never block the session's proof.
 }
 async function collect(){
  if(active==null)return;
  const from=active-start,span=Math.max(0,now()-active);
  active=null;
  const s=(await request('frames_end'))?.sample;
  if(!count(s?.frameCount)||duration(s.maxFrameMs)==null){
   missing++;ranges.push({segment:attempt,from,to:from+span,missing:true});return;
  }
  // Conservative window between the two IPC boundaries on older shells.
  // Never count the watchdog's inactive tail as sampled time.
  const observed=duration(s.sampleMs);
  const ms=observed??Math.min(30000,span);
  if(span>30000||s.truncated===true)truncated++;
  const to=from+Math.min(ms,span,30000);
  ranges.push({segment:attempt,from,to,estimated:observed==null,maxFrameMs:s.maxFrameMs,over32ms:count(s.over32ms)});
  windows.push({ms,estimated:observed==null,frameCount:s.frameCount,maxFrameMs:s.maxFrameMs,
   over32ms:count(s.over32ms),longTasks:count(s.longTasks),longFrames:slowFrames(s,attempt)});
 }
 function snapshot(){
  const sum=key=>windows.length&&windows.every(w=>w[key]!=null)?windows.reduce((n,w)=>n+w[key],0):null;
  const span=Math.max(0,(finishedAt??now())-start),ms=sum('ms');
  return {frameRanges:ranges.slice(),frameSegments:windows.length,frameMissingSegments:missing,frameTruncatedSegments:truncated,
   frameSampling:!closed,frameElapsedMs:Math.round(span),frameSampledMs:ms==null?null:Math.round(ms),
   frameDurationEstimated:windows.some(w=>w.estimated),frameUnobservedMs:closed?Math.round(Math.max(0,span-(ms??0))):null,
   frameCount:sum('frameCount'),maxFrameMs:windows.length?Math.max(...windows.map(w=>w.maxFrameMs)):null,
   over32ms:sum('over32ms'),longTasks:sum('longTasks'),
   longFrames:windows.flatMap(w=>w.longFrames).sort((a,b)=>b.ms-a.ms).slice(0,8)};
 }
 return {snapshot,elapsed:()=>Math.max(0,Math.round(now()-start)),async poll(){
  if(closed||now()<next)return;
  await collect();
  attempt++;
  const from=now()-start;
  if(await request('frames_begin'))active=now();
  else{missing++;ranges.push({segment:attempt,from,to:from,missing:true});}
  next=now()+(active==null?3000:20000);
 },async finish(){
  if(!closed){closed=true;await collect();finishedAt=now();}
  return snapshot();
 }};
}

export async function codingSession({exe,output:out,isolated,watch=false,background=false,html=false,seed,monitor=false}){
 if(!isolated||watch===background||!out)throw Error('交互联测需要隔离运行并指定一种显示模式和输出目录');
 fs.mkdirSync(out);
 const key=randomUUID(),runFile=path.join(out,'run.json');
 const run={key,pid:process.pid,started:new Date().toISOString(),mode:'interactive',isolated:true,visible:watch,finished:false};
 let shell,stream,probe,final=false,abort=false;
 let activeId=null,sequence=0,prev='',sessionId=null,sample,stop=false;
 const frames=[],errors=[];
 const interrupt=()=>{stop=true};
 process.once('SIGINT',interrupt);process.once('SIGTERM',interrupt);
 write(runFile,run);
 try{
  shell=await launchIsolatedShell({exe,visible:watch,timeoutSeconds:1800,protocols:['responses'],bindOnBoot:true,
   gatewayOptions:{mode:'interactive',turnTimeoutMs:300000,stateFile:stateFile(key),auditScope:parsed=>seatFor({parsed})}});
  const {desktop,core}=shell;
  if(background&&!shell.privateDesktop)throw Error('未取得独立桌面身份');
  const id=await desktop.identity(),caps=await desktop.describe();
  const client=new BrainGatewayClient(shell.gatewayState);
  const verify=async()=>assertInteractive(client);
  await verify();
  if(core.isLive!==false||!caps.isolated_sandbox||!caps.write_actions_enabled||!core.pid||id.corePid!==core.pid||
    shell.gatewayState.mode!=='interactive'||!shell.bindOnBoot)throw Error('隔离环境身份不匹配');
  const root=path.join(shell.profileDir,'Project');
  sample=fixture(root,html,seed);
  run.target=sample.name;
  write(stateFile(key)+'.project',{root});
  Object.assign(run,{host:id.hostPid,core:core.pid,build:id.build?.build_id,ready:true,
   programs:(await core.conversation({action:'programs'})).map(p=>p.program||p.id).filter(Boolean)});
  write(runFile,run);
  console.log(watch?'可见联测已就绪':'离屏联测已就绪',JSON.stringify({host:run.host,build:run.build,out}));
  const start=Date.now();
  probe=createFrameProbe(desktop);
  await probe.poll();
  let history=[],seenTurns=-1,seenPending=-1,polls=0,reads=0;
  const dom=()=>desktop.uiAct({action:'read_dom'});
  const nav=(action,extra={})=>core.call('workspace.project_navigation',{project_id:activeId,action,...extra});
  const toggle=()=>desktop.uiAct({action:'click',key:'#dock-code'});
  if(background){
   if(monitor){
    const streamPath=path.join(out,'live.jpg');
    stream=spawn('python',['-B','-X','utf8',fileURLToPath(new URL('./coding-window.py',import.meta.url)),
     String(run.host),streamPath,shell.privateDesktop,'--stream'],{windowsHide:true,stdio:'ignore'});
    for(let i=0;i<60&&!fs.existsSync(streamPath)&&stream.exitCode===null;i++)await sleep(120);
    if(!fs.existsSync(streamPath))throw Error('实况窗口图像未就绪');
    const home=await dom();
    const pic=await capture(run,out,'000',shell.privateDesktop,stream);
    frames.push({...pic,view:home.view,label:'启动 Aieyra OS',ms:probe.elapsed(),board:summarizeBoard(null,home),turns:0,pending:0});
    write(path.join(out,'frames.json'),frames);
    const viewer=spawn('pythonw',['-B',fileURLToPath(new URL('./coding-viewer.py',import.meta.url)),out,'--follow'],
     {detached:true,stdio:'ignore',windowsHide:true});
    viewer.unref();
    await sleep(5500);
   }
   if((await dom()).embedded!=='code')await toggle();
  }
  const report=async(force=false,ending=false)=>{
   if(!ending)await probe.poll();
   const h=await verify(),view=await dom();
   const code=view.embedded==='code'&&!!view.projectId;
   if(code&&!activeId)activeId=view.projectId;
   const same=!!code&&view.projectId===activeId;
   if(code&&!same)throw Error('编程项目已切换');
   const b=same?await nav('board'):null;
   const board=summarizeBoard(b,view);
   polls++;
   // Completed turns are immutable. Avoid re-transferring entire tool bodies while a worker thinks.
   if(force||h.totalTurns!==seenTurns||h.pendingTurns!==seenPending){
    history=(await client.turns({limit:200})).turns;
    reads++;
    seenTurns=h.totalTurns;seenPending=h.pendingTurns;
   }
   const turns=history;
   const event={ms:probe.elapsed(),view:view.embedded||view.view,project:activeId,board,
    telemetry:{polls,reads,...probe.snapshot()},
    pending:h.pendingTurns,turns:turns.map(t=>describeTurn(t,seatFor(t))),calls:pairReceipts(turns)};
   const stamp=JSON.stringify([code,board,event.pending,event.turns.length,event.calls.length]);
   const interval=event.ms-(frames.at(-1)?.ms??0);
   const motion=event.pending>0&&interval>6500&&frames.length<65;
   if(same&&(force||stamp!==prev||motion)&&frames.length<100){
    const next=String(++sequence).padStart(3,'0');
    try{
     const captureStart=Date.now();
     const pic=await capture(run,out,next,shell.privateDesktop,stream);
     pic.captureMs=Date.now()-captureStart;
     const current=await dom();
     if(current.embedded!=='code'||current.projectId!==activeId)throw Error('取帧时目标变化');
     frames.push({...pic,ms:event.ms,board,pending:h.pendingTurns,turns:turns.length,seat:turns.at(-1)?seatFor(turns.at(-1)):null});
     write(path.join(out,'frames.json'),frames);
     prev=stamp;
    }catch(e){
     const reason=e.stderr?.trim()?.split(/\r?\n/).at(-1)||('cmd' in e?'原生窗口取帧中断':e.message);
     if(errors.length<25)errors.push({ms:event.ms,stage:'capture',message:reason.slice(0,150)});
    }
   }
   event.images=frames.length;event.errors=errors;
   write(path.join(out,'status.json'),event);
   if(force||report.count!==frames.length||report.segments!==event.telemetry.frameSegments){
    writeReview(out,run,event,frames);report.count=frames.length;report.segments=event.telemetry.frameSegments;
   }
   return {event,b,turns,same};
  };
  while(!stop&&Date.now()-start<1710000){
   const flag=op=>{const file=path.join(out,'.'+op);if(!fs.existsSync(file))return false;fs.unlinkSync(file);return true};
   if(flag('stop')){abort=true;break}
   const link=flag('attach'),end=flag('finish'),expand=flag('expand'),fold=flag('fold');
   const compare=flag('compare');
   const input=stateFile(key)+'.in';
   const {event,b,turns,same}=await report(flag('capture')||end||link||expand||fold,end);
   if((expand||fold)&&same&&expand!==fold&&event.board.expanded!==expand)await toggle();
   if(compare&&background&&same&&!end&&!expand&&!fold&&!event.pending&&event.board.expanded===false&&b?.focus===sample.name){
    const res=await desktop.uiAct({action:'click',key:'#code-compare'}).catch(()=>null);
    if(!res?.ok)console.warn('未选中两人共同核验的焦点文件');
   }
   if(link){
    if(!same||!activeId||b.connected||event.pending)throw Error('只能在未关联的隔离 Code 页面关联测试项目');
    await nav('attach',{root});
   }
   if(same&&!sessionId&&!background){
    const session=await core.conversation({action:'program',program:'workspace',project_id:activeId});
    sessionId=session?.session?.id;
   }
   if(fs.existsSync(input)){
    const req=json(input);fs.unlinkSync(input);
    if(!background||!same||!b.connected||event.pending||req.project!==activeId||!req.text?.trim()||req.text.length>4096)
     throw Error('请先关联当前隔离项目并等待上一轮结束');
    const binding=await core.conversation({action:'program_open',program:'workspace',project_id:activeId});
    const sid=binding?.session?.id;
    if(!sid||binding.contact?.program!=='workspace'||sessionId&&sessionId!==sid)throw Error('当前会话或席位已变化');
    sessionId=sid;
    const sent=await core.conversation({action:'send',id:sid,project_id:activeId,message:req.text,request_id:req.id});
    if(sent?.ok===false)throw Error('程序拒绝本轮输入');
   }
   if(end){
    if(!same||event.pending)throw Error('请等待全部回信并返回原项目页面核验');
    const perf=await probe.finish();
    const journal=await desktop.uiAct({action:'console_errors',surface:'all',limit:100}).catch(()=>null);
    Object.assign(event.telemetry,perf,{consoleErrors:journal?.stats?.total??null});
    write(path.join(out,'status.json'),event);
    const binding=await core.conversation({action:'program',program:'workspace',project_id:activeId});
    const sid=binding?.session?.id;
    const s=sid?await core.conversation({action:'snapshot',id:sid}):null;
    const target=projectPath(root,'@project/'+sample.name);
    if(fs.statSync(target).size>2*1024*1024)throw Error('样件过大');
    const checks=checkSession({turns,event,frames,board:b,session:s,id:sid,firstId:sessionId,target:sample.name,
     project:activeId,unchanged:sample.unchanged(),before:sample.before,after:hash(fs.readFileSync(sample.log))});
    checks.capture=errors.length===0&&frames.every(f=>f.source===(background?'private-desktop':'visible'));
    const passed=Object.values(checks).every(Boolean);
    if(html&&checks.edit&&checks.review)fs.copyFileSync(target,path.join(out,sample.name),fs.constants.COPYFILE_EXCL);
    write(path.join(out,'proof.json'),{passed,checks,build:run.build,project:activeId,mode:run.mode,
      summary:event,frames,scope:'isolated-local',dailyParity:'not-asserted'});
    console.log(JSON.stringify({passed,checks}));
    if(!passed)throw Error('证据不完整，详见 proof.json');
    final=true;break;
   }
   await sleep(900);
  }
  if(!final)throw Error(abort||stop?'操作员已停止，保留进度':'联测超时');
 }finally{
  if(stream?.exitCode===null)stream.kill();
  process.off('SIGINT',interrupt);process.off('SIGTERM',interrupt);
  const tail=await probe?.finish();
  try{await shell?.close()}finally{
   fs.rmSync(stateFile(key)+'.project',{force:true});
   fs.rmSync(stateFile(key)+'.in',{force:true});
   const done={...run,finished:true,passed:final,ended:new Date().toISOString()};
   write(runFile,done);
   const status=path.join(out,'status.json');
   if(fs.existsSync(status)){
    const event=json(status);
    if(tail&&event.telemetry?.frameSampling){Object.assign(event.telemetry,tail);write(status,event);}
    writeReview(out,done,event,frames);
   }
  }
 }
}
export function checkSession({turns,event,frames,board,session,id,firstId,project,unchanged,before,after,target='check.md'}){
 const mira=turns.filter(t=>seatFor(t)==='mira'),aria=turns.filter(t=>seatFor(t)==='aria');
 const user=pick(mira.at(0)??{parsed:{messages:[]}}),answer=mira.at(-1)?.reply?.text;
 const child=aria.at(-1)?.reply?.text;
 const calls=event.calls;
 const data=action=>{
  const c=calls.find(c=>c.ok&&c.seat==='mira'&&c.tool==='toolbox'&&c.action===action);
  const t=c&&turns.find(t=>t.seq===c.received);
  const r=t&&receipt(t);
  return r?.data??r;
 };
 const sent=data('dispatch'),received=data('task_result');
 const dispatch=calls.find(c=>c.seat==='mira'&&c.action==='dispatch'&&c.ok);
 let params=mira.find(t=>t.seq===dispatch?.seq)?.reply?.tool_calls?.find(c=>c.id===dispatch.call)?.arguments;
 if(typeof params==='string')params=JSON.parse(params);
 const assignment=params?.arguments;
 const steps=board?.steps||[];
 // Check the actual handoff, not a recent map entry that happens to have
 // the same basename. Keep paths, raw outputs and hashes out of telemetry.
 function response(c){
  const t=turns.find(t=>t.seq===c.received);
  const raw=t&&verifyReceipt(t,c.call);
  return raw?.data??raw;
 }
 const edit=steps.find(s=>s.role==='executor'&&s.action==='edit_file'&&s.path===target&&s.before===before&&s.after===after);
 const refs=Array.isArray(received?.edits)?received.edits.filter(e=>e.path===target):[];
 const ref=refs.length===1?refs[0]:null;
 const linked=!!ref&&!!edit&&ref.receipt===edit.receipt&&!!ref.receipt&&Number.isInteger(ref.line)&&ref.line>0&&
   ref.line===edit.line&&ref.sha256===after&&!!ref.reference&&
   (ref.added??0)===(edit.added??0)&&(ref.removed??0)===(edit.removed??0);
 const direct=linked&&calls.some(c=>{
  if(!c.ok||c.seat!=='aria'||c.tool!=='edit_file')return false;
  const map=response(c)?.project_map;
  return map?.path===target&&map.sha256===after&&map.receipt===ref.receipt;
 });
 const resultSeq=calls.find(c=>c.ok&&c.seat==='mira'&&c.action==='task_result')?.received??Infinity;
 const proofs=calls.filter(c=>c.ok&&c.tool==='project_map'&&c.action==='verify')
  .map(c=>({seat:c.seat,seq:c.seq,result:response(c)}));
 function matches(result,item){
  return result?.verified===true&&!result.stale&&result.project===project&&result.path===item.path&&
   !!item.sha256&&result.source?.sha256===item.sha256&&!!item.reference&&result.reference===item.reference;
 }
 const directChecks=calls.filter(c=>c.seat==='aria'&&c.action==='verify'&&c.viaReceipt);
 const receiptVerified=directChecks.some(c=>{
  const args=turns.find(t=>t.seq===c.seq)?.reply?.tool_calls?.find(tc=>tc.id===c.call)?.arguments;
  const params=typeof args==='string'?JSON.parse(args):args;
  return direct&&params?.receipt===ref.receipt&&params.path===target&&matches(response(c),ref);
 });
 const reviewed=item=>proofs.some(p=>p.seat==='mira'&&p.seq>=resultSeq&&matches(p.result,item));
 const checked=linked&&reviewed(ref);
 const reads=calls.filter(c=>c.ok&&c.seat==='aria'&&c.tool==='read_file').map(c=>({seq:c.seq,map:response(c)?.project_map}));
 const sources=proofs.filter(p=>p.seat==='aria'&&p.result?.path!==target&&
  reads.some(r=>r.seq<p.seq&&r.map?.path===p.result?.path&&r.map?.sha256===p.result?.source?.sha256));
 const sourceChecks=sources.every(p=>{
  const items=Array.isArray(received?.sources)?received.sources.filter(item=>matches(p.result,item)):[];
  return items.length===1&&reviewed(items[0]);
 });
 return {
  localInteractive:turns.length>0&&turns.every(t=>t.mode==='interactive'&&t.state==='completed'&&t.parsed.model==='external-eyra-gpt'),
  idlePair:frames.some(({board:b})=>!b.connected&&b.visible&&b.standby&&b.seats===2&&b.portraits===2&&b.drawnFiles===0),
  index:board?.connected===true&&board.files>0&&board.links>0,
  visibleMap:frames.some(({board:b})=>b.connected&&b.visible&&b.mapped&&b.drawnFiles>0),
  during:frames.some(f=>f.pending>0&&f.board.visible&&f.board.seats===2&&f.board.portraits===2),
  folded:frames.some(f=>f.pending>0&&f.board.visible&&f.board.expanded===false&&f.board.receipts>0),
  assignment:!!aria.length&&params?.name==='link'&&assignment?.project_id===project&&
   assignment.request_id===sent?.request_id&&assignmentInput(pick(aria[0]),'executor',assignment.brief),
  handoff:!!sent?.accepted&&sent.program==='executor'&&sent.project_id===project&&!!sent.request_id&&
    received?.request_id===sent.request_id&&received.project_id===project&&received.generation===sent.generation&&
    received.state==='completed'&&!!child&&received.result?.trim()===child.trim(),
  receipts:calls.length>0&&calls.every(c=>c.ok),
  edit:before!==after&&!!edit,
  editReceipt:direct,verifiedHandoff:checked,
  ...(sources.length&&{verifiedSources:sourceChecks}),
  ...(directChecks.length&&{verifiedByReceipt:receiptVerified}),
  review:steps.some(s=>s.role==='workspace'&&s.action==='note'&&s.path===target)&&board?.focus===target&&
   calls.some(c=>c.seat==='mira'&&c.action==='verify'&&c.ok),
  returned:!!id&&firstId===id&&!!user&&!!answer&&matchesReply(session,id,session?.agent?.generation,user,answer),
  originals:unchanged===true,
  lastFrame:!!frames.length&&frames.at(-1).board.visible&&frames.at(-1).turns===turns.length&&frames.at(-1).pending===0
 };
}
async function cli([folder,op,...args]){
 if(!folder||!op)throw Error('用法：coding-session.mjs 证据目录 status|capture|attach|send|expand|fold|compare|finish|stop|mira|aria|program');
 const out=path.resolve(folder);
 const run=json(path.join(out,'run.json'));
 if(op==='status')return {run,...(fs.existsSync(path.join(out,'status.json'))?json(path.join(out,'status.json')):{})};
 if(!run.ready||run.finished)throw Error('联测尚未就绪或已结束');
 if(op==='send'){
  const status=json(path.join(out,'status.json')),text=args[0]?.trim();
  if(run.visible||!run.isolated||run.mode!=='interactive'||!text||text.length>4096||!status.project||
    !status.board.connected||status.view!=='code'||status.pending)throw Error('仅能向已关联、就绪的离屏 Coding 发送消息');
  const id=randomUUID();
  fs.writeFileSync(stateFile(run.key)+'.in',JSON.stringify({id,text,project:status.project}),{flag:'wx',mode:0o600});
  return {requested:op,id};
 }
 if(op==='compare'){
  const s=json(path.join(out,'status.json'));
  if(!run.isolated||run.visible||run.mode!=='interactive'||s.pending||s.view!=='code'||!s.board.connected||
    s.board.expanded!==false||s.board.focus!==run.target)throw Error('须在隔离联测完成后折叠对话并聚焦样件');
 }
 if(['capture','attach','expand','fold','compare','finish','stop'].includes(op)){
  fs.writeFileSync(path.join(out,'.'+op),'',{flag:'wx'});return {requested:op};
 }
 if(!['mira','aria','program'].includes(op))throw Error('未知操作');
 return peer(out,op,...args);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(await cli(process.argv.slice(2)),null,2))}
 catch(e){console.error(e.message);process.exitCode=1}
}
