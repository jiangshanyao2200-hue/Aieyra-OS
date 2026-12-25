import {readFile} from 'node:fs/promises';
import {Worker} from 'node:worker_threads';
import {snapshotFile} from './desktop-status.mjs';
import path from 'node:path';

function short(value,key){
 if(typeof value!=='string'||!value.trim()||value.length>256||/[\x00-\x1f]/.test(value))throw Error('请提供有效的 '+key);
 return value.trim();
}
export function queryArguments({action,query,nodeId,targets=[],view,recentDays,path:filePath,line}){
 if(action==='subsystems')return {action};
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
 const options={exe,build,profile,snapshotPath:isolated?path.join(profile,'desktop-network.json'):snapshotFile()};
 let running=false;
 return async request=>{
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
   const {data}=await (await getDesktopHub())({action:'module',nodeId:args.nodeId});
   const {launch,linkFacts,...record}=data;
   return {ok:true,action:args.action,data:{...record,documents:data.documents.map(({url,...row})=>row),
    checks:data.checks.map(({id,state,scene,risk,source})=>({id,state,scene,risk,source}))}};
  }
  if(running)throw Error('工程查询进行中，请稍后重试');
  running=true;
  try{
   const data=await new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./cockpit-worker.mjs',import.meta.url),{workerData:{kind:'hub-query',args,options},execArgv:[]});
    const timer=setTimeout(()=>{void worker.terminate();reject(Error('工程查询超时'));},20000);
    worker.once('message',resolve);
    worker.once('error',reject);
    worker.once('exit',()=>{clearTimeout(timer);reject(Error('工程查询已退出'));});
   });
   return {ok:true,action:args.action,data};
  }finally{running=false;}
 };
}
