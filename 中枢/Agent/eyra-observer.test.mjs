import test from 'node:test';
import assert from 'node:assert/strict';
import {measure,checkAction} from './eyra-observer.mjs';
import {matchesHomeInput,turnOwnsMarker} from './program-driver.mjs';

const turn=(...texts)=>({parsed:{messages:texts.map(text=>({text,role:'user'}))}});
test('home input matches the whole latest user row, excluding structured observations only',()=>{
  const task='查一下第 30 版的记录';
  assert(matchesHomeInput(turn(task,'[Aieyra runtime context]\nsection: clock\n{}'),task));
  assert(!matchesHomeInput(turn(task,'新的请求'),task));
  assert(!matchesHomeInput(turn('摘录 '+task),task));
  assert(!matchesHomeInput(turn(task+' 后补'),task));
  assert(!matchesHomeInput({parsed:{messages:[{role:'tool',text:task}]}},task));
  assert(turnOwnsMarker(turn('probe-a '+task),'probe-a','core'));
  assert(!turnOwnsMarker(turn('probe-a '+task,'新问题'),'probe-a','core'));
});
test('only offered read operations on the local sample are permitted',()=>{
  const tools=['glob_files','grep_search','read_file','edit_file'];
  const call=(name,args)=>checkAction({name,arguments:args},tools,'样本.md');
  call('read_file',{path:'样本.md',start_line:2});
  call('glob_files',{pattern:'**/*.md'});
  call('grep_search',{query:'128K',path:'.'});
  for(const [name,args] of [['read_file',{path:'../样本.md'}],['glob_files',{pattern:'../*'}],
    ['edit_file',{path:'样本.md'}],['read_file',{path:'样本.md',other:1}],['glob_files',{path:'C:/',pattern:'*'}]])
    assert.throws(()=>call(name,args));
  assert.throws(()=>checkAction({name:'read_file',arguments:{path:'样本.md'}},[],'样本.md'));
});
test('shared characters and gateway estimates cannot turn into provider hits',()=>{
  const row={seq:2,messages:[{role:'user',text:'sensitive'}],sections:[{name:'clock',index:0}],
    checks:{},tools:[{name:'private'}],warnings:[],cache:{comparedToTurnId:'a',estimatedCachedTokens:500,sharedPrefixChars:60,currentBlobChars:120}};
  const metric=measure(row);
  assert.equal(metric.cache.providerHit,null);
  assert.equal(metric.cache.prefixFraction,.5);
  assert.doesNotMatch(JSON.stringify(metric),/sensitive|private|estimatedCachedTokens/);
  assert.equal(measure({...row,cache:{currentBlobChars:60,comparedToTurnId:null}}).cache.prefixFraction,null);
});
test('incremental packets reproduce the exact next turn even when the transient tail moves',async()=>{
  const {stepPacket}=await import('./eyra-observer.mjs');
  const first={turn:'a',instructions:'context',tools:[{name:'tool'}],messages:[{role:'user',text:'task'},{role:'user',text:'old status'}]};
  const next={...first,turn:'b',messages:[first.messages[0],{role:'assistant',text:'checking'},{role:'tool',text:'file'},{role:'user',text:'new status'}]};
  const packet=stepPacket(first,next);
  assert.equal(packet.base,first.turn);
  assert.equal(packet.keep,1);
  assert.deepEqual([...first.messages.slice(0,packet.keep),...packet.messages],next.messages);
  assert.equal(stepPacket(null,next),next);
  for(const changed of [{instructions:'new'},{tools:[]},{model:'new'},{allowed:[]},{messages:[]}]){
    const current={...next,...changed};
    assert.equal(stepPacket(first,current),current);
  }
});

test('matched progress text before a Responses call can move the temporary observation without masking edits',async t=>{
  const {BrainGateway}=await import('./brain-gateway.mjs');
  const tool={id:'call_a',name:'read_file',arguments:{path:'log.txt'}};
  let scope=0;
  const gateway=new BrainGateway({mode:'auto',auditScope:()=>scope,
    autoHandler:()=>({text:'正在核对',tool_calls:[tool]})});
  const state=await gateway.start();
  t.after(()=>gateway.stop());
  const request=async input=>{
    const r=await fetch(state.origin+'/v1/responses',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({input,model:'external-eyra-gpt',store:false})});
    assert.equal(r.status,200);await r.json();
    return gateway.turns.at(-1).audit;
  };
  const user={role:'user',content:'check'},line={role:'assistant',content:'正在核对'};
  const call={type:'function_call',name:tool.name,call_id:tool.id,arguments:JSON.stringify(tool.arguments)};
  const result={type:'function_call_output',call_id:tool.id,output:'ok'};
  const runtime={role:'user',content:'[Aieyra runtime context]\nsection: aieyra_situation\n{}'};
  for(const [change,expected] of [
    [{},true],[{0:{...user,content:'edited'}},false],[{1:{...line,content:'different'}},false],
    [{2:{...call,name:'other'}},false],[{2:{...call,arguments:'{}'}},false],
    [{2:{...call,call_id:'new'},3:{...result,call_id:'new'}},false],[{3:{...result,call_id:'new'}},false]
  ]){
    scope++;await request([user,runtime]);
    const a=await request(Object.assign([user,line,call,result,runtime],change));
    assert.equal(a.checks.historyPrefixStable,expected,'case '+scope);
    assert(a.cache.sharedPrefixChars<a.cache.currentBlobChars);
  }
});

test('automatic relay binds a ready turn, limits the envelope and clears temporary files',async t=>{
  const {awaitDecision}=await import('./eyra-observer.mjs');
  const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'eyra-pair-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const id='turn_0001_a03bc1',here=name=>path.join(dir,name);
  const reply=body=>{
    const pending=awaitDecision(dir,id,Math.round(performance.now()),undefined,{poll:5});
    assert.equal(JSON.parse(fs.readFileSync(here('ready.json'),'utf8')).turn,id);
    fs.writeFileSync(here('seen-'+id),'');
    fs.writeFileSync(here('reply-'+id+'.json'),JSON.stringify(body));
    return pending;
  };
  const tool={name:'read_file',arguments:{path:'a.md'}};
  const result=await reply({turn:id,text:'查一下。',tool,op:'user',role:'other'});
  assert.deepEqual(result.cmd,{op:'reply',turn:id,text:'查一下。',tool});
  assert.ok(result.handoff.pickupMs>=0);
  assert.deepEqual(fs.readdirSync(dir),[]);
  await assert.rejects(reply({turn:'old',text:'错轮'}));
  await assert.rejects(reply({turn:id,text:'a'.repeat(501)}));
  await assert.rejects(reply({turn:id,text:'x',data:'x'.repeat(16384)}));
  await assert.rejects(awaitDecision(dir,'../t',0));
  const cancel=new AbortController();
  const waiting=awaitDecision(dir,id,Math.round(performance.now()),cancel.signal);
  cancel.abort();
  await assert.rejects(waiting);
  await assert.rejects(awaitDecision(dir,id,Math.round(performance.now()),undefined,{limit:5,poll:5}));
  assert.deepEqual(fs.readdirSync(dir),[]);
});
test('summaries separate relay from tools and never infer a cache hit from handoff bytes',async()=>{
  const {summarize,stepPacket}=await import('./eyra-observer.mjs');
  const row=summarize({events:[{firstMs:10},{roundTripMs:12,insideAndRelayMs:80,handoff:{pickupMs:34}},{insideAndRelayMs:20,visibleMs:15}],
    requests:[{delivery:{fullBytes:100,stepBytes:100}},{delivery:{fullBytes:200,stepBytes:50}}],
    frames:[{name:'01-home.png'},{name:'02-tool.png',toolCards:{visible:2}}]});
  assert.equal(row.sampledMs,137);
  assert.equal(row.timed.insideAndRelayMs,100);
  assert.equal(row.deliveries.savedFraction,.5);
  assert.equal(row.providerHit,null);
  assert.deepEqual(row.toolRows,[2]);
  const prev={messages:[{text:'old'}]},next={...prev,project:{root:'.'}};
  assert.equal(stepPacket(prev,next),next);
});

test('the Windows receiver returns the next tool packet and confirms the displayed answer', {skip:process.platform!=='win32',timeout:22000}, async t=>{
  const {awaitDecision}=await import('./eyra-observer.mjs');
  const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
  const {promisify}=await import('node:util'),{execFile}=await import('node:child_process');
  const {fileURLToPath}=await import('node:url');
  const client=fileURLToPath(new URL('../../核心/OS/AIDEBUG/ui-probe/eyra-take.ps1',import.meta.url));
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'eyra-receive-')),here=f=>path.join(dir,f);
  const ctl=new AbortController();
  t.after(()=>{ctl.abort();fs.rmSync(dir,{recursive:true,force:true})});
  const receive=(...args)=>promisify(execFile)('pwsh',['-NoLogo','-NoProfile','-NonInteractive','-File',client,'-Directory',dir,...args],{windowsHide:true,timeout:8000});
  const id1='turn_0001_a001ef',id2='turn_0002_f00001';
  const offer=turn=>{
    fs.writeFileSync(here('step.json'),JSON.stringify({turn}));
    return awaitDecision(dir,turn,Math.round(performance.now()),ctl.signal,{limit:9000,poll:12});
  };
  const first=offer(id1);
  assert.equal(JSON.parse((await receive()).stdout).turn,id1);
  const call={name:'read_file',arguments:{path:'EI-01.txt'}};
  const next=receive('-Turn',id1,'-Text','先查记录','-ToolJson',JSON.stringify(call),'-Next');
  const decision=await first;
  assert.deepEqual(decision.cmd.tool,call);
  assert.equal(decision.cmd.text,'先查记录');
  const second=offer(id2);
  assert.equal(JSON.parse((await next).stdout).turn,id2);
  const done=receive('-Turn',id2,'-Text','已核实');
  assert.equal((await second).cmd.text,'已核实');
  const ack={type:'answer',sameSession:true,visible:true,visibleMs:327};
  fs.writeFileSync(here('observation.json'),JSON.stringify({events:[{type:'user'},{type:'tool'},ack]}));
  assert.deepEqual(JSON.parse((await done).stdout),{...ack,visibilityScope:'isolated-dom',dailyConfirmed:false});
  assert.deepEqual(fs.readdirSync(dir).sort(),['observation.json','step.json']);
});
