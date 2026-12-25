'use strict';
// AI-CHAIN: contacts.session -> eyra.chat-column | 工作状态、字形与回执生命周期回归 | eyra | eyra.chat,eyra.tools
const test=require('node:test');
const assert=require('node:assert/strict');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

test('explicit terminal status supersedes stale children, active calls preserve priority',async()=>{
 const {chatStatus,statusLine}=await import('../ui/chat-status.mjs');
 const activities=[{state:'running',brief:'不对外展示',hidden:true},{state:'in_flight',brief:'同步资源'}];
 assert.equal(chatStatus({state:'completed',activities}),'已完成');
 assert.equal(chatStatus({state:'idle',active:false,activities}),'');
 assert.equal(chatStatus({state:'running',activities}),'同步资源');
 activities.push({state:'waiting_user',brief:'暂停'});
 assert.equal(chatStatus({state:'running',activities}),'等待你的回复，另有 1 项操作');
 assert.equal(chatStatus({state:'persistence_failed',activities}),'我们遇到了问题');
 assert.equal(statusLine(' \n '+'a'.repeat(119)+'🌐后续'),'a'.repeat(119)+'🌐');
 const {groupActivityState}=await import('../../../Tool/presentation/state.mjs');
 for(const state of ['queued','starting','in_progress','in_flight','waiting_user','cancelling']){
  assert.equal(groupActivityState([{state,id:'first'}]).live,1);
 }
});

test('streaming reveal stops on whole grapheme boundaries',async()=>{
 const {revealStep}=await import('../ui/typewriter.mjs');
 const text='核对👩🏽‍💻🇨🇳e\u0301🌱资源';
 const boundaries=new Set(Array.from(new Intl.Segmenter().segment(text),part=>part.index));
 boundaries.add(text.length);
 let shown=0;
 while(shown<text.length){
  const next=revealStep({shown,length:text.length,text,dt:1,done:false});
  assert.ok(next>shown&&boundaries.has(next),'partial character at '+next);
  shown=next;
 }
});

test('the transcript keeps the published start and end time even across a combined poll',async()=>{
 const {WorkTranscript}=await import('../ui/work-transcript.mjs');
 const model=new WorkTranscript();
 const live={reasoning_history:[{id:'job:1200',started_at:1200,finished_at:6100}],thought:'核对图片',body_id:'job'};
 model.update({key:'first',phase:'body',text:'完成',live});
 const thought=model.snapshot().rows[0];
 assert.equal(thought.startedAt,1200);assert.equal(thought.endedAt,6100);
 model.update({key:'first',phase:'body',text:'完成。',live});
 assert.deepEqual(model.snapshot().rows[0],thought);
});

test('late reads never replace fresh previews or a newly selected generation',async()=>{
 const {createReceiptPreview}=await import('../ui/receipt-preview.mjs');
 const pending=[];let paints=0;
 const preview=createReceiptPreview({readReceipt:args=>new Promise(resolve=>pending.push({args,resolve})),visible:()=>true,onChange:()=>paints++});
 const item={call_id:'r',generation:2,receipt_version:'v1',state:'completed',preview_truncated:true};
 const resolve=row=>preview.resolve(row,'project');
 resolve(item);resolve({...item});assert.equal(pending.length,1);
 const fresh={...item,preview:'新摘要',preview_truncated:false};
 resolve(fresh);pending[0].resolve({receipt_version:'v1',output:'旧记录'});await sleep(0);
 assert.equal(paints,0);assert.equal(resolve(fresh).preview,'新摘要');
 resolve(item);const later={...item,generation:3};resolve(later);
 pending[1].resolve({receipt_version:'v1',output:'早期'});
 pending[2].resolve({receipt_version:'v1',output:'当前'});await sleep(0);
 assert.equal(paints,1);
 const latest=resolve({...later,brief:'最终简报'});
 assert.equal(latest.preview,'当前');assert.equal(latest.brief,'最终简报');
 preview.reset();
});

test('pending receipt retries once when ready, reset cancels scheduled reads',async()=>{
 const {createReceiptPreview}=await import('../ui/receipt-preview.mjs');
 let calls=0,paints=0;
 const preview=createReceiptPreview({readReceipt:async()=>++calls===2?{receipt_version:'v',output:'详情'}:{pending:true},visible:()=>true,onChange:()=>paints++});
 const current={call_id:'a',generation:1,receipt_version:'v',state:'completed'};
 preview.resolve(current,'project');await sleep(270);
 assert.equal(preview.resolve(current,'project').preview,'详情');
 assert.equal(calls,2);assert.equal(paints,1);
 preview.resolve({...current,call_id:'b'},'project');await sleep(0);preview.reset();
 await sleep(240);assert.equal(calls,3);
});

test('long-history incremental home projector is 100% equivalent to full scan across streaming, partner, link, revision and withdrawal with major speedup',async()=>{
 const {performance}=require('node:perf_hooks');
 const {createHomeChatProjector}=await import('../ui/companion.mjs');
 const {chatRounds,linkMessagePresentation,linkMessageGeneration,linkMessageAuthor}=await import('../ui/chat-column.mjs');
 const {trailingInputs,orderTurnReplies,mergeTimed,turnInputs}=await import('../ui/turn-scope.mjs');
 const {recentHomeTurns}=await import('../ui/conversation-pages.mjs');
 const {mergePartner,pendingHomeReceipt,stampRuns}=await import('../ui/partner-chat.mjs');
 const {roleIdentity}=await import('../../../../../中枢/UI/role-identity.mjs');

 const profile={name:'用户',eyraName:'Eyra',roles:{matrix:{name:'Eyra',ring:'pulse'}}};
 const projector=createHomeChatProjector();

 // Reference uncached full-history pipeline matching original companion.mjs L284 & L377-L564
 function fullReferenceFrame(next,state,opts={}){
  const {
   pending=[],columnShown=true,chatForm=true,workingTurn=false,stableWork=false,paired=false,
   retryingTurn=false,guest=null,question=null,thoughtText='',problem=null,
   flow={active:false,submitted:false,turnID:'',workKey:'wk',state:'idle'},
   shownFlow=flow,portalRole='matrix',partner=null,statusText=''
  }=opts;
  const responseRows=new Map(state.responseRows),homeRunIds=new Map(state.homeRunIds);
  let heldId=state.heldId;
  const ids=new Set((next.messages||[]).map(m=>m.id));
  const hasCompletedMatrix=(next.messages||[]).some(m=>m.from==='matrix'&&m.state==='completed');
  const matrix=next.roles?.find(r=>r.role==='matrix');
  const currentRole=matrix;
  const tailIds=flow.active?trailingInputs(next.messages,pending,currentRole,flow.turnID):new Set();
  const inputs=matrix?turnInputs(next.messages||[],matrix):[];
  const onlyInput=inputs.length===1&&inputs[0].id===flow.turnID?inputs[0]:null;
  const ownsCommunication=msg=>msg.turn_id?msg.turn_id===flow.turnID:!!onlyInput&&Date.parse(msg.at)>=Date.parse(onlyInput.at);
  const talks=workingTurn?(next.team_talk||[]).filter(ownsCommunication).map(msg=>({...msg,to:roleIdentity(profile,msg.to).name})):[];
  const pairedTurns=partner?.rows.length?new Set(partner.rows.filter(e=>e.from==='user').map(e=>e.id)):null;
  let rounds=columnShown?chatRounds((next.messages||[]).filter(m=>m.state!=='withdrawn').map(m=>({...m,text:m.display_text||m.text})),pending,{limit:Infinity,commentary:null,talk:talks,pairedTurns}):[];
  if(columnShown&&workingTurn&&next.link?.messages?.length){
   const members=next.link.members||[];
   const actor=next.roles?.find(r=>r.role===portalRole),lead=members.find(m=>m.id===next.link.lead),current=next.link.actor_id===actor?.id&&next.link.actor_generation===actor?.generation;
   const linked=current?next.link.messages.filter(msg=>ownsCommunication(msg)&&lead?.generation>0&&linkMessageGeneration(msg,next.link.lead)===lead.generation).map(msg=>{
    const member=linkMessageAuthor(next.link,msg),recipient=linkMessageAuthor(next.link,{from:msg.to}),base=roleIdentity(profile,member?.lead?'matrix':member?.role||'conversation');
    return {id:'link:'+next.link.scope+':'+msg.seq,from:'eyra',role:base.role,identity:{...base,name:member?.name||msg.name||base.name,avatar:member?.avatar||base.avatar},
     ...linkMessagePresentation(msg),to:recipient?.name,receipt:msg.text||'',turnID:shownFlow.turnID,at:msg.at,talk:true};
   }):[];
   rounds=orderTurnReplies(mergeTimed(rounds,linked));
  }
  const last=rounds.at(-1),held=!partner?.rows?.length&&chatForm&&!retryingTurn&&!flow.active&&!flow.submitted&&!question&&!thoughtText&&last?.from==='eyra'&&(!last.role||last.role==='matrix')?last:null;
  const released=heldId&&heldId!==held?.id?heldId:null;heldId=held?.id||null;
  const chatEntries=held?rounds.slice(0,-1):rounds;
  const workKey=shownFlow.workKey,workEntryId=retryingTurn&&responseRows.get(shownFlow.turnID)||'home-work:'+workKey;
  const prob=problem?{...problem}:null;
  if(prob&&shownFlow.turnID){prob.id=responseRows.get(shownFlow.turnID)||workEntryId;prob.response=true;responseRows.set(shownFlow.turnID,prob.id);}
  if(stableWork&&shownFlow.turnID)responseRows.set(shownFlow.turnID,workEntryId);
  if(paired)homeRunIds.set(flow.turnID,matrix.id+':'+matrix.generation);
  const mapResponseEntries=list=>{
   const claimed=new Set();
   return list.map(e=>{
    if(e.from==='eyra'&&!e.talk&&e.turnID&&responseRows.has(e.turnID)&&!claimed.has(e.turnID)){
     claimed.add(e.turnID);
     const runId=homeRunIds.get(e.turnID);
     return {...e,id:responseRows.get(e.turnID),...(runId?{runId}:{}),identity:e.identity||roleIdentity(profile,e.role||'matrix'),response:true};
    }
    return e;
   });
  };
  const historyRows=mapResponseEntries(chatEntries);
  const awaitingReceipt=columnShown&&!guest&&!question&&!prob&&!stableWork&&
   pendingHomeReceipt(matrix,historyRows,pairedTurns,homeRunIds,responseRows);
  if(awaitingReceipt)historyRows.push(awaitingReceipt);
  const pairedEntry=paired?{id:workEntryId,runId:matrix.id+':'+matrix.generation,from:'eyra',role:'matrix',turnID:flow.turnID,identity:roleIdentity(profile,'matrix'),response:true,text:'',streaming:true,phase:flow.state,work:{key:workKey,phase:flow.state,status:statusText}}:null;
  if(pairedEntry){
   const prior=historyRows.findIndex(e=>e.id===workEntryId);
   if(prior<0)historyRows.push(pairedEntry);else historyRows[prior]=pairedEntry;
  }
  const historyEntries=recentHomeTurns(mergePartner(historyRows,partner));
  const retainedTurns=new Set(rounds.map(e=>e.from==='user'?e.id:e.turnID));
  for(const turn of responseRows.keys())if(turn!==shownFlow.turnID&&!retainedTurns.has(turn)){responseRows.delete(turn);homeRunIds.delete(turn);}
  const trailingRounds=stableWork?rounds.filter(e=>tailIds.has(e.id)):[];
  let overlayEntries=mapResponseEntries(stableWork?rounds.filter(e=>!tailIds.has(e.id)):rounds);
  if(awaitingReceipt)overlayEntries.push(awaitingReceipt);
  if(prob){
   for(const entries of [historyEntries,overlayEntries]){
    const prior=entries.findIndex(e=>e.id===prob.id);
    if(prior<0)entries.push(prob);else entries[prior]=prob;
   }
  }
  if(pairedEntry){
   const prior=overlayEntries.findIndex(e=>e.id===workEntryId);
   if(prior<0)overlayEntries.push(pairedEntry);else overlayEntries[prior]=pairedEntry;
   overlayEntries.push(...trailingRounds);
  }else if(stableWork){
   const workEntry={id:workEntryId,runId:matrix?.id+':'+matrix?.generation,from:'eyra',role:portalRole,turnID:shownFlow.turnID,identity:roleIdentity(profile,portalRole),response:true,text:'',streaming:true,phase:shownFlow.state};
   if(retryingTurn&&!historyEntries.some(e=>e.id===workEntryId))historyEntries.push(workEntry);
   if(!retryingTurn||!overlayEntries.some(e=>e.id===workEntryId))overlayEntries.push(workEntry);
   overlayEntries.push(...trailingRounds);
  }
  overlayEntries=recentHomeTurns(mergePartner(overlayEntries,partner));
  return {
   ids,hasCompletedMatrix,tailIds,talks,pairedTurns,held,heldId,released,
   awaitingReceipt,historyEntries,overlayEntries,trailingRounds,
   responseRows,homeRunIds
  };
 }

 function incrementalFrame(next,state,opts={}){
  const {
   pending=[],columnShown=true,chatForm=true,workingTurn=false,stableWork=false,paired=false,
   retryingTurn=false,guest=null,question=null,thoughtText='',problem=null,
   flow={active:false,submitted:false,turnID:'',workKey:'wk',state:'idle'},
   shownFlow=flow,portalRole='matrix',partner=null,statusText=''
  }=opts;
  const responseRows=new Map(state.responseRows),homeRunIds=new Map(state.homeRunIds);
  let heldId=state.heldId;
  const pairedTurns=partner?.rows.length?new Set(partner.rows.filter(e=>e.from==='user').map(e=>e.id)):null;
  projector.syncMessages(next.messages||[],{pairedTurns});
  const ids=projector.ids;
  const hasCompletedMatrix=projector.hasCompletedMatrix;
  const matrix=next.roles?.find(r=>r.role==='matrix');
  const currentRole=matrix;
  const tailIds=flow.active?projector.trailingInputsFor(next.messages||[],pending,currentRole,flow.turnID):new Set();
  const inputs=matrix?projector.turnInputsFor(next.messages||[],matrix):[];
  const onlyInput=inputs.length===1&&inputs[0].id===flow.turnID?inputs[0]:null;
  const ownsCommunication=msg=>msg.turn_id?msg.turn_id===flow.turnID:!!onlyInput&&Date.parse(msg.at)>=Date.parse(onlyInput.at);
  const talks=workingTurn?(next.team_talk||[]).filter(ownsCommunication).map(msg=>({...msg,to:roleIdentity(profile,msg.to).name})):[];
  const hasLink=Boolean(columnShown&&workingTurn&&next.link?.messages?.length);
  let linked=[];
  if(hasLink){
   const members=next.link.members||[];
   const actor=next.roles?.find(r=>r.role===portalRole),lead=members.find(m=>m.id===next.link.lead),current=next.link.actor_id===actor?.id&&next.link.actor_generation===actor?.generation;
   linked=current?next.link.messages.filter(msg=>ownsCommunication(msg)&&lead?.generation>0&&linkMessageGeneration(msg,next.link.lead)===lead.generation).map(msg=>{
    const member=linkMessageAuthor(next.link,msg),recipient=linkMessageAuthor(next.link,{from:msg.to}),base=roleIdentity(profile,member?.lead?'matrix':member?.role||'conversation');
    return {id:'link:'+next.link.scope+':'+msg.seq,from:'eyra',role:base.role,identity:{...base,name:member?.name||msg.name||base.name,avatar:member?.avatar||base.avatar},
     ...linkMessagePresentation(msg),to:recipient?.name,receipt:msg.text||'',turnID:shownFlow.turnID,at:msg.at,talk:true};
   }):[];
  }
  const chatWindow=projector.projectWindow({
   columnShown,pending,talks,linked,hasLink,tailIds,
   turnID:flow.turnID,shownTurnID:shownFlow.turnID,onlyInputID:onlyInput?.id||'',
   responseRows,homeRunIds,matrix,pairedTurns
  });
  const rounds=chatWindow.roundsTail;
  const last=chatWindow.last,held=!partner?.rows?.length&&chatForm&&!retryingTurn&&!flow.active&&!flow.submitted&&!question&&!thoughtText&&last?.from==='eyra'&&(!last.role||last.role==='matrix')?last:null;
  const released=heldId&&heldId!==held?.id?heldId:null;heldId=held?.id||null;
  const chatEntries=held?rounds.slice(0,-1):rounds;
  const workKey=shownFlow.workKey,workEntryId=retryingTurn&&responseRows.get(shownFlow.turnID)||'home-work:'+workKey;
  const prob=problem?{...problem}:null;
  if(prob&&shownFlow.turnID){prob.id=responseRows.get(shownFlow.turnID)||workEntryId;prob.response=true;responseRows.set(shownFlow.turnID,prob.id);}
  if(stableWork&&shownFlow.turnID)responseRows.set(shownFlow.turnID,workEntryId);
  if(paired)homeRunIds.set(flow.turnID,matrix.id+':'+matrix.generation);
  const mapResponseEntries=list=>{
   const claimed=new Set();
   return list.map(e=>{
    if(e.from==='eyra'&&!e.talk&&e.turnID&&responseRows.has(e.turnID)&&!claimed.has(e.turnID)){
     claimed.add(e.turnID);
     const runId=homeRunIds.get(e.turnID);
     return {...e,id:responseRows.get(e.turnID),...(runId?{runId}:{}),identity:e.identity||roleIdentity(profile,e.role||'matrix'),response:true};
    }
    return e;
   });
  };
  const historyRows=mapResponseEntries(chatEntries);
  const awaitingReceipt=columnShown&&!guest&&!question&&!prob&&!stableWork&&
   pendingHomeReceipt(matrix,historyRows,pairedTurns,homeRunIds,responseRows);
  if(awaitingReceipt)historyRows.push(awaitingReceipt);
  const pairedEntry=paired?{id:workEntryId,runId:matrix.id+':'+matrix.generation,from:'eyra',role:'matrix',turnID:flow.turnID,identity:roleIdentity(profile,'matrix'),response:true,text:'',streaming:true,phase:flow.state,work:{key:workKey,phase:flow.state,status:statusText}}:null;
  if(pairedEntry){
   const prior=historyRows.findIndex(e=>e.id===workEntryId);
   if(prior<0)historyRows.push(pairedEntry);else historyRows[prior]=pairedEntry;
  }
  const historyEntries=chatWindow.recentTurns(historyRows,partner,mapResponseEntries);
  for(const turn of responseRows.keys())if(turn!==shownFlow.turnID&&!chatWindow.hasTurn(turn)){responseRows.delete(turn);homeRunIds.delete(turn);}
  const trailingRounds=stableWork?rounds.filter(e=>tailIds.has(e.id)):[];
  let overlayEntries=mapResponseEntries(stableWork?rounds.filter(e=>!tailIds.has(e.id)):rounds);
  if(awaitingReceipt)overlayEntries.push(awaitingReceipt);
  if(prob){
   for(const entries of [historyEntries,overlayEntries]){
    const prior=entries.findIndex(e=>e.id===prob.id);
    if(prior<0)entries.push(prob);else entries[prior]=prob;
   }
  }
  if(pairedEntry){
   const prior=overlayEntries.findIndex(e=>e.id===workEntryId);
   if(prior<0)overlayEntries.push(pairedEntry);else overlayEntries[prior]=pairedEntry;
   overlayEntries.push(...trailingRounds);
  }else if(stableWork){
   const workEntry={id:workEntryId,runId:matrix?.id+':'+matrix?.generation,from:'eyra',role:portalRole,turnID:shownFlow.turnID,identity:roleIdentity(profile,portalRole),response:true,text:'',streaming:true,phase:shownFlow.state};
   if(retryingTurn&&!historyEntries.some(e=>e.id===workEntryId))historyEntries.push(workEntry);
   if(!retryingTurn||!overlayEntries.some(e=>e.id===workEntryId))overlayEntries.push(workEntry);
   overlayEntries.push(...trailingRounds);
  }
  overlayEntries=chatWindow.recentTurns(overlayEntries,partner,mapResponseEntries);
  return {
   ids,hasCompletedMatrix,tailIds,talks,pairedTurns,held,heldId,released,
   awaitingReceipt,historyEntries,overlayEntries,trailingRounds,
   responseRows,homeRunIds
  };
 }

 // Build a 600-turn (1,200-message) historical conversation
 const baseMs=Date.parse('2026-12-01T08:00:00.000Z');
 const iso=step=>new Date(baseMs+step*5000).toISOString();
 const messages=[];
 for(let i=1;i<=600;i++){
  messages.push({id:`u-${i}`,from:'user',to:'matrix',text:`第 ${i} 轮用户提问内容，包含较长历史描述与编号 #${i}`,at:iso(i*2),state:'completed',generation:i});
  messages.push({id:`a-${i}`,from:'matrix',to:'user',turn_id:`u-${i}`,text:`第 ${i} 轮 Eyra 回复正文，核对结果正常（round ${i}）。`,at:iso(i*2+1),state:'completed',generation:i,...(i%40===0?{model_change:'Gemini Pro',artifacts:[{kind:'file',path:`docs/r${i}.md`}]}:{})});
 }

 let refState={responseRows:new Map(),homeRunIds:new Map(),heldId:null};
 let incState={responseRows:new Map(),homeRunIds:new Map(),heldId:null};
 function assertEquivalent(next,opts,label){
  const expected=fullReferenceFrame(next,refState,opts);
  const actual=incrementalFrame(next,incState,opts);
  assert.equal(actual.hasCompletedMatrix,expected.hasCompletedMatrix,label+': hasCompletedMatrix');
  assert.equal(actual.ids.size,expected.ids.size,label+': ids.size');
  assert.deepEqual([...actual.tailIds],[...expected.tailIds],label+': tailIds');
  assert.deepEqual(actual.talks,expected.talks,label+': talks');
  assert.deepEqual(actual.pairedTurns?[...actual.pairedTurns]:null,expected.pairedTurns?[...expected.pairedTurns]:null,label+': pairedTurns');
  assert.deepEqual(actual.held,expected.held,label+': held');
  assert.equal(actual.heldId,expected.heldId,label+': heldId');
  assert.equal(actual.released,expected.released,label+': released');
  assert.deepEqual(actual.awaitingReceipt,expected.awaitingReceipt,label+': awaitingReceipt');
  assert.deepEqual(actual.trailingRounds,expected.trailingRounds,label+': trailingRounds');
  assert.deepEqual(actual.historyEntries,expected.historyEntries,label+': historyEntries');
  assert.deepEqual(actual.overlayEntries,expected.overlayEntries,label+': overlayEntries');
  assert.deepEqual([...actual.responseRows],[...expected.responseRows],label+': responseRows');
  assert.deepEqual([...actual.homeRunIds],[...expected.homeRunIds],label+': homeRunIds');
  refState={responseRows:expected.responseRows,homeRunIds:expected.homeRunIds,heldId:expected.heldId};
  incState={responseRows:actual.responseRows,homeRunIds:actual.homeRunIds,heldId:actual.heldId};
 }

 // 1. Settled solo state (`held` holds the 600th reply beside Halo)
 const snapBase={session_id:'home-1',core_epoch:'e1',roles:[{id:'m1',role:'matrix',generation:600,state:'completed'}],messages};
 assertEquivalent(snapBase,{chatForm:true},'settled-held');

 // 2. Pending send + active streaming with talks, link.messages and trailing inputs
 const pending=[{id:'u-602',from:'user',text:'追加追问',at:iso(1205),state:'queued',delivery:'pending'}];
 messages.push({id:'u-601',from:'user',to:'matrix',text:'请联调工具与协作动态',at:iso(1202),state:'running',generation:601});
 const activeSnap={
  session_id:'home-1',core_epoch:'e1',messages_unchanged:false,
  roles:[{id:'m1',role:'matrix',generation:601,state:'running'}],
  messages,
  team_talk:[{id:'t-1',from:'assistant',to:'matrix',turn_id:'u-601',brief:'已完成子模块静态扫描',at:iso(1203),generation:601}],
  link:{
   scope:'home',lead:'m1',actor_id:'m1',actor_generation:601,
   members:[{id:'m1',name:'Eyra',role:'matrix',lead:true,generation:601},{id:'v1',name:'Vera',role:'workstation',generation:12}],
   messages:[{seq:9,from:'v1',to:'m1',target_generation:601,turn_id:'u-601',kind:'result',brief:'交回终端核验摘要',text:'详细输出',at:iso(1204)}]
  }
 };
 const activeFlow={active:true,submitted:false,turnID:'u-601',workKey:'wk-601',state:'body'};
 assertEquivalent(activeSnap,{pending,chatForm:false,workingTurn:true,stableWork:true,flow:activeFlow},'active-work-with-talk-and-link');

 // 3. Message revision (`display_text`) and message withdrawal (`withdrawn`) inside the visible 10-turn window
 messages[messages.length-3]={...messages[messages.length-3],display_text:'【已修订】第 600 轮用户修订后提问'};
 assertEquivalent({...activeSnap,messages:[...messages]},{pending:[],chatForm:false,workingTurn:true,stableWork:true,flow:activeFlow},'revised-recent-message');
 // Withdraw u-598 and a-598 so u-591 enters the 10-turn recentHomeTurns window!
 const idx598=messages.findIndex(m=>m.id==='u-598');
 messages[idx598].state='withdrawn';
 messages[idx598+1].state='withdrawn';
 assertEquivalent({...activeSnap,messages},{pending:[],chatForm:false,workingTurn:true,stableWork:true,flow:activeFlow},'in-place-withdrawal-shifts-10-turn-window');

 // 4. Completion of turn 601 preserves responseRows mapping, then joint partner turn + pendingHomeReceipt + cancellation
 messages.push({id:'a-601',from:'matrix',to:'user',turn_id:'u-601',text:'联调已完成。',at:iso(1206),state:'completed',generation:601});
 assertEquivalent({...snapBase,roles:[{id:'m1',role:'matrix',generation:601,state:'completed'}],messages},{chatForm:true},'turn-601-completed');

 // Joint partner turn (Eyra + Vera) with 300 historical Vera rows + active joint turn 602 -> pendingHomeReceipt -> cancelled
 messages.push({id:'u-602',from:'user',to:'matrix',text:'请 Eyra 与 Vera 联合核查',at:iso(1210),state:'running',generation:602});
 const partnerRaw=[];
 for(let i=301;i<=600;i+=2){
  partnerRaw.push({id:`u-${i}`,from:'user',text:messages.find(m=>m.id===`u-${i}`).text,at:iso(i*2),generation:i});
  partnerRaw.push({id:`vera-${i}`,from:'eyra',text:`Vera 历史协查 #${i}`,at:iso(i*2+1),state:'completed',generation:i,identity:{role:'conversation',name:'Vera',ring:'orbit'}});
 }
 partnerRaw.push({id:'u-602',from:'user',text:'请 Eyra 与 Vera 联合核查',at:iso(1210),generation:602});
 partnerRaw.push({id:'vera-602',from:'eyra',text:'Vera 正在读取日志…',at:iso(1211),state:'running',generation:602,streaming:true,identity:{role:'conversation',name:'Vera',ring:'orbit'}});
 const partner={scope:{home_session:'home-1'},rows:stampRuns(partnerRaw,{id:'vera',generation:602,state:'running',title:'Vera'})};
 const jointFlow={active:true,submitted:false,turnID:'u-602',workKey:'wk-602',state:'body'};
 assertEquivalent({session_id:'home-1',core_epoch:'e1',roles:[{id:'m1',role:'matrix',generation:602,state:'running'}],messages},{chatForm:false,workingTurn:true,stableWork:true,paired:true,partner,flow:jointFlow,statusText:'正在读取'},'joint-partner-streaming');
 // Terminal matrix state before transcript commit -> pendingHomeReceipt
 assertEquivalent({session_id:'home-1',core_epoch:'e1',roles:[{id:'m1',role:'matrix',generation:602,state:'completed'}],messages},{chatForm:true,workingTurn:false,stableWork:false,paired:false,partner,flow:{active:false,submitted:false,turnID:'u-602',workKey:'wk-602',state:'idle'}},'joint-pending-home-receipt');
 // Cancelled matrix turn in pairedTurns
 messages[messages.length-1]={...messages[messages.length-1],state:'cancelled'};
 messages.push({id:'a-602',from:'matrix',to:'user',turn_id:'u-602',text:'',at:iso(1212),state:'cancelled',generation:602});
 assertEquivalent({session_id:'home-1',core_epoch:'e1',roles:[{id:'m1',role:'matrix',generation:602,state:'cancelled'}],messages},{chatForm:true,partner,flow:{active:false,submitted:false,turnID:'u-602',workKey:'wk-602',state:'idle'}},'joint-cancelled-turn');

 // 5. Hidden column (!columnShown) clears retained responseRows except shownFlow.turnID
 assertEquivalent({session_id:'home-1',core_epoch:'e1',roles:[{id:'m1',role:'matrix',generation:602,state:'completed'}],messages},{columnShown:false,chatForm:false,partner},'hidden-column');

 // 6. Performance benchmark: 200 streaming ticks over 1,200+ historical messages (`messages_unchanged: true`)
 const streamSnap={
  session_id:'home-1',core_epoch:'e1',messages_unchanged:true,
  roles:[{id:'m1',role:'matrix',generation:603,state:'running'}],
  messages:[...messages,{id:'u-603',from:'user',to:'matrix',text:'长会话流式基准测试',at:iso(1220),state:'running',generation:603}]
 };
 const streamOpts={chatForm:false,workingTurn:true,stableWork:true,flow:{active:true,submitted:false,turnID:'u-603',workKey:'wk-603',state:'body'}};
 // Warmup both paths
 for(let i=0;i<15;i++){fullReferenceFrame(streamSnap,refState,streamOpts);incrementalFrame(streamSnap,incState,streamOpts);}
 const iterations=200;
 const t0=performance.now();
 for(let i=0;i<iterations;i++)fullReferenceFrame(streamSnap,refState,streamOpts);
 const fullMs=performance.now()-t0;
 const t1=performance.now();
 for(let i=0;i<iterations;i++)incrementalFrame(streamSnap,incState,streamOpts);
 const incMs=performance.now()-t1;
 assert.ok(incMs<fullMs*0.35,`expected incremental projection (${incMs.toFixed(2)}ms) to be at least 3x faster than full scan (${fullMs.toFixed(2)}ms)`);
});

test('workingConversation retains finished thinking for compact pill folding between tool rounds without collapsing height',async()=>{
 const {WorkTranscript}=await import('../ui/work-transcript.mjs');
 const {workingConversation}=await import('../ui/current-work.mjs');
 const journal=new WorkTranscript();
 // Round 1: thinking -> tool (no body prose yet)
 journal.update({key:'turn-1',phase:'thinking',thought:'先检查配置项',live:{body_id:'r1',reasoning_started_at:1000,thought:'先检查配置项'}});
 let slot=workingConversation(journal.snapshot());
 assert.equal(slot.rows.length,1);
 assert.equal(slot.rows[0].kind,'thinking');
 assert.equal(slot.rows[0].endedAt,undefined);

 journal.update({key:'turn-1',phase:'tool',briefs:[{id:'c1',tool:'read_file',tool_round_id:'tr1',state:'running',brief:'读取配置文件'}],live:{body_id:'r1'}});
 slot=workingConversation(journal.snapshot());
 assert.equal(slot.rows.length,1,'thinking slot stays mounted for pill folding during tool call instead of collapsing to 0 rows');
 assert.equal(slot.rows[0].kind,'thinking');
 assert.ok(slot.rows[0].endedAt>=1000);

 // Once body prose arrives, single slot transitions cleanly to body
 journal.update({key:'turn-1',phase:'body',text:'配置检查完毕。',live:{body_id:'r2',body_at:2500000}});
 slot=workingConversation(journal.snapshot());
 assert.equal(slot.rows.length,1);
 assert.equal(slot.rows[0].kind,'body');
 assert.equal(slot.rows[0].text,'配置检查完毕。');
});

test('setupWorkDocuments reuses report trigger buttons in-place across read/open state updates so focus never detaches',async()=>{
 const {setupWorkDocuments}=await import('../ui/current-work.mjs');
 const makeNode=tag=>{
  const node={
   tagName:tag.toUpperCase(),className:'',textContent:'',hidden:false,open:false,dataset:{},children:[],parentElement:null,
   classList:{add(c){node.className=(node.className+' '+c).trim();}},
   append(...items){for(const item of items){if(item.parentElement){const idx=item.parentElement.children.indexOf(item);if(idx>=0)item.parentElement.children.splice(idx,1);}item.parentElement=node;node.children.push(item);}},
   insertBefore(item,ref){
    if(item.parentElement){const idx=item.parentElement.children.indexOf(item);if(idx>=0)item.parentElement.children.splice(idx,1);}
    item.parentElement=node;
    const at=ref?node.children.indexOf(ref):-1;
    if(at<0)node.children.push(item);else node.children.splice(at,0,item);
   },
   replaceChildren(...items){for(const c of node.children)c.parentElement=null;node.children=[];node.append(...items);},
   remove(){if(node.parentElement){const idx=node.parentElement.children.indexOf(node);if(idx>=0)node.parentElement.children.splice(idx,1);node.parentElement=null;}},
   get isConnected(){return !!node.parentElement;},
  };
  return node;
 };
 const doc={createElement:makeNode};
 const host=makeNode('section');host.ownerDocument=doc;
 const opened=[];
 const paint=setupWorkDocuments(host,h=>opened.push(h),{showPlan:false});
 const h1={key:'s1:aaa',id:'aaa',title:'架构审计报告',state:'available',read:false};
 paint(null,[h1],'scope-1',true);
 const list=host.children[1],trigger=list.children[0];
 assert.ok(trigger);
 assert.equal(trigger.dataset.reportId,'aaa');
 assert.equal(trigger.dataset.reportKey,'s1:aaa');

 // Simulate report opening and marking read on subsequent snapshot poll
 const h1Open={...h1,state:'open',read:true};
 paint(null,[h1Open],'scope-1',true);
 assert.equal(list.children[0],trigger,'same button DOM node is preserved so returnFocus.isConnected stays true');
 trigger.onclick();
 assert.equal(opened.at(-1),h1Open,'reused button dispatches latest handle');
});

test('createHomeChatProjector projects empty initial sessions and first pending send without null meta crash',async()=>{
 const {createHomeChatProjector}=await import('../ui/companion.mjs');
 const projector=createHomeChatProjector();
 const preSync=projector.projectWindow({columnShown:true});
 assert.deepEqual(preSync.roundsTail,[]);
 projector.syncMessages([]);
 const emptyWin=projector.projectWindow({columnShown:true,pending:[]});
 assert.deepEqual(emptyWin.roundsTail,[]);
 assert.equal(emptyWin.last,undefined);
 const pendingWin=projector.projectWindow({
  columnShown:true,
  pending:[{id:'req-1',from:'user',text:'样本松塔在左边',at:'2026-12-19T16:21:38.561Z',state:'queued',delivery:'pending'}],
 });
 assert.equal(pendingWin.roundsTail.length,1);
 assert.equal(pendingWin.roundsTail[0].id,'req-1');
 assert.equal(pendingWin.last?.text,'样本松塔在左边');
 projector.reset();
 projector.syncMessages(null);
 const afterReset=projector.projectWindow({columnShown:true});
 assert.deepEqual(afterReset.roundsTail,[]);
});
