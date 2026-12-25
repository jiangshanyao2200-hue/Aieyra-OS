'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createIrisWorkbench,workbenchOffers}=require('../host/iris-workbench.cjs');
const {tokenMetadata,GATEWAY,ACCOUNT}=require('../host/official-account.cjs');
const {startBrowserBridge}=require('../host/browser-bridge.cjs');
const image=(name,multiplier)=>({kind:'image',name,multiplier,capabilities:{edit:true,sizes:['1024x1024','3840x2160']}});
test('managed key is a system route, not an ordinary key or a display-name heuristic',()=>{
 for(const extra of [{system_managed:true},{group:'aieyra-workbench'}]){
  const t=tokenMetadata({id:9,name:'not shown',status:1,...extra});
  assert.equal(t.usable,false);assert.equal(t.managed,true);assert.equal(t.name,'Eyra Workbench');
 }
 assert.equal(tokenMetadata({id:1,name:'Eyra Workbench',status:1}).usable,true);
});
test('same-model group comparison is scoped, order independent and keeps zero rates',()=>{
 const a=image('gpt-image-2.6',1.55),b=image('gpt-image-2.6',1);
 const groups={B:[a],A:[b],auto:[image(a.name,undefined)],'IMAGE图片':[image('nano-banana-3',0),{kind:'chat',name:'not-image'}]};
 const rows=workbenchOffers(groups,'15');
 assert.deepEqual(rows.map(x=>[x.model,x.group,x.multiplier]),[[a.name,'A',1],['nano-banana-3','IMAGE图片',0]]);
 assert.equal(rows[0].ref,workbenchOffers({A:[b],B:[a]},'15')[0].ref);
 assert.notEqual(rows[0].ref,workbenchOffers({A:[b]},'16')[0].ref);
 assert.notEqual(rows[0].ref,workbenchOffers({A:[a]},'15')[0].ref);
});
test('private desktop bridge lists Key and Workbench separately, rejects a changed account and never retries an ambiguous bill',async t=>{
 let user='15',hits=0,fail=false,requests=0;
 const controllers=new Set();
 const options={identity:()=>({id:user,epoch:1,version:1,tokens:[{id:'8',usable:true}]}),controllers,
  connections:()=>[{id:'user-aieyra-8',account_id:'15',token_id:'8',base_url:GATEWAY,api_key:'ordinary-test',key_name:'管理员'}],
  request:async(path,opts)=>{
   requests++;
   if(path==='/models'){
    assert.equal(opts.origin,GATEWAY);return {data:[{id:'nano-banana-3'},{id:'gpt-image-2.6'},{id:'chat'},{id:'seedream-5.5'}]};
   }
   assert.equal(path,'/api/user/workbench-models');
   return {success:true,data:{'IMAGE图片':[image('gpt-image-2.6',1.55)]}};
  },
  accountSession:{async fetch(url,opts){
   hits++;
   assert.equal(url,ACCOUNT+'/pg/workbench');assert.equal(opts.headers['New-Api-User'],user);
   assert.equal(opts.headers['X-Workbench-Max-Ratio'],'1.55');
   assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.credentials,'include');
   assert.deepEqual(JSON.parse(opts.body),{model:'gpt-image-2.6',kind:'image',group:'IMAGE图片',prompt:'a single frame',quality:'high',format:'png'});
   if(fail)throw Error('transport unavailable');
   return Response.json({data:[{b64_json:'example'}]});
  }}};
 const client=createIrisWorkbench(options);
 const bridge=await startBrowserBridge({images:client.handle,close(){}});
 t.after(()=>bridge.close());
 const call=async args=>(await fetch(bridge.url,{method:'POST',headers:{'x-aieyra-canvas':'image'},body:JSON.stringify({owner:'proj-test',channel:'canvas-image',arguments:args})})).json();
 const [a,b]=await Promise.all([call({action:'catalog'}),call({action:'catalog'})]);
 assert.equal(requests,2);assert.equal(a.models.length,4);assert.deepEqual(a,b);
 assert.doesNotMatch(JSON.stringify(a),/ordinary-test|https:|token_id/);
 const offer=a.models.find(m=>m.ref);
 const q={action:'draw',ref:offer.ref,model:offer.model,payload:{group:'untrusted',user_id:4,quality:'high',format:'png',prompt:'a single frame'}};
 assert.equal((await call({...q,model:'wrong'})).rejected,true);
 assert.equal(hits,0);
 const reply=await call(q);
 assert.equal(JSON.parse(Buffer.from(reply.paid,'base64')).data.length,1);
 fail=true;
 assert.equal((await call(q)).unknown,true);assert.equal(hits,2);
 user='16';assert.equal((await call(q)).rejected,true);assert.equal(hits,2);assert.equal(controllers.size,0);
});
test('offline Workbench never takes the separately authorized Key catalog down with it',async()=>{
 const api=createIrisWorkbench({identity:()=>({id:'1',tokens:[{id:'2',usable:true}]}),
  connections:()=>[{id:'user-aieyra-2',token_id:'2',account_id:'1',base_url:GATEWAY,api_key:'fixture'}],
  request:async path=>{if(path==='/models')return {data:[{id:'gpt-image-2.6-flare'}]};throw Error('offline');}});
 const result=await api.handle('proj-day',{action:'catalog'});
 assert.equal(result.incomplete,true);assert.equal(result.models.length,1);assert.equal(result.models[0].connection,'user-aieyra-2');
});

test('numeric account ids work and a pasted credential cannot become a group title',async()=>{
 const api=createIrisWorkbench({identity:()=>({id:'7',tokens:[{id:'3',usable:true},{id:'2',usable:true,managed:true}]}),
  connections:()=>[2,3].map(id=>({id:'user-aieyra-'+id,account_id:7,token_id:id,api_key:'test-private-value',key_name:'copy test-private-value',base_url:GATEWAY})),
  request:async path=>path==='/models'?{data:[{id:'gpt-image-2.6'}]}:{success:true,data:{}}});
 const value=await api.handle('proj-demo',{action:'catalog'});
 assert.equal(value.models.length,1);
 assert.equal(value.models[0].connection,'user-aieyra-3');
 assert.doesNotMatch(JSON.stringify(value),/test-private-value/);
});
