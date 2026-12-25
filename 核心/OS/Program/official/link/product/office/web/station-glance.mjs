import {timestamp,communicationLabel,stationStatusDetail} from './station-status.mjs';
import {deskArt,groupDeskArt} from './desk-art.mjs';

const clean=value=>typeof value==='string'?value.trim().replace(/\s+/gu,' '):'';
const timeOf=job=>timestamp(job.activity_at||job.updated||job.created)||0;
const activeStatus=new Set(['doing','blocked']);
const doneStatus=new Set(['delivered','done','completed','accepted','closed']);

// A work report and an assigned ticket describe different facts. Never turn
// a queued assignment into a running agent or show a stale report after a loss.
export function stationGlance(actor,online){
  const active=[actor.task,actor.overseeing,...(actor.activeWork||[])].filter(t=>t&&activeStatus.has(t.status));
  const assigned=(actor.assignedWork||[]).filter(t=>activeStatus.has(t.status)||t.status==='planned');
  const activeTickets=[...new Map([...active,...assigned.filter(t=>activeStatus.has(t.status))].map(t=>[t.id||t.title,t])).values()];
  const activeTicket=online?(activeTickets.find(t=>t.id===actor.runtime?.work_report?.task)||activeTickets[0]||null):null;
  const statusDetail=stationStatusDetail(actor,{
    online,activeTaskId:activeTicket?.id,hasActiveTask:Boolean(activeTicket),
    activeTaskTitle:clean(activeTicket?.title),
  });
  const running=online&&(statusDetail.busy||statusDetail.executionKind==='waiting');
  // A live report can be unrelated to a ticket still in the queue. Only the
  // mapped, confirmed task may supply the title above that report.
  const current=online&&(running||actor.state==='idle')?(active[0]||(!running&&assigned[0])):null;
  const featured=online&&!!actor.osSeat?.notice;
  const summary=running||featured?clean(actor.summary):'';
  const title=clean(current?.title);
  const brief=summary||clean(current?.latest_progress?.summary)||clean(current?.brief);
  const visibleTitle=running||featured?(clean(actor.shortTitle)||title||summary.split(/[：:。]/u)[0]||summary):'';
  const past=brief||running||current||activeTicket?[]:[...new Map([...(actor.work||[]),...(actor.supervised||[])].map(t=>[t.id,t])).values()]
    .filter(t=>doneStatus.has(t.status)&&clean(t.title)).sort((a,b)=>timeOf(b)-timeOf(a)).slice(0,4)
    .map(t=>clean(t.title));
  return {title,brief,visibleTitle,past,assigned:!!current&&!running,activeTicket,statusDetail};
}

const noteName=seat=>clean(seat.occupantName||seat.name)||'工位';
const activeMember=m=>['working','waiting'].includes(m.state)||
  (['idle','unconfigured'].includes(m.state)&&m.areas?.length);

// Use the same projected fields as the desk. Never fall back to raw requests,
// messages or the other person's report when a pair shares a station.
function noteEntry(owner,title,brief,phase,at){
  title=clean(title);brief=clean(brief);
  // A stand-alone report may carry its own short lead sentence. Preserve
  // single-line reports intact, and never cut a long line to invent a title.
  const lead=brief.match(/^([^。！？：]{3,26}?)(?:[：。]|:\s+)\s*(.+)$/u);
  if(lead&&(!title||title===lead[1])){title=lead[1];brief=lead[2];}
  return {owner:clean(owner),title,brief:brief===title?'':brief,phase,at:timestamp(at)||0};
}
function deskEntries(seat,online,group){
  const actor=seat.operator||seat;
  if(!online)return [];
  const members=actor.osSeat?.members;
  if(members)return members.filter(activeMember).map(member=>{
    const area=member.areas?.[0];
    const reporting=['working','waiting'].includes(member.state);
    const title=reporting&&member.assignment||(area?.coord?'绘图专家 · '+area.coord:'');
    return noteEntry(member.name,title,reporting&&member.summary||area?.state,member.state==='waiting'?'waiting':'working');
  });
  const view=stationGlance(actor,online);
  if(!view.assigned&&!['working','waiting'].includes(actor.state)){
    if(view.activeTicket&&['expired','revoked','offline','lost','paused','deferred'].includes(actor.state)){
      const phase=view.statusDetail.contactKind==='expired'?view.statusDetail.field:actor.state;
      // A lone desk already shows the forecast in its facts. It is not a work brief.
      const brief=!group&&view.statusDetail.awaitingReport?'':view.statusDetail.summaryLine;
      return [noteEntry(group?noteName(seat):'',view.activeTicket.title,brief,phase,
        view.activeTicket.activity_at||view.activeTicket.updated)];
    }
    return [];
  }
  const phase=actor.task?.status==='blocked'?'blocked':view.assigned?'assigned':actor.state;
  const title=view.title||(!view.assigned&&actor.shortTitle);
  const at=actor.summary&&!view.assigned?actor.runtime?.work_report?.at:actor.task?.latest_progress?.at;
  return [noteEntry(group?noteName(seat):'',title,view.brief,phase,at)];
}
export function stationNoteData(seat,online,status){
  const group=!!seat.rows,rows=seat.rows||[seat];
  const actor=seat.operator||seat;
  const entries=rows.flatMap(row=>deskEntries(row,online,group));
  // Give actual activity precedence over an assignment or an empty desk.
  const priority={waiting:0,blocked:1,working:2,expired:3,paused:4,deferred:5,assigned:6,lost:7,offline:8,revoked:9};
  entries.sort((a,b)=>(priority[a.phase]??9)-(priority[b.phase]??9)||Number(!!(b.title||b.brief))-Number(!!(a.title||a.brief)));
  const state=online?actor.state:'lost';
  const view=!group?stationGlance(actor,online):null;
  const statusDetail=view?.statusDetail||null;
  const past=entries.length||!online||!['idle','unconfigured'].includes(state)?[]:
    [...new Set(rows.flatMap(row=>{
      const person=row.operator||row;
      const delivered=person.osSeat?.lastCompletion;
      if(delivered?.title)return [clean(delivered.title)];
      return stationGlance(person,true).past;
    }))].slice(0,4);
  const lost=online&&!group?(actor.osSeat?.members||[]).filter(m=>m.state==='lost').map(m=>clean(m.name)).filter(Boolean):[];
  const channel=!group&&(statusDetail?.channelText||communicationLabel(actor));
  const facts=!group&&statusDetail&&!actor.osSeat?statusDetail.facts:[];
  return {name:group?seat.name:noteName(seat),state,status,...(channel?{channel}:{}),
    ...(facts.length?{facts,statusDetail}:{}),
    entries:entries.slice(0,2),more:Math.max(0,entries.length-2),past,...(lost.length?{lost}:{})};
}

// The line below the state is a reading aid. Longer text stays available in
// the original hover/focus note and pair detail. Never use queued assignments
// as evidence that the current session is carrying them out.
function headline(text){
  const line=clean(text).split(/[。！？；;]|\.\s/u,1)[0].trim();
  const chars=Array.from(line);
  return chars.length>36?chars.slice(0,35).join('').trimEnd()+'…':line;
}
export function deskBrief(seat,state,fallback){
  const live=(seat.operator||seat).liveDetail;
  if(state==='deferred'&&live?.awaitingReport)return '未连接 · '+live.expectedClock+' 前回报';
  if(state==='expired'){
    const actor=seat.operator||seat;
    const active=[...(actor.assignedWork||[]),...(actor.work||[])].some(t=>t&&activeStatus.has(t.status));
    const detail=stationStatusDetail(actor,{hasActiveTask:active});
    return headline(detail.summaryLine);
  }
  if(state==='revoked')return '访问已撤权';
  if(['offline','lost','sync','vacant'].includes(state))return '';
  if(state!=='working'||seat.osSeat?.notice)return headline(fallback);
  const people=seat.osSeat?.members;
  if(people){
    const entries=people.filter(m=>m.state==='working'||(m.areas?.length&&['idle','unconfigured'].includes(m.state)))
      .map(m=>({name:m.name,text:headline(m.summary||m.assignment||m.areas?.[0]?.state)}));
    return entries.filter(m=>m.text).map(m=>m.name+' · '+m.text).join('　　');
  }
  const actor=seat.operator||seat;
  const active=[actor.task,actor.overseeing,...(actor.activeWork||[])].find(t=>t?.status==='doing');
  return headline(actor.shortTitle||actor.summary||active?.title||active?.latest_progress?.summary||active?.brief);
}

export function createBriefLines(){
  let flushFrame=0;
  const pending=new Set();
  const flush=()=>{
    flushFrame=0;
    const boxes=[...pending];
    pending.clear();
    for(const box of boxes){
      if(!box?.isConnected)continue;
      const text=box.firstElementChild;
      if(!text||!box.clientWidth)continue;
      const delta=text.offsetWidth-box.clientWidth;
      box.toggleAttribute('data-scroll',delta>1);
      if(delta>1){
        text.style.setProperty('--travel',-delta+'px');
        text.style.setProperty('--read-time',Math.max(7,3.6+delta/17)+'s');
      }
    }
  };
  const schedule=()=>{
    if(typeof requestAnimationFrame!=='function'){flush();return;}
    if(!flushFrame)flushFrame=requestAnimationFrame(flush);
  };
  // Defer data-scroll & CSS custom property writes out of ResizeObserver delivery
  // so toggling scroll attributes never feeds back into the same layout frame.
  const measure=new ResizeObserver(entries=>{
    for(const {target} of entries){
      const box=target.closest('.seat-brief');
      if(box)pending.add(box);
    }
    if(pending.size)schedule();
  });
  function release(box){
    if(!box)return;
    pending.delete(box);
    measure.unobserve(box);
    if(box.firstElementChild)measure.unobserve(box.firstElementChild);
    box.removeAttribute('data-scroll');
    box.replaceChildren();
  }
  function set(box,value){
    if(box.textContent===value)return;
    release(box);
    if(!value)return;
    const text=document.createElement('span');
    text.textContent=value;box.append(text);
    measure.observe(box);measure.observe(text);
  }
  return {set,release,disconnect:()=>{
    if(flushFrame){cancelAnimationFrame(flushFrame);flushFrame=0;}
    pending.clear();
    measure.disconnect();
  }};
}

const emptyState={idle:'待命，暂无在办任务',working:'等待首条任务简报',waiting:'等待进一步确认',
  expired:'按需收信，联络已过期，当前执行未知',
  deferred:'等待工位下次回报，消息保留在收件箱',paused:'任务已暂停',
  error:'上一次执行遇到问题',lost:'未收到最新状态，暂时失联',offline:'连接已断开',revoked:'工位访问已撤权',sync:'等待状态同步',
  unconfigured:'尚未选择可用模型',vacant:'尚未接入成员'};
const phaseTitle={assigned:'已派发',waiting:'等待确认',blocked:'任务受阻',working:'工作中',
  expired:'联络过期',paused:'已暂停',deferred:'待回报',lost:'暂时失联',offline:'连接已断开',revoked:'已撤权'};
function renderNote(popup,seat,data,headingKey){
  const {state,status,entries,past,more}=data;
  const add=(root,tag,cls,value)=>{
    const el=document.createElement(tag);el.className=cls;
    if(value)el.textContent=value;
    root.append(el);return el;
  };
  const content=document.createDocumentFragment();
  const phase=entries[0]?.phase;
  const mixed=entries.some(entry=>entry.phase!==phase);
  const label=seat.rows||mixed||phase==='offline'?status:phaseTitle[phase]||status;
  const sameHeader=popup.firstElementChild?.classList.contains('note-head')&&
    popup.firstElementChild.headingKey===headingKey;
  if(!sameHeader){
    const header=add(content,'div','note-head');
    const icon=add(header,'span','note-mark');
    // Give this instance its own SVG paint IDs. Only the validated desk
    // renderer supplies markup. All names, titles and reports use text nodes.
    const art={...seat,id:'note-'+seat.id};
    icon.innerHTML=seat.rows?groupDeskArt(art):deskArt(art);
    icon.querySelectorAll('.portrait').forEach((part,i)=>{
      part.dataset.state=seat.osSeat?.members?.[i]?.state||state;
    });
    add(header,'strong','note-name',data.name);
    const badge=add(header,'span','note-status');
    if(phase==='working'){
      const signal=add(badge,'span','status-signal');
      signal.setAttribute('aria-hidden','true');
      for(let i=0;i<3;i++)signal.append(document.createElement('i'));
    }
    badge.append(label||'工位状态');
    header.headingKey=headingKey;
  }
  popup.dataset.state=state;
  popup.dataset.phase=phase||state;
  popup.toggleAttribute('data-multiple',entries.length>1);
  const facts=[...new Set(data.facts?.length?data.facts:[data.channel])].filter(f=>f&&f!==label&&f!==status);
  if(facts.length){
    const row=add(content,'div','note-facts');
    for(const fact of facts)add(row,'span','note-fact',fact);
  }
  for(const entry of entries){
    const part=add(content,'section','note-task');
    const row=entry.owner||entry.title?add(part,'div','note-heading'):null;
    if(entry.owner){
      add(row,'span','note-owner',entry.owner);
      if(mixed||seat.rows&&entry.phase!=='working')add(row,'span','note-phase',phaseTitle[entry.phase]);
    }
    if(entry.title)add(row,'strong','note-title',entry.title);
    if(entry.brief){
      if(entries.length===1){
        const caption=add(part,'div','note-caption');
        const symbol=add(caption,'span','note-document');
        symbol.setAttribute('aria-hidden','true');
        symbol.innerHTML='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="2.5" width="14" height="15" rx="3"/><path d="M6.5 7h7m-7 3h7m-7 3h4"/></svg>';
        add(caption,'span','note-caption-text',entry.phase==='assigned'?'任务说明':'任务简报');
        if(entry.at){
          const d=new Date(entry.at);
          const time=add(caption,'time','note-clock',d.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false}));
          time.dateTime=d.toISOString();
        }
      }
      add(part,'p','note-brief',entry.brief);
    }else if(!entry.title)add(part,'p','note-empty',emptyState[entry.phase]||'暂无任务简报');
  }
  // Show only the same public ticket projection already used by the desk.
  const ticket=data.statusDetail&&['working','waiting'].includes(state)&&!seat.rows&&stationGlance(seat.operator||seat,true).activeTicket;
  if(ticket&&entries.length===1){
    const skip=new Set([label,status,...facts,entries[0].title,entries[0].brief]);
    const progress=clean(ticket.latest_progress?.summary);
    const detail=[['最新进展',progress],['当前任务',clean(ticket.title)],['任务说明',clean(ticket.brief)]]
      .find(([,value])=>value&&!skip.has(value)&&!entries[0].brief?.includes(value));
    if(detail){
      const row=add(content,'div','note-milestone');
      add(row,'span','',detail[0]);add(row,'p','note-brief',detail[1]);
    }
  }
  if(more)add(content,'small','note-more','另有 '+more+' 项任务');
  if(past.length){
    add(content,'div','note-caption','最近完成');
    const list=add(content,'ul','note-recent');
    for(const title of past)add(list,'li','',title);
  }else if(!entries.length&&!data.exchange)add(content,'p','note-empty',emptyState[state]||'暂无任务简报');
  if(data.exchange){
    const exchange=add(content,'div','note-exchange');
    add(exchange,'strong','',data.exchange.who);
    add(exchange,'p','note-brief',data.exchange.text);
  }
  if(data.lost?.length&&state!=='lost')add(content,'small','note-unavailable',data.lost.join('、')+' 失联');
  // Changing a task or speech bubble must not restart the portrait or the
  // three independent activity strokes in the stationary heading.
  if(sameHeader){
    while(popup.childElementCount>1)popup.lastElementChild.remove();
    popup.append(content);
  }else popup.replaceChildren(content);
}

export function createStationNote(surface,popup,describe){
  let anchor,stamp='';
  function hide(){anchor=null;popup.hidden=true;stamp='';}
  function refresh(){
    if(!anchor?.isConnected)return;
    const data=describe(anchor.__data__);
    // Mirror only the current public speech bubble, including its exact sender
    // and recipient. Never look up a transcript or a private event payload.
    const bubble=anchor.querySelector('.speech');
    const who=clean(bubble?.querySelector('.speech-who')?.textContent);
    const text=clean(bubble?.querySelector('.speech-text')?.textContent);
    if(who&&text&&!['lost','offline','sync'].includes(data.state)&&
       !data.entries.some(e=>e.brief===text||e.title===text))data.exchange={who,text};
    const seat=anchor.__data__;
    const headingKey=JSON.stringify([seat.id,data.name,data.channel,data.state,data.status,data.entries.map(e=>e.phase),
      anchor.querySelector('.art')?.dataset.sig,seat.osSeat?.members?.map(m=>m.state)]);
    const signature=JSON.stringify([data,headingKey]);
    if(signature!==stamp){
      stamp=signature;renderNote(popup,seat,data,headingKey);
    }
    if(popup.hidden)popup.hidden=false;
  }
  function show(node){
    if(anchor!==node){anchor=node;stamp='';}
    popup.dataset.program=node.dataset.program||'';
    refresh();
  }
  function attach(node){
    node.addEventListener('link-speech-change',()=>{if(anchor===node)refresh();});
  }
  return {attach,refresh,show,hide,element:popup};
}
