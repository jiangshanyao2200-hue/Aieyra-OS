// Local synthetic fixtures only. Never reserve a real build or acknowledge a message.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {queueFile,queueStatus,enqueue,tryEnter,enter,leave,recordReplay} from './link-queue.mjs';
import {changeNotice,finishReplay,replayScope} from './link-publication.mjs';
import {linkFacts,projectSummary,readLinkSummary} from './link-status.mjs';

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
 assert.deepEqual(data,{members:4,states:{working:3,idle:1},channels:{turn_end:4},tasks:1,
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
