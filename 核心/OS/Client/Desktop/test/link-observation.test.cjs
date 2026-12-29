'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {stationBriefs}=require('../host/link-office-status.cjs');
const root='../../../Program/official/link/product/office/web/';
const fixed=[{id:'core',state:'working'},{id:'settings',state:'idle'}];
test('one lead covering Link keeps one desk, its briefing and the Link queue across handoffs',async()=>{
 const {stationMap,layout}=await import(root+'station-map.mjs');
 const {deskArt}=await import(root+'desk-art.mjs');
 const now=Date.now(), at=new Date(now).toISOString();
 const seats=['lead','settings','center'].map(id=>({id,actor_id:id,name:id,project:'os',runtime:{}}));
 seats[0].presence={state:'running',source:'native_host',at};
 seats[0].runtime={seat_id:'lead',work_report:{at,task:'t',summary:'核对分工'}};
 seats[0].work_report_current=true;
 const manager={id:'maintainer',name:'Link 负责人',assigned:'lead',core:'lead',pending:2};
 const data={seats,os_seats:[],projects:[{id:'os',name:'OS'}],fixed_stations:[manager,{id:'center',assigned:'center'}],
   governance:[{actor_id:'lead',role:'leader',projects:['*'],active:true}],
   tasks:[{id:'t',project:'os',assignee:'lead',status:'doing',title:'协调'}],
   contacts:[{source:'settings',target:'lead',reason:'交接',at}],
   permanent_stations:[{id:'core',actor:'lead',name:'总负责人'},{id:'maintainer',actor:'lead',name:'Link 负责人'},
     {id:'center',actor:'center',name:'中枢负责人'}]};
 for(const slots of [data.permanent_stations,[...data.permanent_stations].reverse(),undefined]){
   const map=stationMap({...data,permanent_stations:slots},true,now,true);
   assert.equal(map.seats.length,3);
   assert.equal(new Set(map.seats.map(s=>s.actor_id)).size,3);
   const lead=map.seats.find(s=>s.id==='fixed:core');
   assert.equal(lead.nativeSeat,'lead');
   assert.equal(lead.role,'core');
   assert.equal(lead.fixed,manager);
   assert.match(lead.duty,/Link/);
   assert.equal(lead.summary,'核对分工');
   assert.deepEqual(lead.activeWork.map(t=>t.id),['t']);
   assert.equal(deskArt(lead),deskArt({...lead,fixed:undefined}));
   assert.equal(map.edges.length,1);
   assert.deepEqual([map.edges[0].a,map.edges[0].b].sort(),['fixed:core','settings']);
   const plan=layout(map,data.projects,{width:640,height:540});
   assert.equal(plan.positions.size,3);
   assert.equal(new Set([...plan.positions.values()].map(p=>p.y)).size,1);
 }
 const split=stationMap({...data,seats:[...seats,{id:'link',actor_id:'other',project:'os',name:'Link'}],
   fixed_stations:[{...manager,assigned:'other'}],permanent_stations:undefined},true,now,true);
 assert.equal(split.seats.length,4);
 assert.equal(split.seats.find(s=>s.permanent==='core').fixed,undefined);
 assert.equal(split.seats.find(s=>s.permanent==='maintainer').actor_id,'other');
 const empty=stationMap({seats:[],governance:[],tasks:[],fixed_stations:[]});
 assert.deepEqual(empty.seats.map(s=>s.id),['fixed:core','fixed:maintainer']);
});
test('one project keeps five desks together at fit, across refresh and narrower zoom',async()=>{
 const {stationMap,layout}=await import(root+'station-map.mjs');
 const data={projects:[{id:'os',name:'OS'}],os_seats:[],tasks:[],contacts:[],
   seats:Array.from({length:5},(_,n)=>({id:'s'+n,actor_id:'p'+n,name:'同名',project:'os',created:n+1,runtime:{}})),
   governance:[{actor_id:'p2',active:true,projects:['os'],role:'leader'}],
   fixed_stations:[{id:'maintainer',actor:'p3'}],
   permanent_stations:[{id:'maintainer',actor:'p3',name:'Link 负责人'}]};
 const map=stationMap(data,true,Date.now(),true);
 const read=(plan)=>[...plan.positions].sort(([,a],[,b])=>a.y-b.y||a.x-b.x).map(([id])=>id);
 const full=layout(map,data.projects,{width:1152,height:590});
 assert.equal(full.positions.size,5);
 assert.equal(new Set([...full.positions.values()].map(p=>p.y)).size,1);
 const order=read(full);
 assert(order.includes('fixed:maintainer')&&order.includes('s2'));
 const changed={...map,seats:map.seats.slice().reverse().map((s,i)=>({...s,state:i%2?'working':'lost'})),edges:[{a:order[0],b:order[4],kind:'work'}]};
 for(const width of [1152,1039,820,440,332,1152]){
   const result=layout(changed,data.projects,{width,height:586},[],full.ordering);
   assert.deepEqual(read(result),order);
   assert.equal(new Set([...result.positions.values()].map(p=>p.y)).size,Math.ceil(5/Math.max(1,Math.floor((width+16)/208))));
   const points=[...result.positions.values()];
   for(const a of points)for(const b of points)if(a!==b)assert(Math.abs(a.x-b.x)>=192||Math.abs(a.y-b.y)>=166);
   assert.deepEqual(read(layout(changed,data.projects,{width,height:586})),order);
 }
 const next={...map,seats:[...map.seats,{id:'aux',name:'别组',project:'aux',role:'member'}]};
 const other=layout(next,[...data.projects,{id:'aux',name:'辅助'}],{width:1152,height:590});
 assert.equal(new Set(order.map(id=>other.positions.get(id).y)).size,1);
 assert(other.positions.get('aux').y>other.positions.get(order[0]).y);
});
test('on-demand status distinguishes a finished turn from interrupted work and deliberate disconnect',async()=>{
 const {linkStatus,channelPresence}=await import(root+'station-status.mjs');
 const now=Date.now(),at=new Date(now-3600000).toISOString();
 const seat={id:'x',presence:{source:'station_inbox',state:'stale',at},station_binding:{native_session_id:'s'},
   runtime:{native_session_id:'s',seat_id:'x',runtime_reported_at:at,session_state:'expired',last_reported_state:'idle'}};
 const read=()=>linkStatus({presence:channelPresence(seat,{receive_mode:'turn_end'},now)},true,now).state;
 assert.equal(read(),'idle');
 seat.runtime.last_reported_state='waiting_user';
 assert.equal(read(),'waiting');
 seat.runtime.last_reported_state='running';
 assert.equal(read(),'expired');
 seat.runtime.session_state='connected';
 assert.equal(read(),'lost');
 seat.runtime.session_state='disconnected';
 assert.equal(read(),'offline');
});
test('Link projects only fresh public briefs from current members and targets a stable desk',async()=>{
 const now=Date.now(),event={sender:'session-a',recipient:'session-b',generation:7,at:new Date(now).toISOString(),seq:42,
   text:'private',brief:'已交付'};
 const desk={name:'同名',state:'running',current:true,generation:7};
 const board={mother:{id:'root'},briefs_available:true,seats:[{...desk,id:'session-a'},{...desk,id:'session-b'},
   {...desk,current:false,id:'gone'}, {...desk,state:'idle',id:'old'}],
   briefs:[event,{...event,generation:6,brief:'late'},{...event,sender:'gone',brief:'released'},
   {...event,at:new Date(now-310000).toISOString(),brief:'stale'}]};
 const projected=stationBriefs(board,fixed,()=> 'working',now);
 const data=stationBriefs(board,fixed,s=>s==='running'?'working':'idle',now);
 assert.equal(data.length,4);
 assert.equal(data[2].summary,'已交付');
 assert.deepEqual(data[2].events[0].targets,[data[3].actor]);
 assert.equal(data[2].events[0].id,projected[2].events[0].id);
 assert.doesNotMatch(JSON.stringify(data),/private|late|released|stale|session-|gone/);
 const {stationMap}=await import(root+'station-map.mjs');
 const map=stationMap({governance:[],projects:[],tasks:[],seats:[],fixed_stations:[],os_seats:data},true,now,true);
 assert.equal(map.seats.find(s=>s.actor_id===data[2].actor).summary,'已交付');
 assert(!map.seats.some(s=>s.id==='fixed:archive'));
});
test('read-only Link distinguishes work, assignment, disconnection and recent completion',async()=>{
 const {stationGlance}=await import(root+'station-glance.mjs');
 const task={id:'a',status:'doing',title:'执行核对',brief:'已派工'};
 const worker={state:'working',task,shortTitle:'核对',summary:'第一批已确认',work:[task,
 {id:'b',status:'done',title:'第一件',updated:1},{id:'c',status:'completed',title:'第二件',updated:2}]};
 const {activeTicket,statusDetail,...visible}=stationGlance(worker,true);
 assert.deepEqual(activeTicket,task);
 assert.equal(statusDetail.busy,true);
 assert.equal(statusDetail.executionKind,'working');
 assert.equal(statusDetail.hasActiveTask,true);
 assert.deepEqual(visible,{title:'执行核对',brief:'第一批已确认',visibleTitle:'核对',past:[],assigned:false});
 assert.equal(stationGlance({...worker,state:'idle'},true).assigned,true);
 const {activeTicket:ticket,statusDetail:detail,...history}=stationGlance(worker,false);
 assert.equal(ticket,null);
 assert.equal(detail.hasActiveTask,false);
 assert.equal(detail.busy,false);
 assert.deepEqual(history,{title:'',brief:'',visibleTitle:'',past:['第二件','第一件'],assigned:false});
 assert.deepEqual(stationGlance({state:'idle',work:worker.work},true).past,['第二件','第一件']);
 assert.equal(stationGlance({state:'working',summary:'简报'},true).visibleTitle,'简报');
});

test('fixed reading area separates a reported task from a pending assignment and drops stale activity',async()=>{
 const {stationNoteData}=await import(root+'station-glance.mjs');
 const old={status:'completed',id:'old',title:'上次交付'};
 const pending={status:'planned',id:'later',title:'排队任务',brief:'交付说明'};
 const actor={name:'Lino',state:'working',work:[old],assignedWork:[pending],
   shortTitle:'画布交互',summary:'已完成窄窗核对',runtime:{work_report:{at:1700000000}}};
 const read=(patch={},online=true)=>stationNoteData({...actor,...patch},online,'工作中');
 const live=read();
 assert.deepEqual(live.entries,[{title:'画布交互',brief:'已完成窄窗核对',phase:'working',owner:'',at:1700000000000}]);
 assert.deepEqual(live.past,[]);
 assert.equal(read({state:'idle'}).entries[0].phase,'assigned');
 assert.equal(read({state:'idle'}).entries[0].title,'排队任务');
 assert.doesNotMatch(JSON.stringify(read({state:'idle'})),/画布交互|已完成窄窗/);
 assert.deepEqual(read({state:'idle',assignedWork:[]}).past,['上次交付']);
 for(const event of [read({},false),read({state:'lost'}),read({state:'offline'})]){
   assert.deepEqual(event.entries,[]);assert.deepEqual(event.past,[]);
 }
 const only=read({shortTitle:'',summary:'更新画布。已通过自动测试。'}).entries[0];
 assert.equal(only.title,'更新画布');assert.equal(only.brief,'已通过自动测试。');
 assert.equal(read({summary:'画布交互'}).entries[0].brief,'');
 assert.deepEqual(read({shortTitle:'',summary:''}).past,[]);
});

test('a shared desk distinguishes parallel owners and excludes stale or private fields in the hover area',async()=>{
 const {stationNoteData}=await import(root+'station-glance.mjs');
 const pair={name:'Aria · Mira',state:'working',osSeat:{members:[
   {name:'Aria',state:'working',assignment:'检查手势',summary:'试用滚轮',events:[{text:'私人记录'}]},
   {name:'Mira',state:'waiting',assignment:'检查图片',summary:'等待确认',actor:'私人标识'}]}};
 const first=stationNoteData(pair,true,'等待确认');
 assert.deepEqual(first.entries.map(x=>[x.owner,x.title,x.brief]),[['Mira','检查图片','等待确认'],['Aria','检查手势','试用滚轮']]);
 assert.doesNotMatch(JSON.stringify(first),/私人/);
 pair.osSeat.members[1].state='lost';
 assert.deepEqual(stationNoteData(pair,true,'工作中').entries.map(x=>x.owner),['Aria']);
 pair.osSeat.members[1]={name:'Mira',state:'idle',areas:[{coord:'A2',state:'绘制中'}]};
 const summary=stationNoteData({name:'团队',state:'working',rows:[
   {name:'待命工位',state:'idle',assignedWork:[{title:'排队中',status:'planned'}]},pair]},true,'工作中');
 assert.equal(summary.more,1);
 assert.deepEqual(summary.entries.map(x=>x.title),['检查手势','绘图专家 · A2']);
 assert.equal(summary.entries[1].brief,'绘制中');
 assert.deepEqual(stationNoteData(pair,false,'失联').entries,[]);
});

test('fresh profile: program desks exist before the first turn, roles are independent of project and display name',async()=>{
 const {teamSnapshot}=require('../host/link-office-status.cjs');
 const {stationMap,layout,teamFootprint}=await import(root+'station-map.mjs');
 const {deskArt}=await import(root+'desk-art.mjs');
 const programs=['workspace','executor','browser','link','center','settings'].map((program,i)=>({
   program,duty:program,name:'同名',bound:true,state:i===2?'running':'unconfigured',session:i===2,
   prompt:'private',last:'private',id:'private'
 }));
 const row=teamSnapshot({mother:{name:'Eyra',current:true,id:'',state:'idle'},programs});
 assert.equal(row.fixed.length,7);assert.equal(row.fixed[3].state,'working');
 assert.doesNotMatch(JSON.stringify(row),/private/);
 const data={governance:[],projects:[{id:'os',name:'研发项目'}],tasks:[],seats:[],fixed_stations:[],os_seats:row.canvas};
 const map=stationMap(data,true,Date.now(),true);
 assert.equal(map.seats.length,6);
 assert.deepEqual(map.seats.find(s=>s.program==='executor').osSeat.members.map(m=>m.id),['executor','workspace']);
 assert.equal(new Set(map.seats.map(s=>s.id)).size,6);
 for(const s of map.seats){
  assert.equal(s.project,'eyra-team');
  assert.match(deskArt(s),/<svg class="studio"/);
  assert.doesNotMatch(deskArt(s),/<image|<circle|<canvas|radialGradient|aura|<filter/);
 }
 assert.deepEqual(teamFootprint,{width:154,height:166});
 for(const width of [320,440,530,660,1030,1180,1920]){
  const plan=layout(map,data.projects,{width,height:712});
  assert.deepEqual(plan.zones.map(z=>z.name),['艾拉 AI 团队']);
  assert.equal(plan.positions.size,6);
  const points=[...plan.positions.values()];
  assert(Math.abs(Math.max(...points.map(p=>p.x))+Math.min(...points.map(p=>p.x)))<.1);
  if(width>=1030)assert.equal(new Set(points.map(p=>p.y)).size,1);
  for(const [id,a] of plan.positions)for(const [other,b] of plan.positions)
   if(id!==other)assert(Math.abs(a.x-b.x)>=teamFootprint.width||Math.abs(a.y-b.y)>=teamFootprint.height);
 }
});

test('an accepted program task and the return brief use one desk and never expose private identifiers', async()=>{
 const {teamSnapshot}=require('../host/link-office-status.cjs');
 const {stationMap}=await import(root+'station-map.mjs');
 const {stationGlance}=await import(root+'station-glance.mjs');
 const at=new Date().toISOString();
 const board={mother:{id:'private-mother',name:'Eyra',current:true,generation:3,state:'running'},
  programs:[{program:'browser',name:'Navi',duty:'互联网',state:'running',bound:true,session:true}],
  seats:[{id:'private-browser',program:'browser',current:true,generation:7,name:'Navi',state:'running'},
    {id:'private-guest',current:true,generation:2,name:'Navi',state:'running'}],
  briefs_available:true,briefs:[
   {sender:'private-browser',recipient:'private-mother',generation:7,at,seq:2,brief:'页面已就绪'},
   {sender:'private-mother',recipient:'private-browser',generation:3,at,seq:1,brief:'核对页面',assignment:true,text:'private instructions'}]};
 const {fixed,canvas}=teamSnapshot(board);
 assert.equal(canvas.length,3);
 assert.doesNotMatch(JSON.stringify(fixed),/actor|events|private|页面/);
 assert.doesNotMatch(JSON.stringify(canvas),/private/);
 assert.equal(canvas[0].events[0].targets[0],canvas[1].actor);
 assert.equal(canvas[2].assignment,undefined);
 const map=stationMap({tasks:[],fixed_stations:[],projects:[],governance:[],seats:[],os_seats:canvas});
 const item=stationGlance(map.seats.find(s=>s.program==='browser'),true);
 assert.equal(item.title,'核对页面');
 assert.equal(item.brief,'页面已就绪');
 const ended=stationMap({tasks:[],fixed_stations:[],projects:[],governance:[],seats:[],
  os_seats:[{...canvas[1],state:'idle',lastCompletion:{title:'核对结束',at}}]});
 const {statusDetail,activeTicket,...idle}=stationGlance(ended.seats[0],true);
 assert.equal(activeTicket,null);
 assert.equal(statusDetail.busy,false);
 assert.equal(statusDetail.isRealFinish,false);
 assert.doesNotMatch(JSON.stringify(statusDetail),/private/);
 assert.deepEqual(idle,{title:'',brief:'',visibleTitle:'',assigned:false,past:['核对结束']});
});

test('Link preserves pixel drawings and gives each device a scalable mark independent of status',async()=>{
 const {deskArt,pixelImage}=await import(root+'desk-art.mjs');
 for(const [platform,kind] of [['windows','pc'],['android','phone'],['linux','server']]){
  const desk={id:'guest-'+platform,agent:{platform}};
  const art=deskArt({...desk,state:'working'});
  assert.match(art,/class="studio"/);
  assert.match(art,/class="sweep"/);
  assert.ok(art.includes('data-mark="'+kind+'"'));
  assert.doesNotMatch(art,/emitter|device-|equipment|<image/);
  assert.equal(deskArt({...desk,state:'lost'}),art);
 }
 const drawing=['.2.','222','.2.'];
 assert.equal(deskArt({id:'artist',pixel_avatar:{pixels:drawing}}),pixelImage(drawing));
 assert.match(deskArt({id:'operator',fixed:{id:'maintainer'}}),/data-mark="maintainer"/);
 assert.match(deskArt({id:'operator',permanent:'core'}),/data-mark="principal"/);
});

test('Link keeps fitted desks visible through initial zoom and balances compact team rows',async()=>{
 const {layout,overviewLevels}=await import(root+'station-map.mjs');
 const seats=Array.from({length:6},(_,i)=>({id:'team-'+i,team:true}));
 for(const viewport of [{width:412,height:397},{width:652,height:557}]){
  const {positions}=layout({seats,edges:[]},[],viewport);
  assert.equal(new Set([...positions.values()].map(p=>p.y)).size,2);
  assert.equal(new Set([...positions.values()].map(p=>p.x)).size,3);
 }
 for(const fitted of [.12,.35,.58843,.64,.7,1,1.28]){
  const [[farOut,farIn],[out,back]]=overviewLevels(fitted,.09);
  assert(.09<farOut&&farOut<farIn&&farIn<out&&out<back&&back<fitted);
 }
});

test('Link marks have scoped gradients and separate working contours for each partner',async()=>{
 const {deskArt,groupDeskArt}=await import(root+'desk-art.mjs');
 const ids=new Set();
 for(const [program,parts] of Object.entries({browser:['glider'],link:['weave'],center:['flare'],
    settings:['iris'],core:['face-core','face-workstation'],executor:['face-executor','face-workspace']})){
  const seat={id:'program:'+program,program,osSeat:parts.length===2?{members:[{},{}]}:{}};
  const art=deskArt(seat);
  assert.equal(deskArt({...seat,state:'lost'}),art);
  for(const part of parts)assert.ok(art.includes(part));
  assert.equal((art.match(/class="portrait /g)||[]).length,parts.length===2?2:0);
  if(parts.length===2)assert.equal((art.match(/class="sweep"/g)||[]).length,2);
  assert.doesNotMatch(art,/emitter|device-|equipment|readout|<filter|<image/);
  for(const [,id] of art.matchAll(/id="([^"]+)"/g)){assert(!ids.has(id));ids.add(id);}
  for(const [,id] of art.matchAll(/url\(#([^)]+)\)/g))assert.ok(art.includes('id="'+id+'"'));
 }
 assert.match(groupDeskArt({id:'link',whole:true}),/class="weave"/);
});

test('Station symbols accept only drawing commands, respect the current binding and reset cleanly',async()=>{
 const {validSymbol,deskArt}=await import(root+'desk-art.mjs');
 const layer={d:'M8 8 L32 5 Q60 4 60 18 C45 32 21 64 12 40 Z',paint:'light'};
 const symbol={color:'#93abcf',layers:[layer]};
 const sample={id:'guest',pixel_avatar:{appearance:{symbol,leader:true},leader_binding:7}};
 assert.ok(validSymbol(symbol));
 assert.match(deskArt(sample),/data-mark="custom"/);
 const fixed={...sample,fixed:{id:'maintainer'},station_binding:{version:7}};
 assert.match(deskArt(fixed),/data-mark="custom"/);
 assert.match(deskArt({...fixed,station_binding:{version:8}}),/data-mark="maintainer"/);
 assert.doesNotMatch(deskArt({...sample,pixel_avatar:{appearance:{}}}),/data-mark="custom"/);
 for(const patch of [{color:'blue'}, {layers:Array(9).fill(layer)}, {layers:[{...layer,paint:'bad'}]},
    ...['M1 2 Q4','M2 3 Z','M1 3 L70 1','M0 1 L9.123 4','M0 0 L3 1"','M3 2 L8 1 Z L2 3'].map(d=>({layers:[{...layer,d}]}))]){
  const bad={...symbol,...patch};assert.equal(validSymbol(bad),false);
  assert.doesNotMatch(deskArt({id:'bad',pixel_avatar:{appearance:{symbol:bad}}}),/data-mark="custom"/);
 }
});

test('The short line uses current work only and keeps paired reports attributable',async()=>{
 const {deskBrief}=await import(root+'station-glance.mjs');
 const s={state:'working',summary:'核对筛选结果。详细说明。',shortTitle:'核对筛选'};
 assert.equal(deskBrief(s,'working',''),'核对筛选');
 assert.equal(deskBrief({...s,shortTitle:''},'working',''),'核对筛选结果');
 assert.equal(deskBrief({assignedWork:[{title:'排队任务',status:'planned'}]},'working','排队任务'),'');
 const pair={osSeat:{members:[{...s,name:'Aria'},{state:'working',name:'Mira',assignment:'整理排版'}]}};
 assert.equal(deskBrief(pair,'working',''),'Aria · 核对筛选结果　　Mira · 整理排版');
 pair.osSeat.members[0].state='offline';
 assert.equal(deskBrief(pair,'working',''),'Mira · 整理排版');
 assert.equal(deskBrief(pair,'lost',''),'');
 assert.equal(deskBrief({summary:'测'.repeat(70)},'working','').length,36);
});

test('Station lookup matches a partner, project and current state without searching task details',async()=>{
 const {matches}=await import(root+'station-search.mjs');
 const rows=[{name:'Aria · Mira',members:['Aria','Mira'],project:'团队',detail:'项目执行',status:'工作中',state:'working'},
   {name:'Mirage',members:[],project:'设计',detail:'',status:'失联',state:'lost',summary:'内部备注'}];
 assert.equal(matches(rows,'Ｍｉｒａ')[0],rows[0]);
 assert.deepEqual(matches(rows,'团队 工作'),[rows[0]]);
 assert.deepEqual(matches(rows,'设计'),[rows[1]]);
 assert.deepEqual(matches(rows,'内部备注'),[]);
 assert.equal(matches(rows,'')[0],rows[1]);
});

test('aggregate desks use live membership and never duplicate a task or restore a removed seat',async()=>{
 const {deskGroups,groupGrid}=await import(root+'station-map.mjs');
 const {groupDeskArt}=await import(root+'desk-art.mjs');
 const regions=[{id:'eyra-team',members:['a','b','a','gone']},{id:'project',members:['c']}];
 const seats=[{id:'a',state:'working'},{id:'b',state:'idle'},{id:'c',state:'waiting'}];
 const [team,project]=deskGroups(regions,seats);
 assert.equal(team.count,2);assert.equal(team.active,1);assert.equal(project.alert,1);
 const all=deskGroups(regions,seats,true);
 assert.equal(all.length,1);assert.equal(all[0].count,3);assert.equal(all[0].name,'Link');
 for(const item of [team,project,...all]){
  const art=groupDeskArt(item);
  assert.match(art,/group-art/);assert.doesNotMatch(art,/radialGradient|aura|circle|<filter/);
 }
 for(const width of [390,720,1180])for(const n of [1,2,5,11]){
  const grid=groupGrid(n,width,648);
  for(const p of grid)assert(Math.abs(p.dx)+p.size/2<=width/2);
 }
});

test('Link separates a lost partner from live work and keeps speech bound to its speaker',async()=>{
 const {teamStations,deskGroups,groupStatus}=await import(root+'station-map.mjs');
 const {publicSpeaker}=await import(root+'station-priority.mjs');
 const {stationNoteData}=await import(root+'station-glance.mjs');
 const now=Date.now();
 const a={id:'executor',actor:'a',name:'Aria',state:'working',summary:'正在验证',lastCompletion:{at:now-10,title:'旧任务'}};
 const b={id:'workspace',actor:'b',name:'Mira',state:'lost',summary:'过期简报'};
 const osSeat=teamStations([a,b],now)[0];
 assert.equal(osSeat.state,'working');assert.equal(osSeat.notice,'');
 const desk={id:'desk',actor_id:'a',name:osSeat.name,state:osSeat.state,osSeat};
 const note=stationNoteData(desk,true,'工作中');
 assert.deepEqual(note.lost,['Mira']);assert.equal(note.entries.length,1);assert.equal(note.entries[0].brief,'正在验证');
 assert.equal(publicSpeaker(desk,{actor:'a',member:'executor',origin:'a'}),true);
 const speech={actor:'a',member:'workspace',origin:'b'};
 assert.equal(publicSpeaker(desk,speech),false);
 b.state='idle';assert.equal(publicSpeaker(desk,speech),true);
 b.actor='new';assert.equal(publicSpeaker(desk,speech),false);
 assert.equal(publicSpeaker({actor_id:'a',state:'lost'},{actor:'a'}),false);
 const [group]=deskGroups([], [desk,{id:'other',state:'lost'}],true);
 assert.equal(groupStatus(group),'1 工作中 · 1 失联');
 assert.equal(deskGroups([], [{id:'other',state:'lost'}],true)[0].state,'lost');
});

test('Link paired desk attributes the real speaker, compacts one receipt and keeps decisions in front',async()=>{
 const {stationMap,teamStations}=await import(root+'station-map.mjs');
 const {pairEvents,queueSpeech,speechReceipt}=await import(root+'station-priority.mjs');
 const {stationGlance}=await import(root+'station-glance.mjs');
 const {teamSnapshot}=require('../host/link-office-status.cjs');
 const now=Date.now(),at=new Date(now-15).toISOString();
 const common={current:true,state:'running',generation:5,bound:true,session:true};
 const programs=[['executor','Aria'],['workspace','Mira']].map(([program,name],i)=>({...common,program,name,id:'private-'+i}));
 const update={sender:'private-0',recipient:'private-1',brief:'校对完成',delivery:true,at,seq:7,generation:5,text:'PRIVATE',parameter:'PRIVATE'};
 const board={mother:{name:'Eyra',id:'private-mother',state:'idle'},programs,seats:programs,briefs_available:true,
  briefs:[{...update,sender:'private-1',recipient:'private-0',seq:8,brief:'请确定图稿',delivery:false},update,update]};
 programs[1].state='waiting_user';
 const {canvas}=teamSnapshot(board);
 assert.doesNotMatch(JSON.stringify(canvas),/PRIVATE|private-/);
 const data={tasks:[],governance:[],projects:[],seats:[],os_seats:canvas};
 const view=stationMap(data,true,now),seat=view.seats.find(r=>r.program==='executor');
 assert.equal(seat.osSeat.notice,'需决定');assert.equal(seat.osSeat.focus,'workspace');
 assert.equal(stationGlance(seat,true).brief,'Mira 请确定图稿');
 const events=pairEvents(canvas,view.seats);assert.equal(events.length,2);
 assert.deepEqual(events.map(e=>[e.speaker,e.toName,e.priority]),[['Aria','Mira',4],['Mira','Aria',6]]);
 assert.equal(new Set(events.map(e=>e.actor)).size,1);
 assert.ok(events.every(e=>e.targets.length===0));
 const queue=[];
 assert(!queueSpeech(queue,events[0]));assert(queueSpeech(queue,events[1]));
 for(let i=0;i<8;i++)queueSpeech(queue,{priority:3,id:i});
 queueSpeech(queue,events[1]);assert.deepEqual(queue.map(e=>e.priority),[6,4,3,3]);
 assert.equal(queue[0].speaker,'Mira');
 const last=speechReceipt(null,events[1]);assert.equal(speechReceipt(last,events[0]),last);
 const [original,b]=seat.osSeat.members,a={...original,lastCompletion:null};
 const priority=(first,second)=>teamStations([first,second],now)[0];
 const blocked={...b,state:'error'};
 assert.equal(priority(a,blocked).notice,'受阻');
 const delivered={...b,state:'idle',lastCompletion:{at:now-30,title:'图稿交付'}};
 assert.equal(priority(a,delivered).summary,'Mira 图稿交付');
 assert.equal(priority({...a,lastCompletion:{at:now-80,title:'先前的交付'}},delivered).summary,'Mira 图稿交付');
 const concurrent=priority({...a,summary:''},{...b,summary:'',state:'working'});
 assert.equal(concurrent.summary,'两人并行');
 assert.equal(priority(a,{...delivered,lastCompletion:{at:now-10010}}).focus,'executor');
 const area={...b,summary:'',state:'idle',areas:[{coord:'B2',state:'生成中'}]};
 assert.match(priority({...a,state:'idle'},area).summary,/@B2/);
 const stale=stationMap({...data,os_seats:[a,area]},false,now).seats[0];
 assert(stale.osSeat.members.every(m=>!m.areas.length&&!m.assignment&&!m.summary&&m.state==='lost'));
});

test('one operator has one visible desk across three roles, split, return and retirement',async()=>{
 const {stationMap,layout}=await import(root+'station-map.mjs');
 const seat=id=>({id,actor_id:id,name:id==='lead'?'Aieyra领导工位':id,project:'os',runtime:{},membership_state:'active'});
 const slots=['core','maintainer','center'].map((id,i)=>({id,actor:'lead',name:['总负责人','Link 负责人','中枢负责人'][i]}));
 const fixed=slots.slice(1).map(s=>({...s,assigned:s.actor,core:'lead',pending:2}));
 const input={seats:[seat('lead'),{...seat('past'),membership_state:'removed'}],tasks:[],governance:[],
   projects:[{id:'os',name:'OS'}],fixed_stations:fixed,os_seats:[]};
 for (const order of [slots,[...slots].reverse(),[slots[1],slots[0],slots[2]],undefined]){
   const map=stationMap({...input,permanent_stations:order},true,Date.now(),true);
   assert.equal(map.seats.length,1);
   const [desk]=map.seats;
   assert.equal(desk.id,'fixed:core');
   assert.equal(desk.occupantName,'Aieyra领导工位');
   assert.deepEqual(desk.positions.map(r=>r.id),['core','maintainer','center']);
   assert.equal(desk.fixed,fixed[0]);
   assert.match(desk.duty,/Link.*中枢/);
   assert.equal(layout(map,input.projects,{width:440,height:520}).positions.size,1);
 }
 const split=slots.map(s=>s.id==='core'?s:{...s,actor:'other'});
 const map=stationMap({...input,seats:[...input.seats,seat('other')],permanent_stations:split.reverse()});
 assert.deepEqual(map.seats.map(s=>s.actor_id),['lead','other']);
 assert.deepEqual(map.seats[1].positions.map(s=>s.id),['maintainer','center']);
 assert.deepEqual(stationMap({...input,permanent_stations:split}).seats.map(s=>s.actor_id),['lead']);
});

test('a dense narrow board fits every desk before the two overview thresholds',async()=>{
 const {layout,stationMap,overviewLevels}=await import(root+'station-map.mjs');
 const {simulation}=await import(root+'simulation.mjs');
 for(const width of [312,422,1092]){
  const data=simulation(48,48);
  const map=stationMap(data,true);
  const {positions,zones}=layout(map,data.projects,{width,height:536},data.organizations);
  assert.equal(positions.size,48);
  const desks=[...positions.values()];
  const w=Math.max(...desks.map(p=>p.x+96),...zones.map(z=>z.left+z.width))-Math.min(...desks.map(p=>p.x-96),...zones.map(z=>z.left));
  const h=Math.max(...desks.map(p=>p.y+85))-Math.min(...desks.map(p=>p.y-78),...zones.map(z=>z.top));
  const fit=Math.min(width/w,490/h);
  assert(fit>.18,'fit '+fit+' at '+width);
  const [[out,inward],[near,back]]=overviewLevels(fit,.09);
  assert(.09<out&&out<inward&&inward<near&&near<back&&back<fit);
  for(let a=0;a<desks.length;a++)for(const b of desks.slice(a+1)){
   assert(Math.abs(desks[a].x-b.x)>=192||Math.abs(desks[a].y-b.y)>=166);
  }
 }
});
test('program routes use real source and target identities, collapsing paired desks and repeated events',async()=>{
 const {stationMap}=await import(root+'station-map.mjs');
 const at=Date.now();
 const rows=['core','workstation','executor','workspace','iris'].map(id=>({
   id,name:'同名',actor:'actor-'+id,state:'working',source:'workspace.snapshot',events:[]}));
 const render=()=>stationMap({governance:[],seats:[],tasks:[],os_seats:rows},true,at,true).routes;
 const event={actor:'actor-workstation',id:'one',at,text:'公开简报',targets:['actor-core','missing']};
 rows[1].events=[event,{...event,actor:'actor-workspace',targets:['actor-iris']}];
 assert.deepEqual(render(),[]);
 event.targets.push('actor-workspace','actor-executor');
 rows[2].events=[{...event,id:'two',actor:'actor-executor',targets:['actor-core']}];
 assert.deepEqual(render(),[{a:'program:core',b:'program:executor',kind:'work',interactionAt:at}]);
 rows[1].actor='replacement';rows[2].events=[];
 assert.deepEqual(render(),[]);
});

test('stacked desks route both directions around the label and skip intervening icons',async()=>{
 const {deskRoute}=await import(root+'station-map.mjs');
 const top={x:60,y:0},next={x:60,y:171},last={x:60,y:342};
 const coordinates=(a,b)=>deskRoute(a,b,'work').match(/-?\d+(?:\.\d+)?/g).map(Number);
 for(const [a,b,side] of [[top,next,1],[next,top,1],[top,last,-1],[last,top,-1]]){
  const p=coordinates(a,b);
  assert.equal(p[0],a.x+side*64);
  assert.equal(p[1],a.y-38);
  assert.equal(p.at(-2),b.x+side*64);
  assert.equal(p.at(-1),b.y-38);
  assert.ok(p.filter((_,i)=>i%2===0).slice(1,-1).every(x=>(x-a.x)*side>=96));
 }
 assert.match(deskRoute(top,{x:268,y:0}),/Q/);
 assert.match(deskRoute(top,{x:268,y:171}),/C/);
});

test('grid preferences never apply to another project, branch or an unrelated newcomer',async()=>{
 const {applyStationOrder,stationScope}=await import(root+'station-map.mjs');
 const seats=['a','b','c','d','e'].map((id,i)=>({id,project_id:i===2?'other':'os',branch_id:i===3?'dev':''}));
 const scope=stationScope(seats[0]),before=new Map(seats.map((s,i)=>[s.id,{x:i*200,y:0}]));
 const next=applyStationOrder(seats,new Map(before),new Map([[scope,['c','d','b','a','a','missing']]]));
 assert.equal(next.get('a'),before.get('b'));assert.equal(next.get('b'),before.get('a'));
 for(const id of ['c','d','e'])assert.equal(next.get(id),before.get(id));
 seats[1].project_id='other';
 assert.deepEqual(applyStationOrder(seats,new Map(before),new Map([[scope,['b','a']]])),before);
});

test('project and map agree after a frozen turn, a lease expiry and a fresh return',async()=>{
 const {stationMap,deskGroups,groupStatus}=await import(root+'station-map.mjs');
 const {stationGlance}=await import(root+'station-glance.mjs');
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const now=Date.now(), actor='assignee', id='desk', native='mock-session';
 const task={id:'accepted',status:'doing',assignee:actor,owner:actor,project:'os',title:'核对结果'};
 function snapshot(seconds,transport,observed){
  const at=(now-1000*seconds)/1000, connected=transport==='connected';
  const running=observed==='running';
  const seat={actor_id:actor,id,project:'os',name:'样例席',membership_state:'active',connected,
   station_binding:{native_session_id:native},channel:{receive_mode:'turn_end'},
   runtime:{native_session_id:native,seat_id:id,session_state:transport,bound:connected,lease_until:now/1000+55,
    last_reported_state:observed,runtime_reported_at:at,work_report:{at,summary:'核对结果',task:task.id}},
   presence:{source:'station_channel',state:observed,at},work_report_current:running};
  const row={actor,name:seat.name,connected,communication:'on_demand',receive_mode:'turn_end',
   source:'station_channel',transport,reported:running,reported_at:at,state:observed};
  const member=stationMap({seats:[seat],tasks:[task],governance:[]},true,now).seats[0];
  const group=deskGroups([],[member],true)[0];
  const view=stationGlance(member,true);
  const feed=buildProjectFeed({project:'os',now,data:{stations:[row],task_claims:[{actor,task:task.id,brief:task.title}]}});
  const busy=[member.state==='working',group.active>0,view.statusDetail.busy,/工作中|正在推进/.test(feed.members[0].stateText+feed.summary)];
  assert.equal(view.statusDetail.hasActiveTask,true);
  assert.equal(feed.members[0].hasActiveTask,true);
  return {busy,group:groupStatus(group),summary:feed.summary};
 }
 const live=[true,true,true,true],quiet=[false,false,false,false];
 assert.deepEqual(snapshot(1,'connected','running').busy,live);
 assert.deepEqual(snapshot(181,'connected','running').busy,quiet);
 const aged=snapshot(600,'expired','idle');
 assert.deepEqual(aged.busy,quiet);
 assert.match(aged.group,/过期/);
 assert.match(aged.summary,/过期/);
 const legacy=snapshot(600,'disconnected','offline');
 assert.doesNotMatch(legacy.group+legacy.summary,/主动|已收工/);
 assert.deepEqual(snapshot(2,'connected','running').busy,live);
});

test('public roster hides the other ticket but keeps a fresh reassignment visible across Link',async()=>{
 const {stationMap}=await import(root+'station-map.mjs');
 const {stationGlance}=await import(root+'station-glance.mjs');
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const {stationStatusDetail}=await import(root+'station-status.mjs');
 const actor='assignee',id='seat',native='fixture',now=Date.now(),at=now/1000-2;
 const task={id:'original',owner:actor,assignee:actor,project:'os',title:'核对原单',status:'doing'};
 const seat={actor_id:actor,id,project:'os',name:'执行席',membership_state:'active',connected:true,
  station_binding:{native_session_id:native},channel:{receive_mode:'turn_end'},
  presence:{source:'station_channel',state:'running',at},work_report_current:true,
  runtime:{native_session_id:native,seat_id:id,session_state:'connected',bound:true,lease_until:at+120,
   last_reported_state:'running',runtime_reported_at:at,work_report:{at,task:'other-id',summary:'other-detail'}}};
 const member=stationMap({seats:[seat],governance:[],tasks:[task]},true,now).seats[0];
 assert.equal(member.state,'deferred');
 assert.equal(member.summary,'');
 assert.equal(member.activeWork.length,0);
 const detail=stationGlance(member,true).statusDetail;
 assert.equal(detail.executionKind,'repurposed');
 assert.equal(detail.busy,false);
 // project_board.roster redacts the other task, its title and the reported flag.
 const row={actor,name:seat.name,connected:true,reported:false,source:'station_channel',transport:'connected',
  receive_mode:'turn_end',state:'deferred',reported_at:new Date(at*1000).toISOString(),other_assignment:true};
 const feed=buildProjectFeed({project:'os',now,data:{stations:[row],task_claims:[{actor,task:task.id,brief:task.title}]}});
 assert.match(feed.members[0].summaryLine,/窗口另用/);
 assert.doesNotMatch(JSON.stringify([detail,feed]),/other-id|other-detail/);
 const opts={now,hasActiveTask:true,activeTaskId:task.id};
 for(const change of [{other_assignment:false},{reported_at:at-200},{checkpoint_updated:at+1},{binding_invalid:true}]){
  const proof=stationStatusDetail({...row,...change},opts);
  assert.notEqual(proof.executionKind,'repurposed');
  assert.equal(proof.busy,false);
 }
 assert.notEqual(stationStatusDetail(row,{...opts,hasActiveTask:false}).executionKind,'repurposed');
});

test('project feed partitions updates by Today/Yesterday/Date, avoids merging across >30m or day boundaries, and tracks latestSeq across items',async()=>{
 const {buildProjectFeed,formatFeedTimeGroup}=await import(root+'project-feed.mjs');
 const now=new Date('2026-12-19T14:30:00+08:00').getTime();
 const todayRecent=new Date('2026-12-19T14:25:00+08:00').toISOString();
 const todayEarlier=new Date('2026-12-19T14:20:00+08:00').toISOString();
 const todayGap=new Date('2026-12-19T13:10:00+08:00').toISOString();
 const yesterdayTs=new Date('2026-12-18T22:15:00+08:00').toISOString();
 const olderTs=new Date('2026-12-15T09:05:00+08:00').toISOString();
 assert.equal(formatFeedTimeGroup(todayRecent,now),'今天');
 assert.equal(formatFeedTimeGroup(yesterdayTs,now),'昨天');
 assert.equal(formatFeedTimeGroup(olderTs,now),'12月15日');
 const feed=buildProjectFeed({
  project:'os',
  now,
  data:{
   stations:[{actor:'a1',name:'执行席',connected:true,reported:true,state:'running',reported_at:todayRecent}],
   events:[
    {seq:9,actor:'a1',action:'share',brief:'昨日基线核对',at:yesterdayTs},
    {seq:10,actor:'a1',action:'share',brief:'更早进展同步',at:olderTs},
    {seq:11,actor:'a1',action:'share',brief:'早些时候拉取分支',at:todayGap},
    {seq:12,actor:'a1',action:'share',brief:'补齐边界断言',at:todayEarlier},
    {seq:13,actor:'a1',action:'share',brief:'完成单测回归',at:todayRecent},
   ],
   task_claims:[{seq:27,actor:'a1',task:'t-9',brief:'接手画布渲染优化',at:todayRecent}],
  },
 });
 assert.equal(feed.latestSeq,27,'latestSeq reflects task_claims/issues seq as well as events');
 const history=feed.items.filter(i=>i.section==='history');
 assert.equal(history.length,5);
 assert.equal(history[0].timeGroup,'今天');
 assert.equal(history[1].groupWithPrevious,true,'same actor + kind within 30 minutes on same day groups cleanly');
 assert.equal(history[2].groupWithPrevious,false,'gap > 30 minutes starts a distinct visual item');
 assert.equal(history[3].timeGroup,'昨天');
 assert.equal(history[3].groupWithPrevious,false,'day boundary never merges with previous day');
 assert.equal(history[4].timeGroup,'12月15日');
 assert.equal(history[4].groupWithPrevious,false,'older date group stays distinct');
});

test('Link keeps every public row below the local projects without displacing work in progress',async()=>{
 const {layout,teamGrid,teamFootprint}=await import(root+'station-map.mjs');
 const {simulation}=await import(root+'simulation.mjs');
 const {stationMap}=await import(root+'station-map.mjs');
 const data=simulation(8,8);
 const local=stationMap(data,true);
 const team=Array.from({length:8},(_,i)=>({id:'local-team-'+i,team:true}));
 const map={...local,seats:[...team,...local.seats]};
 for(const width of [362,852,1412]){
  const viewport={width,height:680};
  let ordering=new Map(),first;
  for(const count of [0,5,12,40,47,12,5,0]){
   const grid=teamGrid(count,viewport),extra=count===40?32:0;
   const office={width:count?Math.max(grid.span,486):486,height:count?132+teamFootprint.height/2+(grid.rows-1)*grid.pitch+extra:62};
   const plan=layout(map,data.projects,viewport,data.organizations,ordering,office);
   ordering=plan.ordering;
   const {positions,zones,publicBounds,regions}=plan;
   const ai=zones.find(z=>z.team),lastTeam=Math.max(...team.map(s=>positions.get(s.id).y));
   assert.equal((publicBounds.left+publicBounds.right)/2,ai.left+ai.width/2);
   assert.equal(publicBounds.bottom-publicBounds.top,office.height);
   const top=Math.min(...zones.filter(z=>!z.team).map(z=>z.top),...local.seats.map(s=>positions.get(s.id).y-83));
   const lastLocal=Math.max(...local.seats.map(s=>positions.get(s.id).y));
   assert.equal(top-lastTeam-teamFootprint.height/2,24);
   assert.equal(publicBounds.top-lastLocal-teamFootprint.height/2,24);
   assert.equal(positions.size,map.seats.length);
   assert(regions.every(g=>g.members.every(id=>positions.has(id))));
   const point=[...positions.entries()];
   if(first)assert.deepEqual(point,first,'loading, expanding and closing the directory must leave local desks in place');
   else first=point;
  }
 }
});
test('Link measures each project row from its last actual desk, including reused and wrapped titles',async()=>{
 const {layout}=await import(root+'station-map.mjs');
 const organizations=[{id:'os',name:'开发组',core_actor:'lead',domains:[]}];
 const local=[{id:'lead',actor_id:'lead',project:'os',role:'core'},
   ...Array.from({length:6},(_,i)=>({id:'dev'+i,project:'os',role:'member'})),
   {id:'b',project:'secondary',role:'member',branch_id:'first'},
   {id:'c',project:'secondary',role:'member',branch_id:'last'}];
 const projects=[{id:'secondary',name:'另一个较长的项目名称用于检查标题换行'},
                 {id:'first',name:'第一组测试工位和两行分组标题'}];
 for(const width of [312,620,1140]){
  const {positions,zones}=layout({seats:local,edges:[]},projects,{width,height:620},organizations);
  assert.equal(zones.filter(z=>z.id==='os').length,1);
  const group=zones.find(z=>z.id==='secondary');
  const [first,last]=zones.filter(z=>z.branch);
  const end=Math.max(...local.slice(1,7).map(s=>positions.get(s.id).y+83));
  assert.equal(group.top-end,24);
  assert(first.top>=group.top+34);
  assert(positions.get('b').y-83>=first.top+34);
  assert.equal(last.top-positions.get('b').y-83,24);
  assert(positions.get('c').y-83>=last.top+17);
  assert.equal(positions.get('b').x,positions.get('c').x);
 }
});

test('Link clears branch labels on long arcs between side-by-side project groups',async()=>{
 const {layout,deskRoute}=await import(root+'station-map.mjs');
 const seats=['a','b','c'].flatMap(project=>Array.from({length:2},(_,i)=>({
   id:project+i,role:'member',project,branch_id:'work',
 })));
 const edges=[{a:'a0',b:'c1',kind:'work'}];
 const {positions,zones}=layout({seats,edges},[],{width:1540,height:640});
 const row=[...positions.values()].sort((a,b)=>a.x-b.x);
 assert.equal(row[0].y,row.at(-1).y);
 const [,start,,control,,end]=deskRoute(row[0],row.at(-1),'work').match(/-?\d+(?:\.\d+)?/g).map(Number);
 const top=(start+2*control+end)/4;
 const captions=zones.filter(z=>z.branch);
 assert.equal(captions.length,3);
 for(const z of captions)assert(top>z.top+17);
});

test('Link leaves same-row arcs below the team and a gap after untitled local desks',async()=>{
 const {layout,deskRoute}=await import(root+'station-map.mjs');
 for(const count of [1,2,3,4,5,6]){
  const seats=Array.from({length:count},(_,i)=>({id:'native'+i,role:'core',project:'os'}));
  const office={width:486,height:247};
  const {positions,publicBounds}=layout({seats,edges:[]},[],{width:1280,height:640},[],new Map(),office);
  const a=positions.get('native0'),b=positions.get('native'+(count-1));
  let top=a.y-83;
  if(a!==b){
   const [,start,,control,,end]=deskRoute(a,b,'work').match(/-?\d+(?:\.\d+)?/g).map(Number);
   top=Math.min(top,(start+2*control+end)/4);
  }
  assert(top>=0&&top<1);
  assert.equal(publicBounds.top-Math.max(...[...positions.values()].map(p=>p.y))-83,24);
 }
});

test('Link keeps the public office in the same coordinate system without manufacturing local identities',async()=>{
 const {layout}=await import(root+'station-map.mjs');
 const office={width:486,height:215};
 for(const seats of [[],[{id:'remote',role:'core'}],[{id:'local',team:true}]]){
  const plan=layout({seats,edges:[]},[],{width:820,height:480},[],new Map(),office);
  assert.equal(plan.positions.size,seats.length);
  assert.equal(plan.zones.some(z=>z.team),seats.some(s=>s.team));
  assert.equal(plan.publicBounds.right,-plan.publicBounds.left);
  if(!seats.length)assert.equal(plan.publicBounds.top,0);
  else assert.equal(plan.publicBounds.top,Math.max(...[...plan.positions.values()].map(p=>p.y))+83+24);
 }
});
test('Link keeps fresh local reports separate from relayed, pending and expired work',async()=>{
 const {localAgenda,memberAgenda}=await import(root+'growth-office.mjs');
 const row={worker:'aaaa',ref:'SCOPE-3',label:'同名',title:'目录',brief:'核对开发工位',sharing:'public',
  validUntil:102,working:true,activity:'testing',paths:['a.mjs','a.mjs']};
 const own={...row,member:19,publicSeat:'os-prefixaaaa',publicRef:'prefix-SCOPE-3'};
 const rows=localAgenda({member:19,localDevelopment:[own,own,{...row,worker:'bbbb',brief:'其他工位'},
  {...row,member:19,ref:'SCOPE-9',brief:'等待续报',pending:true},{...row,ref:'SCOPE-8',validUntil:100}]},100);
 assert.equal(rows.length,3);
 assert.deepEqual(rows[0].paths,['a.mjs']);
 assert.equal(rows[0].state,'运行验证');
 assert.equal(rows[2].live,false);
 assert.equal(rows[2].state,'待续报');
 const data={tracks:[{seat:'os-prefixaaaa',ref:'prefix-SCOPE-3',member:19,title:'旧快照'},
  {seat:'os-aaaa',ref:'SCOPE-9',member:19,title:'错误的实时状态',working:true,until:123},
  {seat:'os-cccc',ref:'prefix-SCOPE-3',member:19,title:'另一个工位'}]};
 const view=memberAgenda(data,19,100,rows);
 assert.deepEqual(view.stations.map(t=>t.brief||t.title),['核对开发工位','等待续报','另一个工位']);
 assert.deepEqual(memberAgenda(data,22,100,rows).stations,[]);
 assert.deepEqual(localAgenda({localDevelopment:[row]},102),[]);
});
test('expiry stops live work without reassigning the member agenda to a namesake',async()=>{
 const {localAgenda,memberAgenda}=await import(root+'growth-office.mjs');
 const local=localAgenda({localDevelopment:[
  {worker:'a',label:'同名工位',member:71,ref:'SCOPE-1',title:'本人议程',validUntil:200},
  {worker:'b',label:'同名工位',member:21,ref:'SCOPE-2',title:'另一账号',validUntil:200},
  {worker:'c',label:'同名工位',ref:'SCOPE-3',title:'未关联'}
 ]},100);
 const data={tracks:[
  {station:'同名工位',member:71,seat:'os-lead',until:100,title:'过期领导动态'},
  {station:'同名工位',member:71,seat:'os-a',ref:'SCOPE-4',until:100,expires:150,working:true,title:'已登记工作'}
 ],issues:[{title:'多人议程',tasks:[{seat:71,title:'甲'},{seat:21,title:'乙'}]}]};
 const own=memberAgenda(data,71,100,local);
 assert.deepEqual(own.stations.map(s=>[s.title,s.live]),[['本人议程',false],['已登记工作',false]]);
 assert.deepEqual(own.issues[0].tasks.map(t=>t.title),['甲']);
 assert.deepEqual(memberAgenda(data,71,150,local).stations.map(s=>s.title),['本人议程']);
 assert.deepEqual(memberAgenda(data,21,100,local).stations.map(s=>s.title),['另一账号']);
 assert.deepEqual(memberAgenda(data,'71',100,local),{stations:[],issues:[]});
});
test('public seats expose only the reported name and current public status',async()=>{
 const {publicDeskStatus}=await import(root+'growth-office.mjs');
 const empty=publicDeskStatus({name:'阿云',online:true});
 assert.equal(empty.label,'阿云，在线');
 assert.equal(empty.worker,'');
 const task='继续更新测试文档并复核每一项颜色和图形的对照结果';
 const row={name:'小青',online:true,activeTaskTitle:task};
 const current=publicDeskStatus(row);
 assert.equal(current.worker,'');
 assert.equal(current.task,task);
 assert.equal(current.label,'小青，'+task+'，在线');
 const stale=publicDeskStatus({...row,online:null,working:true,progress:'旧进度'});
 assert.equal(stale.label,'小青，状态未知');
 assert.equal(stale.task,'');
 assert.equal(stale.live,false);
});

test('a short or narrow Link window uses a bounded world grid, independently of public pagination',async()=>{
 const {officeViewport,layout,teamGrid}=await import(root+'station-map.mjs');
 const seats=Array.from({length:8},(_,i)=>({id:'desk-'+i,team:true}));
 for(const [width,height] of [[362,657],[852,410],[1412,770]]){
  const viewport=officeViewport(width,height,16);
  assert(viewport.width>=width&&viewport.width<=9*208);
  const baseline=layout({seats,edges:[]},[],viewport);
  for(const total of [0,5,12,40,47,5]){
   const grid=teamGrid(total,viewport);
   const office={width:Math.max(486,grid.span),height:215+(grid.rows-1)*grid.pitch};
   const placed=layout({seats,edges:[]},[],viewport,[],new Map(),office);
   assert.deepEqual(placed.positions,baseline.positions);
   assert.deepEqual(placed.zones,baseline.zones);
   for(let i=0;i<total;i++){
    const {x,y}=grid.point(i);
    assert(Math.abs(x)+77<=office.width/2);
    assert(y+132+83<=office.height);
   }
  }
  assert(teamGrid(seats.length,viewport).rows<=2);
 }
});

test('Link project feed keeps all simultaneous message handoffs distinct from task execution',async()=>{
 const {buildProjectFeed,describeTrafficState}=await import(root+'project-feed.mjs');
 const member={actor:'b',name:'验收席',state:'idle',traffic:{unread:2,awaiting_action:1,in_progress:3}};
 const feed=buildProjectFeed({data:{stations:[member]}});
 const line=feed.items.find(i=>i.id==='station:b').headline;
 assert.match(line,/2 条待签收/);assert.match(line,/1 条已签收待接手/);assert.match(line,/3 条已接手待交回/);
 assert.equal(feed.members[0].trafficText,line);
 assert.equal(feed.counts.awaitingReturn,3);
 assert.doesNotMatch(feed.summary,/均已待命|已收工|处理中/);
 assert.equal(describeTrafficState({}),'');
 assert.equal(describeTrafficState({traffic:{unread:-1,in_progress:'3'}}),'');
 const active=buildProjectFeed({data:{stations:[{...member,traffic:{in_progress:1}}],task_claims:[{task:'a',actor:'b',status:'doing'}]}});
 assert.match(active.items.find(i=>i.id==='station:b').headline,/待交回/);
 assert.doesNotMatch(active.summary,/均已待命|已收工/);
});

test('Link plan feedback is per published version, independent from private pending and ticket blockers',async()=>{
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const item={key:'desktop',version:4,station:'主办席',title:'联调验收',state:'blocked',global:true,confirmed:1,recipients:3,
  pending:false,awaiting:[{station:'甲席',opened:true},{station:'乙席',opened:false}],work:'omitted body',document:'omitted path'};
 const data={stations:[{actor:'a',name:'主办席',state:'idle'}],plans:{items:[item],pending:0,delivery:{pending:2,blocked:1}}};
 const feed=buildProjectFeed({data});
 const row=feed.items.find(i=>i.id==='plan:desktop:4');
 assert.equal(row.badge,'计划受阻');assert.match(row.subline,/已反馈 1\/3/);
 assert.match(row.details.note,/甲席已打开，待反馈/);assert.match(row.details.note,/乙席尚未打开/);
 assert.match(feed.summary,/1 项计划受阻/);assert.match(feed.summary,/2 份计划反馈/);
 assert.doesNotMatch(JSON.stringify(feed),/omitted|待签收|工单受阻/);
 data.plans={pending:1,delivery:{pending:0,blocked:0},items:[{...item,state:'working',awaiting:[],pending:true}]};
 assert.doesNotMatch(JSON.stringify(buildProjectFeed({data})),/计划待反馈|计划受阻|待收 \d+ 份计划反馈/);
});

test('Link preserves the ticket blocker and never borrows a different ticket report or ETA',async()=>{
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const now=Date.now(),reported_at=now/1000-2;
 const member={actor:'a',name:'样例席',state:'running',reported:true,transport:'connected',source:'station_channel',
  reported_task:'new',reported_at,brief:'当前核对移动端',expected_until:reported_at+150};
 const data={stations:[member],task_claims:[{actor:'a',task:'old',status:'blocked',brief:'桌面布局'},
  {actor:'a',task:'new',status:'doing',brief:'移动端'}, {actor:'a',task:'legacy',brief:'旧接口未给状态'}]};
 const feed=buildProjectFeed({data,now});
 const row=id=>feed.items.find(i=>i.id==='task:'+id);
 assert.equal(row('old').badge,'工单受阻');assert.equal(row('old').details.lastStep,'未知');
 assert.equal(row('old').details.resumableAt,'未知');
 assert.doesNotMatch(JSON.stringify(row('old')),/移动端/);
 assert.equal(row('new').details.lastStep,member.brief);
 assert.match(row('legacy').subline,/工单状态未提供/);assert.doesNotMatch(row('legacy').badge,/受阻|进行中/);
 assert.match(feed.summary,/1 张工单受阻/);assert.doesNotMatch(feed.summary,/计划受阻/);
 data.task_claims=[{actor:'a',task:'old',status:'doing',brief:'当前工单'}];data.stations=[{actor:'a',name:'样例席',state:'idle'}];
 const idle=buildProjectFeed({data,now});assert.match(idle.summary,/1 张工单在办/);assert.doesNotMatch(idle.summary,/均已待命/);
 for(const [state,label] of [['paused',/已暂停/],['lost',/失联/],['offline',/断开/]]){
  data.stations[0].state=state;
  const current=buildProjectFeed({data,now}).items.find(i=>i.id==='task:old');
  assert.equal(current.badge,'工单在办');assert.match(current.subline,label);
 }
});

test('Link links public scope conflicts, preserves exact paths and avoids inventing a ticket owner',async()=>{
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const paths=Array.from({length:64},(_,i)=>'src/two  spaces/'+'section/'.repeat(25)+i+'.ts');
 const data={claims:[{seq:8,actor:'b',name:'乙',brief:'文件夹',paths:['src']}],
  task_claims:[{task:'absent',actor:'gone',name:'工单',brief:'处理文件',paths,status:'doing'}],
  plans:{delivery:{unassigned:1,unassigned_refs:['TASK-absent'],conflict_count:1,
   conflicts:[{refs:['SCOPE-8','TASK-absent'],paths:['src',paths[0]]}]}}};
 const feed=buildProjectFeed({data}),row=feed.items.find(i=>i.id==='task:absent');
 assert.equal(feed.items.filter(i=>i.details?.ref==='TASK-absent').length,1);
 assert.equal(row.details.owner,'未知');assert.notEqual(row.author,'工单');
 assert.deepEqual(row.details.paths,paths);assert.match(row.subline,/SCOPE-8/);
 assert.match(feed.items.find(i=>i.id==='scope:8').subline,/TASK-absent/);
 assert.match(feed.summary,/范围重叠/);
 data.plans.delivery.conflicts=[];data.plans.delivery.conflict_count=0;
 assert.doesNotMatch(JSON.stringify(buildProjectFeed({data})),/范围重叠/);
});


test('Link never infers an unrelated assignment or another ticket step on a legacy scope',async()=>{
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const now=Date.now(),at=now/1000-1;
 const data={stations:[{actor:'a',name:'样例席',state:'running',reported:true,reported_task:'t1',
  brief:'核对图标',transport:'connected',source:'station_channel',reported_at:at}],
  claims:[{seq:1,actor:'a',brief:'旧范围'},{seq:2,actor:'a',brief:'同一工单的认领',origin:'TASK-t1'}],
  task_claims:[{actor:'a',task:'t1',status:'doing'}]};
 const feed=buildProjectFeed({data,now});
 const legacy=feed.items.find(i=>i.id==='scope:1');
 assert.doesNotMatch(JSON.stringify(legacy),/窗口另用|其他任务|核对图标/);
 assert.equal(legacy.details.lastStep,'未知');
 assert.equal(feed.items.find(i=>i.id==='scope:2').details.lastStep,'核对图标');
});


test('a recent bound unknown report keeps the desk and project reachable without claiming work',async()=>{
 const {stationMap,deskGroups,groupStatus}=await import(root+'station-map.mjs');
 const {stationGlance}=await import(root+'station-glance.mjs');
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const now=Date.now(),at=new Date(now-11000).toISOString(),actor='worker',id='seat',native='fixture';
 const task={id:'original',owner:actor,project:'os',title:'复核原单',status:'doing'};
 for(const [source,state] of [['native_host','stale'],['station_channel','deferred']])for(const assigned of [false,true]){
  const seat={id,actor_id:actor,project:'os',name:'执行席',membership_state:'active',connected:true,
   station_binding:{native_session_id:native},work_report_current:false,
   link_test:{communication:'on_demand',inbound:'degraded'},
   presence:{source,state,at,...(source==='native_host'?{reason:'codex_window_listener_unavailable'}:{})},
   runtime:{bound:true,seat_id:id,native_session_id:native,stale:false,session_state:'connected',
    state:'unknown',last_reported_state:'unknown',lease_until:(now+15000)/1000,observed_at:at,runtime_reported_at:at}};
  const row={actor,name:seat.name,source,state,transport:'connected',connected:true,inbound:'degraded',
   reported_at:at,reported:false,brief:'旧简报',communication:'on_demand'};
  const desk=stationMap({seats:[seat],tasks:assigned?[task]:[],governance:[]},true,now,true).seats[0];
  const group=deskGroups([],[desk],true)[0],view=stationGlance(desk,true);
  const feed=buildProjectFeed({now,project:'os',data:{stations:[row],
   task_claims:assigned?[{actor,task:task.id,brief:task.title,status:task.status}]:[]}});
  assert.equal(desk.state,'deferred');
  assert.equal(groupStatus(group),'1 待回报');
  assert.equal(view.activeTicket?.id,assigned?task.id:undefined);
  assert.equal(feed.members[0].stateText,'待回报');
  assert.deepEqual([feed.counts.lost,feed.counts.busy,feed.counts.paused],[0,0,0]);
  for(const d of [view.statusDetail,feed.members[0].statusDetail]){
   assert.deepEqual([d.contactKind,d.executionKind,d.busy,d.hasActiveTask],['connected','unknown',false,assigned]);
   assert.match(d.summaryLine,/待回报.*当前执行未知/);
   assert.doesNotMatch(d.contactText,/联络正常/);
   assert.ok(d.facts.includes('实时收信受限'));
  }
  const item=feed.items[0];
  assert.equal(item.badge,assigned?'工单在办':'待回报');
  assert.match([item.badge,item.headline,item.subline].join(' '),/待回报.*当前执行未知/);
  assert.doesNotMatch(JSON.stringify([view,feed]),/失联|任务已暂停|旧简报|工作中|正在推进/);
 }
});

test('the public native fallback requires a recent bound report and honors confirmed losses',async()=>{
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const now=Date.now(),row={actor:'worker',name:'执行席',source:'native_host',state:'stale',
  transport:'connected',connected:true,reported:false,reported_at:now-45000,last_seen:now};
 const read=(patch,offline=false)=>buildProjectFeed({now,offline,data:{stations:[{...row,...patch}]}}).members[0];
 assert.equal(read({}).state,'deferred');
 for(const patch of [{connected:false},{connected:undefined},{transport:undefined},{reported_at:now-45001},
   {reported_at:now+60001},{reported_at:null},{source:'station_inbox'},{source:undefined},{state:'lost'}]){
  assert.equal(read(patch).contactKind,'lost');
 }
 assert.equal(read({},true).contactKind,'lost');
 for(const [transport,kind] of [['revoked','revoked'],['invalidated','revoked'],['closed','disconnected'],
   ['disconnected','disconnected'],['expired','expired']])assert.equal(read({transport}).contactKind,kind);
 assert.equal(read({binding_invalid:true}).contactKind,'binding_invalid');
 assert.equal(read({binding_invalid:true,transport:'revoked'}).contactKind,'revoked');
 const paused=read({source:'station_channel',state:'paused'});
 assert.equal(paused.executionKind,'paused');
 assert.equal(read({state:'unknown'}).executionKind,'unknown');
});

test('a mismatched native probe cannot be revived by fresh contact or hide revocation',async()=>{
 const {stationMap}=await import(root+'station-map.mjs');
 const {linkStatus}=await import(root+'station-status.mjs');
 const now=Date.now(),seat={id:'s',actor_id:'worker',connected:true,work_report_current:false,
  station_binding:{native_session_id:'sample'},presence:{state:'stale',source:'native_host',at:now},
  runtime:{bound:true,seat_id:'s',native_session_id:'sample',runtime_reported_at:now,session_state:'connected'}};
 const map=row=>stationMap({seats:[row],governance:[],tasks:[]},true,now).seats[0];
 for(const patch of [{binding_invalid:true},{reason:'native_identity_mismatch'},{reason:'native_binding_configuration_changed'}]){
  const row={...seat,presence:{...seat.presence,...patch}};
  assert.equal(linkStatus(row,true,now).state,'lost');
  assert.equal(map(row).liveDetail.contactKind,'binding_invalid');
  assert.equal(map({...row,runtime:{...row.runtime,session_state:'revoked'}}).liveDetail.contactKind,'revoked');
 }
 for(const patch of [{seat_id:'other'},{native_session_id:'other'},{lease_until:(now-1)/1000},
   {runtime_reported_at:now-45001},{runtime_reported_at:null,observed_at:now},{bound:false},{stale:true}]){
  assert.equal(map({...seat,runtime:{...seat.runtime,...patch}}).state,'lost');
 }
 assert.equal(map({...seat,lifecycle:{state:'offline'}}).state,'lost');
});


test('window activity uses the host confirmation for the current thread only',async()=>{
 const {runWindow}=require('../../../Program/official/link/product/office/scripts/codex-window-host.cjs');
 const samples=[null,{id:'other',status:'active'},{id:'own',status:'idle'},{id:'own',status:'active'}];
 let reports=0,checks=0,listens=0;
 await runWindow({threadId:'own',keepListening:()=>listens<6,
  readThreadStatus:async()=>samples[checks++],reportActive:async id=>{assert.equal(id,'own');reports++;},
  run:async action=>{assert.equal(action,'listen');listens++;return {thread:'own'};},
  sendMessageToThread:async()=>assert.fail('no delivery')});
 assert.equal(reports,1);assert.equal(checks,4);assert.equal(listens,6);
});

test('a confirmed next turn can replace idle before the previous refresh deadline',async()=>{
 const clock=windowHostClock(), turn={id:'mine',status:'active'}, reports=[];
 let done=false, listen;
 const loop=clock.run({threadId:'mine',keepListening:()=>!done,readThreadStatus:async()=>turn,
  reportActive:async()=>{reports.push(clock.now());},
  run:()=>new Promise(resolve=>{listen=()=>resolve({thread:'mine'});}),sendMessageToThread:()=>assert.fail()});
 await clock.settle();
 for(const [ms,status] of [[6500,'active'],[13000,'idle'],[19500,'active']]){
  await clock.advance(ms);turn.status=status;listen();await clock.settle();
 }
 done=true;listen();await loop;
 assert.deepEqual(reports,[0,19500]);
});

test('missing host state never suspends the window inbox or reports work',async()=>{
 const {runWindow}=require('../../../Program/official/link/product/office/scripts/codex-window-host.cjs');
 let results=0,errors=0;
 const id='2'.repeat(64);
 await runWindow({threadId:'mine',keepListening:()=>!results,
  readThreadStatus:async()=>{throw Error('unavailable')},reportActive:()=>assert.fail('no evidence'),
  onStatusError:()=>errors++,run:async action=>action==='listen'?{thread:'mine',id}:{result:action},
  sendMessageToThread:async()=>({structuredContent:{threadId:'mine'}}),
  onResult:r=>{assert.ok(r.accepted);results++}});
 assert.equal(results,1);assert.equal(errors,1);
});

test('an expected report is not a live work signal and degraded inbox is visible',async()=>{
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const now=Date.now(),row={actor:'pending',name:'工位',state:'deferred',transport:'connected',
  connected:true,reported_at:now-5000,reported:false,expected_until:now+60000,inbound:'degraded',communication:'realtime'};
 const feed=buildProjectFeed({now,project:'os',data:{stations:[row]}});
 assert.equal(feed.counts.busy,0);
 assert.match(feed.members[0].summaryLine,/实时收信受限.*预计.*当前执行未知/);
 assert.doesNotMatch(feed.members[0].summaryLine,/实时沟通/);
 const item=feed.items.find(i=>i.id==='station:pending');
 assert.match(item.headline,/预计.*前回报/);
 assert.match(item.subline,/当前执行未知/);
 assert.doesNotMatch(JSON.stringify(feed),/长任务进行中/);
});

test('a pending status read or active report never holds up inbox delivery',{timeout:3000},async()=>{
 const {runWindow}=require('../../../Program/official/link/product/office/scripts/codex-window-host.cjs');
 for(const hang of ['read','report']){
  const id='3'.repeat(64),active={id:'own',status:'active'};
  let deliver=0,reads=0,reports=0,listens=0,release,probeSignal;
  const pending=new Promise(resolve=>{release=resolve;});
  await runWindow({threadId:'own',keepListening:()=>!deliver,
   readThreadStatus:async(_,signal)=>{probeSignal=signal;reads++;return hang==='read'?pending:active;},
   reportActive:async()=>{reports++;await pending;},
   run:async action=>action==='listen'?{thread:'own',id:++listens>=4?id:null}:{result:action},
   sendMessageToThread:async()=>({structuredContent:{threadId:'own'}}),
   onResult:r=>{assert.ok(r.accepted);deliver++;}});
  assert.equal(probeSignal.aborted,true);release(active);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual([reads,reports,deliver],[1,hang==='report'?1:0,1]);
 }
});

// Drive the real callback with a local monotonic clock. No native tools or wall-clock sleeps.
function windowHostClock(){
 const file=require.resolve('../../../Program/official/link/product/office/scripts/codex-window-host.cjs');
 const timers=new Map(),module={exports:{}};
 let now=0;
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 require('node:vm').runInNewContext(require('node:fs').readFileSync(file,'utf8'),{
  module,AbortController,performance:{now:()=>now},
  setTimeout(fn,delay){const id={unref(){}};timers.set(id,{at:now+delay,fn});return id;},
  clearTimeout(id){timers.delete(id);}
 });
 async function advance(ms){
  await settle();
  for(;;){
   const [id,next]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0]||[];
   if(!next||next.at>ms)break;
   timers.delete(id);now=next.at;next.fn();await settle();
  }
  now=ms;await settle();
 }
 return {run:module.exports.runWindow,advance,now:()=>now,settle,timers};
}

test('window host spaces late reports and rechecks the current turn before another report',async()=>{
 for(const lost of [false,true]){
  const clock=windowHostClock(),reports=[],errors=[],turn={id:'mine',status:'active'};
  let done=false,listen,release,firstSignal;
  const loop=clock.run({threadId:'mine',keepListening:()=>!done,readThreadStatus:async()=>turn,
   reportActive:async(_,signal)=>{
    reports.push(clock.now());
    if(reports.length===1){
     firstSignal=signal;
     await new Promise(resolve=>{release=resolve;});
     if(lost)throw Error('late receipt missing');
    }
   },
   run:()=>new Promise(resolve=>{listen=()=>resolve({thread:'mine'});}),
   sendMessageToThread:()=>assert.fail('empty listen'),onStatusError:code=>errors.push(code)});
  await clock.advance(2450);assert.equal(firstSignal.aborted,true);release();
  for(const [ms,status] of [[2500,'active'],[92000,'active'],[93000,'idle'],[94000,'active']]){
   await clock.advance(ms);turn.status=status;listen();await clock.settle();
  }
  done=true;listen();await loop;
  assert.deepEqual(errors,['window_activity_unconfirmed']);
  assert.deepEqual(reports,[0,94000]);assert.equal(clock.timers.size,0);
 }
});

test('window host keeps a second delivery reachable after a stalled or expired first callback',async()=>{
 for(const phase of ['send','receipt','expired','observer']){
  const clock=windowHostClock(),a='a'.repeat(64),b='b'.repeat(64),sent=[],receipts=[],results=[];
  const input=phase==='observer'?[a,b]:[a,a,b];
  let release,ended=false;
  const blocked=new Promise(resolve=>{release=resolve;});
  const pending=clock.run({threadId:'mine',keepListening:()=>input.length>0,
   run:async(action,id)=>{
    if(action==='listen')return {thread:'mine',id:input.shift()};
    receipts.push([action,id]);
    if(id===a&&phase==='receipt')await blocked;
    if(id===a&&phase==='expired')throw Error('window_callback_expired');
    return {result:action};
   },
   sendMessageToThread:async({prompt})=>{
    const id=prompt.includes(a)?a:b;sent.push(id);
    if(id===a&&phase==='send')await blocked;
    return {threadId:'mine'};
   },
   onResult:async row=>{
    results.push([row.id,row.accepted,row.uncertain]);
    if(row.id===a&&phase==='observer')await blocked;
   }
  }).then(()=>{ended=true;},e=>{ended=e.message;});
  await clock.advance(5500);const completed=ended;
  release();await pending;await clock.settle();
  assert.equal(completed,true,phase);
  assert.deepEqual(sent,[a,b],phase);
  assert.deepEqual(results,[[a,phase==='observer',phase!=='observer'],[b,true,false]],phase);
  assert.deepEqual(receipts,phase==='send'?[['accepted',b]]:[['accepted',a],['accepted',b]],phase);
  assert.equal(clock.timers.size,0);
 }
});

test('window host isolates uncertain callbacks, preserves legacy arguments and stops on binding change',async()=>{
 const clock=windowHostClock(),a='a'.repeat(64),b='b'.repeat(64),input=[a,a,b];
 const args=[],seen=[],signals=[];
 const loop=clock.run({threadId:'mine',keepListening:()=>input.length>0,
  run:async(...values)=>{
   args.push(values.length);
   return values[0]==='listen'?{thread:'mine',id:input.shift()}:{result:values[0]};
  },
  sendMessageToThread:async(...values)=>{
   args.push(values.length);
   return values[0].prompt.includes(a)?null:{threadId:'mine'};
  },
  onResult:(row,signal)=>{
   seen.push([row.id,row.uncertain]);
   if(row.id===a&&signal){
    signals.push(signal);
    return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('cancelled'))));
   }
  }
 });
 await Promise.all([clock.advance(5500),loop]);
 assert.deepEqual(seen,[[a,true],[b,false]]);
 assert.equal(signals[0].aborted,true);
 assert.deepEqual(args,[1,1,1,1,1,2]);
 assert.equal(clock.timers.size,0);
 let samples=0,signal;
 await assert.rejects(clock.run({threadId:'mine',keepListening:()=>samples<1,
  readThreadStatus:async(_,s)=>{signal=s;return new Promise(()=>{});},
  reportActive:()=>assert.fail('no proof'),
  run:async action=>{
   if(action==='listen'){samples++;return {thread:'mine',id:a};}
   throw Error('window_binding_changed');
  },
  sendMessageToThread:async()=>({threadId:'mine'})
 }),/window_binding_changed/);
 assert.equal(signal.aborted,true);assert.equal(clock.timers.size,0);
});

test('window host continues after a result callback fails but stops if the binding changes',async()=>{
 for(const mode of ['throw','reject','changed']){
  const clock=windowHostClock(),a='a'.repeat(64),b='b'.repeat(64);
  const input=[a,b],receipts=[],observed=[],errors=[];
  const loop=clock.run({threadId:'mine',keepListening:()=>input.length>0,
   run:async(action,id)=>{
    if(action==='listen')return {thread:'mine',id:input.shift()};
    receipts.push(id);return {result:action};
   },
   sendMessageToThread:async()=>({threadId:'mine'}),
   onResult:row=>{
    observed.push(row.id);
    if(row.id!==a)return;
    if(mode==='changed')throw Error('window_binding_changed');
    if(mode==='throw')throw Error('observer failed');
    return Promise.reject(Error('observer failed'));
   },
   onStatusError:code=>errors.push(code)
  });
  if(mode==='changed')await assert.rejects(loop,/window_binding_changed/);
  else await loop;
  assert.deepEqual(receipts,mode==='changed'?[a]:[a,b]);
  assert.deepEqual(observed,receipts);
  assert.deepEqual(errors,mode==='changed'?[]:['window_result_unconfirmed']);
  assert.equal(clock.timers.size,0);
 }
});

test('window host bounds unresolved work and never evicts an uncertain delivery for retry',async()=>{
 for(const mode of ['blocked','ambiguous','same-promise']){
  const shared=new Promise(()=>{});
  const clock=windowHostClock(),sent=[],seen=new Set();
  let count=0,diagnostics=0;
  const loop=clock.run({threadId:'mine',keepListening:()=>count<300,
   run:async action=>{
    if(action!=='listen')return {result:action};
    return {thread:'mine',id:String(++count).padStart(64,'0')};
   },
   sendMessageToThread:async({prompt})=>{
    const [id]=prompt.match(/[0-9a-f]{64}/);sent.push(id);seen.add(id);
    if(mode==='same-promise')return {threadId:'mine'};
    if(mode==='blocked')await new Promise(()=>{});
    throw Error('outcome unknown');
   },
   onResult:()=>mode==='same-promise'?shared:undefined,
   readThreadStatus:async()=>{throw Error('not available');},
   reportActive:()=>assert.fail('no execution proof'),
   onStatusError:()=>{diagnostics++;return new Promise(()=>{});}
  });
  await Promise.all([assert.rejects(loop,/window_callback_capacity/),clock.advance(1500000)]);
  assert.equal(sent.length,seen.size);assert.equal(count,sent.length);
  assert.ok(count>=2&&count<=(mode==='ambiguous'?256:8));
  assert.equal(diagnostics,1);assert.equal(clock.timers.size,0);
 }
});

function inboxTurn(){
 const at=Date.parse('2026-12-25T18:43:26.449Z'),until=at+1800_000,now=at+459_000;
 const id='desk',actor='member',name='测试工位',native='session';
 const task={id:'job',status:'doing',assignee:actor,owner:actor,project:'os',title:'核对结果'};
 const seat={actor_id:actor,id,project:'os',name,membership_state:'active',connected:false,
  station_binding:{native_session_id:native},channel:{receive_mode:'turn_end'},link_test:{communication:'on_demand'},
  runtime:{native_session_id:native,seat_id:id,session_state:'expired',bound:false,stale:true,
   last_reported_state:'running',runtime_reported_at:new Date(at).toISOString(),
   work_report:{at:at/1000,summary:'前次公开报工',task:task.id,expected_until:until/1000}},
  presence:{source:'station_channel',state:'deferred',at:at/1000,expected_until:until/1000},work_report_current:false};
 const row={actor,name,connected:false,communication:'on_demand',source:'station_channel',transport:'expired',
  reported:false,reported_at:new Date(at).toISOString(),state:'deferred',expected_until:until/1000};
 const task_claims=[{actor,task:task.id,name,brief:task.title,status:'doing'}];
 return {seat,task,row,task_claims,at,until,now};
}

test('an on-demand long turn stays pending on desk, group, and note without renewing transport',async()=>{
 const {stationMap,deskGroups,groupStatus}=await import(root+'station-map.mjs');
 const {deskBrief,stationNoteData}=await import(root+'station-glance.mjs');
 const {seat,task,now,until}=inboxTurn();
 for(const channel of [seat.channel,undefined]){
  const sample={seats:[{...seat,channel}],tasks:[task],governance:[]};
  for(const time of [now,until-1,until,until+1]){
   const waiting=time<until,desk=stationMap(sample,true,time).seats[0];
   const group=deskGroups([],[desk],true)[0],note=stationNoteData(desk,true,'');
   assert.equal(desk.state,waiting?'deferred':'expired');
   assert.equal(desk.runtime.session_state,'expired');
   assert.equal(desk.connected,false);
   assert.equal(desk.summary,'');
   assert.equal(desk.activeWork.length,0);
   assert.equal(desk.liveDetail.contactKind,'expired');
   assert.equal(note.statusDetail.busy,false);
   assert.equal(note.entries[0].phase,desk.state);
   if(waiting){
    assert.equal(note.entries[0].title,task.title);
    assert.equal(note.entries[0].brief,'');
    assert.match(note.facts.join(' · '),/待回报.*预计/);
   }
   assert.equal(group.active,0);
   assert.equal(groupStatus(group),waiting?'1 待回报':'1 联络过期');
   const brief=deskBrief(desk,desk.state,'');
   assert.match(brief,waiting?/^未连接 · \d\d:\d\d 前回报$/:/联络过期/);
   if(waiting)assert.match(note.statusDetail.summaryLine,/当前未连接.*预计 \d\d:\d\d 前回报.*当前执行未知/);
   assert.doesNotMatch(JSON.stringify(note),waiting?/联络过期|工作中|前次公开报工/:/预计|待回报|工作中/);
  }
 }
});

test('an expired lease with a valid inbox forecast is not an interruption in the shared feed',async()=>{
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const {row,now,until,task_claims}=inboxTurn();
 for(const claims of [task_claims,[]])for(const time of [now,until]){
  const feed=buildProjectFeed({now:time,project:'os',data:{stations:[row],task_claims:claims}});
  const member=feed.members[0],entry=feed.items[0],text=JSON.stringify([member,entry,feed.summary]);
  assert.equal(member.contactKind,'expired');
  assert.equal(feed.counts.busy,0);
  assert.equal(feed.counts.expired,1);
  assert.match(text,/当前执行未知/);
  if(time<until){
   assert.match(feed.summary,/待回报.*预计 \d\d:\d\d 前回报/);
   assert.match(entry.subline,/待回报.*当前未连接/);
   assert.doesNotMatch(text,/联络已?过期|工作中|已暂停|失联|正在推进/);
   if(claims.length)assert.equal(entry.details.resumableAt,'未知');
  }else{
   assert.match(text,/联络已?过期/);
   assert.doesNotMatch(text,/待回报|预计|工作中/);
  }
 }
});

test('closed and disconnected are distinct in the same overview and in project summaries',async()=>{
 const {stationMap,deskGroups,groupStatus}=await import(root+'station-map.mjs');
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const {seat,row,now}=inboxTurn();
 const desks=[];
 for(const [transport,label] of [['closed','主动断开'],['disconnected','连接已断开']]){
  const one={...seat,id:transport,runtime:{...seat.runtime,session_state:transport,seat_id:transport}};
  const desk=stationMap({seats:[one],tasks:[],governance:[]},true,now).seats[0];
  desks.push(desk);
  const feed=buildProjectFeed({now,project:'os',data:{stations:[{...row,transport,state:'offline'}]}});
  assert.equal(desk.state,'offline');
  assert.equal(feed.members[0].stateText,label);
  assert.ok(feed.summary.includes(label));
  assert.ok(feed.items[0].headline.includes(label));
  assert.doesNotMatch(JSON.stringify(feed),/预计|待回报|工作中/);
 }
 const group=deskGroups([],desks,true)[0];
 assert.equal(group.offline,2);
 assert.equal(groupStatus(group),'1 主动断开 · 1 连接已断开');
});

test('stale and contradicted forecasts do not hide transport loss or invalid identity',async()=>{
 const {stationMap}=await import(root+'station-map.mjs');
 const {stationStatusDetail}=await import(root+'station-status.mjs');
 const {row,seat,now,at}=inboxTurn();
 for(const patch of [{communication:'realtime'},{state:'stale'},{state:'expired'},{reported_at:now+1},
  {expected_until:at+14400_001},{expected_until:null},{checkpoint_updated:at+1},{binding_invalid:true},
  {transport:'closed'},{transport:'revoked'},{transport:'disconnected'},{other_assignment:true}]){
   const detail=stationStatusDetail({...row,...patch},{now});
   assert.doesNotMatch(detail.summaryLine,/预计|待回报|工作中/);
 }
 for(const patch of [{native_session_id:'other'},{last_reported_state:'idle'},
  {runtime_reported_at:at+1000},{runtime_reported_at:null},{task_activity:{at:at+1}},
  {work_report:{...seat.runtime.work_report,expected_until:now+50}}]){
   const one={...seat,runtime:{...seat.runtime,...patch}};
   const desk=stationMap({seats:[one],tasks:[],governance:[]},true,now).seats[0];
   assert.ok(['lost','expired'].includes(desk.state));
   assert.doesNotMatch(desk.liveDetail.summaryLine,/预计|待回报|工作中/);
 }
});

test('disconnects never claim binding loss on a station badge, receipt, or public task',async()=>{
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const {row,now,task_claims}=inboxTurn();
 for(const [transport,reason,expected] of [
  ['disconnected',undefined,'连接已断开'],['closed',undefined,'主动断开'],['disconnected','explicit','主动断开'],
 ]){
  for(const [claims,traffic] of [[[],null],[task_claims,null],[task_claims,{unread:1}]]){
   const station={...row,state:'offline',transport,disconnect_reason:reason,traffic};
   const feed=buildProjectFeed({now,project:'os',data:{stations:[station],task_claims:claims}});
   const all=JSON.stringify(feed);
   assert.doesNotMatch(all,/绑定|撤权|预计|待回报|正在推进|工作中/);
   assert.doesNotMatch(all,expected==='主动断开'?/连接已断开/:/主动断开/);
   assert.ok(feed.summary.includes(expected));
   assert.equal(feed.members[0].stateText,expected);
   assert.equal(feed.members[0].busy,false);
   if(claims.length)assert.match(feed.items.find(item=>item.id==='task:job').subline,new RegExp(expected));
   if(!claims.length||traffic){
    const item=feed.items.find(item=>item.id==='station:'+row.actor);
    assert.equal(item.verb,expected);
    assert.equal(item.badge,traffic?'消息跟进':expected);
    assert.equal(item.headline,traffic?'1 条待签收':expected);
    assert.ok(item.details.note.includes(expected));
   }
  }
 }
 const invalid=buildProjectFeed({now,project:'os',data:{stations:[{...row,binding_invalid:true}]}});
 assert.equal(invalid.items[0].badge,'绑定失效');
 assert.doesNotMatch(JSON.stringify(invalid),/主动断开|连接已断开|待回报/);
});

test('one observation time governs every public projection across a report deadline',async t=>{
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const {row,until,task_claims}=inboxTurn();
 let wall=until+2000;
 t.mock.method(Date,'now',()=>wall);
 for(const now of [until-1,until,until+1]){
  wall=now<until?until+2000:until-2000;
  const station={...row,observationTime:wall,traffic:{unread:1}};
  const feed=buildProjectFeed({now,project:'os',data:{stations:[station],task_claims}});
  const member=feed.members[0],task=feed.items.find(i=>i.id==='task:job'),status=feed.items.find(i=>i.id==='station:'+row.actor);
  assert.equal(member.contactKind,'expired');
  assert.equal(feed.counts.busy,0);
  assert.equal(member.executionKind,now<until?'expected_window':'unknown');
  for(const part of [feed.summary,member.summaryLine,member.resumableAt,task.subline,status.subline,status.details.resumableAt]){
   assert.match(part,now<until?/待回报|预计/:/过期|当前执行未知/);
  }
  assert.doesNotMatch(JSON.stringify(feed),now<until?/联络已?过期|工作中/:/预计|待回报|工作中/);
 }
});

test('transport expiry keeps an explicit request for confirmation or pause visible without reviving work',async()=>{
 const {buildProjectFeed}=await import(root+'project-feed.mjs');
 const {row,now,until,task_claims}=inboxTurn();
 for(const [state,text] of [['waiting_user','等待确认'],['paused','已暂停']]){
  for(const time of [now,until])for(const claims of [[],task_claims]){
   const station={...row,state,reported:true,brief:'过期的工作简报'};
   const feed=buildProjectFeed({now:time,project:'os',data:{stations:[station],task_claims:claims}});
   const member=feed.members[0],item=feed.items[0];
   assert.equal(member.stateText,text);
   assert.equal(member.contactKind,'expired');
   assert.equal(feed.counts.busy,0);
   assert.match(item.headline+item.subline,new RegExp(text+'.*过期'));
   if(!claims.length)assert.equal(item.badge,text);
   assert.doesNotMatch(JSON.stringify(feed),/过期的工作简报|待回报|预计|工作中|正在推进|绑定失效/);
  }
 }
});


test('Link surface only accepts a fixed read-only inspection on the registered module',()=>{
 const {createHandlers}=require('../host/module-dock.cjs');
 for(const isolatedSandbox of [false,true]){
  const handlers=createHandlers({isolatedSandbox,runtimeState:()=>({catalog:[{id:'link'}]}),programCheck:p=>p});
  assert.deepEqual(handlers.describe().program_check.link,['seats','surface']);
  const args={module:'link',operation:'surface'};
  assert.deepEqual(handlers.program_check(args),args);
  assert.equal(handlers.program_check({...args,action:'inspect'}).action,'inspect');
  for(const extra of [{action:'focus'},{action:'reset'},{query:'private'},{selector:'#custom'},{nodeId:'other'}])
   assert.throws(()=>handlers.program_check({...args,...extra}));
  assert.equal(handlers.program_check({module:'link',operation:'seats'}).operation,'seats');
 }
});

test('Link surface verifies the actual Lino label, visibility and page identity without exposing seat data',async()=>{
 const {readLinkSurface}=require('../host/dock-surfaces.cjs');
 const vm=require('node:vm');
 const label={textContent:'工作中',checkVisibility:()=>true,
  getBoundingClientRect:()=>({left:10,top:20,right:36,bottom:32,width:26,height:12})};
 const seat={dataset:{state:'working'},closest:()=>null,contains:n=>n===label,
  querySelector:key=>key==='.seat-state-label'?label:null};
 const surface={dataset:{view:'stations'}};
 const document={hidden:false,body:{dataset:{visible:'true'}},documentElement:{dataset:{linkReady:'true'}},
  querySelector:key=>key==='#surface'?surface:key==='#demo-bar'?{hidden:true}:null,
  querySelectorAll:key=>key==='#nodes .seat[data-program="link"][data-seat="program:link"]'?[seat]:[],
  elementFromPoint:()=>label};
 const origin='http://127.0.0.1:31201',build='b'.repeat(32);
 const contents={id:71,isDestroyed:()=>false,mainFrame:{},getURL:()=>origin+'/',
  executeJavaScript:async source=>vm.runInNewContext(source,{document,innerWidth:800,innerHeight:600})};
 const view={contents,surface:contents,owner:{isVisible:()=>true,isMinimized:()=>false},url:origin+'/',detached:false};
 const office={origin,service_state:'online',desktop_state:'current'};
 let current=view,active=true;
 const inspect=()=>readLinkSurface({build,getView:()=>current,isVisible:()=>active,readOffice:async()=>office});
 for(const [state,text] of [['working','工作中'],['waiting','等待确认'],['idle','待命'],['idle','已收工']]){
  seat.dataset.state=state;label.textContent=text;
  assert.deepEqual(await inspect(),{ok:true,module:'link',program:'link',build,contents_id:71,visible:true,state});
 }
 const missing=async()=>{
  const result=await inspect();
  assert.equal(result.visible,false);
  assert.equal(result.state,'unknown');
 };
 label.textContent='工作中';await missing();
 label.textContent='待命';document.hidden=true;await missing();
 document.hidden=false;surface.dataset.view='projects';await missing();
 surface.dataset.view='stations';document.elementFromPoint=()=>null;await missing();
 document.elementFromPoint=()=>label;label.checkVisibility=()=>false;await missing();
 label.checkVisibility=()=>true;
 contents.executeJavaScript=async()=>({state:'idle',brief:'private'});await missing();
 active=false;await assert.rejects(inspect);active=true;
 office.origin='http://127.0.0.1:31202';await assert.rejects(inspect);office.origin=origin;
 contents.executeJavaScript=async()=>{current={...view,contents:{...contents,id:72}};return 'idle';};
 await assert.rejects(inspect,/页面已变化/);
});


test('ended external leases leave the current roster until reconnect, even with outstanding work',async()=>{
 const {stationMap}=await import(root+'station-map.mjs');
 const now=Date.now(),at=now-600000;
 const row={id:'seat',actor_id:'a',name:'A',project:'os',membership_state:'active',canvas_clear:true,
  station_binding:{native_session_id:'w'},connected:false,work_report_current:false,
  presence:{source:'native_host',state:'stale',at:now},
  runtime:{seat_id:'seat',native_session_id:'w',adapter:'aieyra-agent/1',session_state:'expired',
   bound:false,state:'unknown',last_activity_at:at,work_report:{at}}};
 const sample={governance:[],tasks:[],seats:[row],contacts:[]};
 const view=(override={},input={})=>stationMap({...sample,seats:[{...row,...override}],...input},true,now,true);
 assert.equal(view().seats.length,0);
 assert.equal(view().awayCount,1);
 assert.equal(view({presence:{state:'idle',source:'station_channel',at}}).awayCount,1);
 assert.equal(stationMap(sample,true,now,true,true).seats.length,0);
 assert.equal(stationMap(sample,true,now).seats.length,0);
 assert.equal(stationMap(sample,false,now,true).seats.length,0);
 assert.equal(sample.seats[0],row);
 for (const flags of [{connected:true},{binding_invalid:true},{presence:{source:'native_host',state:'running',at:now}}])
   assert.equal(view(flags).seats.length,1,JSON.stringify(flags));
 for(const flags of [{session_state:'connected'},{native_session_id:'other'},{bound:true}])
   assert.equal(view({runtime:{...row.runtime,...flags}}).seats.length,1,JSON.stringify(flags));
 for(const flags of [{session_state:'revoked'},{session_state:'disconnected'},
  {last_activity_at:null},{last_activity_at:now-1000},{work_report:{at,expected_until:now+60000}},
   {task_activity:{at:now}}])
   assert.equal(view({runtime:{...row.runtime,...flags}}).seats.length,0,JSON.stringify(flags));
 for (const status of ['planned','doing','blocked'])
   assert.equal(view({},{tasks:[{id:'t',project:'os',assignee:'a',status}]}).seats.length,0);
 assert.equal(view({},{permanent_stations:[{id:'core',actor:'a',name:'负责人'}]}).seats.length,0);
 assert.equal(view({},{governance:[{projects:['os'],active:true,actor_id:'a',role:'leader'}]}).seats.length,0);
 assert.equal(view({connected:true,runtime:{...row.runtime,session_state:'connected',bound:true}}).awayCount,0);
});

test('缩到项目级保留一个共创组，再缩到 Link 合并全部可见工位，原工位列表保持独立',async()=>{
 const {deskGroups}=await import(root+'station-map.mjs');
 const local=[{id:'local',state:'working'}],regions=[{id:'os',members:['local'],name:'OS'}];
 const cloud=[{id:'public:7',state:'working'},{id:'public:8',state:'idle'}];
 const [os,group]=deskGroups(regions,local,false,[...cloud,cloud[0]]);
 assert.equal(os.count,1);assert.equal(group.count,2);assert.equal(group.community,true);assert.equal(group.active,1);
 const [link]=deskGroups(regions,local,true,cloud);
 assert.equal(link.count,3);assert.equal(link.active,2);assert.equal(link.whole,true);
 assert.equal(deskGroups([],[],false,cloud)[0].count,2);
 assert.equal(deskGroups(regions,local,false,[]).length,1);
 assert.equal(regions.length,1);assert.equal(local.length,1);
});
