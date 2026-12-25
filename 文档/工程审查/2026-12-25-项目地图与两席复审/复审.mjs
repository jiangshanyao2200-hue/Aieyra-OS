// 从工程目录运行 node 文档/工程审查/2026-12-25-项目地图与两席复审/复审.mjs
// 只使用合成数据。导入真实的布局、IPC 适配和连线函数，不连接办公室或云端。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const root=new URL('../../../',import.meta.url);
const sources=['中枢/AIDEBUG/growth.mjs','中枢/AIDEBUG/neural-space.mjs',
  '核心/OS/Client/Desktop/host/growth-surface.cjs','核心/OS/Client/Desktop/host/link-office-status.cjs',
  '核心/OS/Program/workspace/wire-routing.mjs','核心/OS/Program/workspace/scene.mjs',
  '核心/OS/Program/official/link/product/office/web/growth-office.mjs'];
const fingerprint=()=>Object.fromEntries(sources.map(f=>[f,createHash('sha256').update(readFileSync(new URL(f,root))).digest('hex')]));
const before=fingerprint();
const load=i=>import(new URL(sources[i],root));
const {mountGrowth,memberLayout,roster}=await load(0);
const {growthAgenda}=await load(2);
const {ensureOfficeCanvas}=await load(3);
const {cable}=await load(4);
const {createScene,connectCards,redirectCards}=await load(5);
const {publicDeskStatus}=await load(6);
const result={time:new Date().toISOString(),node:process.version,sources:before};

async function link(){
  const url='http://127.0.0.1/';
  const outcomes=[];
  for(const mode of ['reset','cancel','closed','healthy']){
    let n=0,closed=false;
    const page={isDestroyed:()=>closed,getURL:()=>url+'#map',executeJavaScript:async()=>({ready:true}),
      async loadURL(){
        if(++n===1){
          closed=mode==='closed';
          throw Object.assign(new Error(mode),{errno:mode==='cancel'?-3:-101});
        }
      }};
    const run=ensureOfficeCanvas(page,url,{fresh:mode!=='healthy'});
    if(['cancel','closed'].includes(mode))await assert.rejects(run);
    else await run;
    assert.equal(n,mode==='healthy'?0:mode==='reset'?2:1);
    outcomes.push({mode,attempts:n});
  }
  return outcomes;
}

function layout(){
  const sizes=[0,1,2,3,4,5,11,12,13,32,39,40,41,59,60,61,79,80,81,119,120,121,160,201,400,1000,4096,10000];
  for(const count of sizes){
    let next=0;
    const positions=new Set();
    for(const {start,end,points} of memberLayout(count)){
      assert.equal(start,next);
      assert.equal(points.length,end-start);
      for(const {x,y,step} of points){
        assert([x,y,step].every(Number.isFinite)&&step>0);
        positions.add(x.toFixed(4)+'/'+y.toFixed(4));
      }
      next=end;
    }
    assert.equal(next,count);
    assert.equal(positions.size,count);
  }
  const users=roster([{id:2,name:'同名'},{id:1,name:'同名'},{id:2,name:'重复页'},
    {id:3,name:'占位',placeholder:true},{id:0,name:'空'},null]);
  assert.deepEqual(users.map(x=>x.id),[1,2]);
  return sizes;
}

// 最小 DOM 只提供挂载和轮询所需的方法。没有渲染，不评价屏幕可读性与性能。
async function pollCounts(total){
  const node=()=>({dataset:{},append(){},setAttribute(){},replaceChildren(){},querySelector:()=>null});
  let next,delay;
  const win={clearTimeout(){},addEventListener(){},setTimeout(fn,ms){next=fn;delay=ms;return 1;}};
  const doc={defaultView:win,createElement:node,createElementNS:node,createDocumentFragment:node};
  const rows=Array.from({length:total},(_,i)=>({id:i+1,name:'成员'+(i+1),updated:1,online:true}));
  let counts;
  const client={async growth(p){
    if(p.action==='agenda'){
      counts.agenda++;
      return {ok:true,seat:1,issues:[],seq:1,unchanged:p.seq===1,validUntil:Date.now()+60000};
    }
    assert.equal(p.action,'directory');
    counts.directory++;
    const start=p.after||0;
    return {ok:true,seat:1,seats:rows.slice(start,start+40),more:start+40<total};
  }};
  const updates={async call(){counts.localStatus++;return {};}};
  const view=mountGrowth({page:{ownerDocument:doc},stage:node(),repaint(){},
    api:{hub(p){return growthAgenda(client,updates,p);}}});
  const out={total};
  let run=()=>view.start();
  for(const phase of ['first','unchanged']){
    counts={agenda:0,directory:0,localStatus:0};
    next=undefined;
    run();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(typeof next,'function','应安排下一轮');
    assert.equal(delay,3500,'应完成一轮正常同步，未进入错误重试');
    assert.equal(counts.directory,Math.max(1,Math.ceil(total/40)));
    out[phase]={...counts};
    run=next;
  }
  view.stop();
  return out;
}

function deskTransitions(){
  const sample={name:'星河',working:true,workingUntil:100,activeTaskTitle:'地图',stage:'working',
    activeOp:'editing',progress:'布局调整中'};
  const cases=[[true,99,'working'],[true,100,'idle'],[true,101,'idle'],
    [null,99,'sync'],[false,99,'offline'],[true,80,'working']];
  return cases.map(([online,now,state])=>{
    const d=publicDeskStatus({...sample,online},now);
    assert.equal(d.state,state);
    assert.equal(d.live,state==='working');
    assert.equal(d.worker==='修改源码',d.live);
    assert.equal(d.label.includes('修改源码'),d.live);
    assert.equal(d.label.includes('布局调整中'),d.live);
    assert(d.label.includes(d.presence));
    return {state:d.state,text:d.label};
  });
}

async function directoryChange(){
  const page={ok:true,seat:2,seats:[{id:41,name:'B'}],more:false};
  const client={growth:async p=>{assert.equal(p.action,'directory');return page;}};
  const next=()=>growthAgenda(client,null,{peopleAfter:40,peopleSeat:1});
  const mismatch=await next();
  assert.equal(mismatch.ok,false);
  assert(!mismatch.people);
  page.seat=1;
  assert.equal((await next()).people[0].id,41);
  page.seats=[{id:40,name:'A'}];
  await assert.rejects(next,/游标/);
  return {seatChanged:'discarded',correctSeat:'accepted',sameCursor:'rejected'};
}

function wires(){
  const angles={left:0,right:180,top:90,bottom:-90};
  const a={x:0,y:0,w:132,h:96};
  let tested=0;
  const errors=[];
  for(const [x,y] of [[320,0],[-320,0],[0,-300],[0,300],[250,174],[250,-174],[-250,174],[-250,-174]]){
    const b={x,y,w:124,h:116};
    for(const k of [.25,.75,1,2,4])for(const from of Object.keys(angles))for(const to of Object.keys(angles)){
      const r=cable(a,b,k,from,to);
      if(r.fromSide!==from||r.toSide!==to||!Number.isFinite(r.angle)||
        Math.abs((r.angle-angles[to])%360)>1e-6||/NaN|Infinity/.test(r.path))errors.push({x,y,k,from,to,angle:r.angle});
      tested++;
    }
  }
  const s=createScene('review');
  s.placements=[{placementId:'one'},{placementId:'two'}];
  assert(connectCards(s,'one','two','right','top'));
  const orig=s.links[0];
  assert(redirectCards(s,orig,true));
  assert.deepEqual(s.links,[{from:'two',to:'one',fromSide:'top',toSide:'right'}]);
  assert(!redirectCards(s,orig,true));
  assert(redirectCards(s,s.links[0],true));
  assert.deepEqual(s.links,[orig]);
  assert(redirectCards(s,s.links[0],false));
  assert.deepEqual(s.links,[{from:'one',to:'two'}]);
  return {tested,errors:errors.length,sample:errors.slice(0,3)};
}
result.link=await link();
result.memberCounts=layout();
result.desk=deskTransitions();
result.directoryChange=await directoryChange();
result.polls=[];
for(const n of [1,40,41,400,1000]){
  const rows=await pollCounts(n);
  for(const p of [rows.first,rows.unchanged]){
    assert.equal(p.agenda,1,'议程应每轮一次');
    assert.equal(p.localStatus,1,'安装状态应每轮一次');
  }
  result.polls.push(rows);
}
result.wires=wires();
assert.deepEqual(fingerprint(),before,'复审期间输入有变化，请重跑');
console.log(JSON.stringify(result,null,2));
if(result.wires.errors)process.exitCode=1;
