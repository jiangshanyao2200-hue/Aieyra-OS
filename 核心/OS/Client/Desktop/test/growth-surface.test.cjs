'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {growthAgenda,growthSurface}=require('../host/growth-surface.cjs');

test('Link 共创只画真实交流，忽略同议题并合并反向重复，不改联系人共享目录',async()=>{
 const edge={from:8,to:4,kind:'peer',at:71};
 const snapshot={ok:true,seat:8,edges:[{...edge,kind:'issue',at:99},{...edge,kind:'issue',to:12},
  {...edge,from:4,to:8,at:2},edge,{...edge,to:8},{...edge,at:0,to:1},null]};
 const client={growth:()=>snapshot};
 const request={action:'directory'};
 assert.deepEqual((await growthSurface(client,'link',request)).edges,[edge]);
 assert.equal(await growthSurface(client,'contacts',request),snapshot);
 assert.equal(snapshot.edges.length,7);
});

function fixture(total){
 const count={agenda:0,directory:0,status:0};
 const client={seat:8,seq:5,async growth(p){
  if(p.action==='avatar')return {ok:true,id:p.seat};
  count[p.action]++;
  if(p.action==='agenda'){
   const base={ok:true,seq:this.seq,seat:this.seat,validUntil:Date.now()+50000};
   return p.seq===this.seq?{...base,unchanged:true}:{...base,issues:[]};
  }
  assert.equal(p.action,'directory');
  assert.deepEqual(Object.keys(p).sort(),['action','after']);
  const seats=Array.from({length:Math.min(40,total-p.after)},(_,i)=>({id:p.after+1+i,name:'工位'+(p.after+1+i)}));
  return {ok:true,seat:this.seat,seats,more:total>p.after+40};
 }};
 const updates={async call(p){
  assert.deepEqual(p,{action:'status'});count.status++;
  return {phase:'committed',release:{id:'stable',sequence:6,sourceCommit:'a'}};
 }};
 return {read:p=>growthAgenda(client,updates,p),client,count};
}

test('首轮、无变化和更新只在首页读取一次议程和本机回执',async()=>{
 for(const n of [0,1,40,41,400,1000]){
  const {client,count,read}=fixture(n);
  let seq;
  for(let i=1;i<=3;i++){
   if(i===3)client.seq++;
   const head=await read({peopleAfter:0,seq});
   assert.equal(!!head.unchanged,i===2);
   assert.equal(head.installation.phase,'committed');
   seq=head.seq;
   const rows=[...head.people];
   let page=head;
   while(page.peopleMore){
    page=await read({peopleAfter:rows.at(-1).id,peopleSeat:head.seat});
    assert.deepEqual(Object.keys(page).sort(),['ok','people','peopleMore','seat']);
    rows.push(...page.people);
   }
   assert.equal(rows.length,n);
   assert.deepEqual(count,{agenda:i,directory:i*Math.max(1,Math.ceil(n/40)),status:i});
  }
 }
});

test('尾页可以为空，翻页时拒绝空游标、回退和重复，换号或退出不拼接',async()=>{
 const {read,client,count}=fixture(40);
 const next=()=>read({peopleAfter:40,peopleSeat:8});
 assert.deepEqual((await next()).people,[]);
 client.seat=9;
 assert.deepEqual(await next(),{ok:false,state:'seatChanged'});
 for(const seats of [[],null,[{id:40}],[{id:42},{id:42}],[{id:44},{id:43}]]){
  client.growth=async()=>({ok:true,seat:8,more:true,seats});
  await assert.rejects(next,/游标/);
 }
 for(const state of ['signedOut','disabled','offline']){
  client.growth=async()=>({ok:false,state});
  assert.deepEqual(await next(),{ok:false,state});
 }
 assert.equal(count.status,0);
 assert.equal(count.agenda,0);
});

test('头像、成员议程与其他界面的操作权限保持独立',async()=>{
 const {read,client,count}=fixture(0);
 assert.equal((await read({avatarSeat:9})).id,9);
 const opaque='os-'+'a'.repeat(28);
 assert.equal((await read({avatarSeat:opaque})).id,opaque);
 assert.equal(count.status,0);
 await read({member:2});assert.equal(count.directory,0);
 for(const action of ['directory','vote','claim'])assert.throws(()=>growthSurface(client,'hub',{action}),/无权/);
 assert.throws(()=>growthSurface(client,'contacts',{action:'claim'}),/无权/);
 assert.throws(()=>growthSurface(client,'link',{action:'vote'}),/无权/);
 const echo={growth:p=>p.action};
 assert.equal(growthSurface(echo,'contacts',{action:'vote'}),'vote');
 assert.equal(growthSurface(echo,'link',{action:'claim'}),'claim');
});

test('新版到达后议程只带出前次安装的最小身份，不携带原因或跨版复用',async()=>{
 const {client}=fixture(0);
 const prior={id:'old',sequence:11,sourceCommit:'a'.repeat(40),phase:'committed'};
 const state={phase:'available',release:{id:'new',sequence:12,sourceCommit:'b'.repeat(40)},lastResult:{...prior,reason:'本地路径'}};
 const read=async()=>(await growthAgenda(client,{call:async()=>state},{})).installation;
 assert.deepEqual((await read()).previous,prior);
 state.lastResult.phase='rejected';assert(!(await read()).previous);
 state.lastResult={...prior,phase:'rolled_back'};state.release=null;
 assert.deepEqual(await read(),{previous:state.lastResult});
 state.lastResult={phase:'committed',version:'1.0.1'};assert.equal(await read(),null);
});

test('中枢只观察，已登录超管也不能从该入口读稿或写入',async()=>{
 let calls=0;
 const client={async growth(){calls++;return {ok:true,admin:true,seat:6};}};
 for(const action of ['queue','inspect','review','merge','batch','source','submit','link_agenda','plan','record','grant'])
  await assert.rejects(growthAgenda(client,null,{action:'growth',review:{action,seat:6}}),/只读/);
 assert.equal(calls,0);
 assert.equal((await growthSurface(client,'link',{action:'queue'})).admin,true);
});

test('代转工位显示归属只进中枢快照，完整读取校验对应的目录席位',async()=>{
 const {client,count}=fixture(1),viewers=[];
 const development={read:()=>[{title:'核对'}],readForMap(seat){viewers.push(seat);return [{title:'核对',displayMember:8}];}};
 assert.deepEqual(growthSurface(client,'link',{action:'localDevelopment'},null,development).localDevelopment,[{title:'核对'}]);
 const local=await growthAgenda(client,null,{localOnly:true},development);
 const first=await growthAgenda(client,null,{peopleAfter:0},development);
 assert.equal(local.localDevelopment[0].displayMember,8);
 assert.deepEqual(first.localDevelopment,local.localDevelopment);
 assert.deepEqual(viewers,[undefined,8]);
 assert.deepEqual(count,{agenda:1,directory:1,status:0});
});

test('Link 与中枢读取本机快照不等待账号连接，联系人没有工位简报权限',async()=>{
 let requests=0;
 const client={growth(){requests++;throw Error('offline');}};
 const development={read:()=>[{title:'核对',brief:'仅本机'}],localStatus:()=>({leaderConnected:true,worker:'12345678abcd',member:7,phase:'binding'})};
 const p={action:'localDevelopment'};
 const local=growthSurface(client,'link',p,null,development);
 assert.equal(local.member,7);assert.equal(local.localDevelopment[0].brief,'仅本机');
 assert.throws(()=>growthSurface(client,'contacts',p,null,development),/无权/);
 assert.throws(()=>growthSurface(client,'hub',p,null,development),/无权/);
 assert.deepEqual((await growthAgenda(client,null,{localOnly:true},development)).localDevelopment,local.localDevelopment);
 assert.equal(requests,0);
});
