'use strict';
// AI-CHAIN: desktop.ipc -> contacts.groups | 共创只读与心跳在云端离线时返回结构化 offline 状态而不抛 host ipc-error，写操作与 401/取消保持抛错 | contacts | contacts.session
const test=require('node:test');
const assert=require('node:assert/strict');
const {createCommunityClient}=require('../host/community.cjs');
const {createContactsRoom}=require('../host/contacts-room.cjs');
const {growthAgenda}=require('../host/growth-surface.cjs');

async function signedInClient({growth=1,onGrowth}){
 const origin='https://updates.example.test';
 const token='a'.repeat(43);
 const fetchImpl=async(url,init)=>{
  const pathname=new URL(url).pathname;
  if(pathname==='/api/v1/auth/start'){
   return Response.json({
    flow:'flow-1',
    authorizationUrl:'https://api.aieyra.cn/aieyra/os/authorize?flow=flow-1'
   });
  }
  if(pathname==='/api/v1/auth/exchange'){
   return Response.json({
    accessToken:token,
    expiresAt:Date.now()+600_000,
    growth,
    user:{id:'user-42',name:'测试用户'}
   });
  }
  if(pathname.startsWith('/api/v1/growth/')){
   return onGrowth(pathname,JSON.parse(init.body||'{}'),init);
  }
  return Response.json({ok:true});
 };
 const accountSession={
  async fetch(url){
   const u=new URL(url);
   assert.equal(u.searchParams.get('response'),'json');
   return Response.json({
    callbackUrl:origin+'/auth/desktop-callback?state='+u.searchParams.get('flow')+'&code=code-1'
   });
  }
 };
 const client=createCommunityClient({fetchImpl,origin});
 await client.connect({id:'user-42'},accountSession);
 return client;
}

test('只读共创动作与 presence 遇到网络离线时返回结构化 offline 而不抛异常，且保留共创群本地草稿',async t=>{
 let offline=false;
 const seenPaths=[];
 const client=await signedInClient({
  onGrowth(pathname,body){
   seenPaths.push([pathname,body.action]);
   if(offline)throw new TypeError('fetch failed');
   if(body.action==='room')return Response.json({ok:true,seat:7,messages:[]});
   if(body.action==='agenda')return Response.json({ok:true,seq:1,seat:7,issues:[]});
   if(body.action==='directory')return Response.json({ok:true,seat:7,seats:[],more:false});
   return Response.json({ok:true});
  }
 });
 t.after(()=>client.close());

 const room=createContactsRoom(client);
 const initial=await room({action:'room'});
 assert.equal(initial.ok,true);
 const saved=await room({action:'draft_save',seat:7,revision:initial.draft.revision,text:'未发送的离线草稿'});
 assert.equal(saved.ok,true);

 offline=true;
 for(const action of ['room','agenda','directory','peers','inbox','presence']){
  const res=await client.growth({action});
  assert.equal(res.ok,false,`${action} 离线应返回 ok:false`);
  assert.equal(res.state,'offline',`${action} 离线应返回 state:offline`);
  assert.equal(res.code,'cloud_unavailable');
  assert.equal(typeof res.error,'string');
  assert.ok(res.error.length>0);
 }
 // presence 仍走 /apply 路由而非误改为 /sync
 assert.deepEqual(seenPaths.find(([,a])=>a==='presence'),['/api/v1/growth/apply','presence']);

 // contactsRoom 与 growthAgenda 均收到结构化 offline 且不抛错
 const offlineRoom=await room({action:'room'});
 assert.equal(offlineRoom.ok,false);
 assert.equal(offlineRoom.state,'offline');
 const offlineAgenda=await growthAgenda(client,null,{peopleAfter:0});
 assert.equal(offlineAgenda.ok,false);
 assert.equal(offlineAgenda.state,'offline');

 // 恢复联网后草稿仍在，未被 offline 误清空
 offline=false;
 const recovered=await room({action:'room'});
 assert.equal(recovered.ok,true);
 assert.equal(recovered.draft.text,'未发送的离线草稿');
});

test('写操作、HTTP 401 与主动取消在离线或异常时仍按原契约抛错',async t=>{
 let mode='offline';
 const client=await signedInClient({
  onGrowth(){
   if(mode==='offline')throw new TypeError('fetch failed');
   if(mode==='401')return new Response(JSON.stringify({error:'token expired'}),{status:401,headers:{'content-type':'application/json'}});
   return Response.json({ok:true});
  }
 });
 t.after(()=>client.close());

 // 写操作离线必须继续抛出 cloud_unavailable（保留发送幂等与提醒）
 await assert.rejects(
  ()=>client.growth({action:'discuss',seat:7,content:'hello',request:'req-1'}),
  err=>err.code==='cloud_unavailable'
 );

 // 主动取消必须继续抛出 cloud_cancelled
 const ac=new AbortController();
 ac.abort();
 await assert.rejects(
  ()=>client.growth({action:'room'},ac.signal),
  err=>err.code==='cloud_cancelled'
 );

 // HTTP 401 必须继续清除凭据并抛错
 mode='401';
 await assert.rejects(
  ()=>client.growth({action:'room'}),
  err=>err.status===401&&err.code==='cloud_http'
 );
 assert.equal(client.status().signedIn,false);
});
