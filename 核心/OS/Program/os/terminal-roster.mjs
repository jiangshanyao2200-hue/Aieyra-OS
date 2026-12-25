// AI-CHAIN: os.tasks -> os.matrix | Keep one task light for every live PTY, independent of the selected history row. | workspace | workspace.computer
export const activeSession=row=>!!row&&row.exit_code==null&&['running','starting','cancelled','timed_out'].includes(row.state);
const key=row=>JSON.stringify([row.owner,row.target,row.session_id,row.generation??0]);
const valid=row=>!!row?.owner&&!!row.project&&['windows','debian'].includes(row.target)&&Number.isSafeInteger(row.session_id)&&row.session_id>0;
const entry=({owner,project,target,session_id,generation=0})=>({owner,project,target,session_id,generation});

// A slow heartbeat must never clear a PTY opened since it was taken.
// Store only its binding. Output, commands and environment stay in Core.
export function terminalRoster(changed){
 let active=new Map(),revision=0;
 function update(next){
  if(active.size===next.size&&[...active.keys()].every(k=>next.has(k)))return;
  active=next;revision++;changed();
 }
 return {
  get size(){return active.size;},
  get revision(){return revision;},
  has(row){return valid(row)&&active.has(key(row));},
  entries(){return [...active.values()].map(entry);},
  observe(rows,token){
   if(token!==revision||!Array.isArray(rows)||rows.some(r=>!valid(r)))return false;
   update(new Map(rows.map(r=>[key(r),entry(r)])));return true;
  },
  refresh(owner,project,target,rows){
   const next=new Map([...active].filter(([,r])=>r.owner!==owner||r.target!==target));
   for(const row of rows)if(activeSession(row)){
    const value=entry({...row,owner,project,target});
    if(valid(value))next.set(key(value),value);
   }
   update(next);
  },
  finish(binding){
   if(!this.has(binding))return;
   const next=new Map(active);next.delete(key(binding));update(next);
  },
  clear(){update(new Map());revision++;}
 };
}

// Session ids are cryptographically random, never chronological. Core sends
// oldest first. Retain that order as the tie breaker for equal millisecond
// times. Remember only the selected binding, never scrollback or commands.
export function terminalHistory(){
 const selected=new Map();
 const when=r=>Date.parse(r.started_at)||0;
 return {
  choose(owner,target,items,requested=0){
   const key=JSON.stringify([owner,target]),prior=selected.get(key);
   const rows=[...items].reverse().sort((a,b)=>when(b)-when(a));
   const row=(requested?rows.find(r=>r.session_id===requested):null)||
     rows.find(activeSession)||
     (prior&&rows.find(r=>r.session_id===prior.id&&(r.generation??0)===prior.generation))||rows[0];
   if(row)selected.set(key,{id:row.session_id,generation:row.generation??0});
   else selected.delete(key);
   return {rows,row};
  },
  clear(){selected.clear();}
 };
}
