// AI-CHAIN: hub.agent-bridge -> core.desktop | Read the installed home and the active Core together.
// The default is read-only. No profile writes, no listener, no alternate executable.
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {connectDesktop,discoverCore} from './shell-client.mjs';
import {diskBuild,sameBuild,samePath,reloadReady,settledHandoff} from '../AIDEBUG/launch-status.mjs';
import {root,sourceIdentity} from '../AIDEBUG/project-sources.mjs';
import {liveSession} from '../AIDEBUG/live.mjs';
import {desktopShortcut} from '../AIDEBUG/launch-status.mjs';

const exe=path.resolve(root,'Aieyra OS.exe');
const assert=(ok,msg)=>{if(!ok)throw Object.assign(Error(msg),{eyraPublic:true})};
const safeId=id=>typeof id==='string'&&/^[a-z0-9_./:@-]{1,192}$/i.test(id);
const time=()=>Math.round(performance.now());
const emit=v=>console.log(JSON.stringify(v));

// No activation, navigation, prompts, snapshots of private text, or fallback
// startup. A missing witness from an older running instance stays missing.
export async function observeDailyChain(){
  const [live,shortcut]=await Promise.all([liveSession(exe,path.join(root,'核心/OS')),desktopShortcut(exe)]);
  const id=live?.identity;
  const valid=live?.online&&live.source==='running-instance'&&id?.hostPid===live.pid&&
    samePath(id?.core?.path,exe)&&samePath(id?.root,path.join(root,'核心/OS'))&&settledHandoff(id?.handoff);
  const mounted=valid?(live.surfaces||[]).filter(s=>s.visible&&!s.crashed&&!s.loading):[];
  const chain=valid?id.chain:null;
  return {mode:'daily',valid:!!valid,observedAt:live?.observedAt,shortcut:shortcut.state==='pass',
    pid:live?.pid,startedAt:id?.startedAt,foreground:mounted.length>0&&chain?.foreground===true,
    visible:mounted.length,reloadReady:!!id&&reloadReady(id.reload),
    instance:{...chain,build:id?.build,binary:id?.core?.sha256},
    reason:!valid?'daily-unavailable':!chain?'daily-witness-unavailable':!mounted.length?'daily-hidden':null};
}

export function verifyOrigin(c,d,descriptor,identity,snap){
  assert(c.info?.isLive===true&&c.client?.isLive===true&&c.info.mode==='os'&&
    descriptor.isolated_sandbox===false&&descriptor.write_actions_enabled===false,'只接受日用 OS');
  assert(Number.isSafeInteger(identity.hostPid)&&identity.hostPid>0&&identity.hostPid===d.info.pid&&
    Number.isSafeInteger(identity.corePid)&&identity.corePid>0&&identity.corePid===c.info.pid&&
    samePath(identity.core?.path,exe)&&samePath(identity.root,path.join(root,'核心/OS')),'桌面进程、Core 或工程不一致');
  assert(identity.startedAt&&settledHandoff(identity.handoff)&&sameBuild(identity.build,identity.build),'运行版本尚未就绪');
  assert(snap.session_id&&snap.session_id===c.info.sessionId&&snap.core_epoch&&snap.ready===true,'当前根会话未就绪');
  return {desktopPid:identity.hostPid,corePid:identity.corePid,startedAt:identity.startedAt,
    build:identity.build.build_id,epoch:snap.core_epoch,session:snap.session_id,model:snap.model_id};
}

export function inspectVersion(identity,disk,resourceDigest){
  const published=disk.state==='pass'&&sameBuild(identity.build,disk.build);
  const sources=published&&disk.build.runtime===resourceDigest;
  const pending=identity.reload?.pending??null;
  return {running:identity.build?.build_id??null,published:disk.build?.build_id??null,
    releaseMatches:published,workspaceMatches:sources,reloadPending:pending,
    aligned:!!(published&&sources&&reloadReady(identity.reload))};
}

// A mounted conversation, a completed RPC and a foreground paint are separate facts.
export function inspectWindow(dom,surfaces){
  const w=dom.witness;
  const target=surfaces.find(s=>s.id===w?.surface&&s.page==='index.html'&&s.handle);
  const main=surfaces.filter(s=>s.page==='index.html'&&s.visible&&!s.crashed&&!s.loading);
  const home=dom.view==='home'&&dom.expanded===true;
  const foreground=!!(target&&main.includes(target)&&home&&w?.ready&&w.foreground);
  return {page:/^[a-z0-9-]+$/i.test(dom.view||'')?dom.view:'unknown',home,windowVisible:main.length>0,
    supported:!!w,foreground,composerReady:foreground&&w.composer===true,draft:w?.draft??null,
    requestPainted:foreground&&w.request===true,replyPainted:foreground&&w.reply===true,
    toolRows:foreground?dom.toolCards?.visible??null:null,handle:target?.handle??null};
}

export function newRequest(previous,rows){
  const items=rows.filter(r=>!previous.has(r.request_id));
  assert(items.every(r=>safeId(r.request_id)),'未识别的请求编号');
  assert(items.length<=1,'同时出现多个请求，无法唯一归属');
  const row=items[0];
  assert(!row||!row.request_id.startsWith('link-'),'本次是办公室通知，不能作为用户提问');
  return row;
}

export function observedUsage(start,end){
  // Current-launch totals may include a retry, an automatic call or a greeting.
  // Never label them as an individual request or substitute local estimates.
  const n=end.total-start;
  if(!(n>0))return {scope:'window',calls:0,cachedFraction:null};
  const rows=end.turns.slice(-n);
  const measured=number=>Number.isSafeInteger(number)&&number>=0?number:null;
  const timings=rows.map(r=>({
    durationMs:measured(r.duration_ms),queueMs:measured(r.timing?.queue_ms),
    prepareMs:measured(r.timing?.prepare_ms),firstByteMs:measured(r.timing?.first_byte_ms),
    firstTextMs:measured(r.timing?.text_ms)
  }));
  const reported=rows.length===n&&rows.every(r=>r.usage_reported===true&&r.usage_estimated!==true&&
    [r.input_tokens,r.cached_tokens,r.output_tokens].every(x=>Number.isSafeInteger(x)&&x>=0)&&r.cached_tokens<=r.input_tokens);
  const sum=k=>rows.reduce((s,x)=>s+x[k],0);
  if(!reported)return {scope:'window',calls:n,cachedFraction:null,timings};
  const input=sum('input_tokens'),cached=sum('cached_tokens');
  return {scope:'window',calls:n,input,cached,timings,output:sum('output_tokens'),cachedFraction:input?cached/input:null};
}

export function readyToSend(version,window,state){
  assert(version.aligned,'日用程序、源码和加载状态尚未一致');
  assert(window.foreground&&window.composerReady&&window.draft===false,'首页没有在前台就绪，或有未发草稿');
  assert(state.busy===false&&!state.requests.some(r=>['running','queued','delivered'].includes(r.state)),'Eyra 正在处理其他消息');
}

export function verifyReply(row,expected){
  return row?.request_id===expected&&row.state==='completed'&&!row.error&&safeId(row.reply_id)&&
    typeof row.reply==='string'&&row.reply.trim().length>0;
}

async function observe(c,d,mode,message,log){
  const core=c.client,descriptor=await d.describe();
  const startInfo=await d.identity();
  const origin=verifyOrigin(c,d,descriptor,startInfo,await core.snapshot());
  const pinned=JSON.stringify(origin);
  const check=async()=>{
    const live=await d.identity(),s=await core.snapshot();
    assert(JSON.stringify(verifyOrigin(c,d,descriptor,live,s))===pinned,'进程、版本、模型或会话已变化，停止归属');
    return live;
  };
  const version=identity=>inspectVersion(identity,diskBuild(exe),sourceIdentity({}).runtime);
  const sample=async(request,reply)=>{
    const dom=await d.uiAct({action:'read_dom',witness:{request,reply}});
    return inspectWindow(dom,(await d.uiObserve()).surfaces);
  };
  const status=()=>core.call('matrix.status');
  const usage=()=>core.call('workspace.turn_usage',{limit:200});
  const initial=version(startInfo);
  const begin=await usage();
  const state=await status(),ids=new Set(state.requests.map(x=>x.request_id));
  const window=await sample();
  await check();
  const report={schema:'aieyra.eyra.daily/1',mode,source:'daily',inputSource:mode==='send'?'workspace.send_scoped':'observed',
    desktopPid:origin.desktopPid,corePid:origin.corePid,startedAt:origin.startedAt,
    version:initial,initial:window,busy:state.busy,complete:false};
  log({event:'checked',...report});
  if(mode==='inspect')return report;
  assert(window.supported,'当前进程未加载首页只读核验能力，禁止用后台结果代替');
  assert(!state.busy,'Eyra 正忙，不能把在途回答当成下一轮');
  let handle=null,request,submittedAt,firstReceipt=null,firstPaint=null,completedAt=null,replyAt=null,tools=0;
  const start=time();
  if(mode==='send'){
    const now=version(await check());
    const before=await status();
    const ready=await sample();
    readyToSend(initial,window,state);
    readyToSend(now,ready,before);
    assert(ready.handle===window.handle&&before.requests.length===ids.size&&
      before.requests.every(r=>ids.has(r.request_id)),'发送前窗口或会话已变化');
    request='eyra-check-'+randomUUID();handle=ready.handle;
    submittedAt=time();
    // No transport retry after an ambiguous send. Do not type into an existing draft.
    log({event:'submitting',request});
    await core.call('workspace.send_scoped',{core_epoch:origin.epoch,request_id:request,message,attachments:[]},{allowWrite:true});
  }
  while(time()-start<120000){
    const row=firstReceipt===null?newRequest(ids,(await status()).requests):
      await core.call('matrix.status',{request_id:request});
    if(!row){await sleep(550);continue}
    if(!request)request=row.request_id;
    assert(row.request_id===request,'发现其他请求，不能当作本次验收');
    if(firstReceipt===null){firstReceipt=time();log({event:'received',ms:firstReceipt-start})}
    assert(!['cancelled','stopped','failed'].includes(row.state)&&!row.error,'当前回合未成功完成');
    const answered=verifyReply(row,request);
    if(answered&&completedAt===null)completedAt=time();
    const view=await sample(request,answered?row.reply_id:undefined);
    if(view.foreground){
      handle??=view.handle;
      assert(handle===view.handle,'首页窗口已切换');
      if(view.requestPainted&&firstPaint===null){firstPaint=time();log({event:'user-visible',ms:firstPaint-start})}
      tools=Math.max(tools,view.toolRows||0);
      if(answered&&view.replyPainted)replyAt=time();
    }
    if(replyAt!==null||completedAt!==null&&time()-completedAt>8000){
      const endVersion=version(await check());
      const end=await usage(),last=await status();
      const final=newRequest(ids,last.requests);
      assert(verifyReply(final,request)&&final.reply_id===row.reply_id,'答复在核对期间变化');
      const confirmed=firstPaint!==null&&replyAt!==null;
      const verified=initial.aligned&&endVersion.aligned&&confirmed;
      return {...report,final:view,afterVersion:endVersion,coreConfirmed:true,
        foregroundConfirmed:confirmed,workspaceVerified:verified,
        requestVisibleMs:firstPaint===null?null:firstPaint-(submittedAt??firstReceipt),
        replyVisibleMs:replyAt===null?null:replyAt-(submittedAt??firstReceipt),
        sampledAfterCompletionMs:replyAt===null?null:replyAt-completedAt,
        maxToolRows:tools,usage:observedUsage(begin.total,end),complete:verified};
    }
    await sleep(320);
  }
  assert(false,request?'未在时限内完成核对，不会重发':'没有等到新的日用 Eyra 对话');
}

export async function daily(mode='inspect',message='',log=emit){
  assert(['inspect','watch','send'].includes(mode),'不支持的核验操作');
  if(mode==='send')assert(typeof message==='string'&&message.trim()&&message.length<=512,'需一条明确授权的简短消息');
  const c=await discoverCore();
  assert(c.online&&c.client.isLive,'日用 Core 不在线，不会启动副本');
  const d=await connectDesktop();
  assert(d.online,'日用桌面不在线');
  try{return await observe(c,d,mode,message,log)}
  finally{d.close()}
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const [action='--inspect',flag,text,...extra]=process.argv.slice(2);
  const mode=action==='--inspect'&&!flag?'inspect':action==='--watch'&&!flag?'watch':
    action==='--send'&&flag==='--allow-live-write'&&text&&!extra.length?'send':null;
  try{
    const report=await daily(mode,text);
    if(mode!=='inspect'){emit({event:'done',...report});if(!report.workspaceVerified)process.exitCode=2}
  }catch(error){
    // Keep provider, profile and conversation data out of unattended logs.
    const description=error?.constructor===Error&&error.eyraPublic?error.message:'桌面核验中断，检查实例和已有回执，勿重复发送';
    emit({event:'stopped',reason:description,complete:false});process.exitCode=1;
  }
}
