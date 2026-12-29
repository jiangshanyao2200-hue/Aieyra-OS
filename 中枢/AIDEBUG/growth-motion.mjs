// The office reports a work scope, never individual keystrokes or file I/O.
// Only an unexpired, attributed report can change a station's own stroke.
export function reportingSeats(tracks,directory,online,selected,now=Date.now(),limit=4){
 const active=new Set();
 for(const t of tracks){
  const seat=directory.get(t.seat);
  if(!seat?.link||!seat.member||seat.member!==t.member||!directory.has(t.member)||
    !t.working||!Number.isFinite(t.until)||t.until<=now||t.pending||t.activity==='blocked'||
    !t.local&&!online||!t.ref)continue;
  if(selected&&selected!==t.member&&selected!==t.seat)continue;
  active.add(t.seat);
 }
 // Stable under polling, row order changes and overlapping declarations.
 return new Set([...active].sort().slice(0,limit));
}

export function activeTask(issue,task,person,online,now=Date.now()){
 return !!(online&&person?.online===true&&task?.seat===person.id&&task.stage==='working'&&
  Number.isFinite(task.until)&&task.until>now&&['development','review'].includes(issue.phase));
}

export function taskFile(issue,row,person,online,now=Date.now()){
 if(row.state!=='working')return row;
 const task=row.task&&issue.tasks?.find(t=>t.id===row.task);
 if(task&&row.seat===task.seat&&task.paths?.includes(row.path)&&activeTask(issue,task,person,online,now)){
  return {...row,op:task.op||''};
 }
 return {...row,state:'claimed',op:''};
}
