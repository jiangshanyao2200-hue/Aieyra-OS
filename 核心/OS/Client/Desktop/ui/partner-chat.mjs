// AI-CHAIN: eyra.send -> ui.entry | One view, two independent owners. Rendering cannot submit work. | partners | partners.scope
import {ConversationPresentation} from './work-transcript.mjs';
import {chatFailureEntry,chatStatus} from './chat-status.mjs';
import {contactIdentity} from '../../../../../中枢/UI/role-identity.mjs';

export const isWorking=a=>['queued','running','cancelling','waiting_user'].includes(a?.state);
const info=(s,name)=>s?.id?{id:s.id,name,generation:s.generation,active:isWorking(s)}:null;

// Declarative partner pairs mirroring 核心/OS/Contracts/program-partners.cjs.
export const PARTNER_PAIRS = Object.freeze({
 workspace: Object.freeze({ primary: 'workspace', secondary: 'executor' }),
 center: Object.freeze({ primary: 'center', secondary: 'center_lab' }),
});

// A program page is a navigation target. Its contact may be the navigator,
// while the project session and any in-flight work belong to the primary role.
// A late roster refresh must never assign that work the secondary's identity.
export function surfaceContact(program,contacts,bound){
 const page=contacts.get(program);
 const pair=PARTNER_PAIRS[program];
 if(!pair||!page)return page;
 const primary=contacts.get(pair.primary);
 if(bound?.program===pair.primary&&bound.id&&bound.id!==primary?.id)return bound;
 return primary?.program===pair.primary?primary:undefined;
}

export function partnerFrame(primary,name,member){
 if(!member?.agent)return null;
 return {primary:info(primary,name)||{name,active:false},secondary:info(member.agent,member.identity.name),route:'auto'};
}

export async function loadPartner(call,program,scope,previous,profile={},avatar=()=>'',create=true){
 const b=await call({action:create?'program_open':'program',program,...scope});
 if(!b.session||!b.configured)return null;
 const snap=await call({action:'snapshot',id:b.session.id,...scope});
 if(snap.agent?.id!==b.session.id)throw Error('搭档会话已切换');
 const agent=snap.agent,identity=contactIdentity(b.contact,avatar(b.contact),profile);
 // A late observation must not roll a new attempt back to an obsolete generation.
 if(previous?.agent.id===agent.id&&previous.snap.core_epoch===snap.core_epoch&&previous.agent.generation>agent.generation)return previous;
 const presentation=previous?.agent.id===agent.id?previous.presentation:new ConversationPresentation();
 const live=snap.live?.generation===agent.generation?snap.live:{};
 const briefs=(snap.activity?.items||[]).filter(a=>a.generation===agent.generation);
 const active=isWorking(agent),generation=agent.generation;
 const rows=(snap.messages||[]).filter(m=>m.from!=='core_link').map(m=>({...m,role:m.from==='user'?'user':'conversation',identity:m.from==='user'?undefined:identity}));
 const out=presentation.project(rows,{scope:snap.core_epoch+':'+agent.id,agentId:agent.id,generation,active,waiting:agent.state==='waiting_user',live,briefs,identity,
   status:chatStatus({state:agent.state,phase:live.phase,activities:briefs,active}),problem:chatFailureEntry(agent,agent.id,identity)});
 let visible=stampRuns(out,agent);
 if(program==='workstation'){
  // Keep old private turns readable. A delegated job is represented by
  // its confirmed member cards, never the assistant's raw internal reply.
  const assigned=new Set((snap.messages||[]).filter(m=>m.from==='core_link').map(m=>m.generation));
  visible=visible.flatMap(row=>{
   if(!assigned.has(row.generation||generation))return [row];
   if(!row.memberCards?.length)return [];
   return [{id:'member:'+row.id,at:row.at,from:'eyra',role:'matrix',memberReceipt:true,
    text:'已创建联系人',memberCards:row.memberCards}];
  });
 }
 return {agent,identity,scope,program,snap,presentation,rows:visible};
}

export function stampRuns(rows,actor){
 if(!actor?.id)return rows;
 const inputs=new Map(rows.filter(e=>e.from==='user').map(e=>[e.generation,e]));
 return rows.map(e=>{
   if(e.from!=='eyra'||e.talk||e.brief||e.process)return e;
   const generation=e.generation||actor.generation,runId=actor.id+':'+generation;
   const running=isWorking(actor)&&generation===actor.generation;
   const turn=inputs.get(generation);
   const stopped=e.state==='cancelled'||(!running&&actor.state==='cancelled'&&actor.generation===generation);
   // The archive also stores process rows for unfinished turns. Only a
   // matched public response can replace that marker, never private steps.
   return {...e,response:true,process:false,...(stopped?{state:'stopped',text:e.text||'已停止',streaming:false,work:null}:{}),
    runId,id:'run:'+runId,snapshotId:e.snapshotId||e.id,runStart:turn?.at||e.at,runTurn:turn?.id,
    stopRun:running?{id:actor.id,generation,name:e.identity?.name||actor.title}:null};
 });
}

// Home status and transcript cursors may advance on different frames. Keep
// the existing joint row until its own receipt arrives. Never retain the live
// body or the stop control once the actor has reached a terminal state.
export function pendingHomeReceipt(actor,rows,pairedTurns,runs,ids){
 if(!actor?.id||!pairedTurns?.size||!['completed','cancelled'].includes(actor.state))return null;
 const runId=actor.id+':'+actor.generation;
 const input=rows.findLast(e=>e.from==='user'&&pairedTurns.has(e.id)&&runs.get(e.id)===runId);
 const id=input&&ids.get(input.id);
 if(!id||rows.some(e=>e.id===id||e.from==='eyra'&&!e.talk&&e.turnID===input.id))return null;
 const stopped=actor.state==='cancelled';
 return {id,runId,turnID:input.id,from:'eyra',role:'matrix',response:true,
   text:stopped?'已停止':'正在同步回执',streaming:!stopped,...(stopped?{state:'stopped'}:{})};
}

// Final timestamps are completion times. Sorting by those would move a
// finished response underneath newer work. Use its own input time for life.
export function mergePartner(primary,partner){
 if(!partner?.rows.length)return primary;
 const rows=[],seen=new Set(),turns=new Map();
 // A joint request is accepted at different times by its two recipients.
 // Compare replies against the same shared request, not two server clocks.
 for(const e of [...primary,...partner.rows]){
   if(e.from!=='user')continue;
   const at=Date.parse(e.at);
   if(Number.isFinite(at))turns.set(e.id,Math.min(turns.get(e.id)??Infinity,at));
 }
 for(const [source,entries] of [primary,partner.rows].entries()){
  let stamp=0;
  for(const e of entries){
   const at=turns.get(e.from==='user'?e.id:e.runTurn||e.turnID)??Date.parse(e.runStart||e.at);
   if(Number.isFinite(at))stamp=at;
   if(seen.has(e.id))continue;
   seen.add(e.id);rows.push({e,stamp,source,index:rows.length});
  }
 }
 rows.sort((a,b)=>a.stamp-b.stamp||Number(b.e.from==='user')-Number(a.e.from==='user')||a.source-b.source||a.index-b.index);
 return rows.map(v=>v.e);
}

export function validateStop(frame,raw){
 const picked=JSON.parse(raw||'[]');
 if(!Array.isArray(picked)||picked.length<1||picked.length>2||new Set(picked.map(a=>a.id)).size!==picked.length)throw Error('请选择正在工作的成员');
 const running=[frame?.primary,frame?.secondary].filter(a=>a?.active);
 return picked.map(p=>{
  const target=running.find(a=>a.id===p.id&&a.generation===p.generation);
  if(!target)throw Error('工作状态已改变，请核对当前成员');
  return target;
 });
}

// A legacy outbox may name one or both assistants. Never turn an
// unacknowledged old delivery into a fresh request to another recipient.
export function partnerRouteNotice(entry){
 const prior=entry.partner;
 return prior&&(prior.route!=='auto'||prior.peer)?'旧消息仍保存在原会话。请核对回执后，通过主角色继续。':'';
}
export async function dispatchPartners(entry,sendLeader){
 const notice=partnerRouteNotice(entry);
 if(notice)throw Error(notice);
 return sendLeader();
}
