'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createOfficialAccount,ACCOUNT}=require('../host/official-account.cjs');

function fixture(t,cookieList,reply){
 const cookies=new EventEmitter(),calls=[],events=[];
 cookies.get=async()=>cookieList;
 const api={cookies,setPermissionRequestHandler(){},setPermissionCheckHandler(){},
  fetch:async(url,options)=>{
   const route=new URL(url).pathname;
   calls.push([options.method,route]);
   const data=reply(route);
   return typeof data==='number'?new Response(null,{status:data}):Response.json({success:true,data});
  }};
 const account=createOfficialAccount({session:{fromPartition:()=>api},onChange:s=>events.push(s)});
 t.after(()=>account.close());
 return {account,cookies,calls,events};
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
