// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Program/runtime/AGENTS.md | ring 1
// Chains: program
// Regions: crypto; digest; modes; checkCancelled; filename; descriptor; createProgramRuntime
// Impact: python -B scripts/code-atlas.py show Program/runtime/desktop.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Sandboxed program windows. Installation, identity and grants belong to Core.
const crypto=require('node:crypto'),path=require('node:path'),fs=require('node:fs'),net=require('node:net'),dns=require('node:dns');
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
const modes=new Set(['observed','collaborative','human']);
const MIME_TYPES=Object.assign(Object.create(null),{html:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',json:'application/json',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',woff2:'font/woff2',txt:'text/plain'});
const cspOriginHost=/^(?:\[[0-9a-fA-F:]+\]|[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*)$/;
function isBlockedNetworkHost(rawHost){
 let host=String(rawHost||'').trim().toLowerCase().replace(/\.$/,'');
 if(host.startsWith('[')&&host.endsWith(']'))host=host.slice(1,-1);
 if(!host||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host.endsWith('.internal')||host.includes('%'))return true;
 const family=net.isIP(host);
 if(family===4){
  const parts=host.split('.').map(Number);
  if(parts.length!==4||parts.some(n=>!Number.isInteger(n)||n<0||n>255))return true;
  const [a,b,c]=parts;
  return a===0||a===10||a===127||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===0&&(c===0||c===2))||(a===192&&b===168)||(a===198&&(b===18||b===19))||(a===198&&b===51&&c===100)||(a===203&&b===0&&c===113)||a>=224;
 }
 if(family===6){
  let s=host;
  const lastColon=s.lastIndexOf(':');
  if(lastColon>=0&&s.slice(lastColon+1).includes('.')){
   const v4=s.slice(lastColon+1).split('.').map(Number);
   if(v4.length!==4||v4.some(n=>!Number.isInteger(n)||n<0||n>255))return true;
   s=s.slice(0,lastColon+1)+((v4[0]<<8)|v4[1]).toString(16)+':'+((v4[2]<<8)|v4[3]).toString(16);
  }
  const halves=s.split('::');
  if(halves.length>2)return true;
  const left=halves[0]?halves[0].split(':'):[],right=halves.length===2&&halves[1]?halves[1].split(':'):[];
  const missing=8-left.length-right.length;
  if(halves.length===1?missing!==0:missing<1)return true;
  const groups=[...left,...Array(Math.max(0,missing)).fill('0'),...right].map(g=>parseInt(g,16));
  if(groups.length!==8||groups.some(g=>!Number.isInteger(g)||g<0||g>0xffff))return true;
  const g0=groups[0],g1=groups[1];
  if((g0&0xe000)!==0x2000)return true;
  if(g0===0x2001&&(g1===0x0000||g1===0x0db8||g1===0x0002||(g1>=0x0010&&g1<=0x002f)))return true;
  if(g0===0x2002)return true;
  return false;
 }
 return false;
}
function assertNoSymlinkAncestors(target){
 if(typeof target!=='string'||!target||/[\x00-\x1f\x7f]/.test(target)||/^(?:[\\/]{2}|\\\?\?\\)/.test(target)||/(?:^|[\\/])\.\.(?:$|[\\/])/.test(target))throw Error('程序资料路径无效');
 for(let file=path.resolve(target);;file=path.dirname(file)){
  try{if(fs.lstatSync(file,{bigint:true}).isSymbolicLink())throw Error('程序资料路径不能经过链接');}
  catch(err){if(err?.code!=='ENOENT')throw err;}
  if(path.dirname(file)===file)break;
 }
}
function validateNetworkOrigins(list){
 if(!list)return [];
 if(!Array.isArray(list)||list.length>128)throw Error('程序网络权限列表无效');
 return list.map(entry=>{
  if(typeof entry!=='string'||!entry||/[;,'" \x00-\x1f\x7f]/.test(entry))throw Error('程序网络来源包含非法字符');
  let u;
  try{u=new URL(entry);}catch{throw Error('程序网络来源无效');}
  if(u.protocol!=='https:'||u.origin!==entry||!u.hostname||u.hostname.includes('*')||!cspOriginHost.test(u.hostname)||isBlockedNetworkHost(u.hostname))throw Error('程序网络来源须为公开严格 HTTPS Origin');
  return u.origin;
 });
}
function checkCancelled(signal){if(signal?.aborted)throw Object.assign(Error('程序操作在执行前已取消。'),{code:'CANCELLED'});}
function filename(value){
 if(typeof value!=='string'||!value||value.length>240||/[\\:<>"|?*\x00-\x1f\x7f]/.test(value)||value.split('/').some(p=>!p||p==='.'||p==='..'||/[. ]$/.test(p)||/^(con|conin\$|conout\$|prn|aux|nul|com[0-9]|lpt[0-9])(?:\s*\.|\s*$)/i.test(p)))throw Error('程序文件路径无效');
 return value;
}
function descriptor(manifest,files){
 const entryKey=manifest?.entrypoints?.program;
 const rawProgram=files&&typeof files==='object'&&typeof entryKey==='string'&&Object.hasOwn(files,entryKey)?files[entryKey]:null;
 const p=JSON.parse(rawProgram?.toString('utf8')||'null');
 const process=p?.desktop?.native&&p.desktop.navigation?.host==='process';
 if(p?.schema!=='aieyra.program/1'||!modes.has(p.mode)||!p.desktop||!filename(p.desktop.entry).endsWith(process?'.mjs':'.html')||!Object.hasOwn(files,p.desktop.entry))throw Error('程序需要有效的使用模式与桌面入口');
 if(!Array.isArray(p.operations)||p.operations.length>64||p.operations.some(x=>!x||!/^[a-z][a-z0-9_.-]{0,63}$/.test(x.id)||typeof x.description!=='string'||!x.description.trim()||x.description.length>2048||x.id==='snapshot'))throw Error('程序操作契约无效');
 if(new Set(p.operations.map(x=>x.id)).size!==p.operations.length||p.mode==='human'&&p.operations.length)throw Error('程序操作模式不匹配');
 if(p.mode!=='human'&&!p.operations.length)throw Error('AI 可用程序需要声明操作');
 if(p.desktop.native&&(!/^[a-z][a-z0-9_-]{0,47}$/.test(p.desktop.native)||!p.desktop.navigation))throw Error('原生程序适配声明无效');
 if(!p.desktop.native&&p.desktop.navigation)throw Error('原生导航缺少适配器');
 if(p.desktop.navigation&&!['surface','browser','process'].includes(p.desktop.navigation.host))throw Error('原生程序宿主类型无效');
 return p;
}
async function verifyAllowedNetworkRequest(rawUrl,programOrigin,allowedOrigins,lookup){
 const raw=String(rawUrl||'');
 if(!raw||raw==='about:blank'||/^data:|^blob:/i.test(raw))return true;
 if(raw.startsWith(programOrigin))return true;
 let u;
 try{u=new URL(raw);}catch{return false;}
 if(u.protocol!=='https:'||!allowedOrigins.has(u.origin)||!u.hostname||isBlockedNetworkHost(u.hostname))return false;
 const bareHost=u.hostname.startsWith('[')&&u.hostname.endsWith(']')?u.hostname.slice(1,-1):u.hostname;
 if(net.isIP(bareHost))return !isBlockedNetworkHost(bareHost);
 try{
  const records=await lookup(bareHost,{all:true,verbatim:true});
  return Array.isArray(records)&&records.length>0&&records.every(r=>r&&typeof r.address==='string'&&!isBlockedNetworkHost(r.address));
 }catch{return false;}
}
function createProgramRuntime({BrowserWindow,programWindow,session,storageRoot,legacyStorageRoot,offscreen=false,lookup=dns.promises.lookup}={}){
 const windows=new Map();let closed=false;
 const isOpen=id=>{const row=windows.get(id);return !!row&&!row.window.isDestroyed();};
 function current(row){if(closed||row.closing||windows.get(row.id)!==row||row.window.isDestroyed())throw Error('程序窗口已关闭或状态已变化');}
 function release(row){row.cancel();row.releaseDownload?.();row.releaseWebRequest?.();if(windows.get(row.id)===row)windows.delete(row.id);}
 function destroy(row){row.closing=true;row.cancel();if(!row.window.isDestroyed())row.window.destroy?row.window.destroy():row.window.close();release(row);}
 async function open(p,{signal}={}){
  if(closed)throw Error('程序运行时已关闭');
  checkCancelled(signal);
  if(!/^[a-z][a-z0-9_-]*(?:\.[a-z][a-z0-9_-]*)+$/.test(p.id))throw Error('程序身份无效');
  const networkOrigins=validateNetworkOrigins(p.network);
  const old=windows.get(p.id);
  if(isOpen(p.id)){if(old.digest!==p.digest)throw Error('程序版本已变化，请先关闭旧窗口');await old.ready;current(old);checkCancelled(signal);if(!offscreen)old.window.show();return {ok:true,reused:true};}
  // The OS host uses a disposable userData directory. A persistent partition
  // inside that directory still disappears on exit: own program data separately.
  let owned=storageRoot&&path.join(storageRoot,digest(p.id));
  const legacy=legacyStorageRoot&&path.join(legacyStorageRoot,digest(p.id));
  if(legacy&&fs.existsSync(legacy)){
   if(owned&&fs.existsSync(owned)&&path.resolve(owned)!==path.resolve(legacy))throw Error('程序新旧资料目录同时存在，请先核对迁移；没有覆盖任何资料');
   assertNoSymlinkAncestors(legacy);
   owned=legacy;
  }else if(owned){
   assertNoSymlinkAncestors(owned);
  }
  const storage=owned&&session?.fromPath?{session:session.fromPath(owned)}:{partition:'resource-'+digest(p.id)};
  const prefs={sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,...storage};
  const options={title:p.name,width:1100,height:760,show:false,webPreferences:prefs};
  const window=programWindow?programWindow(options):new BrowserWindow(options);
  let cancel;const cancelled=new Promise((_,reject)=>{cancel=()=>reject(Error('程序窗口已关闭或状态已变化'));});
  const invoking=new Set();
  const row={id:p.id,window,digest:p.digest,mode:p.mode||'human',operations:p.operations||[],invoking,closing:false,
   cancel(){cancel();for(const reject of invoking)reject(Error('程序窗口已关闭或状态已变化'));invoking.clear();}};
  windows.set(p.id,row);window.on('closed',()=>release(row));
  const origin='aieyra-resource://'+p.id+'/';
  // All initialization belongs to this row, including protocol registration.
  // Closing cancels admission immediately; delayed work must recheck ownership.
  const preparing=Promise.resolve().then(async()=>{
   current(row);
   const protocol=window.webContents.session.protocol;
   const handled=await protocol.isProtocolHandled('aieyra-resource');current(row);
   if(handled){await protocol.unhandle('aieyra-resource');current(row);}
   protocol.handle('aieyra-resource',request=>{
    try{
     const u=new URL(request.url);if(u.host!==p.id||request.method!=='GET')return new Response('',{status:403});
     const name=filename(decodeURIComponent(u.pathname.slice(1)));if(!Object.hasOwn(p.files,name))return new Response('',{status:404});
     const ext=name.includes('.')?name.split('.').pop().toLowerCase():'';
     const mime=MIME_TYPES[ext]||'application/octet-stream';
     return new Response(p.files[name],{headers:{'content-type':mime,'content-security-policy':"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'"+(networkOrigins.length?' '+networkOrigins.join(' '):'')+"; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'",'x-content-type-options':'nosniff'}});
    }catch{return new Response('',{status:400});}
   });
   if(p.mode==='observed'){window.webContents.on('before-input-event',event=>event.preventDefault());window.webContents.on('before-mouse-event',event=>event.preventDefault());}
   window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   const guardNav=(e,url)=>{const target=typeof url==='string'?url:e?.url;if(typeof target!=='string'||!target.startsWith(origin))e.preventDefault();};
   window.webContents.on('will-navigate',guardNav);
   window.webContents.on('will-redirect',guardNav);
   window.webContents.on('will-frame-navigate',guardNav);
   window.webContents.on('will-attach-webview',event=>event.preventDefault());
   window.webContents.session.setPermissionRequestHandler((_w,_p,reply)=>reply(false));
   window.webContents.session.setPermissionCheckHandler(()=>false);
   const programSession=window.webContents.session,denyDownload=event=>event.preventDefault();
   row.releaseDownload=()=>programSession.removeListener?.('will-download',denyDownload);
   programSession.on?.('will-download',denyDownload);
   const allowedOriginSet=new Set(networkOrigins);
   if(typeof programSession.webRequest?.onBeforeRequest==='function'){
    programSession.webRequest.onBeforeRequest((details,callback)=>{
     verifyAllowedNetworkRequest(details?.url,origin,allowedOriginSet,lookup).then(ok=>callback({cancel:!ok}),()=>callback({cancel:true}));
    });
    row.releaseWebRequest=()=>{try{programSession.webRequest.onBeforeRequest(null);}catch{}};
   }
   current(row);await window.loadURL(origin+filename(p.entry));current(row);
   if(!offscreen)window.show();
  });
  row.ready=Promise.race([preparing,cancelled]).catch(error=>{
   try{destroy(row);}catch(releaseError){throw new AggregateError([error,releaseError],'程序初始化失败且释放未完成');}
   throw error;
  });
  await row.ready;return {ok:true,opened:true};
 }
 async function invoke(id,operation,args,{expectedDigest,signal}={}){
  checkCancelled(signal);
  const row=windows.get(id);if(!isOpen(id))throw Error('程序尚未打开');
  await row.ready;current(row);checkCancelled(signal);
  if(expectedDigest!==undefined&&row.digest!==expectedDigest)throw Error('程序版本已变化，请先关闭旧窗口并重新打开');
  if(row.mode==='human')throw Error('此程序仅供用户操作');
  if(operation!=='snapshot'&&!row.operations.some(p=>p.id===operation))throw Error('程序没有声明这项操作');
  const input=JSON.stringify({operation,args:args??{}});if(Buffer.byteLength(input)>65536)throw Error('程序输入超过 64 KiB');
  // This executes solely in the unprivileged program page, never in the host.
  // Serialize both arguments and response so page objects cannot cross the API.
  const code=`(async()=>{const p=${input};const api=globalThis.aieyraProgram;if(!api)throw Error('程序未提供 AI 接口');const out=await (p.operation==='snapshot'?api.snapshot():api.invoke(p.operation,p.args));const text=JSON.stringify(out??null);if(text.length>262144)throw Error('程序回执过大');return text;})()`;
  // Once dispatched, aborting the caller cannot undo a page effect. A closed
  // window does invalidate its response, and must not wait out the full timeout.
  let timer,interrupt;try{
   // Remove each completed call's waiter instead of retaining reactions on a
   // single lifetime promise for every snapshot of a long-lived window.
   const interrupted=new Promise((_,reject)=>{interrupt=reject;row.invoking.add(interrupt);});
   const text=await Promise.race([row.window.webContents.executeJavaScript(code),interrupted,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('程序操作未在 15 秒内返回；结果未知，请先读取状态')),15000);timer.unref?.();})]);
   current(row);
   if(typeof text!=='string'||Buffer.byteLength(text,'utf8')>262144)throw Error('程序回执无效或过大');
   return {ok:true,result:JSON.parse(text)};
  }catch(error){return {ok:false,state:'unknown',code:'PROGRAM_RESULT_UNCONFIRMED',error:String(error?.message??error)};}finally{clearTimeout(timer);row.invoking.delete(interrupt);}
 }
 function close(id){const row=windows.get(id);if(row)destroy(row);}
 return {open,invoke,isOpen,close,active:()=>[...windows].map(([id,r])=>({id,digest:r.digest})),shutdown(){closed=true;const errors=[];for(const id of windows.keys()){try{close(id);}catch(error){errors.push(error);}}if(errors.length)throw new AggregateError(errors,'部分程序窗口释放未完成');}};
}
module.exports={createProgramRuntime,descriptor,filename};
