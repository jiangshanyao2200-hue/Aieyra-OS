// AI-NODE: hub.runtime-health | 中枢实时日志、配置完整度与漏检盲区诊断引擎 | 中枢/AIDEBUG/runtime-health.mjs | center.map
// AI-CHAIN: hub.runtime-health -> hub.engine | 聚合运行期报错日志、失败转储、配置完整性与0检查盲区 | center | center.map
// AI-CHAIN: hub.runtime-health -> runtime.immune | 将运行期未读异常与宿主报错精准归因至拓扑节点 | center | center.map
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {zoneOfNode} from './zones.mjs';
import capabilities from '../../核心/OS/Client/Desktop/src/image-capabilities.cjs';

const MATURE_ZONES=new Set(['runtime.settings','runtime.core','runtime.shell','runtime.chat','runtime.immune']);

export function scrubText(value,maxLen=160){
 const raw=String(value??'').trim();
 if(!raw)return '';
 const noHtml=/<!DOCTYPE\s+html|<html[\s>]/i.test(raw)
  ?((raw.match(/HTTP\s*(\d{3})|状态码[:：]?\s*(\d{3})/i)?.[1]?'HTTP '+raw.match(/HTTP\s*(\d{3})|状态码[:：]?\s*(\d{3})/i)[1]:'上游网页响应')+
   (raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?'（'+raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)[1].replace(/\s+/g,' ').trim().slice(0,36)+'）':''))
  :raw;
 return noHtml
  .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/gi,'[私钥已隐藏]')
  .replace(/(https?:\/\/)[^\s/@]+:[^\s/@]+@/gi,'$1[凭据已隐藏]@')
  .replace(/https?:\/\/[^\s"'<>]+/gi,'[URL已隐藏]')
  .replace(/[A-Za-z]:\\[^\s"'<>]+/g,'[路径已隐藏]')
  .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,'Bearer [已隐藏]')
  .replace(/\bsk-[A-Za-z0-9_-]{8,}/gi,'[密钥已隐藏]')
  .replace(/\s+/g,' ')
  .trim()
  .slice(0,maxLen);
}

export function attributeErrorNode(text='',category=''){
 const s=String(text||'').toLowerCase();
 if(/operations\.mjs|operations-module-view|运营画布/.test(s))
  return {nodeId:'operations.canvas',label:'运营画布'};
 if(/resizeobserver loop/.test(s))return {nodeId:'desktop.shell',label:'窗口布局'};
 if(/浏览器|aieyra\.browser@|browser[._ -](?:shell|host|surface|profile|storage)/.test(s))
  return {nodeId:'browser.surface',label:'浏览器'};
 if(/responses.*身份|输出项身份|codec|sse|tool_call|tool_output|additionalproperties|协议解析/.test(s))
  return {nodeId:'core.codec',label:'响应解码'};
 if(/context budget exhausted|compact|压缩上下文|压缩已取消|summary_failed/.test(s))
  return {nodeId:'core.compact',label:'上下文压缩'};
 // The account and model services can both reject a request. A named
 // account failure takes precedence over generic HTTP status matching.
 if(category==='account'||/账号服务|重新登录 aieyra token/.test(s))
  return {nodeId:'topbar.account',label:'账号状态'};
 if(/reasoning_effort|thinking_type|thinking_budget|gpt-|gemini-|deepseek|claude|qwen|参数不受支持|api|model|key|512|504|503|429|401|403|额度|套餐到期|context_limit|provider|服务商|模型|credential|凭据/.test(s)||category==='model')
  return {nodeId:'api.models',label:'模型连接'};
 if(/程序聊天|program_agent|overlay|folded|ipc-error|workspace:/.test(s))
  return {nodeId:'desktop.ipc',label:'桌面桥接'};
 if(/settings|profile|appearance|保存个人设置|设置首帧|设置页面准备|配置冲突|version_conflict/.test(s))
  return {nodeId:'settings.main',label:'设置页装配'};
 if(/desktop-shell|togglechat|dock|topbar|顶栏|窗口/.test(s))
  return {nodeId:'desktop.shell',label:'桌面外壳'};
 if(/账号|account|token|aborted/.test(s))
  return {nodeId:'topbar.account',label:'账号状态'};
 if(/connectex|econn|timeout|超时|网络|连接中断/.test(s)||category==='connection')
  return {nodeId:'core.provider',label:'请求响应'};
 if(/重复序号内容冲突|补丁第|apply_patch|保存|写入|草稿|存储|磁盘|lock/.test(s)||category==='storage')
  return {nodeId:'core.storage',label:'存储持久化'};
 if(/link|画布|工位/.test(s))
  return {nodeId:'link.entry',label:'Aieyra Link'};
 return {nodeId:'runtime.immune',label:'运行区免疫'};
}

// The live bell and the desktop ledger must assign a notice to the same
// owner, including old profiles where account errors were filed as model.
export function attributeSystemNotice(text,category){
 const owner=attributeErrorNode(text,category);
 const normalized=owner.nodeId==='topbar.account'?'account':
  owner.nodeId==='api.models'&&(!category||category==='other')?'model':category||'other';
 return {...owner,category:normalized};
}

function readJsonSafe(file){
 try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch{return null;}
}

export function inspectRuntimeLogs(profileDir,{now=Date.now(),recentDays=7,builtAt=NaN}={}){
 const cutoff=now-recentDays*86400*1000;
 const reportsDir=path.join(profileDir,'Logs','reports','os');
 const docsDir=path.join(reportsDir,'documents');
 const failuresDir=path.join(reportsDir,'failures');

 // 1. Active & historical system error reports
 const systemClusters=new Map();
 let activeSystemErrors=0,unreadSystemErrors=0,dismissedSystemErrors=0;
 if(fs.existsSync(reportsDir)){
  for(const name of fs.readdirSync(reportsDir)){
   if(!name.endsWith('.json'))continue;
   const meta=readJsonSafe(path.join(reportsDir,name));
   if(!meta||meta.kind!=='system')continue;
   if(meta.dismissed){dismissedSystemErrors++;continue;}
   activeSystemErrors++;
   if(!meta.read)unreadSystemErrors++;
   let body='';
   try{body=fs.readFileSync(path.join(docsDir,meta.id+'.md'),'utf8');}catch{}
   const meaningfulLine=(body||meta.title||'系统异常').split(/\r?\n/).find(l=>l.trim()&&!/^#+$/.test(l.trim()))||meta.title||'系统异常';
   const firstLine=scrubText(meaningfulLine,120)||'系统异常';
   const fault=/ResizeObserver loop/i.test(body)?'页面尺寸变化触发重复布局':
    /drag is not defined/i.test(body)&&/operations\.mjs/i.test(body)?'运营画布引用了未定义的拖动状态':firstLine;
   const owner=attributeSystemNotice(body||meta.title||'',meta.error_category);
   const fp=owner.nodeId+'|'+fault.replace(/\d+/g,'#').toLowerCase();
   let row=systemClusters.get(fp);
   if(!row){
    row={fingerprint:fp,headline:fault,category:owner.category,nodeId:owner.nodeId,nodeLabel:owner.label,count:0,unread:0,lastAt:''};
    systemClusters.set(fp,row);
   }
   row.count++;
   if(!meta.read)row.unread++;
   if(String(meta.at||'')>row.lastAt)row.lastAt=String(meta.at||'');
  }
 }

 // 2. Task failure crash dumps (Logs/reports/os/failures/*.json)
 const failureClusters=new Map();
 let totalFailureDumps=0,recentFailureDumps=0;
 if(fs.existsSync(failuresDir)){
  for(const name of fs.readdirSync(failuresDir)){
   if(!name.endsWith('.json'))continue;
   const full=path.join(failuresDir,name);
   let st;
   try{st=fs.statSync(full);}catch{continue;}
   totalFailureDumps++;
   const isRecent=st.mtimeMs>=cutoff;
   if(isRecent)recentFailureDumps++;
   const data=readJsonSafe(full);
   const actErr=data?.activity?.items?.findLast?.(x=>x?.detail&&/失败|取消|冲突|补丁|ERROR|FAILED/i.test(x.detail))?.detail
    ||[...(data?.activity?.items||[])].reverse().find(x=>x?.detail&&/失败|取消|冲突|补丁|ERROR|FAILED/i.test(x.detail))?.detail||'';
   const baseErr=String(data?.error||'').trim();
   const rawErr=baseErr&&actErr&&/^context canceled$/i.test(baseErr)?`${baseErr} · ${actErr}`:(baseErr||actErr||'任务失败转储');
   const headline=scrubText(String(rawErr).split(/\r?\n/)[0],110)||'任务失败转储';
   const fp=headline.replace(/\d+/g,'#').toLowerCase();
   const owner=attributeErrorNode(`${rawErr} ${actErr}`,'');
   let row=failureClusters.get(fp);
   if(!row){
    row={fingerprint:fp,headline,nodeId:owner.nodeId,nodeLabel:owner.label,count:0,recent:0,lastAt:''};
    failureClusters.set(fp,row);
   }
   row.count++;
   if(isRecent)row.recent++;
   const iso=st.mtime.toISOString();
   if(iso>row.lastAt)row.lastAt=iso;
  }
 }

 // 3. Center revision journal anomalies (failed or stuck prepared writes)
 const revisionIssues=[];
 const revRoot=path.join(profileDir,'center','revisions');
 if(fs.existsSync(revRoot)){
  for(const sub of fs.readdirSync(revRoot,{withFileTypes:true})){
   if(!sub.isDirectory())continue;
   const subDir=path.join(revRoot,sub.name);
   for(const file of fs.readdirSync(subDir)){
    if(!file.endsWith('.json'))continue;
    const rows=readJsonSafe(path.join(subDir,file));
    if(!Array.isArray(rows))continue;
    for(const row of rows){
     const ageMs=row?.at?now-Date.parse(row.at):0;
     if(row?.state==='failed'||(row?.state==='prepared'&&ageMs>300000)){
      revisionIssues.push({source:row.source||file,state:row.state,at:row.at||'',reason:scrubText(row.reason||'',80),nodeId:'core.storage'});
     }
    }
   }
  }
 }

 // 4. Desktop host diagnostic stream (center/diagnostics/*/os-dock.log)
 const hostErrors=new Map();
 let hostErrorCount=0;
 const diagRoot=path.join(profileDir,'center','diagnostics');
 const badPhases=new Set(['ipc-error','renderer-gone','child-process-gone','load-failed','handoff-restore-failed','handoff-page-failed','module-dock-failed','center-worker-exited']);
 if(fs.existsSync(diagRoot)){
  for(const sub of fs.readdirSync(diagRoot,{withFileTypes:true})){
   if(!sub.isDirectory())continue;
   const logFile=path.join(diagRoot,sub.name,'os-dock.log');
   if(!fs.existsSync(logFile))continue;
   try{
    const lines=fs.readFileSync(logFile,'utf8').split(/\r?\n/).filter(Boolean).slice(-160);
    for(const line of lines){
     let row;
     try{row=JSON.parse(line);}catch{continue;}
     if(!badPhases.has(row.phase))continue;
     const ts=Date.parse(row.time||'');
     if(Number.isFinite(ts)&&ts<cutoff)continue;
     hostErrorCount++;
     const detail=scrubText(row.detail||'',80);
     const key=row.phase+':'+detail;
     const owner=attributeErrorNode(row.phase+' '+detail,'');
     let entry=hostErrors.get(key);
     if(!entry){
      entry={phase:row.phase,detail,nodeId:owner.nodeId,count:0,priorCount:0,currentCount:0,lastAt:'',priorLastAt:'',currentLastAt:''};
      hostErrors.set(key,entry);
     }
     entry.count++;
     const stamp=String(row.time||'');
     if(stamp>entry.lastAt)entry.lastAt=stamp;
     if(Number.isFinite(builtAt)&&Number.isFinite(ts)&&ts<builtAt){
      entry.priorCount++;
      if(stamp>entry.priorLastAt)entry.priorLastAt=stamp;
     }else{
      entry.currentCount++;
      if(stamp>entry.currentLastAt)entry.currentLastAt=stamp;
     }
    }
   }catch{}
  }
 }

 // 5. Runtime artifact hygiene (stale matrix-api endpoints, lock & settings-observed accumulation)
 const matrixApiDir=path.join(profileDir,'Runtime','matrix-api');
 const osLockDir=path.join(profileDir,'Runtime','os');
 const settingsObsDir=path.join(profileDir,'Runtime','settings-observed');
 const matrixApiFiles=fs.existsSync(matrixApiDir)?fs.readdirSync(matrixApiDir).filter(f=>f.endsWith('.json')).length:0;
 const osLockFiles=fs.existsSync(osLockDir)?fs.readdirSync(osLockDir).filter(f=>f.endsWith('.lock')).length:0;
 const settingsObservedFiles=fs.existsSync(settingsObsDir)?fs.readdirSync(settingsObsDir).filter(f=>f.endsWith('.json')).length:0;

 return {
  activeSystemErrors,
  unreadSystemErrors,
  dismissedSystemErrors,
  systemClusters:[...systemClusters.values()].sort((a,b)=>b.lastAt.localeCompare(a.lastAt)),
  totalFailureDumps,
  recentFailureDumps,
  failureClusters:[...failureClusters.values()].sort((a,b)=>b.lastAt.localeCompare(a.lastAt)),
  revisionIssues,
  hostErrorCount,
  hostErrors:[...hostErrors.values()].sort((a,b)=>b.lastAt.localeCompare(a.lastAt)),
  hygiene:{
   matrixApiFiles,
   staleMatrixApiWarning:matrixApiFiles>5,
   osLockFiles,
   staleLockWarning:osLockFiles>40,
   settingsObservedFiles,
   staleSettingsObservedWarning:settingsObservedFiles>20,
  },
 };
}

// Audit the catalogue as the loader sees it. A repeated export key is not
// a duplicate location: the contract may select sections of one file.
const repository=fileURLToPath(new URL('../../',import.meta.url));
export function inspectPromptResources(root=path.join(repository,'核心/OS'),profileDir){
 const rows=readJsonSafe(path.join(root,'Config/提示词索引.json'))?.resources;
 const issues=[],locations=new Map(),cache=new Map(),files=new Set();
 const add=(file,reason)=>issues.push({file,reason});
 const read=file=>{
  if(cache.has(file))return cache.get(file);
  let text=null;
  try{
   const info=fs.lstatSync(file);
   if(info.isFile()&&info.size<=256*1024)text=new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(file)).replaceAll('\r\n','\n');
  }catch{}
  cache.set(file,text);return text;
 };
 let fragments=0,overrides=0;
 if(!Array.isArray(rows)||!rows.length)add('提示词索引','索引不可读或为空');
 const safe=s=>typeof s==='string'&&s.length&&!/[\\:\0]/.test(s)&&s.split('/').every(p=>p&&p!=='.'&&p!=='..');
 for(const row of Array.isArray(rows)?rows:[]){
  const key=row?.file,ref=row?.path;
  if(!safe(key)||!safe(ref)||!(/^(Agent|Tool)\//.test(ref))){add('提示词索引','非法资源路径');continue;}
  const [file,section]=key.split('#');
  const old=locations.get(file);
  if(old&&old!==ref)add(file,'同名文件指向不同原文');
  locations.set(file,ref);files.add(ref);
  if(!/^[a-f0-9]{64}$/.test(row.legacy_sha256||''))add(file,'旧版摘要格式无效');
  const stock=read(path.join(root,ref));
  if(stock===null||!stock.trim()){add(file,'内置原文缺失、为空、超限或编码无效');continue;}
  let text=stock;
  if(profileDir&&!row.read_only&&!file.startsWith('Matrix/默认/')){
   for(const relative of [ref,'Prompt/'+file]){
    const local=path.join(profileDir,'Overrides',relative);
    if(!fs.existsSync(local))continue;
    overrides++;text=read(local);break;
   }
  }
  if(text===null){add(file,'个人覆盖不可读');continue;}
  if(section)fragments++;
  for(const value of new Set([stock,text])){
   if(section&&value.trim()&&!value.includes('## '+section+'\n'))add(file,'分节缺失');
   if(/^(?:<<<<<<< |>>>>>>> )|\uFFFD|\0/m.test(value))add(file,'冲突标记或无效字符');
  }
 }
 const roles=readJsonSafe(path.join(root,'Agent/program/catalog.json'));
 if(!Array.isArray(roles)||!roles.length)add('程序目录','无法读取角色');
 for(const role of Array.isArray(roles)?roles:[]){
  if(!locations.has(role.prompt))add('程序目录','角色缺少提示词绑定');
  const ref=locations.get(role.prompt);
  if(!ref)continue;
  const stock=read(path.join(root,ref))||'';
  if(!stock.includes(role.name))add(role.prompt,'角色名与内置提示词不一致');
  if(role.id==='center'&&/3D 主板|拖转主板|3D 工程/.test(stock))add(role.prompt,'工程地图导航仍指向旧版');
  for(const [tool] of stock.matchAll(/\bcenter_[a-z_]+\b/g)){
   if(tool!=='center_lab'&&!role.tools?.includes(tool))add(role.prompt,'中枢工具未登记');
  }
 }
 // No prompt text, personal names, hashes or absolute paths in reports.
 return {entries:Array.isArray(rows)?rows.length:0,files:files.size,fragments,roles:roles?.length||0,overrides,issues};
}

export function inspectConfigHealth(profileDir){
 const markerPath=path.join(profileDir,'.aieyra-userdata.json');
 const marker=readJsonSafe(markerPath);
 if(!marker?.config)return {available:false,reason:'marker_missing',issues:[],stats:{}};
 const cfgPath=path.isAbsolute(marker.config)?marker.config:path.join(profileDir,marker.config);
 const cfg=readJsonSafe(cfgPath);
 if(!cfg||typeof cfg!=='object')return {available:false,reason:'config_unreadable',issues:[],stats:{}};

 const toArr=v=>Array.isArray(v)?v:(v&&typeof v==='object'?Object.values(v):[]);
 const pConns=toArr(cfg.provider_connections).filter(x=>x&&typeof x==='object');
 const uConns=toArr(cfg.user_connections).filter(x=>x&&typeof x==='object');
 const allConns=[...pConns,...uConns];
 const profiles=toArr(cfg.api_profiles).filter(x=>x&&typeof x==='object');
 const connMap=new Map(allConns.map(c=>[c.id,c]));
 const profMap=new Map(profiles.map(p=>[p.id,p]));
 const issues=[];

 for(const p of profiles){
  const pid=scrubText(p.id||'',64)||'unknown';
  const kind=scrubText(p.kind||'',24);
  const modelName=scrubText(p.model||'',64);
  const proto=scrubText(p.api_protocol||'',32);
  const connId=scrubText(p.connection_id||'',64);
  const params=p.parameters||{};
  if(p.connection_id&&!connMap.has(p.connection_id)){
   issues.push({code:'orphan_profile_connection',severity:'error',nodeId:'api.models',target:pid,detail:`模型 ${pid} (${modelName}) 指向不存在的连接 ${connId}`});
  }else if(p.connection_id){
   const conn=connMap.get(p.connection_id);
   if(conn?.enabled===false&&p.enabled!==false){
    issues.push({code:'disabled_connection_active_model',severity:'warning',nodeId:'api.providers',target:pid,detail:`模型 ${pid} 仍为启用态，但其连接 ${scrubText(conn.id||'',64)} 已禁用`});
   }
   // The built-in protocol depends on the model, origin, path and adapter.
   // Consult the same route set as Settings, never the connection label alone.
   if((conn?.id==='deepseek'||conn?.preset==='deepseek')&&proto==='responses'&&
      !capabilities.verifiedProtocols({...p,base_url:p.base_url||conn?.base_url}).includes(proto)){
    issues.push({code:'unsupported_provider_protocol',severity:'warning',nodeId:'api.models',target:pid,detail:`DeepSeek 模型 ${pid} 未匹配内置 Responses 路由，请核对连接与适配器`});
   }
  }
  if(!kind){
   issues.push({code:'profile_missing_kind',severity:'advisory',nodeId:'api.models',target:pid,detail:`模型配置 ${pid} (${modelName}) 缺少显式 kind 字段`});
  }
  if((kind==='image'||kind==='video')&&(params.thinking_type||params.reasoning_effort)){
   // The media builder reads media_parameters[kind].values, not the
   // old chat parameter defaults shared by stored API profiles.
   issues.push({code:'media_model_with_thinking_params',severity:'advisory',nodeId:'api.models',target:pid,detail:'媒体模型 '+pid+' 留有聊天默认值，媒体参数独立读取'});
  }
  const mediaValues=p.media_parameters?.[kind]?.values;
  if((kind==='image'||kind==='video')&&(mediaValues?.thinking_type||mediaValues?.reasoning_effort)){
   issues.push({code:'media_thinking_in_values',severity:'warning',nodeId:'api.models',target:pid,detail:'媒体模型 '+pid+' 的媒体参数中含有思考字段，请核对请求配置'});
  }
 }

 const roleChecks=[
  ['active_profile',cfg.active_profile],
  ['matrix_profile',cfg.matrix_profile],
  ['subconscious_profile',cfg.subconscious_profile],
  ['vision_profile',cfg.vision_profile],
  ['execution_profile',cfg.execution_profile],
  ['video_profile',cfg.video_profile],
  ...(Array.isArray(cfg.image_profiles)?cfg.image_profiles.map((id,i)=>[`image_profiles[${i}]`,id]):[]),
  ...(Array.isArray(cfg.matrix_alternates)?cfg.matrix_alternates.map((id,i)=>[`matrix_alternates[${i}]`,id]):[]),
 ];
 for(const [slot,refId] of roleChecks){
  if(refId&&!profMap.has(refId)){
   const safeRef=scrubText(refId,64);
   issues.push({code:'broken_role_reference',severity:'error',nodeId:'api.models',target:slot,detail:`角色槽位 ${slot} 指向不存在的模型配置 ${safeRef}`});
  }
 }

 return {
  available:true,
  stats:{
   connections:allConns.length,
   enabledConnections:allConns.filter(c=>c.enabled!==false).length,
   profiles:profiles.length,
   enabledProfiles:profiles.filter(p=>p.enabled!==false).length,
   errorIssues:issues.filter(i=>i.severity==='error').length,
   warningIssues:issues.filter(i=>i.severity==='warning').length,
   advisoryIssues:issues.filter(i=>i.severity==='advisory').length,
  },
  issues,
 };
}

export function analyzeBlindSpots(graph){
 const nodes=Object.values(graph?.nodes||{});
 const byZone=new Map();
 const matureZeroCheck=[];
 const devZeroCheck=[];

 for(const node of nodes){
  const zone=zoneOfNode(node.id);
  const g=byZone.get(zone)??{zone,mature:MATURE_ZONES.has(zone),total:0,covered:0,zeroCheck:[]};
  byZone.set(zone,g);
  g.total++;
  const checkCount=(node.checks||[]).length;
  if(checkCount>0){
   g.covered++;
  }else{
   const item={id:node.id,label:node.label,zone,file:node.source?.file||'',line:node.source?.line||0};
   g.zeroCheck.push(item);
   if(g.mature)matureZeroCheck.push(item);
   else devZeroCheck.push(item);
  }
 }

 const zones=[...byZone.values()]
  .map(z=>({...z,coveragePct:z.total?Math.round(100*z.covered/z.total):100,uncoveredCount:z.zeroCheck.length}))
  .sort((a,b)=>Number(b.mature)-Number(a.mature)||a.coveragePct-b.coveragePct||b.uncoveredCount-a.uncoveredCount);

 return {
  totalNodes:nodes.length,
  totalZeroCheck:matureZeroCheck.length+devZeroCheck.length,
  matureZeroCheckCount:matureZeroCheck.length,
  matureZeroCheck,
  devZeroCheckCount:devZeroCheck.length,
  zones,
 };
}

export function buildBoardHint(diagnosis,{origin='tool_receipt',autoFocus=true}={}){
 const criticalNodes=[];
 const warningNodes=[];
 for(const a of diagnosis?.topAlerts||[]){
  if(!a?.nodeId||a.nodeId==='hub.audit')continue;
  if(a.severity==='critical'&&!criticalNodes.includes(a.nodeId))criticalNodes.push(a.nodeId);
  else if(a.severity==='warning'&&!warningNodes.includes(a.nodeId))warningNodes.push(a.nodeId);
 }
 const nodeIds=(criticalNodes.length?criticalNodes:warningNodes).slice(0,6);
 const severity=diagnosis?.severity||'healthy';
 return {
  schema:'aieyra.hub.board-hint/1',
  origin,
  action:nodeIds.length?'highlight_alerts':'reset',
  node_ids:nodeIds,
  edges:[],
  severity,
  auto_focus:Boolean(autoFocus&&nodeIds.length),
  respect_user_camera_ms:3000,
  pulse_duration_ms:2000,
 };
}

export function formatDoctorView(diagnosis,{view='summary',buildGap=null}={}){
 const v=['summary','alerts','config','blindspots','hygiene'].includes(view)?view:'summary';
 const logs=diagnosis?.logs;
 const cfg=diagnosis?.config;
 const spots=diagnosis?.blindSpots;
 const counts={
  active_system_errors:logs?.activeSystemErrors||0,
  unread_system_errors:logs?.unreadSystemErrors||0,
  recent_failure_dumps:logs?.recentFailureDumps||0,
  host_errors:logs?.hostErrorCount||0,
  host_errors_before_build:diagnosis?.priorHostErrors||0,
  prompt_entries:diagnosis?.prompts?.entries||0,
  prompt_issues:diagnosis?.prompts?.issues?.length||0,
  revision_issues:logs?.revisionIssues?.length||0,
  config_errors:cfg?.stats?.errorIssues||0,
  config_warnings:cfg?.stats?.warningIssues||0,
  mature_blindspots:spots?.matureZeroCheckCount||0,
  hygiene_warnings:
   Number(Boolean(logs?.hygiene?.staleMatrixApiWarning))+
   Number(Boolean(logs?.hygiene?.staleLockWarning))+
   Number(Boolean(logs?.hygiene?.staleSettingsObservedWarning)),
 };
 const base={
  schema:'aieyra.center.doctor/1',
  view:v,
  observed_at:diagnosis?.observedAt||new Date().toISOString(),
  tool_ok:true,
  severity:diagnosis?.severity||'healthy',
  incidents:diagnosis?.incidents||0,
  warnings:diagnosis?.warnings||0,
  summary:scrubText(diagnosis?.summary||'运行状态正常',180),
  ...(buildGap?{build_gap:buildGap}:{}),
  counts,
  board_hint:buildBoardHint(diagnosis),
 };
 if(v==='summary'){
  const alerts=(diagnosis?.topAlerts||[]).slice(0,8).map((a,i)=>({
   id:`alert-${i+1}`,
   severity:a.severity,
   source:a.source,
   node_id:a.nodeId,
   count:a.count||1,
   headline:scrubText(a.message,96),
  }));
  const blindspotSample=(spots?.matureZeroCheck||[]).slice(0,5).map(n=>n.id);
  const out={...base,top_alerts:alerts,mature_blindspot_sample:blindspotSample};
  // Hard byte cap <= 3800 bytes for summary view to protect prompt context & caching.
  while(Buffer.byteLength(JSON.stringify(out),'utf8')>3800&&out.top_alerts.length>2){
   out.top_alerts.pop();
  }
  return out;
 }
 if(v==='alerts'){
  return {
   ...base,
   top_alerts:(diagnosis?.topAlerts||[]).map((a,i)=>({
    id:`alert-${i+1}`,
    severity:a.severity,
    source:a.source,
    node_id:a.nodeId,
    count:a.count||1,
    headline:scrubText(a.message,140),
   })),
   by_node:diagnosis?.byNode||{},
  };
 }
 if(v==='config'){
  return {
   ...base,
   config:{
    available:Boolean(cfg?.available),
    reason:cfg?.reason||null,
    stats:cfg?.stats||{},
    issues:(cfg?.issues||[]).slice(0,32),
   },
  };
 }
 if(v==='blindspots'){
  return {
   ...base,
   blindspots:spots?{
    total_nodes:spots.totalNodes,
    total_zero_check:spots.totalZeroCheck,
    mature_zero_check_count:spots.matureZeroCheckCount,
    dev_zero_check_count:spots.devZeroCheckCount,
    zones:(spots.zones||[]).filter(z=>z.mature||z.uncoveredCount>0).map(z=>({
     zone:z.zone,mature:z.mature,total:z.total,covered:z.covered,coverage_pct:z.coveragePct,
     zero_check:z.zeroCheck.slice(0,16).map(n=>({id:n.id,label:n.label,file:n.file,line:n.line})),
    })),
   }:null,
  };
 }
 // hygiene
 return {
  ...base,
  hygiene:logs?.hygiene||null,
  revision_issues:(logs?.revisionIssues||[]).slice(0,16),
  host_errors:(logs?.hostErrors||[]).slice(0,16),
 };
}

export function diagnoseRuntimeHealth({profileDir,graph,consoleErrors=[],coreErrors=[],recentDays=7,projectRoot=repository}={}){
 const prompts=inspectPromptResources(path.join(projectRoot,'核心/OS'),profileDir);
 const built=Date.parse(readJsonSafe(path.join(projectRoot,'Aieyra OS.exe.build.json'))?.build?.built_at||'');
 const logs=profileDir?inspectRuntimeLogs(profileDir,{recentDays,builtAt:built}):null;
 const config=profileDir?inspectConfigHealth(profileDir):null;
 const blindSpots=graph?analyzeBlindSpots(graph):null;
 const byNode={};
 const addNode=(nodeId,source,count=1)=>{
  const entry=byNode[nodeId]??={count:0,sources:[]};
  entry.count+=count;
  if(!entry.sources.includes(source))entry.sources.push(source);
 };
 const topAlerts=[];
 if(prompts.issues.length){
  addNode('hub.runtime-health','prompt_resources',prompts.issues.length);
  topAlerts.push({severity:'critical',source:'prompt_resources',nodeId:'hub.runtime-health',count:prompts.issues.length,
   message:'提示词目录异常 '+prompts.issues.length+' 项，首项为'+prompts.issues[0].reason});
 }

 for(const c of logs?.systemClusters||[]){
  addNode(c.nodeId,'system_report',c.count);
  topAlerts.push({severity:'critical',source:'Logs/reports/os',nodeId:c.nodeId,count:c.count,message:`${c.headline}（未关闭 ${c.count} 条 / 未读 ${c.unread} 条）`});
 }
 for(const e of consoleErrors||[]){
  const nodeId=e.kind==='ipc.error'?'desktop.ipc':e.page==='settings'?'settings.main':'desktop.shell';
  addNode(nodeId,e.kind||'console.error',1);
  topAlerts.push({severity:'critical',source:'desktop_journal',nodeId,count:1,message:`${e.page||e.contents_id} ${e.kind||'error'} (${e.method||e.level||'error'}${e.line?':'+e.line:''})`});
 }
 let coreUnreadCount=0;
 for(const r of coreErrors||[]){
  if(r?.read===false&&!logs?.activeSystemErrors){
   coreUnreadCount++;
   const owner=attributeErrorNode(r.text||r.title||'',r.category||'');
   addNode(owner.nodeId,'core_system_error',1);
   topAlerts.push({severity:'critical',source:'core_rpc',nodeId:owner.nodeId,count:1,message:scrubText(r.text||r.title||'Core 系统错误',120)});
  }
 }
 for(const r of logs?.revisionIssues||[]){
  addNode(r.nodeId,'center_revision',1);
  topAlerts.push({severity:'critical',source:'center/revisions',nodeId:r.nodeId,count:1,message:`配置写入事务异常 (${r.source}: ${r.state})`});
 }
 // Keep pre-build incidents in the report. A new build by itself provides
 // no proof of resolution and never closes a user-facing system notice.
 let priorHostErrors=0;
 for(const h of logs?.hostErrors||[]){
  const prior=Number.isFinite(h.priorCount)?h.priorCount:(Date.parse(h.lastAt)<built?h.count:0);
  const current=Number.isFinite(h.currentCount)?h.currentCount:Math.max(0,h.count-prior);
  if(prior>0){
   priorHostErrors+=prior;
   topAlerts.push({severity:'advisory',source:'os-dock.log',nodeId:h.nodeId,count:prior,
    message:'早于磁盘构建的宿主记录 '+h.phase+' · '+h.detail+'，最近一次 '+(h.priorLastAt||h.lastAt)});
  }
  if(current>0){
   addNode(h.nodeId,'os_dock_log',current);
   topAlerts.push({severity:'critical',source:'os-dock.log',nodeId:h.nodeId,count:current,message:`宿主异常 ${h.phase}${h.detail?' · '+h.detail:''} (${current} 次)`});
  }
 }
 for(const issue of config?.issues||[]){
  addNode(issue.nodeId,'config_integrity',1);
  if(issue.severity!=='advisory'){
   topAlerts.push({severity:issue.severity==='error'?'critical':'warning',source:'config_integrity',nodeId:issue.nodeId,count:1,message:issue.detail});
  }
 }
 for(const f of logs?.failureClusters||[]){
  if(f.recent>0){
   addNode(f.nodeId,'failure_dump',f.recent);
   topAlerts.push({severity:'warning',source:'Logs/reports/os/failures',nodeId:f.nodeId,count:f.recent,message:`近7天任务失败转储：${f.headline}（${f.recent} 次）`});
  }
 }
 if(logs?.hygiene?.staleMatrixApiWarning||logs?.hygiene?.staleLockWarning||logs?.hygiene?.staleSettingsObservedWarning){
  addNode('core.storage','runtime_hygiene',1);
  topAlerts.push({severity:'advisory',source:'Runtime_hygiene',nodeId:'core.storage',count:1,message:`运行期残留文件累积：matrix-api ${logs.hygiene.matrixApiFiles} 个、os/*.lock ${logs.hygiene.osLockFiles} 个、settings-observed ${logs.hygiene.settingsObservedFiles} 个`});
 }
 if(blindSpots?.matureZeroCheckCount>0){
  const sampleIds=blindSpots.matureZeroCheck.slice(0,3).map(n=>n.id).join(' / ');
  topAlerts.push({severity:'advisory',source:'coverage_blindspot',nodeId:'hub.audit',count:blindSpots.matureZeroCheckCount,message:`已开发运行区有 ${blindSpots.matureZeroCheckCount} 个节点尚无自动化 AI-CHECK 覆盖（含 ${sampleIds} 等）`});
 }

 const criticalCount=
  (logs?.activeSystemErrors||0)+
  coreUnreadCount+
  (consoleErrors?.length||0)+
  (logs?.revisionIssues?.length||0)+
  (logs?.hostErrorCount||0)-priorHostErrors+prompts.issues.length+
  (config?.stats?.errorIssues||0);
 const warningCount=
  (logs?.recentFailureDumps||0)+
  (config?.stats?.warningIssues||0);
 const severity=criticalCount>0?'critical':warningCount>0?'degraded':'healthy';
 const parts=[];
 if(logs?.activeSystemErrors)parts.push(`活跃系统报错 ${logs.activeSystemErrors} 条（未读 ${logs.unreadSystemErrors}）`);
 else if(coreUnreadCount)parts.push(`在线未读系统报错 ${coreUnreadCount} 条`);
 if(consoleErrors?.length)parts.push(`渲染/IPC 错误 ${consoleErrors.length} 条`);
 if(prompts.issues.length)parts.push('提示词目录异常 '+prompts.issues.length+' 项');
 if(logs?.hostErrorCount>priorHostErrors)parts.push('宿主异常 '+(logs.hostErrorCount-priorHostErrors)+' 次');
 if(priorHostErrors)parts.push('磁盘构建前宿主记录 '+priorHostErrors+' 次');
 if(config?.stats?.errorIssues||config?.stats?.warningIssues)parts.push(`配置异常 ${(config.stats.errorIssues||0)+(config.stats.warningIssues||0)} 项`);
 if(logs?.recentFailureDumps)parts.push(`近7天失败转储 ${logs.recentFailureDumps} 份`);
 if(blindSpots?.matureZeroCheckCount)parts.push(`成熟区0检查盲区 ${blindSpots.matureZeroCheckCount} 个`);

 return {
  schema:'aieyra.hub.runtime-health/1',
  observedAt:new Date().toISOString(),
  severity,
  incidents:criticalCount,
  warnings:warningCount,
  summary:parts.length?parts.join(' · '):'运行日志、配置完整性与宿主状态未见异常',
  byNode,
  topAlerts:topAlerts.sort((a,b)=>['critical','warning','advisory'].indexOf(a.severity)-['critical','warning','advisory'].indexOf(b.severity)).slice(0,16),
  logs,
  config,
  prompts,priorHostErrors,
  blindSpots,
 };
}
