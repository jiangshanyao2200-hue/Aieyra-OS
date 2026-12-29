import {readFile} from 'node:fs/promises';
import {Worker} from 'node:worker_threads';
import {createDesktopHub,snapshotFile} from './desktop-status.mjs';
import path from 'node:path';

function short(value,key){
 if(typeof value!=='string'||!value.trim()||value.length>256||/[\x00-\x1f]/.test(value))throw Error('请提供有效的 '+key);
 return value.trim();
}
export function queryArguments({action,query,nodeId,targets=[],view,recentDays,windowHours,maxRows,limit,path:filePath,line}){
 if(action==='subsystems'||action==='review_digest'||action==='growth_status')return {action};
 if(action==='evidence_plan'||action==='heal_plan'){
  const out={action};
  if(action==='heal_plan'&&view!==undefined){
   if(view!=='summary')throw Error('heal_plan 可选 view 仅支持 summary');
   out.view=view;
  }
  if(limit!==undefined){
   const n=Number(limit);
   if(!Number.isFinite(n)||n<1||n>50)throw Error('limit 须在 1 至 50 之间');
   out.limit=Math.floor(n);
  }
  return out;
 }
 if(action==='telemetry'){
  const allowedViews=['all','requests','host'];
  const out={action};
  if(view!==undefined){
   const v=short(view,'view');
   if(!allowedViews.includes(v))throw Error('telemetry view 仅支持 '+allowedViews.join(' / '));
   out.view=v;
  }
  if(windowHours!==undefined){
   const h=Number(windowHours);
   if(!Number.isFinite(h)||h<1||h>168)throw Error('windowHours 须在 1 至 168 小时之间');
   out.windowHours=Math.floor(h);
  }
  if(maxRows!==undefined){
   const m=Number(maxRows);
   if(!Number.isFinite(m)||m<1||m>2000)throw Error('maxRows 须在 1 至 2000 之间');
   out.maxRows=Math.floor(m);
  }
  return out;
 }
 if(action==='doctor'){
  const allowedViews=['summary','alerts','config','blindspots','hygiene','full'];
  const out={action};
  if(view!==undefined){
   const v=short(view,'view');
   if(!allowedViews.includes(v))throw Error('doctor view 仅支持 '+allowedViews.join(' / '));
   out.view=v;
  }
  if(recentDays!==undefined){
   const d=Number(recentDays);
   if(!Number.isFinite(d)||d<1||d>90)throw Error('recentDays 须在 1 至 90 天之间');
   out.recentDays=Math.floor(d);
  }
  return out;
 }
 if(action==='source_preview'){
  const relPath=short(filePath,'path').replaceAll('\\','/').replace(/^\.\//,'');
  if(relPath.startsWith('/')||/^[a-z]:/i.test(relPath)||relPath.split('/').includes('..'))throw Error('仅支持工程相对路径，禁止路径穿越');
  const lineNum=line===undefined?1:Number(line);
  if(!Number.isFinite(lineNum)||lineNum<1||lineNum>200000)throw Error('line 必须为有效行号');
  return {action,path:relPath,line:Math.floor(lineNum)};
 }
 if(action==='plan_verify'){
  if(!Array.isArray(targets)||targets.length>32)throw Error('plan_verify 接受最多 32 个工程目标');
  return {action,targets:targets.map(value=>{
   const key=short(value,'targets').replaceAll('\\','/').replace(/^\.\//,'');
   if(key.startsWith('/')||/^[a-z]:/i.test(key)||key.split('/').includes('..'))throw Error('请使用工程相对路径或节点 ID');
   return key;
  })};
 }
 if(['find','city'].includes(action))return {action,query:short(query,'query')};
 if(['module','trace','impact'].includes(action))return {action,nodeId:short(nodeId,'nodeId')};
 if(action!=='context'||!Array.isArray(targets)||targets.length>32)throw Error('context 接受最多 32 个工程目标');
 return {action,targets:targets.map(value=>{
  const key=short(value,'targets').replaceAll('\\','/').replace(/^\.\//,'');
  if(key.startsWith('/')||/^[a-z]:/i.test(key)||key.split('/').includes('..'))throw Error('请使用工程相对路径或节点 ID');
  return key;
 })};
}

// AI-CHAIN: hub.desktop-host -> hub.engine | 只读入口共用工程图与工作区分析 | center | center.map
export function createQuery({exe,build,profile,isolated,getDesktopHub}){
 let snapshotPath=null;
 if(isolated&&profile)snapshotPath=path.join(profile,'desktop-network.json');
 else{
  try{snapshotPath=snapshotFile();}
  catch{snapshotPath=profile?path.join(profile,'desktop-network.json'):null;}
 }
 const options={exe,build,profile,snapshotPath,isolated};
 const MAX_QUEUED_QUERIES=16;
 let running=false;
 let closed=false;
 let activeCancel=null;
 const queue=[];
 let fallbackHub=null;
 const releaseLock=()=>{
  while(queue.length){
   const next=queue.shift();
   if(closed){
    next.reject(Error('工程查询服务已关闭'));
    continue;
   }
   // Direct ownership handoff: keep running=true so no newcomer can barge
   // ahead of the woken waiter before its microtask executes.
   next.resolve();
   return;
  }
  running=false;
 };
 const resolveHub=async()=>{
  if(typeof getDesktopHub==='function')return await getDesktopHub();
  if(!fallbackHub){
   const hubOpts={observer:true};
   if(exe)hubOpts.exe=exe;
   if(profile)hubOpts.profile=profile;
   fallbackHub=createDesktopHub(build,hubOpts);
  }
  return fallbackHub;
 };
 const execute=async request=>{
  const args=queryArguments(request);
  // Only the board's own discovery tool opts into the displayed index.
  // Generic engineering queries still use the live graph. A new ID or an
  // incomplete index must always have a path back to the source.
  if(args.action==='find'&&request.registered===true){
   try{
    const {nodes}=JSON.parse(await readFile(new URL('./network.json',import.meta.url),'utf8'));
    const q=args.query.toLowerCase();
    const rows=nodes.filter(n=>n.id&&n.label&&[n.id,n.label,n.target,n.entry?.file,n.module,n.moduleTitle,...(n.editions||[])]
     .some(key=>typeof key==='string'&&key.toLowerCase().includes(q)));
    if(rows.length)return {ok:true,action:'find',basis:'map-index',
     data:rows.map(({id,label,entry,target,module,moduleTitle,zone})=>({id,label,source:entry,target,module,moduleTitle,zone}))};
   }catch{ /* No usable map index. The worker remains authoritative. */ }
  }
  if(args.action==='module'){
   const hub=await resolveHub();
   const reply=await hub({action:'module',nodeId:args.nodeId});
   if(!reply?.ok||!reply.data)throw Error(reply?.error||'读取模块失败');
   const {data}=reply;
   const {launch,linkFacts,...record}=data;
   return {ok:true,action:args.action,data:{...record,documents:(data.documents||[]).map(({url,...row})=>row),
    checks:(data.checks||[]).map(({id,state,scene,risk,source})=>({id,state,scene,risk,source}))}};
  }
  if(closed)throw Error('工程查询服务已关闭');
  const runWorker=async()=>{
   const data=await new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./cockpit-worker.mjs',import.meta.url),{workerData:{kind:'hub-query',args,options},execArgv:[]});
    let settled=false;
    const done=(fn,value)=>{
     if(settled)return;
     settled=true;
     if(activeCancel===cancel)activeCancel=null;
     clearTimeout(timer);
     void worker.terminate();
     fn(value);
    };
    const cancel=err=>done(reject,err);
    activeCancel=cancel;
    const timer=setTimeout(()=>{done(reject,Error('工程查询超时'));},20000);
    timer.unref?.();
    worker.once('message',msg=>done(resolve,msg));
    worker.once('error',err=>done(reject,err));
    worker.once('exit',()=>done(reject,Error('工程查询已退出')));
   });
   return {ok:true,action:args.action,data};
  };
  if(running){
   if(queue.length>=MAX_QUEUED_QUERIES)throw Error('工程查询队列已满，请稍后重试');
   await new Promise((resolve,reject)=>queue.push({resolve,reject}));
   if(closed){
    releaseLock();
    throw Error('工程查询服务已关闭');
   }
  }else{
   running=true;
  }
  try{
   return await runWorker();
  }finally{
   releaseLock();
  }
 };
 // Share only concurrent, identical diagnostics on this desk. No polling,
 // persistent cache, cross-profile reuse or stale decisions on a later call.
 const pending=new Map();
 const queryFn=async request=>{
  if(request?.action!=='heal_plan')return execute(request);
  if(closed)throw Error('工程查询服务已关闭');
  const args=queryArguments(request),key=JSON.stringify(args);
  if(pending.has(key))return structuredClone(await pending.get(key));
  const job=execute(args);
  pending.set(key,job);
  try{return await job;}finally{pending.delete(key);}
 };
 queryFn.close=()=>{
  closed=true;
  activeCancel?.(Error('工程查询服务已关闭'));
  activeCancel=null;
  while(queue.length)queue.shift().reject(Error('工程查询服务已关闭'));
  fallbackHub?.close?.();
  fallbackHub=null;
 };
 return queryFn;
}
