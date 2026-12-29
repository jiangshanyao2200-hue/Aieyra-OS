import {test} from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import {Script} from 'node:vm';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {checkSession,projectPath,seatFor,seatTurn,pairReceipts,summarizeBoard,codingSession,createFrameProbe} from './coding-session.mjs';
import {atom,describeTurn,metrics,writeReview} from './coding-observation.mjs';

const pre='Mira 委派 · 仅处理当前项目，完成后返回改动、验证依据和未验项。\n';
const brief='只修改样件',ask='查看当前项目',project='proj-example';
const scratch=t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'coding-session-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;};
test('frame probe rotates cheaply and uses renderer sample time, bounded numeric timing and known module names',async t=>{
 let now=0,ends=0;const actions=[];
 const probe=createFrameProbe({async uiAct({action}){
  actions.push(action);
  if(action==='frames_begin')return {ok:true,sample:null};
  ends++;
  return {ok:true,sample:{frameCount:20,maxFrameMs:ends*40,over32ms:ends,longTasks:1,sampleMs:ends===3?4900:19900,
   longFrames:Array.from({length:4},()=>({ms:ends*60,target:'private-text',
    scripts:[{module:'activity-flow.mjs',ms:5,forcedLayoutMs:1},{module:'private-text.mjs',url:'private-text',ms:7}]}))}};
 }},()=>now);
 for(now=0;now<45000;now+=500)await probe.poll();
 const r=await probe.finish();
 assert.deepEqual(actions,Array(3).fill(['frames_begin','frames_end']).flat());
 assert.deepEqual(await probe.finish(),r);assert.equal(actions.length,6);
 assert.equal(r.frameSegments,3);assert.equal(r.frameMissingSegments,0);
 assert.equal(r.frameSampledMs,44700);assert.equal(r.frameUnobservedMs,300);assert.equal(r.frameDurationEstimated,false);
 assert.equal(r.maxFrameMs,120);assert.equal(r.frameCount,60);assert.equal(r.longTasks,3);assert.equal(r.over32ms,6);
 assert.equal(r.longFrames.length,8);assert.equal(r.longFrames[0].ms,180);
 assert.equal(r.longFrames[0].scripts[0].module,'activity-flow.mjs');
 assert.equal(JSON.stringify(r).includes('private-text'),false);
 const out=scratch(t);writeReview(out,{finished:true},{turns:[],calls:[],telemetry:{polls:1,reads:1,...r}},[]);
 assert.equal(JSON.parse(fs.readFileSync(path.join(out,'metrics.json'))).telemetry.over32ms,6);
});
test('frame probe tolerates missing segments and reports legacy duration and watchdog gaps without inventing counts',async()=>{
 let now=0,attempt=0;
 const probe=createFrameProbe({async uiAct({action}){
  if(action==='frames_begin'){if(!attempt++)throw Error('unavailable');return {ok:true};}
  return {ok:true,sample:attempt===2?null:{frameCount:10,maxFrameMs:90,longTasks:2}};
 }},()=>now);
 await probe.poll();assert.equal(probe.snapshot().frameCount,null);
 now=3000;await probe.poll();now=23000;await probe.poll();now=61000;
 const r=await probe.finish();
 assert.equal(r.frameSegments,1);assert.equal(r.frameMissingSegments,2);assert.equal(r.frameTruncatedSegments,1);
 assert.deepEqual(r.frameRanges.map(x=>[x.segment,x.from,x.to,!!x.missing]),[[1,0,0,true],[2,3000,23000,true],[3,23000,53000,false]]);
 assert.equal(r.frameSampledMs,30000);assert.equal(r.frameUnobservedMs,31000);
 assert.equal(r.over32ms,null);assert.equal(r.frameDurationEstimated,true);assert.equal(r.frameCount,10);
});
test('a missing segment never renumbers a later long frame or borrows its measurement',async()=>{
 let now=0,run=0;
 const probe=createFrameProbe({async uiAct({action}){
  if(action==='frames_begin')return {ok:true};
  if(++run===2)return null;
  return {ok:true,sample:{frameCount:4,sampleMs:19500,maxFrameMs:90,longFrames:[{ms:91}]}};
 }},()=>now);
 for(now=0;now<60000;now+=20000)await probe.poll();
 assert.equal(probe.elapsed(),60000);
 const r=await probe.finish();
 assert.deepEqual(r.longFrames.map(f=>f.segment),[1,3]);
 const at=ms=>r.frameRanges.find(w=>w.from<=ms&&ms<w.to);
 assert.equal(at(26000).missing,true);assert.equal(at(40000).segment,3);
 assert.equal(at(59999),undefined);
});
test('automatic observers release idle runs, preserve manual replay, and reset on the next live session',()=>{
 const viewer=fileURLToPath(new URL('./coding-viewer.py',import.meta.url));
 const check=`import ast,sys
tree=ast.parse(open(sys.argv[1],encoding="utf-8-sig").read())
fn=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=="follow_poll")
exec(compile(ast.Module(body=[fn],type_ignores=[]),sys.argv[1],"exec"))
assert follow_poll(True,True,False,False,100,2)==(None,100,False)
assert follow_poll(True,True,False,True,100,2)==(None,800,False)
assert follow_poll(True,True,True,False,1,None)==(1,1000,False)
assert follow_poll(True,True,True,False,60,1)==(1,1000,False)
assert follow_poll(True,True,True,False,61,1)[2]
assert follow_poll(True,True,True,True,9,1)[2]
assert not follow_poll(False,True,True,True,90,1)[2]
assert not follow_poll(True,False,True,True,90,1)[2]`;
 execFileSync(process.platform==='win32'?'python':'python3',['-B','-c',check,viewer],{windowsHide:true,timeout:15000});
});
test('observer keeps the last complete index while the Windows viewer has it open',t=>{
 const dir=scratch(t),file=path.join(dir,'frames.json'),rename=fs.renameSync;
 atom(file,'[1]');
 let count=0;
 t.mock.method(fs,'renameSync',(tmp,target)=>{
  assert.equal(fs.readFileSync(target,'utf8'),'[1]');
  if(++count<=2)throw Object.assign(Error('busy'),{code:'EPERM'});
  rename(tmp,target);
 });
 atom(file,'[1,2]');
 assert.equal(count,3);
 assert.equal(fs.readFileSync(file,'utf8'),'[1,2]');
 assert.deepEqual(fs.readdirSync(dir),['frames.json']);
});
test('unrecoverable index failures leave the previous evidence intact and clean up the temporary file',t=>{
 const dir=scratch(t),file=path.join(dir,'frames.json');
 atom(file,'[1]');
 const rename=t.mock.method(fs,'renameSync',()=>{throw Object.assign(Error('full'),{code:'ENOSPC'})});
 assert.throws(()=>atom(file,'[1,2]'),{code:'ENOSPC'});
 assert.equal(rename.mock.callCount(),1);
 assert.equal(fs.readFileSync(file,'utf8'),'[1]');
 assert.deepEqual(fs.readdirSync(dir),['frames.json']);
});
function turn(seq,worker=false){
 const input=worker?pre+brief:ask;
 return {seq,mode:'interactive',state:'completed',parsed:{model:'external-eyra-gpt',protocol:'responses',
  messages:[{role:'user',text:input},{role:'user',text:'[Progress observation] ...'}],
  toolNames:worker?['edit_file','project_map']:['project_map','toolbox']},
  receivedAt:new Date(seq*1000).toISOString(),completedAt:new Date(seq*1000+600).toISOString(),elapsedMs:600};
}
function call(t,name,args,next,data){
 const id='tool-'+t.seq;
 t.reply={tool_calls:[{id,name,arguments:args}]};
 next.parsed.lastToolResult={toolCallId:id,text:JSON.stringify({ok:true,data})};
}
test('a unique recipient and turn are required when dispatch overlaps',()=>{
 const turns=[turn(1),turn(2,true),turn(3,true)];
 assert.equal(seatFor(turns[1]),'aria');assert.equal(seatTurn(turns,'mira').seq,1);
 assert.throws(()=>seatTurn(turns,'aria'),/并发/);
 assert.equal(seatTurn(turns,'aria',2).seq,2);
 assert.equal(seatTurn(turns,'mira',2),undefined);
 assert.equal(seatFor({parsed:{toolNames:['toolbox'],messages:[]}}),'program');
});
test('unavailable and ambiguous session modes fail before launching any window',async()=>{
 for(const args of [{watch:true},{background:true},{isolated:true},{isolated:true,watch:true,background:true}]){
  await assert.rejects(codingSession({...args,output:'.'}),/隔离/);
 }
});
test('explicit project alias handles Unicode, rejects traversal, device paths, folders and links',t=>{
 const root=scratch(t);fs.mkdirSync(path.join(root,'图'));
 const file=path.join(root,'图','样件.html');fs.writeFileSync(file,'ok');
 assert.equal(projectPath(root,'@project/图/样件.html'),file);
 for(const bad of ['a','../a','@project/','@project/图','@project/图/../a','@project/C:/a','@project/图\\样件.html','@project//图','@project/图/样件.html:data'])
  assert.throws(()=>projectPath(root,bad));
 fs.linkSync(file,path.join(root,'alias'));
 assert.throws(()=>projectPath(root,'@project/alias'));
});
test('the other role cannot satisfy a missing or failed tool receipt',()=>{
 const a=turn(1),b=turn(2,true),c=turn(3);
 call(a,'project_map',{action:'board'},b,{ok:true});
 assert.equal(pairReceipts([a,b])[0].ok,false);
 c.parsed.lastToolResult={...b.parsed.lastToolResult,text:'{"ok":false,"error":"bad_path"}'};
 const pair=pairReceipts([a,b,c])[0];
 assert.equal(pair.ok,false);assert.equal(pair.received,3);assert.equal(pair.returnMs,1400);
 c.reply=a.reply;
 assert.throws(()=>pairReceipts([a,b,c]),/重复/);
});
test('board evidence reads the program overlay, independently of the Home chat',()=>{
 const b=summarizeBoard({connected:false},{expanded:true,codeDesk:{seats:2,portraits:2,standby:true,observer:true,folded:true}});
 assert.equal(b.expanded,false);assert.equal(b.portraits,2);
 assert.equal(summarizeBoard(null,{expanded:false}).expanded,undefined);
});
test('layout evidence is optional and limited to per-seat counts and flags',()=>{
 const lane={rows:7,visible:2,scrollable:true,belowAvatar:true,locatable:5};
 const layout={workspace:{...lane,path:'secret'},executor:{...lane,visible:Infinity,scrollable:'true',locatable:-1},
  overlaps:1,dependencies:4,html:'hidden'};
 assert.deepEqual(summarizeBoard(null,{codeDesk:{layout}}).layout,{
  workspace:lane,executor:{...lane,visible:0,scrollable:false,locatable:0},overlaps:1,dependencies:4});
 assert.equal('layout' in summarizeBoard(null,{codeDesk:{receipts:7}}),false);
});
function complete(){
 const [a,b,c,d,e,f]=[turn(1),turn(2,true),turn(3),turn(4,true),turn(5),turn(6)];
 const info={project_id:project,request_id:'job',generation:2};
 call(a,'toolbox',{name:'link',action:'call',arguments:{action:'dispatch',brief,...info}},c,
  {...info,accepted:true,program:'executor'});
 const ref={path:'index.html',line:3,receipt:'r1',sha256:'after',reference:'map1-ref'};
 call(b,'edit_file',{path:'index.html'},d,{ok:true,project_map:ref});
 call(c,'toolbox',{name:'link',action:'call',arguments:{action:'task_result',...info}},e,
  {...info,state:'completed',result:'改好了',edits:[ref]});
 d.reply={text:'改好了'};
 call(e,'project_map',{action:'verify',path:'index.html',reference:ref.reference},f,{verified:true,project,path:ref.path,source:{sha256:'after'},reference:ref.reference});
 f.reply={text:'已复核'};
 const turns=[a,b,c,d,e,f];
 const ui={visible:true,seats:2,portraits:2,expanded:false};
 const mapped={...ui,connected:true,mapped:true,drawnFiles:6,receipts:3};
 return {turns,event:{calls:pairReceipts(turns)},id:'w',firstId:'w',project,unchanged:true,target:'index.html',before:'before',after:'after',
  frames:[{board:{...ui,connected:false,standby:true,drawnFiles:0}},{board:mapped,pending:2},{board:mapped,pending:0,turns:6}],
  board:{connected:true,files:6,links:3,focus:'index.html',steps:[
   {role:'executor',action:'edit_file',path:'index.html',line:3,receipt:'r1',before:'before',after:'after'},
   {role:'workspace',action:'note',path:'index.html'}]},
  session:{agent:{id:'w',state:'completed',generation:1},messages:[{text:ask},{text:'已复核',state:'completed'}]}};
}
test('proof tracks dispatch and child input, receipt, edit, review, answer and painted frames',()=>{
 const x=complete();const proof=checkSession(x);
 assert.ok(Object.values(proof).every(Boolean),JSON.stringify(proof));
 x.turns[1].parsed.messages[0].text=pre+'上个任务';
 assert.equal(checkSession(x).assignment,false);
 x.turns[3].reply.text='另一个回信';
 assert.equal(checkSession(x).handoff,false);
 x.frames[0].board.portraits=1;
 assert.equal(checkSession(x).idlePair,false);
 x.frames[1].board.expanded=true;
 assert.equal(checkSession(x).folded,false);
 x.board.steps[0].path='other.html';x.firstId='old';
 assert.equal(checkSession(x).edit,false);assert.equal(checkSession(x).returned,false);
 assert.equal(checkSession({...x,frames:[]}).lastFrame,false);
});
test('handoff proof requires matching edit, line, receipt, version and independent verification',()=>{
 for(const [i,update] of [[3,d=>d.project_map.receipt='older'],[4,d=>d.edits[0].line++],
  [4,d=>d.edits[0].reference='stale'],[4,d=>d.edits[0].sha256='before'],[4,d=>d.edits.push(d.edits[0])],
  [5,d=>d.project='other'],[5,d=>d.stale=true],[5,d=>d.verified=false],[5,d=>d.source.sha256='before']]){
  const x=complete(),result=x.turns[i].parsed.lastToolResult,data=JSON.parse(result.text);
  update(data.data);
  result.text=JSON.stringify(data);
  x.event.calls=pairReceipts(x.turns);
  assert.equal(checkSession(x)[i===3?'editReceipt':'verifiedHandoff'],false);
  if(data.data.stale||data.data.verified===false)assert.equal(x.event.calls.at(-1).ok,false);
 }
});
test('read-only source handoffs require the same version, reference and actual Mira verification',()=>{
 const x=complete(),ref={path:'source.ts',sha256:'xyz',reference:'map1-123'};
 for(const t of x.turns)t.seq*=10;
 const [,edit,,,received,final]=x.turns;
 const read=turn(11,true),verify=turn(12,true),check=turn(55);
 const result={project,path:ref.path,source:{sha256:ref.sha256},reference:ref.reference,verified:true};
 call(read,'read_file',{path:ref.path},verify,{project_map:ref});
 call(verify,'project_map',{action:'verify',operation:'brief',path:ref.path},edit,result);
 check.parsed.lastToolResult=final.parsed.lastToolResult;
 call(check,'project_map',{action:'verify',operation:'brief',path:ref.path},final,result);
 x.turns.push(read,verify,check);x.turns.sort((a,b)=>a.seq-b.seq);
 x.frames.at(-1).turns=x.turns.length;
 x.event.calls=pairReceipts(x.turns);
 const handoff=received.parsed.lastToolResult,data=JSON.parse(handoff.text);
 assert.equal(checkSession(x).verifiedSources,false);
 data.data.sources=[ref];handoff.text=JSON.stringify(data);
 assert.equal(checkSession(x).verifiedSources,true);
 const brief=x.event.calls.filter(c=>c.brief);
 assert.equal(brief.length,2);
 assert.equal(brief[0].verifyBytes,Buffer.byteLength(JSON.stringify(result)));
 assert.ok(!JSON.stringify(brief).includes('map1-123'));
 data.data.sources[0].sha256='previous';handoff.text=JSON.stringify(data);
 assert.equal(checkSession(x).verifiedSources,false);
});
test('report exposes bounded audit fields and prefix estimates, excludes request and reply bodies',t=>{
 const {turns,event}=complete(),out=scratch(t);
 turns[2].audit={cache:{comparedToTurnId:'x',sharedPrefixChars:360,estimatedCachedTokens:100},checks:{
  historyPrefixStable:true,toolSchemaStable:true,systemPrefixStable:true},issues:[]};
 turns[2].parsed.estimatedPromptTokens=130;
 event.turns=turns.map(t=>describeTurn(t,seatFor(t)));
 const report=metrics(event);
 assert.equal(report.roles[0].stable,1);assert.equal(report.roles[0].promptTokens,130);
 assert.equal(report.roles[1].comparisons,0);assert.equal(report.serverCacheHitRate,null);assert.equal(report.handoffMs,2000);
 writeReview(out,{build:'</script><script>bad()</script>'},event,[]);
 const html=fs.readFileSync(path.join(out,'观察.html'),'utf8');
 for(const raw of [ask,brief,'改好了','<script>bad()'])assert.equal(html.includes(raw),false);
 assert.equal(JSON.parse(fs.readFileSync(path.join(out,'metrics.json'))).serverCacheHitRate,null);
});
test('local accounting includes both cold starts and excludes overlapping tool and reasoning subtotals',t=>{
 const {turns,event}=complete();
 for(const a of turns){
  a.reply.usage={prompt_tokens:200,completion_tokens:80,reasoning_tokens:5,total_tokens:280};
  a.reply.reasoning='private-reasoning';
  a.parsed.estimatedPromptTokens=200;
 }
 turns[2].audit={cache:{comparedToTurnId:'prior',estimatedCachedTokens:120},checks:{
  historyPrefixStable:true,toolSchemaStable:true,systemPrefixStable:true}};
 turns[1].reply.tool_calls[0].arguments.path='private-argument';
 event.turns=turns.map(t=>describeTurn(t,seatFor(t)));
 const r=metrics(event);
 assert.equal(r.inputTokens,1200);assert.equal(r.outputTokens,480);
 assert.equal(r.reasoningTokens,30);assert.equal(r.totalTokens,1680);
 assert.equal(r.roles[0].inputTokens,800);assert.equal(r.roles[1].inputTokens,400);
 assert.equal(r.comparableInputTokens,200);assert.equal(r.comparablePrefixShare,.6);
 assert.equal(r.allPrefixShare,.1);assert.equal(r.nonPrefixTokens,1080);
 assert.equal(r.wallMs,5600);assert.equal(r.waitForResultMs.sum,1400);
 assert.equal(r.handoffMs,2000);assert.equal(r.toolReturnMs.samples,3);
 assert.ok(r.toolCallTokens>0&&r.toolReceiptTokens>0);
 assert.equal(r.toolPayloadTokens,r.toolCallTokens+r.toolReceiptTokens);
 assert.deepEqual(metrics({turns:event.turns.concat(event.turns),calls:event.calls.concat(event.calls)}),r);
 const out=scratch(t);writeReview(out,{},event,[]);
 const html=fs.readFileSync(path.join(out,'观察.html'),'utf8');
 for(const key of ['private-reasoning','private-argument','改好了',brief])assert.ok(!html.includes(key));
 assert.doesNotThrow(()=>new Script(html.split('<script>')[1].split('</script>')[0]));
});
test('old records do not invent output or a server cache hit, pending requests are not billed twice',()=>{
 const old={seq:2,seat:'mira',state:'completed',prompt:65,cache:null,at:new Date().toISOString()};
 const r=metrics({turns:[old,{...old,seq:3,state:'pending'}],calls:[]});
 assert.equal(r.partialHistory,true);assert.equal(r.completed,1);assert.equal(r.inputTokens,65);
 assert.equal(r.outputSamples,0);assert.equal(r.comparablePrefixShare,null);
 for(const key of ['outputTokens','reasoningTokens','totalTokens','wallMs','serverCacheHitRate'])assert.equal(r[key],null);
});
test('failed returns, retries and overlapping result waits use separate counters',()=>{
 const {turns,event}=complete();
 event.turns=turns.map(t=>describeTurn(t,seatFor(t)));
 const first={seq:1,seat:'mira',action:'verify',tool:'project_map',call:'f',received:3,returnMs:150,ok:false};
 event.calls.push(first,{...first,seq:3,action:'task_result',call:'g',received:5,returnMs:420,ok:true});
 const r=metrics(event);
 assert.equal(r.failures,1);assert.equal(r.repeatedAfterFailure,1);assert.equal(r.recovered,1);
 assert.equal(r.roles[0].retryReturnMs.sum,400);assert.equal(r.roles[1].repeatedAfterFailure,0);
 assert.equal(r.waitForResultMs.sum,1820);assert.equal(r.waitForResultMs.max,1400);
 event.calls.push({...first,seq:4,action:'dispatch',call:'h',ok:true,received:5});
 assert.equal(metrics(event).handoffMs,null);
});
test('canvas metrics distinguish folded map geometry, occluded frames, empty lanes and unknown legacy data',()=>{
 const lane={rows:4,visible:2,locatable:3,belowAvatar:true,scrollable:true};
 const empty={rows:0,visible:0,locatable:0,belowAvatar:false,scrollable:false};
 const layout={workspace:lane,executor:lane,overlaps:0,dependencies:3};
 const misplaced={...layout,executor:{...lane,belowAvatar:false},overlaps:2,dependencies:4};
 const frame=(layout,patch={})=>({board:{visible:true,mapped:true,expanded:false,layout,...patch}});
 const event={turns:[],calls:[]};
 assert.equal(metrics(event,[frame(undefined),frame({workspace:lane})]).canvas,null);
 const reviewed=frame({...layout,ready:true,checkedFiles:2,focusRows:1,ranges:2});
 const result=metrics(event,[reviewed,frame(layout),frame(reviewed.board.layout,{expanded:true})]).canvas;
 assert.equal(result.reviewFrames,1);assert.equal(result.focusFrames,1);assert.equal(result.rangeFrames,1);
 assert.equal(result.readyFrames,1);assert.equal(result.maxCheckedFiles,2);
 const covered=frame(misplaced,{expanded:true});
 assert.equal(metrics(event,[covered]).canvas.overlapFrames,null);
 const rows=[frame(layout),frame(misplaced),frame({...layout,workspace:empty}),covered,frame(undefined),
  frame(misplaced,{mapped:false}),frame(misplaced,{visible:false}),frame(misplaced,{expanded:undefined})];
 assert.deepEqual(metrics(event,rows).canvas,{foldedMappedFrames:4,measuredFoldedFrames:3,expandedMappedFrames:1,
  bothLanesFrames:2,misalignedFrames:1,overlapFrames:1,scrollableFrames:3,maxDependencies:4});
});
test('review follows actual receipt order across seats, omits payloads and never counts conversations as visible maps',t=>{
 const out=scratch(t),lane={rows:3,visible:2,locatable:2,belowAvatar:true,scrollable:true,path:'private-name'};
 const board={visible:true,mapped:true,connected:true,expanded:false,focus:'private-name',
  layout:{workspace:lane,executor:lane,overlaps:0,dependencies:3,body:'private-name'}};
 const shot=(seq,board)=>({file:seq+'.png',ms:seq*100,pending:1,turns:seq,board,label:'private-name'});
 const frames=[shot(6,board),shot(7,{...board,expanded:true}),shot(8,{...board,layout:undefined})];
 const calls=[{seq:2,received:7,action:'task_result',seat:'mira',ok:true},
  {seq:4,received:6,action:'verify',seat:'aria',ok:true},{seq:5,received:null,action:'open',seat:'aria'}];
 writeReview(out,{finished:true},{turns:[],calls},frames);
 const html=fs.readFileSync(path.join(out,'观察.html'),'utf8');
 assert.equal(html.includes('private-name'),false);
 const result=JSON.parse(fs.readFileSync(path.join(out,'metrics.json'),'utf8'));
 assert.equal(result.canvas.measuredFoldedFrames,1);
 const nodes=new Map();
 const element=()=>({children:[],append(child){this.children.push(child)},replaceChildren(){this.children=[]},offsetTop:0,classList:{toggle(){}}});
 const document={createElement:element,addEventListener(){},getElementById(id){
  if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);
 }};
 new Script(html.split('<script>')[1].split('</script>')[0]).runInNewContext({document,clearInterval(){}});
 const get=id=>document.getElementById(id);
 assert.match(get('description').textContent,/Aria · 校验版本/);
 assert.match(get('geometry').children[0].children[1].textContent,/2 \/ 3.*可定位 2.*可滚动/);
 get('next').onclick();
 assert.match(get('description').textContent,/Mira · 取回结果/);
 assert.match(get('geometry').children[0].textContent,/未扣除对话遮挡/);
 get('next').onclick();
 assert.match(get('geometry').children[0].textContent,/没有布局记录/);
});
