// A pair shares one point on the canvas, not a speaker or an activity log.
// Only the short public projection reaches this module.
import {timestamp} from './station-status.mjs';

export function stationPriority(person,now){
 if(person.state==='waiting')return 6;
 if(person.state==='error')return 5;
 if(['lost','offline','sync'].includes(person.state))return 0;
 // A fresh run supersedes this member's earlier completion immediately.
 if(person.state==='working'||person.areas?.length)return 3;
 const elapsed=now-timestamp(person.lastCompletion?.at);
 if(elapsed>=0&&elapsed<10000)return 4;
 return person.state==='idle'?2:1;
}

export function publicSpeaker(desk,event){
 if(!desk||event.actor&&event.actor!==desk.actor_id)return false;
 const member=event.member?desk.osSeat?.members?.find(m=>m.id===event.member&&m.actor===event.origin):desk;
 return !!member&&!['lost','offline','sync','vacant'].includes(member.state);
}

export function pairEvents(rows,seats){
 const people=new Map();
 for(const seat of seats)for(const m of seat.osSeat?.members||[]){
  if(m.actor)people.set(m.actor,{person:m,host:seat.actor_id});
 }
 const byDesk=id=>people.get(id)?.host||id;
 return rows.flatMap(row=>{
  const events=row.events||[],latest=events.at(-1);
  return events.flatMap(e=>{
   if(!e.actor||e.actor!==row.actor||!e.id||!e.text)return [];
   const member=people.get(e.actor),actor=byDesk(e.actor);
   const recipients=[...new Set(e.targets||[])],names=recipients.map(id=>people.get(id)?.person.name).filter(Boolean);
   const targets=[...new Set(recipients.map(byDesk))].filter(t=>t!==actor);
   const level=e===latest?stationPriority(row,e.at):0;
   // The result flag belongs to this exact public receipt. A prior
   // completion does not promote a later routine progress message.
   const priority=level>=5?level:e.delivery?4:3;
   return [{id:e.id,actor,targets,text:e.text,at:e.at,seq:e.seq,priority,
    speaker:member?.person.name,member:member?.person.id,origin:e.actor,
    toName:recipients.length===names.length?names.join('、'):''}];
  });
 });
}

// Retain the current message on ties. A high-priority message can interrupt
// a progress report. Older lower-priority reports can never push it out.
export function queueSpeech(queue,event){
 if(queue.some(item=>item.id===event.id))return false;
 const priority=item=>item.priority||3;
 const index=queue.findIndex(item=>priority(item)<priority(event));
 if(index<0)queue.push(event);else queue.splice(index,0,event);
 if(queue.length>4){
  const lowest=priority(queue.at(-1));
  queue.splice(queue.findIndex((item,i)=>i>0&&priority(item)===lowest),1);
 }
 return index===0;
}

export function speechReceipt(previous,read){
 const seq=read.seq||0;
 if(previous&&(previous[0]>read.at||previous[0]===read.at&&previous[1]>=seq))return previous;
 return [read.at,seq,read.id];
}
