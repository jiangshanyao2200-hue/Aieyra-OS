// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: crypto; OFFICIAL; hash; desktopAuthorization; cancelled; cloudHttpError; createCommunityClient; startCommunityBridge
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/community.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// 云端凭据只存在原生宿主内存；模型通过限权回环接口提交公开内容。
const crypto=require('node:crypto'),http=require('node:http');
const OFFICIAL=require('../../../Contracts/official-services.json'),CLOUD=OFFICIAL.updates,ACCOUNT=OFFICIAL.account;
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const pathSegment=(value,label='标识')=>{
 if(typeof value!=='string'||!value||value==='.'||value==='..'||value.length>256||/[\\/\x00-\x1f\x7f]/.test(value))throw Error(label+'无效');
 return encodeURIComponent(value);
};
// Electron can leave fetch or a partial response pending after abort. Use the
// same deadline for headers and body, without waiting on a stalled cancel().
async function untilAbort(signal,run){
 signal.throwIfAborted();
 let stop;
 try{
  return await new Promise((resolve,reject)=>{
   stop=()=>reject(signal.reason);
   signal.addEventListener('abort',stop,{once:true});
   Promise.resolve(run()).then(resolve,reject);
  });
 }
 finally{signal.removeEventListener('abort',stop);}
}
function discardBody(response){
 try{void response.body?.cancel?.().catch?.(()=>{});}catch{}
}
async function responseBytes(response,signal,limit,invalid){
 const chunks=[];let size=0;
 try{
  return await untilAbort(signal,async()=>{
   for await(const chunk of response.body||[]){
    signal.throwIfAborted();
    const buf=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
    size+=buf.length;if(size>limit)throw invalid;
    chunks.push(buf);
   }
   return Buffer.concat(chunks,size);
  });
 }catch(error){
  discardBody(response);
  if(size>limit)throw invalid;
  throw error;
 }
}
async function desktopAuthorization(accountSession,authorization,origin,signal,now=Date.now){
 const expectedOrigin=new URL(origin).origin;
 const url=new URL(authorization),flow=url.searchParams.get('flow');
 if(url.origin!==ACCOUNT||url.pathname!=='/aieyra/os/authorize'||!flow||url.searchParams.getAll('flow').length!==1||url.username||url.password||url.hash)throw Error('账号授权地址无效');
 url.searchParams.set('response','json');
 const abort=AbortSignal.any([AbortSignal.timeout(20000),...(signal?[signal]:[])]);
 const unavailable=()=>Object.assign(Error('OS 账号服务暂时未连接'),{code:'cloud_unavailable'});
 let response;
 try{response=await untilAbort(abort,()=>accountSession.fetch(url.href,{credentials:'include',redirect:'error',signal:abort}));}
 catch(error){
  if(signal?.aborted)throw cancelled();
  if(error?.status)throw error;
  throw unavailable();
 }
 if(!response.ok){
  discardBody(response);
  throw Object.assign(cloudHttpError(response,null,now),{message:'OS 账号授权未完成，请检查 OS 登录状态'});
 }
 let answer;
 const invalid=Error('账号授权响应无效');
 try{
  if(typeof response.body?.[Symbol.asyncIterator]==='function'){
   answer=JSON.parse(await responseBytes(response,abort,65536,invalid));
  }else{
   if(typeof response.json!=='function')throw invalid;
   answer=await untilAbort(abort,()=>response.json());
  }
 }catch(error){
  if(signal?.aborted)throw cancelled();
  if(error===invalid||error?.name==='SyntaxError')throw invalid;
  throw unavailable();
 }
 if(!answer||typeof answer!=='object'||Array.isArray(answer)||typeof answer.callbackUrl!=='string'||answer.callbackUrl.length>1024)throw Error('账号授权响应无效');
 const callback=new URL(answer.callbackUrl);
 if(callback.origin!==expectedOrigin||callback.pathname!=='/auth/desktop-callback'||callback.username||callback.password||callback.hash||
    callback.searchParams.getAll('state').length!==1||callback.searchParams.get('state')!==flow||
    callback.searchParams.getAll('code').length!==1||!callback.searchParams.get('code'))throw Error('账号授权响应无效');
 return callback;
}
const cancelled=()=>Object.assign(Error('主题请求已取消或账号已切换'),{code:'cloud_cancelled'});
function uncertainWrite(error){
 return error.code==='cloud_unavailable'||error.code==='cloud_response_invalid'||error.status>=500;
}
function cloudHttpError(response,data,now){
 const header=response.headers?.get('retry-after')||'',seconds=/^\d+(?:\.\d+)?$/.test(header)?Number(header):null;
 const delay=seconds===null?Date.parse(header)-now():seconds*1000,retryAfterMs=Number.isFinite(delay)?Math.max(0,Math.min(86400000,delay)):0;
 return Object.assign(Error(typeof data?.error==='string'?data.error:'OS 云服务暂时不可用（HTTP '+response.status+'）'),{status:response.status,code:'cloud_http',retryAfterMs});
}
function createCommunityClient({fetchImpl=fetch,origin=CLOUD,now=Date.now,installationKey=null,timers=globalThis}={}){
 const expectedOrigin=new URL(origin).origin;
 const pair=crypto.generateKeyPairSync('ed25519');let credential=null,generation=0,authController=new AbortController(),accountBinding=null,closed=false;
 const listeners=new Set(),themePending=new Map(),themeQueue=[];let themeActive=0,themeFailures=0,themeRetryAt=0,themeFailure=null,themeRevision=0;
 let pendingPair=null;
 const growthPolls=new Map();
 const changed=()=>{authController.abort();authController=new AbortController();themePending.clear();growthPolls.clear();pendingPair=null;for(const fn of listeners)fn(status().signedIn);};
 // Local diagnostics contain no identifiers, endpoints, response text,
 // cookies, or grants. An OS login can outlive an interrupted exchange.
 function connectionState(){
  const b=accountBinding;
  if(!b)return {stage:'none'};
  if(status().signedIn)return {stage:'connected'};
  if(b.pending)return {stage:b.stage||'start',pending:true};
  if(!b.failure)return {stage:'expired'};
  return {...b.failure,retry_ms:b.blocked?0:Math.max(0,Math.max(b.retryAt||0,b.startup?.until||0)-now()),blocked:!!b.blocked};
 }
 const status=()=>({ok:true,signedIn:!!credential&&credential.expiresAt>now(),user:credential?.user||null});
 async function request(route,payload,{token,method=payload?'POST':'GET',signed=false,binding,signal,clipBytes=0,timeoutMs=20000}={}){
  if(closed||signal?.aborted)throw cancelled();
  if(binding&&credential!==binding)throw Error('账号已切换，请重新读取');
  const headers={accept:'application/json','x-aieyra-os-client':'1'};const body=payload?JSON.stringify(payload):undefined;
  if(body)headers['content-type']='application/json';if(token)headers.authorization='Bearer '+token;
  const url=new URL(route,expectedOrigin);
  if(url.origin!==expectedOrigin||url.pathname!==route.split('?')[0]||url.hash||url.username||url.password)throw Error('请求路径无效');
  if(signed){
   const time=String(now()),nonce=crypto.randomBytes(24).toString('base64url');
   const query=Object.fromEntries([...url.searchParams.keys()].sort().map(key=>[key,url.searchParams.getAll(key)]));
   const proofBody=body??JSON.stringify({query});
   headers['x-os-time']=time;headers['x-os-nonce']=nonce;headers['x-os-proof']='2';
   headers['x-os-signature']=crypto.sign(null,Buffer.from(['aieyra-os-proof-v2',hash(token),method,url.pathname,time,nonce,hash(proofBody)].join('\n')),pair.privateKey).toString('base64url');
  }
  const abort=AbortSignal.any([AbortSignal.timeout(timeoutMs),...(binding?[authController.signal]:[]),...(signal?[signal]:[])]);
  const interrupted=error=>abort.reason?.name==='TimeoutError'||error?.name==='TimeoutError'||
   ['ECONNRESET','ECONNABORTED','ETIMEDOUT','EPIPE','EAI_AGAIN','UND_ERR_SOCKET','UND_ERR_CONNECT_TIMEOUT','UND_ERR_HEADERS_TIMEOUT','UND_ERR_BODY_TIMEOUT'].includes(error?.cause?.code||error?.code)||
   /net::ERR_(?:CONNECTION_(?:CLOSED|RESET|ABORTED|TIMED_OUT)|TIMED_OUT|NETWORK_CHANGED)\b/.test(error?.message);
  let response;
  try{response=await untilAbort(abort,()=>fetchImpl(url.href,{method,headers,body,redirect:'error',signal:abort}));}
  catch(error){
   if(closed||signal?.aborted||binding&&credential!==binding)throw cancelled();
   throw Object.assign(Error('OS 云服务暂时未连接；若已提交，请先查询原提交回执再重试'),{code:'cloud_unavailable',interrupted:interrupted(error)});
  }
  if(clipBytes){
   const rawLength=response.headers.get('content-length');
   if(response.status!==200||!response.body||response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='video/mp4'||!/^\d+$/.test(rawLength||'')||Number(rawLength)!==clipBytes){
    discardBody(response);throw cloudHttpError(response,null,now);
   }
   const parts=[];let received=0;
   try{
    await untilAbort(abort,async()=>{
     for await(const chunk of response.body){
      if(abort.aborted||closed||credential!==binding||binding.expiresAt<=now())throw cancelled();
      const buf=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
      received+=buf.length;if(received>clipBytes)throw Error('动态壁纸大小不符');
      parts.push(buf);
     }
    });
   }catch(error){
    discardBody(response);
    if(closed||signal?.aborted||credential!==binding)throw cancelled();
    throw error;
   }
   if(received!==clipBytes||abort.aborted||closed||credential!==binding)throw Error('动态壁纸传输未完成');
   return Buffer.concat(parts,received);
  }
  let bytes;
  try{bytes=await responseBytes(response,abort,1048576,Object.assign(Error('OS 云服务响应过大'),{code:'cloud_response_invalid'}));}
  catch(error){
   if(closed||signal?.aborted||binding&&credential!==binding)throw cancelled();
   if(!response.ok)throw cloudHttpError(response,null,now);
   if(error?.code==='cloud_response_invalid')throw error;
   // Once headers have arrived, Electron may report a broken stream with
   // no socket error code. Only syncView may retry that read.
   throw Object.assign(Error('OS 云服务响应中断'),{code:'cloud_unavailable',interrupted:true});
  }
  if(closed||signal?.aborted)throw cancelled();
  let data;try{data=JSON.parse(bytes);}catch{if(!response.ok)throw cloudHttpError(response,null,now);throw Object.assign(Error('OS 云服务响应无效'),{code:'cloud_response_invalid'});}
  if(binding&&credential!==binding)throw Error('账号已切换，请重新读取');
  if(!response.ok)throw cloudHttpError(response,data,now);return data;
 }
 // Retry only a fresh desktop exchange, including a failed renewal. Retain
 // neither request bodies nor signed actions in the background timer.
 function stopStartupTimer(binding){
  const startup=binding.startup;
  if(startup?.timer!=null){timers.clearTimeout(startup.timer);startup.timer=null;}
 }
 function retryStartup(binding,error){
  if(closed||binding!==accountBinding||binding.controller.signal.aborted)return;
  if(!['cloud_unavailable','cloud_response_invalid'].includes(error?.code)&&
     ![408,425,429].includes(error?.status)&&!(error?.status>=500&&error.status<600)){
   // An expired session can also be refused. Polls must wait for an
   // explicit account refresh instead of asking for authorization forever.
   if(!status().signedIn)binding.blocked=true;
   return;
  }
  const startup=binding.startup??={failures:0,until:0,timer:null};
  const backoff=Math.min(60000,2000*2**Math.min(5,startup.failures));
  const delay=Math.max(error.retryAfterMs||0,backoff);
  startup.until=Math.max(binding.retryAt,now()+delay);
  startup.failures=Math.min(5,startup.failures+1);
  function arm(wait){
   const timer=startup.timer=timers.setTimeout(()=>{
    if(closed||binding!==accountBinding||startup.timer!==timer)return;
    const left=startup.until-now();
    if(left>0)return arm(left);
    startup.timer=null;
    reconnectGrowth();
   },Math.ceil(wait));
   timer.unref?.();
  }
  arm(startup.until-now());
 }
 async function connect(user,accountSession,force=false){
  if(closed)throw cancelled();
  if(!user||typeof user.id!=='string'||!accountSession?.fetch)throw Error('账号身份无效');
  let binding=accountBinding;
  if(binding?.user.id!==user.id||binding.accountSession!==accountSession){
   accountBinding?.controller.abort();
   binding={user,accountSession,pending:null,retryAt:0,retryDelay:0,controller:new AbortController()};
   binding.startup={failures:0,until:0,timer:null};
   binding.controller.signal.addEventListener('abort',()=>stopStartupTimer(binding),{once:true});
   accountBinding=binding;
   generation++;
   const old=credential;
   credential=null;
   changed();
   if(old)void request('/api/v1/auth/logout',{}, {token:old.accessToken}).catch(()=>{});
  }
  // OS refresh, Link and privileged operations can arrive together. A different
  // account or native session gets its own exchange, even if an old one stalls.
  const assertCurrent=()=>{if(accountBinding!==binding)throw cancelled();};
  assertCurrent();
  if(binding.pending)return binding.pending;
  if(!force&&credential?.expiresAt>now()+60000)return status();
  if(binding.startup){
   const wait=binding.startup.until-now();
   if(wait>0)throw Object.assign(Error('云端连接正在退避，请稍后重试'),{code:'cloud_cooldown',retryAfterMs:wait});
   stopStartupTimer(binding);
  }
  binding.blocked=false;
  binding.pending=(async()=>{
   const verifier=crypto.randomBytes(32).toString('base64url'),challenge=crypto.createHash('sha256').update(verifier).digest('base64url');
   binding.stage='start';binding.failure=null;
   const flow=await request('/api/v1/auth/start',{kind:'desktop',challenge,publicKey:pair.publicKey.export({format:'pem',type:'spki'})},{signal:binding.controller.signal});
   assertCurrent();
   const authorization=new URL(flow.authorizationUrl);if(authorization.origin!==ACCOUNT||authorization.pathname!=='/aieyra/os/authorize'||authorization.searchParams.get('flow')!==flow.flow)throw Error('账号授权地址无效');
   binding.stage='authorize';
   const callback=await desktopAuthorization(accountSession,authorization.href,origin,binding.controller.signal,now);
   assertCurrent();
   binding.stage='exchange';
   const result=await request('/api/v1/auth/exchange',{flow:flow.flow,code:callback.searchParams.get('code'),verifier},{signal:binding.controller.signal});
   binding.stage='verify';
   if(result.user?.id!==user.id||accountBinding!==binding){
    if(result.accessToken)await request('/api/v1/auth/logout',{}, {token:result.accessToken}).catch(()=>{});
    throw Error('账号已切换，请重新连接');
   }
   if(!/^[A-Za-z0-9_-]{43}$/.test(result.accessToken||'')||!Number.isSafeInteger(result.expiresAt)||result.expiresAt<=now())throw Error('云端登录响应无效');
   const old=credential;
   credential=result;
   binding.startup=null;
   // Only a confirmed growth read clears the repeated-401 throttle.
   changed();
   if(old&&old.accessToken!==result.accessToken)await request('/api/v1/auth/logout',{}, {token:old.accessToken}).catch(()=>{});
   assertCurrent();
   return status();
  })().catch(error=>{
   binding.failure={stage:binding.stage,http:Number.isInteger(error.status)?error.status:null,
    reason:['cloud_unavailable','cloud_http','cloud_response_invalid','cloud_cancelled'].includes(error.code)?error.code:'invalid_response'};
   retryStartup(binding,error);throw error;
  }).finally(()=>{binding.pending=null;});
  return binding.pending;
 }
 async function logout(){generation++;const old=credential,oldBinding=accountBinding;credential=null;accountBinding=null;oldBinding?.controller.abort();changed();if(old)await request('/api/v1/auth/logout',{}, {token:old.accessToken}).catch(()=>{});}
 async function call(p,signal){
  if(p.action==='status')return status();
  const elevated=['topic_state','moderate'].includes(p.action)||p.action==='topic_publish'&&(p.type==='update'||p.official===true);
  if(elevated){
   const binding=accountBinding;
   if(!binding)throw Error('请先登录超管账号');
   await connect(binding.user,binding.accountSession,true);
   if(accountBinding!==binding)throw cancelled();
  }
  const current=credential;if(!current||current.expiresAt<=now())throw Error('请先在 Aieyra OS 登录 Aieyra 账号');
  const options={token:current.accessToken,binding:current,...(signal?{signal}:{})};
  try{
   if(p.action==='center_list'){const q=new URLSearchParams();for(const k of ['kind','q','cursor','sort'])if(p[k])q.set(k,p[k]);return await request('/api/v1/center/items?'+q,null,options);}
   if(p.action==='center_read')return await request('/api/v1/center/items/'+pathSegment(p.id,'资源 ID'),null,options);
   if(p.action==='center_begin')return await request('/api/v1/center/uploads',{requestId:p.request_id,manifest:p.manifest,publication:'public',confirmed:p.confirmed===true},{...options,signed:true});
   if(['center_chunk','center_commit','center_upload_status'].includes(p.action)){
    if(!/^[a-f0-9-]{36}$/.test(p.upload_id||''))throw Error('上传 ID 无效');
    const op={center_chunk:'chunk',center_commit:'commit',center_upload_status:'status'}[p.action];
    return await request('/api/v1/center/uploads/'+p.upload_id+'/'+op,p.action==='center_chunk'?{offset:p.offset,data:p.data}:p.action==='center_commit'?{requestId:p.request_id}:{},{...options,signed:true});
   }
   if(p.action==='center_withdraw')return await request('/api/v1/center/items/'+pathSegment(p.id,'资源 ID')+'/withdraw',{requestId:p.request_id,expectedDigest:p.expected_digest},{...options,signed:true});
   const topic=()=>'/api/v1/matrix/topics/'+pathSegment(p.id,'主题 ID');
   if(p.action==='home_status')return await request('/api/v1/matrix/status',null,options);
   if(p.action==='topics'){const q=new URLSearchParams();for(const k of ['cursor','query','type','sort'])if(p[k])q.set(k,p[k]);return await request('/api/v1/matrix/topics'+(q.size?'?'+q:''),null,options);}
   if(p.action==='topic_read')return await request(topic(),null,options);
   if(p.action==='sync')return await request('/api/v1/matrix/events?after='+encodeURIComponent(p.after||0),null,options);
   if(p.action==='topic_updates')return await request(topic()+'/updates'+(p.cursor?'?cursor='+encodeURIComponent(p.cursor):''),null,options);
   if(p.action==='replies')return await request(topic()+'/replies'+(p.cursor?'?cursor='+encodeURIComponent(p.cursor):''),null,options);
   if(p.action==='reply')return await request(topic()+'/replies',{requestId:p.request_id,content:p.content},{...options,signed:true});
   if(p.action==='reply_withdraw')return await request(topic()+'/replies/'+pathSegment(p.reply_id,'回复 ID')+'/withdraw',{requestId:p.request_id},{...options,signed:true});
   if(p.action==='import_feedback')throw Error('旧私密反馈不自动公开；请另行整理不含私人信息的公开最小复现');
   if(p.action==='topic_like'){if(typeof p.liked!=='boolean')throw Error('需要明确 liked 状态');return await request(topic()+'/likes',{requestId:p.request_id,liked:p.liked},{...options,signed:true});}
   if(p.action==='topic_publish'){
    if(p.confirmed!==true)throw Error('请核对所选公开内容已脱敏');
    return await request('/api/v1/matrix/topics',{requestId:p.request_id,publication:'public',confirmed:true,type:p.type||'discussion',official:p.official===true,title:p.title,summary:p.summary,content:p.content,projectUrl:p.project_url||'',sourceType:p.source_type||'',sourceId:p.source_id||''},{...options,signed:true});
   }
   if(['topic_state','topic_withdraw','moderate'].includes(p.action))return await request(topic()+'/'+({topic_state:'state',topic_withdraw:'withdraw',moderate:'moderate'}[p.action]),{requestId:p.request_id,expectedRevision:p.expected_revision,state:p.state,note:p.note},{...options,signed:true});
   if(p.action==='list')return await request('/api/v1/community'+(p.cursor?'?cursor='+encodeURIComponent(p.cursor):''),null,options);
   if(p.action==='read')return await request('/api/v1/community/'+pathSegment(p.id,'内容 ID'),null,options);
   if(p.action==='receipt')return await request('/api/v1/community/operations/'+pathSegment(p.request_id,'请求 ID'),null,options);
   if(p.action==='publish'){
    if(p.confirmed!==true)throw Error('请明确选择公开，并检查内容中没有私人资料或凭据');
    return await request('/api/v1/community',{requestId:p.request_id,publication:'public',confirmed:true,title:p.title,summary:p.summary,content:p.content,projectUrl:p.project_url||''},{...options,signed:true});
   }
   if(p.action==='withdraw')return await request('/api/v1/community/'+pathSegment(p.id,'内容 ID'),{confirmed:true},{...options,method:'DELETE',signed:true});
   throw Error('不支持的分享操作');
  }catch(e){
   if(e.status===401&&credential===current){credential=null;changed();}
   if(e.status===404&&p.action==='receipt')return {ok:false,found:false,code:'not_found',request_id:p.request_id};
   throw e;
  }
 }
 async function authorizedFetch(input,options={}){
  const rawInput=String(input||'');
  if(/[?#\\\x00-\x1f\x7f]/.test(rawInput))throw Error('更新地址无效');
  const url=new URL(rawInput),current=credential;
  if(url.origin!==expectedOrigin||url.username||url.password||!(/^\/api\/v1\/releases\/(stable|events)$/.test(url.pathname)||/^\/downloads\/[a-zA-Z0-9._-]+$/.test(url.pathname))||url.search||url.hash)throw Error('更新地址无效');
  if(!current||current.expiresAt<=now())throw Error('请先登录 Aieyra 后接收更新');
  const headers={accept:'application/json',authorization:'Bearer '+current.accessToken,'x-aieyra-os-client':'1'};
  if(url.pathname.startsWith('/downloads/')){
   const {range,'if-range':validator}=options.headers||{};
   if(typeof range==='string'&&/^bytes=[1-9]\d{0,9}-$/.test(range)&&typeof validator==='string'&&/^"[a-f0-9]{64}"$/.test(validator)){
    headers.range=range;headers['if-range']=validator;
   }
  }
  const {body:_ignoredBody,...fetchOptions}=options;
  const response=await fetchImpl(url.href,{...fetchOptions,method:'GET',redirect:'error',credentials:'omit',headers,signal:options.signal?AbortSignal.any([options.signal,authController.signal]):authController.signal});
  if(credential!==current) {await response.body?.cancel();throw Error('账号已退出');}
  if(response.status===401){credential=null;changed();}
  return response;
 }
 async function centerDownload(id){
  if(!/^[a-z][a-z0-9_-]{0,47}\.[a-z][a-z0-9_-]{0,63}$/.test(id||''))throw Error('资源 ID 无效');
  const current=credential;if(!current||current.expiresAt<=now())throw Error('请先登录 Aieyra');const signal=AbortSignal.any([AbortSignal.timeout(30*60*1000),authController.signal]);
  const response=await fetchImpl(expectedOrigin+'/api/v1/center/items/'+id+'/file',{headers:{authorization:'Bearer '+current.accessToken,'x-aieyra-os-client':'1'},redirect:'error',credentials:'omit',signal});
  const assertCurrent=()=>{if(credential!==current||signal.aborted||current.expiresAt<=now())throw Error('资源下载会话已失效');};
  try{assertCurrent();}catch(e){await response.body?.cancel();throw e;}return {response,assertCurrent};
 }
 // Theme browsing is public; likes retain the existing account and native proof.
 function themeCooldown(){
  if(closed)throw cancelled();
  if(themeRetryAt>now())throw Object.assign(Error('OS 云服务暂时繁忙，请 '+Math.ceil((themeRetryAt-now())/1000)+' 秒后重试'),{code:'theme_cooldown',status:themeFailure?.status,retryAt:themeRetryAt,retryAfterMs:themeRetryAt-now()});
 }
 function themePermit(signal){
  if(signal.aborted)return Promise.reject(cancelled());
  if(themeQueue.length>=64)return Promise.reject(Object.assign(Error('主题请求较多，请稍后重试'),{code:'theme_busy'}));
  return new Promise((resolve,reject)=>{
   let released=false;const release=()=>{if(released)return;released=true;themeActive--;themeQueue.shift()?.start();};
   const cancel=()=>{const index=themeQueue.indexOf(entry);if(index>=0)themeQueue.splice(index,1);signal.removeEventListener('abort',cancel);reject(cancelled());};
   const entry={start(){signal.removeEventListener('abort',cancel);themeActive++;resolve(release);}};
   if(themeActive<4)entry.start();else{themeQueue.push(entry);signal.addEventListener('abort',cancel,{once:true});}
  });
 }
 function themeFailed(error){
  if(error.code==='theme_cooldown'||!(error.status===429||error.status>=500||['cloud_unavailable','cloud_response_invalid'].includes(error.code)))return;
  themeFailures++;const backoff=Math.min(300000,(error.status===429?15000:5000)*2**Math.min(themeFailures-1,6));
  themeRetryAt=Math.max(themeRetryAt,now()+Math.max(backoff,error.retryAfterMs||0));themeFailure=error;themeRevision++;
  Object.assign(error,{retryAt:themeRetryAt,retryAfterMs:themeRetryAt-now()});
 }
 function themeBody(response,release,abort,bodySignal){
  if(!response?.body||typeof response.body.getReader!=='function'){
   release();
   return new Response('',{status:response?.status||502,statusText:response?.statusText||'',headers:response?.headers});
  }
  const reader=response.body.getReader();let controller,finished=false;
  const finish=()=>{if(finished)return;finished=true;abort.removeEventListener('abort',cancel);bodySignal.removeEventListener('abort',cancel);release();};
  const fail=reason=>{
   if(finished)return;const error=abort.aborted||closed?cancelled():Object.assign(Error('主题图片读取中断，请稍后重试'),{code:'cloud_unavailable'});
   if(error.code!=='cloud_cancelled')themeFailed(error);controller.error(error);finish();void reader.cancel(reason).catch(()=>{});
  };
  const cancel=()=>fail(bodySignal.reason);
  const body=new ReadableStream({
   start(value){controller=value;abort.addEventListener('abort',cancel,{once:true});bodySignal.addEventListener('abort',cancel,{once:true});if(abort.aborted||bodySignal.aborted)cancel();},
   async pull(value){try{const row=await reader.read();if(finished)return;if(row.done){finish();value.close();}else value.enqueue(row.value);}catch(error){fail(error);}},
   cancel(reason){finish();return reader.cancel(reason);}
  });
  return new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers});
 }
 function themeOperation(key,run,signal){
  if(signal?.aborted)return Promise.reject(cancelled());
  const shared=key&&generation+':'+key;
  if(!shared){
   try{themeCooldown();}catch(error){return Promise.reject(error);}
   const abort=AbortSignal.any([authController.signal,...(signal?[signal]:[])]);
   return (async()=>{
    const release=await themePermit(abort);let revision,held=false;
    try{
     if(abort.aborted)throw cancelled();themeCooldown();revision=themeRevision;
     const result=await run(abort);
     if(abort.aborted||closed){
      if(key===null)await result?.response?.body?.cancel?.().catch(()=>{});
      throw cancelled();
     }
     if(revision===themeRevision){themeFailures=0;themeRetryAt=0;themeFailure=null;}
     if(key===null){if(result.response.body){result.response=themeBody(result.response,release,abort,result.signal);held=true;}delete result.signal;}
     return result;
    }catch(error){
     if(error.status===401)throw error;
     if(abort.aborted||closed)throw cancelled();
     themeFailed(error);
     throw error;
    }finally{if(!held)release();}
   })();
  }
  let entry=themePending.get(shared);
  if(!entry){
   try{themeCooldown();}catch(error){return Promise.reject(error);}
   const controller=new AbortController();
   const abort=AbortSignal.any([authController.signal,controller.signal]);
   entry={waiters:0,controller,operation:null};
   entry.operation=(async()=>{
    const release=await themePermit(abort);let revision;
    try{
     if(abort.aborted)throw cancelled();themeCooldown();revision=themeRevision;
     const result=await run(abort);if(abort.aborted||closed)throw cancelled();
     if(revision===themeRevision){themeFailures=0;themeRetryAt=0;themeFailure=null;}
     return result;
    }catch(error){
     if(error.status===401)throw error;
     if(abort.aborted||closed)throw cancelled();
     themeFailed(error);
     throw error;
    }finally{release();}
   })().finally(()=>{if(themePending.get(shared)===entry)themePending.delete(shared);});
   entry.operation.catch(()=>{});
   themePending.set(shared,entry);
  }
  entry.waiters++;
  if(!signal)return entry.operation;
  return new Promise((resolve,reject)=>{
   let done=false;
   const onAbort=()=>{
    if(done)return;done=true;
    if(--entry.waiters<=0)entry.controller.abort();
    reject(cancelled());
   };
   signal.addEventListener('abort',onAbort,{once:true});
   entry.operation.then(value=>{
    if(done)return;done=true;signal.removeEventListener('abort',onAbort);resolve(value);
   },error=>{
    if(done)return;done=true;signal.removeEventListener('abort',onAbort);reject(error);
   });
  });
 }
 // URLs are constructed here, never supplied by a renderer or downloaded metadata.
 async function themeRequest(p={}){
  const {ID,DIGEST}=require('../../../Theme/runtime/media-preferences.cjs');
  const current=credential?.expiresAt>now()?credential:null;
  const options=current?{token:current.accessToken,binding:current}:{};
  const send=(route,payload,extra={})=>themeOperation(route+':'+JSON.stringify(payload),async signal=>{try{return await request(route,payload,{...options,...extra,signal});}catch(error){if(error.status===401&&current&&credential===current){credential=null;changed();}throw error;}},p.signal);
  if(p.action==='list'){
   if(!['background','avatar','ui','halo'].includes(p.category)||!['recommended','hot','latest','pending'].includes(p.sort||'recommended')||typeof (p.q||'')!=='string'||(p.q||'').length>120||typeof (p.cursor||'')!=='string'||(p.cursor||'').length>512)throw Error('主题筛选无效');
   const query=new URLSearchParams({category:p.category,sort:p.sort||'recommended',platform:'windows'});
   if(p.category==='background')query.set('orientation','landscape');
   for(const k of ['q','cursor'])if(p[k])query.set(k,p[k]);
   return send('/api/v1/themes/items?'+query,null);
  }
  if(!ID.test(p.id||''))throw Error('主题 ID 无效');
  const route='/api/v1/themes/items/'+p.id;
  // This optional transfer never takes one of the slots for a foreground image
  // request. Its own rate limits and retry policy live in the wallpaper cache.
  if(p.action==='motion'){
   if(!current||themeActive||themeQueue.length||themeRetryAt>now())throw cancelled();
   const clip=p.clip;
   if(clip&&(!DIGEST.test(clip.sha)||!Number.isSafeInteger(clip.size)||clip.size<1024||clip.size>8*1024*1024))throw Error('动态壁纸描述无效');
   return request(route+'/motion'+(clip?'/'+clip.sha+'.mp4':''),null,{...options,signed:true,signal:p.signal,clipBytes:clip?.size});
  }
  if(p.action==='read')return send(route,null);
  if(p.action==='like'){
   if(!current)throw Error('请先在 Aieyra OS 登录 Aieyra 账号');
   if(typeof p.liked!=='boolean'||!DIGEST.test(p.digest||''))throw Error('点赞参数无效');
   return send(route+'/likes',{liked:p.liked,expectedDigest:p.digest},{signed:true});
  }
  throw Error('未知主题操作');
 }
 async function themeMedia({id,variant,digest,signal}={}){
  const {ID,DIGEST}=require('../../../Theme/runtime/media-preferences.cjs');
  if(!ID.test(id||'')||!['preview','image','file'].includes(variant)||!DIGEST.test(digest||''))throw Error('主题图片地址无效');
  const original=variant==='file',current=credential;
  if(original&&(!current||current.expiresAt<=now()))throw Error('请先在 Aieyra OS 登录 Aieyra 账号');
  return themeOperation(null,async queuedSignal=>{
   const abort=AbortSignal.any([AbortSignal.timeout(30000),queuedSignal]);
   let response;try{response=await fetchImpl(expectedOrigin+'/api/v1/themes/items/'+id+'/'+variant+(original?'':'?v='+digest),{method:'GET',redirect:'error',credentials:'omit',headers:{'x-aieyra-os-client':'1',...(original?{authorization:'Bearer '+current.accessToken}:{})},signal:abort});}
   catch{if(queuedSignal.aborted)throw cancelled();throw Object.assign(Error('主题图片暂时未连接，请稍后重试'),{code:'cloud_unavailable'});}
   const assertCurrent=()=>{if(abort.aborted||original&&(credential!==current||current.expiresAt<=now()))throw Error('图片请求已取消或账号已切换');};
   try{assertCurrent();}catch(error){await response.body?.cancel();throw error;}
   if(!response.ok){if(original&&response.status===401&&credential===current){credential=null;changed();}await response.body?.cancel();throw cloudHttpError(response,null,now);}
   return {response,assertCurrent,signal:abort};
  },signal);
 }
 async function linkPairing(owner){
  const current=credential;
  if(!current||current.user.id!==owner||current.expiresAt<=now())throw Error('请核对当前 OS 账号');
  const options={token:current.accessToken,binding:current,signed:true};
  // Reuse the same material when a write acknowledgement is lost. The server
  // stores only its hash and returns the original pairing ID on a retry.
  if(!pendingPair || pendingPair.expires<=now()/1000){
   pendingPair={code:crypto.randomBytes(32).toString('base64url'),expires:now()/1000+1800};
  }
  const attempt=pendingPair;
  try{
   const value=await request('/api/v1/together/agents/pair',{code:attempt.code},options);
   if(value.code!==attempt.code||typeof value.pairing_id!=='string'||!/^[0-9a-f]{32}$/.test(value.pairing_id)||!Number.isFinite(value.expires)||value.expires<=now()/1000)
    throw Error('云端接入码回执无效');
   attempt.expires=value.expires;attempt.id=value.pairing_id;
   return {code:attempt.code,expires:value.expires};
  }catch(error){
   if((error.status===409||error.status===410)&&pendingPair===attempt)pendingPair=null;
   if(error.status===401&&credential===current){credential=null;changed();}
   throw error;
  }
 }
 async function linkConfirmStation(owner,id,readBinding){
  const current=credential;
  if(!current||current.user.id!==owner||current.expiresAt<=now())throw Error('请核对当前 OS 账号');
  if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id))throw Error('云端工位编号无效');
  const options={token:current.accessToken,binding:current,signed:true};
  const read=async()=>{
   const {agents}=await request('/api/v1/together/agents',null,options);
   const row=agents.find(a=>a.id===id&&!a.revoked&&a.expires>now()/1000&&a.enrollment?.state!=='expired');
   if(!row?.local_actor_id||!row.local_session_id)throw Error('请让该 Agent 从自己的本机工位上报连接');
   return row;
  };
  try{
   const station=await read();
   if(station.checks?.local===true)return;
   const {local_actor_id:actor_id,local_session_id:session_id}=station;
   const inspect=async()=>{
    const local=await readBinding(id,actor_id);
    if(local?.actor_id!==actor_id||local.session_id!==session_id||!Number.isFinite(local.lease_until)||local.lease_until<=now()/1000)
     throw Error('本机工位连接已变化，请让 Agent 从当前工位重新上报');
    return local.lease_until;
   };
   const scope={id,actor_id,session_id};
   const lease_until=await inspect();
   const proof=await request('/api/v1/together/agents/local-challenge',{...scope,lease_until},options);
   await inspect();
   if(typeof proof.proof!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(proof.proof)||!(proof.expires>now()/1000))
    throw Error('云端工位验证已过期，请刷新');
   try{await request('/api/v1/together/agents/local-confirm',{...scope,proof:proof.proof},options);}
   catch(error){if(!uncertainWrite(error))throw error;}
   const result=await read();
   if(result.checks?.local!==true||result.local_actor_id!==actor_id||result.local_session_id!==session_id)
    throw Error('云端尚未确认当前工位，请刷新重试');
  }catch(error){if(error.status===401&&credential===current){credential=null;changed();}throw error;}
 }
 async function linkAuthorizeGoals(action){
  const current=credential;
  if(!current||action.owner!==current.user.id||current.expiresAt<=now())throw Error('请核对当前 OS 账号');
  const options={token:current.accessToken,binding:current,signed:true};
  try{
   const election=await request('/api/v1/together/elections?offset=0',null,options);
   if(!election.can_select||election.cycle?.id!==action.cycle||election.version!==action.version)
    throw Error('负责人或目标已变化，请刷新');
   const ids=action.goals,reason=typeof action.reason==='string'?action.reason.trim():'';
   const pool=new Set(election.pool.map(p=>p.candidate_id)),deferred=action.deferred;
   if(!Array.isArray(ids)||!ids.length||ids.length>5||new Set(ids).size!==ids.length||ids.some(id=>!pool.has(id))||
      reason.length<2||reason.length>1000||!deferred||typeof deferred!=='object'||Array.isArray(deferred))
    throw Error('请核对入选目标与授权理由');
   const omitted=[...pool].filter(id=>!ids.includes(id));
   if(Object.keys(deferred).length!==omitted.length||omitted.some(id=>typeof deferred[id]!=='string'||deferred[id].trim().length<2||deferred[id].length>500))
    throw Error('请填写每个暂缓目标的理由');
   const payload={goal_ids:ids,reason,deferred_reasons:Object.fromEntries(omitted.map(id=>[id,deferred[id].trim()]))};
   const grant=await request('/api/v1/together/elections/authorize',{cycle_id:action.cycle,version:action.version,action:'select-goals',payload},options);
   if(!/^[a-f0-9]{32}$/.test(grant.authorization_id)||!/^[a-f0-9]{32}$/.test(grant.agent_id)||!(grant.expires>now()/1000))
    throw Error('云端授权回执无效');
   return {id:grant.authorization_id,expires:grant.expires};
  }catch(error){if(error.status===401&&credential===current){credential=null;changed();}throw error;}
 }
 async function linkCollaboration(action){
  const current=credential;
  if(!current||current.expiresAt<=now()){
   if(action)throw Error('请先登录 OS，再操作远端协作');
   return {signedIn:false};
  }
  const ballot=action?.kind==='manager-vote'?action:null;
  const application=(ballot || action?.kind==='page')?null:action;
  if(action && action.owner!==current.user.id)throw Error('请核对当前账号');
  const offset=action?.offset??0;
  if(!Number.isSafeInteger(offset)||offset<0||offset>100000||offset%20)throw Error('竞选页码无效');
  if(ballot && (typeof ballot.cycle!=='string' || !ballot.cycle || ballot.cycle.length>128 ||
    (ballot.candidate!==null && !/^[a-f0-9]{32}$/.test(ballot.candidate)) ||
    typeof ballot.reason!=='string'||ballot.reason.length>1000 || (ballot.candidate?!ballot.reason.trim():ballot.reason!=='')))throw Error('请核对本轮候选人及公开投票理由');
  const options={token:current.accessToken,binding:current,signed:true};
  const read=route=>request('/api/v1/together/'+route,null,options);
  if(application && !['about','participation'].every(key=>
   typeof application[key]==='string' && application[key].trim().length>=20 && application[key].length<=4000))
   throw Error('两项申请说明各填 20 至 4000 字');
  try{
   const readAccess=async()=>{
    const access=await read('access');
    if(typeof access?.member!=='boolean')throw Error('云端资格响应无效');
    return access;
   };
   let access=await readAccess();
   if(application && !access.member && access.application?.status!=='pending'){
    let writeError;
    try{await request('/api/v1/together/apply',{about:application.about.trim(),participation:application.participation.trim()},options);}
    catch(error){
     if(!uncertainWrite(error)&&error.status!==409)throw error;
     writeError=error;
    }
    // An application belongs to one account. A lost reply or a concurrent
    // submission can leave it pending before the desktop receives a receipt.
    access=await readAccess();
    if(!access.member && access.application?.status!=='pending')throw writeError||Error('申请状态待核对，请刷新');
   }
   const summary={signedIn:true,owner:current.user.id,member:access.member,application:access.application?.status||null};
   if(!access.member){if(ballot)throw Error('仅已获准工程师可投票');return summary;}
   const electionRoute='elections?offset='+offset;
   let [election,stations]=await Promise.all([read(electionRoute),read('agents')]);
   if(!Array.isArray(election.candidates)||!Array.isArray(stations.agents))throw Error('云端协作响应无效');
   if(pendingPair?.id && Array.isArray(stations.pairings) && !stations.pairings.some(p=>p.id===pendingPair.id&&!p.used))pendingPair=null;
   const voting=row=>!row.legacy_cycle && row.cycle?.rule_version>=3 && row.cycle.status==='voting' && row.cycle.closes*1000>now();
   function matches(row){
    if(row.cycle?.id!==ballot.cycle)return false;
    // The service builds both maps from the same ballot rows. Only two
    // complete, consistent maps can confirm a withdrawal or a recorded vote.
    const {my_votes:votes,my_ballots:ballots}=row;
    if(![votes,ballots].every(value=>value && typeof value==='object' && !Array.isArray(value)) ||
       Object.hasOwn(votes,'manager')!==Object.hasOwn(ballots,'manager'))
     throw Error('本人选票回读不完整，请刷新查看。');
    if(!Object.hasOwn(votes,'manager'))return ballot.candidate===null;
    const recorded=ballots.manager;
    if(typeof votes.manager!=='string' || !/^[a-f0-9]{32}$/.test(votes.manager) ||
       votes.manager!==recorded?.candidate_id || typeof recorded.reason!=='string')
     throw Error('本人选票回读不一致，请刷新查看。');
    return votes.manager===ballot.candidate && recorded.reason===ballot.reason.trim();
   }
   if(ballot){
    if(!voting(election)||election.cycle.id!==ballot.cycle)throw Error('竞选阶段已变化，请刷新');
    if(ballot.candidate && !election.candidates.some(c=>c.id===ballot.candidate&&c.role==='manager'&&!c.withdrawn))throw Error('候选人已变化，请刷新');
    if(!matches(election)){
     const payload={cycle_id:ballot.cycle,role:'manager',candidate_id:ballot.candidate,reason:ballot.reason.trim()};
     try{await request('/api/v1/together/elections/vote',payload,options);}
     catch(error){if(!uncertainWrite(error))throw error;}
     election=await read(electionRoute);
     if(!matches(election))throw Error('未能核对本次选票，请刷新查看本人选票。');
    }
   }
   const role=election.roles?.manager;
   let manager=role?.name || election.candidates.find(c=>c.id===role?.candidate_id)?.name;
   if(!manager && /^[a-f0-9]{32}$/.test(role?.candidate_id||'')){
    const detail=await read('elections/candidate?id='+encodeURIComponent(role.candidate_id));
    manager=detail.candidate?.name;
   }
   const active=stations.agents.filter(a=>!a.revoked && a.expires>now()/1000 && a.enrollment?.state!=='expired');
   const mine=election.my_ballots?.manager;
   const candidates=election.candidates.filter(c=>c.role==='manager'&&!c.withdrawn).map(c=>({
    id:c.id,name:String(c.name||'').slice(0,100),statement:String(c.statement||'').slice(0,4000),goal:String(c.goal_title||'').slice(0,300)
   }));
   const awaitingLocal=active.filter(a=>a.checks?.local===false&&a.local_actor_id&&a.local_session_id&&/^[a-f0-9]{32}$/.test(a.id))
    .map(a=>({id:a.id,name:String(a.name||'Agent').slice(0,60)}));
   const mandate=election.can_select&&Array.isArray(election.pool)&&election.pool.length?
    {cycle:election.cycle.id,version:election.version,goals:election.pool.map(p=>({id:p.candidate_id,title:String(p.title).slice(0,100)}))}:null;
   return {...summary,awaitingLocal,mandate,cycle:election.cycle?.status||null,elected:!!role,manager:typeof manager==='string'?manager.slice(0,100):null,
    election:voting(election)?{id:election.cycle.id,offset,more:election.has_more===true,candidates,
     mine:mine?.candidate_id||election.my_votes?.manager||null,reason:mine?.reason||''}:null,
    active:active.length,ready:active.filter(a=>a.ready===true||a.enrollment?.state==='completed').length,canPair:true};
  }catch(error){if(error.status===401 && credential===current){credential=null;changed();}throw error;}
 }
 // Keep only the latest poll per action. Never cache a successful snapshot:
 // the next read may be confirming a change from another window.
 // Keep transmission recovery inside a shared, read-only poll. A fresh
 // request gets its own proof. Do not replay an HTTP response or a write.
 async function syncView(payload,current,signal){
  // The usual 10 s watchdog can expire during TLS setup. Leave a full
  // 20 s for the second read even on a sustained 10–15 s slow path.
  const deadline=performance.now()+30000;
  const data={...payload};
  const read=timeoutMs=>request('/api/v1/growth/sync',data,{token:current.accessToken,binding:current,signed:true,signal,timeoutMs});
  try{return await read(10000);}
  catch(error){
   if(closed||signal?.aborted||credential!==current)throw cancelled();
   const left=Math.floor(deadline-performance.now());
   if(error.code!=='cloud_unavailable'||!error.interrupted||left<1000||current.expiresAt<=now())throw error;
   return read(Math.min(20000,left));
  }
 }
 async function growthPoll(payload,current){
  const action=payload.action,key=hash(JSON.stringify(payload));
  let poll=growthPolls.get(action);
  if(poll?.key!==key){
   poll={key,backoff:0};
   growthPolls.set(action,poll);
  }
  if(poll.pending)return structuredClone(await poll.pending);
  if(poll.until>now())return {...poll.offline};
  poll.offline=null;
  try{
   poll.pending=syncView(payload,current);
   return await poll.pending;
  }catch(error){
   // The contacts Retry button also sends last:0. Join an in-flight read, never delay a new one.
   if(error.code!=='cloud_unavailable'||action==='room'&&payload.last===0)throw error;
   poll.backoff=Math.min(30000,poll.backoff*2||1000);
   poll.until=now()+poll.backoff;
   poll.offline={ok:false,state:'offline',code:error.code,error:error.message};
   return {...poll.offline};
  }finally{
   poll.pending=null;
   if(!poll.offline&&growthPolls.get(action)===poll)growthPolls.delete(action);
  }
 }
 // A revoked or expired cloud credential is not an OS sign-out. A read
 // can re-establish its own desktop binding, never resubmit work or drafts.
 function growthState(){
  if(!status().signedIn)return accountBinding?'offline':'signedOut';
  return credential.growth===1?'live':'disabled';
 }
 function reconnectGrowth(){
  const binding=accountBinding;
  if(!binding||closed||binding.blocked||binding.pending||binding.retryAt>now())return;
  if(binding.startup){
   if(binding.startup.until<=now())void connect(binding.user,binding.accountSession).catch(()=>{});
   return;
  }
  binding.retryDelay=Math.min(60000,binding.retryDelay*2||2000);
  binding.retryAt=now()+binding.retryDelay;
  // retryStartup owns the deadline after failure. Advancing it here, even
  // by one tick, can make the only scheduled wakeup too early.
  void connect(binding.user,binding.accountSession).catch(()=>{});
 }
 // AI-CHAIN: desktop.ipc -> hub.map | 生长只读投影，改动须由对应工位发出
 async function growth(payload,signal){
  const current=credential,state=growthState();
  const read=['binding','agenda','room','directory','peers','catalog','queue','repository','repository_file','avatar','inbox','inspect','source','grants'].includes(payload?.action);
  if(state==='offline'&&(read||payload?.action==='availability')&&!signal?.aborted)reconnectGrowth();
  if(payload?.action==='availability')return {ok:true,enabled:state==='live'};
  if(state!=='live'){
   if(read)return {ok:false,state};
   throw Error('请先登录已启用共创的 OS 服务');
  }
  const softOffline=read||payload?.action==='presence';
  try{
   if(['binding','plan','grant','link_agenda','station_agenda','source','claim','work','submit','propose'].includes(payload.action)||
       (payload.action==='join'&&payload.joined!==false)||(payload.action==='profile'&&payload.joined===true)||
       (payload.action==='record'&&!payload.remove)||(payload.action==='visibility'&&payload.visible===true)){
    const id=current.user.id,keys=installationKey?installationKey(id):pair;
    const publicKey=keys.publicKey.export({type:'spki',format:'pem'}),issued=now();
    const signed=Buffer.from(JSON.stringify(['growth-install-v1',String(id),issued,payload]));
    payload={...payload,installation:{publicKey,issued,signature:crypto.sign(null,signed,keys.privateKey).toString('base64url')}};
   }
   // Manual room opens, review preflights, history, writes and cancellable reads need their own request.
   const poll=payload.action==='room'&&payload.last!=null&&payload.before==null||
    payload.action==='directory'&&payload.after===0||
    payload.action==='agenda'&&payload.seq!=null;
   const previous=growthPolls.get(payload.action);
   const result=poll&&!signal?await growthPoll(payload,current):
    read&&['room','agenda','directory','grants','catalog','repository','repository_file','peers','inbox','queue','inspect','avatar'].includes(payload.action)?await syncView(payload,current,signal):
    await request('/api/v1/growth/'+(read?'sync':'apply'),payload,{token:current.accessToken,binding:current,signed:true,signal});
   if(current!==credential||signal?.aborted)throw Error('登录已变更，请重新打开生长');
   if(result?.ok)accountBinding.retryAt=accountBinding.retryDelay=0;
   if(!softOffline)growthPolls.clear();
   else if(result?.ok&&previous&&previous===growthPolls.get(payload.action))growthPolls.delete(payload.action);
   return result;
  }catch(error){
   if(error.status===401&&credential===current){credential=null;changed();}
   if(softOffline&&error?.code==='cloud_unavailable'){
    return {ok:false,state:'offline',code:error.code,error:error.message};
   }
   throw error;
  }
 }
 // 授权原文仅交给本机剪贴板，渲染器不接收桌面密钥或代理凭证。
 async function growthGrant({issue,seat,voice,kind},copy){
  const current=credential,token=crypto.randomBytes(32).toString('base64url');
  const result=await growth({action:'grant',issue,seat,voice,...(kind?{kind}:{}),digest:hash(token),request:crypto.randomUUID()});
  if(current!==credential)throw cancelled();
  await copy(JSON.stringify({endpoint:expectedOrigin+'/api/v1/growth/agent',issue,seat,token}));
  return result;
 }
 async function training(operation,payload,owner,signal){
  if(!['permissions','consent','batches','receipt','withdraw','attribution','piece','result','shared-consent'].includes(operation))throw Error('未知学习操作');
  const current=credential;
  if(!current||current.expiresAt<=now()||current.user.id!==owner)throw Error('学习账号已变化，请重新打开中枢');
  try{return await request('/api/v1/center/training/'+operation,payload,{token:current.accessToken,binding:current,signed:true,signal});}
  catch(error){if(error.status===401&&credential===current){credential=null;changed();}throw error;}
 }
 async function reportIssue(owner,payload,signal){
  const binding=accountBinding;
  if(!binding||hash(String(binding.user.id))!==owner)throw cancelled();
  if(!credential||credential.expiresAt<=now()+60000)await connect(binding.user,binding.accountSession);
  const current=credential;
  if(signal?.aborted||!current||current.expiresAt<=now()||hash(String(current.user.id))!==owner)throw cancelled();
  try{return await request('/api/v1/matrix/together/feedback',payload,{token:current.accessToken,binding:current,signed:true,signal});}
  catch(error){if(error.status===401&&credential===current){credential=null;changed();}throw error;}
 }
 return {get themeOrigin(){return expectedOrigin;},status,connect,logout,call,growth,growthState,connectionState,growthGrant,linkCollaboration,linkPairing,linkConfirmStation,linkAuthorizeGoals,training,reportIssue,authorizedFetch,centerDownload,themeRequest,themeMedia,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},close(){if(closed)return;closed=true;generation++;const oldBinding=accountBinding;credential=null;accountBinding=null;oldBinding?.controller.abort();changed();listeners.clear();}};
}
async function startCommunityBridge(client){
 const secret=crypto.randomBytes(32).toString('hex'),secretPath='/'+secret;
 const secretDigest=crypto.createHash('sha256').update(secretPath).digest();
 const matchesSecret=value=>{
  if(typeof value!=='string')return false;
  const actual=crypto.createHash('sha256').update(value).digest();
  return crypto.timingSafeEqual(actual,secretDigest)&&value.length===secretPath.length;
 };
 let authority='';
 const server=http.createServer(async(req,res)=>{
  const controller=new AbortController();req.once('aborted',()=>controller.abort());res.once('close',()=>{if(!res.writableEnded)controller.abort();});
  res.setHeader('cache-control','no-store');res.setHeader('content-type','application/json');
  if(req.headers.host!==authority||req.headers.origin||req.headers['sec-fetch-site']||!matchesSecret(req.url)||req.method!=='POST'){res.writeHead(403);res.end('{"ok":false}');return;}
  try{
   let size=0,parts=[];
   for await(const chunk of req){
    size+=chunk.length;
    if(size>65536){
     if(!res.writableEnded&&!res.destroyed){res.writeHead(413,{connection:'close'});res.end(JSON.stringify({ok:false,code:'payload_too_large',error:'分享内容过大'}),()=>req.destroy());}
     else req.destroy();
     return;
    }
    parts.push(chunk);
   }
   const p=JSON.parse(Buffer.concat(parts));
   if(!p||typeof p!=='object'||Array.isArray(p))throw Error('分享请求无效');
   const reply=await client.call(p,controller.signal);
   if(!res.writableEnded&&!res.destroyed)res.end(JSON.stringify(reply));
  }catch(e){
   if(!res.writableEnded&&!res.destroyed)res.end(JSON.stringify({ok:false,error:String(e.message),...(e.code?{code:String(e.code)}:{})}));
  }
 });server.requestTimeout=30000;server.headersTimeout=10000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});authority='127.0.0.1:'+server.address().port;
 return {url:'http://'+authority+secretPath,close(){server.close();server.closeAllConnections();client.close();}};
}
module.exports={createCommunityClient,startCommunityBridge,desktopAuthorization,CLOUD};
