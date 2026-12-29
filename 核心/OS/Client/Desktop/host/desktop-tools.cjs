// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: createDesktopTools
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/desktop-tools.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {randomUUID}=require('node:crypto');


// This adapter is the only bridge from the portable Link tool to the local
// office. Keep credentials, transport failures and raw history on this side.
async function linoOffice(args,{readOffice,linkParticipation,callerSession,confirmRetirement,checkCancelled,authorize,signal,fail,progress}){
 const reject=()=>fail('INVALID_REQUEST','请按 Link 目录选择操作与外部工位。');
 const changed=()=>fail('LINK_CHANGED','办公室或工位已变化，请重新预检。');
 const fields= new Map([['pulse',[]],['participate',['choice']],['roster',[]],['recall',['query']],['review',['seat']],['retire',['seat','revision','summary']]]);
 const action=args?.action;
 let keys=fields.get(action);
 if(progress===true&&action==='progress'){
  if(!['terminal','read_file','grep_search','apply_patch','view_image','verify'].includes(args.tool)||
     !['start','running','done','failed'].includes(args.phase)||typeof args.id!=='string'||!/^[0-9a-f]{12}$/.test(args.id)||
     Object.keys(args).some(k=>!['action','tool','id','phase'].includes(k)))reject();
  fields.set('progress',['tool','id','phase']);
  keys=fields.get('progress');
 }
 const clean=(v,n)=>typeof v==='string'&&v.length<=n&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v);
 const seat=v=>typeof v==='string'&&/^ext-seat-[a-zA-Z0-9_-]{1,96}$/.test(v);
 const rev=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
 const count=n=>Number.isSafeInteger(n)&&n>=0?n:changed();
 if(!keys||Array.isArray(args)||Object.keys(args).some(k=>k!=='action'&&!keys.includes(k))||
    keys.includes('seat')&&!seat(args.seat)||action==='recall'&&!clean(args.query??'',80)||
    action==='retire'&&(!rev(args.revision)||!clean(args.summary,480)||!args.summary.trim()))reject();
 checkCancelled();
 const office=await readOffice?.();
 if(!office?.available||!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(office.origin)||!/^[a-f0-9]{32}$/.test(office.office_id))
   fail('HOST_NOT_READY','本机 Link 尚未就绪。');
 if(action==='participate'){
   if(!['local','public','other','decline'].includes(args.choice)||progress)reject();
   if(!await authorize())changed();
   checkCancelled();
   const participation=linkParticipation?.tool(callerSession,office.office_id,args);
   if(!participation)changed();
   return {participation};
 }
 const {origin}=office;
 async function request(payload){
  checkCancelled();
  const options={headers:{Origin:origin},redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(8000)]):AbortSignal.timeout(8000)};
  let data;
  try{
   const session=await fetch(origin+'/api/session',options);
   const csrf=session.ok&&(await session.json()).csrf;
   if(!csrf||typeof csrf!=='string')throw Error();
   const response=await fetch(origin+'/api/lino',{...options,method:'POST',body:JSON.stringify(payload),
    headers:{...options.headers,'X-Control-CSRF':csrf,'Content-Type':'application/json'}});
   if(response.ok)data=await response.json();
  }catch{
   checkCancelled();
   fail('LINK_UNAVAILABLE','未拿到 Link 回执。先查工位状态，避免重复提交。');
  }
  if(data?.office_id!==office.office_id||data?.ok!==true)changed();
  return data;
 }
 const review=async()=>{
  const r=await request({action:'review',seat:args.seat});
  if(!rev(r.revision)||r.seat!==args.seat||!clean(r.station,128)||!Array.isArray(r.scopes))changed();
  const counts={};
  for(const k of ['messages','quotes','agreements','tasks','documents','plans','checkpoints','memories'])counts[k]=count(r.counts?.[k]);
  return {seat:r.seat,station:r.station,revision:r.revision,counts,open_tasks:count(r.open_tasks),open_scopes:r.scopes.length};
 };
 if(action==='review')return review();
 if(action==='retire'){
  const current=await review();
  if(current.revision!==args.revision||current.open_tasks||current.open_scopes)changed();
  checkCancelled();
  const decision=await confirmRetirement({type:'warning',title:'Link · Lino',message:'回收外部工位「'+current.station+'」？',
   detail:'工位将停止接入，交接库仅保存提要和来源索引。\n'+current.seat+'\n\n'+args.summary,
   buttons:['取消','确认回收'],cancelId:0,defaultId:0,noLink:true});
  checkCancelled();
  if(decision?.response!==1)fail('CANCELLED','已取消回收。');
  const now=await readOffice(true);
  if(!now?.available||now.office_id!==office.office_id||now.origin!==origin||!await authorize())changed();
  const data=await request(args);
  if(data.seat!==args.seat||data.archived!==true)changed();
  return {archived:true,seat:args.seat};
 }
 const data=await request(args);
 if(action==='progress'){
   linkParticipation?.tool(callerSession,office.office_id,args);
   return {ok:true};
 }
 const participation=action==='pulse'?linkParticipation?.tool(callerSession,office.office_id,args):null;
 if(action==='pulse')return {...(participation?{participation}:{}),stations:count(data.stations),claims:count(data.claims),issues:count(data.issues),pending:count(data.pending)};
 if(action==='roster'&&Array.isArray(data.stations)){
  const roster=value=>{
   if(!Array.isArray(value?.stations))changed();
   return {total:count(value.total),stations:value.stations.slice(0,32).map(r=>{
    if(!seat(r?.seat)||!clean(r.name,128))changed();
    return {name:r.name,seat:r.seat,reviewable:r.reviewable===true};
   })};
  };
  return {...roster(data),...(data.recycle_bin?{recycle_bin:roster(data.recycle_bin)}:{})};
 }
 if(action==='recall'&&Array.isArray(data.items))return {items:data.items.slice(0,12).map(r=>{
  if(!['review','agreement','preference'].includes(r.kind)||!clean(r.fact,600))changed();
  return {kind:r.kind,fact:r.fact,stations:count(r.stations),evidence:count(r.evidence)};
 })};
 changed();
}

// Current-session module operations share the public runtime; legacy Link and
// Eyra composer actions remain compatible. Removed canvas/editor actions reject.
function createDesktopTools({surface,softwareAPI,modPackages,sessionId,readOffice,readProjectKnowledge,linkParticipation,authorizeLink=fn=>fn(),authorizeSession=()=>false,confirmRetirement=options=>require("electron").dialog.showMessageBox(options)}={}){
 const fail=(code,message)=>{throw Object.assign(Error(message),{code});};
 return {async call(p,callerSession,signal){
  if(callerSession!==sessionId&&!await authorizeSession(callerSession,p))fail('SESSION_CONFLICT','桌面能力需要当前 OS 或已绑定的程序会话。');
  if(!p||typeof p!=='object'||Array.isArray(p)||typeof p.action!=='string')fail('INVALID_REQUEST','桌面工具参数无效。');
  const checkCancelled=()=>{if(signal?.aborted)fail('CANCELLED','操作在执行前已取消。');};
  const navigate=page=>{checkCancelled();return surface.navigate(page);};
  if(p.action==='package'||p.action==='program'){
   if(!modPackages)fail('HOST_NOT_READY','包运行时尚未就绪。');
   const allowed=p.action==='package'?['capabilities','list','inspect','install','enable','disable','rollback','remove']:['open','close','describe','snapshot','invoke'];
   if(!allowed.includes(p.operation))fail('INVALID_REQUEST','未知包或程序操作。');
   if(p.action==='program'){
    const args=p.arguments;
    if(!args||typeof args.id!=='string'||!args.id.trim())fail('INVALID_PROGRAM_ARGUMENTS','请在 arguments.id 提供程序包 ID，例如 aieyra.center。');
    if(p.operation==='invoke'&&(typeof args.operation!=='string'||!args.operation.trim()||!args.arguments||typeof args.arguments!=='object'||Array.isArray(args.arguments)))
      fail('INVALID_PROGRAM_ARGUMENTS','program invoke 需要 arguments.operation 和对象 arguments.arguments。');
   }
   return modPackages.call({...p.arguments,action:'mod_'+p.operation},undefined,{signal});
  }
  if(['describe','modules','module','order','receipt'].includes(p.action)){
   if(!softwareAPI)fail('HOST_NOT_READY','软件操作接口尚未就绪。');
   return softwareAPI.call(p,callerSession,signal);
  }
  if(p.action==='lino_office'){
   if(!callerSession||callerSession===sessionId)fail('SESSION_CONFLICT','需要当前 Lino 程序会话。');
   return authorizeLink(()=>linoOffice(p.arguments,{readOffice,linkParticipation,callerSession,confirmRetirement,checkCancelled,signal,fail,progress:p.progress===true,
     authorize:()=>authorizeSession(callerSession,p)}));
  }
  if(p.action==='link_status')return authorizeLink(async()=>{
   checkCancelled();
   if(!readOffice)fail('HOST_NOT_READY','Link 办公室状态接口尚未就绪。');
   const row=await readOffice();checkCancelled();
   const available=row?.available===true,service=row?.service_state||'unknown';
   const connection={installed:row?.installed===true,available,hub_state:service};
   if(typeof row?.release==='string')connection.version=row.release;
   if(typeof row?.checked_at==='string')connection.checked_at=row.checked_at;
   // The native adapter also uses the office ID and origin. Never project those into a session.
   return {ok:true,available,connection,office:{service_state:service,desktop_state:row?.desktop_state||'unconfirmed'}};
  });
  if(p.action==='office_registry'||p.action==='office_knowledge')return authorizeLink(async()=>{
   checkCancelled();
   const query=p.query??'';
   if(typeof query!=='string'||query.length>250)fail('INVALID_QUERY','查询最多 250 字。');
   const value=await readProjectKnowledge(p.action==='office_knowledge'?query.trim():'');
   checkCancelled();
   const result={ok:true,project:value.project,stations:value.stations};
   if(p.action==='office_knowledge'){
    result.decisions=value.decisions;
    if(value.map)result.map=value.map;
   }
   return result;
  });
  if(p.action==='link_open')return authorizeLink(()=>{
   checkCancelled();
   if(!softwareAPI)fail('HOST_NOT_READY','软件操作接口尚未就绪。');
   // Old workspace callers omitted the ID. The receipt includes the generated ID for lookup.
   const id=p.request_id===undefined?randomUUID():p.request_id;
   return softwareAPI.call({action:'module',module:'link',operation:'open',request_id:id},callerSession,signal);
  });
  if(p.action==='eyra_open')return navigate('eyra');
  if(p.action==='eyra_close')return navigate('collapse-eyra');
  if (/^(canvas|editor)_/.test(p.action)) {
   fail('UNAVAILABLE', '此旧画布或编辑接口已退役。使用 software_api 的 action=package、operation=list 查询本机安装的程序包。');
  }
  fail('UNKNOWN_ACTION','未知的桌面工具。');
 }};
}
module.exports={createDesktopTools};
