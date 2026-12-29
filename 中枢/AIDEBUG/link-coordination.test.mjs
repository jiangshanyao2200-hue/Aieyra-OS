// Local synthetic fixtures only. Never reserve a real build or acknowledge a message.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {queueFile,queueStatus,enqueue,tryEnter,enter,leave,recordReplay} from './link-queue.mjs';
import {changeNotice,finishReplay,publishOrphanedCollected,replayScope} from './link-publication.mjs';
import {linkFacts,projectSummary,readLinkSummary} from './link-status.mjs';
import {stationMap} from '../../核心/OS/Program/official/link/product/office/web/station-map.mjs';

function temp(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'link-build-'));
 const file=path.join(root,'test.sqlite3');
 t.after(()=>{
  if(path.dirname(root)!==os.tmpdir()||!path.basename(root).startsWith('link-build-'))throw Error('Bad temp root');
  if(fs.existsSync(file))fs.unlinkSync(file);
  fs.rmdirSync(root);
 });
 return file;
}
test('the final replay keeps the next build out until the combined snapshot is published',async t=>{
 const file=temp(t);
 const first=await enter('replay','link',{file}),last=await enter('replay','center',{file});
 const build=enqueue(file,'build');
 const info={build:'revision-1',scenario:'scene-1',checks:[],scope:[]};
 for(const job of [first,last])recordReplay(job,{...info,phase:'capturing'});
 assert.equal(await finishReplay(first,info,assert.fail,assert.fail),'collected');
 leave(first,'passed');
 let published=false;
 assert.equal(await finishReplay(last,info,async()=>{
  assert.equal(queueStatus(file).jobs[0].observation.phase,'publishing');
  assert(!tryEnter(build));
  return {stable:true};
 },()=>{assert(!tryEnter(build));published=true;}),'published');
 assert(published);
 leave(last,'passed');
 assert(queueStatus(file).recent.every(item=>item.observation.phase==='published'));
 assert(tryEnter(build));
 leave(build,'passed');
});
test('non-publishing replay jobs do not block publishing replays and failed peers publish or fail orphaned collected peers',async t=>{
 // 1) Concurrent non-publishing replay (e.g. agent-test / fault replay with no observation row) must not defer publication.
 const file1=temp(t);
 const nonPub=await enter('replay','agent-test',{file:file1});
 const pub=await enter('replay','center',{file:file1});
 const info={build:'revision-2',scenario:'scene-2',checks:[],scope:[]};
 recordReplay(pub,{...info,phase:'capturing'});
 let publishedCount=0;
 assert.equal(await finishReplay(pub,info,async()=>({stable:true}),()=>{publishedCount++;}),'published');
 assert.equal(publishedCount,1,'non-publishing replay must not defer publication');
 leave(pub,'passed');
 leave(nonPub,'passed');

 // 2) If peer B crashes/fails before finishReplay after peer A became collected, publishOrphanedCollected publishes A's valid snapshot.
 const file2=temp(t);
 const peerA=await enter('replay','link',{file:file2});
 const peerB=await enter('replay','center',{file:file2});
 recordReplay(peerA,{...info,phase:'capturing'});
 recordReplay(peerB,{...info,phase:'capturing'});
 assert.equal(await finishReplay(peerA,info,assert.fail,assert.fail),'collected');
 leave(peerA,'passed');
 let orphanPublished=false;
 assert.equal(await publishOrphanedCollected(peerB,info,async()=>({stable:true}),()=>{orphanPublished=true;}),'published');
 assert.equal(orphanPublished,true);
 leave(peerB,'failed');
 assert.equal(queueStatus(file2).recent.every(item=>item.observation.phase==='published'),true);

 // 3) If peer B expires (sources changed) after peer A became collected, peer A transitions to expired instead of staying stuck in collected.
 const file3=temp(t);
 const expA=await enter('replay','link',{file:file3});
 const expB=await enter('replay','center',{file:file3});
 recordReplay(expA,{...info,phase:'capturing'});
 recordReplay(expB,{...info,phase:'capturing'});
 assert.equal(await finishReplay(expA,info,assert.fail,assert.fail),'collected');
 leave(expA,'passed');
 recordReplay(expB,{...info,phase:'expired'});
 leave(expB,'expired');
 assert.equal(queueStatus(file3).recent.every(item=>item.observation.phase==='expired'),true);
});
test('a late edit keeps the valid run history but cancels publication and scopes a recheck',async t=>{
 const file=temp(t),ticket=await enter('replay','link',{file});
 const info=replayScope({checks:{'link.sharing':{id:'link.sharing',scene:'link',source:{file:'a.py'}}},
  nodes:{},edges:[]},'link','v1','s1',{'a.py':'x'});
 assert.deepEqual(info.scope,['a.py']);
 const notice=changeNotice({'a.py':'x'},{'a.py':'y'},files=>({scope:{files:[{file:files[0],checks:['center.map']}]},
    verification:[{id:'center.map',scene:'center'}]}),'link');
 assert.equal(await finishReplay(ticket,info,async()=>({stable:false,notice}),assert.fail),'expired');
 leave(ticket,'expired');
 assert.deepEqual(queueStatus(file).recent[0].observation.changes,[{file:'a.py',scenes:['link','center']}]);
});
test('a pending build runs before newer replays, distinct prior scenes can overlap',t=>{
 const file=temp(t);
 assert.deepEqual(queueStatus(file),{state:'idle',jobs:[],recent:[]});
 assert(!fs.existsSync(file));
 const link=enqueue(file,'replay','link'),center=enqueue(file,'replay','center');
 const writer=enqueue(file,'build'),late=enqueue(file,'replay','other');
 assert(tryEnter(center)&&tryEnter(link));
 assert(!tryEnter(writer)&&!tryEnter(late));
 const status=queueStatus(file);
 assert.equal(status.jobs.length,4);
 assert(!JSON.stringify(status).includes(link.id));
 assert(!status.jobs.some(row=>'pid' in row));
 assert.equal(leave({...link,pid:-1},'passed'),0);
 assert.equal(leave(link,'passed'),1);
 assert(!tryEnter(writer));
 leave(center,'passed');
 assert(!tryEnter(late));
 assert(tryEnter(writer));
 assert(!tryEnter(late));
 leave(writer,'passed');
 assert(tryEnter(late));
 leave(late,'expired');
 assert.equal(queueStatus(file).state,'idle');
 assert.match(linkFacts({queue:queueStatus(file),office:'offline'})[0][1],/需复验/);
});
test('replays in one scene serialize, cancellation releases only its own slot',async t=>{
 const file=temp(t),first=await enter('replay','link',{file});
 const second=enqueue(file,'replay','link');
 assert(!tryEnter(second));
 const controller=new AbortController();
 const next=enter('build','',{file,signal:controller.signal});
 controller.abort();
 await assert.rejects(next,{name:'AbortError'});
 assert.equal(queueStatus(file).recent[0].result,'cancelled');
 assert.equal(queueStatus(file).jobs.length,2);
 leave(first,'passed');
 assert(tryEnter(second));
 leave(second,'failed');
 assert.equal(leave(second,'passed'),0);
 assert.throws(()=>tryEnter(first),/失效/);
});
test('abandoned running and waiting jobs are reclaimed without evicting a live owner',t=>{
 const file=temp(t),module=new URL('./link-queue.mjs',import.meta.url).href;
 const child=spawnSync(process.execPath,['--input-type=module','-e',
  "import {enqueue,tryEnter} from '"+module+"';const f=process.argv[1];tryEnter(enqueue(f,'build'));enqueue(f,'replay','link');",file],
  {windowsHide:true,encoding:'utf8'});
 assert.equal(child.status,0,child.stderr);
 assert.equal(queueStatus(file).jobs.length,0);
 const writer=enqueue(file,'build');
 assert(tryEnter(writer));
 assert.deepEqual(queueStatus(file).recent.map(r=>r.result),['interrupted','interrupted']);
 leave(writer,'passed');
});
test('checkout and profile scopes are independent; history is bounded',t=>{
 const file=temp(t),root=path.dirname(file);
 assert.notEqual(queueFile(root,root),queueFile(os.tmpdir(),root));
 assert.notEqual(queueFile(root,root),queueFile(root,os.tmpdir()));
 for(let i=0;i<53;i++)leave(enqueue(file,'build'),'cancelled');
 const db=new (process.getBuiltinModule('node:sqlite').DatabaseSync)(file,{readOnly:true});
 try{assert(db.prepare('SELECT COUNT(*) AS n FROM jobs').get().n<=49);}
 finally{db.close();}
 assert.equal(queueStatus(file).recent.length,4);
});
const empty=()=>({state:'idle',jobs:[],recent:[]});
const live={runtime_id:'test-runtime',office_id:'test-office',origin:'http://127.0.0.1:1'};
const seat=(actor_id,state='running')=>({actor_id,project:'os',membership_state:'active',
 work_report_current:true,presence:{state,at:Date.now()},channel:{receive_mode:'turn_end'},
 runtime:{native_session_id:'private'},brief:'private'});
test('Hub counts only unique active project members and honors task ownership',()=>{
 const seats=[seat('one'),seat('one'),seat('two'),seat('three','idle'),seat('four'),
  {...seat('away'),membership_state:'left'},{...seat('other'),project:'elsewhere'}];
 const data=projectSummary({seats,tasks:[{project:'os',status:'doing',owner:'two'}]},
  {claims:[{actor:'one'}],issues:[{}]});
 assert.deepEqual({
  members:data.members,states:data.states,channels:data.channels,tasks:data.tasks,
  reservations:data.reservations,issues:data.issues,unscoped:data.unscoped
 },{members:4,states:{working:3,idle:1},channels:{turn_end:4},tasks:1,
  reservations:1,issues:1,unscoped:1});
 assert.equal(projectSummary({seats},null).unscoped,null);
});
test('offline and identity changes never trigger a board read',async()=>{
 let requests=0;
 const request=async()=>{requests++;return {ok:true,json:()=>({runtime_id:'moved',origin:live.origin,project_board:true})};};
 const read=getHealth=>readLinkSummary(os.tmpdir(),{getHealth,request,queue:empty});
 assert.equal((await read(()=>null)).office,'offline');
 assert.equal(requests,0);
 assert.equal((await read(()=>live)).office,'unconfirmed');
 assert.equal(requests,2);
});
test('no session, work text, handles or acknowledgements in Hub summary',async()=>{
 const calls=[];
 const request=async(url,options)=>{
  calls.push(url);
  assert.equal(options.method,undefined);
  assert.equal(options.redirect,'error');
  const body=url.includes('local-stations')?{...live,seats:[seat('private')]}:
   url.includes('guide')?{...live,project_board:true}:{project:'os',claims:[{actor:'private'}],issues:[{brief:'private'}]};
  return {ok:true,json:()=>body};
 };
 const data=await readLinkSummary(os.tmpdir(),{getHealth:()=>live,request,queue:empty});
 assert.equal(calls.length,3);
 assert.equal(data.office,'online');
 assert.equal(data.board,'office');
 assert.equal(data.issues,1);
 assert.equal(data.unscoped,0);
 assert(linkFacts(data).some(([label,value])=>label==='收取方式'&&value==='1 回合后收取'));
 assert.doesNotMatch(JSON.stringify(data),/private|test-runtime|test-office/);
});

test('channel summaries distinguish an explicit realtime route from delivery or a work report',()=>{
 const data=projectSummary({seats:[
  {...seat('one'),communication:'realtime'},
  {...seat('two'),channel:null,link_test:{communication:'on_demand',inbound:'acknowledged'}},
  {...seat('three'),channel:null},
  seat('four')
 ]},null);
 assert.deepEqual(data.channels,{realtime:1,on_demand:1,unspecified:1,turn_end:1});
});

test('the office roster fills missing channels without inferring or disclosing arbitrary modes',()=>{
 const bare=actor=>({...seat(actor),channel:null});
 const seats=[bare('one'),bare('two'),bare('three'),bare('four'),seat('five'),
  {...seat('six'),channel:{receive_mode:'private-route'}},bare('seven')];
 const stations=[
  {actor:'one',communication:'realtime'},
  {actor:'two',communication:'on_demand',receive_mode:'manual'},
  {actor:'three',first_send:'accepted',receipt:'acknowledged'},
  {actor:'four',communication:'realtime'},{actor:'four',communication:'on_demand'},
  {actor:'five',communication:'realtime'},
  {actor:'seven',communication:'realtime',binding_invalid:true},
  {actor:'outside',communication:'realtime'}
 ];
 for(const rows of [stations,stations.slice().reverse()]){
  const data=projectSummary({seats},{project:'os',stations:rows});
  assert.deepEqual(data.channels,{realtime:1,manual:1,turn_end:1,unspecified:4});
  assert.doesNotMatch(JSON.stringify(data),/private-route/);
 }
});

test('Hub and Link agree on expired idle seats, including real finish receipts and open work',()=>{
 const now=1800000000000,at=now-600000;
 const idle=(actor_id,finished)=>({
  ...seat(actor_id),id:actor_id,connected:false,work_report_current:false,
  station_binding:{native_session_id:'private'},presence:{source:'station_channel',state:'idle',at},
  runtime:{seat_id:actor_id,native_session_id:'private',session_state:'expired',runtime_reported_at:at,
   last_reported_state:'idle',...(finished?{work_report:{state:'idle',at}}:{})}
 });
 const canvas={governance:[],seats:[idle('a',false),idle('b',true),idle('c',true)],
  tasks:[{project:'os',id:'t',status:'doing',owner:'c'}]};
 const map=stationMap(canvas,true,now);
 assert.deepEqual(map.seats.map(s=>s.state),['expired','idle','expired']);
 const data=projectSummary(canvas,{claims:[{actor:'b'}]},now);
 assert.deepEqual(data.states,{expired:2,idle:1});
 assert.equal(data.perception.online,0);
 assert.equal(data.perception.blocking.expiredWithWork,1);
 assert.equal(data.perception.lost.seats,2);
});

test('a running probe cannot override a newer pause, missing report or a different assignment',()=>{
 const now=1800000000000,at=now-1000;
 const runner=(actor_id,runtime={})=>({
  ...seat(actor_id),id:actor_id,connected:true,station_binding:{native_session_id:'private'},
  presence:{source:'station_channel',state:'running',at},
  runtime:{seat_id:actor_id,native_session_id:'private',session_state:'connected',runtime_reported_at:at,
   last_reported_state:'running',...runtime}
 });
 const task=(id,assignee)=>({project:'os',id,status:'doing',assignee});
 const canvas={governance:[],seats:[
  runner('a',{task_activity:{checkpoint:'blocked',at:at+1}}),
  {...runner('b'),work_report_current:false},
  runner('c',{work_report:{task:'elsewhere',at}}),
  runner('d',{work_report:{task:'second',at}})
 ],tasks:[task('original','c'),task('first','d'),task('second','d')]};
 const map=stationMap(canvas,true,now);
 assert.deepEqual(map.seats.map(s=>s.state),['paused','deferred','deferred','working']);
 const data=projectSummary(canvas,{claims:[]},now);
 assert.deepEqual(data.states,{paused:1,deferred:2,working:1});
 assert.equal(data.perception.online,4);
 assert.equal(data.perception.active,1);
 assert.equal(data.perception.inFlight.deferred,2);
 assert.equal(data.unscoped,0);
 assert.doesNotMatch(JSON.stringify(data),/private|elsewhere|original|second/);
});

test('binding_invalid or mismatched native session is classified as lost, never active or online',()=>{
 const now=1800000000000;
 const badFlag={
  actor_id:'actor-bad-flag',id:'seat-1',project:'os',membership_state:'active',
  connected:true,binding_invalid:true,work_report_current:true,
  presence:{state:'running',at:now-1000,source:'station_channel'},
  channel:{receive_mode:'turn_end'},
  station_binding:{native_session_id:'ns-expected',version:2},
  runtime:{seat_id:'seat-1',native_session_id:'ns-expected',session_state:'connected',runtime_reported_at:now-1000,last_reported_state:'running'},
 };
 const mismatchSession={
  actor_id:'actor-mismatch',id:'seat-2',project:'os',membership_state:'active',
  connected:true,work_report_current:true,
  presence:{state:'running',at:now-1000,source:'agent_report'},
  channel:{receive_mode:'turn_end'},
  station_binding:{native_session_id:'ns-expected',version:2},
  runtime:{seat_id:'seat-2',native_session_id:'ns-foreign',session_state:'connected',runtime_reported_at:now-1000,last_reported_state:'running'},
 };
 const data=projectSummary({seats:[badFlag,mismatchSession]},null,now);
 assert.equal(data.states.working||0,0,'binding_invalid seats must never be counted as working');
 assert.equal(data.states.lost,2);
 assert.equal(data.perception.online,0);
 assert.equal(data.perception.active,0);
 assert.equal(data.perception.lost.seats,2);
 assert.equal(data.perception.lost.bindingInvalid,2);
});

test('brief disconnect while running stays deferred only within paired expected_until (simulated clock, no blind heartbeat extension)',()=>{
 const t0=1800000000000;
 const makeSeat=(source,presenceState,workAt,until)=>({
  actor_id:'runner-'+source,id:'seat-'+source,project:'os',membership_state:'active',
  connected:false,work_report_current:false,
  channel:{receive_mode:'turn_end'},
  communication:'on_demand',
  station_binding:{native_session_id:'ns-run',version:1},
  presence:{source,state:presenceState,at:t0,expected_until:until},
  runtime:{
   seat_id:'seat-'+source,native_session_id:'ns-run',session_state:'expired',
   runtime_reported_at:t0,observed_at:t0,last_reported_state:'running',
   work_report:{at:workAt,expected_until:until,summary:'running'}
  },
 });
 // 1. Brief disconnect at t0+60s inside valid declared 300s window -> deferred (in-flight, not online, not lost).
 for(const [source,pState] of [['station_channel','running'],['station_channel','deferred'],['station_inbox','running']]){
  const within=projectSummary({seats:[makeSeat(source,pState,t0,t0+300000)]},null,t0+60000);
  assert.equal(within.states.deferred,1,`${source}/${pState} within valid expected_until must be deferred`);
  assert.equal(within.perception.online,0);
  assert.equal(within.perception.active,0);
  assert.equal(within.perception.inFlight.deferred,1);
  assert.equal(within.perception.lost.seats,0);
  // 2. Counterexample: past expected_until (t0+301s) -> immediately expired/lost (no blind extension!).
  const expired=projectSummary({seats:[makeSeat(source,pState,t0,t0+300000)]},null,t0+301000);
  assert.equal(expired.states.deferred||0,0,`${source}/${pState} past expected_until must not stay deferred`);
  assert.equal(expired.states.expired,1);
  assert.equal(expired.perception.inFlight.deferred,0);
  assert.equal(expired.perception.lost.seats,1);
  assert.equal(expired.perception.lost.expired,1);
  // 3. Counterexample: stale work_report.at !== runtime_reported_at cannot borrow an old ETA!
  const staleEta=projectSummary({seats:[makeSeat(source,pState,t0-10000,t0+300000)]},null,t0+60000);
  assert.equal(staleEta.states.deferred||0,0,`${source}/${pState} with mismatched work_report.at must not stay deferred`);
  assert.equal(staleEta.states.expired,1);
  // 4. Counterexample: >4h ETA is rejected.
  const bogusEta=projectSummary({seats:[makeSeat(source,pState,t0,t0+18000000)]},null,t0+60000);
  assert.equal(bogusEta.states.deferred||0,0,`${source}/${pState} with >4h ETA must not stay deferred`);
  assert.equal(bogusEta.states.expired,1);
 }
});

test('cross-station retry duplicate actor seats select authoritative live seat regardless of array order',()=>{
 const now=1800000000000;
 const staleSeat={
  actor_id:'actor-retry',id:'seat-old',project:'os',membership_state:'active',
  connected:false,binding_invalid:true,work_report_current:false,
  presence:{source:'station_channel',state:'expired',at:now-600000},
  channel:{receive_mode:'turn_end'},
  station_binding:{native_session_id:'ns-1',version:1},
  runtime:{seat_id:'seat-old',native_session_id:'ns-1',session_state:'expired',runtime_reported_at:now-600000},
 };
 const liveSeat={
  actor_id:'actor-retry',id:'seat-new',project:'os',membership_state:'active',
  connected:true,work_report_current:true,
  presence:{source:'station_channel',state:'running',at:now-2000},
  channel:{receive_mode:'turn_end'},
  station_binding:{native_session_id:'ns-2',version:2},
  runtime:{seat_id:'seat-new',native_session_id:'ns-2',session_state:'connected',bound:true,runtime_reported_at:now-2000,last_reported_state:'running'},
 };
 for(const pair of [[staleSeat,liveSeat],[liveSeat,staleSeat]]){
  const data=projectSummary({seats:pair},null,now);
  assert.equal(data.members,1);
  assert.equal(data.states.working,1);
  assert.equal(data.perception.online,1);
  assert.equal(data.perception.active,1);
  assert.equal(data.perception.lost.seats,0);
  assert.equal(data.perception.duplicateSeats,1);
 }
});

test('projectSummary independently distinguishes online, active, awaitingAck, read, inFlight, lost and cross-station blocking without leaking PII',async()=>{
 const now=1800000000000;
 const mk=(actor_id,overrides)=>({
  actor_id,id:'seat-'+actor_id,project:'os',membership_state:'active',
  connected:true,work_report_current:true,channel:{receive_mode:'turn_end'},
  station_binding:{native_session_id:'secret-'+actor_id,version:1},
  presence:{source:'station_channel',state:'running',at:now-2000},
  runtime:{seat_id:'seat-'+actor_id,native_session_id:'secret-'+actor_id,session_state:'connected',bound:true,runtime_reported_at:now-2000,last_reported_state:'running'},
  brief:'private-work-brief-'+actor_id,
  ...overrides,
 });
 const seats=[
  mk('a-working',{}),
  mk('b-idle',{presence:{source:'station_channel',state:'idle',at:now-2000},runtime:{seat_id:'seat-b-idle',native_session_id:'secret-b-idle',session_state:'connected',bound:true,runtime_reported_at:now-2000,last_reported_state:'idle'}}),
  mk('c-deferred',{connected:false,work_report_current:false,communication:'on_demand',presence:{source:'station_channel',state:'deferred',at:now-30000,expected_until:now+240000},runtime:{seat_id:'seat-c-deferred',native_session_id:'secret-c-deferred',session_state:'expired',runtime_reported_at:now-30000,last_reported_state:'running',work_report:{at:now-30000,expected_until:now+240000,summary:'private'}}}),
  mk('d-offline',{connected:false,work_report_current:false,presence:{source:'station_channel',state:'offline',at:now-5000},runtime:{seat_id:'seat-d-offline',native_session_id:'secret-d-offline',session_state:'closed',runtime_reported_at:now-5000}}),
  mk('e-expired',{connected:false,work_report_current:false,presence:{source:'station_channel',state:'expired',at:now-500000},runtime:{seat_id:'seat-e-expired',native_session_id:'secret-e-expired',session_state:'expired',runtime_reported_at:now-500000,last_reported_state:'running'}}),
  mk('f-unscoped',{}),
 ];
 const board={
  project:'os',
  claims:[{actor:'a-working',paths:['secret/path.mjs']}],
  task_claims:[{actor:'e-expired',task:'t-blocked',status:'blocked',paths:['secret/b.mjs']}],
  issues:[{brief:'private-issue'}],
  stations:[
   {actor:'a-working',traffic:{unread:0,awaiting_action:0,in_progress:1,sent_day:4,read_day:3}},
   {actor:'b-idle',traffic:{unread:2,awaiting_action:1,in_progress:0,sent_day:1,read_day:2}},
   {actor:'c-deferred',traffic:{unread:1,awaiting_action:0,in_progress:1,sent_day:2,read_day:1}},
   {actor:'d-offline',traffic:{unread:0,awaiting_action:0,in_progress:0,sent_day:0,read_day:0}},
   {actor:'e-expired',traffic:{unread:0,awaiting_action:0,in_progress:0,sent_day:0,read_day:0}},
   {actor:'f-unscoped',traffic:{unread:0,awaiting_action:0,in_progress:0,sent_day:0,read_day:0}},
  ],
  observation:{sampled:now/1000-5,current:true,awaiting_ack:{'b-idle':2}},
 };
 const canvas={
  ...live,
  seats,
  tasks:[
   {project:'os',status:'doing',owner:'a-working',assignee:'c-deferred'},
   {project:'os',status:'blocked',owner:'e-expired'},
  ],
 };
 const request=async url=>{
  const body=url.includes('local-stations')?canvas:url.includes('guide')?{...live,project_board:true}:board;
  return {ok:true,json:()=>body};
 };
 const data=await readLinkSummary(os.tmpdir(),{getHealth:()=>live,request,queue:empty,now});
 assert.equal(data.members,6);
 assert.equal(data.unscoped,1,'a-working(claim) and c-deferred(assignee) are covered; only f-unscoped is unscoped');
 assert.deepEqual(data.perception,{
  online:3,
  active:2,
  awaitingAck:{messages:3,seats:2,delayed:2,over600Seats:null},
  read:{messagesDay:6,awaitingAction:1,seatsAwaitingAction:1},
  inFlight:{seats:3,deferred:1,scopes:1,tasks:1,followups:2},
  lost:{seats:1,bindingInvalid:0,expired:1,revoked:0,offline:1},
  blocking:{tasks:1,issues:1,unscoped:1,staleAck:2,expiredWithWork:1,dependencies:null},
  duplicateSeats:0,
 });
 // Negative/counterexample: unavailable board never fabricates zeros for missing metrics.
 const noBoard=projectSummary(canvas,null,now);
 assert.equal(noBoard.perception.awaitingAck,null);
 assert.equal(noBoard.perception.read,null);
 assert.equal(noBoard.perception.inFlight.scopes,null);
 assert.equal(noBoard.perception.inFlight.followups,null);
 assert.equal(noBoard.perception.blocking.issues,null);
 assert.equal(noBoard.perception.blocking.unscoped,null);
 assert.equal(noBoard.perception.blocking.staleAck,null);
 // linkFacts displays expired state, collaboration posture, and leaks zero private identifiers/paths/briefs.
 const facts=linkFacts(data);
 assert(facts.some(([label,val])=>label==='OS 工位'&&val.includes('1 过期')));
 assert(facts.some(([label,val])=>label==='协作感知'&&val.includes('3 在线')&&val.includes('2 活跃')&&val.includes('1 失联')));
 assert(facts.some(([label,val])=>label==='消息签收'&&val.includes('3 待签收')&&val.includes('1 已读待接手')&&val.includes('2 接手在途')));
 assert.doesNotMatch(JSON.stringify({data,facts}),/secret-|private-|a-working|b-idle|c-deferred|e-expired|f-unscoped|test-runtime|test-office/);
});

test('readLinkSummary integrates end-to-end against an isolated port-0 HTTP office with simulated clock and bounded requests',async t=>{
 const now=1800000000000;
 const routes=[];
 const liveId={runtime_id:'iso-rt-1',office_id:'iso-off-1'};
 const srv=http.createServer((req,res)=>{
  routes.push(req.url);
  res.setHeader('Content-Type','application/json');
  const origin=`http://127.0.0.1:${srv.address().port}`;
  if(req.url==='/api/local-stations?view=canvas'){
   return res.end(JSON.stringify({
    ...liveId,
    seats:[
     {actor_id:'iso-a',id:'s1',project:'os',membership_state:'active',connected:true,work_report_current:true,
      channel:{receive_mode:'turn_end'},station_binding:{native_session_id:'ns-iso-a',version:1},
      presence:{source:'station_channel',state:'running',at:now-3000},
      runtime:{seat_id:'s1',native_session_id:'ns-iso-a',session_state:'connected',bound:true,runtime_reported_at:now-3000,last_reported_state:'running'}},
     {actor_id:'iso-b',id:'s2',project:'os',membership_state:'active',connected:false,work_report_current:false,
      communication:'on_demand',channel:{receive_mode:'turn_end'},station_binding:{native_session_id:'ns-iso-b',version:1},
      presence:{source:'station_channel',state:'running',at:now-60000,expected_until:now+120000},
      runtime:{seat_id:'s2',native_session_id:'ns-iso-b',session_state:'expired',runtime_reported_at:now-60000,last_reported_state:'running',work_report:{at:now-60000,expected_until:now+120000,summary:'iso-work'}}},
    ],
    tasks:[{project:'os',status:'doing',owner:'iso-a'}],
   }));
  }
  if(req.url==='/api/office/guide'){
   return res.end(JSON.stringify({...liveId,origin,project_board:true}));
  }
  if(req.url==='/api/station-board?project=os'){
   return res.end(JSON.stringify({
    project:'os',
    claims:[{actor:'iso-a',paths:['a.mjs']}],
    task_claims:[],
    issues:[],
    stations:[
     {actor:'iso-a',traffic:{unread:0,awaiting_action:0,in_progress:1,sent_day:1,read_day:2}},
     {actor:'iso-b',traffic:{unread:1,oldest_unread:now/1000-510,awaiting_action:0,in_progress:0,sent_day:0,read_day:1}},
    ],
    observation:{sampled:now/1000-2,current:true,awaiting_ack:{'iso-b':1}},
   }));
  }
  res.statusCode=404;res.end('{}');
 });
 await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>srv.close(resolve)));
 const origin=`http://127.0.0.1:${srv.address().port}`;
 assert(![17932,17935,17936].includes(srv.address().port));

 const summary=await readLinkSummary(os.tmpdir(),{getHealth:()=>({...liveId,origin}),queue:empty,now});
 assert.equal(summary.office,'online');
 assert.equal(summary.board,'office');
 assert.equal(routes.length,3,'sampling must stay strictly bounded to 3 read-only HTTP GETs');
 assert.equal(summary.perception.online,1);
 assert.equal(summary.perception.active,1);
 assert.equal(summary.perception.inFlight.deferred,1);
 assert.equal(summary.perception.awaitingAck.messages,1);
 assert.equal(summary.perception.awaitingAck.delayed,1);
 assert.equal(summary.perception.read.messagesDay,3);
 assert.equal(summary.perception.lost.seats,0);
 assert.doesNotMatch(JSON.stringify(summary),/iso-a|iso-b|ns-iso|iso-rt|iso-off|iso-work/);

 // Advance simulated clock past iso-b's expected_until -> iso-b flips to expired/lost (no blind extension!).
 const later=await readLinkSummary(os.tmpdir(),{getHealth:()=>({...liveId,origin}),queue:empty,now:now+125000});
 assert.equal(later.perception.inFlight.deferred,0);
 assert.equal(later.perception.lost.seats,1);
 assert.equal(later.perception.lost.expired,1);
 assert.equal(later.perception.awaitingAck.over600Seats,1);
 assert.equal(later.perception.blocking.staleAck,null,'stale 60–600 s sample must not be added to the oldest unread');
 assert.equal(routes.length,6);
});

test('the 60–600 second sample and over-600-second seats are independent and never double count messages',()=>{
 const now=1800000000000;
 const seats=[seat('a'),seat('b')];
 const row=(actor,unread,oldest_unread)=>({actor,traffic:{unread,oldest_unread,awaiting_action:0,read_day:0,in_progress:0}});
 const board={stations:[row('a',4,now/1000-600),row('b',0,null),row('outside',10,now/1000-990)],
  observation:{current:true,sampled:now/1000-1,awaiting_ack:{a:2,outside:9}}};
 const at=t=>projectSummary({seats,tasks:[]},board,t);
 assert.deepEqual(at(now).perception.awaitingAck,{messages:4,seats:1,delayed:2,over600Seats:0});
 const after=at(now+1);
 assert.deepEqual(after.perception.awaitingAck,{messages:4,seats:1,delayed:2,over600Seats:1});
 const facts=linkFacts({...after,office:'online',queue:empty()});
 assert.match(JSON.stringify(facts),/1 席.+超 600 秒/);
 assert.doesNotMatch(JSON.stringify(facts),/4 条超|4 超|3 条签收超时/);
 const onlyOver600=projectSummary({seats,tasks:[]},{
  stations:[row('a',1,now/1000-650),row('b',0,null)],
  observation:{current:true,sampled:now/1000-1,awaiting_ack:{}},
 },now);
 const over600Facts=linkFacts({...onlyOver600,office:'online',queue:empty()});
 assert(over600Facts.some(([k,v])=>k==='待核对事项'&&v.includes('1 席最早未读已超 600 秒')));
 board.observation.sampled=now/1000-90;
 assert.equal(at(now).perception.awaitingAck.delayed,null);
 board.observation.current=false;
 assert.equal(at(now).perception.blocking.staleAck,null);
 board.stations[0]=row('a',0,now/1000-910);
 assert.equal(at(now).perception.awaitingAck.over600Seats,0);
 for(const stamp of [null,undefined,'private',-1,now/1000+1]){
  board.stations[0]=row('a',1,stamp);
  assert.equal(at(now).perception.awaitingAck.over600Seats,null);
 }
 board.stations=[row('a',1,now/1000-910),row('a',1,now/1000-910)];
 assert.equal(at(now).perception.awaitingAck,null,'incomplete duplicate rows cannot stand in for a second seat');
 board.stations=[{actor:'a',traffic:{unread:1}},{actor:'b',traffic:{unread:0}}];
 delete board.observation;
 const old=at(now);
 assert.equal(old.perception.awaitingAck.delayed,null);
 assert.equal(old.perception.read,null);
 assert.equal(old.perception.inFlight.followups,null);
 assert.doesNotMatch(JSON.stringify(linkFacts({...old,office:'online',queue:empty()})),/null|undefined|0 已读/);
});

test('only explicit pending cross-seat dependencies make a chain, never scopes or inferred text',()=>{
 const seats=['private-a','private-b','private-c'].map(a=>seat(a));
 const task=(id,owner,status,depends_on=[])=>({id,project:'os',owner,status,depends_on,title:'private-brief',scope:'private-path'});
 const tasks=[
  task('private-root','private-a','delivered'),
  {...task('private-mid',null,'planned',['private-root']),assignee:'private-b'},
  task('private-leaf','private-c','blocked',['private-mid','private-root','private-root']),
  task('accepted','private-c','accepted'),task('local','private-a','planned',['private-root','accepted']),
  task('inactive','private-away','planned',['private-root']),
  {...task('other','private-b','planned',['private-root']),project:'elsewhere'},
 ];
 const sample=list=>projectSummary({seats,tasks:list},null);
 const expected={waitingTasks:2,links:3,longest:2};
 const data=sample(tasks);
 assert.deepEqual(data.perception.blocking.dependencies,expected);
 assert.deepEqual(sample(tasks.slice().reverse()).perception.blocking.dependencies,expected);
 assert.equal(data.perception.blocking.tasks,1);
 const facts=linkFacts({...data,queue:empty(),office:'online'});
 assert.match(JSON.stringify(facts),/最长 2 级/);
 assert.doesNotMatch(JSON.stringify({data,facts}),/private-|elsewhere/);
 assert.deepEqual(sample([task('x','private-a','blocked')]).perception.blocking.dependencies,{waitingTasks:0,links:0,longest:0});
 assert.equal(sample(undefined).perception.blocking.dependencies,null);
 assert.equal(sample([task('x','private-a','planned',['not-shown'])]).perception.blocking.dependencies,null);
 const mixed=[...tasks,task('x','private-a','planned',['not-shown'])];
 assert.deepEqual(sample(mixed).perception.blocking.dependencies,{...expected,partial:true});
 assert.equal(sample([task('x','private-a','planned',['y']),task('y','private-b','planned',['x'])]).perception.blocking.dependencies,null);
});

test('a saved launch identity never certifies an online instance, even when the office answers',async t=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'link-snapshot-'));
 const saved=process.env.LOCALAPPDATA;
 const home=path.join(base,'AieyraOS-PublicSource');
 const file=path.join(home,'AIDEBUG','desktop-network.json');
 t.after(()=>{
  if(saved===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=saved;
  if(fs.existsSync(file))fs.unlinkSync(file);
  fs.rmdirSync(path.dirname(file));fs.rmdirSync(home);fs.rmdirSync(base);
 });
 process.env.LOCALAPPDATA=base;
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const build='a'.repeat(32),at='2026-01-03T11:11:11.000Z';
 for(const snapshot of [{lastLinkLaunch:{build,at}},{launch:{online:{observedAt:at,build:{build_id:build}}}}]){
  fs.writeFileSync(file,JSON.stringify({...snapshot,buildId:build}));
  let requests=0;
  const result=await readLinkSummary(path.join(home,'CoreData'),{queue:empty,getHealth:()=>live,request:async()=>{
   requests++;return {ok:true,json:()=>({...live,seats:[],tasks:[]})};
  }});
  assert.equal(requests,2);
  assert.equal(result.office,'online');
  assert.equal(result.versions.online,null);
  assert.equal(result.versions.lastObservedBuild,build);
  const rows=JSON.stringify(linkFacts(result));
  assert.match(rows,/上次观察/);
  assert.doesNotMatch(rows,/在线实例|下次启动生效|undefined/);
 }
 fs.writeFileSync(file,JSON.stringify({buildId:'private',passed:'private',launch:{online:{observedAt:'private',build:{build_id:'private'}}}}));
 const offline=await readLinkSummary(path.join(home,'CoreData'),{queue:empty,getHealth:()=>null});
 assert.equal(offline.versions.lastObservedBuild,null);
 assert.equal(offline.versions.observedAt,null);
 assert.doesNotMatch(JSON.stringify(offline),/private/);
});

test('local queue outcomes use four bounded executions, distinct from review decisions',async()=>{
 const now=Date.now(),job={kind:'replay',seq:1,ended:now-100,result:'failed',scene:'private-name'};
 const read=recent=>readLinkSummary(os.tmpdir(),{now,getHealth:()=>null,queue:()=>({state:'idle',jobs:[],recent})});
 const row=await read([job,{...job,seq:2,kind:'build',result:'passed'},{...job,seq:3,result:'expired'},
  {...job,seq:4,result:'cancelled'},{...job,seq:5}]);
 assert.deepEqual(row.recentExecutions,{total:4,passed:1,failed:1,expired:1,cancelled:1,interrupted:0});
 // The existing last-run label deliberately identifies its scene. Only the new rollup is aggregate.
 const facts=JSON.stringify(linkFacts(row).find(([label])=>label.startsWith('近 24 小时最近')));
 assert.equal((await read([{...job,result:'interrupted'}])).recentExecutions.interrupted,1);
 assert.doesNotMatch(JSON.stringify(row.recentExecutions),/private-name/);
 assert.match(facts,/最近 4 次本机构建与回放/);
 assert.doesNotMatch(facts,/private-name|验收通过/);
 assert.equal((await read([job,job,{...job,seq:2,ended:now+1},{...job,seq:3,ended:now-86400000}])).recentExecutions.total,1);
 assert.equal((await read([])).recentExecutions,null);
});


test('a replay completing after another publisher already froze its batch is neither skipped nor falsely marked published',async t=>{
 const file=temp(t);
 const peerA=await enter('replay','link',{file});
 const peerB=await enter('replay','center',{file});
 const peerC=await enter('replay','other',{file});
 const info={build:'revision-batch-1',scenario:'scene-batch',checks:[],scope:[]};
 recordReplay(peerA,{...info,phase:'capturing'});
 recordReplay(peerB,{...info,phase:'capturing'});
 // A finishes while B is still capturing -> A joins B's batch as collected.
 assert.equal(await finishReplay(peerA,info,assert.fail,assert.fail),'collected');
 leave(peerA,'passed');

 // B enters publishing (freezes batch containing A) and pauses inside collect().
 let resumeB;
 const bCollecting=new Promise(resolve=>{resumeB=resolve;});
 let bPublished=0,cPublished=0;
 const bPromise=finishReplay(peerB,info,async()=>{
  await bCollecting;
  return {stable:true};
 },()=>{bPublished++;});

 // Wait briefly until B enters publishing.
 while(queueStatus(file).jobs.find(j=>j.seq===peerB.seq)?.observation?.phase!=='publishing'){
  await new Promise(r=>setTimeout(r,5));
 }

 // Now C starts capturing and finishes while B is already publishing.
 recordReplay(peerC,{...info,phase:'capturing'});
 assert.equal(await finishReplay(peerC,info,async()=>({stable:true}),()=>{cPublished++;}),'published');
 leave(peerC,'passed');
 assert.equal(cPublished,1,'late replay C must publish its own evidence instead of being skipped');

 // Let B finish publishing; both batches published independently.
 resumeB();
 assert.equal(await bPromise,'published');
 leave(peerB,'passed');
 assert.equal(bPublished,1);
 assert.equal(queueStatus(file).recent.every(item=>item.observation.phase==='published'),true);
});

test('共创绑定分开计算公开议程和工位心跳，旧版与残缺看板保持未知',()=>{
 const summary=patch=>projectSummary({seats:[]},{project:'os',agenda_policy:'os-agenda/2',
  development:[{sharing:'public',paths:['PRIVATE'],brief:'PRIVATE'},{sharing:'local',paths:[]},null],...patch});
 const missing=summary({co_creation_leader:null});
 assert.deepEqual(missing.perception.coCreation,{state:'leader_required',publicEntries:1});
 assert.match(JSON.stringify(linkFacts({...missing,office:'online',queue:empty()})),/待项目领导核对/);
 const leader={role:'leader',online:false,worker:'a'.repeat(12),consent:'b'.repeat(12)};
 const bound=summary({co_creation_leader:leader});
 assert.deepEqual(bound.perception.coCreation,{state:'leader_bound',publicEntries:1});
 assert.doesNotMatch(JSON.stringify([missing,bound]),/PRIVATE|aaaaaaaaaaaa|bbbbbbbbbbbb/);
 for(const patch of [{},{co_creation_leader:{...leader,consent:0}},{co_creation_leader:null,project:'foreign'},
  {co_creation_leader:null,agenda_policy:'old'},{co_creation_leader:null,development:null}]){
  assert.equal(summary(patch).perception.coCreation,undefined);
 }
});
test('降级与原窗口接收未确认按当前 OS 工位去重，正常按需信箱、旧错误和无效绑定不触发',()=>{
 const row=(actor_id,inbound,patch={})=>({actor_id,project:'os',membership_state:'active',
  link_test:{inbound,reason:'office_native_acceptance_unconfirmed'},...patch});
 const data=projectSummary({seats:[row('PRIVATE-a','degraded'),row('PRIVATE-a','degraded'),row('PRIVATE-b','unknown'),
  row('PRIVATE-c','station_inbox'),row('PRIVATE-d','degraded'),row('PRIVATE-e','degraded',{project:'other'}),
  row('PRIVATE-f','degraded',{membership_state:'removed'}),row('PRIVATE-g','degraded',{binding_invalid:true}),
  row('PRIVATE-h','degraded'),row('PRIVATE-i','degraded')]},
  {stations:[{actor:'PRIVATE-d',inbound:'acknowledged'},{actor:'PRIVATE-h',binding_invalid:true},
   {actor:'PRIVATE-i',inbound:'degraded'},{actor:'PRIVATE-i',inbound:'degraded'}]});
 assert.deepEqual(data.perception.inbound,{observed:4,degraded:1,nativeUnconfirmed:2,affected:2});
 const facts=linkFacts({...data,queue:empty(),office:'online'});
 assert.match(JSON.stringify(facts),/1 席降级.*2 席原窗口接收未确认/);
 assert.doesNotMatch(JSON.stringify([data,facts]),/PRIVATE|office_native_acceptance_unconfirmed/);
});
test('轻量看板和完整诊断各限三次只读请求，轻量视图缺失原因时不猜测',async()=>{
 for(const diagnose of [false,true]){
  const routes=[];
  const request=async(url,options)=>{
   assert.equal(options.redirect,'error');
   assert.equal(options.method,undefined);
   const route=url.slice(live.origin.length);
   routes.push(route);
   const detail=route==='/api/local-stations'?{link_test:{inbound:'degraded',reason:'office_native_acceptance_unconfirmed'}}:{};
   const data=route.includes('local-stations')?{...live,seats:[{actor_id:'PRIVATE',project:'os',membership_state:'active',...detail}]}:
    route.includes('guide')?{...live,project_board:true}:{project:'os',stations:[{actor:'PRIVATE',communication:'on_demand',inbound:'degraded'}]};
   return {ok:true,json:()=>data};
  };
  const summary=await readLinkSummary(os.tmpdir(),{getHealth:()=>live,request,queue:empty,diagnose});
  assert.equal(routes.length,3);
  assert.equal(summary.perception.inbound.degraded,1);
  assert.equal(summary.perception.inbound.nativeUnconfirmed,diagnose?1:null);
  assert.doesNotMatch(JSON.stringify(summary),/PRIVATE/);
 }
});

test('身份验证和读看板使用独立时限，工位读取耗时不压缩看板预算',async()=>{
 const signals=new Map();
 const request=async(url,options)=>{
  signals.set(new URL(url).pathname,options.signal);
  const body=url.includes('local-stations')?{...live,seats:[]}:
   url.includes('guide')?{...live,project_board:true}:{project:'os',stations:[]};
  return {ok:true,json:()=>body};
 };
 const data=await readLinkSummary(os.tmpdir(),{getHealth:()=>live,request,queue:empty});
 assert.equal(data.board,'office');
 const board=signals.get('/api/station-board');
 assert.ok(board instanceof AbortSignal);
 assert.notEqual(board,signals.get('/api/local-stations'));
 assert.notEqual(board,signals.get('/api/office/guide'));
});

test('直接收件状态与重连后确认使用最新结果，旧降级原因不跨接收方式',()=>{
 const seat={actor_id:'PRIVATE',project:'os',membership_state:'active',inbound:'degraded',
  receive_reason:'office_native_acceptance_unconfirmed'};
 const read=inbound=>projectSummary({seats:[seat]},inbound?{stations:[{actor:seat.actor_id,inbound}]}:null).perception.inbound;
 assert.equal(read().nativeUnconfirmed,1);
 assert.equal(read('acknowledged').affected,0);
 assert.equal(read('station_inbox').affected,0);
 assert.equal(read('unknown').nativeUnconfirmed,null);
});
