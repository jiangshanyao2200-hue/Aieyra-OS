'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const web='../../../Program/official/link/product/office/web/';
const publicView=import(web+'growth-office.mjs');
const mapView=import(web+'station-map.mjs');
const now=Date.now();
const projects=[{id:'os',name:'OS'}];
const agent=(n,extra={})=>{
 const id='desk-'+n,native='local-'+n;
 return {id,actor_id:'actor-'+n,name:'同名',project:'os',project_id:'os',created:now-2000+n,
  membership_state:'active',co_creation:true,connected:true,
  station_binding:{native_session_id:native,version:1},
  runtime:{seat_id:id,native_session_id:native,bound:true,adapter:'aieyra-agent/1',session_state:'connected',
    state:'idle',observed_at:now,lease_until:now+120000},...extra};
};
const data=seats=>({seats,projects,governance:[],tasks:[]});

function samples(path){
 const coords=[],parts=path.match(/[MLQC][^MLQC]+/g)||[];
 for(const part of parts){
   const points=[...part.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m=>[+m[1],+m[2]]);
   if(!coords.length){coords.push(points[0]);continue;}
   points.unshift(coords.at(-1));
   for(let s=1;s<=48;s++){
     let row=points;
     while(row.length>1)row=row.slice(1).map((p,i)=>p.map((x,k)=>row[i][k]+s/48*(x-row[i][k])));
     coords.push(row[0]);
   }
 }
 return coords;
}
test('shared world curves skirt all portraits, including other desks, in either direction and after reordering',async()=>{
 const {createDeskRouter,communityTree}=await mapView;
 const tree=communityTree(14,{width:760},true);
 const check=(points,extra=[])=>{
  const route=createDeskRouter(points,extra),ids=[...points.keys()];
  for(const [index,a] of ids.entries())for(const b of ids.slice(index+1)){
   const d=route(a,b);
   assert.equal(route(b,a),d);
   assert.match(d,/^M.*[QC]/);
   assert.doesNotMatch(d,/NaN|undefined|Infinity/);
   for(const [x,y] of samples(d))for(const p of [...points.values(),...extra]){
    const half=p.half>83?68:60,top=p.half>83?100:88;
    if(Math.abs(x-p.x)<half&&y>p.y-top&&y<p.y+12)assert.fail(JSON.stringify({a,b,d,x,y,p}));
   }
  }
 };
 const points=new Map(Array.from({length:14},(_,i)=>[i+1,tree.point(i)]));
 check(points,[tree.root]);
 const grid=new Map(Array.from({length:12},(_,i)=>[i+1,{x:(i%3)*208+(Math.floor(i/3)%2)*70,y:Math.floor(i/3)*171}]));
 check(grid);
 const a={x:0,y:0},b={x:416,y:0},c={x:208,y:240};
 const frame=y=>createDeskRouter(new Map([['a',a],['b',b],['c',{...c,y}]]))('a','b');
 const direct=frame(240);
 assert.notEqual(frame(0),direct);
 for(const y of [180,120,65,0,-38,-104,-160]){
  const path=frame(y);
  assert.match(path,/^M.*[QC]/);
  assert.ok(samples(path).every(([px,py])=>Math.abs(px-c.x)>=60||py<=y-88||py>=y+12));
 }
 assert.equal(frame(240),direct);
 assert.equal(createDeskRouter(new Map([['a',a],['b',{...a}]]))('a','b'),'');
});
test('public directory peer paths use the other portraits after the directory offsets its rows',async()=>{
 const {teamGrid,deskRoute}=await mapView;
 const grid=teamGrid(12,{width:750},1.14);
 const points=Array.from({length:12},(_,i)=>grid.point(i));
 for(const p of points)p.y+=477;
 for(const [i,a] of points.entries())for(const b of points.slice(i+1)){
  const d=deskRoute(a,b,'peer');
  assert.match(d,/^M.*[QC]/);
  for(const [x,y] of samples(d))for(const p of points){
   assert.ok(Math.abs(x-p.x)>=60||y<=p.y-88||y>=p.y+12,d);
  }
 }
});
test('an account, shared scope or transport choice cannot create a route, and real receipts never double a path',async()=>{
 const {stationMap,stationRoutes,createDeskRouter}=await mapView;
 const project=mode=>{
  const input=data([1,2,3].map(n=>agent(n,{link_test:{communication:mode}})));
  const unconnected=stationMap(input,true,now,true,false,false,true);
  assert.deepEqual(stationRoutes(unconnected.routes,[]),[]);
  input.contacts=[{source:'actor-1',target:'actor-2',interactionAt:now-1500,at:now-1500,kind:'delivery',reason:'定向消息'}];
  const result=stationMap(input,true,now,true,false,false,true);
  const routes=stationRoutes(result.routes,[]);
  assert.equal(routes.length,1);
  const [{a,b}]=routes;
  const speech={a,b,phase:'speech',at:now},ack={a:b,b:a,phase:'acknowledged_at',at:now};
  for(const signals of [[speech,ack],[ack,speech]]){
   const marked=stationRoutes(routes,signals);
   assert.equal(marked.length,1);
   assert.equal(marked[0].phase,'acknowledged_at');
   assert.equal(marked[0].interactionAt,now);
   assert.equal(routes[0].phase,undefined);
  }
  assert.deepEqual(stationRoutes([],[{...ack,a:null},{...speech,a:b}]),[]);
  const route=createDeskRouter(new Map([[a,{x:0,y:0}],[b,{x:416,y:0}],['third',{x:208,y:0}]]));
  return route(a,b);
 };
 assert.equal(project('on_demand'),project('realtime'));
});

// AI-CHAIN: link.canvas -> hub.growth | 已登录本人、共创工位与公开目录的排序及断线恢复 | link
test('local owner comes first despite a stale presence lease and foreign display name matches',async()=>{
 const {directoryCards}=await publicView;
 const self={id:99,name:'同名',accountCard:false,hasAvatar:true,joined:true};
 const rows=[{id:11,name:'隐私',accountCard:false,online:false},
  {id:99,name:'旧名',online:false,working:false},{id:3,name:'同名',online:true}];
 const before=structuredClone(rows);
 for(const list of [rows,[...rows].reverse(),[rows[0],rows[2]],[...rows,rows[1]]]){
  const cards=directoryCards(list,99,self,true);
  assert.deepEqual(cards.map(r=>r.id),[99,3,11]);
  assert.equal(cards[0].online,true);
  assert.equal(cards[0].name,self.name);
  assert.equal(cards[0].hasAvatar,true);
  assert.equal(cards[2].online,false);
  assert.notEqual(cards[2].name,rows[0].name);
 }
 assert.deepEqual(before,rows);
 assert.equal(self.online,undefined);
});
test('missing identity or offline data cannot claim ownership, presence or consent',async()=>{
 const {directoryCards}=await publicView;
 const self={id:71,name:'本机名片',joined:false};
 assert.deepEqual(directoryCards([],22,self,true),[]);
 assert.deepEqual(directoryCards([],71,null,true),[]);
 assert.deepEqual(directoryCards([],71,self,true),[{...self,online:true}]);
 assert.equal(directoryCards([],71,self,false)[0].online,null);
 assert.equal(directoryCards([{...self,online:null}],71,self,true)[0].online,null);
 assert.equal(directoryCards([{id:22,name:'另一位',online:false}],71,self,true)[1].online,false);
});
test('public owner uses one position, never becomes a sender or a second role in the private map',async()=>{
 const {stationMap,layout,communityTree,deskRoute,deskGroups}=await mapView;
 for(const width of [320,390,752,1260,1920])for(const count of [1,2,5,9,18,41]){
  const viewport={width,height:770};
  const seats=Array.from({length:count},(_,i)=>agent(i+1));
  const m=stationMap(data(seats),true,now,true,false,false,true);
  const measure=communityTree(count,viewport,true);
  const {positions,publicBounds:b,regions}=layout(m,projects,viewport,[],new Map(),
    {accountRoot:99,ids:[99],width:measure.width,height:measure.height});
  assert.equal(positions.size,count);
  assert.equal(m.seats.filter(s=>s.treeRole==='child').length,count);
  assert.ok(!m.edges.some(e=>e.kind==='co-creation'));
  assert.equal(b.accountPoint.x,0);
  assert.equal(b.accountPoint.y,b.top+measure.root.y);
  assert.equal(b.treeTop,b.top);
  for(const point of positions.values()){
   if(point.y===b.accountPoint.y)assert.ok(Math.abs(point.x)>=208);
   else assert.ok(point.y-83>b.accountPoint.y+95);
   assert.ok(point.y+83<=b.bottom);
   assert.ok(point.x-96>=b.left&&point.x+96<=b.right);
   assert.doesNotMatch(deskRoute(b.accountPoint,point,'co-creation'),/NaN|undefined/);
  }
  const beside=[...positions.values()].filter(p=>p.y===b.accountPoint.y);
  assert.ok(beside.length>=Math.min(count,2));
  if(count>1)assert.ok(beside.some(p=>p.x<0)&&beside.some(p=>p.x>0));
  assert.equal(new Set([...positions.values()].map(p=>[p.x,p.y].join(','))).size,count);
  const groups=deskGroups(regions,m.seats,false,[{id:'public:99',name:'成员',state:'idle'}]);
  assert.equal(groups.length,1);
  assert.equal(groups[0].count,count+1);
 }
});
test('four desks flank one account without pushing public members into another row',async()=>{
 const {communityTree,deskRoute}=await mapView;
 const viewport={width:1200,height:720};
 const cluster=communityTree(4,viewport,true);
 assert.equal(cluster.height,communityTree(1,viewport,true).height);
 assert.deepEqual([0,1,2,3].map(i=>cluster.point(i).x),[-208,208,-416,416]);
 assert.ok([0,1,2,3].every(i=>cluster.point(i).y===cluster.root.y));
 assert.match(deskRoute(cluster.root,cluster.point(2),'co-creation'),/ Q/);
 const wrapped=communityTree(7,viewport,true);
 assert.deepEqual(wrapped.point(0),cluster.point(0));
 assert.equal(wrapped.height,cluster.height+214);
 assert.ok(wrapped.point(4).y-cluster.root.y>=214);
});
test('the directory and station map share one curve in either direction',async()=>{
 const {communityTree,deskRoute}=await mapView;
 for(const publicRoot of [true,false]){
  const tree=communityTree(12,{width:740},publicRoot);
  const {root,point}=tree;
  const pairs=[[root,point(0),'Q'],[point(0),point(1),'Q'],[root,point(2),'C'],
    [root,point(3),'C'],[root,point(6),'C'],[point(0),point(2),'C']];
  for(const [a,b,type] of pairs){
   const path=deskRoute(a,b,undefined,root);
   assert.ok(path.includes(type),path);
   assert.doesNotMatch(path,/NaN|undefined|[HV]/);
   for(const kind of ['co-creation','contact','work','peer','issue']){
    assert.equal(deskRoute(a,b,kind,root),path);
   }
   const points=p=>p.match(/-?[\d.]+[ ,]-?[\d.]+/g);
   assert.deepEqual(points(path),points(deskRoute(b,a,'work',root)).reverse());
  }
 }
});
test('a layout root never invents a desk relationship, even for inbox-only desks',async()=>{
 const {stationMap,deskRoute}=await mapView;
 const seats=[agent(1),agent(2),agent(3),agent(4,{co_creation:false})];
 const input=data(seats);
 const project=root=>stationMap(input,true,now,true,false,false,root);
 assert.deepEqual(project(false).routes,[]);
 assert.equal(project(false).edges.filter(r=>r.kind==='co-creation').length,2);
 assert.deepEqual(project(true).routes,[]);
 input.contacts=[2,3].map(n=>({source:'actor-2',target:n===2?'actor-1':'actor-3',
   kind:'delivery',reason:'原生投递',at:now,interactionAt:now}));
 const live=project(false).routes;
 assert.equal(live.length,2);
 assert.ok(live.every(r=>r.kind==='work'&&r.interactionAt===now));
 assert.equal(project(true).routes.length,2);
 seats[1].channel={receive_mode:'manual'};
 assert.deepEqual(project(false).routes,live);
 const a={x:100,y:100};
 assert.equal(deskRoute(a,{...a}),'');
 for(const b of [{x:100,y:140},{x:250,y:100},{x:250,y:290}]){
  const path=deskRoute(a,b,'work');
  assert.match(path,/[QC]/);
  assert.equal(path,deskRoute(a,b,'co-creation'));
 }
});
test('switching from realtime to inbox mode keeps all membership paths',async()=>{
 const {stationMap,layout,deskRoute}=await mapView;
 function paths(communication,width){
  const source=Array.from({length:7},(_,i)=>agent(i+1,{link_test:{communication},
   channel:communication==='on_demand'?{receive_mode:'manual'}:undefined}));
  const m=stationMap(data(source),true,now,true,false,false,true);
  const {positions,publicBounds}=layout(m,projects,{width,height:720},[],new Map(),
    {accountRoot:88,ids:[],width:700,height:720});
  const root=publicBounds.accountPoint;
  return source.map(s=>deskRoute(root,positions.get(s.id),'co-creation',root));
 }
 for(const width of [400,760,1240])assert.deepEqual(paths('realtime',width),paths('on_demand',width));
});
test('heartbeat and directory order do not reparent a coworker or reset manual order',async()=>{
 const {stationMap,layout,applyStationOrder,stationScope}=await mapView;
 function render(connected,memberRoot){
  const seats=[agent(1,{connected}),agent(2),agent(3),agent(4,{co_creation:false})];
  const m=stationMap(data(connected?seats:seats.reverse()),true,now,true,false,false,memberRoot);
  const {positions}=layout(m,projects,{width:1200,height:900},[],new Map(),
   {accountRoot:memberRoot?88:0,ids:[],width:700,height:520});
  const scope=stationScope(m.seats.find(s=>s.id==='desk-2'));
  applyStationOrder(m.seats,positions,new Map([[scope,['desk-3','desk-2','desk-4']]]));
  assert.equal(m.seats.find(s=>s.id==='desk-4').treeRole,undefined);
  assert.ok(positions.get('desk-3').x<positions.get('desk-2').x);
  return m.seats.map(s=>[s.id,s.treeRole,positions.get(s.id)]);
 }
 for(const rooted of [true,false])assert.deepEqual(render(true,rooted),render(false,rooted));
});

test('a message from a separate project skirts the account and its title in either direction',async()=>{
 const {communityTree,deskRoute}=await mapView;
 const tree=communityTree(12,{width:740},true),account=tree.root;
 const upper={x:10,y:-131};
 for(const i of [0,1,2,10]){
  const lower=tree.point(i);
  const coordinates=(from,to)=>deskRoute(from,to,'work',account)
   .match(/-?[\d.]+ -?[\d.]+/g).map(pair=>pair.split(' ').map(Number));
  const points=coordinates(upper,lower);
  assert.deepEqual(points,coordinates(lower,upper).reverse());
  for(let j=1;j<points.length;j++){
   const [x,y]=points[j-1],[x2,y2]=points[j];
   if(Math.min(y,y2)>account.y+account.half||Math.max(y,y2)<0)continue;
   assert.ok(Math.min(Math.abs(x),Math.abs(x2))>=175&&x*x2>0);
  }
 }
});
