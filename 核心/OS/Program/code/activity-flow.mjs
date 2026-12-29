// AI-CHAIN: code.canvas -> code.activity | Read-only projection of agent calls, observations and indexed file receipts.
import {safeAvatarSource} from '../../../../中枢/UI/role-identity.mjs';
import {codeOperation} from '../../Client/Desktop/ui/code-operation.mjs';

const roles=['workspace','executor'];
const states=new Map(Object.entries({queued:'排队中',running:'进行中',cancelling:'停止中',completed:'已完成',
 failed:'未通过',cancelled:'已取消',unknown:'待确认',record:'文件动态',proposal:'修改建议',stale:'待复核',note:'观察记录'}));
const phases=new Map(Object.entries({waiting:'等待响应',waiting_user:'等待输入',queued:'排队中',thinking:'分析任务',
 reasoning:'分析任务',body:'整理结果',cancelling:'停止中',reviewing:'复核中',planning:'规划中',testing:'验证中',
 running:'进行中',working:'工作中',tool:'调用工具'}));
const actions=new Map(Object.entries({read_file:'读取文件',edit_file:'编辑文件',patch:'应用补丁',apply_patch:'应用补丁',
 proposal:'提出修改',survey:'扫描项目',probe:'检索项目',find:'定位文件',expand:'展开依赖',impact:'分析影响',
 focus:'聚焦',stale:'版本变化',ledger:'研究记录',verify:'核对版本',note:'记录依据',glob_files:'浏览目录',grep_search:'检索源码'}));
const changes=new Map(Object.entries({add:'新增文件',create:'创建文件',move:'移动文件',rename:'重命名',delete:'删除文件',update:'修改文件'}));
const sections=new Map(Object.entries({request:'需求',decision:'约定',criteria:'验收',investigation:'调查',delivery:'交付',review:'复核'}));
const pending=s=>['queued','running','cancelling'].includes(s);
const number=n=>Number.isSafeInteger(n)&&n>=0;
const stamp=n=>number(n)&&n<8640000000000000?n:0;
const two=n=>String(n).padStart(2,'0');
const clock=t=>{if(!t)return '';const d=new Date(t);return [d.getHours(),d.getMinutes(),d.getSeconds()].map(two).join(':');};
function duration(ms){
 const seconds=Math.floor(ms/1000);
 if(ms<1000)return ms+' ms';
 return seconds>=60?Math.floor(seconds/60)+' 分 '+two(seconds%60)+' 秒':(ms/1000).toFixed(ms%1000?1:0)+' 秒';
}
function label(value,fallback){
 return typeof value==='string'&&!/[\\/\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(value)?value.trim().slice(0,80)||fallback:fallback;
}
function noteText(value){
 if(typeof value!=='string')return '';
 return value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ').replace(/\s+/g,' ').trim().slice(0,120);
}
function relative(value){
 if(typeof value!=='string'||!value||value.length>1024||/[<>:"|?*\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value))return '';
 const path=value.replace(/^\.\//,'');
 return path.split('/').some(s=>!s.trim()||/^\.\.?$/.test(s.trim()))?'':path;
}
// Current desktop events deliberately omit targets. Only accept an explicit
// file field on file operations. Never parse a shell command or a free-form brief.
function activityPath(value){
 const path=relative(value);
 return /^[\p{L}\p{N}\p{M}_.@ ()/+-]+\.[\p{L}\p{N}_-]+$/u.test(path)?path:'';
}
function projectLabel(value){
 const name=label(value,'');
 return /^画布\s*[0-9０-９]+$/.test(name)?'':name;
}
function result(s,active){
 if(s.state==='cancelled')return 'cancelled';
 if(s.ok===false||Number.isInteger(s.exitCode)&&s.exitCode!==0||['failed','error','timed_out','blocked','nonzero_exit','rejected'].includes(s.state))return 'failed';
 if(['done','completed','exited'].includes(s.state))return 'completed';
 return active&&pending(s.state)?s.state:'unknown';
}
function callEntry(s,key,active){
 const {tool,brief,action}=codeOperation(s),state=result(s,active);
 const path=['read_file','edit_file','apply_patch'].includes(tool)?activityPath(s.target):'';
 const start=stamp(s.startedAt),end=stamp(s.finishedAt),at=start||stamp(s.at)||end;
 const notes=[],progress=s.progress||{};
 if(number(progress.tool_count))notes.push(progress.tool_count+' 步操作');
 if(number(progress.requests))notes.push(progress.requests+' 次请求');
 if(start&&end>=start)notes.push(duration(end-start));
 else if(number(progress.elapsed_s))notes.push(progress.elapsed_s+' 秒');
 return {key,role:s.role,kind:'call',tool,command:action,action:brief,state,at,start,end,revision:number(s.receiptVersion)?s.receiptVersion:0,
  meta:notes.join(' · '),path,status:states.get(state)};
}
function fileEntry(s,path,key){
 const write=['edit_file','patch','apply_patch'].includes(s.action);
 const state=['proposal','stale'].includes(s.action)?s.action:'record';
 const action=write&&changes.has(s.change)?changes.get(s.change):actions.get(s.action)||'项目记录';
 const meta=[];
 if(number(s.line)&&s.line){
  const end=s.action==='read_file'&&number(s.end_line)&&s.end_line>s.line?'–'+s.end_line:'';
  meta.push('L'+s.line+end);
 }
 const version=(s.action==='verify'||write)&&typeof s.after==='string'&&/^[a-f0-9]{64}$/.test(s.after)?s.after:'';
 if(version&&!write)meta.push('#'+version.slice(0,8));
 if(write||state==='proposal'){
  if(number(s.hunks)&&s.hunks)meta.push(s.hunks+' 处');
  // Core omits zero-valued fields, including one-sided additions/deletions.
  if(number(s.added))meta.push('+'+s.added);
  if(number(s.removed))meta.push('−'+s.removed);
 }else if(number(s.count)&&s.count>1)meta.push('×'+s.count);
 const delta=write?{added:s.added,removed:s.removed,hunks:s.hunks}:null;
 return {key,role:s.role,kind:'file',command:s.action==='patch'?'apply_patch':['verify','note','focus'].includes(s.action)?s.action:'',tool:codeOperation({tool:s.action}).tool,action,state,path,meta:meta.join(' · '),at:stamp(s.at),delta,version,status:states.get(state)};
}
function noteEntry(n,path,text,key){
 return {key,role:n.author,kind:'note',action:text,state:'note',path,meta:'观察依据',at:stamp(n.at),status:states.get('note')};
}
// Totals are based on distinct file receipts. An intent or successful tool
// wrapper is not proof of a disk change. Unknown line counts stay unknown.
function changed(entries){
 const edits=entries.filter(e=>e.delta);
 if(!edits.length)return '';
 const parts=[new Set(edits.map(e=>e.path)).size+' 个文件'];
 const total=k=>edits.some(e=>number(e.delta[k]))?edits.reduce((n,e)=>n+(number(e.delta[k])?e.delta[k]:0),0):null;
 const plus=total('added'),minus=total('removed'),hunks=total('hunks');
 if(plus!==null)parts.push('+'+plus);
 if(minus!==null)parts.push('−'+minus);
 if(hunks)parts.push(hunks+' 处');
 return parts.join('  ');
}

// Verification belongs to a file version within one turn. A later write or
// stale result invalidates both reviewers. Never infer success from the
// action label, the tool wrapper, or the board's persistent focus.
function reviewState(entries,started){
 const verified=new Map(),stale=new Map(),touched=new Map();
 const recent=entries.filter(e=>started&&e.at>=started);
 const paired=pairedCalls(recent);
 const checks=new Set([...paired.values()].filter(f=>f.command==='verify'));
 for(const file of recent.filter(e=>e.kind==='file').reverse()){
  const path=file.path;
  if(file.delta||file.state==='stale')verified.delete(path);
  if(file.state==='stale')stale.set(path,file);
  if(file.delta||file.tool==='read_file'){
   if(!touched.has(file.role))touched.set(file.role,new Set());
   touched.get(file.role).add(path);
  }
  if(!checks.has(file))continue;
  stale.delete(path);
  if(verified.get(path)?.version!==file.version){
   verified.set(path,{version:file.version,rows:new Map()});
  }
  verified.get(path).rows.set(file.role,file);
 }
 for(const proof of verified.values())for(const row of proof.rows.values())row.confirmed=true;
 return {verified,stale,touched,paired};
}
function editSummary(entries){
 const edits=entries.filter(e=>e.delta);
 if(!edits.length)return '';
 if(edits.length!==1)return '改动 '+changed(edits);
 const file=edits[0];
 return ['改动',file.path.split('/').at(-1),file.meta].filter(Boolean).join('  ');
}

// The snapshots overlap. Only merge by a stable call id within the same actor and turn.
// A board receipt and a tool call have distinct identities, even when timestamps match.
export function flowSnapshot(board,live,{projectName='',mapped=false}={}){
 const working=live?.working===true;
 const actors=roles.map((role,i)=>{
  const active=working&&(i?live.executor:live.observer)===true;
  const phase=i?live?.executorPhase:live?.observerPhase;
  return {role,active,name:label(i?live?.executorName:live?.observerName,i?'Aria':'Mira'),
   avatar:safeAvatarSource(i?live?.executorAvatar:live?.observerAvatar),
   phase:active?phases.get(phase)||'工作中':'待命'};
 });
 const calls=new Map(),files=new Map(),memos=[];
 const rows=Array.isArray(live?.steps)?live.steps.slice(-96):[];
 for(const [i,s] of rows.entries()){
  if(!roles.includes(s?.role))continue;
  const key=JSON.stringify(['call',live.turnKey,s.role,s.id||'@'+i]);
  const item=callEntry(s,key,actors[roles.indexOf(s.role)].active),old=calls.get(key);
  if(old&&(old.revision>item.revision||(!pending(old.state)&&old.state!=='unknown'&&(pending(item.state)||item.state==='unknown'))))continue;
  calls.set(key,item);
 }
 const agreement=[],docs=[];
 if(board?.connected){
  if(Array.isArray(board.steps)){
   for(const [i,s] of board.steps.slice(0,24).entries()){
    if(!roles.includes(s?.role))continue;
    const path=relative(s.path);
    if(!path)continue;
    const key=JSON.stringify(['file',s.role,s.receipt||[s.at||'@'+i,s.line],path,s.action]);
    if(!files.has(key))files.set(key,fileEntry(s,path,key));
   }
  }
  if(Array.isArray(board.notes)){
   const seenNotes=new Set();
   for(const n of board.notes.slice(0,12)){
    if(!roles.includes(n?.author))continue;
    const text=noteText(n.text);
    if(!text)continue;
    const path=relative(n.path);
    const sig=n.author+'|'+path+'|'+text;
    if(seenNotes.has(sig))continue;
    seenNotes.add(sig);
    memos.push(noteEntry(n,path,text,JSON.stringify(['note',n.author,path,text])));
   }
  }
  if(Array.isArray(board.agreement)){
   for(const item of board.agreement.slice(0,6)){
    const text=noteText(item?.text);
    if(!text)continue;
    agreement.push({section:sections.get(item.section)||'约定',text,recheck:item.needs_recheck===true});
   }
  }
  if(Array.isArray(board.docs)){
   for(const docPath of board.docs.slice(0,6)){
    const clean=relative(docPath);
    if(clean)docs.push(clean);
   }
  }
 }
 const operations=[...calls.values()].reverse().sort((a,b)=>b.at-a.at);
 const entries=[...operations,...files.values()].sort((a,b)=>Number(pending(b.state))-Number(pending(a.state))||b.at-a.at);
 const started=stamp(live?.turnStartedAt);
 const review=reviewState(entries,started);
 const stale=[...review.stale.values()].sort((a,b)=>b.at-a.at)[0];
 const awaiting=operations.some(e=>e.role==='workspace'&&e.command==='task_result'&&pending(e.state));
 for(const actor of actors){
  const list=entries.filter(e=>e.role===actor.role);
  const current=list.find(e=>pending(e.state));
  actor.total=list.filter(e=>e.kind==='call').length;
  actor.failures=list.filter(e=>e.kind==='call'&&e.state==='failed').length;
  actor.latestCall=list.find(e=>e.kind==='call');
  actor.target=current?.path||'';
  actor.changes=changed(list);
  actor.current=current?.action||actor.phase;
  // A pending call is more specific than the generic phase supplied by
  // the chat overlay. Waiting for the other role is not a tool invocation.
  if(actor.active&&actor.role==='workspace'&&live.executor&&
    ((!current&&live.observerPhase==='waiting')||current?.command==='task_result')){
   actor.current=actor.phase='等待 '+actors[1].name;
   if(current)current.action='等待执行回信';
  }
  actor.waiting=actor.active&&(actor.phase.startsWith('等待 ')||!current&&['等待输入','排队中'].includes(actor.phase));
  const last=actor.latestCall,receipt=review.paired.get(last);
  actor.checked=[...review.verified].filter(([,check])=>check.rows.has(actor.role)).map(([path])=>path);
  const touched=review.touched.get(actor.role);
  if(actor.active&&!current&&['等待响应','工作中','进行中'].includes(actor.phase)){
   if(stale?.role===actor.role){
    actor.current='版本变化，待复核';
   }else if(!stale&&receipt?.command==='verify'&&actor.checked.includes(receipt.path)){
    actor.ready=actor.role==='executor'&&awaiting&&!!touched?.size&&
     [...touched].every(path=>actor.checked.includes(path));
    actor.current=actor.ready?'已核验，待回信':'已核验 '+actor.checked.length+' 个文件';
    actor.waiting=!!actor.ready;
   }else if(receipt?.command==='focus')actor.current='聚焦 '+receipt.path.split('/').at(-1);
   else if(receipt?.command==='note')actor.current='已记录依据';
  }
  actor.detail=current?states.get(current.state):actor.active?'':list.length?list[0].action+' · '+states.get(list[0].state):'';
 }
 const proofs=[...review.verified].map(([path,check])=>({
  path,version:check.version.slice(0,8),names:actors.filter(a=>check.rows.has(a.role)).map(a=>a.name)
 }));
 const focus=entries.find(e=>pending(e.state));
 const running=actors.filter(a=>a.active);
 // Describe the current operation with public labels and current-turn file receipts only.
 // A previous project's path, prompt, tool preview or free-form error must never be used as a title.
 const waiting=running.find(a=>a.phase==='等待输入');
 const failed=operations.find(e=>e.state==='failed');
 const unresolved=failed&&!operations.some(e=>e.role===failed.role&&e.action===failed.action&&
  e.path===failed.path&&e.state==='completed'&&e.at>failed.at);
 const currentFile=working&&(focus?.path||entries.find(e=>pending(e.state)&&e.path)?.path||
  (started&&entries.find(e=>e.kind==='file'&&e.at>=started)?.path));
 const needsContent=unresolved&&failed.tool==='project_map'&&failed.command==='expand'&&board?.connected&&board.content===false;
 const issue=waiting?waiting.name+' 等待确认':stale?stale.path.split('/').at(-1)+' 版本变化，待复核':needsContent?'项目地图仅允许读取结构':unresolved?failed.action+'未通过':'';
 const stage=entries.find(e=>pending(e.state)&&e.command!=='task_result');
 const delegated=operations.some(e=>e.command==='dispatch'&&e.state==='completed');
 const returned=operations.some(e=>e.command==='task_result'&&e.state==='completed');
 const ready=actors.find(a=>a.ready);
 const title=working?(stage?.action||(ready?ready.name+' '+ready.current:delegated&&live.executor?actors[1].name+' 执行中':returned?actors[0].name+' 复核中':
  running.length===2?'双人协作':operations[0]?.state==='completed'?'已'+operations[0].action:running[0]?.phase||'任务进行中')):
  operations.length?'本轮协作记录':files.size||memos.length?'近期项目动态':'等待任务';
 const currentEntries=working?entries.filter(e=>started&&e.at>=started):entries;
 const lastFile=currentEntries.find(e=>e.kind==='file');
 const subject=stage?stage.path||'':ready||stale||lastFile?.delta?'':currentFile||'';
 const context=subject&&!stage?lastFile?.action||'':'';
 return {actors,proofs,entries,notes:memos,agreement,docs,working,started,title,issue,subject,context,mapped,
  editSummary:editSummary(currentEntries),project:projectLabel(board?.name)||projectLabel(projectName),
  changes:changed(currentEntries),
  fileCount:files.size,callCount:calls.size,failures:operations.filter(s=>s.state==='failed').length,
  latest:[...files.values()].sort((a,b)=>b.at-a.at)[0]?.path||''};
}

// File nodes from recent activity are a separate set from the indexed nodes.
// They never take a slot in the first 48 or participate in dependency edges.
export function canvasData(board,live){
 const linked=!!board?.connected,source=linked?board:{};
 const snapshot=flowSnapshot(source,live,{mapped:linked});
 // Presence is independent of the project grant. Keep identities on the
 // same graph at rest, never titles or receipts from an unlinked folder.
 if(!linked&&!snapshot.working){
  const idle=flowSnapshot(null,{observerName:live?.observerName,executorName:live?.executorName,
   observerAvatar:live?.observerAvatar,executorAvatar:live?.executorAvatar});
  return {connected:false,liveOnly:true,standby:true,name:'等待关联',snapshot:idle,
   nodes:[],edges:[],steps:[],notes:[],docs:[],activity:[]};
 }
 const nodes=(source.nodes||[]).slice(0,48),index=new Map(),visible=[];
 for(const [i,n] of nodes.entries()){
  const path=relative(n.path);
  if(path){index.set(i,visible.length);visible.push({...n,path});}
 }
 const edges=(source.edges||[]).filter(([a,b])=>index.has(a)&&index.has(b)).map(([a,b])=>[index.get(a),index.get(b)]);
 const steps=(source.steps||[]).filter(s=>roles.includes(s.role)).map(s=>({...s,path:relative(s.path)}));
 const notes=(source.notes||[]).filter(n=>roles.includes(n.author)).map(n=>({...n,path:relative(n.path)}));
 const known=new Set(visible.map(n=>n.path)),recent=new Set();
 function include(path){
  if(path&&!known.has(path)&&recent.size<12)recent.add(path);
 }
 for(const actor of snapshot.actors){
  if(actor.active&&actor.role==='executor'&&!actor.target&&!actor.total)actor.target=activityPath(live.executorFile);
  include(actor.target);
 }
 for(const step of steps)if(!step.directory&&!['survey','glob_files','exec_command'].includes(step.action))include(step.path);
 for(const e of snapshot.entries)if(e.kind==='call')include(e.path);
 for(const note of notes)include(note.path);
 return {...source,connected:linked,liveOnly:!linked,name:snapshot.project||(linked?'项目地图':'本轮协作'),
  nodes:visible,edges,steps,notes,docs:(source.docs||[]).map(relative).filter(Boolean),
  activity:[...recent].sort(),snapshot};
}

function write(node,value){
 if(node.textContent!==value)node.textContent=value;
}
function el(parent,tag,cls,value){
 const node=parent.ownerDocument.createElement(tag);
 node.className=cls;
 if(value)write(node,value);
 parent.append(node);return node;
}
function entryNode(doc){
 const node=doc.createElement('li');node.className='flow-entry';
 const head=el(node,'div','flow-line');
 const dot=el(head,'i','flow-dot');dot.setAttribute('aria-hidden','true');
 const editVersion=el(head,'span','flow-version');
 const name=el(head,'strong','flow-by'),state=el(head,'span','flow-state'),time=el(head,'time','flow-time');
 const action=el(node,'div','flow-operation');
 const detail=el(node,'div','flow-detail');
 const path=el(detail,'bdi','flow-file'),meta=el(detail,'span','flow-meta'),since=el(detail,'span','flow-since');
 let start=0,currentData=null;
 function paint(e,who){
  currentData=e;
  start=e.state==='running'?e.start:0;
  if(!start)write(since,'');
  node.dataset.role=e.role;node.dataset.state=e.state;node.dataset.kind=e.kind;
  if(e.path)node.dataset.file=e.path;else delete node.dataset.file;
  write(editVersion,e.delta&&e.version?'#'+e.version.slice(0,8):'');
  write(name,who);write(time,clock(e.at));write(state,states.get(e.state)||'');
  const focus=e.kind==='file'&&e.command==='focus';
  node.toggleAttribute('data-focus-file',focus);
  write(action,focus?'聚焦 '+e.path.split('/').at(-1):e.action);write(meta,e.meta||'');
  write(path,focus&&!e.path.includes('/')?'':e.path||'');
  action.title=focus?'聚焦 '+e.path:e.action;path.title=e.path||'';
  detail.hidden=!path.textContent&&!e.meta&&!start;
 }
 return {node,paint,matches(focus){
  if(!focus||!currentData)return false;
  if(focus.role)return currentData.role===focus.role;
  if(focus.files?.size)return !!currentData.path&&focus.files.has(currentData.path);
  return true;
 },tick(now){
  if(start&&now>=start){
   write(since,'已运行 '+Math.floor((now-start)/1000)+' 秒');
   detail.hidden=false;
  }
 }};
}
function pairedCalls(entries){
 // Projection only. Keep both identities in the source and count every call.
 // One successful call can share a row with one matching file receipt. An
 // ambiguous match, a failure or an outstanding request always gets its own row.
 const files=entries.filter(e=>e.kind==='file'&&e.state==='record');
 const matches=new Map(),owners=new Map();
 for(const call of entries){
  if(call.kind!=='call'||call.state!=='completed'||!call.at)continue;
  const action=call.tool!=='project_map'?call.tool:call.command==='board'?'focus':call.command;
  if(!['read_file','edit_file','apply_patch','verify','note','focus'].includes(action))continue;
  const hits=files.filter(f=>f.role===call.role&&(f.command||f.tool)===action&&
   (!call.path||call.path===f.path)&&f.at>=call.at-(action==='focus'?0:150)&&f.at<=(call.end?call.end+30:call.at+1200));
  for(const f of hits)owners.set(f,(owners.get(f)||0)+1);
  if(hits.length===1)matches.set(call,hits[0]);
 }
 for(const [call,file] of matches)if(owners.get(file)!==1)matches.delete(call);
 return matches;
}
export function selectLaneEntries(entries,notes){
 const matches=pairedCalls(entries);
 entries=entries.filter(e=>!matches.has(e));
 // Keep all bounded receipts accessible by scrolling. A new tool must not
 // jump ahead of a newer note solely because it was a write or a failure.
 return [...entries,...notes].sort((a,b)=>Number(pending(b.state))-Number(pending(a.state))||b.at-a.at);
}
// The live information stream belongs directly to the infinite canvas graph.
// No node click or hover popup is required to read ongoing collaboration, consensus or observations.
export function createActivityFlow(viewport){
 const doc=viewport.ownerDocument,win=doc.defaultView;
 const root=doc.createElement('section');root.className='code-flow';
 const feed=el(root,'section','flow-feed');
 feed.setAttribute('aria-label','实时协作信息流');
 const columns=roles.map(role=>{
  const col=el(feed,'div','flow-column');
  col.dataset.role=role;
  const range=el(col,'span','flow-range');range.hidden=true;
  const list=el(col,'ol','flow-list');
  list.dataset.role=role;
  list.setAttribute('aria-label',role==='workspace'?'观察与复核信息流':'执行与验证信息流');
  list.tabIndex=0;
  list.addEventListener('scroll',()=>markOverflow(list),{passive:true});
  return {col,list,range};
 });
 const center=el(feed,'div','flow-center');
 const issue=el(center,'strong','flow-issue'),task=el(center,'strong','flow-task'),context=el(center,'span','flow-context'),subject=el(context,'bdi','flow-subject');
 issue.setAttribute('role','status');
 const detail=el(center,'div','flow-result');
 const totals=el(detail,'span','flow-totals'),summary=el(detail,'span','flow-summary');
 const verdict=el(center,'span','flow-verdict');verdict.hidden=true;
 const consensusBox=el(center,'div','flow-consensus');consensusBox.hidden=true;
 const docsBox=el(center,'div','flow-docs');docsBox.hidden=true;
 let timer=0,state,cache=new Map(),signature='',activeFocus=null,scene,overlay=null;
 const compactRow=entry=>[entry.action,entry.meta,entry.status].filter(Boolean).join('，');
 function applyHighlight(){
  const has=!!activeFocus;
  root.toggleAttribute('data-focus-active',has);
  const file=activeFocus?.files?.size===1?[...activeFocus.files][0]:'';
  const check=state?.proofs.find(p=>p.path===file);
  verdict.hidden=!check;
  if(check){
   const short=check.path.split('/').at(-1);
   write(verdict,[short,check.names.join('、')+' 已核验',check.version&&'#'+check.version].filter(Boolean).join('  ·  '));
  }else write(verdict,'');
  for(const row of cache.values()){
   row.node.toggleAttribute('data-linked',has&&row.matches(activeFocus));
  }
 }
 function tick(){
  const now=Date.now(),parts=[];
  for(const row of cache.values())row.tick(now);
  if(state.working&&state.started&&now>=state.started)parts.push('已用 '+duration(Math.floor((now-state.started)/1000)*1000));
  if(state.failures)parts.push(state.failures+' 步未通过');
  write(summary,parts.join(' · '));
 }
 function update(model,snap,motion){
  if(root.parentNode!==model.graph)model.graph.append(root);
  scene=model.scene;
  if(!scene){clear();root.hidden=true;return;}
  const moved=model.graph!==update.graph;
  update.graph=model.graph;
  if(moved){
   for(const [i,{col}] of columns.entries()){
    col.style.left=(i?scene.x:-scene.x)+'px';
    col.style.top=scene.feedY+'px';
   }
   center.style.top=scene.summary+'px';
   center.style.width=scene.middle+'px';
   center.style.maxHeight=(scene.compact?(scene.short?52:77):91)+'px';
  }
  root.dataset.motion=String(motion);
  const hasContent=snap.entries.length||snap.notes.length||snap.agreement.length||snap.working;
  root.hidden=!hasContent;
  const nextSignature=JSON.stringify([snap.title,snap.issue,snap.subject,snap.started,snap.working,snap.actors.map(a=>[a.name,a.active,a.phase]),snap.entries,snap.notes,snap.agreement,snap.docs]);
  if(signature===nextSignature&&!moved)return;
  const animate=motion&&!!state&&!moved;
  signature=nextSignature;state=snap;
  root.dataset.working=String(snap.working);
  write(issue,snap.issue);
  center.toggleAttribute('data-issue',!!snap.issue);
  write(task,snap.title);
  context.dataset.action=snap.context;context.hidden=!snap.subject;
  write(subject,snap.subject?.split('/').at(-1)||'');subject.title=snap.subject||'';
  write(totals,snap.editSummary||[snap.callCount&&snap.callCount+' 步操作',!snap.working&&snap.fileCount&&snap.fileCount+' 条文件动态'].filter(Boolean).join(' · '));
  consensusBox.replaceChildren();
  if(snap.agreement.length){
   for(const item of snap.agreement){
    const row=el(consensusBox,'div','flow-agree');
    el(row,'span','flow-agree-tag',item.section);
    el(row,'span','flow-agree-text',item.text).title=item.text;
    if(item.recheck)el(row,'em','flow-agree-recheck','待复核');
   }
   consensusBox.hidden=false;
  }else consensusBox.hidden=true;
  docsBox.replaceChildren();
  const documents=snap.docs.filter(path=>path!==snap.subject&&!snap.entries.some(e=>e.delta&&e.path===path));
  if(documents.length){
   el(docsBox,'span','flow-docs-label','文档');
   for(const d of documents.slice(0,4))el(docsBox,'span','flow-doc-pill',d.split('/').at(-1)).title=d;
   docsBox.hidden=false;
  }else docsBox.hidden=true;
  const next=new Map();
  for(const [i,actor] of snap.actors.entries()){
   const col=columns[i],lane=col.list;
   lane.setAttribute('aria-label',actor.name+' 的操作记录');
   col.col.toggleAttribute('data-running',actor.active&&!actor.waiting);
   const actorEntries=snap.entries.filter(e=>e.role===actor.role);
   const actorNotes=snap.notes.filter(n=>n.role===actor.role);
   const visible=selectLaneEntries(actorEntries,actorNotes);
   col.col.hidden=!visible.length&&!actor.active;
   // Respect readers who scrolled away from the latest event. Restore the
   // same row and pixel offset after new calls or a pending call settling.
   const top=lane.scrollTop;
   const anchor=top>2&&[...lane.children].find(n=>n.offsetTop+n.offsetHeight>top);
   const delta=anchor?anchor.offsetTop-top:0;
   const prior=lane.firstElementChild;
   for(const [j,e] of visible.entries()){
    const row=cache.get(e.key)||entryNode(doc);
    row.paint(e,actor.name);
    row.node.toggleAttribute('data-verified',e.confirmed===true);
    const target=e.path&&model.elements.has(e.path);
    if(target){
     row.node.dataset.trace=e.path;row.node.tabIndex=0;
     row.node.setAttribute('aria-label',compactRow(e)+'，定位 '+e.path);
    }else{
     delete row.node.dataset.trace;row.node.removeAttribute('tabindex');row.node.removeAttribute('aria-label');
    }
    if(lane.children[j]!==row.node)lane.insertBefore(row.node,lane.children[j]||null);
    next.set(e.key,row);
    if(animate&&!anchor&&!j&&!cache.has(e.key)&&e.at&&Math.abs(Date.now()-e.at)<4500&&row.node.animate){
     row.node.animate([{opacity:.4},{opacity:1}],
      {duration:210,easing:'ease-out'});
    }
   }
   for(const child of [...lane.children].slice(visible.length))child.remove();
   if(anchor&&anchor.parentNode===lane)lane.scrollTop=anchor.offsetTop-delta;
   else if(!anchor&&prior!==lane.firstElementChild)lane.scrollTop=0;
  }
  cache=next;applyHighlight();tick();
  if(snap.working&&!timer)timer=win.setInterval(tick,1000);
  if(!snap.working&&timer){win.clearInterval(timer);timer=0;}
 }
 function setOverlay(rect){
  const next=rect&&[rect.x,rect.y,rect.width,rect.height].every(Number.isFinite)?rect:null;
  if(next===overlay||next&&overlay&&['x','y','width','height'].every(k=>next[k]===overlay[k]))return false;
  overlay=next;
  return true;
 }
 // The two columns share the map's transform. Only the list under the
 // overlapping portrait loses vertical space. The project keeps its area.
 function markOverflow(list){
  list.toggleAttribute('data-above',list.scrollTop>2);
  const more=list.scrollHeight-list.clientHeight-list.scrollTop>2;
  list.toggleAttribute('data-scroll',more);
  const {range}=columns.find(c=>c.list===list);
  const rows=[...list.children],top=list.scrollTop,bottom=top+list.clientHeight;
  range.hidden=!(more||top>2)||!rows.length;
  if(range.hidden)return;
  const first=rows.findIndex(n=>n.offsetTop>=top-1);
  const last=rows.findLastIndex(n=>n.offsetTop+n.offsetHeight<=bottom+1);
  const span=first<0||last<first?'共 '+rows.length+' 条':
   (first===last?String(first+1):(first+1)+'–'+(last+1))+' / '+rows.length;
  write(range,(top>2?'↑  ':'')+span+(more?'  ↓':''));
 }
 function measure(width,height){
  if(root.hidden||!scene)return;
  const rect=(root.closest('.map-stage')||viewport).getBoundingClientRect();
  for(const [i,{list}] of columns.entries()){
   const cx=width/2+(i?scene.x:-scene.x),y=scene.origin+scene.feedY;
   let stop=height-5;
   if(overlay){
    const left=overlay.x-rect.left,top=overlay.y-rect.top;
    if(left<cx+scene.lane/2&&left+overlay.width>cx-scene.lane/2&&top+overlay.height>y&&top>y){
     stop=Math.min(stop,top-9);
    }
   }
   const cap=Math.max(60,Math.floor(stop-y)-(scene.compact||scene.short?17:0))+'px';
   if(list.style.maxHeight!==cap)list.style.maxHeight=cap;
   markOverflow(list);
  }
 }
 // A deliberate selection reveals matching records in both columns.
 // A hover, incoming receipt or unchanged selection must not move the reader.
 let pinned='';
 const bookmarks=new Map();
 function highlight(focus,pin=''){
  activeFocus=focus||null;
  applyHighlight();
  if(pin===pinned)return;
  pinned=pin;
  for(const [list,{previous,shown}] of bookmarks){
   if(Math.abs(list.scrollTop-shown)<1)list.scrollTop=previous;
  }
  bookmarks.clear();
  if(!pin||!focus?.files?.size)return;
  for(const {list} of columns){
   const rows=[...list.children].filter(n=>n.hasAttribute('data-linked'));
   if(!rows.length||list.clientHeight<=0)continue;
   const previous=list.scrollTop;
   // Notes and edits may already be visible while the verification for this
   // same file is off-screen. Reveal the last valid check in each column.
   const check=focus.files.size===1&&rows.find(n=>n.hasAttribute('data-verified'));
   const visible=n=>n.offsetTop>=previous&&n.offsetTop+n.offsetHeight<=previous+list.clientHeight;
   if(check?visible(check):rows.some(visible))continue;
   const anchor=check||rows[0];
   list.scrollTop=check?anchor.offsetTop:Math.max(0,anchor.offsetTop-Math.max(0,list.clientHeight-anchor.offsetHeight)*.72);
   bookmarks.set(list,{previous,shown:list.scrollTop});
  }
 }
 function clear(){
  win.clearInterval(timer);timer=0;state=null;signature='';activeFocus=null;
  bookmarks.clear();pinned='';cache.clear();update.graph=null;scene=null;
  for(const col of columns){col.list.replaceChildren();col.list.scrollTop=0;}
  consensusBox.replaceChildren();consensusBox.hidden=true;
  docsBox.replaceChildren();docsBox.hidden=true;
  root.remove();
 }
 return {update,measure,setOverlay,highlight,clear,destroy:clear};
}
