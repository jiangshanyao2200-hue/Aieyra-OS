'use strict';
const {randomUUID,createHash}=require('node:crypto');
const fs=require('node:fs/promises');
const path=require('node:path');

const stationId=value=>typeof value==='string'&&/^[a-f0-9]{12}$/.test(value);
const publicTitle=value=>typeof value==='string'&&/^[\p{L}\p{N} ·与、_-]{1,52}$/u.test(value)&&value.trim()&&
 !/\b(?:Bearer|Basic)\s+\S+|\b(?:sk-[a-z0-9_-]{12,}|gh[pousr]_[a-z0-9_]{16,}|AKIA[A-Z0-9]{16}|AIza[\w-]{35})\b|(?:password|access[_-]?token|api[_-]?key|secret)\s+\S{6,}/i.test(value);
function publicRows(rows,leader){
 const refs=new Set(),shared=[];
 for(const row of rows){
  const {ref,worker,label,title,working,sharing,activity,by_account,consent}=row;
  if(sharing!=='public'||!stationId(worker)||!publicTitle(label)||!publicTitle(title)||typeof working!=='boolean'||
    typeof ref!=='string'||!/^(SCOPE-[1-9]\d{0,16}|(TASK|WORK)-[a-f0-9]{12})$/.test(ref)||refs.has(ref)||
    by_account&&(!stationId(consent)||worker===leader?.worker&&consent!==leader.consent))continue;
  refs.add(ref);
  const paths=[...new Set(row.paths.filter(p=>typeof p==='string'&&p.length<=230))].slice(0,128);
  shared.push({ref,worker,label,title,working,sharing,paths,
   activity:['planning','reading','editing','testing','reviewing','developing','idle','blocked'].includes(activity)?activity:working?'developing':'idle',
   ...(by_account?{by_account:true,consent}:{})});
 }
 return shared;
}

// Leave space under the 240 KiB apply limit for the signature, metadata
// and meter. Allocate complete row headers first, then paths round-robin.
function fitEntries(rows,limit){
 const entries=[],candidates=[];
 let budget=230*1024-2,omittedPaths=0;
 const ordered=rows.length>limit?rows.slice().sort((a,b)=>Number(b.working)-Number(a.working)):rows;
 for(const row of ordered){
  const item={...row,paths:[]};
  const size=Buffer.byteLength(JSON.stringify(item))+1;
  if(entries.length>=limit||size>budget)continue;
  budget-=size;
  entries.push(item);candidates.push(row.paths);omittedPaths+=row.paths.length;
 }
 for(let i=0;budget>0&&i<128;i++){
  let more=false;
  for(let j=0;j<entries.length;j++){
   const value=candidates[j][i];
   if(value===undefined)continue;
   more=true;
   const size=Buffer.byteLength(JSON.stringify(value))+1;
   if(size>budget)continue;
   entries[j].paths.push(value);budget-=size;omittedPaths--;
  }
  if(!more)break;
 }
 return {entries,omittedPaths,omittedEntries:rows.length-entries.length};
}

// The designated office and ordinary signed installations use disjoint feeds.
// A project binding or an admin login never substitutes for the two choices.
function linkAgenda({client,office,profile,fetchImpl=fetch,now=Date.now,interval=5000,verifyEnrollment=false,programRows=()=>[]}){
 let generation=0,closed=false,busy=false,last='',published=0,rows=[],lastRead=0,known,checked=0;
 let phase='idle',http=0,attempt=0,confirmed=false;
 let retryAt=0,failures=0,urgent=false,omittedEntries=0,omittedPaths=0,catalogScope='';
 let ownerSeat=0,ownedWorkers=new Set(),prefix='',publishedOffice='',stamped=0,mayHaveShared=false;
 let enrollmentAt=0,joined=false,rootConsent,leaderOnline;
 // leaderConnected is the office's active co-creation binding. The agent's
 // heartbeat is a separate observation and cannot revoke public consent.
 const hasBinding=()=>!!rootWorker&&!closed&&now()-lastRead<35000;
 const status=()=>({phase,http,attempt,lastRead,published,confirmed,leaderConnected:hasBinding(),
   relayAvailable,transmitted,renewals,lastCount,publicFiles,
   ...(retryAt>now()?{retryAt}:{}),...(omittedEntries||omittedPaths?{omittedEntries,omittedPaths}:{}),
   ...(hasBinding()&&typeof leaderOnline==='boolean'?{leaderOnline}:{}),
   ...(verifyEnrollment?{enrollmentAt,joined:enrollmentAt&&now()-enrollmentAt<90000?joined:null}:{})});
 const authorize=async view=>{
  if(!profile||!view?.office_id||!view.available||!/^http:\/\/127\.0\.0\.1:\d+$/.test(view.origin))return false;
  const p=JSON.parse(await fs.readFile(path.join(profile,'os-agenda.json'),'utf8'));
  return p.project==='os'&&p.publish===true&&p.office_id===view.office_id;
 };
 // Never carry an account-named participation decision into a different login.
 // Only the first signed installation scope is kept. A fresh consent rotates the key.
 async function ownsConsent(view,row,scope){
  if(!row.by_account)return true;
  if(!profile||!/^[a-f0-9]{12}$/.test(row.consent))return false;
  const key=createHash('sha256').update(JSON.stringify([view.office_id,row.worker,row.consent])).digest('hex');
  const file=path.join(profile,'link-agenda-owners',key);
  try{
   await fs.mkdir(path.dirname(file),{recursive:true});
   try{await fs.writeFile(file,scope,{flag:'wx',mode:0o600});}
   catch(e){if(e.code!=='EEXIST')return false;}
   return await fs.readFile(file,'utf8')===scope;
  }catch{return false;}
 }
 let rootWorker,revision=0,localKey='',syncing,queued,enrollmentCheck;
 // One local source feeds both the OS center and its allowlisted public
 // projection. No other worker uploads, and the UI never owns a timer here.
 let localCache,ack,measuredAt,meterCache,relayAvailable=false,mapReceipt;
 let transmitted=0,renewals=0,lastCount=0,publicFiles=0;
 const resetFeed=()=>{
  ack=localCache=measuredAt=meterCache=mapReceipt=undefined;
  relayAvailable=false;lastCount=publicFiles=0;
 };
 function clearOwner(){ownerSeat=0;ownedWorkers.clear();enrollmentAt=0;joined=false;prefix='';enrollmentCheck=undefined;}
 function clearLocal(){
  clearOwner();resetFeed();last='';rows=[];lastRead=0;rootWorker=undefined;revision++;localKey='';
  queued=undefined;confirmed=false;syncing?.reads.abort();
 }
 const current=({turn,rev})=>!closed&&turn===generation&&rev===revision&&now()-lastRead<35000;
 async function readBoard(turn){
  attempt=now();
  try{
   const view=await office();
   if(turn!==generation||closed)return;
   if(!view?.available||!view.office_id||!/^http:\/\/127\.0\.0\.1:\d+$/.test(view.origin)){clearLocal();phase='office-offline';return;}
   if(view.office_id!==publishedOffice)mapReceipt=undefined;
   const publish=await authorize(view).catch(()=>false);
   if(turn!==generation||closed)return;
   confirmed=publish;
   const keyOfOffice=view.office_id+'@'+view.origin;
   const previous=localCache?.office===keyOfOffice?localCache:null;
   const res=await fetchImpl(view.origin+'/api/station-board?project=os&view=agenda',{
    redirect:'error',signal:AbortSignal.timeout(4500),cache:'no-store',
    ...(previous?{headers:{'If-None-Match':previous.tag}}:{})});
   if(turn!==generation||closed)return;
   const reuse=res.status===304&&previous;
   if(!res.ok&&!reuse){clearLocal();phase='office-offline';return;}
   const board=reuse?previous.board:await res.json();
   if(turn!==generation||closed)return;
   if(board.project!=='os'||board.agenda_policy!=='os-agenda/2'||!Array.isArray(board.development)){
    clearLocal();phase='restricted';return;
   }
   if(publishedOffice!==view.office_id){last='';prefix='';clearOwner();resetFeed();publishedOffice=view.office_id;}
   const tag=reuse?previous.tag:res.headers?.get?.('etag');
   localCache=tag?{office:keyOfOffice,board,tag}:undefined;
   rows=[...board.development,...programRows(view.office_id)].filter(r=>r&&(r.sharing==='public'||r.sharing==='local')&&Array.isArray(r.paths))
     .map(({ref,worker,label,title,paths,working,sharing,activity,brief,pending,by_account,consent})=>({ref,worker,label,title,paths,working,sharing,activity,
       ...(brief?{brief}:{}),...(pending===true?{pending:true}:{}),
       ...(sharing==='public'&&by_account===true?{by_account:true,consent}:{})}));
   lastRead=now();
   const candidate=board.co_creation_leader;
   const leader=candidate?.role==='leader'&&stationId(candidate.worker)&&stationId(candidate.consent)
     ?{role:'leader',worker:candidate.worker,consent:candidate.consent}:null;
   if(rootWorker!==leader?.worker||rootConsent!==leader?.consent){clearOwner();last='';}
   rootWorker=leader?.worker;
   rootConsent=leader?.consent;
   leaderOnline=candidate?.online;
   // The local brief may contain user text. Only the service's approved title
   // and the public catalog projection can cross the office boundary.
   const shared=leader||publish?publicRows(rows,leader):[];
   if(!leader)clearOwner();
   const key=createHash('sha256').update(JSON.stringify([view.office_id,publish,leader,shared])).digest('hex');
   if(key!==localKey){
    mapReceipt=undefined;
    if(ack&&(!leader&&ack.leader||shared.length<ack.count))urgent=true;
    localKey=key;revision++;
   }
   return {view,publish,leader,shared,turn,rev:revision};
  }catch{
   if(turn===generation){clearLocal();phase='office-offline';}
   return;
  }
 }
 async function sample(){
  if(closed||busy)return;
  let payload,turn;
  busy=true;
  try{
   // A login notification during a local read invalidates that read. Pick
   // up the latest account now, without waiting for the polling interval.
   do{
    turn=generation;
    payload=await readBoard(turn);
   }while(!closed&&turn!==generation);
  }finally{busy=false;}
  if(!payload||!current(payload))return;
  // Keep polling the office during a slow sync. Only a newer snapshot may
  // follow the in-flight one, never a second copy of the same signed write.
  if(syncing){
   if(syncing.rev!==payload.rev||syncing.turn!==payload.turn){
    queued=payload;
    // Superseded permission checks must not hold up withdrawal. Never
    // interrupt a signed publication whose outcome still needs a reply.
    if(syncing.turn!==payload.turn||syncing.view.office_id!==payload.view.office_id||
       syncing.publish!==payload.publish||syncing.leader?.worker!==payload.leader?.worker||
       syncing.leader?.consent!==payload.leader?.consent)syncing.reads.abort();
   }
   return;
  }
  try{
   while(payload&&current(payload)){
    syncing={...payload,reads:new AbortController()};
    await sync(syncing);
    payload=queued;
    queued=undefined;
   }
  }finally{syncing=undefined;}
 }
 async function verifyMember(payload){
  const {seat,mine}=enrollmentCheck;
  phase='membership';
  const state=await client.growth({action:'agenda'},payload.reads.signal);
  if(!current(payload))return;
  if(!state?.ok||state.seat!==seat){
   if(state?.state!=='offline'){clearOwner();last='';}
   phase='membership-unavailable';return;
  }
  enrollmentAt=now();joined=state.joined===true;
  // Paused leaders still need their own opt-in control, but no attribution.
  ownerSeat=seat;ownedWorkers=joined?mine:new Set();
  enrollmentCheck=undefined;phase='current';
 }
 function backoff(delay){
  const step=Math.min(60000,5000*2**Math.min(failures++,4));
  retryAt=now()+Math.max(step,Number.isFinite(delay)?delay:0)+Math.floor(Math.random()*1000);
 }
 async function sync(payload){
  const {view,publish,leader,shared}=payload;
  try{
   if(!leader&&!mayHaveShared&&!publish){last='';phase='local';return;}
   if(retryAt>now()){
    // A pending publication may already be live. Let one withdrawal
    // through immediately without creating an unbounded retry loop.
    if(!urgent||shared.length&&leader&&(!ack||shared.length>=ack.count)){phase='backoff';return;}
    urgent=false;
   }
   http=0;
   phase='login';
   if(client.growthState()!=='live'){
    mapReceipt=undefined;
    if(client.growthState()==='offline'){
     await client.growth({action:'availability'});
     if(current(payload)&&client.growthState()==='offline'){urgent=mayHaveShared&&!!shared.length;backoff();}
    }
    return;
   }
   const core=profile&&path.basename(profile)==='Link Office'&&path.basename(path.dirname(profile))==='Programs'
     ?path.resolve(profile,'../..'):undefined;
   // Polling the office must not scan the node ledger every five seconds.
   const eligible=publish&&core&&(leader||shared.length);
   if(eligible&&(measuredAt===undefined||now()<measuredAt||now()-measuredAt>=30000)){
    const sample=await officeMeter(core);
    if(!current(payload))return;
    meterCache=sample;measuredAt=now();
   }
   const meter=eligible?meterCache:undefined;
   if(!current(payload))return;
   // readBoard already compared this exact snapshot. Don't serialize or
   // retain another copy of hundreds of path lists while waiting on Cloud.
   const fingerprint=JSON.stringify([payload.rev,meter]);
   const same=fingerprint===last;
   const age=now()-published;
   if(same&&(!(leader||relayAvailable&&shared.length)||age>=0&&age<(ack?75000:30000))){
    if(enrollmentCheck)await verifyMember(payload);
    else phase=!leader&&publish&&shared.length&&!relayAvailable?'leader-required':'current';
    return;
   }
   // A signed renewal names only the exact last accepted snapshot. On
   // restart, lost acknowledgement or expiry, send the current set once.
   if(same&&ack&&age>=0&&age<165000){
    phase='renewing';
    const previous=ack;
    const display=mapReceipt;
    mapReceipt=undefined;
    stamped=Math.max(now(),stamped+1);
    ack=undefined;last='';
    const reply=await client.growth({...previous.header,at:stamped,renew:previous.stamp,request:randomUUID()});
    if(!current(payload))return;
    if(reply?.ok&&reply.renewed&&!reply.paused){
     ack={...previous,stamp:stamped};last=fingerprint;published=now();renewals++;
     if(display&&reply.updated!==false&&previous.header.relay&&display.stamp===previous.stamp&&display.seat===previous.header.seat)
      mapReceipt={...display,stamp:stamped};
     failures=retryAt=0;phase='current';
     if(leader&&verifyEnrollment){
      enrollmentCheck={seat:ownerSeat,mine:ownedWorkers};
      await verifyMember(payload);
     }
     return;
    }
    if(!reply?.refresh){phase=reply?.paused?'paused':'publishing-failed';backoff();return;}
   }
   mapReceipt=undefined;
   phase='binding';
   const identity=await client.growth({action:'binding'},payload.reads.signal);
   if(!current(payload))return;
   if(!identity?.ok){phase=identity?.state==='offline'?'binding-offline':'binding-failed';backoff();return;}
   if(!Number.isSafeInteger(identity.seat)||identity.seat<1||
      (publish&&(!identity.admin||!identity.canMerge))||
      (!publish&&!/^[a-f0-9]{16}$/.test(identity.agendaScope))){clearOwner();phase='restricted';return;}
   if(ownerSeat&&ownerSeat!==identity.seat)clearOwner();
   relayAvailable=publish&&identity.hubRelay===1;
   // Only the designated, verified installation can relay without a
   // leader. This creates neither a member nor a permission to submit.
   const relay=relayAvailable&&!leader;
   const candidates=leader||relay?shared:[];
   const scope=identity.agendaScope;
   const accepted=!leader||/^[a-f0-9]{16}$/.test(scope)&&await ownsConsent(view,{...leader,by_account:true},scope);
   if(!current(payload))return;
   if(!accepted){
    clearOwner();phase='restricted';return;
   }
   prefix=publish?'':scope;
   if(candidates.some(row=>row.paths.length)&&(!known||catalogScope!==scope||now()-checked>600000||checked>now())){
    phase='catalog';
    const set=new Set();
    let offset=0;
    for(;;){
     const page=await client.growth({action:'catalog',offset},payload.reads.signal);
     // Ordinary title/activity edits can share this directory. A changed
     // authority or a lost board invalidates even a late, successful page.
     if(payload.reads.signal.aborted)return;
     if(!page?.ok||page.seat!==identity.seat||!Array.isArray(page.files)||page.files.length>800||offset+page.files.length>100000){
      if(current(payload)){phase='catalog-failed';backoff();}
      return;
     }
     for(const f of page.files)if(typeof f?.path==='string')set.add(f.path);
     if(!page.more)break;
     if(!page.files.length){if(current(payload)){phase='catalog-failed';backoff();}return;}
     offset+=page.files.length;
    }
    known=set;checked=now();catalogScope=scope;
   }
   if(!current(payload))return;
   const allowed=[],mine=new Set(leader?[leader.worker]:[]),decisions=new Map();
   for(const row of candidates){
    if(!current(payload))return;
    if(row.by_account){
     const key=row.worker+row.consent;
     if(!decisions.has(key))decisions.set(key,await ownsConsent(view,row,scope));
     if(!decisions.get(key))continue;
    }
    const {consent,by_account,...r}=row;
    if(by_account)mine.add(row.worker);
    // The designated hub can share a website byline decision after the
    // local account binding check. No consent key or account name travels.
    const credit=publish&&identity.siteCredit===1?{siteCredit:by_account===true}:{};
    allowed.push({...r,...credit,...(by_account&&(!publish||row.worker===leader?.worker)?{by_account:true}:{}),
      paths:r.paths.filter(p=>known?.has(p))});
   }
   if(!current(payload))return;
   // An older cloud does not advertise support for 500 designated rows.
   const advertised=identity.agendaLimits?.[publish?'office':'station'];
   const limit=Number.isSafeInteger(advertised)&&advertised>0?Math.min(advertised,publish?500:40):publish?180:40;
   const fitted=fitEntries(allowed,limit),entries=fitted.entries;
   omittedEntries=fitted.omittedEntries;omittedPaths=fitted.omittedPaths;
   phase='publishing';
   stamped=Math.max(now(),stamped+1);
   // A later read may revert to the last confirmed contents before this
   // upload returns. In that case the old fingerprint no longer proves it.
   last='';ack=undefined;enrollmentCheck=undefined;mayHaveShared=true;urgent=!!entries.length;
   const header={action:publish?'link_agenda':'station_agenda',seat:identity.seat,project:'os',policy:'os-agenda/2',
    ...(relay?{relay:true}:{}),...(leader?{leader:{role:'leader',worker:leader.worker,enroll:true,
      ...(entries.some(r=>r.worker===leader.worker&&r.by_account)?{accountCard:true}:{})}}:{})};
   const reply=await client.growth({...header,at:stamped,entries,
    ...(meter&&(leader||relay&&entries.length)?{meter}:{}),request:randomUUID()});
   if(!current(payload))return;
   if(!reply?.ok||reply.updated===false){phase='publishing-failed';backoff();return;}
   failures=retryAt=0;
   last=fingerprint;mayHaveShared=!!leader||!!entries.length;published=now();phase='current';
   transmitted++;lastCount=reply.entries??entries.length;publicFiles=reply.files??0;
   if(reply.paused){phase='paused';last='';backoff(60000);return;}
   // The designated relay never establishes membership. Keep a local
   // display association only for consent-checked rows in this receipt,
   // excluding uncredited siblings and rows omitted by the byte limit.
   if(relay&&typeof scope==='string'&&/^[a-f0-9]{16}$/.test(scope)&&reply.updated===true&&
      (reply.entries===undefined||reply.entries===entries.length)){
    const sent=new Set(entries.map(r=>r.ref)),credits=new Map();
    for(const r of candidates)if(r.by_account&&sent.has(r.ref)&&decisions.get(r.worker+r.consent))
     credits.set(r.ref,r.worker+r.consent);
    if(credits.size)mapReceipt={seat:identity.seat,stamp:stamped,credits};
   }
   if(!leader&&publish&&shared.length&&!relayAvailable)phase='leader-required';
   if(identity.agendaRenew===1&&mayHaveShared)ack={header,stamp:stamped,leader:!!leader,count:entries.length};
   // A paused membership may acknowledge an empty snapshot. Check the actual
   // signed-in seat separately, and retain only a boolean and its freshness.
   if(leader&&verifyEnrollment&&(!enrollmentAt||now()-enrollmentAt>=60000)){
    enrollmentCheck={seat:identity.seat,mine};
    await verifyMember(payload);
    return;
   }
   ownerSeat=leader?identity.seat:0;
   ownedWorkers=ownerSeat&&(!verifyEnrollment||joined)?mine:new Set();
  }catch(error){
   // Diagnostics contain no identifiers, user input, path, server text or credentials.
   if(current(payload)){
    http=Number.isInteger(error?.status)?error.status:0;
    if(http===429||http>=500||error?.code==='cloud_unavailable'||error?.code==='cloud_cooldown'||error?.name==='TypeError'){
     backoff(error?.retryAfterMs);
    }
    const reason=String(error?.message||'');
    phase+=/safeStorage|decrypt|ciphertext/i.test(reason)?'-storage':/安装凭据|系统凭据/.test(reason)?'-installation':
     /user-data|路径/.test(reason)?'-path':error?.code==='cloud_unavailable'?'-offline':
     error?.name==='TypeError'?'-type':error?.name==='ReferenceError'?'-reference':'-failed';
   }
  }
 }
 function reset(){
  generation++;clearOwner();mayHaveShared=false;last='';prefix='';published=0;known=null;clearLocal();
  retryAt=failures=omittedEntries=omittedPaths=0;urgent=false;catalogScope='';
 }
 const unsubscribe=client.subscribe(()=>{reset();void sample();});
 const timer=setInterval(()=>void sample(),interval);timer.unref?.();
 // Expire activity attribution, never infer a different owner from a lease.
 const hasOwner=()=>ownerSeat&&(!verifyEnrollment||now()-enrollmentAt<90000);
 const localStatus=()=>({phase,leaderConnected:hasBinding(),
  ...(hasBinding()?{worker:rootWorker,...(ownerSeat?{member:ownerSeat}:{}),
    ...(typeof leaderOnline==='boolean'?{leaderOnline}:{})}:{})});
 const read=()=>!closed&&now()-lastRead<35000?rows.map(({consent,by_account,...r})=>({...r,validUntil:lastRead+35000,
   ...(hasOwner()&&r.sharing==='public'&&ownedWorkers.has(r.worker)?{member:ownerSeat}:{}),
  ...(prefix&&r.sharing==='public'?{publicSeat:'os-'+prefix+r.worker,publicRef:prefix+'-'+r.ref}:{})})):[];
 function readForMap(viewer){
  const local=read(),receipt=mapReceipt,age=now()-published;
  if(!receipt||!confirmed||!relayAvailable||rootWorker||phase!=='current'||now()<lastRead||age<0||age>=90000||
     (viewer!==undefined&&viewer!==receipt.seat)||client.growthState()!=='live')return local;
  for(let i=0;i<local.length;i++){
   const r=rows[i];
   if(r.sharing==='public'&&r.by_account&&receipt.credits.get(r.ref)===r.worker+r.consent)
    local[i].displayMember=receipt.seat;
  }
  return local;
 }
 return {sample,status,localStatus,read,readForMap,close(){closed=true;reset();clearInterval(timer);unsubscribe?.();}};
}
// Only the designated OS office aggregates its OS node ledger. Unknown,
// estimated and unassigned usage never leave the desktop.
async function officeMeter(profile){
 let db;
 try{
  const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../../../../../中枢/AIDEBUG/cultivation-store.mjs'));
  const {cultivationFile}=await import(url.href);
  const file=cultivationFile(profile);
  await fs.access(file);
  db=new (require('node:sqlite').DatabaseSync)(file,{readOnly:true});
  const scoped=` FROM receipt r JOIN supply s ON r.sid=s.id
    WHERE r.node NOT IN ('','unassigned') AND r.inp+r.outp>0 AND
    ((s.mode='external' AND r.source='claimed') OR (s.mode='local' AND r.source='metered'))`;
  db.exec('BEGIN');
  const summary=db.prepare(`SELECT coalesce(sum(CASE WHEN r.source='metered' THEN r.inp+r.outp ELSE 0 END),0) tokens,
    coalesce(sum(CASE WHEN r.source='claimed' THEN r.inp+r.outp ELSE 0 END),0) claimed,max(r.at) lastAt`+scoped).get();
  if(!summary?.lastAt)return;
  const recent=db.prepare('SELECT r.at,r.inp+r.outp tokens,r.source'+scoped+' ORDER BY r.at DESC,r.rowid DESC LIMIT 8').all();
  return {...summary,recent};
 }catch{return;}finally{db?.close();}
}
module.exports={linkAgenda,officeMeter};
