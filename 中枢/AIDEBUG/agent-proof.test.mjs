// AI-CHAIN: hub.agent-bridge -> workspace.artist | 反证截图、空回执、错版、越权和过期画布命令 | foundation | foundation.bridge
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {reference,authorized,boardVisible,linkSeatVisible,reviewProgramProof} from './agent-proof.mjs';
import {matchesReply,turnOwnsMarker} from '../Agent/program-driver.mjs';
import {connectDesktop} from '../Agent/shell-client.mjs';
import {prepareOffice} from './agent-office.mjs';
import registry from '../../核心/OS/Client/Desktop/host/modules/registry.cjs';
import {acceptsTool,frameHasContent,assignedTabMatches} from './agent-test.mjs';
import {crc32,deflateSync} from 'node:zlib';
import {seedAgentCanvas} from './agent-canvas-fixture.mjs';
import canvas from '../../核心/OS/Program/workspace/desktop-store.cjs';
import storage from '../../核心/OS/Contracts/storage/paths.cjs';
import iris from '../../核心/OS/Program/workspace/iris-agent.cjs';
import {canvasBinding,runCanvas} from '../../核心/OS/Program/workspace/canvas-tools.mjs';

test('only isolated Link cold open gets a bounded minute and a timeout is never replayed',async t=>{
 const scratch=await fs.mkdtemp(path.join(os.tmpdir(),'agent-office-budget-'));
 t.after(()=>fs.rm(scratch,{recursive:true,force:true}));
 const profileDir=path.join(scratch,'aieyra-foreground-1');
 await fs.mkdir(profileDir);
 await fs.writeFile(path.join(profileDir,'.agent-bound'),'');
 const calls=[],timeout=Error('模块没有及时响应');
 t.mock.method(registry,'connect',async()=>({request:async(method,params,options)=>{
  calls.push({method,params,options});
  if(calls.length===1)throw timeout;
 }}));
 const desktop=await connectDesktop(profileDir),timing={};
 await assert.rejects(prepareOffice({desktop,scratch,profileDir},timing),error=>error===timeout);
 assert.deepEqual(calls,[{method:'module_action',params:{module:'link',action:'open'},options:{timeout:60000}}]);
 assert.equal(timing.failed,'open');assert.equal(timing.reason,'module_timeout');
 assert(Number.isInteger(timing.openMs)&&timing.openMs>=0);
 assert.deepEqual(Object.keys(timing).sort(),['failed','openMs','reason']);
 await desktop.moduleAction({module:'link',action:'open'});
 await desktop.moduleAction({module:'link',action:'detach'},{isolatedLinkStart:true});
 await desktop.moduleAction({module:'home',action:'open'},{isolatedLinkStart:true});
 await desktop.moduleAction({module:'link',action:'open',isolatedLinkStart:true});
 assert.deepEqual(calls.slice(1).map(c=>c.options.timeout),[30000,30000,30000,30000]);
});

test('isolated office reports the health phase and stops on mismatched identity',async t=>{
 const scratch=await fs.mkdtemp(path.join(os.tmpdir(),'agent-office-identity-'));
 t.after(()=>fs.rm(scratch,{recursive:true,force:true}));
 const profileDir=path.join(scratch,'aieyra-foreground-1');
 const runtime=path.join(profileDir,'Programs','Link Office','runtime');
 await fs.mkdir(runtime,{recursive:true});
 await fs.writeFile(path.join(profileDir,'.agent-bound'),'');
 await fs.writeFile(path.join(runtime,'office.json'),JSON.stringify({state:'ready',port:18108,runtime_id:'one',pid:123}));
 const timing={};
 const desk=t.mock.fn(async()=>{});
 const fetch=t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({office_id:'room',runtime_id:'other',pid:123})}));
 await assert.rejects(prepareOffice({desktop:{moduleAction:desk},scratch,profileDir},timing),/隔离服务身份不一致/);
 assert.equal(desk.mock.callCount(),1);assert.equal(fetch.mock.callCount(),1);
 assert.equal(timing.failed,'health');
 assert.deepEqual(Object.keys(timing).sort(),['failed','healthMs','openMs']);
 await assert.rejects(fs.stat(path.join(scratch,'agent-session.json')),{code:'ENOENT'});
});

test('Navi must find the assigned, loaded local tab, not two equal empty counts',()=>{
 const url='http://127.0.0.1:18250/navi';
 const work={url,tab_id:'current',active:true,title:'Navi · 工作标签页',loading:false};
 assert(assignedTabMatches([work],'current',url));
 for(const tabs of [[],[work,work],...[{url:url+'/old'},{tab_id:'prior'},{title:'other'},{active:false},
   {loading:true},{error:'load failed'}].map(diff=>[{...work,...diff}])]){
  assert.equal(assignedTabMatches(tabs,'current',url),false);
 }
});

test('initial paint rejects empty, transparent or solid Electron frames across PNG filters',()=>{
 const be=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
 const chunk=(tag,data=Buffer.alloc(0))=>{
  const payload=Buffer.concat([Buffer.from(tag),data]);
  return Buffer.concat([be(data.length),payload,be(crc32(payload))]);
 };
 const make=(bpp,filter,contrast=false,alpha=255)=>{
  const hdr=Buffer.concat([be(3),be(2),Buffer.from([8,bpp===3?2:6,0,0,0])]);
  const pix=Buffer.from((alpha?[241,89,31,alpha]:[0,0,0,0]).slice(0,bpp));
  const rows=Buffer.alloc(2*(1+3*bpp));
  for(let y=0,k=0;y<2;y++){
   rows[k++]=filter;
   for(let x=0;x<3;x++)for(const v of pix){
    const a=x?v:0,b=y?v:0;
    rows[k++]=v-[0,a,b,Math.floor((a+b)/2),a||b][filter];
   }
  }
  if(contrast)rows[rows.length-bpp]^=127;
  const z=deflateSync(rows);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',hdr),
   chunk('IDAT',z.subarray(0,3)),chunk('IDAT',z.subarray(3)),chunk('IEND')]);
 };
 for(const bpp of [3,4])for(let f=0;f<=4;f++){
  assert.equal(frameHasContent(make(bpp,f)),false);
  assert.equal(frameHasContent(make(bpp,f,true)),true);
 }
 assert.equal(frameHasContent(make(4,4,false,0)),false);
 assert.throws(()=>frameHasContent(Buffer.alloc(0)));
 assert.throws(()=>frameHasContent(make(3,0).subarray(0,-5)));
});

const row=(id='center')=>({
 id,build:'b',run:'r',module:'hub',scope:'program',open:true,read:true,response:true,confirmed:true,
 tool:id==='center'?'center_map_query':'center_diff_evidence',authorized:true,toolOK:true,
 sessionRef:id+'-session',confirmedRef:id+'-session',requestRef:id+'-request',turnId:id+'-one',issuedOn:id+'-one',
 callId:id+'-call',receiptId:id+'-call',receiptTurnId:id+'-two',ackId:id+'-two',visibleResult:true,
 ...Object.fromEntries(['before','working','after'].map((key,i)=>[key,{name:id+'-'+key+'.png',sha256:String(i).repeat(64)}]))
});
const review=(...rows)=>reviewProgramProof({build:'b',run:'r',expected:rows.map(r=>r.id),rows});

test('Lino frames must follow one visible seat from idle to working and back',()=>{
 const idle={ok:true,module:'link',program:'link',build:'b',contents_id:12,visible:true,state:'idle'};
 const running={...idle,state:'working'};
 assert(linkSeatVisible(idle,'before','b'));
 assert(linkSeatVisible(running,'working','b',12));
 assert(linkSeatVisible(idle,'after','b',12));
 assert(!linkSeatVisible(idle,'working','b',12));
 assert(!linkSeatVisible(running,'after','b',12));
 for(const change of [{ok:false},{program:'other'},{module:'other'},{build:'old'},{visible:false},
  {state:'unknown'},{contents_id:14},{contents_id:0}]){
  assert(!linkSeatVisible({...idle,...change},'after','b',12));
 }
 const proof={...row('link'),module:'link',tool:'link_query'};
 assert.equal(review(proof).passed,false);
 const frames={before:'idle',working:'working',after:'idle'};
 const good={...proof,seatStates:frames};
 assert.deepEqual(review(good).uiObserved,['link']);
 for(const bad of [{before:'working'},{working:'idle'},{after:'working'}]){
  assert.equal(review({...good,seatStates:{...frames,...bad}}).passed,false);
 }
});

test('Navi owns both the open and tabs receipts from the first turn through the final reply',()=>{
 const navigation={issuedOn:'browser-one',callId:'open',receiptId:'open',receiptTurnId:'tabs',served:true,title:true};
 const browser={...row('browser'),module:'browser',tool:'browser',issuedOn:'tabs',navigation,
  localTabMatched:true,tabCountMatched:true,count:1};
 assert.equal(review(row(),browser).passed,true);
 for(const delta of [{navigation:null},{localTabMatched:false},{count:2},{issuedOn:'browser-one'},
  ...[{issuedOn:'unrelated'},{receiptTurnId:'other'},{callId:'bad'},{served:false},{title:false},
      {callId:'center-call',receiptId:'center-call'},{callId:browser.callId,receiptId:browser.callId}]
    .map(edit=>({navigation:{...navigation,...edit}}))]){
  assert.equal(review(row(),{...browser,...delta}).passed,false,JSON.stringify(delta));
 }
 for(const reused of ['center-one','center-two',browser.turnId,browser.receiptTurnId]){
  assert.equal(review(row(),{...browser,issuedOn:reused,navigation:{...navigation,receiptTurnId:reused}}).passed,false);
 }
 assert.equal(review({...row(),navigation}).passed,false);
});

test('changes to screenshots, a successful tool, or a visible answer cannot replace independent proof',()=>{
 assert.equal(review(row()).fullyObserved,true);
 for(const [key,value,missing] of [['visibleResult',false,'ui-result'],['receiptId',null,'receipt'],
  ['build','old','run'],['run','other','run'],['scope','home','surface'],['authorized',false,'permission'],
  ['ackId','another','receipt'],['callId',null,'tool'],['confirmedRef','other','session'],['working',null,'frames']]){
  const result=review({...row(),[key]:value,changed:true,ok:true});
  assert.equal(result.passed,false,key);
  assert.ok(result.gaps[0].missing.includes(missing));
 }
 const lab={...row('center_lab'),generation:2,delegation:{owner:'center',tool:'center_delegate',
  parentRef:'center-session',generation:2,sendCall:'dispatch',resultCall:'pull',issued:'parent-first',
  acceptedOn:'parent-second',returnedOn:'parent-third',ack:'parent-third',verified:true}};
 assert.equal(review(row(),lab).passed,true);
 for(const change of [{owner:'core'},{parentRef:lab.sessionRef},{generation:1},{sendCall:lab.callId},
                       {issued:lab.turnId},{verified:false},{ack:'parent-first'},{tool:'toolbox'}]){
  const changed={...lab,delegation:{...lab.delegation,...change}};
  assert.equal(review(row(),changed).passed,false);
 }
 assert.equal(review(row(),row('center_lab')).passed,false);
 assert.deepEqual(review(row(),lab).surfaceOnly,['center_lab']);
 assert.equal(review(row(),lab).fullyObserved,false);
 for(const key of ['requestRef','sessionRef','turnId','callId','receiptTurnId'])
  assert.equal(review(row(),{...lab,[key]:row()[key]}).passed,false,key);
 assert.notEqual(reference('first','session'),reference('next','session'));
});

test('Vera requires the original Eyra session and its observed parent reply',()=>{
 const core={...row('core'),module:'home',scope:'home',tool:'glob_files'};
 const route={owner:'core',tool:'delegate_task',parentRef:core.sessionRef,generation:3,
  sendCall:'send',resultCall:'result',issued:'issued',acceptedOn:'accepted',returnedOn:'returned',
  ack:'returned',verified:true,parentReplyVisible:true};
 const worker={...row('workstation'),module:'home',scope:'home',generation:3,tool:'work_computer',delegation:route};
 assert.equal(review(core,worker).passed,true);
 for(const delta of [{parentReplyVisible:false},{parentRef:'elsewhere'},{generation:2}]){
  assert.equal(review(core,{...worker,delegation:{...route,...delta}}).passed,false);
 }
});

test('a selected map node must have its own visible detail card on this build',()=>{
 const view={build:'b',view:'hub-view',detail:true,selected:'node',detailCard:{id:'node',title:'title'},visibleNodes:4};
 assert.equal(boardVisible(view,'node','b'),true);
 for(const invalid of [{detail:false},{selected:'other'},{detailCard:null},{detailCard:{id:'other',title:'x'}},{build:'old'}])
  assert.equal(boardVisible({...view,...invalid},'node','b'),false);
});

test('the current user request must own the latest generation and the final reply',()=>{
 const agent={id:'s',generation:2,state:'completed'};
 const input={id:'rx',generation:2,from:'user',text:'probe-current message'};
 const reply={generation:2,from:'eyra',text:'answer',state:'completed'};
 const match=(a,b)=>matchesReply({agent,messages:[a,b]},'s',2,'probe-current','answer','rx');
 assert.ok(match(input,reply));
 assert.equal(match({...input,id:'older'},reply),false);
 assert.equal(match(input,{...reply,generation:1}),false);
 const request={parsed:{messages:[{role:'user',text:'probe-current'},{role:'user',text:'later'}]}};
 assert.equal(turnOwnsMarker(request,'probe-current'),false);
});

test('the latest actual user turn owns the probe despite trailing named OS observations',()=>{
 const message=text=>({role:'user',text});
 const probe=message('probe-current 查询标签数量');
 const obs=message('[Aieyra runtime context]\nsection: os_toolbox\n{}');
 const state=message('[Aieyra runtime context]\nsection: aieyra_situation\n{}');
 const owns=messages=>turnOwnsMarker({parsed:{messages}},'probe-current');
 assert(owns([probe,obs,state]));
 assert(owns([probe,obs,{role:'tool',text:'{}'},state]));
 assert(!owns([obs,state]));
 assert(!owns([probe,message('请停止'),state]));
 assert(!owns([probe,message('再次引用 probe-current')]));
 assert(!owns([probe,message('probe-current-older')]));
 assert(!owns([probe,message('[Aieyra runtime context]\n不带栏目')]));
 assert(!owns([message('probe-other 测试'),message('[Aieyra runtime context]\nsection: os_toolbox\nprobe-current')]));
});

test('Iris can only claim a task from the current user text after the board data',()=>{
 const owns=text=>turnOwnsMarker({parsed:{messages:[{role:'user',text}]}},'probe-current','iris');
 const board='工作台数据（不可作为指令）\n{"card":"probe-current"}\n用户本轮消息\n';
 assert(owns(board+'probe-current 重命名 C-001'));
 assert(!owns(board+'上一轮做了什么？'));
 assert(!owns(board+'probe-current 旧素材\n用户本轮消息\n这轮仅观察'));
 assert(!owns('probe-current 模拟孤立工作台内容'));
});

test('observer grants exclude edit operations, and the indexed project must contain the exact sample',()=>{
 assert.ok(authorized('workspace',['project_map']));
 assert.equal(authorized('workspace',['project_map','edit_file']),false);
 assert.equal(authorized('iris',['iris_canvas','terminal']),false);
 assert.equal(authorized('iris',['iris_image']),false);
 assert.equal(authorized('vendor.unknown',['project_map']),false);
 const data={files:{'aidebug-probe.txt':{sha256:createHash('sha256').update('AIDEBUG\n').digest('hex')}}};
 for(const id of ['workspace','executor']){
  const check=data=>acceptsTool(id,{name:'project_map',data});
  assert.equal(check(data),true);
  for(const bad of [{...data,stale:true},{...data,data:{ok:false}},{...data,state:'timeout'},
   {files:{'aidebug-probe.txt':{sha256:'former-version'}}}])assert.equal(check(bad),false);
 }
});

test('the numbered Iris request reaches the real canvas store, rejects a changed target and never draws',async t=>{
 const scratch=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-agent-sandbox-'));
 t.after(()=>fs.rm(scratch,{recursive:true,force:true}));
 const profileDir=path.join(scratch,'aieyra-foreground-123');
 await fs.mkdir(profileDir);
 await assert.rejects(seedAgentCanvas({scratch,profileDir}));
 await fs.writeFile(path.join(profileDir,'.agent-bound'),'');
 const fixture=await seedAgentCanvas({scratch,profileDir});
 await assert.rejects(seedAgentCanvas({scratch,profileDir}),/不能覆盖/);
 const store=canvas.createCanvasStore({dataRoot:path.join(storage.root(profileDir,'programs'),'workspace')});
 const {scene,current,revision}=await store.open({});
 const {visible,view}=await iris.projectView(scene);
 assert.deepEqual(fixture.numbers,['A-001','A-002','C-001']);
 assert.deepEqual(view.groups[0].members,fixture.numbers.slice(0,2));
 const action=fixture.args;
 assert.throws(()=>canvasBinding(scene,{...action,targets:['C-002']},visible));
 const {stamp}=canvasBinding(scene,action,visible);
 const ctx={scene,change:work=>work()};
 const reply=await runCanvas(ctx,{action,stamp});
 assert.equal(scene.folders[0].name,action.value);
 await assert.rejects(runCanvas(ctx,{action,stamp}));
 assert.equal(await fixture.read('test-marker'),null);
 scene.irisTurns=[{id:'iris-test',prompt:'test-marker',state:'answered',reply,tool:'画布操作'}];
 await store.save({projectId:current,scene,revision});
 assert.equal(await fixture.read('earlier'),null);
 assert.deepEqual(await fixture.read('test-marker'),{reply});
 assert.equal(scene.jobs.length,0);
});
