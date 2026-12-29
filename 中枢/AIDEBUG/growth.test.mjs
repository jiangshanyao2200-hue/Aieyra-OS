import test from 'node:test';
import assert from 'node:assert/strict';
import {growthLayout} from './neural-space.mjs';
import {mountGrowth,memberLayout,memberBranch,roster,memberAgenda,fileTargets} from './growth.mjs';
import {growthFamilies} from './growth-layout.mjs';
import {reportingSeats,taskFile,activeTask} from './growth-motion.mjs';

test('5000 个用户按账号聚合，自己的工位不跨组，同名、错配和孤立工位不占用户节点',()=>{
 const directory=Array.from({length:5000},(_,i)=>({id:i+1}));
 const stations=Array.from({length:128},(_,i)=>({id:'os-'+i,member:i<100?4444:301,link:true}));
 const rows=[...directory,...stations,{id:'os-anon',link:true},{id:'os-orphan',member:8124,link:true}];
 const groups=growthFamilies(rows,4444,growthLayout,memberLayout);
 assert.equal(groups.length,10);
 assert.deepEqual(groups[0].ids,[4444]);
 assert.deepEqual(groups[0].children.flatMap(c=>c.ids),stations.slice(0,100).map(s=>s.id));
 assert.equal(new Set(groups.flatMap(g=>g.ids)).size,5000);
 const owners=new Map(stations.map(s=>[s.id,s.member]));
 for(const root of groups)for(const child of root.children){
  assert.equal(child.origin,root.points[root.ids.indexOf(child.owner)]);
  for(const id of child.ids){assert.equal(owners.get(id),child.owner);owners.delete(id);}
 }
 assert.equal(owners.size,0);
 assert.equal(growthFamilies(stations,4444,growthLayout,memberLayout).length,0);
});

test('仅本机本人已核验工位归属可见，换号与同名不会连线，用户移出视野不改接到生长',async()=>{
 const localDevelopment=[{worker:'123456789abc',ref:'SCOPE-1',sharing:'public',displayMember:9,label:'同名',paths:[],working:true,validUntil:Date.now()+60000}];
 const publicTracks=[{seat:'os-eeeeeeeeeeee',ref:'11',station:'同名'},...([4,9].map(member=>({seat:'os-aaaaaaaaaaaa',ref:'C'+member,station:'同名',member})))];
 for(const seat of [9,4]){
  const {nodes,node,doc}=growthDom();
  const api={async hub(){return {ok:true,seq:1,seat,people:[{id:4,name:'同名'}],issues:[],tracks:publicTracks,localDevelopment};}};
  const view=mountGrowth({api,page:{ownerDocument:doc},stage:node(),repaint(){}});
  try{
   view.start();await new Promise(resolve=>setImmediate(resolve));
   view.drawMarks((id,p,margin)=>margin!==Infinity&&p.y>growthLayout.y-growthLayout.ry*.8?null:{...p,k:1,world:p},1280,720);
   const branches=nodes.filter(n=>n.class?.includes('hg-branch '));
   assert.equal(branches.length,seat===9?1:0);
   if(seat===9){
    assert.equal(branches[0].dataset.member,9);
    assert.equal(branches[0].dataset.seat,'os-123456789abc');
    assert.ok(branches[0].d.startsWith('M'+growthLayout.x.toFixed(2)+' '+(growthLayout.y-growthLayout.ry*.67).toFixed(2)));
    assert.deepEqual(view.team,{working:1,total:2});
   }
  }finally{view.stop();}
 }
});

test('只为有归属、有效、未阻塞的报工设置线内运动，选择不制造工作',()=>{
 const directory=new Map([[1,{id:1}],[2,{id:2}]]);
 const tracks=Array.from({length:10},(_,i)=>({seat:'s'+i,ref:'r',member:1,working:true,until:10}));
 for(const t of tracks)directory.set(t.seat,{link:true,member:1});
 const active=(rows=tracks,online=true,selected=0)=>[...reportingSeats(rows,directory,online,selected,5)];
 assert.deepEqual(active(),['s0','s1','s2','s3']);
 assert.deepEqual(active([...tracks].reverse()),active());
 assert.deepEqual(active(tracks,true,'s7'),['s7']);
 assert.deepEqual(active(tracks,false),[]);
 assert.deepEqual(active(tracks,true,2),[]);
 assert.deepEqual(active([{...tracks[0],local:true}],false),['s0']);
 for(const patch of [{member:2},{working:false},{until:5},{until:undefined},{pending:true},{activity:'blocked'},{ref:''}]){
  assert.deepEqual(active([{...tracks[0],...patch}]),[]);
 }
});

test('文件只反映同议题同工位的任务阶段，缺少匹配或过期不显示进行中',()=>{
 const t={id:'a',seat:1,paths:['x'],stage:'working',until:11,op:'reading'};
 const issue={phase:'development',tasks:[t]},person={id:1,online:true};
 const row={state:'working',seat:1,task:'a',path:'x',op:'editing'};
 assert.equal(taskFile(issue,row,person,true,10).op,'reading');
 for(const patch of [{task:''},{seat:2},{task:'b'},{path:'y'}])
  assert.equal(taskFile(issue,{...row,...patch},person,true,10).state,'claimed');
 for(const [args] of [[[issue,t,person,true,11]],[[issue,t,person,false,10]],
   [[issue,t,{...person,online:false},true,10]],[[{phase:'published'},t,person,true,10]],
   [[issue,{...t,stage:'merged'},person,true,10]]])assert.equal(activeTask(...args),false);
});

test('本人工作时用户与工位都标为活动，人数只计算一次',async()=>{
 const node=()=>({dataset:{},append(){},setAttribute(){},replaceChildren(){},querySelector:()=>null});
 const win={addEventListener(){},setTimeout(){return 1;},clearTimeout(){}};
 const doc={defaultView:win,createElement:node,createElementNS:node,createDocumentFragment:node};
 const api={async hub(){return {ok:true,seat:3,seq:2,people:[{id:3,name:'user',online:false}],issues:[],
  tracks:[{seat:'os-aaaaaaaaaaaa',name:'user',station:'研发',member:3,title:'议题',ref:'PLAN-3',working:true,until:Date.now()+30000,paths:[]}]};}};
 const view=mountGrowth({api,page:{ownerDocument:doc},stage:node(),repaint(){}});
 view.start();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(view.team,{working:1,total:1});view.stop();
});

test('过滤未知成员和重复页，重名保留独立席位',()=>{
 const rows=[null,{id:0,name:'未知'},{id:'3',name:'误码'},{id:2,name:'禾'},{id:1,name:'禾'},
  {id:2,name:'旧'},{id:3,name:'占位',placeholder:true},{id:4,name:' '},{id:5,name:'无',unknown:true}];
 assert.deepEqual(roster(rows).map(m=>m.id),[1,2]);
});

function growthDom(){
 const nodes=[];
 function node(){
  const element={dataset:{},children:[],isConnected:false,style:{setProperty(){},getPropertyValue(){return '';}},
   classList:{add(){},contains(){return true;}},setAttribute(k,v){this[k]=String(v);},getAttribute(k){return this[k];},
   querySelector(){return null;},insertAdjacentHTML(){},addEventListener(){},remove(){},
   append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;},
   get firstElementChild(){return this.children[0];},get firstChild(){return this.children[0];},get lastElementChild(){return this.children.at(-1);}};
  nodes.push(element);return element;
 }
 const win={addEventListener(){},setTimeout(){return 1;},clearTimeout(){},requestAnimationFrame(){return 2;},cancelAnimationFrame(){}};
 const doc={defaultView:win,createElement:node,createElementNS:node,createDocumentFragment:node};
 return {nodes,node,doc};
}

test('实名与匿名同时报工，空闲目录无连线，登记文件不产生动态，匿名没有虚构起点',async()=>{
 const local=[{worker:'123456789abc',label:'仅本机',sharing:'local',ref:'TASK-1',working:true,
  paths:['local','both','not-in-map'],validUntil:Date.now()+90000}];
 const tracks=[{seat:'os-aaaaaaaaaaaa',ref:'SCOPE-3',station:'匿名',working:true,paths:['public'],until:Date.now()+90000},
  {seat:'os-bbbbbbbbbbbb',ref:'SCOPE-4',station:'开发',member:9,working:true,paths:['both'],until:Date.now()+90000},
  {seat:'os-cccccccccccc',ref:'SCOPE-5',station:'上次',working:true,paths:['expired'],until:Date.now()-1}];
 const {node,doc,nodes}=growthDom();
 const api={async hub(){return {ok:true,seq:1,seat:9,people:[{id:9,name:'本人'},{id:11,name:'路人',online:true,joined:false}],issues:[],tracks,localDevelopment:local};}};
 const view=mountGrowth({api,page:{ownerDocument:doc},stage:node(),repaint(){}});
 const files=new Map(['local','public','both','expired'].map(path=>['code:'+path,{x:80,y:100,data:{path}}]));
 view.indexed({byId:files});
 const starts=new Map();
 const draw=clip=>view.drawMarks((id,point,margin)=>{
  const world=point||files.get(id);
  if(!world||clip&&margin!==Infinity)return null;
  return {x:world.x-(clip?400:0),y:world.y,world,k:1};
 },2400,1400,null,false,(a,b)=>{starts.set(b.data.path,a);return [a,a,b,b];});
 try{
  view.start();await new Promise(resolve=>setImmediate(resolve));
  draw(false);
  assert.deepEqual(view.team,{working:1,total:2});
  assert.equal(nodes.filter(n=>n.class==='hg-branch hg-station-link').length,1);
  assert.equal(nodes.filter(n=>n.class==='hg-branch').length,1);
  assert.equal(nodes.filter(n=>n.dataset.reporting==='true').length,1);
  assert.equal(nodes.some(n=>n.className==='hg-sprout'||n.className==='hg-light'),false);
  assert.equal(starts.size,0);draw(true);
  assert.equal(starts.size,0);
  assert.equal(nodes.some(n=>n.class==='hg-beam'),false);
 }finally{view.stop();}
});

test('工位连线跟随相机，只有端点或分组改变时才重新计算',async()=>{
 const {nodes,node,doc}=growthDom();
 const tracks=Array.from({length:50},(_,i)=>({
  seat:'os-'+(i+1).toString(16).padStart(12,'0'),ref:'task-'+i,station:'席位'+i,title:'任务',member:3,
  paths:['file'+i],working:true,until:Date.now()+60000
 }));
 const api={async hub(){return {ok:true,seq:1,seat:3,people:[{id:3,name:'主账号'}],issues:[],tracks};}};
 const view=mountGrowth({api,page:{ownerDocument:doc},stage:node(),repaint(){},openGrowth(){}});
 const files=new Map(tracks.map(({paths:[path]},i)=>['code:'+path,{x:80+i,y:120+i,data:{path}}]));
 view.indexed({byId:files});
 const used=new Map();
 function route(a,b){
  used.set(b,(used.get(b)||0)+1);
  return [a,a,b,b];
 }
 function move(dx,scale){
  view.drawMarks((id,point)=>{
   const world=point||files.get(id)||growthLayout;
   return {world,x:dx+world.x*scale,y:world.y*scale,k:scale};
  },1180,666,null,false,route);
 }
 try{
  view.start();await new Promise(resolve=>setImmediate(resolve));
  move(0,.2);
  assert.equal(used.size,0);
  nodes.find(n=>n.className==='hg-person'&&n.dataset.seat===3).onclick({detail:1,stopPropagation(){}});
  await new Promise(resolve=>setImmediate(resolve));
  move(0,.2);
  const beams=nodes.find(n=>n.class==='hg-beams'),box=beams.viewBox;
  assert.ok(beams.children.every(node=>node.dataset.state==='scope'&&!node.dataset.reporting));
  assert.equal(used.size,50);
  for(let i=0;i<20;i++)move(i,.21+i*.001);
  assert.notEqual(beams.viewBox,box);
  assert([...used.values()].every(n=>n===1));
  const replacement={x:20,y:30,data:{path:'file4'}};
  files.set('code:file4',replacement);
  move(22,.23);
  assert.equal(used.get(replacement),1);
  assert([...used.values()].every(n=>n===1));
  move(0,5);
  assert.equal(used.get(replacement),2);
 }finally{view.stop();}
});

test('点击账号显示两个工位的议程，点击工位只看本任务，共用一张真实头像',async()=>{
 const {nodes,node,doc}=growthDom();
 const photoRequests=[];
 const rows=['os-aaaaaaaaaaaa','os-bbbbbbbbbbbb'].map((seat,i)=>({seat,ref:'TASK-'+i,title:['核对头像','验证审批'][i],
  station:['主工位','复核席'][i],member:33,name:'user-33',working:!i,until:Date.now()+60000,paths:[]}));
 const api={async hub(req){
  if(req.avatarSeat){photoRequests.push(req.avatarSeat);return {avatar:'data:image/png;base64,AAAA'};}
  return {ok:true,seat:33,seq:1,people:[{id:33,name:'user-33',accountCard:true,hasAvatar:true,updated:2}],issues:[],tracks:req.member?[]:rows};
 }};
 const view=mountGrowth({api,page:{ownerDocument:doc},stage:node(),openGrowth(){},repaint(){}});
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 const content=n=>[n.textContent,...n.children.map(content)].join(' ');
 const byId=id=>nodes.find(n=>n.className==='hg-person'&&n.dataset.seat===id);
 const activate=async id=>{byId(id).onclick({stopPropagation(){},detail:1});await flush();};
 try{
  view.start();await flush();
  view.drawMarks((key,point)=>({...point,k:1}),1600,1000);await flush();
  assert.deepEqual(photoRequests,[33]);
  const panel=nodes.find(n=>n.className==='hg-content');
  assert.equal(byId(33).lastElementChild.textContent,'user-33 · 我');
  assert.equal(byId(33).dataset.self,'true');assert.equal(byId(33).dataset.working,'true');
  assert.equal(nodes.filter(n=>n.class==='hg-branch hg-station-link'&&n.dataset.member===33).length,2);
  await activate(33);
  assert.match(content(panel),/核对头像/);assert.match(content(panel),/验证审批/);
  await activate(rows[0].seat);
  assert.match(content(panel),/工位任务/);assert.match(content(panel),/核对头像/);
  assert.doesNotMatch(content(panel),/验证审批/);assert.deepEqual(photoRequests,[33]);
 }finally{view.stop();}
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

test('首个云端请求尚未返回时，中枢仍显示本机任务和待续报，匿名工位不充当用户',async()=>{
 let tick,cleared=false,working=true;
 const {nodes,node,doc}=growthDom();
 Object.assign(doc.defaultView,{setInterval(fn,ms){assert.equal(ms,5000);tick=fn;return 3;},clearInterval(id){cleared=id===3;}});
 const api={async hub(p){return p.localOnly?{ok:true,localDevelopment:[
  {worker:'a123456789ab',label:'项目领导',ref:'SCOPE-7',title:'连接核验',brief:'本机',working,pending:!working,
   paths:[],sharing:'local',validUntil:Date.now()+35000}]}:new Promise(()=>{});}};
 const view=mountGrowth({api,page:{ownerDocument:doc},stage:node(),repaint(){}});
 view.start();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(view.team,{working:0,total:0});
 assert.equal(nodes.find(n=>n.className==='hg-link-track').dataset.live,'true');
 working=false;await tick();
 assert.equal(nodes.filter(n=>n.className==='hg-link-track').at(-1).dataset.live,'false');
 assert.ok(nodes.some(n=>n.textContent==='待续报'));
 assert.deepEqual(view.team,{working:0,total:0});view.stop();assert.equal(cleared,true);
});
