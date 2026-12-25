// Explicit opt-in verification: starts one private desktop with a local scripted gateway.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {launchIsolatedShell} from './sandbox-runner.mjs';
import {BrainGatewayClient} from './brain-gateway.mjs';

async function until(read,reason,ms=10000){
 const end=Date.now()+ms;
 do{
  const result=await read();
  if(result)return result;
  await new Promise(resolve=>setTimeout(resolve,100));
 }while(Date.now()<end);
 throw Error(reason);
}

test('desktop cockpit · dock, detach, private steps, workspace queries, GPT and Gemini protocol receipts',{timeout:150000},async t=>{
 const shell=await launchIsolatedShell({realisticModels:true,timeoutSeconds:170});
 t.after(()=>shell.close());
 const {desktop:d,core}=shell;
 assert.ok(d.online);
 const rpc=await core.describe();
 assert.ok(rpc.actions.includes('workspace.turn_usage'));
 for(const id of rpc.actions.filter(a=>a.startsWith('workspace.')))assert.equal(rpc.schemas[id].type,'object');
 const desc=await d.describe();
 assert.equal(desc.schema,'aieyra.desktop-dock.describe/1');
 assert.equal(desc.write_actions_enabled,true);
 for(const id of ['state','ui_observe','ui_walk','program_check','program_capture','module_action','ui_act','hub_query'])assert.ok(desc.handlers[id]);
 assert.ok(desc.modules.some(m=>m.id==='hub'&&m.aliases.includes('center')));
 assert.deepEqual(shell.binding.profiles.slice(0,4).map(row=>row.model),['gpt-6.3-astra','gpt-5.4','gemini-3.1-pro','gemini-3-pro']);
 await assert.rejects(d.uiWalk({}),/inventory/);
 await assert.rejects(d.programCheck({module:'center'}),/surface.*health/);
 const act=async(action,args={})=>{
  try{return await d.uiAct({action,...args});}catch(error){throw Error([action,args.module||args.key||args.nodeId||'',error.message].join(' '));}
 };
 const navigate=module=>act('navigate',{module});
 const surface=(module='hub')=>d.programCheck({module,operation:'surface'});
 const inspect=(action,args={})=>d.hubQuery({action,...args}).then(r=>r.data);
 const health=()=>d.programCheck({module:'center',operation:'health'});
 const open=action=>d.moduleAction({module:'hub',action});
 await until(async()=> (await d.uiObserve()).surfaces.some(s=>s.visible&&s.view==='home'&&!s.shellPending),'home loading');
 await assert.rejects(d.programCapture('hub'),/打开目标程序/);
 const initial=await open('open'),home=initial.modules.home.web_contents_id;
 assert.equal(initial.modules.hub.web_contents_id,home);
 assert.equal((await open('open')).modules.hub.docked,true);
 for(const detached of [false,true]){
  if(detached)await open('detach');
  const row=(await d.state()).modules.hub;
  assert.ok(row.visible&&row.web_contents_id);
  assert.equal(row.detached,detached);assert.equal(row.docked,!detached);
  for(const module of ['hub','center']){
   const board=await surface(module);
   assert.ok(board.ok&&board.visibleNodes>10&&board.visibleRegions>1&&board.zoom>0&&board.viewport.width>0);
   assert.equal(board.contents_id,row.web_contents_id);
   const capture=await d.programCapture(module);
   assert.equal(capture.module,'hub');assert.equal(capture.docked,!detached);
   assert.equal(capture.contents_id,board.contents_id);
   const png=Buffer.from(capture.png,'base64');
   assert.ok(png.length>30000);assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  }
 }
 const focus=await act('hub_search',{query:'core.provider'});
 assert.equal(focus.selected,'core.provider');assert.ok(focus.detailCard.text);
 const traced=await act('hub_trace',{nodeId:'core.provider'});
 assert.equal(traced.mode,'trace');assert.ok(traced.trace.includes('core.provider'));
 assert.equal((await act('hub_reset')).mode,'overview');
 await open('dock');
 await assert.rejects(d.programCapture('center'),/打开目标程序/);
 const status=await health();
 for(const key of ['observedChecks','passed','failed','expired','unknown','incidents'])assert.ok(Number.isInteger(status.situation[key]));
 assert.equal(status.build.aligned,false);
 assert.ok(status.items.some(n=>n.id==='hub.agent-bridge'));
 t.diagnostic('Both docked and detached PNG owners verified. '+status.items.length+' registered nodes.');
 await assert.rejects(act('click',{point:[-1,0]}));
 await assert.rejects(act('type',{selector:'#hub-doc-editor',text:'blocked'}));
 await assert.rejects(act('click',{selector:'body *'}));
 await assert.rejects(act('type',{text:'a'.repeat(4097)}));
 for(const module of ['contacts','home','settings','browser','link','home'])assert.ok((await navigate(module)).surfaces.some(row=>row.visible));
 await act('click',{key:'#dock-hub'});
 assert.equal((await surface()).mode,'overview');
 await act('click',{key:'#dock-hub'});
 await assert.rejects(d.programCapture('hub'),/打开目标程序/);
 await act('click',{key:'#dock-hub'});
 assert.equal((await surface()).mode,'overview');
 const id='core.provider';
 assert.ok((await inspect('find',{query:id})).some(row=>row.id===id&&row.source.line>0));
 const record=await inspect('module',{nodeId:id});
 assert.ok(record.dependencies.length&&record.documents.length);
 const context=await inspect('context',{targets:[id]});
 assert.equal(context.schema,'aieyra.hub.context/1');
 assert.ok(context.scope.nodes.some(row=>row.id===id));
 for(const action of ['trace','impact']){
  const data=await inspect(action,{nodeId:id});
  assert.ok(data.goPackage.id&&data.upstream.length&&data.downstream.length);
 }
 assert.ok((await inspect('city',{query:'token.glass'})).rows.some(row=>row.type==='元件'));
 t.diagnostic('All six navigation targets and six engineering queries passed.');
 await navigate('home');
 await act('collapse_chat');
 await act('expand_chat');
 const client=new BrainGatewayClient(shell.gatewayState);
 for(const protocol of ['responses','google_generate']){
  if(protocol==='google_generate')await shell.switchProtocol(protocol);
  const marker='联调完成 '+protocol;
  if(protocol==='responses'){
   const input=await act('type',{selector:'#message',text:'请做一项只读检查并回复。',submit:true});
   assert.ok(input.submitted);
  }else await core.send('请再核对一次。',{requestId:'hub-probe-gemini'});
  const next=async()=>{
   const result=await client.waitTurn({timeoutMs:16000,protocol});
   assert.ok(result.turn,'missing '+protocol+' turn');
   assert.equal(result.turn.audit.checks.headersClean,true);
   assert.equal(result.turn.audit.checks.schemaClean,true);
   return result.turn;
  };
  const first=await next();
  const tool=first.parsed.toolNames.includes('glob_files')?{name:'glob_files',arguments:{pattern:'*'}}:{name:'dynamic_prompt',arguments:{action:'list'}};
  await client.replyTurn(first.id,{tool_calls:[{...tool,id:'call_board_'+protocol,thought_signature:'local_fixture'}]});
  const second=await next();
  assert.ok(second.parsed.lastToolResult);
  assert.equal(second.audit.checks.systemPrefixStable,true);
  assert.equal(second.audit.checks.toolSchemaStable,true);
  if(protocol==='google_generate'){
   await navigate('hub');
   const card=await act('hub_select',{nodeId:id});
   assert.equal(card.selected,id);
  }
  await client.replyTurn(second.id,{text:marker,usage:{prompt_tokens:10000,cached_tokens:3400}});
  if(protocol==='google_generate'){
   const fresh=await until(async()=>{
    const view=await surface();
    return view.telemetry?.latest?.seq===second.seq&&view;
   },'board did not update while open');
   assert.equal(fresh.selected,id);assert.equal(fresh.telemetry.cachePercent,34);
   await act('hub_reset');await navigate('home');await act('expand_chat');
   t.diagnostic('Live refresh retained the current detail card.');
  }
  await until(async()=> (await core.snapshot()).messages?.some(row=>row.text?.includes(marker)&&row.state==='completed'),'Core reply not committed');
  const chat=await until(async()=>{
   const current=await act('read_dom');
   return current.latestReply?.includes(marker)&&current.messageCount>=2&&current;
  },'latest reply and preceding message not rendered together');
  assert.ok(chat.messageCount>=2);
  const bill=await core.turnUsage();
  const row=bill.turns.at(-1);
  assert.ok(row.cache_prefix);assert.equal(row.input_tokens,10000);assert.equal(row.cached_tokens,3400);
  // The reply, the journal file and a newly reopened board refresh independently.
  // Require this exact tool response on both surfaces, even under renderer load.
  const signal=await until(async()=>{
   const {telemetry}=await health();
   return telemetry?.latest?.seq===second.seq&&telemetry;
  },'health did not receive '+protocol+' attempt '+second.seq);
  assert.equal(signal.latest.protocol,protocol);
  assert.equal(signal.byProtocol[protocol].turns,2);
  assert.equal(signal.byProtocol[protocol].stable,1);
  assert.equal(signal.cachePercent,34);
  assert.equal(signal.state,'pass');
  assert.ok(!JSON.stringify(signal).includes(marker));
  await navigate('hub');
  const opened=await act('hub_select',{nodeId:id});
  assert.equal(opened.selected,id);
  const view=await until(async()=>{
   const current=await surface();
   return current.telemetry?.latest?.seq===signal.latest.seq&&current;
  },'reopened board did not receive '+protocol+' attempt '+second.seq);
  assert.equal(view.selected,id);
  assert.ok(view.detailCard.text);assert.equal(view.telemetry.latest.seq,signal.latest.seq);
  assert.equal((await inspect('module',{nodeId:id})).telemetry.state,'pass');
  t.diagnostic(signal.summary+' · ledger '+bill.total+' · rendered '+chat.messageCount);
  await act('hub_reset');await navigate('home');
 }
 assert.deepEqual((await act('console_errors')).errors,[]);
});

test('Gemini stream errors and automatic retries update the same board card without a false cache reading',{timeout:75000},async t=>{
 const shell=await launchIsolatedShell({realisticModels:true,activateProtocol:'google_generate',timeoutSeconds:95});
 t.after(()=>shell.close());
 const d=shell.desktop,client=new BrainGatewayClient(shell.gatewayState);
 const surface=()=>d.programCheck({module:'hub',operation:'surface'});
 const waitForResult=seq=>until(async()=>{
  const card=await surface();
  if(card.telemetry?.latest?.seq!==seq)return false;
  assert.equal(card.selected,'core.provider');
  return card.telemetry;
 },'missing telemetry for attempt '+seq);
 const attempt=async()=>{
  const {turn}=await client.waitTurn({protocol:'google_generate',timeoutMs:12000});
  assert.ok(turn,'expected an automatic Gemini request');
  return turn;
 };
 await until(async()=> (await d.uiObserve()).surfaces.some(s=>s.visible&&s.view==='home'&&!s.shellPending),'home loading');
 await d.uiAct({action:'navigate',module:'hub'});
 await d.uiAct({action:'hub_select',nodeId:'core.provider'});
 await shell.core.send('请简短确认联调。',{requestId:'hub-stream-recovery'});
 const first=await attempt();
 await client.replyTurn(first.id,{fault:{status:503,sse:true}});
 const fault=await waitForResult(first.seq);
 assert.equal(fault.state,'fail');
 assert.equal(fault.cachePercent,null);
 assert.match(fault.summary,/流内错误 503/);
 assert.doesNotMatch(fault.summary,/缓存|HTTP/);
 const second=await attempt();
 await client.replyTurn(second.id,{text:'联调通过。',usage:{prompt_tokens:10000,cached_tokens:3400}});
 const recovered=await waitForResult(second.seq);
 assert.equal(recovered.state,'pass');
 assert.equal(recovered.cachePercent,34);
 assert.equal(recovered.latest.estimated,false);
 assert.deepEqual(recovered.retries.map(row=>row.status),[503]);
 assert.match(recovered.summary,/近期 503 共 1 次/);
 t.diagnostic(fault.summary+' → '+recovered.summary);
});
