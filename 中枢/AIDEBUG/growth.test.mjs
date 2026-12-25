import test from 'node:test';
import assert from 'node:assert/strict';
import {mountGrowth,memberLayout,memberBranch,roster,memberAgenda,fileTargets} from './growth.mjs';

test('过滤未知成员和重复页，重名保留独立席位',()=>{
 const rows=[null,{id:0,name:'未知'},{id:'3',name:'误码'},{id:2,name:'禾'},{id:1,name:'禾'},
  {id:2,name:'旧'},{id:3,name:'占位',placeholder:true},{id:4,name:' '},{id:5,name:'无',unknown:true}];
 assert.deepEqual(roster(rows).map(m=>m.id),[1,2]);
});

test('成员详情按实际任务和依赖来源筛选，只投影索引中真实存在的路径',()=>{
 const item={proposer:1,tasks:[{seat:2,paths:['a','missing']},{seat:3,paths:['b']}],
  files:[{path:'a'},{path:'b'},{path:'missing'}],impact:[{from:'a',path:'c'},{from:'b',path:'d'}]};
 const index={byId:new Map(['a','b','c','d'].map(path=>['code:'+path,{data:{path}}]))};
 assert.equal(memberAgenda(item,1),item);
 assert.equal(memberAgenda(item,5),null);
 assert.deepEqual([...fileTargets(memberAgenda(item,2),index).keys()],['code:a','code:c']);
 assert.deepEqual([...fileTargets(memberAgenda(item,3),index).keys()],['code:b','code:d']);
});

test('目录断线重试、跨页换号清除、恢复、退出与旧请求晚到',async()=>{
 const node=()=>({dataset:{},append(){},setAttribute(){},replaceChildren(){},querySelector:()=>null});
 let tick,change,mode='live',calls=0,late;
 const win={addEventListener(){},setTimeout(f){tick=f;return 1;},clearTimeout(){tick=null;}};
 const doc={defaultView:win,createElement:node,createElementNS:node,createDocumentFragment:node};
 const api={onGrowthChanged(cb){change=cb;},async hub(p){
  calls++;
  if(mode==='late')await new Promise(resolve=>late=resolve);
  if(mode==='signedOut')return {ok:false,state:mode};
  if(p.peopleAfter===0)return {ok:true,seat:1,seq:1,people:[{id:1,name:'青'}],peopleMore:true,issues:[]};
  if(mode==='offline')throw Error();
  if(mode==='switch')return {ok:false,state:'seatChanged'};
  return {ok:true,seat:1,people:[{id:2,name:'竹'}],peopleMore:false};
 }};
 const view=mountGrowth({api,page:{ownerDocument:doc},stage:node(),repaint(){}});
 const marker={...node(),querySelector:node};
 view.bindNode(marker,node);
 const wait=()=>new Promise(resolve=>setImmediate(resolve));
 view.start();await wait();assert.equal(calls,2);
 for(const state of ['offline','live','switch','live']){
  mode=state;tick();await wait();
  assert.equal(marker.dataset.growthState,state==='switch'?'offline':state);
 }
 mode='late';tick();await wait();
 mode='signedOut';change();await wait();
 late();await wait();
 assert.equal(marker.dataset.growthState,'signedOut');
 assert.equal(tick,null);
 view.stop();
});

test('默认 Eyra 属于已登记的匿名席位，同名成员各有独立连接',()=>{
 const rows=roster([{id:0,name:'Eyra'},{id:8,name:'Eyra'},{id:20,name:'Eyra'},{id:8,name:'Eyra'}]);
 assert.deepEqual(rows.map(r=>r.id),[8,20]);
 const anchor={x:77,y:48,rx:34,ry:44};
 assert.deepEqual(memberLayout(0,anchor),[]);
 const single=memberLayout(1,anchor)[0].point;
 const pair=memberLayout(2,anchor).map(m=>m.point);
 assert.equal(single.x,pair[0].x);
 assert.equal(single.y,pair[0].y);
 assert.ok(pair[1].x<anchor.x&&pair[0].x>anchor.x);
 for(const scale of [.08,.46,1,8,72]){
  const project=({x,y})=>({x:x*scale-300,y:y*scale+22});
  const root=project(anchor);
  for(const {point} of memberLayout(5000,anchor)){
   const end=project(point);
   const path=memberBranch(root,end);
   const coords=path.match(/-?[\d.]+/g).map(Number);
   assert.equal(coords.length,6);
   for(const [got,expected] of [[coords[0],root.x],[coords[1],root.y],[coords[4],end.x],[coords[5],end.y]]){
    assert.ok(Math.abs(got-expected)<.006);
   }
  }
 }
});

test('成员分组展开后每个可见行共用一条支线，向内连接到生长',()=>{
 const root={x:100,y:50},rows=new Map([[18,440],[122,436]]);
 const path=memberBranch(root,{x:380,y:61},rows,80);
 assert.ok(path.includes('M300.00 18.00 H440.00'));
 assert.ok(path.includes('M300.00 122.00 H436.00'));
 assert.ok(path.endsWith('M300.00 18.00 V122.00'));
 const left=memberBranch(root,{x:-80,y:54},new Map([[54,-102]]),42);
 assert.ok(left.includes('M-38.00 54.00 H-102.00'));
});

test('工位到期在轮询未返回时即时停动，离线与未知状态均不标工作中',async()=>{
 const node=()=>({dataset:{},append(){},setAttribute(){},replaceChildren(){},querySelector:()=>null});
 const timers=new Map();
 let id=0;
 const win={addEventListener(){},setTimeout(f,delay){timers.set(++id,{f,delay});return id;},clearTimeout(key){timers.delete(key);}};
 const doc={defaultView:win,createElement:node,createElementNS:node,createDocumentFragment:node};
 const people=[true,false,null].map((online,i)=>({id:i+1,name:'Eyra',working:true,online,workingUntil:Date.now()+2500}));
 const api={async hub(){return {ok:true,seat:1,seq:1,people,issues:[],counts:{working:3}};}};
 const view=mountGrowth({api,page:{ownerDocument:doc},stage:node(),repaint(){}});
 const marker={...node(),querySelector:node};
 view.bindNode(marker,node);
 view.start();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(view.team,{working:1,total:3});
 const expiry=[...timers].find(([,t])=>t.delay<=2500);
 assert.ok(expiry);
 people[0].workingUntil=Date.now()-1;
 timers.delete(expiry[0]);expiry[1].f();
 assert.equal(marker.dataset.working,'false');
 assert.deepEqual(view.team,{working:0,total:3});
 view.stop();
 assert.equal(timers.size,0);
});

test('议程未变时仍跟随本机更新阶段，只有同一发布的提交回执可标记安装',async()=>{
 let tick,change,phase='available',reads=0,override={},noLocal=false,signedOut=false;
 const releases={version:'0.3.4',id:'edition.test',sequence:19,sourceCommit:'a'.repeat(40)};
 const issue={id:4,phase:'published',title:'画布更新',updated:100,files:[],participants:[],tasks:[],release:releases};
 const node=()=>({dataset:{},children:[],textContent:'',setAttribute(){},querySelector:()=>null,
  get childElementCount(){return this.children.length;},
  append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;}});
 const panel=node(),win={addEventListener(){},setTimeout(fn){tick=fn;return 1;},clearTimeout(){tick=null;}};
 const doc={defaultView:win,createElement:tag=>tag==='section'&&!panel.used?(panel.used=true,panel):node(),createElementNS:node,createDocumentFragment:node};
 const text=n=>[n.textContent,...n.children.map(text)].join(' ');
 const api={onGrowthChanged(fn){change=fn;},async hub(p){
  reads++;
  if(signedOut)return {ok:false,state:'signedOut'};
  const snapshot={ok:true,seat:8,seq:17,people:[],installation:noLocal?null:{...releases,phase,...override}};
  return p.seq===17?{...snapshot,unchanged:true}:{...snapshot,issues:[issue]};
 }};
 const view=mountGrowth({api,page:{ownerDocument:doc},stage:node(),repaint(){}});
 const flush=()=>new Promise(r=>setImmediate(r));
 const advance=async()=>{tick();await flush();return text(panel);};
 view.start();
 try{
  await flush();assert.match(text(panel),/本机可更新/);
  for(const [next,expected] of [
   ['reviewed','本机已核对'],['needs_build','本机需要重新编译'],['prepared','候选已准备'],
   ['validated','本机验证通过，尚未安装'],['waiting_idle','本机等待空闲交接'],['handoff','本机正在交接'],
   ['committed','本机已安装'],['rolled_back','本机已回退'],['deferred','本机已暂缓'],
   ['rejected','本机已拒绝此更新'],['unknown','本机尚无安装回执']]){
   phase=next;const raw=await advance();assert(raw.includes(expected),raw);
   assert.equal(raw.includes('本机已安装'),next==='committed');
  }
  phase='committed';
  for(override of [{id:'other'},{sequence:20},{sourceCommit:'a'.repeat(39)+'b'},{sourceCommit:undefined}]){
   assert.match(await advance(),/本机尚无安装回执/);
  }
  const newer={id:'newer',sequence:20,sourceCommit:'b'.repeat(40),phase:'available'};
  override={...newer,previous:{...releases,phase:'committed'}};assert.match(await advance(),/本机曾安装此版/);
  override.previous={...releases,phase:'rolled_back'};assert.match(await advance(),/本机曾回退此版/);
  override.previous={...releases,phase:'rejected'};assert.match(await advance(),/本机尚无安装回执/);
  override.previous={...releases,phase:'committed',sourceCommit:'a'.repeat(39)+'b'};assert.match(await advance(),/本机尚无安装回执/);
  noLocal=true;assert.match(await advance(),/本机尚无安装回执/);
  noLocal=false;override={};assert.match(await advance(),/本机已安装/);
  signedOut=true;change();await flush();
  assert.doesNotMatch(text(panel),/本机已安装|画布更新/);
  assert.equal(reads,23);
 }finally{view.stop();}
});
