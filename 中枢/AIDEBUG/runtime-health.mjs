// AI-NODE: hub.runtime-health | 中枢实时日志、配置完整度与漏检盲区诊断引擎 | 中枢/AIDEBUG/runtime-health.mjs | center.map
// AI-CHAIN: hub.runtime-health -> hub.engine | 聚合运行期报错日志、失败转储、配置完整性与0检查盲区 | center | center.map
// AI-CHAIN: hub.runtime-health -> runtime.immune | 将运行期未读异常与宿主报错精准归因至拓扑节点 | center | center.map
// AI-CHAIN: hub.runtime-health -> hub.runtime-telemetry | 融合模型请求账本与宿主资源遥测到运行体检与告警归因 | center | center.map
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {zoneOfNode} from './zones.mjs';
import {readCenterTelemetry} from './runtime-telemetry.mjs';
import capabilities from '../../核心/OS/Client/Desktop/src/image-capabilities.cjs';
import conversationDiagnostics from '../../核心/OS/Client/Desktop/host/conversation-diagnostic.cjs';

const MATURE_ZONES=new Set(['runtime.settings','runtime.core','runtime.shell','runtime.chat','runtime.immune']);

export function scrubText(value,maxLen=160){
 const raw=String(value??'').trim();
 if(!raw)return '';
 const statusMatch=raw.match(/HTTP(?:\/\d(?:\.\d)?)?\s*(\d{3})|状态码[:：]?\s*(\d{3})/i);
 const statusCode=statusMatch?.[1]||statusMatch?.[2]||'';
 const titleMatch=raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
 const noHtml=/<!DOCTYPE\s+html|<html[\s>]/i.test(raw)
  ?((statusCode?'HTTP '+statusCode:'上游网页响应')+
   (titleMatch?'（'+titleMatch.replace(/\s+/g,' ').trim().slice(0,36)+'）':''))
  :raw;
 return noHtml
  .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/gi,'[私钥已隐藏]')
  .replace(/((?:https?|wss?|ftps?|socks5?|postgres(?:ql)?|mysql|redis|rediss|mongodb(?:\+srv)?|ssh):\/\/)[^\s/@]+@/gi,'$1[凭据已隐藏]@')
  .replace(/https?:\/\/[^\s"'<>]+/gi,'[URL已隐藏]')
  .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,'Bearer [已隐藏]')
  .replace(/\bBasic\s+[A-Za-z0-9+/=]{8,}/gi,'Basic [已隐藏]')
  .replace(/\bsk-[A-Za-z0-9_-]{8,}/gi,'[密钥已隐藏]')
  .replace(/\b(?:AIza[0-9A-Za-z_-]{16,}|gh[pousr]_[A-Za-z0-9_]{16,}|AKIA[0-9A-Z]{16})\b/g,'[密钥已隐藏]')
  .replace(/\b((?:set-)?cookie["']?\s*[:=]\s*)([^\r\n]+)/gi,'$1[已隐藏]')
  // Quoted values can end cleanly. For a broken quote or a nested
  // credential the boundary is unknown, so omit the remainder.
  .replace(/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|secret|authorization|x-api-key|key|token)["']?\s*[:=]\s*)("(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|(?!\[(?:已隐藏|密钥已隐藏|路径已隐藏|URL已隐藏)\])[\[{"'][\s\S]*)/gi,'$1[已隐藏]')
  .replace(/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|secret|authorization|x-api-key|key|token)["']?\s*[:=])(?!\s*(?:["'\[{]|(?:Bearer|Basic)\s+\[))(\s*)([^\r\n,;&}\]]+?)(?=\s+[\w.-]+["']?\s*[:=]|[,;&}\]\r\n]|$)/gi,'$1$2[已隐藏]')
  .replace(/[A-Za-z]:[\\/][^\s"'<>]+/g,'[路径已隐藏]')
  .replace(/\\\\[^\s"'<>\\]+\\[^\s"'<>]+/g,'[路径已隐藏]')
  .replace(/(^|[\s"'=(,:])\/(?:Users|home)\/[^\s"'<>]+/g,'$1[路径已隐藏]')
  .replace(/\s+/g,' ')
  .trim()
  .slice(0,maxLen);
}

function parseStamp(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value))return NaN;
 const ms=Date.parse(value);
 return Number.isFinite(ms)?ms:NaN;
}
function isNewerStamp(next,prev){
 if(!next)return false;
 if(!prev)return true;
 const a=parseStamp(next),b=parseStamp(prev);
 if(Number.isFinite(a)&&Number.isFinite(b))return a>b;
 if(Number.isFinite(a))return true;
 if(Number.isFinite(b))return false;
 return String(next)>String(prev);
}
function compareStampDesc(a,b){
 const ta=parseStamp(a),tb=parseStamp(b);
 if(Number.isFinite(ta)&&Number.isFinite(tb)&&ta!==tb)return tb-ta;
 if(Number.isFinite(tb)!==Number.isFinite(ta))return Number.isFinite(tb)?1:-1;
 return String(b||'').localeCompare(String(a||''));
}

// Map concrete desktop host expose() method names (`main.cjs` `method:code`) to
// their owning topology nodes. Channel-prefixed `workspace:*` or unknown names
// stay on `desktop.ipc` so bridge/transport failures remain distinguishable.
const IPC_METHOD_OWNERS=Object.freeze({
 growthroom:{nodeId:'contacts.groups',label:'群聊管理'},
 groupdraft:{nodeId:'contacts.groups',label:'群聊管理'},
 conversation:{nodeId:'desktop.ipc',label:'桌面桥接'},
 conversationopen:{nodeId:'contacts.drawer',label:'联系人'},
 conversationmenu:{nodeId:'contacts.drawer',label:'联系人'},
 conversationattachment:{nodeId:'contacts.drawer',label:'联系人'},
 browseruser:{nodeId:'browser.surface',label:'浏览器'},
 browsersurface:{nodeId:'browser.surface',label:'浏览器'},
 browserstatus:{nodeId:'browser.surface',label:'浏览器'},
 browserreference:{nodeId:'browser.surface',label:'浏览器'},
 extensionsurface:{nodeId:'desktop.extensions',label:'扩展视图'},
 extensionopen:{nodeId:'desktop.extensions',label:'扩展视图'},
 extensiondetach:{nodeId:'desktop.extensions',label:'扩展视图'},
 extensiondock:{nodeId:'desktop.extensions',label:'扩展视图'},
 extensionstate:{nodeId:'desktop.extensions',label:'扩展视图'},
 extensioncatalog:{nodeId:'desktop.extensions',label:'扩展视图'},
 extensioncontext:{nodeId:'desktop.extensions',label:'扩展视图'},
 moduleaction:{nodeId:'desktop.shell',label:'桌面壳层'},
 moduledetach:{nodeId:'desktop.shell',label:'桌面壳层'},
 modulestate:{nodeId:'desktop.shell',label:'桌面壳层'},
 moduleorder:{nodeId:'desktop.shell',label:'桌面壳层'},
 modulemenu:{nodeId:'desktop.shell',label:'桌面壳层'},
 moduleexit:{nodeId:'desktop.shell',label:'桌面壳层'},
 desktopmode:{nodeId:'desktop.shell',label:'桌面壳层'},
 openhome:{nodeId:'desktop.shell',label:'桌面壳层'},
 openeyra:{nodeId:'desktop.shell',label:'桌面壳层'},
 collapseeyra:{nodeId:'desktop.shell',label:'桌面壳层'},
 onboard:{nodeId:'api.models',label:'模型连接'},
 sessionmodel:{nodeId:'api.models',label:'模型连接'},
 sessionmodelmenu:{nodeId:'api.models',label:'模型连接'},
 settingsupdates:{nodeId:'settings.main',label:'设置页装配'},
 saveprofile:{nodeId:'settings.main',label:'设置页装配'},
 profile:{nodeId:'settings.main',label:'设置页装配'},
 appearance:{nodeId:'settings.main',label:'设置页装配'},
 themelibrary:{nodeId:'settings.main',label:'设置页装配'},
 chooseavatar:{nodeId:'settings.main',label:'设置页装配'},
 choosebackground:{nodeId:'settings.main',label:'设置页装配'},
 halo:{nodeId:'settings.main',label:'设置页装配'},
 account:{nodeId:'topbar.account',label:'账号状态'},
 feedback:{nodeId:'topbar.account',label:'账号状态'},
 linkstatus:{nodeId:'link.entry',label:'Aieyra Link'},
 openlinkapp:{nodeId:'link.entry',label:'Aieyra Link'},
 openofficecanvas:{nodeId:'link.entry',label:'Aieyra Link'},
 linkdevicecode:{nodeId:'link.entry',label:'Aieyra Link'},
 remotelink:{nodeId:'link.entry',label:'Aieyra Link'},
 workspacecanvas:{nodeId:'workspace.canvas',label:'Workspace 画布'},
 canvasprepared:{nodeId:'workspace.canvas',label:'Workspace 画布'},
 operationssnapshot:{nodeId:'operations.canvas',label:'运营画布'},
 codeproject:{nodeId:'code.canvas',label:'Code 画布'},
 codemap:{nodeId:'code.canvas',label:'Code 画布'},
 hub:{nodeId:'hub.map',label:'中枢运行态势'},
 send:{nodeId:'core.rpc',label:'Core RPC'},
 retrychat:{nodeId:'core.rpc',label:'Core RPC'},
 cancel:{nodeId:'core.rpc',label:'Core RPC'},
 history:{nodeId:'core.rpc',label:'Core RPC'},
 messages:{nodeId:'core.rpc',label:'Core RPC'},
 snapshot:{nodeId:'core.rpc',label:'Core RPC'},
 sessions:{nodeId:'core.rpc',label:'Core RPC'},
 opensession:{nodeId:'core.rpc',label:'Core RPC'},
});

const CONSOLE_PAGE_OWNERS=Object.freeze({
 settings:'settings.main',
 hub:'hub.map',
 contacts:'contacts.drawer',
 browser:'browser.surface',
 workspace:'workspace.canvas',
 operations:'operations.canvas',
 code:'code.canvas',
 link:'link.entry',
 conversation:'eyra.chat-column',
});

// Only a recorded operation distinguishes callers of the shared bridge.
// Program calls, drafts and old method-only rows cannot identify a page.
const CONVERSATION_OWNERS=Object.freeze({
 directory:{nodeId:'contacts.drawer',label:'联系人'},
 editor:{nodeId:'contacts.editor',label:'联系人资料编辑'},
 session:{nodeId:'contacts.session',label:'联系人会话复用'},
 groups:{nodeId:'contacts.groups',label:'群聊管理'},
 usage:{nodeId:'core.usage',label:'会话用量归属'},
});
function attributeIpcMethod(method='',step){
 const key=String(method||'').trim().toLowerCase();
 if(key==='conversation'&&step&&Object.hasOwn(CONVERSATION_OWNERS,step.scope))return CONVERSATION_OWNERS[step.scope];
 return Object.hasOwn(IPC_METHOD_OWNERS,key)?IPC_METHOD_OWNERS[key]:null;
}

export function attributeErrorNode(text='',category=''){
 const s=String(text||'').toLowerCase();
 const ipcMethodMatch=s.match(/(?:^|\s)ipc-error\s+([a-z][a-z0-9_]*):/);
 if(ipcMethodMatch){
  const mapped=attributeIpcMethod(ipcMethodMatch[1]);
  if(mapped)return mapped;
 }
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
 if(/reasoning_effort|thinking_type|thinking_budget|gpt-|gemini-|deepseek|claude|qwen|参数不受支持|\bapi\b|\bapi[_-]?key\b|\bmodel\b|(?:http(?:\/\d(?:\.\d)?)?[\s:=/-]*|status(?:[_\s-]*code)?[\s:=]+|状态码[\s:：]*|[（(\[]\s*)(?:401|403|429|500|502|503|504|512|52\d)(?:\s*[）)\]]|\b)|额度|套餐到期|context_limit|\bprovider\b|服务商|模型|\bcredential\b|凭据/.test(s)||category==='model')
  return {nodeId:'api.models',label:'模型连接'};
 if(/center-worker-exited/.test(s))
  return {nodeId:'hub.desktop-host',label:'中枢桌面宿主'};
 if(/handoff-chat-failed/.test(s))
  return {nodeId:'eyra.chat-column',label:'对话视图'};
 if(/程序聊天|program_agent|overlay|folded|ipc-error|workspace:/.test(s))
  return {nodeId:'desktop.ipc',label:'桌面桥接'};
 if(/settings|profile|appearance|保存个人设置|设置首帧|设置页面准备|配置冲突|version_conflict/.test(s))
  return {nodeId:'settings.main',label:'设置页装配'};
 if(/desktop-shell|togglechat|dock|topbar|顶栏|窗口|renderer-gone|child-process-gone|load-failed|module-dock-failed|handoff-restore-failed|handoff-page-failed/.test(s))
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

const CORE_NOTICE_CATEGORIES=new Set(['package','account','model','connection','storage','agent']);
function classifyCoreNoticeError(text){
 const s=String(text||'').toLowerCase();
 for(const [id,markers] of [
  ['account',['账号服务','重新登录 aieyra token']],
  ['package',['原生程序','程序包','trusted catalog','package']],
  ['model',['模型','provider','model','api key','api_key','额度','套餐到期','context_limit','reasoning_effort','reasoning_budget','参数不受支持或超出范围','思考强度','思考预算','512','504','524','凭据']],
  ['connection',['连接','超时','网络','timeout','network','econn','connectex','fetch']],
  ['storage',['持久化','草稿','保存','存储','磁盘','enospc']],
  ['agent',['任务','会话','agent','工位']],
 ]){
  if(markers.some(m=>s.includes(m)))return id;
 }
 return 'other';
}
function coreNoticeCategory(meta,body,hasBody){
 if(!meta?.error_category&&meta?.title!=='需要留意')return '';
 let category=typeof meta.error_category==='string'?meta.error_category:'';
 if(category===''||category==='other'||category==='model'){
  if(category==='')category='other';
  if(hasBody){
   const current=classifyCoreNoticeError(body);
   if(category!=='model'||current==='account')category=current;
  }
 }
 return CORE_NOTICE_CATEGORIES.has(category)?category:'other';
}

function isSafeContainedPath(rootDir,targetPath){
 try{
  const rootReal=fs.realpathSync.native(rootDir);
  const resolved=path.resolve(targetPath);
  const rel=path.relative(path.resolve(rootDir),resolved);
  if(rel.startsWith('..')||path.isAbsolute(rel))return false;
  let cur=path.resolve(rootDir);
  const rSt=fs.lstatSync(cur,{bigint:true});
  if(rSt.isSymbolicLink())return false;
  for(const seg of rel.split(/[\\/]+/).filter(Boolean)){
   cur=path.join(cur,seg);
   const st=fs.lstatSync(cur,{bigint:true});
   if(st.isSymbolicLink())return false;
  }
  const targetReal=fs.realpathSync.native(resolved);
  const norm=p=>process.platform==='win32'?p.toLowerCase():p;
  const rRel=path.relative(norm(rootReal),norm(targetReal));
  return !rRel.startsWith('..')&&!path.isAbsolute(rRel);
 }catch{return false;}
}

function readBytesSafe(file,maxBytes=4*1024*1024){
 let fd=null;
 try{
  const lst=fs.lstatSync(file,{bigint:true});
  if(lst.isSymbolicLink()||!lst.isFile()||lst.nlink>1n||lst.size>BigInt(maxBytes))return null;
  fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
  const st=fs.fstatSync(fd,{bigint:true});
  if(!st.isFile()||st.nlink>1n||st.size>BigInt(maxBytes))return null;
  if(lst.ino&&st.ino&&(lst.ino!==st.ino||lst.dev!==st.dev))return null;
  const chunks=[];let total=0;const buf=Buffer.allocUnsafe(Math.min(65536,maxBytes+1));
  for(;;){
   const n=fs.readSync(fd,buf,0,Math.min(buf.length,maxBytes+1-total),null);
   if(n<=0)break;
   total+=n;
   if(total>maxBytes)return null;
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return Buffer.concat(chunks,total);
 }catch{return null;}
 finally{if(fd!==null){try{fs.closeSync(fd);}catch{}}}
}
function readTextSafe(file,maxBytes=2*1024*1024){
 const buf=readBytesSafe(file,maxBytes);
 return buf===null?null:buf.toString('utf8');
}
function readTailTextSafe(file,maxBytes=256*1024){
 let fd=null;
 try{
  const lst=fs.lstatSync(file,{bigint:true});
  if(lst.isSymbolicLink()||!lst.isFile()||lst.nlink>1n)return null;
  fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
  const st=fs.fstatSync(fd,{bigint:true});
  if(!st.isFile()||st.nlink>1n)return null;
  if(lst.ino&&st.ino&&(lst.ino!==st.ino||lst.dev!==st.dev))return null;
  const size=Number(st.size);
  if(!Number.isSafeInteger(size)||size<=0)return '';
  const truncated=size>maxBytes;
  const start=truncated?size-maxBytes:0;
  const want=truncated?maxBytes:size;
  const buf=Buffer.allocUnsafe(want);
  let pos=0;
  while(pos<want){
   const n=fs.readSync(fd,buf,pos,want-pos,start+pos);
   if(n<=0)break;
   pos+=n;
  }
  const text=buf.subarray(0,pos).toString('utf8');
  if(!truncated)return text;
  const nl=text.indexOf('\n');
  return nl>=0?text.slice(nl+1):'';
 }catch{return null;}
 finally{if(fd!==null){try{fs.closeSync(fd);}catch{}}}
}
function readJsonSafe(file,maxBytes=4*1024*1024){
 const raw=readTextSafe(file,maxBytes);
 if(raw===null)return null;
 try{return JSON.parse(raw);}catch{return null;}
}

export function inspectRuntimeLogs(profileDir,{now=Date.now(),recentDays=7,builtAt=NaN,reportStates,runningBuiltAt,activeHost}={}){
 const cutoff=now-recentDays*86400*1000;
 const reportsDir=path.join(profileDir,'Logs','reports','os');
 const docsDir=path.join(reportsDir,'documents');
 const failuresDir=path.join(reportsDir,'failures');

 // 1. Active & historical system error reports
 const MAX_SCAN_FILES=512;
 const systemClusters=new Map();
 let activeSystemErrors=0,unreadSystemErrors=0,dismissedSystemErrors=0;
 const docsDirSafe=isSafeContainedPath(profileDir,docsDir);
 if(isSafeContainedPath(profileDir,reportsDir)){
  let scannedReports=0;
  for(const name of fs.readdirSync(reportsDir)){
   if(!name.endsWith('.json'))continue;
   if(++scannedReports>MAX_SCAN_FILES)break;
   const meta=readJsonSafe(path.join(reportsDir,name));
   if(!meta||meta.kind!=='system')continue;
   if(!meta.error_category&&meta.title==='系统信息')continue;
   if(typeof meta.id==='string'&&meta.id)reportStates?.set(meta.id,null);
   if(meta.dismissed){dismissedSystemErrors++;continue;}
   activeSystemErrors++;
   if(!meta.read)unreadSystemErrors++;
   let body='',hasBody=false;
   const safeDocId=typeof meta.id==='string'&&/^[A-Za-z0-9._-]{1,128}$/.test(meta.id)&&meta.id!=='.'&&meta.id!=='..';
   if(safeDocId&&docsDirSafe){
    const docFile=path.join(docsDir,meta.id+'.md');
    if(path.dirname(docFile)===docsDir){
     const docText=readTextSafe(docFile,512*1024);
     if(docText!==null){body=docText;hasBody=true;}
    }
   }
   const meaningfulLine=(body||meta.title||'系统异常').split(/\r?\n/).find(l=>l.trim()&&!/^#+$/.test(l.trim()))||meta.title||'系统异常';
   const firstLine=scrubText(meaningfulLine,120)||'系统异常';
   const fault=/ResizeObserver loop/i.test(body)?'页面尺寸变化触发重复布局':
    /drag is not defined/i.test(body)&&/operations\.mjs/i.test(body)?'运营画布引用了未定义的拖动状态':firstLine;
   const owner=attributeSystemNotice(body||meta.title||'',meta.error_category);
   if(!meta.read&&safeDocId){
    const coreCat=coreNoticeCategory(meta,body,hasBody);
    if(coreCat)reportStates?.set(meta.id,coreCat);
   }
   const fp=owner.nodeId+'|'+fault.replace(/\d+/g,'#').toLowerCase();
   let row=systemClusters.get(fp);
   if(!row){
    row={fingerprint:fp,headline:fault,category:owner.category,nodeId:owner.nodeId,nodeLabel:owner.label,count:0,unread:0,priorCount:0,currentCount:0,lastAt:''};
    systemClusters.set(fp,row);
   }
   row.count++;
   if(!meta.read)row.unread++;
   const ts=parseStamp(meta.at);
   if(Number.isFinite(builtAt)&&Number.isFinite(ts)&&ts<builtAt)row.priorCount++;
   else row.currentCount++;
   if(Number.isFinite(ts)&&isNewerStamp(meta.at,row.lastAt))row.lastAt=meta.at;
  }
 }

 // 2. Task failure crash dumps (Logs/reports/os/failures/*.json)
 const failureClusters=new Map();
 let totalFailureDumps=0,recentFailureDumps=0,cancelledFailureDumps=0;
 if(isSafeContainedPath(profileDir,failuresDir)){
  let scannedFailures=0;
  for(const name of fs.readdirSync(failuresDir)){
   if(!name.endsWith('.json'))continue;
   if(++scannedFailures>MAX_SCAN_FILES)break;
   const full=path.join(failuresDir,name);
   let st;
   try{st=fs.lstatSync(full,{bigint:true});}catch{continue;}
   if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n)continue;
   totalFailureDumps++;
   const isRecent=Number(st.mtimeMs)>=cutoff;
   const data=readJsonSafe(full);
   const actErr=data?.activity?.items?.findLast?.(x=>x?.detail&&/失败|取消|冲突|补丁|ERROR|FAILED/i.test(x.detail))?.detail
    ||[...(data?.activity?.items||[])].reverse().find(x=>x?.detail&&/失败|取消|冲突|补丁|ERROR|FAILED/i.test(x.detail))?.detail||'';
   const baseErr=String(data?.error||'').trim();
   const benignCancel=String(data?.state||'').toLowerCase()==='cancelled'&&/^context canceled$/i.test(baseErr)&&!actErr;
   if(isRecent){
    if(benignCancel)cancelledFailureDumps++;
    else recentFailureDumps++;
   }
   const rawErr=baseErr&&actErr&&/^context canceled$/i.test(baseErr)?`${baseErr} · ${actErr}`:(baseErr||actErr||'任务失败转储');
   const headline=scrubText(String(rawErr).split(/\r?\n/)[0],110)||'任务失败转储';
   const fp=(benignCancel?'cancelled|':'')+headline.replace(/\d+/g,'#').toLowerCase();
   const owner=attributeErrorNode(`${rawErr} ${actErr}`,'');
   let row=failureClusters.get(fp);
   if(!row){
    row={fingerprint:fp,headline,nodeId:owner.nodeId,nodeLabel:owner.label,cancelled:benignCancel,count:0,recent:0,lastAt:''};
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
 if(isSafeContainedPath(profileDir,revRoot)){
  let scannedRevs=0;
  for(const sub of fs.readdirSync(revRoot,{withFileTypes:true})){
   if(!sub.isDirectory()||sub.isSymbolicLink())continue;
   const subDir=path.join(revRoot,sub.name);
   if(!isSafeContainedPath(profileDir,subDir))continue;
   for(const file of fs.readdirSync(subDir)){
    if(!file.endsWith('.json'))continue;
    if(++scannedRevs>MAX_SCAN_FILES)break;
    const rows=readJsonSafe(path.join(subDir,file));
    if(!Array.isArray(rows))continue;
    for(const row of rows){
     const parsedAt=parseStamp(row?.at);
     const stuckPrepared=row?.state==='prepared'&&(!Number.isFinite(parsedAt)||now-parsedAt>300000);
     if(row?.state==='failed'||stuckPrepared){
      revisionIssues.push({source:scrubText(row.source||file,64)||'unknown',state:row.state,at:Number.isFinite(parsedAt)?row.at:'',reason:scrubText(row.reason||'',80),nodeId:'core.storage'});
     }
    }
   }
  }
 }

 // 4. Desktop host diagnostic stream (center/diagnostics/*/os-dock.log)
 // Two build clocks can coexist during a handoff. Split once while reading
 // the bounded host log. A timestamp is not proof of the writer's identity.
 const hostWindow=Number.isFinite(runningBuiltAt)&&runningBuiltAt>0&&runningBuiltAt<builtAt&&builtAt<=now
  ?{beforeDisk:0,sinceDisk:0,latest:null}:null;
 const hostErrors=new Map();
 let hostErrorCount=0;
 const diagRoot=path.join(profileDir,'center','diagnostics');
 const badPhases=new Set(['ipc-error','renderer-gone','child-process-gone','load-failed','handoff-restore-failed','handoff-page-failed','handoff-chat-failed','module-dock-failed','center-worker-exited']);
 if(isSafeContainedPath(profileDir,diagRoot)){
  let scannedDiags=0;
  for(const sub of fs.readdirSync(diagRoot,{withFileTypes:true})){
   if(!sub.isDirectory()||sub.isSymbolicLink())continue;
   if(++scannedDiags>MAX_SCAN_FILES)break;
   const subDir=path.join(diagRoot,sub.name);
   if(!isSafeContainedPath(profileDir,subDir))continue;
   const logFile=path.join(subDir,'os-dock.log');
   if(!fs.existsSync(logFile))continue;
   try{
    const rawLog=readTailTextSafe(logFile,256*1024);
    if(!rawLog)continue;
    const lines=rawLog.split(/\r?\n/).filter(Boolean).slice(-160);
    for(const line of lines){
     let row;
     try{row=JSON.parse(line);}catch{continue;}
     if(!badPhases.has(row.phase))continue;
     const ts=parseStamp(row.time);
     if(Number.isFinite(ts)&&ts<cutoff)continue;
     hostErrorCount++;
     const detail=scrubText(row.detail||'',80);
     const benignCancel=row.phase==='ipc-error'&&/:(?:cloud_cancelled|AbortError)$/i.test(detail);
     if(hostWindow&&!benignCancel&&ts>=runningBuiltAt&&ts<=now){
      if(ts<builtAt)hostWindow.beforeDisk++;else hostWindow.sinceDisk++;
      hostWindow.latest=Math.max(hostWindow.latest||0,ts);
     }
     const step=conversationDiagnostics.recordedConversationStep(row.phase,row.detail,row.action);
     const key=JSON.stringify([row.phase,detail,step?.action]);
     const owner=step?attributeIpcMethod('conversation',step):attributeErrorNode(row.phase+' '+detail,'');
     let entry=hostErrors.get(key);
     if(!entry){
      entry={phase:row.phase,detail,...(step?{action:step.action}:{}),nodeId:owner.nodeId,benignCancel,
       count:0,priorCount:0,currentCount:0,lastAt:'',priorLastAt:'',currentLastAt:''};
      hostErrors.set(key,entry);
     }
     entry.count++;
     const stamp=Number.isFinite(ts)?row.time:'';
     if(isNewerStamp(stamp,entry.lastAt))entry.lastAt=stamp;
     if(Number.isFinite(builtAt)&&Number.isFinite(ts)&&ts<builtAt){
      entry.priorCount++;
      // Only retain the slice the active desktop could have seen. priorCount
      // also includes older releases and must never be used as this count.
      if(hostWindow&&!benignCancel&&ts>=runningBuiltAt){
       entry.between??={count:0,latest:0};
       entry.between.count++;
       entry.between.latest=Math.max(entry.between.latest,ts);
      }
      if(isNewerStamp(stamp,entry.priorLastAt))entry.priorLastAt=stamp;
     }else{
      entry.currentCount++;
      // Compare each writer before grouping. Invalid or missing evidence must
      // not let one old record hide a recurrence. Never export process IDs.
      if(activeHost&&row.phase==='ipc-error'&&!benignCancel&&ts>=builtAt&&ts<activeHost.startedAt&&
         Number.isSafeInteger(row.pid)&&row.pid>0&&row.pid<=0xffffffff&&row.pid!==activeHost.pid)
       entry.beforeHostCount=(entry.beforeHostCount||0)+1;
      if(isNewerStamp(stamp,entry.currentLastAt))entry.currentLastAt=stamp;
     }
    }
   }catch{}
  }
 }

 // 5. Runtime artifact hygiene (stale matrix-api endpoints, lock & settings-observed accumulation)
 const countSafeDir=(dir,ext)=>{
  if(!isSafeContainedPath(profileDir,dir))return 0;
  try{
   const st=fs.lstatSync(dir,{bigint:true});
   if(st.isSymbolicLink()||!st.isDirectory())return 0;
   return fs.readdirSync(dir).filter(f=>f.endsWith(ext)).length;
  }catch{return 0;}
 };
 const matrixApiDir=path.join(profileDir,'Runtime','matrix-api');
 const osLockDir=path.join(profileDir,'Runtime','os');
 const settingsObsDir=path.join(profileDir,'Runtime','settings-observed');
 const matrixApiFiles=countSafeDir(matrixApiDir,'.json');
 const osLockFiles=countSafeDir(osLockDir,'.lock');
 const settingsObservedFiles=countSafeDir(settingsObsDir,'.json');

 return {
  activeSystemErrors,
  unreadSystemErrors,
  dismissedSystemErrors,
  systemClusters:[...systemClusters.values()].sort((a,b)=>compareStampDesc(a.lastAt,b.lastAt)),
  totalFailureDumps,
  recentFailureDumps,
  cancelledFailureDumps,
  failureClusters:[...failureClusters.values()].sort((a,b)=>compareStampDesc(a.lastAt,b.lastAt)),
  revisionIssues,
  hostErrorCount,...(hostWindow?{hostWindow}:{}),
  hostErrors:[...hostErrors.values()].sort((a,b)=>compareStampDesc(a.lastAt,b.lastAt)),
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
   const raw=readBytesSafe(file,256*1024);
   if(raw!==null)text=new TextDecoder('utf-8',{fatal:true}).decode(raw).replaceAll('\r\n','\n');
  }catch{}
  cache.set(file,text);return text;
 };
 let fragments=0,overrides=0;
 if(!Array.isArray(rows)||!rows.length)add('提示词索引','索引不可读或为空');
 const safe=s=>typeof s==='string'&&s.length&&!/[\\:\0#]/.test(s)&&s.split('/').every(p=>p&&p!=='.'&&p!=='..');
 for(const row of Array.isArray(rows)?rows:[]){
  const key=row?.file,ref=row?.path;
  if(typeof key!=='string'||!safe(ref)||!(/^(Agent|Tool)\//.test(ref))){add('提示词索引','非法资源路径');continue;}
  const parts=key.split('#');
  const [file,section]=parts;
  if(parts.length>2||!safe(file)||(section!==undefined&&(!section||/[\r\n\0]/.test(section)))){add('提示词索引','非法资源路径');continue;}
  const stockPath=path.join(root,ref);
  if(!isSafeContainedPath(root,stockPath)){add('提示词索引','非法资源路径');continue;}
  const old=locations.get(file);
  if(old&&old!==ref)add(file,'同名文件指向不同原文');
  locations.set(file,ref);files.add(ref);
  if(!/^[a-f0-9]{64}$/.test(row.legacy_sha256||''))add(file,'旧版摘要格式无效');
  const stock=read(stockPath);
  if(stock===null||!stock.trim()){add(file,'内置原文缺失、为空、超限或编码无效');continue;}
  let text=stock;
  if(profileDir&&!row.read_only&&!file.startsWith('Matrix/默认/')){
   for(const relative of [ref,'Prompt/'+file]){
    const local=path.join(profileDir,'Overrides',relative);
    if(!fs.existsSync(local))continue;
    if(!isSafeContainedPath(profileDir,local)){overrides++;text=null;break;}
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
 if(!isSafeContainedPath(profileDir,markerPath))return {available:false,reason:'marker_missing',issues:[],stats:{}};
 const marker=readJsonSafe(markerPath);
 if(!marker?.config)return {available:false,reason:'marker_missing',issues:[],stats:{}};
 if(typeof marker.config!=='string'||marker.config!=='Config/config.json')return {available:false,reason:'invalid_marker_config',issues:[],stats:{}};
 const cfgPath=path.join(profileDir,marker.config);
 if(!isSafeContainedPath(profileDir,cfgPath)){
  return {available:false,reason:'invalid_marker_config',issues:[],stats:{}};
 }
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

const HOST_TELEMETRY_NODE_BY_CATEGORY=Object.freeze({
 storage:'core.storage',
 network:'core.provider',
 resource:'hub.desktop-host',
});

function compactDoctorTelemetry(raw){
 if(!raw||typeof raw!=='object')return null;
 const req=raw.requests;
 const host=raw.host;
 return {
  state:raw.state||'unknown',
  observed_at:raw.observedAt||null,
  requests:req?{
   freshness:req.freshness||'unavailable',
   state:req.state||'unknown',
   sample_count:req.sampleCount||0,
   latest_at:req.latestAt||null,
   outcomes:{
    succeeded:req.outcomes?.succeeded||0,
    retried:req.outcomes?.retried||0,
    stream_error:req.outcomes?.stream_error||0,
    cancelled:req.outcomes?.cancelled||0,
    failed:req.outcomes?.failed||0,
    unknown:req.outcomes?.unknown||0,
   },
   usage:{
    reported_count:req.usage?.reportedCount||0,
    estimated_count:req.usage?.estimatedCount||0,
    unknown_count:req.usage?.unknownCount||0,
    reported_input:req.usage?.reported?.input??null,
    reported_output:req.usage?.reported?.output??null,
    estimated_input:req.usage?.estimated?.input??null,
    estimated_output:req.usage?.estimated?.output??null,
    cache_rate:req.usage?.reported?.cacheRate??null,
   },
   ttft_first_byte_p50_ms:req.ttft?.firstByteMs?.p50??null,
   ttft_first_event_p50_ms:req.ttft?.firstEventMs?.p50??null,
   retry_attempts:req.retries?.attempts||0,
   error_categories:req.errors?.byCategory||{},
   http_statuses:req.errors?.httpStatuses||{},
  }:null,
  host:host?{
   freshness:host.freshness||'unavailable',
   state:host.state||'unknown',
   sampled_at:host.sampledAt||null,
   cpu_percent:host.resources?.cpuPercent??null,
   memory_used_percent:host.resources?.memoryUsedPercent??null,
   disk_used_percent:host.storage?.diskUsedPercent??null,
   disk_available_bytes:host.storage?.diskAvailableBytes??null,
   external_interfaces:host.network?.externalInterfaces??null,
   anomaly_codes:(host.anomalies||[]).map(a=>a.code),
  }:null,
  correlations:(raw.correlations||[]).map(c=>({
   code:c.code,
   inferred:true,
   basis:'cross_signal',
   severity:c.severity||'advisory',
   node_ids:Array.isArray(c.nodeIds)?c.nodeIds:[],
   detail:c.detail||'',
  })),
 };
}

function hostAnomalyHeadline(anomaly,host){
 const label=anomaly?.detail||'宿主资源异常';
 if(anomaly?.category==='storage'&&typeof host?.storage?.diskUsedPercent==='number'){
  return `${label}（已用 ${host.storage.diskUsedPercent}%）`;
 }
 if((anomaly?.code==='memory_critical'||anomaly?.code==='memory_high')&&typeof host?.resources?.memoryUsedPercent==='number'){
  return `${label}（已用 ${host.resources.memoryUsedPercent}%）`;
 }
 if(anomaly?.code==='cpu_high'&&typeof host?.resources?.cpuPercent==='number'){
  return `${label}（${host.resources.cpuPercent}%）`;
 }
 return label;
}

export function formatDoctorView(diagnosis,{view='summary',buildGap=null}={}){
 const v=['summary','alerts','config','blindspots','hygiene'].includes(view)?view:'summary';
 const logs=diagnosis?.logs;
 const cfg=diagnosis?.config;
 const spots=diagnosis?.blindSpots;
 const tel=diagnosis?.telemetry;
 const freshReqFaults=tel?.requests?.freshness==='fresh'
  ?((tel.requests.outcomes?.failed||0)+(tel.requests.outcomes?.stream_error||0)):0;
 const freshHostAnomalies=tel?.host?.freshness==='fresh'
  ?(tel.host.anomaly_codes?.length||0):0;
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
  telemetry_request_failures:freshReqFaults,
  telemetry_host_anomalies:freshHostAnomalies,
  telemetry_correlations:tel?.correlations?.length||0,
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
  while(Buffer.byteLength(JSON.stringify(out),'utf8')>4096&&out.mature_blindspot_sample.length>0){
   out.mature_blindspot_sample.pop();
  }
  while(Buffer.byteLength(JSON.stringify(out),'utf8')>4096&&out.top_alerts.length>0){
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
   telemetry:diagnosis?.telemetry||null,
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

// Only accept actions and status codes emitted by the desktop IPC diagnostic.
// Old records contain neither. Keep the missing dimensions explicit.
export function roomHttpFault(row,now,at=Date.parse(row.currentLastAt)){
 if(row.nodeId!=='contacts.groups'||row.phase!=='ipc-error')return null;
 const m=/^growthRoom:cloud_http(?::(availability|agenda|directory|presence|room|avatar|discuss|announce|feedback|inbox|profile|vote|unknown)(?::([45]\d\d))?)?$/.exec(row.detail);
 if(!m)return null;
 return {action:m[1]||'unknown',http:m[2]?Number(m[2]):null,at:at>0&&at<=now?at:null};
}

export function diagnoseRuntimeHealth({profileDir,graph,consoleErrors=[],coreErrors=[],coreErrorPage,recentDays=7,projectRoot=repository,now,builtAt,runningBuiltAt,activeHost}={}){
 const clockMs=Number.isFinite(now)?now:Date.now();
 const prompts=inspectPromptResources(path.join(projectRoot,'核心/OS'),profileDir);
 const built=builtAt!==undefined?builtAt:Date.parse(readJsonSafe(path.join(projectRoot,'Aieyra OS.exe.build.json'))?.build?.built_at||'');
 // Keep report IDs internal. Doctor JSON must never publish them.
 const reportStates=new Map();
 const logs=profileDir?inspectRuntimeLogs(profileDir,{now:clockMs,recentDays,builtAt:built,reportStates,runningBuiltAt,activeHost}):null;
 const config=profileDir?inspectConfigHealth(profileDir):null;
 const blindSpots=graph?analyzeBlindSpots(graph):null;
 let rawTelemetry=null;
 if(profileDir){
  try{rawTelemetry=readCenterTelemetry(profileDir,{force:true,now:clockMs});}catch{rawTelemetry=null;}
 }
 const telemetry=compactDoctorTelemetry(rawTelemetry);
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
  const preBuild=Number.isFinite(c.priorCount)&&c.priorCount>0&&c.currentCount===0?' · 早于当前构建':'';
  topAlerts.push({severity:'critical',source:'Logs/reports/os',nodeId:c.nodeId,count:c.count,message:`${c.headline}（未关闭 ${c.count} 条 / 未读 ${c.unread} 条${preBuild}）`});
 }
 for(const e of consoleErrors||[]){
  const step=e.kind==='ipc.error'&&conversationDiagnostics.conversationStep(e.method,e.level,e.action);
  const ipcOwner=e.kind==='ipc.error'?attributeIpcMethod(e.method,step):null;
  const pageKey=String(e.page||e.surface||'').trim().toLowerCase();
  const pageNode=Object.hasOwn(CONSOLE_PAGE_OWNERS,pageKey)?CONSOLE_PAGE_OWNERS[pageKey]:'';
  const msgOwner=e.kind!=='ipc.error'&&!pageNode&&e.message?attributeErrorNode(e.message,''):null;
  const nodeId=e.kind==='ipc.error'
   ?(ipcOwner?.nodeId||'desktop.ipc')
   :(pageNode||(msgOwner&&msgOwner.nodeId!=='runtime.immune'?msgOwner.nodeId:'desktop.shell'));
  addNode(nodeId,e.kind||'console.error',1);
  const rawMsg=`${e.page||e.surface||e.contents_id||'renderer'} ${e.kind||'error'} (${e.method||e.level||'error'}${step?':'+step.action:''}${e.line?':'+e.line:''})`;
  topAlerts.push({severity:'critical',source:'desktop_journal',nodeId,count:1,message:scrubText(rawMsg,140)});
 }
 // readSystemErrorPage intentionally strips identifiers. Match exact IDs
 // first when available, then consume at most the unread disk count per
 // category. A read, dismissed or unrelated report cannot mask a live row.
 const diskUnread=new Map();
 for(const r of coreErrors||[])if(r?.id&&reportStates.has(r.id))reportStates.set(r.id,null);
 for(const category of reportStates.values())if(category)diskUnread.set(category,(diskUnread.get(category)||0)+1);
 let coreUnreadCount=0;
 for(const r of coreErrors||[]){
  if(r?.read!==false)continue;
  const rid=typeof r.id==='string'&&r.id?r.id:'';
  if(rid){
   if(reportStates.has(rid))continue;
   reportStates.set(rid,null);
  }else if(diskUnread.get(r.category)>0){
   diskUnread.set(r.category,diskUnread.get(r.category)-1);
   continue;
  }
  coreUnreadCount++;
  const owner=attributeErrorNode(r.text||r.title||'',r.category||'');
  addNode(owner.nodeId,'core_system_error',1);
  topAlerts.push({severity:'critical',source:'core_rpc',nodeId:owner.nodeId,count:1,message:scrubText(r.text||r.title||'Core 系统错误',120)});
 }
 for(const r of logs?.revisionIssues||[]){
  addNode(r.nodeId,'center_revision',1);
  topAlerts.push({severity:'critical',source:'center/revisions',nodeId:r.nodeId,count:1,message:`配置写入事务异常 (${r.source}: ${r.state})`});
 }
 // Keep pre-build incidents in the report. A new build by itself provides
 // no proof of resolution and never closes a user-facing system notice.
 let priorHostErrors=0,cancelledHostErrors=0;
 for(const h of logs?.hostErrors||[]){
  const operation=h.phase==='ipc-error'&&h.detail==='conversation:Error'
   ?(h.action?' · 操作 '+h.action:' · 未记录具体操作'):'';
  const prior=Number.isFinite(h.priorCount)?h.priorCount:(Date.parse(h.lastAt)<built?h.count:0);
  const current=Number.isFinite(h.currentCount)?h.currentCount:Math.max(0,h.count-prior);
  if(prior>0){
   priorHostErrors+=prior;
   topAlerts.push({severity:'advisory',source:'os-dock.log',nodeId:h.nodeId,count:prior,
    message:'早于磁盘构建的宿主记录 '+h.phase+' · '+h.detail+operation+'，最近一次 '+(h.priorLastAt||h.lastAt)});
  }
  if(current>0){
   if(h.benignCancel){
    cancelledHostErrors+=current;
    topAlerts.push({severity:'advisory',source:'os-dock.log',nodeId:h.nodeId,count:current,
     message:`宿主取消记录 ${h.phase}${h.detail?' · '+h.detail:''} (${current} 次，属账号切换或主动中断)`});
   }else{
    addNode(h.nodeId,'os_dock_log',current);
    const roomHttp=roomHttpFault(h,clockMs);
    topAlerts.push({severity:'critical',source:'os-dock.log',nodeId:h.nodeId,count:current,...(roomHttp?{roomHttp}:{}),
     ...(h.beforeHostCount?{beforeHostCount:h.beforeHostCount}:{}),
     message:`宿主异常 ${h.phase}${h.detail?' · '+h.detail:''}${operation} (${current} 次)`});
   }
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
   if(f.cancelled){
    topAlerts.push({severity:'advisory',source:'Logs/reports/os/failures',nodeId:f.nodeId,count:f.recent,message:`近7天任务取消转储：${f.headline}（${f.recent} 次，属主动取消）`});
   }else{
    addNode(f.nodeId,'failure_dump',f.recent);
    topAlerts.push({severity:'warning',source:'Logs/reports/os/failures',nodeId:f.nodeId,count:f.recent,message:`近7天任务失败转储：${f.headline}（${f.recent} 次）`});
   }
  }
 }
 if(logs?.hygiene?.staleMatrixApiWarning||logs?.hygiene?.staleLockWarning||logs?.hygiene?.staleSettingsObservedWarning){
  addNode('core.storage','runtime_hygiene',1);
  topAlerts.push({severity:'advisory',source:'Runtime_hygiene',nodeId:'core.storage',count:1,message:`运行期残留文件累积：matrix-api ${logs.hygiene.matrixApiFiles} 个、os/*.lock ${logs.hygiene.osLockFiles} 个、settings-observed ${logs.hygiene.settingsObservedFiles} 个`});
 }
 // Measured telemetry fusion: fresh host anomalies and active unrecovered Core request faults.
 // Stale, future-dated or empty telemetry never escalates severity or fabricates healthy claims,
 // and cross-signal inferred correlations never inflate measured incident or warning counts.
 let telemetryCriticalCount=0;
 let telemetryWarningCount=0;
 let telemetryReqHardFaults=0;
 let telemetryHostAnomalyCount=0;
 const freshHost=rawTelemetry?.host?.freshness==='fresh'?rawTelemetry.host:null;
 if(freshHost){
  for(const anomaly of freshHost.anomalies||[]){
   const nodeId=HOST_TELEMETRY_NODE_BY_CATEGORY[anomaly.category]||'hub.desktop-host';
   const message=hostAnomalyHeadline(anomaly,freshHost);
   telemetryHostAnomalyCount++;
   if(anomaly.severity==='critical'){
    telemetryCriticalCount++;
    addNode(nodeId,'center_telemetry_host',1);
    topAlerts.push({severity:'critical',source:'center/telemetry.json',nodeId,count:1,message});
   }else if(anomaly.severity==='warning'){
    telemetryWarningCount++;
    addNode(nodeId,'center_telemetry_host',1);
    topAlerts.push({severity:'warning',source:'center/telemetry.json',nodeId,count:1,message});
   }else{
    topAlerts.push({severity:'advisory',source:'center/telemetry.json',nodeId,count:1,message});
   }
  }
 }
 const freshReq=rawTelemetry?.requests?.freshness==='fresh'?rawTelemetry.requests:null;
 if(freshReq){
  const failed=freshReq.outcomes?.failed||0;
  const streamErr=freshReq.outcomes?.stream_error||0;
  const retried=freshReq.outcomes?.retried||0;
  const hardFaults=failed+streamErr;
  const latestOutcome=freshReq.latest?.outcome||'unknown';
  telemetryReqHardFaults=hardFaults;
  const statusList=Object.keys(freshReq.errors?.httpStatuses||{}).filter(s=>/^\d{3}$/.test(s)).slice(0,3);
  const statusSuffix=statusList.length?` · HTTP ${statusList.join('/')}`:'';
  if(freshReq.state==='fail'&&hardFaults>0){
   const detailParts=[failed?`失败 ${failed}`:'',streamErr?`断流 ${streamErr}`:''].filter(Boolean).join(' / ');
   const ongoingOutage=hardFaults>=3&&latestOutcome!=='succeeded';
   addNode('core.provider','core_usage_ledger',hardFaults);
   if(ongoingOutage){
    telemetryCriticalCount++;
    topAlerts.push({severity:'critical',source:'usage.jsonl',nodeId:'core.provider',count:hardFaults,
     message:`模型请求持续异常（${detailParts}${statusSuffix}）`});
   }else{
    telemetryWarningCount++;
    topAlerts.push({severity:'warning',source:'usage.jsonl',nodeId:'core.provider',count:hardFaults,
     message:`近窗模型请求异常（${detailParts}${statusSuffix}）`});
   }
  }else if(freshReq.state==='watch'){
   if(hardFaults>0){
    topAlerts.push({severity:'advisory',source:'usage.jsonl',nodeId:'core.provider',count:hardFaults,
     message:`近窗曾有模型请求异常（${hardFaults} 次），近期已连续恢复`});
   }else if(retried>0&&latestOutcome==='retried'){
    telemetryWarningCount++;
    addNode('core.provider','core_usage_ledger',retried);
    topAlerts.push({severity:'warning',source:'usage.jsonl',nodeId:'core.provider',count:retried,
     message:`模型请求持续重传（${retried} 次）`});
   }else if(retried>0){
    topAlerts.push({severity:'advisory',source:'usage.jsonl',nodeId:'core.provider',count:retried,
     message:`近窗发生模型请求重传（${retried} 次），后续已恢复`});
   }
  }
 }
 if(blindSpots?.matureZeroCheckCount>0){
  const sampleIds=blindSpots.matureZeroCheck.slice(0,3).map(n=>n.id).join(' / ');
  topAlerts.push({severity:'advisory',source:'coverage_blindspot',nodeId:'hub.audit',count:blindSpots.matureZeroCheckCount,message:`已开发运行区有 ${blindSpots.matureZeroCheckCount} 个节点尚无自动化 AI-CHECK 覆盖（含 ${sampleIds} 等）`});
 }

 const activeHostErrors=Math.max(0,(logs?.hostErrorCount||0)-priorHostErrors-cancelledHostErrors);
 const criticalCount=
  (logs?.activeSystemErrors||0)+
  coreUnreadCount+
  (consoleErrors?.length||0)+
  (logs?.revisionIssues?.length||0)+
  activeHostErrors+prompts.issues.length+
  (config?.stats?.errorIssues||0)+
  telemetryCriticalCount;
 const warningCount=
  Number(coreErrorPage===null)+
  (logs?.recentFailureDumps||0)+
  (config?.stats?.warningIssues||0)+
  telemetryWarningCount;
 const severity=criticalCount>0?'critical':warningCount>0?'degraded':'healthy';
 const parts=[];
 if(logs?.activeSystemErrors)parts.push(`活跃系统报错 ${logs.activeSystemErrors} 条（未读 ${logs.unreadSystemErrors}）`);
 if(logs?.revisionIssues?.length)parts.push('配置写入事务异常 '+logs.revisionIssues.length+' 条');
 if(coreErrorPage===null)parts.push('在线系统报错明细暂不可用');
 if(coreUnreadCount)parts.push(`在线未读系统报错 ${coreUnreadCount} 条`);
 if(consoleErrors?.length)parts.push(`渲染/IPC 错误 ${consoleErrors.length} 条`);
 if(prompts.issues.length)parts.push('提示词目录异常 '+prompts.issues.length+' 项');
 if(activeHostErrors)parts.push('宿主异常 '+activeHostErrors+' 次');
 if(cancelledHostErrors)parts.push('宿主取消记录 '+cancelledHostErrors+' 次');
 if(priorHostErrors)parts.push('磁盘构建前宿主记录 '+priorHostErrors+' 次');
 if(config?.stats?.errorIssues||config?.stats?.warningIssues)parts.push(`配置异常 ${(config.stats.errorIssues||0)+(config.stats.warningIssues||0)} 项`);
 if(logs?.recentFailureDumps)parts.push(`近7天失败转储 ${logs.recentFailureDumps} 份`);
 if(logs?.cancelledFailureDumps)parts.push(`近7天取消转储 ${logs.cancelledFailureDumps} 份`);
 if(telemetryHostAnomalyCount)parts.push(`宿主资源异常 ${telemetryHostAnomalyCount} 项`);
 if(telemetryReqHardFaults&&freshReq?.state==='fail')parts.push(`模型请求异常 ${telemetryReqHardFaults} 次`);
 if(blindSpots?.matureZeroCheckCount)parts.push(`成熟区0检查盲区 ${blindSpots.matureZeroCheckCount} 个`);

 return {
  schema:'aieyra.hub.runtime-health/1',
  observedAt:new Date(clockMs).toISOString(),
  severity,
  incidents:criticalCount,
  warnings:warningCount,
  summary:parts.length?parts.join(' · '):'运行日志、配置完整性与宿主状态未见异常',
  byNode,
  topAlerts:topAlerts.sort((a,b)=>['critical','warning','advisory'].indexOf(a.severity)-['critical','warning','advisory'].indexOf(b.severity)).slice(0,16),
  ...(coreErrorPage!==undefined?{coreErrorPage:coreErrorPage&&{
   count:coreErrorPage.count,unread:coreErrorPage.unread,hasMore:coreErrorPage.hasMore,
  }}:{}),
  logs,
  config,
  prompts,priorHostErrors,cancelledHostErrors,cancelledFailureDumps:logs?.cancelledFailureDumps||0,
  blindSpots,
  telemetry,
 };
}
