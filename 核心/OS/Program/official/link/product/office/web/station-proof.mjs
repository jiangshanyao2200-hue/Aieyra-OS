import {communicationCurrent,REPORT_WINDOW_MS,timestamp} from './station-status.mjs';

const reportLifetime=180_000, recent=60_000;

// Only the canvas response is evidence of a report. Never infer execution
// from a task, a connected transport, an ETA or the card's own state.
function currentReport(seat,startedAt,at){
  const r=seat.runtime,binding=seat.station_binding,p=seat.presence,w=r?.work_report;
  if(!seat.id||!seat.actor_id||seat.membership_state!=='active'||seat.work_report_current!==true||
     ['retired','removed','archived','revoked'].includes(seat.desired_state)||
     seat.binding_invalid||r?.binding_invalid||p?.binding_invalid||!binding?.native_session_id||
     r?.native_session_id!==binding.native_session_id||r.seat_id!==seat.id||
     r.binding_version!==undefined&&r.binding_version!==binding.version||
     !communicationCurrent(r,at)||typeof w?.summary!=='string'||!w.summary.trim())return;
  const reported=timestamp(w.at),execution=timestamp(r.runtime_reported_at);
  const state=p?.state||r.last_reported_state||r.state;
  if(!['running','waiting_user'].includes(state)||r.last_reported_state&&r.last_reported_state!==state||
     ['idle','paused','stopped'].includes(r.state)||seat.connected===false||
     !(reported>0&&reported<=startedAt)||timestamp(r.task_activity?.at)>reported)return;
  const turn=timestamp(p?.turn_started_at);
  // A native turn can survive a bridge rollover. Otherwise the report
  // and execution stamp must belong to the same accepted heartbeat.
  if(p?.source==='native_host'&&turn>0){
    if(reported<turn||execution>reported)return;
  }else if(reported!==execution)return;
  let expires=reported+reportLifetime;
  if(r.lease_until!==undefined)expires=Math.min(expires,timestamp(r.lease_until));
  if(p){
    const observed=timestamp(p.at);
    if(!(observed>0&&observed<=startedAt))return;
    expires=Math.min(expires,observed+(p.source==='station_channel'?reportLifetime:REPORT_WINDOW_MS));
  }
  if(expires>at)return {state,reported,expires,task:w.task};
}

function uniqueBy(rows,key){
  const byId=new Map();
  for(const row of rows){
    const id=key(row);
    if(id)byId.set(id,byId.has(id)?null:row);
  }
  return byId;
}

function visibleLabel(node,label,bounds,win){
  if(!bounds||node.closest('[hidden],[inert]'))return;
  const r=label.getBoundingClientRect();
  if(!(r.width>0&&r.height>0&&r.left>=Math.max(0,bounds.left)&&r.top>=Math.max(0,bounds.top)&&
    r.right<=Math.min(win.innerWidth,bounds.right)&&r.bottom<=Math.min(win.innerHeight,bounds.bottom)))return;
  if(!label.checkVisibility)return;
  if(!label.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;
  const hit=win.document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  // A temporary menu, speech bubble or another window is inconclusive.
  if(hit&&node.contains(hit))return true;
}

function verifyDesk(proof,desk,seat,report,task,node,bounds,win){
  const owner=task?.owner||task?.assignee;
  if(!owner||!task.project||task.project!==seat.project||!['doing','blocked'].includes(task.status))return;
  if(owner!==seat.actor_id){
    // Reassignment after a valid report does not invalidate the earlier work.
    if(!(timestamp(task.updated)>report.reported))proof.failed='assignment';
    return;
  }
  proof.observed.push('assignment');
  if(!node?.isConnected||node.__data__!==desk||node.dataset.seat!==desk.id||
     node.dataset.actor!==seat.actor_id||!node.dataset.state)return;
  const label=node.querySelector('.seat-state-label');
  if(!label?.textContent.trim())return;
  const waiting=report.state==='waiting_user',blocked=task.status==='blocked'&&!waiting;
  const state=waiting||blocked?'waiting':'working';
  const text=waiting?'等待确认':blocked?'任务受阻':'工作中';
  const visible=visibleLabel(node,label,bounds(),win);
  if(node.dataset.state!==state||label.textContent.trim()!==text){
    if(visible===true)proof.failed='rendered';
    return;
  }
  proof.observed.push('rendered');
  if(visible)proof.observed.push('visible');
  else if(visible===false)proof.failed='visible';
}

function inspect({snapshot,desks,nodes,surface},startedAt,at,win){
  const reports=[];
  for(const seat of snapshot.seats){
    const report=currentReport(seat,startedAt,at);
    if(report)reports.push({seat,report});
  }
  if(!reports.length)return null;
  const tasks=uniqueBy(snapshot.tasks,t=>t.id);
  const occupants=uniqueBy(desks.filter(s=>!s.osSeat),s=>s.nativeSeat||s.id);
  let best,rect;
  const bounds=()=>rect??=surface.getBoundingClientRect();
  for(const {seat,report} of reports){
    const desk=occupants.get(seat.id);
    // A permanent role can have a different DOM key. The actor and raw
    // runtime must still be those of this exact canvas response.
    if(!desk||desk.actor_id!==seat.actor_id||desk.runtime!==seat.runtime||desk.retainedDesk)continue;
    const observed=['report'];
    const proof={scenario:'link.station',startedAt,at,observed};
    verifyDesk(proof,desk,seat,report,tasks.get(report.task),nodes.get(desk.id),bounds,win);
    // Select one whole sample. Never collect different stages from different desks.
    if(!best||proof.failed||best.proof.observed.length===4&&observed.length<4)
      best={proof,expires:report.expires};
    if(proof.failed)break;
  }
  if(!best)return null;
  Object.freeze(best.proof.observed);
  Object.freeze(best.proof);
  return best;
}

// A single optional post-draw read per response. The cache contains only
// the public verdict and a deadline, never a station, actor or task key.
export function createStationProof(source,win=window,now=Date.now){
  let startedAt=0,last=null,frame=0,pending=false;
  function clear(){
    if(frame)win.cancelAnimationFrame(frame);
    frame=0;startedAt=0;last=null;pending=false;
  }
  function read(){
    try{
      if(!startedAt)return null;
      const ctx=source(),at=now();
      if(!ctx.online||ctx.demo||at<startedAt){clear();return null;}
      if(!ctx.visible){
        if(!last||at<last.proof.at||at-last.proof.at>recent||at>=last.expires)last=null;
        return last?.proof??null;
      }
      if(at-startedAt>recent){clear();return null;}
      if(!ctx.stable)return null;
      last=inspect(ctx,startedAt,at,win);
      return last?.proof??null;
    }catch{last=null;return null;}
  }
  function settled(){
    if(!pending||frame)return;
    const ctx=source();
    if(!ctx.visible||!ctx.stable)return;
    pending=false;
    frame=win.requestAnimationFrame(()=>{frame=0;read();});
  }
  function accept(at){
    clear();
    startedAt=at;pending=true;settled();
  }
  return {accept,settled,read,clear};
}
