'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createOfficialAccount,ACCOUNT}=require('../host/official-account.cjs');

function fixture(t,cookieList,reply,options={}){
 const cookies=new EventEmitter(),calls=[],events=[];
 cookies.get=async()=>cookieList;
 const api={cookies,setPermissionRequestHandler(){},setPermissionCheckHandler(){},
  fetch:async(url,options)=>{
   const route=new URL(url).pathname;
   calls.push([options.method,route]);
   const data=reply(route);
   return typeof data==='number'?new Response(null,{status:data}):Response.json({success:true,data});
  }};
 const account=createOfficialAccount({session:{fromPartition:()=>api},onChange:s=>events.push(s),...options});
 t.after(()=>account.close());
 return {account,cookies,calls,events,api};
}

test('startup skips unrelated or expired site cookies, including preference changes',async t=>{
 for(const rows of [[],[{name:'theme'}],[{name:'session',expirationDate:1}]]){
  const {account,cookies,calls,events}=fixture(t,rows,()=>403);
  const start=await account.refresh();
  assert.equal(start.signedIn,false);
  assert.equal(start.refreshError,'');
  cookies.emit('changed',null,{domain:new URL(ACCOUNT).hostname,name:'theme'});
  assert.equal(events.length,1);
  assert.deepEqual(calls,[]);
 }
});

test('startup loads public metadata, permits retry after a refusal, and distinguishes expired login',async t=>{
 let failure=403;
 const {account,calls}=fixture(t,[{name:'session'}],route=>{
  if(failure)return failure;
  if(route==='/api/token/')return {items:[{id:27,status:1,name:'样本',unlimited_quota:true}]};
  return {id:11,status:1,display_name:'样本账号'};
 });
 assert.equal((await account.refresh()).refreshError,'账号服务拒绝访问（403）');
 failure=0;
 const active=await account.refresh();
 assert.ok(active.signedIn&&active.verifiedAt);
 assert.equal(active.refreshError,'');
 assert.deepEqual(active.tokens.map(row=>row.id),['27']);
 assert.deepEqual(calls.slice(1),[['GET','/api/aieyra/session'],['GET','/api/user/self'],['GET','/api/token/']]);
 failure=403;
 const denied=await account.refresh();
 assert.ok(denied.signedIn&&denied.refreshError);
 assert.deepEqual(denied.tokens,active.tokens);
 failure=503;
 assert.match((await account.refresh()).refreshError,/503/);
 failure=401;
 const expired=await account.refresh();
 assert.equal(expired.signedIn,false);
 assert.equal(expired.refreshError,'');
 assert.deepEqual(expired.tokens,[]);
});

test('passive views share account checks while explicit refresh and cookie changes still verify immediately',async t=>{
 t.mock.timers.enable({apis:['setTimeout','Date'],now:1700000000000});
 let id=31,offline=false;
 const {account,cookies,calls}=fixture(t,[{name:'session'}],route=>offline?503:route==='/api/token/'?[]:{id,status:1});
 await Promise.all(Array.from({length:12},()=>account.refreshIfNeeded()));
 assert.equal(calls.length,3);
 for(let n=0;n<5;n++)assert.equal((await account.refreshIfNeeded()).user.id,'31');
 assert.equal(calls.length,3);
 t.mock.timers.tick(15001);
 offline=true;
 assert.match((await account.refreshIfNeeded()).error,/503/);
 for(let n=0;n<5;n++)assert.match((await account.refreshIfNeeded()).error,/503/);
 assert.equal(calls.length,4);
 offline=false;
 assert.equal((await account.refresh()).refreshError,'');
 assert.equal(calls.length,7);
 id=41;
 cookies.emit('changed',null,{domain:new URL(ACCOUNT).hostname,name:'session'});
 assert.equal((await account.refreshIfNeeded()).user.id,'41');
 assert.equal(calls.length,10);
});

test('reopening a passive view retains a community failure only until its independent connection recovers',async t=>{
 let signedIn=false,connects=0;
 const community={status:()=>({signedIn}),async connect(){connects++;throw Error('共创服务未连接');}};
 const {account,calls}=fixture(t,[{name:'session'}],route=>route==='/api/token/'?[]:{id:30,status:1},{community});
 assert.equal((await account.refreshIfNeeded()).communityError,'共创服务未连接');
 const retry=await account.refreshIfNeeded();
 assert.equal(retry.communityError,'共创服务未连接');
 assert.equal(retry.signedIn,true);
 signedIn=true;
 const live=await account.refreshIfNeeded();
 assert(!live.communityError);
 assert(live.community.signedIn);
 assert.equal(connects,1);
 assert.equal(calls.length,3);
});

test('rate-limited metadata honours Retry-After without invalidating a verified login or losing the error',async t=>{
 t.mock.timers.enable({apis:['setTimeout','Date'],now:1700000000000});
 const {api,account}=fixture(t,[{name:'session'}],route=>route==='/api/token/'?[]:{id:16,status:1});
 await account.refresh();
 let reads=0;
 const request=api.fetch;
 api.fetch=async(...args)=>++reads===1?new Response(null,{status:429,headers:{'Retry-After':'45'}}):request(...args);
 const failed=await account.refresh();
 assert.equal(failed.signedIn,true);assert.match(failed.refreshError,/429/);
 assert.equal(account.refreshStatus(),'temporary');
 t.mock.timers.tick(44999);
 assert.match((await account.refreshIfNeeded()).error,/429/);
 assert.equal(reads,1);
 t.mock.timers.tick(1);await new Promise(r=>setImmediate(r));
 assert.equal(reads,4);
 assert.equal(account.status().refreshError,'');
 assert.equal(account.refreshStatus(),'ready');
});

test('a forbidden account refresh is coalesced, preserved and classified separately from model authentication',async t=>{
 const {classifyNotice}=await import('../ui/runtime-immune.mjs');
 const cookies=new EventEmitter();
 cookies.get=async()=>[{name:'session'}];
 let calls=0;
 const fake={cookies,setPermissionRequestHandler(){},setPermissionCheckHandler(){},
  fetch:async()=>{calls++;return {ok:false,status:403};}};
 const account=createOfficialAccount({session:{fromPartition:()=>fake}});
 t.after(()=>account.close());
 const [first,next]=await Promise.all([account.refresh(),account.refresh()]);
 assert.equal(calls,1);
 assert.equal(first.error,'账号服务拒绝访问（403）');
 assert.equal(next.error,first.error);
 for(const text of [first.error,'账号服务暂时不可用（403）']){
  const record=classifyNotice({text});
  assert.equal(record.source,'运行区 · 账号');
  assert.match(record.reason,/访问权限/);
  assert.doesNotMatch(record.reason,/备用模型/);
 }
 assert.match(classifyNotice({text:'模型服务验证失败（401）'}).reason,/凭据/);
});

test('usage rows only project public summary fields and require a timestamp',async t=>{
 const {officialLog}=require('../host/official-account.cjs');
 assert.equal(officialLog({}),null);
 const result=officialLog({id:4,created_at:10,model_name:'test',content:'unused text',other:{note:'unused text'}});
 assert.equal(result.id,'4');
 assert.equal(result.model,'test');
 assert.doesNotMatch(JSON.stringify(result),/unused text/);
});

test('a Workbench-only account can order without retrieving a key and stale offers stop before billing',async t=>{
 let user=11,multiplier=1;
 const {account,calls}=fixture(t,[{name:'session'}],path=>{
  if(path==='/api/token/')return {items:[{id:31,status:1,system_managed:true}]};
  if(path==='/api/user/workbench-models')return {'IMAGE图片':[{kind:'image',name:'gpt-image-2.6',multiplier,capabilities:{edit:true}}]};
  if(path==='/pg/workbench')return [{b64_json:'account-fixture'}];
  return {id:user,status:1,display_name:'测试'};
 });
 const call=args=>account.canvasImages('proj-iris',args,new AbortController().signal);
 assert.deepEqual((await call({action:'catalog'})).models,[]);
 const state=await account.refresh();
 assert.equal(state.tokens[0].usable,false);
 const first=(await call({action:'catalog'})).models[0];
 const draw={action:'draw',model:first.model,ref:first.ref,payload:{prompt:'one frame'}};
 assert.ok((await call(draw)).paid);
 multiplier=1.5;
 const next=(await call({action:'catalog',refresh:true})).models[0];
 assert.notEqual(first.ref,next.ref);
 assert.ok((await call(draw)).rejected);
 user=12;await account.refresh();
 assert.ok((await call({...draw,ref:next.ref})).rejected);
 assert.deepEqual(calls.filter(([method])=>method==='POST'),[['POST','/pg/workbench']]);
});

test('keys() does not let single-key sync swallow concurrent or immediate full sync or force refresh',async t=>{
 let releaseKey10;
 const key10Gate=new Promise(r=>{releaseKey10=r;});
 let sessionFetches=0,keyFetches=[];
 const cookies=new EventEmitter();
 cookies.get=async()=>[{name:'session'}];
 const api={cookies,setPermissionRequestHandler(){},setPermissionCheckHandler(){},
  fetch:async(url,options)=>{
   const route=new URL(url).pathname;
   if(route==='/api/aieyra/session'){sessionFetches++;return Response.json({success:true,data:{id:11,status:1,display_name:'测试'}});}
   if(route==='/api/user/self')return Response.json({success:true,data:{id:11,status:1,display_name:'测试'}});
   if(route==='/api/token/')return Response.json({success:true,data:{items:[{id:10,status:1,name:'K10',unlimited_quota:true},{id:20,status:1,name:'K20',unlimited_quota:true}]}});
   if(route==='/api/token/10/key'&&options.method==='POST'){
    keyFetches.push('10');
    if(keyFetches.filter(x=>x==='10').length===1)await key10Gate;
    return Response.json({success:true,data:{key:'sk-100000000000000010'}});
   }
   if(route==='/api/token/20/key'&&options.method==='POST'){
    keyFetches.push('20');
    return Response.json({success:true,data:{key:'sk-200000000000000020'}});
   }
   return new Response(null,{status:404});
  }};
 const account=createOfficialAccount({session:{fromPartition:()=>api}});
 t.after(()=>account.close());
 await account.refresh();
 assert.equal(sessionFetches,1);

 // Start single-key sync (#10), then concurrently invoke full sync and force refresh.
 const pSingle=account.keys({token_id:'10'});
 await new Promise(r=>setImmediate(r));
 const pFull=account.keys();
 const pForce=account.keys({refresh:true});
 releaseKey10();
 const [rSingle,rFull,rForce]=await Promise.all([pSingle,pFull,pForce]);
 assert.ok(rSingle.keyMasks['10'],'single-key sync must return mask for #10');
 assert.ok(rFull.keyMasks['20'],'concurrent full sync must not be swallowed by single-key sync');
 assert.ok(rForce.keyMasks['10']&&rForce.keyMasks['20'],'concurrent force sync must populate all usable keys');
 assert.ok(sessionFetches>=2,'force refresh must re-verify session even when queued behind non-force sync');

 // Counterexample: single-key sync after a reset must NOT throttle an immediate full sync within 3s.
 const account2=createOfficialAccount({session:{fromPartition:()=>api}});
 t.after(()=>account2.close());
 keyFetches=[];
 await account2.refresh();
 await account2.keys({token_id:'10'});
 assert.deepEqual(keyFetches,['10']);
 const fullAfterSingle=await account2.keys();
 assert.ok(keyFetches.includes('20'),'immediate full sync after single-key sync must not be skipped by 3s throttle');
 assert.ok(fullAfterSingle.keyMasks['10']&&fullAfterSingle.keyMasks['20']);
});

test('officialLog ignores out-of-range timestamps and boolean coercions, and request rejects JSON null/empty body cleanly',async t=>{
 const {officialLog}=require('../host/official-account.cjs');
 assert.equal(officialLog({id:1,created_at:1e16}),null,'out-of-range timestamp must return null instead of throwing RangeError');
 assert.equal(officialLog({id:2,created_at:-100}),null,'negative timestamp must be rejected');
 assert.equal(officialLog({id:3,created_at:true}),null,'boolean created_at must not coerce to 1');
 const row=officialLog({id:4,created_at:1700000000,prompt_tokens:true,completion_tokens:false,quota:false,use_time:true});
 assert.equal(row.input,0);
 assert.equal(row.output,0);
 assert.equal(row.cost,null);
 assert.equal(row.duration_ms,null);

 const cookies=new EventEmitter();
 cookies.get=async()=>[{name:'session'}];
 let bodyText='null';
 const api={cookies,setPermissionRequestHandler(){},setPermissionCheckHandler(){},
  fetch:async()=>bodyText===null?new Response(null,{status:204}):new Response(bodyText,{status:200,headers:{'content-type':'application/json'}})};
 const account=createOfficialAccount({session:{fromPartition:()=>api}});
 t.after(()=>account.close());
 const nullRes=await account.refresh();
 assert.match(nullRes.refreshError,/响应格式不正确/);
 bodyText=null;
 const emptyRes=await account.refresh();
 assert.match(emptyRes.refreshError,/响应格式不正确/);
});

test('account switch disconnects the previous community before the next exchange',async t=>{
 let id=11,bound='';
 const order=[];
 const community={
  status:()=>bound,
  async logout(){order.push('logout');bound='';await Promise.resolve();throw Error('offline');},
  async connect(user){
   order.push('connect '+user.id);
   bound=user.id;
   await new Promise(resolve=>setImmediate(resolve));
   if(bound!==user.id)throw Error('cancelled');
  },
 };
 const {account}=fixture(t,[{name:'session'}],route=>route==='/api/token/'?[]:{id,status:1},{community});
 assert.equal((await account.refresh()).community,'11');
 id=12;
 const next=await account.refresh();
 assert.equal(next.user.id,'12');
 assert.equal(next.community,'12');
 assert.equal(next.communityError,'');
 assert.deepEqual(order,['connect 11','logout','connect 12']);
});

for(const failure of ['settings','partition']){
 test('logout keeps a failed '+failure+' cleanup signed out until retry',async t=>{
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-account-clear-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const config=path.join(dir,'config.json');
  fs.writeFileSync(config,JSON.stringify({language:'zh-CN',official_account:{}}));
  const rows=[{name:'session',domain:new URL(ACCOUNT).hostname,value:'fixture'}];
  const {account,api,cookies,calls}=fixture(t,rows,route=>route==='/api/token/'?[]:{id:11,status:1},{config});
  let broken=false,sets=0;
  cookies.set=async c=>{sets++;rows.push(c);};
  api.clearStorageData=async()=>{
   if(broken&&failure==='partition')throw Error('private storage error');
   rows.length=0;
  };
  const human=require('../src/user-connections.cjs'),persist=human.persist;
  t.mock.method(human,'persist',(file,change)=>{
   if(broken&&failure==='settings'&&change===human.disconnectOfficialAccount)throw Error('private settings error');
   return persist(file,change);
  });
  assert.equal((await account.refresh()).signedIn,true);
  const before=calls.length;
  broken=true;
  await assert.rejects(account.logout(),/清理/);
  const held=await account.refresh();
  assert.equal(held.signedIn,false);
  assert.match(held.refreshError,/清理/);
  assert.doesNotMatch(held.refreshError,/private/);
  assert.equal(calls.length,before);
  broken=false;
  assert.equal((await account.refresh()).signedIn,false);
  assert.equal(sets,0);
  assert.equal(rows.length,0);
  assert.equal(calls.length,before);
  assert.deepEqual(require('../src/config.cjs').load(config).settings.official_account||{},{});
 });
}

test('administrator sync uses one verified batch, ignores managed tokens and does not wait for community',async t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-account-batch-')),config=path.join(dir,'config.json');
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 fs.writeFileSync(config,'{}');
 let resume,mode='ok',id=15,calls=0;
 const community={status:()=>({}),connect:()=>new Promise(r=>{resume=r;})};
 const {account,api}=fixture(t,[{name:'session'}],()=>404,{config,community});
 api.fetch=async(url,opts)=>{
  const u=new URL(url);
  const ok=data=>Response.json({success:true,data});
  if(u.pathname==='/api/aieyra/session'||u.pathname==='/api/user/self')return ok({id,status:1,role:100});
  if(u.pathname==='/api/token/')return ok({total:4,items:u.searchParams.get('p')==='1'?
   [{id:12,status:1},{id:13,status:1,system_managed:true}]:[{id:14,status:2},{id:15,status:1}]});
  assert.equal(u.pathname,'/api/token/batch/keys');
  assert.equal(opts.method,'POST');assert.equal(opts.headers['New-Api-User'],'15');
  assert.deepEqual(JSON.parse(opts.body),{ids:[12,15]});
  calls++;
  if(mode==='denied')return new Response(null,{status:403});
  if(mode==='stall')return new Response(new ReadableStream());
  return ok({keys:mode==='partial'?{12:'sk-wrong-key-partial'}:{15:'sk-test-key-second-2222',12:'test-key-first-1111'}});
 };
 const startup=account.refresh();
 while(!resume)await new Promise(r=>setImmediate(r));
 const result=await account.keys({refresh:true});
 assert.equal(calls,1);assert.equal(result.keysNotice,'已同步 2 把 Key');
 assert.deepEqual(result.keyMasks,{12:'sk-••••••1111',15:'sk-••••••2222'});
 assert(!JSON.stringify(result).includes('test-key-'));
 assert(!JSON.stringify(account.status()).includes('test-key-'));
 resume();await startup;
 const drafts=()=>JSON.parse(fs.readFileSync(config,'utf8')).aieyra_key_drafts;
 const saved=drafts();assert.equal(saved['12'].api_key,'sk-test-key-first-1111');
 mode='partial';await assert.rejects(account.keys({refresh:true}),/不完整/);
 mode='denied';await assert.rejects(account.keys({refresh:true}),/403/);
 assert.equal(calls,3);assert.deepEqual(drafts(),saved);
 mode='stall';
 t.mock.timers.enable({apis:['setTimeout']});
 const blocked=account.keys({refresh:true});
 while(calls<4)await new Promise(r=>setImmediate(r));
 const failed=assert.rejects(blocked,/超时/);
 t.mock.timers.tick(15001);await failed;t.mock.timers.reset();
 assert.deepEqual(drafts(),saved);
 mode='ok';await account.keys({refresh:true});assert.equal(calls,5);
 id=16;await assert.rejects(account.keys({refresh:true}),/账号已变化/);
 assert.equal(calls,5);assert.deepEqual(account.status().keyMasks,{});
});

test('verified OS login starts community before Key metadata and survives a denied catalogue',async t=>{
 let bound='';
 const community={status:()=>({signedIn:!!bound}),connect:async user=>{bound=user.id;},logout:()=>{bound='';}};
 const {account}=fixture(t,[{name:'session'}],route=>{
  if(route==='/api/token/'){assert.equal(bound,'11');return 403;}
  return {id:11,status:1};
 },{community});
 const state=await account.refresh();
 assert.equal(state.refreshError,'');assert.match(state.keysNotice,/Key.*403/);
 assert.equal(state.signedIn,true);
 assert.equal(state.community.signedIn,true);
 assert.deepEqual(state.tokens,[]);
});

test('New API profile stays separate from the login and local avatar',async t=>{
 const profile={username:'星尘',signature:'探索',avatar:'data:image/webp;base64,YWJj'};
 const {account}=fixture(t,[{name:'session'}],route=>route==='/api/token/'?{items:[]}:
    {id:11,status:1,username:'alice',display_name:'Display',aieyra_profile:profile});
 const {user}=await account.refresh();
 assert.equal(user.username,'alice');assert.equal(user.nickname,'星尘');assert.equal(user.signature,'探索');
 assert.equal(user.avatar,profile.avatar);
 profile.avatar='https://example.invalid/photo';
 assert.equal((await account.refresh()).user.avatar,'');
});

test('Key 目录 401、异常或分页失败只影响目录，保留同账号完整快照与 Link',async t=>{
 let id=11,mode='ok',logouts=0,page=0,owner;
 const community={status:()=>({signedIn:!!owner}),connect:async u=>{owner=u.id;},logout(){logouts++;owner=null;}};
 const {account,calls}=fixture(t,[{name:'session'}],route=>{
  if(route!=='/api/token/')return {id,status:1};
  if(mode==='fail')throw Error('private detail');
  if(mode==='partial')return ++page===1?{items:[{id:28,status:1}],total:2}:401;
  return mode==='ok'?{items:[{id:27,status:1}]}:401;
 },{community});
 const active=await account.refresh();
 for(mode of ['denied','partial','fail']){
  const state=await account.refresh();
  assert.equal(state.signedIn,true);assert.ok(state.verifiedAt);
  assert.equal(state.remoteAccount.sessionKey,active.remoteAccount.sessionKey);
  assert.equal(state.refreshError,'');assert.equal(account.refreshStatus(),'ready');
  assert.match(state.keysNotice,/Key/);assert.doesNotMatch(state.keysNotice,/private/);
  assert.deepEqual(state.tokens,active.tokens);assert.equal(logouts,0);
  assert.equal(state.community.signedIn,true);
 }
 await assert.rejects(account.keys({refresh:true}),/Key 目录/);
 assert.ok(calls.every(([method])=>method==='GET'));
 id=12;mode='denied';const changed=await account.refresh();
 assert.equal(changed.user.id,'12');assert.deepEqual(changed.tokens,[]);
 assert.equal(logouts,1);assert.equal(owner,'12');
 mode='ok';assert.equal((await account.refresh()).keysNotice,'');
});

test('已登录账号换 Cookie 复验短断后自动恢复，共创只重接一次，真正 401 才失效',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let failure=0,bound='',connections=0;
 const community={status:()=>({signedIn:!!bound}),logout:()=>{bound='';},
  connect:async u=>{bound=u.id;connections++;}};
 const {account,cookies,calls}=fixture(t,[{name:'session'}],route=>{
  if(route==='/api/user/self'&&failure)return failure;
  return route==='/api/token/'?[]:{id:10,status:1};
 },{community});
 await account.refresh();failure=503;
 cookies.emit('changed',null,{domain:new URL(ACCOUNT).hostname,name:'session'});
 t.mock.timers.tick(500);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(account.status().signedIn,true);assert.equal(account.refreshStatus(),'temporary');
 assert.equal(account.status().remoteAccount,null);
 failure=0;t.mock.timers.tick(3000);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(account.status().community.signedIn,true);assert.equal(connections,2);
 assert.equal(account.refreshStatus(),'ready');
 failure=401;assert.equal((await account.refresh()).signedIn,false);
 const count=calls.length;t.mock.timers.tick(30000);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.length,count);assert.equal(bound,'');
});

test('换 Cookie 后复验长断，保留早期退避，整分钟限频，恢复后只连接一次',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const tick=async ms=>{t.mock.timers.tick(ms);await new Promise(resolve=>setImmediate(resolve));};
 let offline=false,connections=0,bound=false;
 const community={status:()=>({signedIn:bound}),logout(){bound=false;},async connect(){connections++;bound=true;}};
 const {account,cookies,calls}=fixture(t,[{name:'session'}],route=>{
  if(offline)return 503;
  return route==='/api/token/'?[]:{id:12,status:1};
 },{community});
 await account.refresh();
 calls.length=0;offline=true;
 cookies.emit('changed',null,{domain:new URL(ACCOUNT).hostname,name:'session'});
 for(const delay of [500,3000,15000,60000,60000]){
  const count=calls.length;
  await tick(delay-1);assert.equal(calls.length,count);
  await tick(1);assert.equal(calls.length,count+1);
  assert.equal(account.refreshStatus(),'temporary');
  assert.equal(account.status().remoteAccount,null);
  assert.equal(bound,false);
 }
 assert.ok(calls.every(([method,route])=>method==='GET'&&route==='/api/aieyra/session'));
 offline=false;
 await tick(60000);
 assert.equal(account.refreshStatus(),'ready');assert.equal(bound,true);assert.equal(connections,2);
 assert.deepEqual(calls.slice(-3),[['GET','/api/aieyra/session'],['GET','/api/user/self'],['GET','/api/token/']]);
 const count=calls.length;
 await tick(180000);assert.equal(calls.length,count);
});

test('长断后的重试随注销、退出、切号和明确拒绝停止，不与手动复验并发',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const tick=async ms=>{t.mock.timers.tick(ms);await new Promise(resolve=>setImmediate(resolve));};
 for(const end of ['logout','close','switch','denied','expired','manual']){
  let failure=0,id=40;
  const {account,cookies,calls,api}=fixture(t,[{name:'session'}],route=>failure||(route==='/api/token/'?[]:{id,status:1}));
  api.clearStorageData=async()=>{};
  await account.refresh();calls.length=0;failure=503;
  await account.refresh();await tick(3000);await tick(15000);
  assert.equal(calls.length,3);
  failure=0;
  if(end==='logout'){await account.logout();assert.equal(account.refreshStatus(),'signedOut');}
  if(end==='close')account.close();
  if(end==='switch'){
   id=41;
   cookies.emit('changed',null,{domain:new URL(ACCOUNT).hostname,name:'session'});
   await tick(500);assert.equal(account.status().user.id,'41');
  }
  if(end==='denied'||end==='expired'){
   failure=end==='denied'?403:401;
   await tick(60000);assert.equal(account.refreshStatus(),end==='denied'?'forbidden':'expired');
  }
  if(end==='manual'){
   t.mock.timers.tick(60000);
   await Promise.all([account.refresh(),account.refresh()]);
   assert.equal(account.refreshStatus(),'ready');
   assert.equal(calls.length,6);
  }
  const count=calls.length;
  await tick(180000);assert.equal(calls.length,count,end);
 }
});

test('长断重试在途换号，旧复验完成后才核对新身份，迟到结果不能接入',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const tick=async ms=>{t.mock.timers.tick(ms);await new Promise(resolve=>setImmediate(resolve));};
 const connected=[];
 const community={status:()=>null,connect:async u=>connected.push(u.id)};
 let offline=true;
 const {account,cookies,calls,api}=fixture(t,[{name:'session'}],route=>
  offline?503:route==='/api/token/'?[]:{id:42,status:1},{community});
 await account.refresh();await tick(3000);await tick(15000);
 const fetch=api.fetch;
 let resume;
 api.fetch=()=>new Promise(resolve=>{resume=resolve;});
 await tick(60000);
 assert.equal(account.refreshStatus(),'checking');
 offline=false;api.fetch=fetch;
 cookies.emit('changed',null,{domain:new URL(ACCOUNT).hostname,name:'session'});
 await tick(500);assert.equal(calls.length,3);
 resume(Response.json({success:true,data:{id:41,status:1}}));
 await tick(0);await tick(500);
 assert.deepEqual(connected,['42']);
 await tick(180000);assert.equal(calls.length,6);
});

test('startup retries transient metadata only, without repeating a denied login',async t=>{
 let unavailable=true;
 const {account,calls}=fixture(t,[{name:'session'}],route=>unavailable?503:
    route==='/api/token/'?{items:[]}:{id:47,status:1,username:'Yuan_06'});
 assert.match((await account.refresh()).refreshError,/503/);
 assert.equal(account.refreshStatus(),'temporary');
 unavailable=false;
 const denied=fixture(t,[{name:'session'}],()=>403);
 await denied.account.refresh();
 await new Promise(resolve=>setTimeout(resolve,3400));
 assert.equal(account.status().user?.username,'Yuan_06');
 assert.equal(account.refreshStatus(),'ready');
 assert.equal(denied.account.refreshStatus(),'forbidden');
 assert.equal(denied.calls.length,1);
 assert.equal(calls.filter(([,p])=>p==='/api/aieyra/session').length,2);
});
