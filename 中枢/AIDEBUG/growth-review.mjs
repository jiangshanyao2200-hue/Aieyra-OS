// 只读聚合。按工位和登记号对齐，避免旧的共享快照与本机报工重复计数。
const validMember=id=>Number.isSafeInteger(id)&&id>0;
// 仅输出状态和路径，不把私有审稿数据交到地图中。
export function activityRows(tracks=[],local=[],now=Date.now(),viewer){
 const rows=new Map();
 const key=t=>t.ref+'@'+t.seat;
 for(const item of tracks){
  if(item.expires&&item.expires<=now||item.seat==='os-lead'&&!(item.until>now))continue;
  const {seat,ref,name,title,paths=[],automatic,until,updated,activity}=item;
  const working=!!item.working&&!item.pending&&activity!=='blocked'&&Number.isFinite(until)&&until>now;
  rows.set(key(item),{seat,ref,name,station:item.station,...(validMember(item.member)?{member:item.member}:{}),
    ...(item.photoVersion?{photo:item.photo,photoVersion:item.photoVersion,merged:item.merged}:{}),title,paths:[...new Set(paths)],automatic,working,until,updated,activity});
 }
 for(const item of local){
  if(item.validUntil&&item.validUntil<=now)continue;
  const row={seat:item.publicSeat||'os-'+item.worker,ref:item.publicRef||item.ref,activity:item.activity,
   sharing:item.sharing,until:item.validUntil,title:item.title,
   ...(item.brief?{brief:item.brief}:{}),...(item.pending?{pending:true}:{}),name:item.label,automatic:true,local:true,
   working:!!item.working&&!item.pending&&item.activity!=='blocked'&&Number.isFinite(item.validUntil)&&item.validUntil>now};
  const other=rows.get(key(row));
  const paths=[...new Set(item.paths||[])];
  // Local scope changes are authoritative, even if a path has just been removed.
  const shared=item.sharing==='public'?other:null;
  // This projection is private to the signed-in map. A website byline,
  // station label or local presence alone cannot establish a relationship.
  const display=item.sharing==='public'&&item.displayMember===viewer?viewer:undefined;
  const member=validMember(item.member)?item.member:shared?.member??display;
  rows.set(key(row),{...row,station:item.label||shared?.station,
   ...(validMember(member)?{member}:{}),
   ...(shared&&validMember(member)&&member===shared.member?{name:shared.name,photo:shared.photo,photoVersion:shared.photoVersion,merged:shared.merged}:{}),
   paths,publicPaths:paths.filter(p=>other?.paths.includes(p))});
 }
 return [...rows.values()].sort((a,b)=>Number(b.working)-Number(a.working)||Number(!!b.automatic)-Number(!!a.automatic));
}
export function fileLabels(paths){
 const short=paths.map(p=>p.split('/').pop()),seen=new Set(),both=new Set();
 for(const name of short){if(seen.has(name))both.add(name);seen.add(name);}
 return paths.map((path,i)=>({path,label:both.has(short[i])?path:short[i]}));
}

// Cloud members are numeric. Local and public Link identities are separate
// namespaces. A matching display name is never an identity association.
export const linkIdentity=id=>typeof id==='string'&&/^os-(?:[a-f0-9]{12,40}|lead)$/.test(id);
export function tracksForMember(rows,id){
 return id?rows.filter(t=>t.seat===id||validMember(id)&&t.member===id&&linkIdentity(t.seat)):rows;
}
export function developmentMembers(directory,tracks,now=Date.now()){
 const people=new Map(directory.map(person=>[person.id,person]));
 const owners=new Map();
 for(const t of tracks){
  if(!linkIdentity(t.seat)||!validMember(t.member))continue;
  // A conflicting or missing public identity cannot be inferred from an alias.
  if(!owners.has(t.seat))owners.set(t.seat,t.member);
  else if(owners.get(t.seat)!==t.member)owners.set(t.seat,null);
 }
 function activate(person,t){
  if(!person||!t.working)return;
  const until=t.until;
  if(!Number.isFinite(until)||until<=now||person.online&&person.working&&person.workingUntil>=until)return;
  people.set(person.id,{...person,working:true,online:true,workingUntil:until,
   activeFiles:t.paths,activeTaskTitle:t.title,activeOp:t.activity||'developing',fromTrack:true,localActivity:!!t.local});
 }
 for(const t of tracks){
  let person=people.get(t.seat);
  const author=people.get(owners.get(t.seat));
  if(!person){
   const station=t.station||t.name;
   if(!linkIdentity(t.seat)||typeof station!=='string'||!station.trim())continue;
   person={id:t.seat,name:station,joined:true,link:true,online:null,
    ...(t.photoVersion?{hasAvatar:!!t.photo,updated:t.photoVersion,merged:t.merged}:{}),
    ...(author?{member:author.id,avatarSeat:author.id,hasAvatar:author.hasAvatar,updated:author.updated,appearance:author.appearance}:{})};
   people.set(person.id,person);
  }
  if(person.link&&t.local)person.local=true;
  activate(person,t);
  if(t.member===author?.id)activate(author,t);
 }
 // Keep a member and their workstations in one neighbourhood on the map.
 const owned=new Map(),rows=[];
 for(const p of people.values())if(p.member){
  if(!owned.has(p.member))owned.set(p.member,[]);
  owned.get(p.member).push(p);
 }
 for(const p of people.values()){
  if(p.member)continue;
  const group=owned.get(p.id)||[],mid=Math.floor(group.length/2);
  rows.push(...group.slice(0,mid),p,...group.slice(mid));
 }
 return rows;
}
