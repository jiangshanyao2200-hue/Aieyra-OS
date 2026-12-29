import {test} from 'node:test';
import assert from 'node:assert/strict';
import {flowSnapshot,canvasData,selectLaneEntries} from '../../../Program/code/activity-flow.mjs';

test('merge an unambiguous verify or note into its file row without changing counters or losing concurrent calls',()=>{
 const op=(id,action,extra={})=>call(id,'workspace',{tool:'project_map',action,state:'completed',...extra});
 const file=(action,path='check.md',at=2060)=>({role:'workspace',path,at,action});
 const project=(steps,receipts)=>flowSnapshot({connected:true,steps:receipts},
  {working:true,observer:true,steps,turnKey:'new'});
 for(const action of ['verify','note']){
  const first=op(1,action),receipt=file(action);
  const snap=project([first],[receipt]);
  assert.equal(snap.entries.length,2);
  assert.equal(snap.callCount,1);
  assert.equal(snap.fileCount,1);
  assert.deepEqual(selectLaneEntries(snap.entries,[]).map(e=>e.path),['check.md']);
  const count=(ops,list)=>selectLaneEntries(project(ops,list).entries,[]).length;
  assert.equal(count([first,op(2,action)],[receipt]),3);
  assert.equal(count([first],[receipt,file(action,'other.md')]),3);
  assert.equal(count([first],[file(action,'other.md',5000)]),2);
  assert.equal(count([first],[{...receipt,role:'executor'}]),2);
  for(const state of ['failed','unknown','cancelled','running']){
   assert.equal(count([op(3,action,{state})],[receipt]),2);
  }
 }
});
test('long histories keep all records with running calls pinned and notes sorted by time',()=>{
 const entries=Array.from({length:32},(_,i)=>call(i,'executor',{at:i+1,state:i?'completed':'running'}));
 const rows=selectLaneEntries(entries,[{kind:'note',at:40,state:'note'}]);
 assert.equal(rows.length,33);
 assert.equal(rows[0].state,'running');
 assert.equal(rows[1].kind,'note');
 assert.equal(rows.at(-1).at,2);
});
test('only a fresh, uniquely paired check for each touched path can mark Aria ready to reply',()=>{
 const op=(id,at,state='completed')=>call(id,'executor',{tool:'project_map',action:'verify',at,state});
 const file=(action,path,at,extra={})=>({action,path,at,role:'executor',...extra});
 const edit=file('edit_file','check.md',2150,{line:3,added:1,removed:1});
 const files=[file('read_file','code.mjs',2040),edit,file('verify','code.mjs',3100),file('verify','check.md',4400)];
 const ops=[call(1,'workspace',{tool:'link',action:'task_result'}),op(2,3000),op(3,4300)];
 const snap=(steps=files,calls=ops,live={})=>flowSnapshot({connected:true,steps},
  {working:true,observer:true,executor:true,executorPhase:'waiting',turnStartedAt:2000,steps:calls,...live});
 const done=snap();
 assert.equal(done.title,'Aria 已核验，待回信');
 assert.equal(done.actors[1].waiting,true);
 assert.deepEqual(done.actors[1].checked,['code.mjs','check.md']);
 const first=snap(files.slice(0,-1),ops.slice(0,-1));
 assert.equal(first.subject,'code.mjs');
 assert.equal(first.context,'核对版本');
 assert.equal(first.actors[1].current,'已核验 1 个文件');
 assert.match(first.editSummary,/check.md.*L3.*\+1.*−1/);
 assert.equal(snap(files,ops,{turnStartedAt:6000}).editSummary,'');
 const old=snap([...files,file('stale','check.md',4700)]);
 assert.match(old.issue,/check.md.*待复核/);
 assert.deepEqual(old.actors[1].checked,['code.mjs']);
 for(const x of [first,old,snap(files,ops.slice(1)),snap(files,[...ops,op(4,5000,'running')]),
   snap(files,[...ops,op(4,5000,'failed')]),snap(files,[...ops,op(4,5000,'cancelled')]),
   snap(files,ops,{executorPhase:'waiting_user'}),snap(files,ops,{turnStartedAt:6000}),
   snap([...files,{...edit,at:4900}]),snap([...files,{...edit,at:4900,role:'workspace'}]),
   snap(files,[...ops,op(4,4300)]),snap(files,[...ops,call(5,'executor',{at:5000,state:'completed'})])]){
  assert.ok(!x.actors[1].ready);
  assert.doesNotMatch(x.title,/待回信/);
 }
});
test('a persistent focus never converts a board read to a focus action',()=>{
 const read=(id,at)=>call(id,'workspace',{tool:'project_map',action:'board',state:'completed',startedAt:at,finishedAt:at+45});
 const lane=(files,calls)=>selectLaneEntries(flowSnapshot({connected:true,focus:'check.md',steps:files},
  {working:true,observer:true,steps:calls}).entries,[]);
 const focus={action:'focus',path:'check.md',role:'workspace',at:2260};
 const calls=[read('read',2000),read('focus',2240)];
 assert.deepEqual(lane([focus],calls).map(e=>e.action),['聚焦','查看项目地图']);
 assert.deepEqual(lane([],calls).map(e=>e.action),['查看项目地图','查看项目地图']);
 assert.equal(lane([focus],[read('a',2240),read('b',2241)]).length,3);
 assert.equal(lane([focus],[read('a',2261)]).length,2);
});
test('real line intervals and exact content versions are distinct from inferred locations',()=>{
 const row={role:'executor',action:'read_file',path:'src/start.ts',line:1,end_line:7,at:2300};
 const entry=(patch={})=>flowSnapshot({connected:true,steps:[{...row,...patch}]},null).entries[0];
 assert.equal(entry().meta,'L1–7');
 for(const end_line of [0,1,-8,Infinity,'secret'])assert.equal(entry({end_line}).meta,'L1');
 assert.equal(entry({action:'edit_file'}).meta,'L1');
 const version='a'.repeat(64),other=version.slice(0,-1)+'b';
 const roles=['executor','workspace'];
 const steps=roles.map((role,i)=>call(i,role,{tool:'project_map',action:'verify',state:'completed',at:3000+2000*i}));
 const proofs=sha=>flowSnapshot({connected:true,steps:roles.map((role,i)=>({...row,role,action:'verify',
  line:0,at:3100+2000*i,after:i?sha:version}))},{working:true,turnStartedAt:2000,steps});
 assert.deepEqual(proofs(version).proofs,[{path:row.path,names:['Mira','Aria'],version:'aaaaaaaa'}]);
 assert.deepEqual(proofs(other).proofs[0].names,['Mira']);
 assert.doesNotMatch(JSON.stringify(proofs('secret')),/secret/);
});

const run=(steps,extra={})=>flowSnapshot(null,{turnKey:'turn-1',working:true,observer:true,executor:true,steps,...extra});
const call=(id,role='executor',data={})=>({id,role,state:'running',tool:'read_file',at:2000,...data});

test('Coding starts as a passive scene without a synthetic task or project',()=>{
 const s=flowSnapshot(null,null);
 assert.deepEqual(s.actors.map(a=>a.name),['Mira','Aria']);
 assert.equal(s.title,'等待任务');assert.equal(s.working,false);
 assert.equal(s.project,'');assert.equal(s.entries.length,0);
});
test('folded summary surfaces waiting, current work and unresolved errors without leaking inputs',()=>{
 const failed=call(1,'executor',{tool:'exec_command',state:'failed',at:3000,error:'secret'});
 const retry=call(2,'executor',{tool:'exec_command',state:'completed',at:4000});
 const edit=call(3,'executor',{tool:'edit_file',target:'src/animation.html'});
 assert.equal(run([failed]).issue,'运行命令未通过');
 assert.equal(run([failed,retry]).issue,'');
 assert.equal(run([failed],{observerPhase:'waiting_user'}).issue,'Mira 等待确认');
 assert.equal(run([edit]).subject,'src/animation.html');
 assert.equal(run([edit]).title,'修改文件');
 const s=flowSnapshot({connected:true,steps:[{action:'read_file',path:'old.txt',at:3000,role:'executor'}]},
   {working:true,turnStartedAt:4000,executor:true,taskTitle:'secret',steps:[failed]});
 assert.equal(s.subject,'');assert.ok(!JSON.stringify(s).includes('secret'));
});
test('parallel calls of the same tool survive, stale progress cannot reopen a result',()=>{
 const s=run([call(1),call(1,'workspace'),call(2),call(1,'executor',{state:'completed',receiptVersion:5}),
  call(1,'executor',{state:'running',receiptVersion:4}),call(1,'executor',{state:'unknown',receiptVersion:6})]);
 assert.equal(s.callCount,3);
 assert.deepEqual(s.entries.map(e=>e.state),['running','running','completed']);
 assert.deepEqual(s.actors.map(a=>a.total),[1,2]);
 const other=run([call(1)],{turnKey:'turn-2'});
 assert.ok(!s.entries.some(e=>e.key===other.entries[0].key));
});
test('one actor can wait while their partner works, unknown results remain unresolved',()=>{
 const s=run([call(1,'workspace'),call(2,'executor',{tool:'project_map',action:'verify'})],{observer:false});
 assert.deepEqual(s.actors.map(a=>a.active),[false,true]);
 assert.equal(s.actors[0].current,'待命');assert.equal(s.actors[1].current,'验证改动');
 assert.equal(s.entries[1].state,'unknown');
 assert.equal(run([call(1)],{working:false}).entries[0].state,'unknown');
 assert.equal(run([call(3,'workspace',{state:'cancelled'})]).entries[0].state,'cancelled');
});
test('a structure-only project names the permission boundary for expand',()=>{
 const data={observer:true,working:true,steps:[call('open','workspace',{tool:'project_map',action:'expand',state:'failed'})]};
 const board={connected:true,content:false};
 assert.equal(flowSnapshot(board,data).issue,'项目地图仅允许读取结构');
 assert.equal(flowSnapshot({...board,content:true},data).issue,'复读正文未通过');
 assert.equal(flowSnapshot({connected:true},data).issue,'复读正文未通过');
});
test('a link wait stays with Mira and concise read receipts never conceal an error',()=>{
 const s=flowSnapshot({connected:true,steps:[{role:'executor',path:'file.ts',action:'read_file',at:2070}]},
  {turnKey:'a',working:true,observer:true,executor:true,steps:[
   call(1,'workspace',{tool:'link',action:'task_result'}),
   call(2,'executor',{state:'completed'}),call(3,'executor',{state:'failed'})]});
 assert.equal(s.actors[0].current,'等待 Aria');
 assert.equal(s.actors[0].waiting,true);
 assert.equal(s.callCount,3);
 const picks=selectLaneEntries(s.entries.filter(e=>e.role==='executor'),[]);
 assert.deepEqual(picks.map(e=>e.state).sort(),['failed','record']);
 assert.equal(s.entries.length,4);
});
test('host process exit takes precedence over a completed wrapper and keeps measured duration without exposing exit codes',()=>{
 const s=run([call(1,'executor',{tool:'exec_command',exitCode:1,state:'completed',startedAt:2000,finishedAt:3250})]);
 assert.equal(s.failures,1);assert.equal(s.entries[0].state,'failed');assert.equal(s.entries[0].status,'未通过');
 assert.match(s.entries[0].meta,/1\.3 秒/);assert.doesNotMatch(JSON.stringify(s),/退出码/);
});
test('board paths and changes come from receipts, proposals never count as applied edits',()=>{
 const edit={role:'executor',path:'src/page.ts',line:12,hunks:2,added:11,removed:1,at:9000,action:'edit_file',receipt:'123'};
 const board={connected:true,name:'示例',steps:[edit,{...edit},{...edit,receipt:'def',action:'proposal',at:10000}]};
 const s=flowSnapshot(board,null,{mapped:true});
 assert.equal(s.fileCount,2);assert.equal(s.callCount,0);
 assert.equal(s.entries[0].state,'proposal');assert.equal(s.entries[0].action,'提出修改');
 assert.equal(s.entries[1].state,'record');assert.equal(s.latest,edit.path);
 assert.match(s.entries[1].meta,/L12.*2 处.*\+11.*−1/);
 assert.equal(flowSnapshot({...board,connected:false},null).fileCount,0);
});
test('no user prompt, command text, raw preview, arbitrary action or absolute path in the display model',()=>{
 const secret='SENSITIVE';
 const steps=['C:/SENSITIVE','../SENSITIVE','/SENSITIVE','src/../SENSITIVE','\\\\host\\SENSITIVE'].map(path=>({role:'executor',path}));
 const s=flowSnapshot({connected:true,name:'D:/SENSITIVE',steps},{turnKey:'turn-1',working:true,executor:true,taskTitle:secret,
  executorAvatar:'javascript:SENSITIVE',executorStep:secret,executorFile:secret,executorPhase:secret,
  steps:[call(1,'executor',{tool:secret,action:secret,brief:secret,command:secret,target:secret,progress:{requests:3,phase:secret}})]});
 assert.equal(JSON.stringify(s).includes(secret),false);assert.equal(s.fileCount,0);
 assert.match(s.entries[0].meta,/3 次请求/);assert.equal(s.entries[0].action,'工具操作');
});
test('missing timestamps do not become Jan 1970 or produce invented durations',()=>{
 const e=run([call(4,'workspace',{at:-1,startedAt:0,finishedAt:Infinity,progress:{requests:-1}})]).entries[0];
 assert.deepEqual([e.at,e.start,e.end,e.meta],[0,0,0,'']);
});
test('unscoped files stay separate from the project index and do not replace it',()=>{
 const board={connected:true,steps:[],nodes:[{path:'src/page.ts'}]};
 const live={working:true,turnKey:'turn-1',steps:[call(1)]};
 assert.deepEqual(canvasData(board,live).activity,[]);
 const next=canvasData(board,{...live,steps:[{...call(1),target:'other/app.rs'}]});
 assert.deepEqual(next.activity,['other/app.rs']);
 assert.deepEqual(next.nodes,board.nodes);
});
