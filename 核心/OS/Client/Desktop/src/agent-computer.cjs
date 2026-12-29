// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: fs; presentation; createComputer
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/agent-computer.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const {StringDecoder}=require('node:string_decoder');
const presentation=require('./window-presentation.cjs');
// A reference is private to a caller. Exclusive control follows the real
// window across owners, references and service instances in this host.
const writers=new Map();
// A native input can still take effect after the RPC has been cancelled.
// Invalidate observations across services on child close, including reads
// taken during the prior owner's cancellation grace period.
let inputChild=null,desktopEpoch=0;
const controlLost=/focus_changed|identity changed|window is hidden|window changed or hidden|window process changed|target is not the foreground window|release held modifiers and mouse buttons|pointer moved, observe again/i;
function reset(t,next){
 if(next==='interactive'){
  const holder=writers.get(t.key);
  if(holder&&holder!==t)throw Error('window_busy: another session controls this window; use display or wait for release');
  writers.set(t.key,t);
 }else if(writers.get(t.key)===t)writers.delete(t.key);
 t.presentation=next;t.revision=null;t.observation=null;t.foreground=null;t.elements=null;t.epoch++;
 for(const c of t.pending)c.abort();
}
function createComputer(configFile){
 const targets=new Map(),active=new Set(),lookups=new Set();
 let closed=false;
 function captureFile(extension){
  const dir=require('./paths.cjs').privatePath(configFile,'captures');
  const {checkPath}=require('../../../Contracts/storage/ownership.cjs');
  checkPath(dir);fs.mkdirSync(dir,{recursive:true,mode:0o700});checkPath(dir);
  return path.join(dir,crypto.randomBytes(16).toString('hex')+extension);
 }
 const inputs=new Set(['click','double_click','right_click','set_value','keypress','type_text','scroll','drag','focus']);
 function execute(args,signal){return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(Error('Computer operation cancelled before dispatch'));return;}
  const exe=path.join(process.env.SystemRoot||'C:/Windows','System32/WindowsPowerShell/v1.0/powershell.exe');
  const cancellable=['drag','type_text'].includes(args.action);
  const cancelPath=cancellable?captureFile('.cancel'):null;
  if(cancelPath)args.cancel_path=cancelPath;
  const child=spawn(exe,['-NoProfile','-NonInteractive','-File',path.join(__dirname,'computer-use.ps1')],{windowsHide:true,stdio:['pipe','pipe','pipe']});
  // An aborted RPC can settle before the OS child exits. Hold the desktop
  // until close, including during the cancellation grace period.
  if(inputs.has(args.action)){
   inputChild=child;
   const done=()=>{if(inputChild===child){inputChild=null;desktopEpoch++;}};
   child.once('close',done);
   child.once('error',()=>{if(!child.pid)done();});
  }
  let aborted=false,cleaned=false,oversized=false,settled=false,grace,wroteCancel=false;
  const cleanup=()=>{if(cleaned)return;cleaned=true;clearTimeout(timer);clearTimeout(grace);active.delete(child);signal?.removeEventListener('abort',abort);if(wroteCancel)try{fs.unlinkSync(cancelPath);}catch{}};
  const fail=err=>{if(settled)return;settled=true;cleanup();reject(err);};
  const succeed=val=>{if(settled)return;settled=true;cleanup();resolve(val);};
  active.add(child);const abort=()=>{if(aborted)return;aborted=true;if(cancellable){try{fs.writeFileSync(cancelPath,'cancel',{flag:'wx'});wroteCancel=true;}catch{}grace=setTimeout(()=>{child.kill();fail(Error('Computer operation cancelled; outcome unknown, inspect before retry'));},2000);}else{child.kill();fail(Error('Computer operation cancelled; outcome unknown, inspect before retry'));}};child.stop=abort;signal?.addEventListener('abort',abort,{once:true});
  let output='';const decoder=new StringDecoder('utf8');const timer=setTimeout(()=>{child.kill();fail(Error('UI Automation timed out; outcome unknown, inspect before retry'));},20000);
  child.stdout.on('data',d=>{if(oversized||settled)return;output+=decoder.write(d);if(output.length>2<<20){oversized=true;output='';child.kill();fail(Error('UI response too large'));}});child.stderr.on('data',()=>{});
  child.once('error',()=>{fail(Error('Windows UI Automation runtime unavailable'));});
  child.once('close',code=>{if(aborted){fail(Error('Computer operation cancelled; outcome unknown, inspect before retry'));return;}if(oversized||settled){cleanup();return;}output+=decoder.end();try{succeed(JSON.parse(output));}catch{fail(Error('UI Automation response invalid (exit '+code+', '+output.length+' characters)'));}});
  child.stdin.once('error',()=>{child.kill();fail(Error('Computer request pipe closed; outcome unknown, inspect before retry'));});
  child.stdin.end(JSON.stringify(args));
 });}
 async function call(owner,a,signal){
  if(process.platform!=='win32')throw Error('Computer Use currently requires Windows');
  if(closed)throw Error('Computer session closed');
  if(!owner)throw Error('Missing session identity');
  if(signal?.aborted)throw Error('Computer operation cancelled before dispatch');
  if(!a||Array.isArray(a)||typeof a!=='object')throw Error('Computer arguments must be an object');
  if(['list','attach'].includes(a.action)&&a.pid!==undefined&&(!Number.isSafeInteger(a.pid)||a.pid<1))throw Error('Invalid process identity');
  if(a.action==='attach'&&(!Number.isSafeInteger(a.pid)||!a.handle||!a.path))throw Error('Window PID, handle and executable path required');
  // 评测进程显式限定fixture，不能枚举或连接用户其他窗口；产品正常入口不设置此变量。
  const testPid=Number(process.env.AIEYRA_COMPUTER_LAB_PID||0);
  if(testPid){if(['list','attach'].includes(a.action)&&a.pid&&a.pid!==testPid)throw Error('Window outside lab');a={...a,pid:testPid};}
  if(a.action==='list'||a.action==='attach'){
   const mode=a.action==='attach'?presentation.mode(a.presentation):null;
   const lookup={owner,controller:new AbortController()};lookups.add(lookup);
   const searchSignal=lookup.controller.signal;
   const cancelLookup=()=>lookup.controller.abort();
   signal?.addEventListener('abort',cancelLookup,{once:true});
   let r;
   try{r=await execute({action:'list',pid:a.pid},searchSignal);}
   finally{signal?.removeEventListener('abort',cancelLookup);lookups.delete(lookup);}
   if(closed||searchSignal.aborted)throw Error('Computer session closed');
   if(a.action==='list')return {...r,content_trust:'untrusted_window_data'};
   if(!r.ok)return r;
   const identity=Array.isArray(r.windows)?r.windows.find(w=>w&&w.pid===a.pid&&w.handle===String(a.handle)&&typeof w.path==='string'&&w.path.toLowerCase()===String(a.path).toLowerCase()&&
    (a.started==null||String(a.started)===w.started)):null;
   if(!identity||!identity.started)throw Error('Window PID, handle, process lifetime and complete executable path must match list');
   if(targets.size>=32)throw Error('Too many attached windows');
   const window_id=crypto.randomBytes(12).toString('hex');
   const key=JSON.stringify([identity.session,identity.pid,identity.started,identity.handle]);
   const target={owner,key,identity,epoch:0,pending:new Set()};
   reset(target,mode);targets.set(window_id,target);
   return {ok:true,window_id,identity:{...identity},presentation:mode,target_kind:'windows_window',target_id:window_id,state:'bound',content_trust:'untrusted_window_data',next:'observe for screenshot and semantic controls'};
  }
  const t=targets.get(a.window_id);if(!t||t.owner!==owner)throw Error('Unknown window for this session');
  if(a.action==='detach'){reset(t,'display');targets.delete(a.window_id);return {ok:true,detached:true};}
  if(a.action==='presentation'){const next=presentation.mode(a.presentation);reset(t,next);return {ok:true,window_id:a.window_id,presentation:next,next:'inspect',inflight:'cancel_requested; already completed effects require observation'};}
  // 第三方UIA provider也可能自行激活窗口或打开弹窗，不能承诺其Invoke不打扰用户。
  if(inputs.has(a.action)&&t.presentation!=='interactive')throw Error('display_only: desktop input requires explicit presentation=interactive');
  if(!['inspect','screenshot','observe',...inputs].includes(a.action))throw Error('Unknown computer action');
  if(inputs.has(a.action)&&(!t.revision||a.revision!==t.revision))throw Error('stale_snapshot: observe or inspect before interaction');
  const writing=inputs.has(a.action);
  if(writing&&writers.get(t.key)!==t)throw Error('window_busy: interaction lease expired');
  if(writing&&inputChild){
   t.revision=null;t.observation=null;
   throw Error('desktop_busy: previous input still executing; no input queued, inspect again');
  }
  if(writing&&t.observedDesktop!==desktopEpoch){
   t.revision=null;t.observation=null;
   throw Error('stale_snapshot: desktop input occurred since observation; inspect again');
  }
  if(t.pending.size)throw Error('operation_in_progress: wait for the current target operation');
  // PowerShell casts a missing value to an empty string. Only an explicit
  // empty string may clear a control.
  if(a.action==='set_value'&&(!Object.hasOwn(a,'value')||typeof a.value!=='string'))throw Error('set_value requires an explicit string value');
  if(a.value!==undefined&&(typeof a.value!=='string'||a.value.length>20000))throw Error('Invalid value');
  if(a.text!==undefined&&(typeof a.text!=='string'||a.text.length>6000))throw Error('type_text requires at most 6000 UTF-16 units');
  if(a.offset!==undefined&&(!Number.isSafeInteger(a.offset)||a.offset<0||a.offset>100000))throw Error('Invalid offset');
  if(a.limit!==undefined&&(!Number.isSafeInteger(a.limit)||a.limit<1||a.limit>1000))throw Error('Invalid limit');
  if(a.delta_x!==undefined&&(!Number.isFinite(a.delta_x)||Math.abs(a.delta_x)>10000))throw Error('Invalid scroll delta');
  if(a.delta_y!==undefined&&(!Number.isFinite(a.delta_y)||Math.abs(a.delta_y)>10000))throw Error('Invalid scroll delta');
  if(a.key!==undefined&&(typeof a.key!=='string'||!a.key.length||a.key.length>128||/[\x00-\x1f\x7f]/.test(a.key)))throw Error('Invalid key');
  if(a.element_id!==undefined&&(typeof a.element_id!=='string'||!a.element_id.length||a.element_id.length>512||/[\x00-\x1f\x7f]/.test(a.element_id)))throw Error('Invalid element_id');
  const coordinates=a.x!==undefined||a.y!==undefined||['double_click','right_click','scroll','drag'].includes(a.action);
  // The native keyboard path uses the foreground control. Never let a
  // supplied element or point be silently ignored by a different path.
  if(a.element_id&&(!['click','set_value','keypress'].includes(a.action)||coordinates))throw Error('element_id is incompatible with this action or coordinates');
  if(coordinates&&!['click','double_click','right_click','scroll','drag'].includes(a.action))throw Error('This action does not target coordinates');
  if(!a.element_id&&(a.action==='set_value'||(a.action==='click'&&!coordinates)))throw Error('A control element_id is required');
  if(a.action==='keypress'&&!a.key)throw Error('keypress requires a key');
  if(a.action==='type_text'&&!a.text)throw Error('type_text requires nonempty text');
  if(coordinates){
   if(!t.observation)throw Error('screenshot_required: observe and view_image before using pixel coordinates');
   for(const [x,y] of [[a.x,a.y],...(a.action==='drag'?[[a.to_x,a.to_y]]:[])])if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=t.observation.width||y>=t.observation.height)throw Error('Coordinates must be inside the latest original screenshot');
  }
  // 在异步派发前消耗revision，防止两次并行输入重复使用同一个旧观察。
  // Native helpers receive only public action fields. Source host identity,
  // observation and scratch paths from the owning session.
  const args={action:a.action,identity:t.identity,observation:t.observation};
  if(writing&&a.element_id&&!t.elements?.has(a.element_id))throw Error('stale_snapshot: control not observed in this window revision');
  if(writing)args.observed_foreground=t.foreground;
  for(const name of ['offset','limit','element_id','value','key','text','x','y','to_x','to_y','delta_x','delta_y']){
   if(Object.hasOwn(a,name))args[name]=a[name];
  }
  // A failed re-observation also invalidates the previous snapshot.
  t.revision=null;t.observation=null;t.foreground=null;t.elements=null;t.epoch++;
  if(['screenshot','observe'].includes(a.action))args.capture_path=captureFile('.png');
  const epoch=t.epoch,observedDesktop=desktopEpoch,controller=new AbortController();t.pending.add(controller);
  const request_id=crypto.randomBytes(12).toString('hex');
  try{
   const r=await execute(args,signal?AbortSignal.any([signal,controller.signal]):controller.signal);
   if(epoch!==t.epoch||targets.get(a.window_id)!==t)throw Error('stale_snapshot: presentation or target changed during operation; inspect again');
   if(!writing&&r.ok){
    t.observedDesktop=observedDesktop;
    t.revision=crypto.randomBytes(8).toString('hex');t.observation=r.observation?{...r.observation}:null;r.revision=t.revision;
    t.foreground=r.identity?.window_state?.foreground;
    t.elements=new Set((r.elements||[]).filter(e=>!e.password&&e.enabled!==false).map(e=>e.id));
   }
   if(!r.ok&&controlLost.test(r.error||''))reset(t,'display');
   return {...r,window_id:a.window_id,presentation:t.presentation,content_trust:'untrusted_window_data',
    target_kind:'windows_window',target_id:a.window_id,request_id,
    state:writing?(r.ok?'dispatched':r.dispatched===false?'rejected':'unknown'):(r.ok?'observed':'unavailable'),verified:false};
  }finally{t.pending.delete(controller);}
 }
 // End only this run's leases. Never act on the window itself.
 function release(owner){
  let released=0;
  for(const job of lookups)if(job.owner===owner)job.controller.abort();
  for(const [id,target] of targets){
   if(!owner||target.owner!==owner)continue;
   reset(target,'display');targets.delete(id);
   released++;
  }
  return {ok:true,released};
 }
 return {call,release,close(){
  closed=true;for(const job of lookups)job.controller.abort();
  for(const t of targets.values())reset(t,'display');
  for(const child of active)child.stop();
  targets.clear();
 }};
}
module.exports={createComputer};
