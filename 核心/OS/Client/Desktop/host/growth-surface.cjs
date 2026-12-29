'use strict';
// 视图的最小权限。所有输入仍由服务端按当前登录、实际工位和议题修订复核。
const actions={
 hub:new Set(['agenda','avatar']),
 contacts:new Set(['availability','agenda','directory','presence','room','avatar','discuss','announce','feedback','inbox','profile','vote']),
 link:new Set(['visibility','record','batch','queue','availability','agenda','directory','avatar','grants','revoke','copyGrant','claim','leave','work','catalog','inspect','pin','adopt','triage','withdraw','review','merge','inbox','room','discuss','profile','join','peers','peer_send'])
};
function growthSurface(client,area,p,copy,development){
 if(area==='link'&&p?.action==='localDevelopment'){
  const {phase='local',leaderConnected=false,leaderOnline,worker,member}=development?.localStatus?.()||{};
  return {ok:true,localDevelopment:development?.read()||[],phase,leaderConnected,
   ...(typeof leaderOnline==='boolean'?{leaderOnline}:{}),
   ...(leaderConnected&&worker?{worker}:{}),...(leaderConnected&&Number.isSafeInteger(member)&&member>0?{member}:{})};
 }
 if(!actions[area]?.has(p?.action))throw Error('此界面无权执行该操作');
 // A directory entry is observable, never a source of account ownership.
 // Contacts has no office binding and cannot use profile to join indirectly.
 if(p.action==='join'||(p.action==='profile'&&p.joined!==undefined)){
  const local=area==='link'&&development?.localStatus?.();
  if(!local?.leaderConnected||!Number.isSafeInteger(p.seat)||p.seat<1||local.member!==p.seat)
   throw Error('只能接入本人账号已绑定的 OS 共创工位');
 }
 if(p.action==='copyGrant')return client.growthGrant(p,copy);
 if((area==='link'||area==='contacts')&&p.action==='directory'){
  const after=p.after??0;
  const finish=observeSurfaceDirectory(client,after);
  return Promise.resolve(client.growth(p)).then(result=>{
   finish?.(result);
   // The directory also contains a clique for every shared issue. Only
   // peer edges represent exchanges. Leave the shared response intact.
   if(area==='link'&&Array.isArray(result?.edges)){
    const pairs=new Map();
    for(const edge of result.edges){
     if(edge?.kind!=='peer')continue;
     const {from,to,at}=edge;
     if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<=0||to<=0||from===to||
        !Number.isFinite(at)||at<=0)continue;
     const key=Math.min(from,to)+':'+Math.max(from,to);
     if(!pairs.has(key)||pairs.get(key).at<at)pairs.set(key,edge);
    }
    return {...result,edges:[...pairs.values()]};
   }
   return result;
  },error=>{
   finish?.();
   throw error;
  });
 }
 const result=client.growth(p);
 if(!['room','agenda'].includes(p.action))return result;
 return Promise.resolve(result).then(row=>{
  if(row?.state!=='offline')return row;
  const c=client.connectionState?.();
  if(!c||c.stage==='none')return row;
  // A native account and the service session have separate lifetimes.
  // This text is local; never forward an authorization response to a view.
  const reason=c.blocked?'共创授权未完成，请在账号面板刷新':
   c.pending?'正在连接共创服务':
   [408,504].includes(c.http)?'共创响应超时，将自动重试':
   c.http===429?'共创服务繁忙，稍后自动重试':'共创连接中断，将自动重试';
  // A late retry after a long outage must not add a second room/hub poll
  // interval to the service deadline. A pending attempt is shared.
  const retryMs=c.pending?4000:Math.min(86400000,Math.max(0,c.retry_ms||0));
  return {...row,connectionNotice:'账号已登录，'+reason,...(retryMs?{retryMs}:{})};
 });
}
// A continuation only reads the directory. Bind it to the first page so a
// different account can never append its roster to the previous snapshot.
async function directoryPage(client,after,expected){
 const page=await client.growth({action:'directory',after});
 if(!page?.ok)return {ok:false,state:page?.state||'offline'};
 if(!Number.isSafeInteger(page.seat)||page.seat<1)return {ok:false,state:'unknown'};
 if(expected!==null&&(!Number.isSafeInteger(expected)||expected<1||page.seat!==expected))return {ok:false,state:'seatChanged'};
 const rows=page.seats;
 if(!Array.isArray(rows)||(page.more&&!rows.length))throw Error('成员目录缺少游标');
 let cursor=after;
 for(const row of rows){
  if(!Number.isSafeInteger(row?.id)||row.id<=cursor)throw Error('成员目录游标未前进');
  cursor=row.id;
 }
 return {ok:true,seat:page.seat,people:rows,peopleMore:!!page.more};
}
// AI-CHAIN: desktop.ipc -> hub.growth | 只观察已校验的公开目录分页（生长/Link/共创群共用），不另拉目录
// A page cannot stand for the whole directory. Keep only counters and working
// deadlines. The viewer and cursor are transient and never enter diagnostics.
const observations=new WeakMap();
const sampleLifetime=20000; // One community request timeout, not a presence lease.
function ensureObservationCache(client,isFirstPage){
 let cache=observations.get(client);
 if(!cache){
  if(!isFirstPage)return null;
  cache={};
  observations.set(client,cache);
  client.subscribe?.(signedIn=>{
   cache.pending=cache.next=null;
   cache.sample=signedIn?null:{state:'signedOut'};
  });
 }
 return cache;
}
function recordDirectoryPage(cache,sample,ticket,isFirstPage,result){
 if(cache.pending!==ticket)return;
 cache.pending=cache.next=null;
 if(!result?.ok){
  const state=['offline','signedOut','disabled','seatChanged'].includes(result?.state)?result.state:'unknown';
  cache.sample={state,at:Date.now()};
  return;
 }
 if(isFirstPage)sample.at=Date.now();
 // Same public seats as growth.mjs roster(). The server-wide count also
 // includes old tasks. Only an explicit joined flag admits a visible row.
 for(const row of result.people){
  if(typeof row.name!=='string'||!row.name.trim()||row.placeholder===true||row.unknown===true)continue;
  sample.visible++;
  if(typeof row.joined!=='boolean')sample.joinUnknown++;
  if(row.joined!==true)continue;
  sample.joined++;
  if(row.online===true)sample.online++;
  else if(row.online===false)sample.offline++;
  else sample.unknown++;
  if(row.online===true&&row.working===true&&Number.isSafeInteger(row.workingUntil)&&row.workingUntil>0)
   sample.leases.push({until:row.workingUntil});
 }
 if(result.peopleMore)cache.next={after:result.people.at(-1).id,seat:result.seat};
 sample.state=result.peopleMore?'partial':'live';
 cache.sample=sample;
}
function observeDirectory(client,{peopleAfter,peopleSeat,avatarSeat}){
 if(!Number.isSafeInteger(peopleAfter)||peopleAfter<0||Number.isSafeInteger(avatarSeat)&&avatarSeat>0)return;
 const isFirst=peopleAfter===0;
 const cache=ensureObservationCache(client,isFirst);
 if(!cache)return;
 if(!isFirst&&(cache.next?.after!==peopleAfter||cache.next.seat!==peopleSeat))return;
 const sample=isFirst?{at:Date.now(),visible:0,joined:0,joinUnknown:0,
  online:0,offline:0,unknown:0,leases:[]}:cache.sample;
 const ticket=cache.pending={};
 // A retry of the same cursor can supersede an in-flight read.
 if(isFirst)cache.next=null;
 return result=>recordDirectoryPage(cache,sample,ticket,isFirst,result);
}
function observeSurfaceDirectory(client,after){
 if(!Number.isSafeInteger(after)||after<0)return;
 const isFirst=after===0;
 const cache=ensureObservationCache(client,isFirst);
 if(!cache)return;
 if(!isFirst&&cache.next?.after!==after)return;
 const expectedSeat=isFirst?null:cache.next.seat;
 const sample=isFirst?{at:Date.now(),visible:0,joined:0,joinUnknown:0,
  online:0,offline:0,unknown:0,leases:[]}:cache.sample;
 const ticket=cache.pending={};
 if(isFirst)cache.next=null;
 return result=>{
  if(!result?.ok){
   recordDirectoryPage(cache,sample,ticket,isFirst,result);
   return;
  }
  if(!Number.isSafeInteger(result.seat)||result.seat<1){
   recordDirectoryPage(cache,sample,ticket,isFirst,{ok:false,state:'unknown'});
   return;
  }
  if(expectedSeat!==null&&result.seat!==expectedSeat){
   recordDirectoryPage(cache,sample,ticket,isFirst,{ok:false,state:'seatChanged'});
   return;
  }
  const rows=result.seats;
  if(!Array.isArray(rows)||(result.more&&!rows.length)){
   recordDirectoryPage(cache,sample,ticket,isFirst,{ok:false,state:'unknown'});
   return;
  }
  let cursor=after;
  for(const row of rows){
   if(!Number.isSafeInteger(row?.id)||row.id<=cursor){
    recordDirectoryPage(cache,sample,ticket,isFirst,{ok:false,state:'unknown'});
    return;
   }
   cursor=row.id;
  }
  recordDirectoryPage(cache,sample,ticket,isFirst,{ok:true,seat:result.seat,people:rows,peopleMore:!!result.more});
 };
}
function readGrowthObservation(client){
 const now=Date.now();
 const sample=client?.status?.()?.signedIn===false?{state:client.growthState?.()||'signedOut'}:observations.get(client)?.sample;
 let state=sample?.state||'unknown';
 const observedAt=sample?.at==null?null:new Date(sample.at).toISOString();
 if(sample?.at!=null&&['live','partial','offline','seatChanged','disabled','signedOut'].includes(state)
    &&(now<sample.at||now-sample.at>=sampleLifetime))state='stale';
 if(state!=='live')return {state,observedAt,visible:null,joined:null,joinUnknown:null,
  online:null,active:null,expired:null,offline:null,unknown:null};
 const {visible,joined,joinUnknown,online,offline,unknown,leases}=sample;
 let active=0,expired=0;
 for(const {until} of leases){
  if(until<=now)expired++;
  else active++;
 }
 return {state,observedAt,visible,joined,joinUnknown,online,active,expired,offline,unknown};
}
async function growthAgenda(client,updates,p,development){
 // 只通过 Link 的登录复核入口取稿。拒绝旧窗口或延迟消息中的审核指令。
 if(p.review!==undefined)throw Error('中枢只读，无权读取或处理投稿');
 const mapRows=viewer=>development?.readForMap?.(viewer)??development?.read()??[];
 if(p.localOnly===true)return {ok:true,localDevelopment:mapRows()};
 const finish=observeDirectory(client,p);
 try{
  const result=await readAgenda(client,updates,p);
  if(p.peopleAfter===0&&development){
   result.localAvailable=true;
   const local=mapRows(result.ok?result.seat:null);
   if(local.length)result.localDevelopment=local;
  }
  finish?.(result);
  return result;
 }catch(error){
  finish?.();
  throw error;
 }
}
async function readAgenda(client,updates,{seq,validUntil,issue,offset,member,peopleAfter,peopleSeat,avatarSeat}){
 if(Number.isSafeInteger(avatarSeat)&&avatarSeat>0||typeof avatarSeat==='string'&&/^os-[a-f0-9]{28}$/.test(avatarSeat))return growthSurface(client,'hub',{action:'avatar',seat:avatarSeat});
 if(Number.isSafeInteger(peopleAfter)&&peopleAfter>0)return directoryPage(client,peopleAfter,peopleSeat);
 const snapshot=await growthSurface(client,'hub',{action:'agenda',seq,validUntil,issue,offset,member});
 if(!snapshot.ok)return snapshot;
 let first=null;
 if(peopleAfter===0){
  const expectedSeat=Number.isSafeInteger(snapshot.seat)&&snapshot.seat>=1
   ?snapshot.seat
   :(Number.isSafeInteger(peopleSeat)&&peopleSeat>=1?peopleSeat:null);
  if(expectedSeat!==null||snapshot.unchanged===true)first=await directoryPage(client,0,expectedSeat);
  else first={ok:false,state:'unknown'};
 }
 if(first&&!first.ok)return first;
 // 本机回执仅在本机叠加，不发送到云端。版本名称不能证明本机已安装。
 const state=await updates?.call({action:'status'}).catch(()=>null);
 const {id,sequence,sourceCommit}=state?.release||{};
 let installation=id?{id,sequence,sourceCommit,phase:state.phase}:null;
 // A newer offer can replace the active release before its predecessor's
 // issue is read. Only project the preceding terminal identity, never its reason.
 const prior=state?.lastResult;
 if(prior?.id&&prior.id!==id&&['committed','rolled_back'].includes(prior.phase)){
  const {id,sequence,sourceCommit,phase}=prior;
  installation??={};
  installation.previous={id,sequence,sourceCommit,phase};
 }
 return {...snapshot,...first,installation};
}
module.exports={growthSurface,growthAgenda,readGrowthObservation};
