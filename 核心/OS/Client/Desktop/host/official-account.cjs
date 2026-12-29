// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: OFFICIAL; ACCOUNT_HOST; digest; tokenMetadata; officialLog; createOfficialAccount
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/official-account.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Token owns authentication. This module never receives a password and exposes
// only account / Key metadata to the local renderer. Cookies use a dedicated
// Electron partition; remote pages have no preload or local IPC capability.
const OFFICIAL=require('../../../Contracts/official-services.json'),ACCOUNT=OFFICIAL.account,GATEWAY=OFFICIAL.gateway;
const wiredAccountSessions=new WeakSet();
const metadataRetryDelays=[3000,15000,60000];
function retryDelay(response){
 const value=response.headers?.get?.('Retry-After')?.trim();
 if(!value)return 0;
 const delay=/^\d+$/.test(value)?Number(value)*1000:Date.parse(value)-Date.now();
 return Number.isFinite(delay)?Math.max(0,Math.min(86400000,delay)):0;
}
const ACCOUNT_HOST=new URL(ACCOUNT).hostname,SITE_HOST=new URL(OFFICIAL.site).hostname,SESSION_HOSTS=[ACCOUNT_HOST,SITE_HOST],SESSION_DOMAINS=[ACCOUNT_HOST,'.'+ACCOUNT_HOST,'.'+SITE_HOST,SITE_HOST];
const digest=key=>require('node:crypto').createHash('sha256').update(key).digest('hex');
function tokenMetadata(t,now=Date.now()){
 const id=String(t.id||''),expires=Number(t.expired_time||0),remaining=t.remain_quota;
 if(!/^[1-9]\d{0,15}$/.test(id))return null;
 if(t.system_managed===true||t.group==='aieyra-workbench')return {id,name:'Eyra Workbench',managed:true,usable:false,unavailableReason:'系统托管 · 工作台自动使用'};
 const unavailableReason=Number(t.status)===3?'已过期':Number(t.status)===4?'额度不足':Number(t.status)!==1?'云端已停用':expires>0&&expires*1000<=now?'已过期':t.unlimited_quota!==true&&remaining!=null&&!(Number(remaining)>0)?'额度不足':'';
 return {id,name:String(t.name||'API Key').replace(/[\x00-\x1f]/g,' ').slice(0,80),usable:!unavailableReason,unavailableReason};
}
// 设置 · 请求记录（用户 2026-11-02）：账号站消费日志的一行，只留用量、价格与时间；500000 额度 = $1。
function officialLog(r){
 if(!r||typeof r!=='object')return null;
 let other=r.other;if(typeof other==='string')try{other=JSON.parse(other);}catch{other={};}other=other&&typeof other==='object'?other:{};
 const n=v=>typeof v!=='boolean'&&Number.isFinite(Number(v))&&v!==null&&v!==''?Number(v):null,at=n(r.created_at);if(!at||at<=0||Math.abs(at*1000)>8.64e15)return null;
 const clean=v=>String(v||'').replace(/[\x00-\x1f]/g,' ').slice(0,120);
 return {id:String(r.id||''),at:new Date(at*1000).toISOString(),model:clean(r.model_name),token:clean(r.token_name),input:(n(r.prompt_tokens)||0)+(other.claude===true?(n(other.cache_tokens)||0)+(n(other.cache_creation_tokens)||0):0),output:n(r.completion_tokens)||0,cached:n(other.cache_tokens),cache_write:n(other.cache_creation_tokens),cost:n(r.quota)==null?null:n(r.quota)/500000,duration_ms:n(r.use_time)==null?null:n(r.use_time)*1000,stream:r.is_stream===true,request_id:clean(r.request_id)};
}
function createOfficialAccount({BrowserWindow,session,owner,core,community,config,offscreen=false,onChange=()=>{},onWindow=()=>{},openInBrowser}){
 const providers=require('../src/provider-settings.cjs'),store=require('../src/catalog-store.cjs').createStore(config);
 let startupAttempt=0,startupIssue='',passiveUntil=0,passiveRead=null;
 let proof=null,cookieRevision=0,remoteSessionKey=null,verifiedAt='',refreshError='';
 const accountSession=session.fromPartition('persist:aieyra-os-account',{cache:false});
 accountSession.setPermissionRequestHandler((_c,_p,cb)=>cb(false));
 accountSession.setPermissionCheckHandler(()=>false);
 if(!wiredAccountSessions.has(accountSession)){
  wiredAccountSessions.add(accountSession);
  accountSession.on?.('will-download',event=>event.preventDefault());
 }
 let keyMasks={},keysTask=null,keysTaskMode=null,keysAt=0,keysSyncedAt='',keysNotice='',catalogueError='';
 let portal=null,loginOpener=null,user=null,epoch=0,refreshing=null,loggingOut=null,portalClosedByCode=false,tokens=[],selected=null,refreshTimer=null,closed=false,connecting=false,selectionRevision=0,restoring=false;
 const cfg=require('../src/config.cjs'),human=require('../src/user-connections.cjs');
 const savedAccount=()=>config?cfg.load(config).settings.official_account||{}:{};
 const clearAccount=()=>{if(config)human.persist(config,human.disconnectOfficialAccount);};
 // Release the old binding before connect() binds the next account. Network logout may finish later.
 let communityTask=null;
 const logoutCommunity=()=>{communityTask=null;try{void Promise.resolve(community?.logout?.()).catch(()=>{});}catch{}};
 let cleanupPending=false;
 const hasLogin=cookies=>cookies.some(c=>c.name==='session'&&(!c.expirationDate||c.expirationDate>Date.now()/1000));
 let restored=false,restoreTask=null;
 async function restoreLogin(){
  if(restored)return restoreTask;restored=true;if(!config||!accountSession.cookies.get||!accountSession.cookies.set)return;
  const captured=epoch;
  let task;
  task=(async()=>{
   try{
    const existing=await accountSession.cookies.get({url:ACCOUNT});if(hasLogin(existing)||captured!==epoch||closed)return;
    restoring=true;try{const savedCookies=savedAccount().session_cookies;if(Array.isArray(savedCookies))for(const c of savedCookies){
     if(captured!==epoch||closed)return;
     if(!c||typeof c!=='object'||!SESSION_DOMAINS.includes(c.domain)||c.expirationDate&&c.expirationDate<Date.now()/1000)continue;
     const value=Object.fromEntries(['name','value','domain','path','secure','httpOnly','expirationDate','sameSite'].filter(k=>c[k]!==undefined).map(k=>[k,c[k]]));
     await accountSession.cookies.set({...value,url:ACCOUNT});
    }}finally{restoring=false;}
   }catch(err){
    if(restoreTask===task){restored=false;restoreTask=null;}
    throw err;
   }
  })();
  restoreTask=task;
  return restoreTask;
 }
 async function remember({preserveSelection=false}={}){
  if(!config)return;
  const captured=epoch,revision=cookieRevision,identity=user,choice=selected;
  const cookies=accountSession.cookies.get?await accountSession.cookies.get({url:ACCOUNT}):[];
  if(closed||captured!==epoch||revision!==cookieRevision||user!==identity||selected!==choice)return;
  const session_cookies=cookies.filter(c=>SESSION_DOMAINS.includes(c.domain)).slice(0,32).map(c=>Object.fromEntries(['name','value','domain','path','secure','httpOnly','expirationDate','sameSite'].filter(k=>c[k]!==undefined).map(k=>[k,c[k]])));
  const value={user:identity,selected_token_id:choice?.id||'',selected_key_digest:choice?digest(choice.key):'',session_cookies};
  const prior=savedAccount();
  if(preserveSelection&&!choice&&prior.user?.id===identity?.id){
   value.selected_token_id=prior.selected_token_id||'';
   value.selected_key_digest=prior.selected_key_digest||'';
  }
  if(JSON.stringify(value)!==JSON.stringify(prior))human.persist(config,s=>({...s,official_account:value}));
 }
 const controllers=new Set();
 const canvasImages=require('./iris-workbench.cjs').createIrisWorkbench({
  identity:()=>!closed&&user&&verifiedAt?{id:user.id,epoch,version:cookieRevision,tokens}:null,
  connections:()=>config?cfg.load(config).settings.provider_connections||[]:[],
  request,accountSession,controllers
 });
 function invalidate(){
  passiveUntil=0;passiveRead=null;
  clearTimeout(refreshTimer);refreshTimer=null;startupAttempt=0;startupIssue='';
  canvasImages.reset();verifiedAt='';refreshError='';keyMasks={};keysTask=null;keysTaskMode=null;keysAt=0;keysSyncedAt='';keysNotice='';catalogueError='';epoch++;selectionRevision++;remoteSessionKey=null;selected=null;proof=null;tokens=[];for(const c of controllers)c.abort();controllers.clear();
 }
 const publicState=()=>({ok:true,signedIn:!!user,user:user?{id:user.id,name:user.name,username:user.username||'',avatar:user.avatar||'',nickname:user.nickname||'',signature:user.signature||'',email:user.email||'',group:user.group||'',quota:user.quota??null,usedQuota:user.usedQuota??null,requestCount:user.requestCount??null}:null,verifiedAt,refreshError,remoteAccount:user&&remoteSessionKey&&Number.isSafeInteger(Number(user.id))?{userID:Number(user.id),sessionKey:remoteSessionKey}:null,tokens,keyMasks:user?keyMasks:{},keysSyncedAt,keysNotice,selectedTokenId:selected?.id||'',community:community?.status()||null});
 async function request(endpoint,{method='GET',userId=user?.id,origin=ACCOUNT,key,body,deadline=Infinity,timeoutMs=15000}={}){
  if(typeof endpoint!=='string'||!endpoint.startsWith('/')||endpoint.startsWith('//')||/[\x00-\x1f\x7f\\]/.test(endpoint))throw Error('账号请求地址无效');
  const timeout=Math.min(timeoutMs,deadline-Date.now());
  if(timeout<=0)throw Object.assign(Error('账号服务连接超时，请稍后重试'),{code:'ETIMEDOUT'});
  const captured=epoch,c=new AbortController();controllers.add(c);let timedOut=false;const timer=setTimeout(()=>{timedOut=true;c.abort();},timeout);
  try{
   // Some Electron streams do not reject a pending read after abort. Bound
   // both fetch and body consumption, even during a logout or account change.
   const cancelled=new Promise((_,reject)=>c.signal.addEventListener('abort',()=>reject(c.signal.reason),{once:true}));
   const read=async()=>{
    const headers={accept:'application/json'};if(userId&&origin===ACCOUNT)headers['New-Api-User']=userId;if(key)headers.authorization='Bearer '+key;if(body)headers['content-type']='application/json';
    const response=await accountSession.fetch(origin+endpoint,{method,headers,body:body?JSON.stringify(body):undefined,credentials:origin===ACCOUNT?'include':'omit',redirect:'error',signal:c.signal});
    if(!response.ok){
     // Keep account permissions separate from gateway/model credentials.
     // A forbidden request does not prove the saved session is invalid.
     const service=origin===ACCOUNT?'账号服务':'模型服务';
     const reason=response.status===429?service+'请求过于频繁（429）':
      response.status===403?service+'拒绝访问（403）':
      response.status===401?(origin===ACCOUNT?'请重新登录 Aieyra Token':'模型服务验证失败（401）'):
      service+'暂时不可用（'+response.status+'）';
     throw Object.assign(Error(reason),{status:response.status,retryAfterMs:retryDelay(response)});
    }
    if(!response.body)throw Error('账号响应格式不正确，请稍后重试');
    const reader=response.body.getReader(),chunks=[];let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2*1024*1024){void reader.cancel().catch(()=>{});throw Error('账号响应过大');}chunks.push(value);}
    if(captured!==epoch)throw Error('账号已切换，请重试');
    let data;try{data=JSON.parse(Buffer.concat(chunks).toString());}catch{throw Error('账号响应格式不正确，请稍后重试');}if(!data||typeof data!=='object'||Array.isArray(data))throw Error('账号响应格式不正确，请稍后重试');if(data.success===false)throw Error('账号请求未成功，请在账号站检查状态');return data;
   };
   return await Promise.race([read(),cancelled]);
  }catch(err){
   if(err?.name==='AbortError'||/operation was aborted/i.test(String(err?.message||''))){
    if(timedOut)throw Object.assign(Error('账号服务连接超时，请稍后重试'),{code:'ETIMEDOUT'});
    throw Object.assign(Error('账号请求已取消'),{name:'AbortError',aborted:true});
   }
   throw err;
  }finally{clearTimeout(timer);controllers.delete(c);}
 }
 // Exchange the verified identity independently of the Token catalogue. A slow
 // or forbidden catalogue cannot prevent Link, the hub and contacts connecting.
 function startCommunity(){
  if(!community?.connect)return;
  if(communityTask?.pending&&communityTask.id===user.id&&communityTask.revision===cookieRevision)return;
  const task=communityTask={id:user.id,revision:cookieRevision,pending:true};
  task.done=(async()=>{
   try{await community.connect(user,accountSession);return '';}
   catch(e){return String(e.message);}
   finally{task.pending=false;}
  })();
 }
 async function refresh(){
  const state=await refreshAccount(),task=communityTask;
  if(!task||!state.signedIn||state.error||state.refreshError||closed||!verifiedAt||task.id!==user?.id||task.revision!==cookieRevision)return state;
  const communityError=await task.done;
  if(closed||task!==communityTask||task.revision!==cookieRevision||task.id!==user?.id)return publicState();
  const next={...publicState(),communityError};onChange(next);return next;
 }
 // Opening a menu or reconnecting a community view is not a manual account
 // refresh. Share its in-flight observation and honour metadata backoff, but
 // never reuse a snapshot across a cookie revision or account change.
 async function refreshIfNeeded(){
  if(passiveRead)return passiveRead;
  if(!closed&&!loggingOut&&!cleanupPending&&!refreshing&&Date.now()<passiveUntil){
   if(refreshError)return {...publicState(),error:refreshError};
   const task=communityTask;
   if(!task)return publicState();
   const communityError=await task.done;
   const current=publicState();
   return task===communityTask&&!current.community?.signedIn?{...current,communityError}:current;
  }
  const task=refresh();
  passiveRead=task;
  try{return await task;}
  finally{if(passiveRead===task)passiveRead=null;}
 }
 // Catalogue authorization is independent of the authenticated session.
 // Publish an entire page set or keep the last complete set for this owner.
 async function readCatalogue(current){
  const deadline=Date.now()+20000,list=[];
  for(let page=1;page<=50;page++){
   const result=await request('/api/token/?p='+page+'&size=100',{deadline,timeoutMs:20000});
   if(!current())return;
   const rows=result.data?.items??result.data?.tokens??result.data??result.items;
   if(!Array.isArray(rows))throw Error('账号 Key 列表格式不正确');
   list.push(...rows);
   const total=Number(result.data?.total);
   if(Number.isFinite(total)?list.length>=total:rows.length<100)break;
   if(!rows.length||page===50)throw Error('Key 列表未读取完整，请稍后重新同步');
  }
  return [...new Map(list.map(t=>tokenMetadata(t)).filter(Boolean).map(t=>[t.id,t])).values()];
 }
 // Key synchronisation waits for account metadata only.
 async function refreshAccount(){
  if(closed)return publicState();
  if(loggingOut||cleanupPending){
   try{await logout();}catch{return {...publicState(),error:refreshError};}
  }
  if(closed)return publicState();
  if(refreshing)return refreshing;
  clearTimeout(refreshTimer);
  let captured=epoch,verifiedCookies;
  const current=()=>!closed&&captured===epoch&&verifiedCookies===cookieRevision;
  refreshing=(async()=>{
   let verifying=false;
   try{
    startupIssue='';
    await restoreLogin();if(closed||captured!==epoch)return publicState();
    verifiedCookies=cookieRevision;
    if(accountSession.cookies.get){
     const cookies=await accountSession.cookies.get({url:ACCOUNT});
     if(closed||captured!==epoch||verifiedCookies!==cookieRevision)return publicState();
     // Site preferences neither establish a login nor justify a request.
     if(!hasLogin(cookies)){
      startupAttempt=0;
      if(user){invalidate();user=null;logoutCommunity();}
      if(config)clearAccount();
      verifiedAt='';refreshError='';const state=publicState();onChange(state);return state;
     }
    }
    verifying=true;
    const body=await request('/api/aieyra/session',{userId:'',timeoutMs:20000}),identity=body.data,id=String(identity?.id||'');
    if(!current())return publicState();
    if(body.success!==true||identity?.status!==1||!/^[1-9]\d{0,15}$/.test(id))throw Object.assign(Error('请登录 Aieyra Token'),{status:401});
    const self=await request('/api/user/self',{userId:id,timeoutMs:20000});if(self.success!==true||String(self.data?.id)!==id||self.data.status!==1)throw Object.assign(Error('账号身份不一致'),{status:401});
    if(!current())return publicState();
    verifying=false;startupAttempt=0;
    const priorID=user?.id||savedAccount().user?.id;
    if(priorID&&priorID!==id){invalidate();captured=epoch;user=null;logoutCommunity();clearAccount();}
    // 账号菜单只显示用户自己的公开资料：名字、登录名、邮箱、分组、余额、已用与请求次数。
    const clean=v=>String(v||'').replace(/[\x00-\x1f]/g,' ').slice(0,80),num=v=>Number.isFinite(Number(v))&&v!==null&&v!==''?Number(v):null;
    const card=self.data.aieyra_profile||{};
    const avatar=typeof card.avatar==='string'&&card.avatar.length<=360000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(card.avatar)?card.avatar:'';
    user={id,name:clean(self.data.display_name||self.data.username||'Aieyra'),avatar,nickname:clean(card.username),
      signature:typeof card.signature==='string'?card.signature.trim().slice(0,320):'',username:clean(self.data.username),email:clean(self.data.email),group:clean(self.data.group),quota:num(self.data.quota),usedQuota:num(self.data.used_quota),requestCount:num(self.data.request_count)};
    verifiedAt=new Date().toISOString();refreshError='';
    remoteSessionKey ||= require('node:crypto').randomUUID();
    startCommunity();
    try{
     const next=await readCatalogue(current);
     if(!current())return publicState();
     tokens=next;
     if(catalogueError)keysNotice='';
     catalogueError='';
     if(selected&&!tokens.some(t=>t.id===selected.id&&t.usable)){selected=null;proof=null;selectionRevision++;}
    }catch(error){
     if(!current())return publicState();
     const status=Number.isInteger(error.status)?'（'+error.status+'）':'';
     catalogueError=keysNotice='账号已登录，Key 目录暂时无法同步'+status+'，请稍后重试';
    }
    const saved=savedAccount();
    if(!selected&&saved.user?.id===id&&tokens.some(t=>t.id===saved.selected_token_id&&t.usable)&&config){
     const c=human.draft(require('../src/model-pool.cjs').migrate(cfg.load(config).settings),'aieyra');
     if(c?.api_key&&c.base_url===GATEWAY&&saved.selected_key_digest===digest(c.api_key))selected={id:saved.selected_token_id,key:c.api_key,epoch,models:store.get('catalog:'+providers.catalogID(c))?.models||[]};
    }
    if(closed||captured!==epoch)return publicState();
    if(portal&&!portal.isDestroyed()){portalClosedByCode=true;portal.close();portal=null;}
    if(!current())return publicState();
    await remember({preserveSelection:!!catalogueError});if(!current())return publicState();
    passiveUntil=Date.now()+15000;
    const state=publicState();onChange(state);return state;
   }catch(e){
    if(closed||captured!==epoch||(verifiedCookies!==undefined&&verifiedCookies!==cookieRevision))return publicState();
    const expired=verifying&&e.status===401;
    if(expired){invalidate();user=null;logoutCommunity();clearAccount();}
    // A cookie change retires the community binding. Keep verifying the
    // login after a long outage, never retaining the caller's action.
    const transient=['ETIMEDOUT','ECONNRESET','EAI_AGAIN','UND_ERR_CONNECT_TIMEOUT'].includes(e.cause?.code||e.code)||e.status===408||e.status===429||e.status>=500||
      /net::ERR_(CONNECTION|NETWORK|TIMED_OUT|INTERNET|NAME_NOT_RESOLVED)|fetch failed/i.test(e.message||'');
    passiveUntil=Date.now()+30000;
    if(verifying&&transient&&!loggingOut&&!cleanupPending){
     const revision=cookieRevision,delay=Math.max(metadataRetryDelays[startupAttempt],e.retryAfterMs||0);
     passiveUntil=Date.now()+delay;
     startupAttempt=Math.min(startupAttempt+1,metadataRetryDelays.length-1);
     clearTimeout(refreshTimer);
     refreshTimer=setTimeout(()=>{
      if(!closed&&!loggingOut&&!cleanupPending&&epoch===captured&&cookieRevision===revision)void refresh();
     },delay);
     refreshTimer.unref?.();
    }else startupAttempt=0;
    startupIssue=transient?'temporary':expired?'expired':e.status===403?'forbidden':'unavailable';
    refreshError=expired?'':String(e.message);onChange(publicState());return {...publicState(),error:refreshError};
   }finally{
    refreshing=null;
    // A debounced cookie notification may have joined this stale promise while
    // a network read was pending. Verify the latest cookie after it settles.
    if(verifiedCookies!==undefined&&verifiedCookies!==cookieRevision&&captured===epoch)schedule();
   }
  })();return refreshing;
 }
 function schedule(){clearTimeout(refreshTimer);if(!closed&&!restoring&&!loggingOut)refreshTimer=setTimeout(()=>void refresh(),500);}
 const cookiesChanged=(_e,cookie)=>{
  if(restoring||loggingOut||cookie.name!=='session'||!SESSION_HOSTS.includes(String(cookie.domain||'').replace(/^\./,'')))return;
  cookieRevision++;
  passiveRead=null;passiveUntil=0;
  startupAttempt=0;verifiedAt='';
  remoteSessionKey=null;
  logoutCommunity();
  onChange(publicState());
  schedule();
 };
 accountSession.cookies.on('changed',cookiesChanged);
 function login({parent=owner?.(),opener,waitForClose=false}={}){
  if(loggingOut||cleanupPending)return logout().then(()=>login({parent,opener,waitForClose}));
  if(openInBrowser)return openSite('login');
  const opened=window=>waitForClose?new Promise(resolve=>window.once('closed',()=>resolve({ok:true,closed:true}))):{ok:true};
  if(opener)loginOpener=opener;
  if(portal&&!portal.isDestroyed()){
   if(parent&&portal.host.getParentWindow()!==parent)portal.host.setParentWindow(parent);
   if(!offscreen){portal.show();portal.focus();}return opened(portal);
  }
  portal=new (require('./shell-window.cjs').ShellWindow)({electron:require('electron'),parent,theme:config?require('./window-theme.cjs').createWindowTheme(config):null,width:960,height:740,minWidth:500,minHeight:540,title:'登录 Aieyra Token',backgroundColor:'#0b0d0d',offscreen,webPreferences:{session:accountSession,nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
  onWindow(portal);
  const allowed=url=>{try{return new URL(url).origin===ACCOUNT;}catch{return false;}};
  portal.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  for(const event of ['will-navigate','will-redirect'])portal.webContents.on(event,(e,url)=>{if(!allowed(url))e.preventDefault();});
  portal.webContents.on('will-frame-navigate',(details,url)=>{const target=typeof url==='string'?url:details?.url;if(!allowed(target))details.preventDefault();});
  portal.webContents.on('will-attach-webview',event=>event.preventDefault());
  portal.webContents.on('did-navigate',schedule);portal.webContents.on('did-navigate-in-page',schedule);
  const loginWindow=portal;
  let returnFocus=false,returnWindow=null;
  loginWindow.on('close',()=>{
   returnFocus=loginWindow.host.isFocused()||loginWindow.webContents.isFocused();
   returnWindow=loginWindow.host.getParentWindow();
  });
  const escape=(event,input)=>{if(input.type==='keyDown'&&input.key==='Escape'){event.preventDefault();loginWindow.close();}};
  loginWindow.host?.webContents.on('before-input-event',escape);
  loginWindow.webContents.on('before-input-event',escape);
  // The local controls must work even while the remote page is still connecting.
  loginWindow.host.webContents.once('did-finish-load',()=>{if(!loginWindow.isDestroyed()&&!offscreen)loginWindow.show();});
  loginWindow.once('closed',()=>{
   if(portal===loginWindow)portal=null;
   const opener=loginOpener;loginOpener=null;
   if(closed)return;
   if(returnFocus&&returnWindow&&!returnWindow.isDestroyed()&&returnWindow.isVisible()&&!returnWindow.isMinimized()){
    returnWindow.focus();
    setImmediate(()=>{
     if(returnWindow.isDestroyed()||!returnWindow.isFocused()||!opener||opener.isDestroyed())return;
     if(returnWindow.webContents===opener||returnWindow.contentView.children.some(view=>view.webContents===opener&&view.getVisible()))opener.focus();
    });
   }
   const wasProgrammatic=portalClosedByCode;portalClosedByCode=false;
   if(!wasProgrammatic)schedule();
  });
  void portal.loadURL(ACCOUNT+'/sign-in').catch(()=>{if(portal===loginWindow&&!closed)onChange({...publicState(),error:'账号站暂时未连接，请稍后重试'});});return opened(loginWindow);
 }
 async function openSite(page='profile'){
  if(!openInBrowser)return login();
  if(loggingOut||cleanupPending)await logout();
  await restoreLogin();
  const url=page==='home'?OFFICIAL.site:ACCOUNT+(page==='login'?'/sign-in':'/profile/');
  const opened=await openInBrowser({url,profile:'aieyra-account',reuse:true});if(opened?.ok===false)throw Error(opened.error||'账号标签未能打开');return {ok:true};
 }
 async function select(id){
  if(connecting)throw Error('连接正在验证或保存，请稍候');
  const revision=++selectionRevision;proof=null;if(!id){selected=null;await remember();onChange(publicState());return {...publicState(),models:[]};}await refresh();const captured=epoch;
  if(catalogueError)throw Error(catalogueError);
  const token=tokens.find(t=>t.id===String(id)&&t.usable);if(!token||!user)throw Error('请选择账号中可用的 Key');
  const response=await request('/api/token/'+token.id+'/key',{method:'POST'}),raw=String(response.data?.key||response.key||'').trim();
  if(!raw||raw.length<16||raw.length>4096||/[\s\x00-\x1f\x7f]/.test(raw))throw Error('Key 不可用');
  const key=raw.startsWith('sk-')?raw:'sk-'+raw;
  if(captured!==epoch||revision!==selectionRevision)throw Error('账号或 Key 已变化，请重新选择');
  // 和“获取列表”一样补上模型目录的档次与说明（src/model-catalog.cjs）。
  const models=require('../src/model-catalog.cjs').rows({base_url:GATEWAY},store.get('catalog:'+providers.catalogID({base_url:GATEWAY,api_key:key}))?.models||[]);
  selected={id:token.id,key,epoch:captured,models};if(config)human.cache(config,'aieyra',{base_url:GATEWAY,api_key:key});await remember();onChange(publicState());return {...publicState(),models};
 }
 // 设置 · Aieyra API（用户 2026-10-16）：登录后列出全部 Key，每把 Key 单独获取模型。
 // 一次取回可用 Key 的原文写进配置 aieyra_key_drafts（按编号）；渲染层只拿到名称与截断显示。
 async function keys({refresh:force=false,token_id:tokenID=''}={}){
  if(!user)throw Error('请先登录 Aieyra');
  const targetID=tokenID?String(tokenID):'';
  if(targetID&&!/^[1-9]\d{0,15}$/.test(targetID))throw Error('Key 编号无效');
  const ownerID=user.id,ownerEpoch=epoch,ownerRevision=cookieRevision;
  while(keysTask){
   const running=keysTask,mode=keysTaskMode||{full:true,force:false,tokenID:''};
   const sameRequest=(targetID?mode.tokenID===targetID:mode.full)&&(!force||mode.force);
   if(sameRequest){await running;return publicState();}
   if(!force&&targetID&&mode.full){
    await running;
    if(keyMasks[targetID])return publicState();
    continue;
   }
   await running.catch(()=>{});
  }
  if(!force&&!targetID&&Date.now()-keysAt<3000)return publicState();
  const task=Promise.resolve().then(async()=>{try{
   if(force||catalogueError){const r=await refreshAccount();if(r.error||catalogueError)throw Error(r.error||catalogueError);if(!r.signedIn)throw Error('请重新登录 Aieyra');}
   if(!user||user.id!==ownerID||ownerEpoch!==epoch||ownerRevision!==cookieRevision)throw Error('账号已变化，请重新同步');
   const captured=epoch,revision=cookieRevision,identity=user?.id;
   const current=()=>!closed&&captured===epoch&&revision===cookieRevision&&identity===user?.id;
   if(!current())throw Error('账号已变化，请重新同步');
   const saved=config?cfg.load(config).settings:{},old=saved.aieyra_key_drafts||{},drafts={},masks={},at=new Date().toISOString();
   // Keep verified, unchanged drafts outside this batch; removed and unavailable Keys have no credential draft.
   for(const t of tokens.filter(t=>t.usable))if(old[t.id]?.account_id===identity){drafts[t.id]=old[t.id];if(old[t.id].api_key)masks[t.id]=old[t.id].api_key.slice(0,3)+'••••••'+old[t.id].api_key.slice(-4);}
   const usable=tokens.filter(t=>t.usable),bound=new Set((saved.provider_connections||[]).filter(c=>c.token_id).map(c=>c.token_id));
   const batch=targetID?usable.filter(t=>t.id===targetID):usable.slice().sort((a,b)=>Number(bound.has(b.id))-Number(bound.has(a.id))).slice(0,64);
   if(targetID&&!batch.length)throw Error('这把 Key 在账号中不可用，请同步账号状态');
   const deadline=Date.now()+15000;
   const collect=(token,value)=>{
    if(!current())throw Error('账号已变化，请重新同步');
    const raw=typeof value==='string'?value.trim():'';
    if(raw.length<16||raw.length>4096||/[\s\x00-\x1f\x7f]/.test(raw))throw Error('账号返回的 Key 不完整，请重新同步');
    const key=raw.startsWith('sk-')?raw:'sk-'+raw;
    drafts[token.id]={api_key:key,name:token.name,account_id:identity,updated_at:at};
    masks[token.id]=key.slice(0,3)+'••••••'+key.slice(-4);
   };
   // Token's batch endpoint accepts numeric IDs and returns a map, not an
   // ordered list. Never request managed keys or commit a partial response.
   let grouped=false;
   if(batch.length>1&&batch.every(t=>Number.isSafeInteger(Number(t.id)))){
    try{
     const result=await request('/api/token/batch/keys',{method:'POST',body:{ids:batch.map(t=>Number(t.id))},deadline});
     for(const t of batch)collect(t,result.data?.keys?.[t.id]);
     grouped=true;
    }catch(e){
     // Older servers may not implement the batch route. Authorization and
     // throttling failures are final; never retry them as separate requests.
     if(e.status!==404&&e.status!==405)throw e;
    }
   }
   if(!grouped){
    let index=0,failed=false;
    const workers=await Promise.allSettled(Array.from({length:Math.min(4,batch.length)},async()=>{
     try{while(index<batch.length&&!failed){
      if(!current())throw Error('账号已变化，请重新同步');
      const token=batch[index++],response=await request('/api/token/'+token.id+'/key',{method:'POST',deadline});
      collect(token,response.data?.key||response.key);
     }}catch(e){failed=true;throw e;}
    }));
    const failure=workers.find(r=>r.status==='rejected');if(failure)throw failure.reason;
   }
   if(!current())throw Error('账号已变化，请重新同步');
   const selectedDraft=selected&&drafts[selected.id];
   if(config)human.persist(config,s=>{
    if(s.official_account?.user?.id!==identity)throw Error('账号已变化，请重新同步');
    s.aieyra_key_drafts=drafts;
    // Update live credentials as well as drafts. Local enable switches and model roles retain the user's choices.
    for(const c of s.provider_connections){const d=drafts[c.token_id];if(!d||c.id!=='user-aieyra-'+c.token_id||c.account_id&&c.account_id!==identity)continue;
     Object.assign(c,{api_key:d.api_key,api_key_history:[...new Set([d.api_key,c.api_key,...c.api_key_history||[]].filter(Boolean))].slice(0,8),key_name:d.name,account_id:identity,base_url:GATEWAY});
    }
    // Onboarding used a single legacy slot; synchronize its verified selected Key too.
    if(selectedDraft){
     const c=s.provider_connections.find(c=>c.id==='user-aieyra'&&c.base_url===GATEWAY&&digest(c.api_key)===s.official_account.selected_key_digest);
     if(c){c.api_key=selectedDraft.api_key;c.api_key_history=[...new Set([c.api_key,...c.api_key_history||[]])].slice(0,8);}
     s.user_connection_drafts={...s.user_connection_drafts,aieyra:{...s.user_connection_drafts?.aieyra,api_key:selectedDraft.api_key,base_url:GATEWAY,updated_at:at}};
     s.official_account={...s.official_account,selected_key_digest:digest(selectedDraft.api_key)};
    }
    return require('../src/model-pool.cjs').synchronize(s);
   });
   if(selectedDraft&&selected.key!==selectedDraft.api_key){selected={...selected,key:selectedDraft.api_key,models:[]};proof=null;selectionRevision++;}
   keyMasks=masks;if(!targetID)keysAt=Date.now();keysSyncedAt=at;keysNotice=!targetID&&usable.length>batch.length?'本次更新 '+batch.length+' 把 Key，其余 Key 可在启用时单独同步。':batch.length?'已同步 '+batch.length+' 把 Key':'当前账号没有可同步的 Key';const state=publicState();onChange(state);return state;
  }finally{if(keysTask===task){keysTask=null;keysTaskMode=null;}}});
  keysTask=task;keysTaskMode={full:!targetID,force:!!force,tokenID:targetID};return task;
 }
 async function logs({page=1,page_size=50,start=0,end=0}={}){
  if(!user)throw Error('请先登录 Aieyra');
  const q=new URLSearchParams({p:String(Math.max(1,Math.floor(Number(page))||1)),page_size:String(Math.min(100,Math.max(1,Math.floor(Number(page_size))||50))),type:'2'});
  const startNum=Number(start),endNum=Number(end);
  if(Number.isFinite(startNum)&&startNum>0)q.set('start_timestamp',String(Math.floor(startNum)));
  if(Number.isFinite(endNum)&&endNum>0)q.set('end_timestamp',String(Math.floor(endNum)));
  const result=await request('/api/log/self?'+q),data=result.data||{},rows=Array.isArray(data)?data:data.items||data.data||[];
  if(!Array.isArray(rows))throw Error('账号请求记录格式不正确');
  return {ok:true,page:Number(q.get('p')),page_size:Number(q.get('page_size')),total:Number(data.total)||rows.length,rows:rows.map(officialLog).filter(Boolean)};
 }
 async function catalog(){
  const current=selected,captured=epoch;if(!user||!current)throw Error('请先选择账号 Key');if(connecting)throw Error('正在连接，请稍候');connecting=true;proof=null;
  try{const result=await core('settings',{action:'onboarding_catalog',base_url:GATEWAY,api_key:current.key,user_slot:'aieyra'});if(captured!==epoch||selected!==current)throw Error('账号或 Key 已变化，请重试');if(result.ok!==false)current.models=result.models||[];return result;}finally{connecting=false;}
 }
 async function modelAction(action,p){
  if(connecting)throw Error('连接正在验证或保存，请稍候');
  const current=selected,captured=epoch,row=current?.models.find(m=>m.id===p.model);
  if(!current||current.epoch!==captured||!row)throw Error('请先登录并选择账号 Key 和模型');
  const protocol=p.api_protocol||p.protocol||'responses';
  if(!['responses','chat_completions','anthropic_messages','google_generate'].includes(protocol))throw Error('暂未识别此模型接口');
  connecting=true;
  try{
   // 每个模型的上下文窗口与压缩位置（拉条）随检测一起送到后端，保存时沿用检测时的值。
   const context=Object.fromEntries(['context_window','compact_at_tokens'].filter(k=>Number.isSafeInteger(p[k])&&p[k]>=0).map(k=>[k,p[k]]));
   const result=await core('settings',{action:'onboarding_'+action,base_url:GATEWAY,api_key:current.key,user_slot:'aieyra',model:p.model,api_protocol:protocol,auto_protocol:true,parameters:p.parameters||{},...context});
   if(epoch!==captured||selected!==current)throw Error('账号或 Key 已变化，请重新选择');
   if(action==='test')proof=result.ok===false?null:{result,current,captured};
   return result;
  }finally{connecting=false;}
 }
 async function save(p){
  if(connecting)throw Error('连接正在验证或保存，请稍候');
  if(!proof||proof.current!==selected||proof.captured!==epoch||p.test_id!==proof.result.test_id)throw Error('请先测试当前模型');
  const roles=Array.isArray(p.roles)?p.roles.filter(r=>r==='main'||r==='subconscious'):undefined;
  connecting=true;try{const result=await core('settings',{action:'onboarding_save',test_id:proof.result.test_id,expected_version:proof.result.version,...(roles?{roles}:{})});if(result.ok!==false)proof=null;return {...result,official:true};}finally{connecting=false;}
 }
 async function connect(p){const result=await modelAction('test',p);return result.ok===false?result:save(result);}
 async function authorizeTogether(binding,url,signal){
  const current=()=>!closed&&remoteSessionKey&&binding?.sessionKey===remoteSessionKey&&String(binding.userID)===user?.id;
  if(!current())throw Error('OS 账号已变化');
  const callback=await require('./community.cjs').desktopAuthorization(accountSession,url,OFFICIAL.updates,signal);
  if(!current())throw Error('OS 账号已变化');
  return callback.href;
 }
 async function logout(){
  if(connecting)throw Error('连接正在保存，请稍候再退出账号');
  if(loggingOut)return loggingOut;
  loggingOut=(async()=>{
   try{
    invalidate();user=null;logoutCommunity();
    if(portal&&!portal.isDestroyed()){portalClosedByCode=true;portal.close();portal=null;}
    await restoreTask?.catch(()=>{});
    // A failed clear must never re-import a stale saved cookie on the next refresh.
    restored=true;restoreTask=null;
    let failed=false;
    try{await accountSession.clearStorageData();}catch{failed=true;}
    try{clearAccount();}catch{failed=true;}
    cleanupPending=failed;
    if(failed){
     refreshError='账号退出未完成，本机登录资料清理失败，请重试';
     onChange(publicState());
     throw Error(refreshError);
    }
    const state=publicState();
    onChange(state);
    return state;
   }finally{loggingOut=null;}
  })();
  return loggingOut;
 }
 return {refreshStatus:()=>refreshing?'checking':startupIssue||(!user?'signedOut':'ready'),canvasImages:async(...args)=>{if(refreshing)await refreshing;return canvasImages.handle(...args);},status:publicState,refresh,refreshIfNeeded,login,openSite,browserSession:()=>accountSession,authorizeTogether,select,keys,logs,catalog,connect,parameters:p=>modelAction('parameters',p),test:p=>modelAction('test',p),save,logout,canHandoff:()=>!connecting&&!portal,close(){closed=true;accountSession.cookies.removeListener('changed',cookiesChanged);invalidate();if(portal&&!portal.isDestroyed())portal.close();}};
}
module.exports={createOfficialAccount,tokenMetadata,officialLog,ACCOUNT,GATEWAY};
