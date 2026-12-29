// One contributor can have different demonstrated abilities in each domain.
// These levels only qualify evidence. None is a permission to execute code.
export const domains={engineering:'工程修复',interface:'界面交互',analysis:'分析评审',tools:'工具执行',knowledge:'资料整理'};
export const levels=['观察','复现','测试','隔离候选','独立复核'];
export const kinds=['signal','reproduce','test','candidate','review'];
export const catalog=[
 {id:'swe',name:'SWE-bench',domain:'engineering',url:'https://www.swebench.com/'},
 {id:'bfcl',name:'BFCL V4',domain:'tools',url:'https://gorilla.cs.berkeley.edu/leaderboard.html'},
 {id:'tbench',name:'Terminal-Bench 2.0',domain:'tools',url:'https://www.tbench.ai/leaderboard/terminal-bench/2.0'},
 {id:'livecode',name:'LiveCodeBench',domain:'engineering',url:'https://livecodebench.github.io/leaderboard.html'},
 {id:'arena',name:'Arena Code',domain:'interface',url:'https://arena.ai/leaderboard/code'}
];
export const roleHints={
 matrix:'os.matrix',browser:'browser.surface',workspace:'workspace.canvas',settings:'settings.main',operations:'operations.canvas',
 link:'link.canvas',center:'hub.map',executor:'executor.entry',execution:'executor.entry',eyra:'os.home',
 image:'workspace.artist',Iris:'workspace.artist',iris:'workspace.artist',project:'code.canvas',code:'code.canvas'
};
export function rank(samples,cap=0,active=false,now=Date.now()){
 const since=now-90*86400000;
 const rows=samples.filter(v=>v.at>=since&&v.at<=now&&['accepted','rejected','reverted'].includes(v.state));
 const n=rows.length,wins=rows.filter(r=>r.state==='accepted').length;
 const ratio=n?wins/n:null;
 // Wilson lower confidence limit. Small perfect runs do not unlock high-risk roles.
 const z=1.96,z2=z*z;
 const low=n?(ratio+z2/(2*n)-z*Math.sqrt((ratio*(1-ratio)+z2/(4*n))/n))/(1+z2/n):0;
 const rollback=rows.some(r=>r.state==='reverted');
 const passed=rows.filter(r=>r.state==='accepted');
 // A stack of trivial observations can unlock reproduction only. Advancing
 // further requires independently verified work at the previous complexity.
 const depth=[2,3,5,8].findIndex((need,i)=>passed.filter(v=>kinds.indexOf(v.kind)>=i).length<need);
 const ceiling=depth<0?4:depth;
 const statistical=rollback?0:n>=30&&low>=.85?4:n>=15&&low>=.75?3:n>=6&&low>=.55?2:n>=2&&low>=.3?1:0;
 const measured=Math.min(statistical,ceiling);
 const tier=active&&Number.isInteger(cap)&&cap>=0&&cap<=4?Math.min(measured,cap):0;
 return {n,wins,rollback,measured,cap,tier,since,lastReviewedAt:n?Math.max(...rows.map(r=>r.at)):null,depth:ceiling,version:2,allowed:kinds.slice(0,tier+1),percent:n?Math.round(100*ratio):null,lower:Math.round(100*low),label:levels[tier]};
}
export function route(tier,kind){
 const need=kinds.indexOf(kind);
 return Number.isInteger(tier)&&tier>=0&&tier<=4&&need>=0&&need<=tier;
}
// Public references are context for the owner only. Exact model and version are
// required. A harness result must never silently become a bare model ranking.
export function reference(item,identity,now=Date.now()){
 const src=catalog.find(r=>r.id===item?.source);
 if(!src||item.model!==identity.model||item.version!==identity.version||!item.suite?.trim()||
   !Number.isInteger(item.place)||item.place<1||item.place>1000000||!Number.isSafeInteger(item.at)||item.at<=0||item.at>now)return null;
 return {source:src.id,name:src.name,url:src.url,domain:src.domain,suite:item.suite,place:item.place,at:item.at,
   stale:now-item.at>45*86400000,scope:'reference'};
}


// Recommendations are review tasks. They cannot write files, reserve work,
// change a score or start a program.
const suitableAxes={
 engineering:['correct','stable','recovery','binding','maintain'],interface:['layout','input','motion','clarity','access'],
 tools:['latency','frames','resources','isolation'],analysis:['stable','state','recovery','evidence'],knowledge:['binding','clarity','maintain','evidence']
};
export const publicHandoffFields=[
 'project','task','role','phase','checkpoint_version','last_active_at',
 'remaining_steps','evidence_ref','permission','conflict','owner','scope_paths','recovery_condition',
 'binding_invalid','binding_version','transport','runtime_state'
];
const INVALID_TRANSPORTS=new Set(['revoked','invalidated']);
const OPEN_PHASES=new Set(['doing','paused','blocked','interrupted','ready']);
const parseBindingVersion=v=>Number.isInteger(v)&&v>0?v:null;
const normTransport=v=>typeof v==='string'?v.trim().toLowerCase().slice(0,32):'';
const dedupeStrings=(a,b,max=24)=>[...new Set([...(a||[]),...(b||[])].filter(Boolean))].slice(0,max);
function dedupeHandoffs(list){
 const byKey=new Map();
 for(const item of list){
  const k=item.task?item.project+':'+item.task:'__anon_'+byKey.size;
  const prev=byKey.get(k);
  if(!prev){byKey.set(k,item);continue;}
  const newer=(item.checkpoint_version>prev.checkpoint_version)||
   (item.checkpoint_version===prev.checkpoint_version&&(item.last_active_at??-1)>(prev.last_active_at??-1));
  const base=newer?item:prev;
  const other=newer?prev:item;
  const conflicts=[];
  if(prev.owner!==item.owner)conflicts.push('负责人记录不一致');
  if((prev.scope_paths.length||item.scope_paths.length)&&!sameScope(prev.scope_paths,item.scope_paths))conflicts.push('工单范围不一致');
  const mergedTransport=INVALID_TRANSPORTS.has(prev.transport)?prev.transport:
   INVALID_TRANSPORTS.has(item.transport)?item.transport:base.transport;
  const mergedPerm=(prev.permission===false||item.permission===false)?false:
   (prev.permission===true&&item.permission===true?true:null);
  byKey.set(k,{
   ...base,
   phase:OPEN_PHASES.has(other.phase)?base.phase:other.phase,
   owner:base.owner||other.owner,
   permission:mergedPerm,
   binding_invalid:prev.binding_invalid||item.binding_invalid,
   binding_version_conflict:prev.binding_version_conflict||item.binding_version_conflict||
    (prev.binding_version!==null&&item.binding_version!==null&&prev.binding_version!==item.binding_version),
   transport:mergedTransport,
   binding_version:base.binding_version??other.binding_version,
   conflict:dedupeStrings([...prev.conflict,...item.conflict],conflicts,6),
   scope_paths:[...new Set([...prev.scope_paths,...item.scope_paths])],
   remaining_steps:base.remaining_steps.length?base.remaining_steps:other.remaining_steps,
   evidence_ref:base.evidence_ref||other.evidence_ref,
   recovery_condition:base.recovery_condition||other.recovery_condition,
   pause_reason:base.pause_reason||other.pause_reason
  });
 }
 return [...byKey.values()];
}
function resumePhaseRank(t){
 if(t.phase==='doing'||t.phase==='ready')return 4;
 if(t.phase==='paused')return (t.pause_reason||t.recovery_condition)?3:2;
 if(t.phase==='interrupted')return 1;
 if(t.phase==='blocked')return 0;
 return 0;
}
// Scope expressions are project-relative Windows paths, never glob patterns.
// Reject ambiguous components instead of silently dropping part of a boundary.
function scopePath(value){
 if(typeof value!=='string'||!value||value.length>512||/^[\\/]|[<>:"|?*\x00-\x1f]/.test(value))return '';
 const parts=value.replaceAll('\\','/').split('/').filter(p=>p&&p!=='.');
 if(parts.some(p=>/^\s|[. ]$|~\d+(?:\.|$)|^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p)))return '';
 return parts.join('/');
}
export function workPaths(list){
 if(!Array.isArray(list)||!list.length||list.length>24)return null;
 const paths=new Map();
 for(const p of list){
  const path=scopePath(p);
  if(!path)return null;
  paths.set(path.toLowerCase(),path);
 }
 return [...paths.values()];
}
function pathsOverlap(a,b){
 const x=scopePath(a).toLowerCase(),y=scopePath(b).toLowerCase();
 return !x||!y||x===y||x.startsWith(y+'/')||y.startsWith(x+'/');
}
function sameScope(a,b){
 const left=workPaths(a)?.map(p=>p.toLowerCase()),right=workPaths(b);
 return !!(left&&right&&left.length===right.length&&right.every(p=>left.includes(p.toLowerCase())));
}
function sanitizeHandoff(item){
 if(!item||typeof item!=='object')return null;
 const out={};
 for(const k of publicHandoffFields){
  if(item[k]!==undefined)out[k]=item[k];
 }
 const ckpt=item.checkpoint&&typeof item.checkpoint==='object'?item.checkpoint:null;
 const taskId=out.task||(typeof item.id==='string'?item.id:'');
 if(!taskId&&!out.node)return null;
 const pauseReason=typeof item.pause_reason==='string'&&item.pause_reason.trim()?item.pause_reason.trim().slice(0,240):
  (typeof item.reason==='string'&&item.reason.trim()?item.reason.trim().slice(0,240):'');
 const flatTaskBV=parseBindingVersion(out.binding_version);
 const nestedCkptBV=parseBindingVersion(ckpt?.binding_version);
 const taskBindingVersionConflict=flatTaskBV!==null&&nestedCkptBV!==null&&flatTaskBV!==nestedCkptBV;
 const ckptBindingVersion=nestedCkptBV??flatTaskBV;
 const rawCkptVer=out.checkpoint_version??ckpt?.version;
 const rawStatus=typeof item.status==='string'?item.status.trim().toLowerCase():'';
 const statusTerminal=Boolean(rawStatus&&!OPEN_PHASES.has(rawStatus));
 const ckptState=typeof ckpt?.state==='string'?ckpt.state.trim().toLowerCase():'';
 const rawPhase=statusTerminal?rawStatus:ckptState&&ckptState!=='none'&&!OPEN_PHASES.has(ckptState)?ckptState:
  (out.phase??(ckptState==='paused'||ckptState==='blocked'?ckptState:(rawStatus||'doing')));
 const rawActiveAt=out.last_active_at??ckpt?.updated;
 const rawScopePaths=out.scope_paths??item.write_paths;
 const taskTransports=[out.transport,ckpt?.transport].map(normTransport).filter(Boolean);
 const taskTransport=taskTransports.find(v=>INVALID_TRANSPORTS.has(v))||taskTransports[0]||'';
 return {
  project:String(out.project||'os'),
  task:String(taskId||''),
  role:String(out.role||''),
  phase:String(rawPhase||'doing'),
  checkpoint_version:Number.isInteger(rawCkptVer)&&rawCkptVer>=0?rawCkptVer:0,
  last_active_at:Number.isFinite(rawActiveAt)?rawActiveAt:null,
  remaining_steps:Array.isArray(out.remaining_steps)?out.remaining_steps.map(v=>String(v).slice(0,180)).slice(0,8):
   (typeof out.remaining_steps==='string'&&out.remaining_steps.trim()?[out.remaining_steps.trim().slice(0,180)]:[]),
  evidence_ref:typeof out.evidence_ref==='string'?out.evidence_ref.slice(0,180):'',
  permission:out.permission===true?true:out.permission===false?false:null,
  conflict:Array.isArray(out.conflict)?out.conflict.map(v=>String(v).slice(0,120)).slice(0,6):
   (typeof out.conflict==='string'&&out.conflict.trim()?[out.conflict.trim().slice(0,120)]:[]),
  owner:String(out.owner||'').trim(),
  scope_paths:Array.isArray(rawScopePaths)?rawScopePaths.map(p=>typeof p==='string'?p:''):[],
  recovery_condition:typeof out.recovery_condition==='string'?out.recovery_condition.trim().slice(0,240):'',
  pause_reason:pauseReason,
  binding_invalid:out.binding_invalid===true||ckpt?.binding_invalid===true,
  binding_version:ckptBindingVersion,
  binding_version_conflict:taskBindingVersionConflict,
  transport:taskTransport,
  runtime_state:typeof out.runtime_state==='string'?out.runtime_state.trim().toLowerCase().slice(0,32):''
 };
}

// Historical or imported snapshots can outlive a cap reduction. A recommendation
// never authorizes writes, and missing capability evidence permits observation only.
function effectiveRank(identity,rank,node){
 const valid=v=>Number.isInteger(v)&&v>=0&&v<kinds.length;
 const cap=valid(rank?.cap)?rank.cap:0;
 const measured=rank?.measured===undefined?rank?.tier:rank.measured;
 const tier=identity.status==='active'&&!rank?.rollback&&valid(rank?.tier)&&valid(measured)
  ?Math.min(rank.tier,measured,cap,node.critical?2:4):0;
 return {cap,tier,rollback:!!rank?.rollback};
}
function alreadyCovered(node){
 return node.credibility!=='partial'&&!node.failedChecks&&node.priority===0&&node.measured>0&&
  node.missing===0&&node.confidence>=70&&!node.signals&&!node.trend;
}
function chooseAxis(options,node){
 // Do not turn a failure in an unrelated dimension into a diagnosis here.
 if(!options.some(x=>x.state==='fail')&&node.dimensions?.some(x=>x.state==='fail'))return null;
 const blocking=options.find(x=>x.state==='fail')||options.find(x=>x.state==='blocked');
 if(blocking)return blocking;
 const pending=options.find(x=>x.pending&&x.checks?.length);
 if(pending)return pending;
 if(!node.signals&&!node.trend&&node.dimensions?.some(d=>d.pending&&d.checks?.length))return null;
 return options.find(x=>x.score==null||x.score<100)||
  (node.measured===0||node.credibility==='partial'||node.signals||node.trend?options[0]:null);
}
// A compact response for older clients. Keep exactly the same priority,
// permissions and stop conditions as the full plan.
export function recommend(identity,quality,context={}){
 return compactRecommendations(planNextWork(identity,quality,context));
}
export function compactRecommendations(plan){
 return plan.recommended.map(item=>{
  const {domain,node,axis,kind,priority,checks,buildId,firstStep,relatedNodes}=item;
  return {domain,node,axis,kind,priority,guide:firstStep,checks,buildId,relatedNodes};
 });
}

// A weak confidence score describes the evidence. It is not a new incident.
// Keep expired evidence visible in the map without scheduling an entire
// rebuild's verification as work. A caller can request ONE exploratory node.
export function reviewGap(node){
 if(node.critical||node.failedChecks||node.alert||node.priority>=3||
    node.dimensions?.some(d=>d.state==='fail'))return '';
 if(node.signals||node.trend||node.priority===1)return '';
 const states=Object.values(node.evidence||{}).map(e=>e?.state);
 if(states.includes('expired')&&states.every(x=>x==='pass'||x==='expired'||x==='na'))return 'expired';
 if(node.measured>0&&node.missing===0&&node.priority===0&&
    !node.dimensions?.some(d=>d.pending||d.state==='blocked'||d.score!=null&&d.score<100))return 'coverage';
 return '';
}

// Assign each shared check once, after scope and capability checks. Preserve
// distinct failures belonging to separate owners. A brand new profile has
// registered check IDs but no receipt entries in quality.evidence yet.
function mergeChecks(candidates,quality){
 const seen=new Map(),out=[];
 for(const item of candidates){
  const node=quality.nodes[item.node],left=[];
  for(const key of item.checks){
   const local=node.evidence?.[key],global=quality.evidence?.[key];
   const shared=local&&(global?global.state===local.state:
    local.state==='unknown'&&local.source==='registered'&&!local.at);
   const ref=shared&&JSON.stringify([key,local.state]);
   const primary=ref&&seen.get(ref);
   if(primary){
    if(!primary.relatedNodes.includes(item.node))primary.relatedNodes.push(item.node);
   }else{
    if(ref)seen.set(ref,item);
    left.push(key);
   }
  }
  if(item.checks.length&&!left.length)continue;
  item.checks=left;
  // Pick the next step only after removing overlaps. A different check
  // might be left on the same node. No related node extends its write scope.
  item.firstStep=firstStep(item,node);
  out.push(item);
 }
 return out;
}

function firstStep(item,node){
 const target=item.checks[0]||item.label;
 switch(item.reason){
  case 'failure':return '先复现 '+target+' 的失败操作，保留最小触发条件';
  case 'blocked':return '核实 '+target+' 缺少的条件，条件未变时暂停复测';
  case 'observation':return '定位'+item.label+'出现“'+(node.next||'近期异常')+'”时的具体操作，先确认能否复现';
  case 'explore':return '从'+item.label+'找一个现有检查未覆盖的场景，先说明用户会遇到什么问题';
  case 'start':return '可从这里观察一次真实操作。结果符合预期就停下。';
  default:return item.checks.length?'只核对 '+target+' 缺少的结果':'从'+item.label+'的实际入口观察一次用户操作，记录预期和实际差异';
 }
}

// Single source of truth shared by human Cultivation UI and Agent CLI.
// Always prioritizes resumable owned work before ranking new work.
// Never grants execution permission, never mutates scores, never leaks private fields.
export function planNextWork(identity,quality,context={}){
 const limit=Number.isInteger(context.limit)&&context.limit>0&&context.limit<=12?context.limit:6;
 const identityId=typeof identity?.id==='string'?identity.id.trim():'';
 const selfCtx=context.self&&typeof context.self==='object'?context.self:{};
 const stationCtx=context.station&&typeof context.station==='object'?context.station:{};
 const actor=String(context.actor||selfCtx.actor_id||identityId||'').trim();
 const identityUsable=Boolean(identity&&actor&&['pending','active'].includes(identity.status));
 const targetProject='os';
 if((context.project??targetProject)!==targetProject)throw Error('仅允许当前 OS 项目的供养计划');
 const stationBindingInvalid=context.binding_invalid===true||selfCtx.binding_invalid===true||stationCtx.binding_invalid===true;
 const stationTransports=[context.transport,selfCtx.transport,stationCtx.transport].map(normTransport).filter(Boolean);
 const badStationTransport=stationTransports.find(v=>INVALID_TRANSPORTS.has(v))||'';
 const stationTransport=badStationTransport||stationTransports[0]||'';
 const stationInvalidTransport=Boolean(badStationTransport);
 const currBVs=[selfCtx.binding_version,stationCtx.binding_version,context.binding_version].map(parseBindingVersion).filter(v=>v!==null);
 const stationBindingVersionConflict=new Set(currBVs).size>1;
 const currentBindingVersion=currBVs[0]??null;
 const rawTasks=dedupeHandoffs(Array.isArray(context.tasks)?context.tasks.map(sanitizeHandoff).filter(Boolean):[]);
 const baseOccupiedScopes=Array.isArray(context.occupiedScopes)?context.occupiedScopes.map(o=>({
  owner:String(o?.owner||'').trim(),ref:String(o?.ref||''),
  paths:Array.isArray(o?.paths)?o.paths.map(v=>String(v)).filter(Boolean):[]
 })):[];
 const peerTaskScopes=rawTasks
  .filter(t=>OPEN_PHASES.has(t.phase)&&t.owner!==actor&&t.scope_paths.length&&(!targetProject||t.project===targetProject))
  .map(t=>({owner:t.owner,ref:t.task,paths:t.scope_paths}));
 const occupiedScopes=[...baseOccupiedScopes,...peerTaskScopes];
 const selfActiveScopes=[];
 const nodePaths=context.nodePaths||{};
 const costByDomain=new Map();
 for(const row of identity?.efficiency||[]){
  if(row.domain&&row.cost!=null&&row.source!=='unknown'&&!costByDomain.has(row.domain))costByDomain.set(row.domain,row.cost);
 }

 const resumable=[],recommended=[],unavailable=[];
 // 1. Inspect open tasks strictly before ranking new work.
 // Never offer resume when identity is missing/revoked/paused, owner is unassigned,
 // permission is denied/unknown, or scope conflicts with another owner.
 for(const t of rawTasks){
  const openPhase=OPEN_PHASES.has(t.phase);
  if(!openPhase)continue;
  if(targetProject&&t.project&&t.project!==targetProject)continue;
  if(!identity||!actor){
   unavailable.push({
    kind:'resume',task:t.task,domain:t.role||'engineering',node:t.task,
    blockedReason:'当前身份不明或未登记，不得将任何原单判定为可续本人的工作',
    alternatives:['先确认当前供给者身份并通过标准输入登记','在 Link 核对本人绑定与原单归属后再查看续接建议']
   });
   continue;
  }
  if(!identityUsable){
   if(!t.owner||t.owner===actor){
    const revoked=identity.status==='revoked';
    unavailable.push({
     kind:'resume',task:t.task,domain:t.role||'engineering',node:t.task,
     blockedReason:revoked?'当前供给者已永久撤销，禁止续接原单或继续执行':'当前供给者处于受限状态（'+String(identity.status||'unknown')+'），需所有者复核恢复授权后再核对续接',
     alternatives:revoked?['保留检查点与历史记录，等待所有者重新指派其他工位']:['联系所有者核实暂停或隔离原因并恢复启用后再续接']
    });
   }
   continue;
  }
  if(!t.owner){
   unavailable.push({
    kind:'resume',task:t.task,domain:t.role||'engineering',node:t.task,
    blockedReason:'该原单未指定负责人（owner 缺失），不得推定为可续本人的工作',
    alternatives:['先在 Link 核对原单负责人与认领记录','确认正式归属并取得明确授权后再续接']
   });
   continue;
  }
  if(t.owner!==actor)continue;
  // Binding protection: binding_invalid / invalidated transport takes strict priority.
  // Checkpoint binding_version vs current binding_version is only compared when BOTH
  // are available; missing versions stay compatible with legacy archives and are NEVER
  // presumed to match. Never read or disclose native_session_id or private secrets.
  const taskBindingInvalid=t.binding_invalid===true||stationBindingInvalid;
  const taskInvalidTransport=INVALID_TRANSPORTS.has(t.transport)||stationInvalidTransport;
  if(taskBindingInvalid||taskInvalidTransport){
   const badTransport=INVALID_TRANSPORTS.has(t.transport)?t.transport:stationTransport;
   unavailable.push({
    kind:'resume',task:t.task,domain:t.role||'engineering',node:t.task,
    owner:t.owner,
    bindingStatus:taskBindingInvalid?'invalid':'invalidated',
    blockedReason:taskBindingInvalid
     ?'当前工位或原单绑定已失效（binding_invalid），禁止按旧绑定续接原单'
     :'当前工位或原单连接绑定已撤销/失效（'+badTransport+'），禁止按旧绑定续接原单',
    alternatives:['先在 Link 核对当前工位有效绑定，勿沿用旧绑定直接覆盖','确认有效绑定并同步最新检查点后再决定是否续接']
   });
   continue;
  }
  const ckptBV=t.binding_version;
  const currBV=currentBindingVersion;
  if(t.binding_version_conflict||stationBindingVersionConflict){
   unavailable.push({
    kind:'resume',task:t.task,domain:t.role||'engineering',node:t.task,
    owner:t.owner,
    bindingStatus:'mismatch',
    blockedReason:stationBindingVersionConflict
     ?'当前工位平级 binding_version 与 self.binding_version 矛盾，禁止按矛盾绑定续接原单'
     :'原单平级 binding_version 与签名检查点 checkpoint.binding_version 矛盾，禁止覆盖或续接',
    alternatives:['先以 Link 真实 status 投影重新核对 self.binding_version 与检查点绑定版本','消除矛盾后再决定是否续接，不得使用旧平级字段覆盖签名版本']
   });
   continue;
  }
  if(ckptBV!==null&&currBV!==null&&ckptBV!==currBV){
   unavailable.push({
    kind:'resume',task:t.task,domain:t.role||'engineering',node:t.task,
    owner:t.owner,
    bindingStatus:'mismatch',
    blockedReason:'该原单检查点绑定版本（v'+ckptBV+'）与当前工位绑定版本（v'+currBV+'）不符，禁止跨绑定直接续接',
    alternatives:['先在 Link 核对工位换绑记录与原单最新检查点','确认需由当前绑定接手并重签检查点后再续接']
   });
   continue;
  }
  const bindingVerified=ckptBV!==null&&currBV!==null&&ckptBV===currBV;
  const bindingStatus=bindingVerified?'verified':(ckptBV===null&&currBV===null?'legacy_unverified':'partial_unverified');
  const bindingNote=bindingVerified?'':'检查点或当前工位缺少 binding_version，未把缺失推定为一致；动手前须先在 Link 核对当前绑定';
  if(t.permission!==true){
   const denied=t.permission===false;
   unavailable.push({
    kind:'resume',task:t.task,domain:t.role||'engineering',node:t.task,
    blockedReason:denied?'当前身份缺少该原单的续接授权（已显式拒绝），禁止强行接管或覆盖':'该原单缺少明确的续接授权证据（permission 未提供或不明），不得自动推荐动手',
    alternatives:denied?['等待所有者完成交接或恢复授权','转向只读复现或观察类低风险检查']:['先核对 Link 原单绑定与当前身份授权，确认本人有效授权后再续接']
   });
   continue;
  }
  // A private checkpoint enriches an explicitly permitted handoff. It never
  // supplies its own permission, binding or a broader set of work paths.
  const saved=identity.checkpoints?.find(c=>c.task===t.task&&actor===identityId&&t.project==='os');
  if(saved){
   if(saved.phase==='completed')continue;
   if(!sameScope(t.scope_paths,saved.paths)||t.checkpoint_version&&t.checkpoint_version!==saved.version){
    t.conflict.push('本机检查点范围或版本与原单不符');
   }else{
    t.checkpoint_version=saved.version;
    t.last_active_at=saved.updated;
    if(t.phase==='ready'||t.phase==='doing')t.phase=saved.phase;
    t.remaining_steps=[saved.next];
    t.evidence_ref=saved.proof||'';
   }
  }
  const scopeConflict=t.conflict.length?t.conflict:occupiedScopes
   .filter(o=>(!o.owner||o.owner!==actor)&&t.scope_paths.some(p=>o.paths.some(op=>pathsOverlap(p,op))))
   .map(o=>(o.owner||'未知占用方')+(o.ref?' ('+o.ref+')':''));
  if(scopeConflict.length){
   unavailable.push({
    kind:'conflict',task:t.task,domain:t.role||'engineering',node:t.task,
    owner:t.owner,
    occupiedScope:t.scope_paths,
    conflict:scopeConflict,
    blockedReason:'该原单涉及路径存在范围冲突（'+scopeConflict.join('、')+'），禁止并发覆写',
    alternatives:['先向领导报备冲突并核对当前占用方进度','拆分并仅认领无冲突子路径，或待占用方 finish 交接后再续接']
   });
   continue;
  }
  if(saved||t.scope_paths.length)selfActiveScopes.push({task:t.task,node:saved?.node,paths:t.scope_paths});
  const interrupted=t.phase==='interrupted';
  const recordedPause=t.pause_reason||t.recovery_condition;
  const hasCheckpoint=t.checkpoint_version>0;
  const evidenceStatus=t.evidence_ref?'linked':hasCheckpoint?'checkpoint_only':'missing';
  const interruptionKind=t.phase==='blocked'?'external_blocker':
   interrupted?'unverified_interruption':
   t.phase==='paused'?(recordedPause?'recorded_pause':'unknown_pause'):'active';
  const reasonLabel=interrupted?'中断原因待核对（仅依上次持久化检查点恢复，不推测额度耗尽或代交完成）':
   t.phase==='paused'
    ?(recordedPause?'任务已暂停（按记录：'+recordedPause+'），核对恢复条件后从检查点续接':'任务已暂停，暂停原因未记录（待核对），先核对检查点与恢复条件后再续接')
   :t.phase==='blocked'
    ?(recordedPause?'外部依赖阻塞（按记录：'+recordedPause+'），核对恢复条件后继续原单':'外部依赖阻塞，阻塞与恢复条件待核对')
   :'本人已有在办原单，按续接优先原则排在首位';
  resumable.push({
   type:'resume',
   project:t.project,
   task:t.task,
   node:saved?.node||null,
   role:t.role,
   phase:t.phase,
   interruptionKind,
   _phaseRank:resumePhaseRank(t),
   checkpoint_version:t.checkpoint_version,
   last_active_at:t.last_active_at,
   remaining_steps:t.remaining_steps,
   evidence_ref:t.evidence_ref,
   evidenceStatus,
   owner:t.owner,
   occupiedScope:t.scope_paths,
   conflict:[],
   bindingStatus,
   bindingVerified,
   ...(bindingNote?{bindingNote}:{}),
   recovery_condition:interrupted?'中断原因待核对：先核对检查点版本、锁、改动与剩余步骤后再写 ready':
    t.phase==='paused'?(t.recovery_condition||'暂停原因未记录：先核对检查点版本、改动、锁与恢复条件后再写 ready'):
    (t.recovery_condition||'核对检查点与范围无冲突后写 ready 续做'),
   impact:'优先避免半途废弃与重复劳动，延续已沉淀的检查点证据',
   evidence:t.evidence_ref||(hasCheckpoint?'checkpoint v'+t.checkpoint_version:'尚无检查点与验证证据（待先核对现场改动并补写首版检查点）'),
   whyRanked:reasonLabel,
   firstStep:t.remaining_steps[0]||(hasCheckpoint
    ?'读取 task-checkpoint v'+t.checkpoint_version+'，核对范围与锁后写 ready 续做'
    :'先核对现场改动、范围与锁，补写首版 task-checkpoint 后再继续'),
   passCriteria:'完成剩余步骤、保留独立验证证据并按原单提交交回，不把暂停当完成'
  });
 }
 resumable.sort((a,b)=>
  b._phaseRank-a._phaseRank||
  Number(b.bindingVerified)-Number(a.bindingVerified)||
  b.checkpoint_version-a.checkpoint_version||
  (b.last_active_at??-1)-(a.last_active_at??-1)||
  a.task.localeCompare(b.task)
 );
 for(const item of resumable)delete item._phaseRank;

 // 2. Check identity authorization before ranking new work.
 if(!identity||!actor){
  return {
   schema:'aieyra.cultivation.next/1',buildId:quality?.buildId||'',
   identityState:'unregistered',
   summary:'尚未确认供给者身份；先按标准输入注册并核对绑定后再获取建议',
   resumable:[],recommended:[],
   unavailable:[...unavailable,{
    kind:'register',node:'hub.cultivation',domain:'engineering',
    blockedReason:'当前尚未登记或未识别供给者身份，无权续接原单或领取新候选',
    alternatives:['通过本地标准输入执行 cultivation register 注册（默认观察等级）']
   }].slice(0,8)
  };
 }
 if(!identityUsable){
  const revoked=identity.status==='revoked';
  return {
   schema:'aieyra.cultivation.next/1',buildId:quality?.buildId||'',
   identityState:String(identity.status||'unauthorized'),
   summary:revoked?'当前供给者已永久撤销，仅保留历史记录':'当前供给者已暂停或未获执行授权，暂停续接与领取新任务',
   resumable:[],recommended:[],
   unavailable:[...unavailable,{
    kind:'status',node:'hub.cultivation',domain:'engineering',
    blockedReason:revoked?'供给者已永久撤销，禁止续接原单或提交任何新候选':'供给者处于暂停/隔离或无效状态，需所有者复核后恢复启用',
    alternatives:revoked?['查看历史验收与回退记录']:['联系所有者核实回退或暂停原因并重新启用']
   }].slice(0,8)
  };
 }
 if(stationBindingInvalid||stationInvalidTransport||stationBindingVersionConflict){
  const stateTag=stationBindingInvalid||stationBindingVersionConflict?'binding_invalid':stationTransport;
  return {
   schema:'aieyra.cultivation.next/1',buildId:quality?.buildId||'',
   identityState:stateTag,
   summary:stationBindingInvalid
    ?'当前工位绑定已失效（binding_invalid），暂停原单续接与新任务推荐'
    :stationBindingVersionConflict
     ?'当前工位平级与 self.binding_version 存在矛盾，暂停原单续接与新任务推荐'
     :'当前工位连接绑定已撤销/失效（'+stationTransport+'），暂停原单续接与新任务推荐',
   resumable:[],recommended:[],
   unavailable:[...unavailable,{
    kind:'binding',node:'hub.cultivation',domain:'engineering',
    bindingStatus:stationBindingInvalid?'invalid':stationBindingVersionConflict?'mismatch':'invalidated',
    blockedReason:stationBindingInvalid
     ?'当前工位绑定不符或已失效（binding_invalid），禁止推荐续接或领取新任务'
     :stationBindingVersionConflict
      ?'当前工位存在矛盾的 binding_version 声明，禁止推荐续接或领取新任务'
      :'当前工位连接绑定已撤销/失效（'+stationTransport+'），禁止推荐续接或领取新任务',
    alternatives:['先在 Link 重新确认本工位有效绑定','恢复有效绑定后再重新查询可续原单或新建议']
   }].slice(0,8)
  };
 }

 // 3. Score candidate nodes transparently by fault, impact, gap, verifiability, and cost.
 const seen=new Set();
 const queue=Array.isArray(quality?.queue)?quality.queue:[];
 const nodes=quality?.nodes||{};
 const scored=[],deferred={coverage:0,expired:0,review:0};
 const review=new Set(Array.isArray(identity.underReview)?identity.underReview:[]);
 const ownList=actor===identityId&&identity.openCheckpoints;
 const openNodes=new Set(ownList?identity.openNodes:[]);
 for(const id of queue){
  if(seen.has(id)||!Object.hasOwn(nodes,id))continue;
  seen.add(id);
  const node=nodes[id];if(!node||node.state==='na')continue;
  if(review.has(id)&&!node.critical&&!node.failedChecks&&!node.alert&&!(node.priority>=3)){
   deferred.review++;continue;
  }
  if(alreadyCovered(node))continue;
  const reason=context.explore===id?'':reviewGap(node);
  if(reason){deferred[reason]++;continue;}
  // Pick the highest-capability applicable domain for this node & identity.
  let bestDomain=null;
  for(const [domain,snapshot] of Object.entries(identity.ranks||{})){
   if(!Object.hasOwn(suitableAxes,domain))continue;
   const r=effectiveRank(identity,snapshot,node);
   const options=(node.dimensions||[]).filter(v=>suitableAxes[domain]?.includes(v.id)&&v.state!=='na');
   const axis=chooseAxis(options,node);
   if(!axis)continue;
   const allowed=r.tier;
   const neededKind=node.critical||node.priority>=4?'reproduce':'signal';
   const neededTier=kinds.indexOf(neededKind);
   const axisFault=axis.state==='fail'?2:axis.state==='blocked'?1:0;
   const axisChecks=axis.checks?.length?1:0;
   // A credential in an unrelated domain cannot outrank evidence of the actual fault.
   const better=!bestDomain||axisFault>bestDomain.axisFault||axisFault===bestDomain.axisFault&&(
    allowed>bestDomain.tier||
    (allowed===bestDomain.tier&&Number(!r.rollback)>Number(!bestDomain.rank.rollback))||
    (allowed===bestDomain.tier&&Boolean(r.rollback)===Boolean(bestDomain.rank.rollback)&&axisChecks>bestDomain.axisChecks));
   if(better){
    bestDomain={domain,rank:r,axis,tier:allowed,neededTier,axisFault,axisChecks};
   }
  }
  if(!bestDomain)continue;
  const {domain,rank:r,axis,tier,neededTier}=bestDomain;
  const targetPaths=Array.isArray(nodePaths[id])?nodePaths[id].filter(p=>typeof p==='string'&&p.trim()):[];
  const selfOverlapTasks=selfActiveScopes
   .filter(s=>s.node===id||targetPaths.some(p=>s.paths.some(sp=>pathsOverlap(p,sp))))
   .map(s=>s.task);
  if(selfOverlapTasks.length){
   unavailable.push({
    kind:'in_progress',node:id,domain,axis:axis.id,
    owner:actor,
    occupiedScope:targetPaths,
    blockedReason:'该节点路径已包含在本人待续原单（'+selfOverlapTasks.join('、')+'）中，请直接沿原单续做而非重复新开',
    alternatives:['直接沿上方优先续接原单继续推进','确需拆分子任务时先在原单检查点明确边界']
   });
   continue;
  }
  if(openNodes.has(id)){
   unavailable.push({
    kind:'in_progress',node:id,domain,axis:axis.id,owner:actor,
    blockedReason:'本人在此节点仍有未完成的检查点，请先核对原单与当前授权',
    alternatives:['通过 self 核对工单编号，再核对原工位、范围、绑定和占用']
   });
   continue;
  }
  const conflictOwners=occupiedScopes
   .filter(o=>(!o.owner||o.owner!==actor)&&targetPaths.some(p=>o.paths.some(op=>pathsOverlap(p,op))))
   .map(o=>({owner:o.owner||'未知占用方',ref:o.ref,paths:o.paths}));

  // Check scope occupancy conflict first (fail-closed on unknown owner too).
  if(conflictOwners.length){
   unavailable.push({
    kind:'occupied',node:id,domain,axis:axis.id,
    owner:conflictOwners.map(o=>o.owner).join('、'),
    occupiedScope:conflictOwners.flatMap(o=>o.paths).slice(0,6),
    blockedReason:'目标范围已被其他工位占用（'+conflictOwners.map(o=>o.owner+(o.ref?' '+o.ref:'')).join('、')+'），不得并发覆写',
    alternatives:['选择其他未占用节点的只读排查或补证','等待当前占用方 finish 交接后再认领']
   });
   continue;
  }

  const registered=axis.checks||[];
  // A dimension can contain both healthy and failing checks. Never
  // instruct a contributor to rerun the healthy siblings as part of it.
  const checks=node.signals&&!node.failedChecks?[]:registered.filter(key=>{
   const state=node.evidence?.[key]?.state;
   if(!state)return !node.evidence;
   if(axis.state==='fail'||axis.state==='blocked')return state===axis.state;
   return state!=='pass'&&state!=='na';
  });
  const hasChecks=checks.length>0;
  const isNewbie=identity.status==='pending'||tier===0;
  const faultScore=node.critical?40:node.priority===4?32:node.priority===3?26:node.signals||node.trend?14:0;
  const impactScore=Math.min(20,(node.related||0)*6+(node.module==='core'||node.module==='hub-dev'||node.module==='shell'?8:4));
  // Specialists can design a first direct check. Prefer that gap to
  // repeating a healthy watch-only check. Keep the novice safety ranking.
  const urgency=node.critical||node.priority>=3?(isNewbie&&!hasChecks?0:3):context.explore===id?2:!isNewbie&&node.measured===0?1:0;
  const gapScore=node.measured===0?24:node.missing>0?18:node.confidence<=25?14:node.confidence<60?8:0;
  const verifyScore=hasChecks?12:6;
  const unitCost=costByDomain.get(domain)??null;
  const costScore=unitCost==null?4:unitCost<=50000?10:unitCost<=200000?6:2;
  const capabilityFit=tier>=neededTier?8:-12;
  const onboardingFit=isNewbie?(!node.critical&&hasChecks?26:!node.critical?10:!hasChecks?-30:-10):0;
  const total=faultScore+impactScore+gapScore+verifyScore+costScore+capabilityFit+onboardingFit;

  const reasons=[];
  if(isNewbie&&!node.critical&&hasChecks)reasons.push('适合新手起步（非致命且具可复跑检查项）');
  if(tier<neededTier)reasons.push('当前等级低于建议复现门槛，仅限只读观察留证');
  if(faultScore>=26)reasons.push('存在实测故障或实时告警');
  else if(faultScore>0)reasons.push('存在近期观察/趋势信号');
  if(node.measured===0)reasons.push(urgency===1?'先补当前构建的首次直测，再复查轻微波动':'缺少当前构建的直接评测证据');
  else if(node.failedChecks)reasons.push(node.failedChecks+' 项实测失败');
  else if(node.gapReason)reasons.push(node.gapReason);
  else if(node.confidence<=25)reasons.push('实测覆盖仅 '+node.confidence+'%');
  if(node.related>0)reasons.push('关联 '+node.related+' 个相邻异常入口');
  if(verifyScore>=12)reasons.push('具备可复跑检查项');
  if(!reasons.length)reasons.push('存在待补质量维度');

  const workKind=kinds[tier];
  const reasonCode=axis.state==='fail'?'failure':axis.state==='blocked'?'blocked':
   faultScore>0?'observation':context.explore===id&&!hasChecks?'explore':
   context.explore!==id&&node.state==='unknown'&&!node.measured&&node.checks>0?'start':'gap';

  const domainRollback=Boolean(r.rollback&&tier===0);
  scored.push({
   type:'new',
   urgency,score:total,
   credibility:node.credibility,failedChecks:node.failedChecks,
   scoreBreakdown:{fault:faultScore,impact:impactScore,gap:gapScore,verifiability:verifyScore,cost:costScore,capabilityFit,onboardingFit,unitCost},
   node:id,
   label:node.label||id,
   module:node.module||'',
   domain,
   domainLabel:domains[domain]||domain,
   axis:axis.id,
   axisLabel:axis.label,
   kind:workKind,
   levelLabel:levels[tier],
   priority:node.priority,
   impact:'所属模块 '+(node.module||'unassigned')+'，关联入口 '+fmtNum(node.related||0)+' 个；当前 '+node.evidenceLabel+'（覆盖 '+node.confidence+'%）',
   evidence:node.measured===0?'当前构建无直测记录（0/'+(node.checks||0)+'）':'实测 '+node.measured+'/'+node.checks+' 项，'+(node.credibility==='partial'?'局部得分 ':'得分 ')+(node.score??'未测')+'，覆盖 '+node.confidence+'%',
   whyRanked:reasons.join('；')+'（总分 '+total+'）',
   reason:reasonCode,
   passCriteria:isNewbie
    ?'产出同版可复查的只读观察或最小复现，经人工独立核验摘要与新通过记录后记功'
    :'在隔离环境复验 '+axis.label+' 通过，提交工件 SHA-256 与计量回执，由独立复核者验收',
   owner:targetPaths.length&&Array.isArray(context.occupiedScopes)
    ?'所列范围暂无已知冲突，操作前复查占用与授权'
    :'占用待核对，操作前确认范围与授权',
   occupiedScope:targetPaths,
   checks,relatedNodes:[],
   buildId:quality?.buildId||'',
   capNote:domainRollback
    ?'该领域近期存在回退记录，已隔离降级为仅允许提交只读观察（signal）'
    :(identity.status==='pending'
      ?'新手待确认状态：当前仅允许只读观察（signal），不能直接改写或自批'
      :(tier<neededTier?'当前领域等级低于建议复现门槛，仅限只读观察留证（上限：'+levels[r.cap]+'）':'当前领域有效上限：'+levels[r.cap]+'，有效等级：'+levels[tier]))
  });
 }

 scored.sort((a,b)=>b.urgency-a.urgency||b.score-a.score||b.priority-a.priority||a.node.localeCompare(b.node));
 // Missing every observation is common at first launch. Offer one optional
 // starting point, never fill spare slots with unobserved nodes.
 const work=scored.filter(x=>x.reason!=='start');
 const items=work.length?work:resumable.length||deferred.review?[]:scored;
 recommended.push(...mergeChecks(items,quality).slice(0,work.length?limit:1));

 const identityState=identity.status==='pending'?'newbie':resumable.length?'resumable':recommended.length?'ready':'idle';
 const summary=resumable.length
  ?'先续接本人未完的 '+resumable.length+' 项工作。'
  :recommended[0]?.reason==='start'?'这里还没有实测记录，可以先看一个入口。'
  :recommended.length
   ?(identity.status==='pending'?'有 '+recommended.length+' 条线索可只读核查。':'有 '+recommended.length+' 项具体问题或缺口。')
   :unavailable.length?'现有事项受限，先核对占用或授权。'
   :deferred.review?'已有成果待复核，先等结果。'
   :deferred.expired?'部分记录来自旧版本。按需要核对改动涉及的入口。'
   :deferred.coverage?'当前没有需要你继续处理的新问题。'
   :'目前没有可推进的事项。';

 return {
  schema:'aieyra.cultivation.next/1',
  buildId:quality?.buildId||'',
  identityState,
  summary,
  resumable,
  ...(ownList?{openCheckpoints:ownList}:{}),
  recommended,deferred,
  unavailable:unavailable.slice(0,8)
 };
}

// Bipartite matching for the choices offered at this instant. Prefer a free
// option to reassigning an earlier entry. A chain may free a scarce option.
export function assignDistinct(entries,options){
 const owners=new Map(),selected=new Map(),cache=new Map();
 function place(entry,seen){
  if(!cache.has(entry))cache.set(entry,[...new Set(options(entry))].filter(Boolean));
  const choices=cache.get(entry);
  const vacant=choices.find(key=>!owners.has(key));
  if(vacant){
   owners.set(vacant,entry);selected.set(entry,vacant);
   return true;
  }
  for(const key of choices){
   if(seen.has(key))continue;
   seen.add(key);
   if(!place(owners.get(key),seen))continue;
   owners.set(key,entry);selected.set(entry,key);
   return true;
  }
  return false;
 }
 for(const entry of entries)place(entry,new Set());
 return selected;
}

// Deterministically partition non-overlapping work across parallel seats.
// Guarantees zero file-path overlap, zero duplicate node ownership, and
// zero duplicate check execution across all allocated seats.
export function planParallelWork(seats=[],quality={},context={}){
 const list=Array.isArray(seats)?seats.filter(s=>s&&typeof s==='object'):[];
 const baseScopes=Array.isArray(context?.occupiedScopes)?context.occupiedScopes.slice():[];
 const seen=new Set(),claimedNodes=new Set(),claimedChecks=new Set();
 const dynamicScopes=baseScopes.map(s=>({
  owner:typeof s?.owner==='string'?s.owner:'',
  ref:typeof s?.ref==='string'?s.ref:'',
  paths:workPaths(s?.paths)
 }));
 const openTasks=dedupeHandoffs(Array.isArray(context.tasks)?context.tasks.map(sanitizeHandoff).filter(Boolean):[])
  .filter(t=>t.project==='os'&&OPEN_PHASES.has(t.phase));
 const unknownScope=dynamicScopes.some(o=>!o.paths)||openTasks.some(t=>!workPaths(t.scope_paths));
 const owners=new Set(openTasks.map(t=>t.owner));
 const allocations=[],unassigned=[],available=[],handoffs=[];
 // Consider seats with fewer independent choices first. This is only a
 // scheduling hint. Every actual selection must pass the live scope checks.
 const constrainedFirst=(entries,options)=>{
  const choices=new Map(entries.map(e=>[e,[...new Set(options(e))]]));
  const order=[...entries].sort((a,b)=>choices.get(a).length-choices.get(b).length);
  const matched=assignDistinct(order,e=>choices.get(e));
  return order.map(e=>({...e,preferred:matched.get(e)}));
 };
 const planFor=(seat,actor,source)=>planNextWork(seat,source,{...context,project:'os',actor,occupiedScopes:dynamicScopes,limit:12});
 // Resolve every eligible handoff before scoring new work. A checkpoint
 // can own a node even if its paths differ from the node's entry file.
 for(const seat of list){
  const seatId=typeof seat.id==='string'&&seat.id.trim()?seat.id.trim():'';
  const seatLabel=seat.agent||seat.role||seatId||'未命名席位';
  if(!seatId){
   unassigned.push({seat:seatLabel,reason:'unregistered',detail:'缺少有效供给者标识'});
   continue;
  }
  if(seen.has(seatId)||unknownScope){
   const repeated=seen.has(seatId);
   unassigned.push({seatId,seat:seatLabel,reason:repeated?'duplicate_seat':'unknown_scope',
    detail:repeated?'同一席位只分配一次':'请先补齐在办工单及占用方的工程相对路径'});
   continue;
  }
  seen.add(seatId);
  const entry={seat,seatId,seatLabel};
  if(!owners.has(seatId)){
   available.push(entry);
   continue;
  }
  const {resumable}=planFor(seat,seatId,{queue:[]});
  if(resumable.length)handoffs.push({...entry,resumable});
  else available.push(entry);
 }
 for(const {seat,seatId,seatLabel,preferred} of constrainedFirst(handoffs,entry=>
  entry.resumable.filter(t=>workPaths(t.occupiedScope)).map(t=>t.node||t.task))){
  const plan=planFor(seat,seatId,{queue:[]});
  const usable=t=>!claimedNodes.has(t.node)&&workPaths(t.occupiedScope);
  const top=plan.resumable.find(t=>(t.node||t.task)===preferred&&usable(t))||plan.resumable.find(usable);
  if(!top){
   unassigned.push({seatId,seat:seatLabel,reason:'no_disjoint_work',detail:'原单没有可独立核对的范围'});
  }else{
   const paths=workPaths(top.occupiedScope);
   if(top.node)claimedNodes.add(top.node);
   dynamicScopes.push({owner:seatId,ref:top.task,paths});
   allocations.push({seatId,seat:seatLabel,mode:'resume',task:top.task,phase:top.phase,node:top.node,checks:[],paths,
    checkpoint_version:top.checkpoint_version,evidence_ref:top.evidence_ref,evidenceStatus:top.evidenceStatus,
    bindingVerified:top.bindingVerified,bindingStatus:top.bindingStatus,firstStep:top.firstStep});
  }
 }
 // Private checkpoints reserve a node even if the caller omitted the
 // corresponding handoff. They never grant another seat permission to resume.
 for(const seat of list)for(const node of seat.openNodes||[])claimedNodes.add(node);
 // Rank only among free seats, after all private checkpoints are reserved.
 // Preserve input order on ties and keep the single-seat recommendation limit.
 const related=new Set();
 function candidatePaths(cand){
  if(claimedNodes.has(cand.node)||cand.relatedNodes?.some(n=>claimedNodes.has(n)))return;
  // A shared assertion may cover only part of another node. A second seat
  // needs its own remaining check and must still pass every scope guard.
  if((related.has(cand.node)||cand.checks?.length)&&!cand.checks?.some(c=>!claimedChecks.has(c)))return;
  const paths=workPaths(context.nodePaths?.[cand.node]);
  if(!paths||dynamicScopes.some(s=>paths.some(p=>s.paths.some(q=>pathsOverlap(p,q)))))return;
  return paths;
 }
 const free=available.length<2?available:constrainedFirst(available,({seat,seatId})=>
  planFor(seat,seatId,quality).recommended.filter(candidatePaths).map(c=>c.node));
 for(const {seat,seatId,seatLabel,preferred} of free){
  const plan=planFor(seat,seatId,quality);
  const denied=plan.unavailable.find(u=>u.task&&['conflict','resume'].includes(u.kind));
  if(denied){
   unassigned.push({seatId,seat:seatLabel,reason:denied.kind==='conflict'?'conflict':'resume_denied',detail:denied.blockedReason});
   continue;
  }
  if(!plan.recommended.length){
   const occupiedOnly=plan.identityState==='idle'&&plan.unavailable?.some(u=>u.kind==='occupied'||u.kind==='in_progress');
   unassigned.push({seatId,seat:seatLabel,reason:occupiedOnly?'no_disjoint_work':(plan.identityState||'idle'),detail:plan.summary});
   continue;
  }
  let chosen=null;
  // Multi-node candidates and overlapping paths can invalidate a tentative
  // match. Choose only from this seat's current, freshly checked suggestions.
  const ordering=preferred?[...plan.recommended].sort((a,b)=>Number(b.node===preferred)-Number(a.node===preferred)):plan.recommended;
  for(const cand of ordering){
   const paths=candidatePaths(cand);
   if(!paths)continue;
   chosen={...cand,paths,distinctChecks:(cand.checks||[]).filter(c=>!claimedChecks.has(c))};
   break;
  }
  if(!chosen){
   unassigned.push({seatId,seat:seatLabel,reason:'no_disjoint_work',detail:'当前剩余候选均与已分配席位存在节点、检查或路径重叠'});
   continue;
  }
  claimedNodes.add(chosen.node);
  const relatedNodes=chosen.relatedNodes.filter(n=>!related.has(n));
  for(const rel of relatedNodes)related.add(rel);
  for(const chk of chosen.distinctChecks)claimedChecks.add(chk);
  dynamicScopes.push({owner:seatId,ref:chosen.node,paths:chosen.paths});
  allocations.push({
   seatId,seat:seatLabel,mode:'new',node:chosen.node,label:chosen.label,
   domain:chosen.domain,kind:chosen.kind,reason:chosen.reason,
   checks:chosen.distinctChecks,relatedNodes,
   paths:chosen.paths,firstStep:firstStep({...chosen,checks:chosen.distinctChecks},quality.nodes[chosen.node]),score:chosen.score
  });
 }
 // Each node appears once in the parallel plan. Its own independent
 // recommendation takes precedence over an earlier cross-reference.
 for(const item of allocations){
  if(item.relatedNodes?.length)item.relatedNodes=item.relatedNodes.filter(id=>!claimedNodes.has(id));
 }
 return {
  schema:'aieyra.cultivation.parallel/1',
  buildId:quality?.buildId||'',
  totalSeats:list.length,
  assignedSeats:allocations.length,
  scopeDisjoint:true,
  advisoryOnly:true,
  allocations,
  unassigned
 };
}
function fmtNum(n){return Number.isFinite(n)?String(n):'0';}
