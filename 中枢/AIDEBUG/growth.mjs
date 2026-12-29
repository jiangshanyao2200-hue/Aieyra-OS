// AI-NODE: hub.growth | 生长 | [data-node="hub.growth"] | center.growth
// AI-CHAIN: hub.growth -> hub.map | 同一地图的成员、议程与文件投影，共用只读详情 | center | center.map
// AI-CHAIN: hub.growth -> hub.cultivation | 只读核对节点供养、计量来源与候选进展 | center | center.growth
import {createRoleRing,paintRoleRing,normalizeContactEffects,safeAvatarSource} from '../UI/role-identity.mjs';
import {memberName,visibleMember} from '../../核心/OS/Program/contacts/growth-people.mjs';
import {activityRows,fileLabels,developmentMembers,linkIdentity,tracksForMember} from './growth-review.mjs';
import {growthLayout,fibrePath} from './neural-space.mjs';
import {growthFamilies} from './growth-layout.mjs';
import {reportingSeats,taskFile,activeTask} from './growth-motion.mjs';
import {recentId,recentPath,connectKnowledge} from './knowledge-context.mjs';
const phases={planned:'待接手',development:'开发中',review:'待复核',merged:'待发布',published:'已发布',withdrawn:'已撤回'};
const installationLabels=new Map(Object.entries({
 available:'本机可更新',reviewed:'本机已核对',needs_build:'本机需要重新编译',
 prepared:'候选已准备',validated:'本机验证通过，尚未安装',waiting_idle:'本机等待空闲交接',
 handoff:'本机正在交接',deferred:'本机已暂缓',rejected:'本机已拒绝此更新',
 committed:'本机已安装',rolled_back:'本机已回退'
}));
const stages={scope:'登记范围',impact:'预计影响',open:'待认领',claimed:'已接手',working:'开发中',submitted:'待复核',verified:'已复核',merged:'已合并',returned:'需修改',planned:'计划中'};
const ops={planning:'规划',reading:'阅读',editing:'编辑',testing:'测试',reviewing:'复核',developing:'开发'};
const states={loading:'正在读取议程…',signedOut:'登录后查看议程',disabled:'共创服务尚未开放',offline:'连接中断，正在重试'};
const clock=value=>new Date(value).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const finished=item=>['published','withdrawn'].includes(item.phase);
const graphemes=new Intl.Segmenter('zh',{granularity:'grapheme'});
const captionWords=new Intl.Segmenter('zh',{granularity:'word'});
function paintCaption(node,text,limit){
 const letters=[...graphemes.segment(text)];
 if(letters.length<=limit){
  node.textContent=text;return;
 }
 // Keep status phrases whole and centre a second line on the same axis.
 // Do not let an unbounded user subject spill across the next district.
 const room=Math.max(limit,6);
 const split=[...captionWords.segment(text)].map(w=>w.index);
 let cut=0,best=Infinity;
 for(let i=1;i<letters.length&&i<=room;i++){
  const at=letters[i].index;
  if(letters.length-i>room||/^[，。！？、…·：)]/u.test(text.slice(at)))continue;
  const cost=Math.abs(letters.length-2*i)+(split.includes(at)?0:3);
  if(cost<best){cut=at;best=cost;}
 }
 if(!cut){node.textContent=letters.slice(0,limit-1).map(s=>s.segment).join('')+'…';return;}
 node.setAttribute('pointer-events','bounding-box');
 node.replaceChildren(...[text.slice(0,cut),text.slice(cut)].map((line,i)=>{
  const span=node.ownerDocument.createElementNS(node.namespaceURI,'tspan');
  span.setAttribute('x','0');span.setAttribute('y',i?'14':'-14');
  span.textContent=line;return span;
 }));
}
export function fileTargets(issue,index){
 const targets=new Map();
 for(const row of issue?.files||[]){
  const id='code:'+row.path;
  if(index?.byId.get(id)?.data?.path===row.path)targets.set(id,row);
 }
 for(const edge of issue?.impact||[]){
  const id='code:'+edge.path;
  if(!targets.has(id)&&index?.byId.get(id)?.data?.path===edge.path)targets.set(id,{...edge,state:'impact'});
 }
 return targets;
}

// A proposal describes its full scope. A contributor sees only their own tasks
// and dependency edges originating at the paths they own.
export function memberAgenda(item,id){
 if(!id||item.proposer===id)return item;
 const tasks=item.tasks.filter(t=>t.seat===id);
 if(!tasks.length)return null;
 const owned=new Set(tasks.flatMap(t=>t.paths));
 return {...item,tasks,files:item.files.filter(f=>owned.has(f.path)),
  impact:(item.impact||[]).filter(e=>owned.has(e.from))};
}

// The directory supplies real numeric seat IDs. Never allocate a point for
// a placeholder, an empty identity or a duplicate at a page boundary.
export function roster(rows,viewer){
 const byId=new Map();
 for(const row of rows){
  if(!Number.isSafeInteger(row?.id)||row.id<1||row.placeholder===true||row.unknown===true||byId.has(row.id))continue;
  if(![row.name,row.username,row.station].some(v=>typeof v==='string'&&v.trim())&&row.accountCard==null&&row.id!==viewer)continue;
  byId.set(row.id,visibleMember(row,viewer));
 }
 return [...byId.values()].sort((a,b)=>a.id-b.id);
}

// The same world coordinates drive the thumbnail, camera target and beams.
// Adjacent sectors keep disjoint bounds. Zoom resolves a sector in place.
export function memberLayout(count,center=growthLayout,pinned=0){
 if(!count)return [];
 const {x,y,rx,ry}=center;
 const total=count<=12?count:Math.min(10,Math.max(5,Math.ceil(count/12)));
 const reserved=count>12?Math.min(3,Math.max(0,pinned)):0;
 const boundary=i=>i<=reserved?i:reserved+Math.floor((i-reserved)*(count-reserved)/(total-reserved));
 const step=Math.min(146,2*rx*Math.sin(Math.PI/Math.max(2,total))*.93);
 return Array.from({length:total},(_,i)=>{
  const a=total<=2?-(1+2*i)*Math.PI/4:Math.PI*2*i/total-Math.PI/2;
  const point={x:x+rx*Math.cos(a),y:y+ry*Math.sin(a),step};
  const start=boundary(i),end=boundary(i+1);
  const cols=Math.ceil(Math.sqrt(end-start)),rows=Math.ceil((end-start)/cols);
  const spacing=cols===1?step:step*.7/cols;
  const points=Array.from({length:end-start},(_,j)=>{
   const row=Math.floor(j/cols),size=Math.min(cols,end-start-row*cols);
   return {x:point.x+(j%cols-(size-1)/2)*spacing,y:point.y+(row-(rows-1)/2)*spacing,step:spacing};
  });
  return {point,start,end,points};
 });
}

// The roster is a relationship, independent of any active file. Use the
// same projected centres as the buttons, never a DOM measurement or tween.
// An expanded group shares a spine and one branch per visible row.
export function memberBranch(anchor,point,rows,spacing=0){
 const side=point.x<anchor.x?-1:1;
 const x=point.x-side*spacing,y=point.y;
 const coord=(x,y)=>x.toFixed(2)+' '+y.toFixed(2);
 const bend=Math.min(16,Math.hypot(x-anchor.x,y-anchor.y)*.12);
 const angle=Math.atan2(y-anchor.y,x-anchor.x);
 const cx=(anchor.x+x)/2-Math.sin(angle)*bend,cy=(anchor.y+y)/2+Math.cos(angle)*bend;
 let path='M'+coord(anchor.x,anchor.y)+' Q'+coord(cx,cy)+' '+coord(x,y);
 if(rows){
  let min=y,max=y;
  for(const [py,px] of rows){
   min=Math.min(py,min);max=Math.max(py,max);
   path+=' M'+coord(x,py)+' H'+px.toFixed(2);
  }
  path+=' M'+coord(x,min)+' V'+max.toFixed(2);
 }
 return path;
}

export function mountGrowth({api,page,stage,openGrowth,expandGroup,repaint,onRoster}){
 const doc=page.ownerDocument,win=doc.defaultView;
 function add(parent,tag,cls,text){
  const el=doc.createElement(tag);if(cls)el.className=cls;
  if(text!=null)el.textContent=String(text);
  parent?.append(el);return el;
 }
 function svg(parent,tag,cls){
  const node=doc.createElementNS('http://www.w3.org/2000/svg',tag);
  node.setAttribute('class',cls);parent.append(node);return node;
 }
 // Preserve unchanged rows, text selection and running avatar animations while
 // polling. Only element children are produced by the section renderers.
 function syncSections(host,fragment,anchor){
  if(!host.isEqualNode||!fragment.children){
   host.replaceChildren(fragment);
   return anchor;
  }
  const next=Array.from(fragment.children);
  for(let i=0;i<next.length;i++){
   const current=host.children[i],row=next[i];
   if(!current)host.append(row);
   else if(!current.isEqualNode(row))current.replaceWith(row);
   else if(row===anchor)anchor=current;
  }
  while(host.childElementCount>next.length)host.lastElementChild.remove();
  return anchor;
 }
 const panel=add(null,'section','hg-panel');panel.id='hub-growth';
 panel.setAttribute('aria-label','生长与开发议程');
 const heading=add(panel,'div','hg-heading');
 const sync=add(heading,'span','hg-sync');sync.setAttribute('role','status');
 // The local ledger belongs to the OS profile, never to a selected Link seat.
 const project=add(panel,'section','hg-project');project.hidden=true;
 const flowNotice=add(panel,'p','hg-flow-stale');flowNotice.setAttribute('role','status');
 const supply=add(panel,'section','hg-supply');
 supply.setAttribute('aria-label','Token 供养');
 const main=add(panel,'div','hg-content');
 const distribution=add(panel,'section','hg-distribution');
 distribution.setAttribute('aria-label','程序联测与节点供养明细');
 distribution.hidden=supply.hidden=true;
 let flowEpoch=0,flowTimer=0,pendingFlow=false,nextFlowAt=0,flowSignature='';
 const count=n=>Number.isSafeInteger(n)&&n>=0?n.toLocaleString('zh-CN'):'—';
 function resetFlow(){
  win.clearTimeout(flowTimer);flowTimer=0;
  flowEpoch++;pendingFlow=false;nextFlowAt=0;flowSignature='';
  flowNotice.textContent='';supply.hidden=distribution.hidden=true;
  supply.replaceChildren();distribution.replaceChildren();
 }
 function showFlow(data){
  if(data?.schema!=='aieyra.growth.flow/1')throw Error('没有兼容的账本快照');
  const {fleet:f,queue:q,tasks:t,sources,nodes}=data;
  const head=doc.createDocumentFragment(),tail=doc.createDocumentFragment();
  const title=add(head,'div','hg-flow-title');
  add(title,'h3','','Token 供养');
  add(title,'span','',count(f.total)+' 个供给者 · '+count(f.active)+' 已启用 · '+count(f.pending)+' 待核');
  const stats=add(head,'div','hg-flow-stats');
  for(const [name,value] of [['待复核',q.pending],['已验收',q.accepted],['已回退',q.reverted],['涉及节点',data.networkAvailable===false?null:nodes.length]]){
   const cell=add(stats,'div');
   add(cell,'span','',name);add(cell,'strong','',count(value));
  }
  const target=data.next?.node&&nodes.find(n=>n.node===data.next.node);
  const note=data.networkAvailable===false?'节点图暂不可用。保留本机计量，节点归属待核对。':
   data.next?.kind==='review'&&target?'优先复核「'+target.label+'」的同版证据。':
   q.unmappedPending?'有候选对应的节点已不在当前版本，请先核对归属。':
   q.awaitingActivation?count(q.awaitingActivation)+' 个候选仍需先核对供给者资格，再独立复验。':
   q.pending?'待复核候选需核验成果摘要和提交后的同版检查。':
   q.held?'有候选已隔离，需复查授权与证据。':
   t.completed>t.linked?'还有完成记录未匹配到候选，请核对成果摘要。':
   !f.total?'尚无供给记录。':'暂无待复核候选。';
  if(data.networkAvailable===false||q.pending||q.held||q.unmappedPending||q.awaitingActivation||t.completed>t.linked)add(head,'p','hg-flow-note',note);
  if(data.networkAvailable!==false&&(q.pending>0||q.held>0)){
   const review=add(head,'div','hg-flow-review');
   add(review,'span','','本机人工复核 · 在工程根目录只读查看汇总或逐条候选');
   add(review,'code','','.\\AIDEBUG.cmd review digest');
   add(review,'code','','.\\AIDEBUG.cmd review list');
  }
  const ledger=add(head,'div','hg-flow-usage');
  ledger.hidden=!Object.values(sources).some(row=>row?.receipts);
  for(const [key,name] of [['metered','系统实报'],['estimated','估算'],['claimed','外部自报'],['unknown','用量未知']]){
   const r=sources[key],cell=add(ledger,'div');
   add(cell,'span','',name);
   add(cell,'strong','',key==='unknown'?count(r.receipts)+' 条':r.receipts?count(r.input+r.output):'—');
   if(r.receipts&&key!=='unknown'){
    add(cell,'small','','输入 '+count(r.input)+' · 输出 '+count(r.output));
    add(cell,'small','',count(r.receipts)+' 条'+(r.cacheKnown?' · 其中缓存 '+count(r.cached)+(r.cacheKnown<r.receipts?'（部分记录）':''):''));
   }
  }
  if(t.completed===null||t.completed||t.linked||t.blocked||t.interrupted)add(head,'p','hg-flow-detail',t.completed===null?'旧版账本没有任务明细':
   '任务完成 '+count(t.completed)+' · 已匹配候选 '+count(t.linked)+' · 受阻或中断 '+count(t.blocked+t.interrupted));
  const stalled=nodes.filter(n=>n.interrupted>0||n.blocked>0);
  if(stalled.length){
   const first=stalled.find(n=>n.interrupted>0)||stalled[0];
   const detail=[first.label,first.interrupted>0&&'中断 '+count(first.interrupted),first.blocked>0&&'受阻 '+count(first.blocked)];
   add(head,'p','hg-flow-detail',detail.filter(Boolean).join(' · ')+
    (stalled.length>1?'，另有 '+count(stalled.length-1)+' 个节点':'')+'。请核对原工位的检查点和已交成果。');
  }
  const other=[['待核对节点的候选',q.unmappedPending],['未归属记录',data.unassigned],['已隔离',q.held],['已拒绝',q.rejected],['已暂停',f.paused],['已撤销',f.revoked]]
   .filter(([,n])=>n).map(([label,n])=>label+' '+count(n));
  if(other.length)add(head,'p','hg-flow-detail',other.join(' · '));
  const programs=data.programs;
  const hasRoles=Array.isArray(programs?.items)&&programs.items.length>0&&['passed','review'].includes(programs.state);
  if(programs){
   add(head,'h3','','程序联测');
   const rows=Array.isArray(programs.items)?programs.items:[];
   const issue=rows.find(r=>!r.passed);
   const when=Number.isSafeInteger(programs.at)?new Date(programs.at).toLocaleString('zh-CN',{hour12:false}):'';
   const gap={'other-build':'已有联测属于其他构建',stale:'上次联测距今已超过 24 小时',missing:'暂无同版联测记录'};
   const message=programs.state==='passed'?'同版完成 '+count(programs.completed)+' / '+count(programs.total)+' 个程序角色':
    programs.state==='review'?'优先复查 '+(issue?issue.app+' · '+issue.name+' · '+issue.stage:programs.stage):
    (gap[programs.state]||gap.missing);
   add(head,'p',programs.state==='review'?'hg-flow-note':'hg-flow-detail',message+(when?' · '+when:''));
   if(hasRoles){
    add(tail,'h3','','程序往返记录');
    add(tail,'p','hg-flow-detail','往返耗时包括打开程序、执行工具和返回原会话。观察席参与时，也计入等待回信的时间。');
    for(const row of [...rows].sort((a,b)=>Number(a.passed)-Number(b.passed))){
     const line=add(tail,'div','hg-flow-node');
     add(line,'strong','',row.app+' · '+row.name);
     add(line,'span','',row.stage+(Number.isSafeInteger(row.ms)&&row.ms>=0?' · '+count(row.ms)+' ms':''));
    }
   }
  }
  if(hasRoles||nodes.length){
   const sections=[hasRoles&&'程序往返记录',nodes.length>0&&'节点供养明细'].filter(Boolean);
   add(head,'p','hg-flow-guide','向下滚动，在议程后查看'+sections.join('和')+'。');
  }
  if(nodes.length){
   add(tail,'h3','','节点供养明细');
   add(tail,'p','hg-flow-detail','只匹配同一供给者、节点与成果摘要。');
   // Keep each ledger row and its source order. A missing count is not a cleared queue.
   const groups=[['待复核',[]],['暂无待复核',[]],['待核对数量',[]]];
   for(const n of nodes){
    const index=n.pending===0?1:Number.isSafeInteger(n.pending)&&n.pending>0?0:2;
    groups[index][1].push(n);
   }
   for(const [label,items] of groups){
    if(!items.length)continue;
    add(tail,'h4','hg-flow-group',label+' · '+count(items.length)+' 个节点');
    const list=add(tail,'ul','hg-flow-list');
    for(const n of items){
     const line=add(list,'li','hg-flow-node');
     add(line,'strong','',n.label);
     add(line,'span',n.pending>0?'hg-flow-count':'',count(n.pending)+' 待复核');
     const extra=[['实报',n.metered],['估算',n.estimated],['自报',n.claimed],['未计量',n.unknown],['任务完成',n.completed],['匹配候选',n.linked],['中断',n.interrupted],['受阻',n.blocked],['隔离',n.held],['拒绝',n.rejected],['回退',n.reverted]]
      .filter(([key,v])=>v||v===0&&['实报','估算','自报'].includes(key))
      .map(([k,v])=>k+' '+count(v)+(k==='未计量'?' 条':''));
     add(line,'small','',[count(n.receipts)+' 条记录',count(n.accepted)+' 已验收',...extra].join(' · '));
    }
   }
  }
  syncSections(supply,head);syncSections(distribution,tail);
  distribution.hidden=!distribution.childElementCount;
 }
 function flowVisible(){
  return available()&&headingEl&&panel.isConnected&&!member&&!group;
 }
 function readingFlow(){
  const sel=doc.getSelection?.();
  return panel.parentElement?.scrollTop>4||sel?.type==='Range'&&panel.contains(sel.anchorNode);
 }
 // A signed-out account stops the community poll, not the local ledger.
 // Keep a single wakeup while this panel is visible. Never replace a
 // selection or scroll position just because a retry has become due.
 function scheduleFlow(){
  if(flowTimer||!flowVisible()||pendingFlow)return;
  const wait=nextFlowAt-Date.now();
  flowTimer=win.setTimeout(()=>{flowTimer=0;void readFlow();},wait>0?wait:5000);
 }
 async function readFlow(){
  if(!flowVisible()||pendingFlow)return;
  if(Date.now()<nextFlowAt||readingFlow()){scheduleFlow();return;}
  win.clearTimeout(flowTimer);flowTimer=0;
  const ticket=flowEpoch;
  pendingFlow=true;supply.hidden=false;
  if(!supply.childElementCount)add(supply,'p','hg-flow-detail','正在读取本地供养记录…');
  try{
   const result=await api.hub({action:'cultivation',request:{op:'snapshot',project:'os',view:'growth'}});
   if(ticket!==flowEpoch||!flowVisible()||readingFlow())return;
   if(!result?.ok)throw Error();
   const signature=JSON.stringify(result.data);
   if(signature!==flowSignature){showFlow(result.data);flowSignature=signature;}
   if(flowNotice.textContent)flowNotice.textContent='';
   nextFlowAt=Date.now()+15000;
  }catch{
   if(ticket!==flowEpoch||!flowVisible()||readingFlow())return;
   // Only a transient failure of this same profile may retain a snapshot.
   // resetFlow invalidates the ticket and removes both the rows and the notice.
   if(flowSignature){
    if(!flowNotice.textContent)flowNotice.textContent='供养记录暂未刷新，显示上次读取结果';
   }else{
    supply.replaceChildren();add(supply,'p','hg-flow-detail','暂时无法读取本地供养记录');
   }
   nextFlowAt=Date.now()+5000;
  }finally{
   if(ticket===flowEpoch){pendingFlow=false;scheduleFlow();}
  }
 }
 const detail=add(stage.querySelector('.hub-node-detail'),'div','hg-context');detail.hidden=true;
 const layer=add(stage,'div','hg-markers');layer.setAttribute('aria-hidden','true');
 const branches=svg(layer,'svg','hg-branches'),links=new Map();
 const beams=svg(layer,'svg','hg-beams'),marksHost=add(layer,'div','hg-marks-host');
 const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)');
 const peopleHost=add(stage,'div','hg-people');peopleHost.setAttribute('aria-label','共创成员');
 const peopleNodes=new Map(),markers=new Map(),avatars=new Map(),badges=[];
 const markerOwners=new Set();
 let marker,index,overview,personal,people=[],publicPeople=[],member=0,group=null,inspectedFile='',headingEl;
 let captionText='',captionLimit=12;
 let epoch=0,timer=0,active=false,loading=false,failures=0,lastSync=0,state='loading';
 let extraLoading=false,expiryTimer=0;
 const available=()=>active&&!page.hidden&&!doc.hidden;
 const workRows=(shared,local,viewer=overview?.seat)=>activityRows(shared,local.map(t=>t.pending||t.activity==='blocked'?{...t,working:false}:t),Date.now(),viewer);
 function mapPeople(tracks,viewer=overview?.seat){
  let rows=publicPeople;
  // A verified local station can arrive before the viewer's directory card.
  // Do not add an account just because a visitor has opened the map.
  if(Number.isSafeInteger(viewer)&&viewer>0&&tracks.some(t=>t.local&&t.member===viewer)&&!rows.some(r=>r.id===viewer)){
   rows=[...rows,{id:viewer,name:'我'}];
  }
  return developmentMembers(rows,tracks);
 }
 const allTracks=()=>workRows(overview?.tracks,localDevelopment);
 const selectedTracks=()=>tracksForMember(member&&personal?.tracks?.length
  ?workRows([...personal.tracks,...(overview?.tracks||[])],localDevelopment):allTracks(),member);
 // Reuse the visible snapshot immediately. Only the member's own issues pass
 // memberAgenda. Never reuse the overview's counts or its pagination cursor.
 const chosen=()=>!member?overview:linkIdentity(member)
   ?{seat:member,issues:[],tracks:selectedTracks(),more:false}
   :personal||(overview&&{seat:overview.seat,issues:overview.issues,installation:overview.installation,more:false});
 const currentUser=()=>directory.get(member);
 const live=m=>(state==='live'||m?.local||m?.localActivity)&&m?.online===true&&m.working===true&&Number.isSafeInteger(m.workingUntil)&&m.workingUntil>Date.now();
 const presence=m=>live(m)?'working':m.link||state!=='live'||m.online==null?'unknown':m.online?'online':'offline';
 const workLabel=m=>m.fromTrack&&!m.link?'工位工作中':(m.link?'报工 · ':'正在')+(ops[m.activeOp]||'开发');
 const statusName={working:'工作中',online:'在线',offline:'离线',unknown:'状态未知'};
 function portraitOptions(m){
  // The chat alias "working" means model wait. Public seats report an operation.
  const toolEffect=({reading:'reader',editing:'editor',testing:'terminal'})[m.activeOp]||'generic';
  // A real portrait stays visible during work. The status and current action remain beside it.
  return {doc,state:live(m)&&!m.fromTrack&&!m.hasAvatar?'tool':'idle',live:live(m)&&!m.fromTrack,toolEffect};
 }
 const participant=(item,id)=>item.participants.find(u=>u.id===id);
 const statusText=row=>row.state==='working'?'任务进行中':stages[row.state]||row.state;
 const visibleState=(item,row)=>taskFile(item,row,directory.get(row.seat),state==='live');
 let connectionNotice='',connectionRetry=0;
 function summary(){
  if(!marker)return;
  const item=overview?.issues[0],tracks=allTracks();
  const work=tracks.find(t=>t.working&&!t.pending&&(t.local||state==='live'));
  const title=work?.title||(state==='offline'?connectionNotice||states.offline:item?.title||tracks[0]?.title||states[state]||'暂无议题');
  const meta=work?[work.local&&'本机',team?.working&&team.working+' 人',ops[work.activity]||'开发'].filter(Boolean).join(' · '):
   state==='live'&&item?phases[item.phase]:'';
  captionText=title;
  paintCaption(marker.querySelector('.hg-caption'),title,captionLimit);
  marker.querySelector('.hg-status').textContent=meta;
  marker.dataset.working=String(!!(team?.working||work));
  marker.setAttribute('aria-description',[title,meta].filter(Boolean).join('，'));
  marker.dataset.growthState=state;
 }
 function bindNode(node,makeSvg){
  marker=node;paintKey='';
  const g=makeSvg('g',{class:'hg-label'});
  const r=center.radius;
  const orbit=makeSvg('g',{class:'hg-orbit','pointer-events':'none','aria-hidden':'true'});
  for(const radius of [r+32,r+60])orbit.append(makeSvg('circle',{r:radius,fill:'none'}));
  orbit.append(makeSvg('circle',{cx:r+32,cy:0,r:5,fill:'var(--node-accent)'}));
  node.append(orbit,makeSvg('rect',{x:-r,y:-r,width:2*r,height:2*r,rx:24,class:'hg-core',stroke:'var(--node-accent)','stroke-width':2}));
  for(const [cls,title] of [['name','生长'],['caption',''],['status','']]){
   g.append(makeSvg('text',{x:0,y:0,'text-anchor':'middle',class:'hg-'+cls},title));
  }
  node.append(g);summary();
 }
 function seatIdentity(seat){
  const a=seat.appearance||{};
  const key=avatarKey(seat);
  const pic=seat.hasAvatar?avatars.get(key)?.avatar||'':'';
  return {role:'matrix',name:displayName(seat),avatar:pic,ring:a.ring||'pulse',effects:normalizeContactEffects(a.effects,a.ring),innerColor:/^#[a-f0-9]{6}$/i.test(a.innerColor)?a.innerColor:''};
 }
 // Only visible faces and the selected profile need images. Back pressure
 // applies across account changes, including requests already in flight.
 const queue=new Map(),inFlight=new Map(),portraitUsers=new Map();
 let running=0;
 const avatarKey=seat=>(seat.avatarSeat||seat.id)+':'+(seat.updated||0);
 function visiblePortraits(key){
  return (portraitUsers.get(key)||[]).filter(m=>member===m.id||peopleNodes.has(m.id));
 }
 function requestAvatar(seat){
  if(!seat?.hasAvatar||state!=='live'||!available())return;
  const key=avatarKey(seat),cached=avatars.get(key);
  if(cached?.avatar||cached?.retry>Date.now()||inFlight.get(key)===epoch)return;
  queue.set(key,seat);
  drain();
 }
 function drain(){
  while(available()&&state==='live'&&running<4&&queue.size){
   const [key,seat]=queue.entries().next().value;queue.delete(key);
   if(!visiblePortraits(key).length)continue;
   const ticket=epoch;
   inFlight.set(key,ticket);running++;
   void Promise.resolve().then(()=>api.hub({action:'growth',avatarSeat:seat.avatarSeat||seat.id})).catch(()=>null).then(res=>{
    if(ticket!==epoch||!available())return;
    const targets=visiblePortraits(key);
    if(!targets.length)return;
    if(avatars.size>=128)avatars.delete(avatars.keys().next().value);
    const rawAvatar=safeAvatarSource(res?.avatar);
    const avatar=rawAvatar.startsWith('data:image/')?rawAvatar:'';
    avatars.set(key,{avatar,retry:Date.now()+30000});
    if(!avatar)return;
    for(const latest of targets){
     const node=peopleNodes.get(latest.id);
     if(node?.dataset.face==='grid')gridFace(node.firstElementChild,seatIdentity(latest));
     const ring=member===latest.id&&main.querySelector('.hg-member-banner .role-ring');
     if(ring){
      const options=portraitOptions(latest);
      paintRoleRing(ring,seatIdentity(latest),options.state,doc,options);
     }
    }
   }).finally(()=>{
    if(inFlight.get(key)===ticket)inFlight.delete(key);
    running--;drain();
   });
  }
 }
 let center=growthLayout,sectors=[],layoutKey='',paintKey='',revision=0,expires=Infinity;
 let team=null;
 const directory=new Map(),aliases=new Map(),groups=new Map();
 const displayName=row=>row?.link?memberName({station:row.name},'Link 工位'):memberName(row,aliases.get(row?.id),overview?.seat);
 function trackName(track){
  const author=directory.get(track.member||track.seat);
  return author?displayName(author):memberName(track,'Link 工位');
 }
 function syncPeople(rows){
  directory.clear();aliases.clear();portraitUsers.clear();
  const activeOwners=new Set(),owners=new Set();
  expires=Infinity;
  for(const m of rows){
   if(m.hasAvatar){
    const key=avatarKey(m);
    if(!portraitUsers.has(key))portraitUsers.set(key,[]);
    portraitUsers.get(key).push(m);
   }
   // Unbound workstations still have agendas but are never counted as users.
   const account=m.link?m.member:m.id;
   if(account)owners.add(account);
   if(live(m)){
    if(account)activeOwners.add(account);
    expires=Math.min(expires,m.workingUntil);
   }
   directory.set(m.id,m);
  }
  const now=Date.now();
  const reports=allTracks();
  reporting=reportingSeats(reports,directory,state==='live',member,now);
  participants=new Set(rows.filter(m=>!m.link&&m.joined===true).map(m=>m.id));
  for(const m of rows)if(m.link&&m.member)participants.add(m.member);
  for(const item of [...(overview?.issues||[]),...(personal?.issues||[])]){
   if(finished(item))continue;
   if(item.proposer)participants.add(item.proposer);
   for(const t of item.tasks||[]){
    if(t.seat)participants.add(t.seat);
    if(activeTask(item,t,directory.get(t.seat),state==='live',now))expires=Math.min(expires,t.until);
   }
  }
  for(const t of reports){
   // Never infer an account from a local label, task author or matching name.
   if(!t.local&&t.station&&t.member&&directory.get(t.seat)?.member===t.member&&!aliases.has(t.member))aliases.set(t.member,t.station);
   if((t.working||t.local)&&t.until>now)expires=Math.min(expires,t.until);
  }
  for(const t of overview?.tracks||[]){
   if(t.expires>now)expires=Math.min(expires,t.expires);
  }
  // Stop the public work effect locally even while a directory request
  // is outstanding. One timeout covers the nearest visible expiry.
  if(expiryTimer)win.clearTimeout(expiryTimer);
  expiryTimer=0;
  if(available()&&Number.isFinite(expires)){
   expiryTimer=win.setTimeout(()=>{
    expiryTimer=0;
    if(!available())return;
    people=mapPeople(allTracks());
    if(linkIdentity(member)&&!people.some(m=>m.id===member))member=0;
    render();
   },Math.max(1,expires-Date.now()));
  }
  team=state==='live'||rows.some(m=>m.local)?{working:activeOwners.size,total:owners.size}:null;
  onRoster?.(team);
  // Equal counts can hide replacement, reordering, or a change of owner.
  const key=JSON.stringify([overview?.seat,...rows.map(m=>[m.id,m.member])]);
  if(layoutKey!==key){layoutKey=key;sectors=growthFamilies(rows,overview?.seat,center,memberLayout);}
  revision++;
 }
 // Map portraits are static. The open profile retains its full contact effects.
 function gridFace(orb,identity){
  const glyph=graphemes.segment(identity.name).containing(0)?.segment||'';
  if(!identity.avatar){orb.textContent=glyph;return;}
  if(orb.firstElementChild?.getAttribute('src')===identity.avatar)return;
  const img=doc.createElement('img');img.alt='';img.decoding='async';
  img.onerror=()=>{if(img.parentNode===orb)orb.textContent=glyph;};
  img.src=identity.avatar;orb.replaceChildren(img);
 }
 let reporting=new Set(),participants=new Set();
 function branchFor(id,ids,owner,source,target){
  if(!owner&&!(ids?ids.every(key=>participants.has(key)):participants.has(id)))return null;
  let path=links.get(id);
  if(!path){
   path=svg(branches,'path',owner?'hg-branch hg-station-link':'hg-branch');
   links.set(id,path);path.dataset.seat=id;
  }
  const count=ids?.length||1;
  if(path.rev!==revision||path.count!==count){
   path.rev=revision;path.count=count;
   path.dataset.count=count;
   if(owner)path.dataset.member=owner;
   path.dataset.working=String(!!owner&&(ids?ids.some(key=>live(directory.get(key))):live(directory.get(id))));
   // A compact group does not identify an individual reporting station.
   path.dataset.reporting=String(!!owner&&!ids&&reporting.has(id));
   path.dataset.selected=String(!!member&&(member===owner||member===id||!!ids?.includes(member)));
  }
  const d=memberBranch(source,target);
  if(path.line!==d){path.setAttribute('d',d);path.line=d;}
  return path;
 }
 function linkButton(node,path){
  if(!node.onpointerenter){
   const highlight=()=>node.branch?.toggleAttribute('data-highlight',node.matches(':hover,:focus-visible'));
   node.onpointerenter=node.onpointerleave=node.onfocus=node.onblur=highlight;
  }
  node.branch=path;
 }
 function displayPerson(seat,p,room,path){
  let node=peopleNodes.get(seat.id);
  if(!node){
   node=add(peopleHost,'button','hg-person');node.type='button';
   node.dataset.seat=seat.id;node.setAttribute('aria-controls','hub-node-card');
   add(node,'span','hg-orb');add(node,'span','hg-person-name');
   node.onpointerdown=e=>e.stopPropagation();
   node.onclick=e=>{e.stopPropagation();if(e.detail<=1)chooseMember(seat.id,e.detail===0);};
   peopleNodes.set(seat.id,node);
  }
  linkButton(node,path);
  const compact=room<(seat.id===overview?.seat||people.length<=5?17:27),face=compact?'dot':'grid';
  if(node.rev!==revision||node.dataset.face!==face){
   node.rev=revision;
   const orb=node.firstElementChild;
   const identity=seatIdentity(seat),working=live(seat);
   if(node.dataset.face!==face){orb.replaceChildren();node.dataset.face=face;}
   if(face==='grid'){gridFace(orb,identity);requestAvatar(seat);}
   node.style.setProperty('--person-color',identity.innerColor||(seat.link?'#88bce9':'#75deba'));
   const self=seat.id===overview?.seat;
   node.dataset.self=String(self);
   node.dataset.kind=seat.link?'station':'account';
   if(seat.member)node.dataset.member=seat.member;
   else delete node.dataset.member;
   node.dataset.flank=self?'right':people.length<=2&&!seat.link?'left':'';
   node.room=null;
   const owner=directory.get(seat.member);
   const sharedAlias=!seat.link&&aliases.get(seat.id)===identity.name;
   node.lastElementChild.textContent=identity.name+(self&&identity.name!=='我'?' · 我':sharedAlias?' · 成员':'');
   node.dataset.working=String(working);
   node.dataset.online=state==='live'&&seat.online!=null?String(seat.online):'unknown';
   node.setAttribute('aria-expanded',String(member===seat.id));
   const status=working?workLabel(seat):statusName[presence(seat)];
   node.title=[self?'本人':seat.link?'Link 工位':'共创成员',identity.name,owner&&displayName(owner),status,working&&(seat.activeTaskTitle||seat.activeIssueTitle),seat.link?'查看任务':'查看议题'].filter(Boolean).join(' · ');
   node.setAttribute('aria-label',node.title);
   node.dataset.compact=String(compact);
  }
  position(node,p,room);
 }
 function position(node,p,room,group=false){
  const self=node.dataset.self==='true';
  const size=Math.min(self?78:68,Math.max(5,room*(self ? .64 : .54),group?Math.min(room*.89,26):0));
  if(group&&room!==node.room)node.firstChild.hidden=size<node.firstChild.textContent.length*5+3;
  if(room!==node.room){
   node.room=room;
   const sparse=!group&&(!node.dataset.member&&people.length<=5||self);
   node.dataset.tight=String(room<(sparse?31:58));
   node.dataset.small=String(size<21);
   node.style.setProperty('--mark',size.toFixed(1)+'px');
   node.style.setProperty('--label',Math.max(sparse?96:48,Math.min(155,room-6)).toFixed(1)+'px');
  }
  const transform='translate3d('+p.x.toFixed(1)+'px,'+p.y.toFixed(1)+'px,0) translate(-50%,-50%)';
  if(node.locationKey!==transform){node.style.transform=transform;node.locationKey=transform;}
 }
 function displayGroup(sector,p,path){
  const {start,ids,point,points,owner}=sector;
  let node=groups.get(start);
  if(!node){
   node=add(peopleHost,'button','hg-group');node.type='button';
   add(node,'b');node.onpointerdown=e=>e.stopPropagation();groups.set(start,node);
  }
  linkButton(node,path);
  if(node.rev!==revision){
   node.rev=revision;
   node.firstChild.textContent=String(ids.length);
   node.title=owner?displayName(directory.get(owner))+' · '+ids.length+' 个工位':'共创成员 · '+ids.length+' 人';
   node.setAttribute('aria-label',node.title);
   node.setAttribute('aria-controls','hub-node-card');
   node.setAttribute('aria-expanded',String(group?.start===start));
   node.setAttribute('aria-keyshortcuts','Enter Space Shift+Enter');
   node.setAttribute('aria-description','单击查看成员，按住 Shift 单击或按 Shift+Enter 放大');
   node.dataset.working=String(ids.some(key=>live(directory.get(key))));
   node.dataset.kind=owner?'station':'account';
   const activate=zoom=>{
    if(zoom){expandGroup(point,points[0].step);return;}
    if(group?.start===start){openGrowth({toggle:true});return;}
    // Keep the selected people stable across directory polling. A member who
    // leaves cannot be silently replaced by the next seat at the same index.
    group={start,ids,owner};
    if(member){member=0;personal=null;restart();schedule();}
    const mounted=panel.isConnected;
    openGrowth({keyboard:true});
    if(mounted)render();
    if(panel.parentElement)panel.parentElement.scrollTop=0;
   };
   node.onclick=e=>{e.stopPropagation();if(e.detail<=1)activate(e.shiftKey);};
   node.onkeydown=e=>{
    if(e.key!=='Enter'&&e.key!==' ')return;
    e.preventDefault();e.stopPropagation();if(!e.repeat)activate(e.shiftKey);
   };
  }
  position(node,p,point.step*p.k,true);
 }
 function chooseMember(id,keyboard){
  if(member===id){openGrowth({toggle:true});return;}
  group=null;member=id;personal=null;restart();
  openGrowth({keyboard});if(panel.parentElement)panel.parentElement.scrollTop=0;
  render();void poll(true);
 }
 function leave(){

  resetFlow();headingEl=null;
  if(!member&&!group)return;
  group=null;member=0;personal=null;restart();
  syncPeople(people);bindMarkers();if(available())schedule();
 }
 function annotate(id){
  const marker=markers.get(id);
  detail.hidden=!marker;
  const account=directory.get(marker?.row.seat);
  detail.textContent=marker?[marker.item.title,statusText(marker.row),account?displayName(account):
    marker.row.seatName&&memberName({name:marker.row.seatName})].filter(Boolean).join(' · '):'';
 }
 function bindMarkers(){
  paintKey='';badges.length=0;markers.clear();markerOwners.clear();marksHost.replaceChildren();beams.replaceChildren();
  const rank={working:6,submitted:5,verified:4,claimed:3,planned:2,impact:1,merged:0,scope:-1};
  for(const issue of chosen()?.issues||[]){
   if(finished(issue))continue;
   const item=memberAgenda(issue,member);if(!item)continue;
   for(const [id,record] of fileTargets(item,index)){
    const row=visibleState(item,record),old=markers.get(id);
    if(old&&rank[old.row.state]>=rank[row.state])continue;
    const task=item.tasks.find(t=>t.seat&&t.paths.includes(row.from||row.path)&&
      (!row.task||row.task===t.id)&&(!row.seat||row.seat===t.seat));
    const owner=task?.seat||0;
    markers.set(id,{row,item,owner});
   }
  }
  const attached=key=>!!(directory.get(key)?.member||Number.isSafeInteger(key)&&directory.has(key));
  if(!group)for(const t of selectedTracks()){
   const files=t.paths.map(path=>({path,seatName:trackName(t),state:'scope'}));
   for(const [id,row] of fileTargets({files},index)){
    const previous=markers.get(id);
    if(!previous||rank[row.state]>rank[previous.row.state]||
       row.state===previous.row.state&&attached(t.seat)&&!attached(previous.owner))
      markers.set(id,{row,item:t,owner:t.seat});
   }
  }
  for(const id of knownLots.keys())if(!markers.has(id))knownLots.delete(id);
  for(const entry of markers.values()){
   // Declarations stay searchable. Only the selected owner's verified scope
   // is drawn, never a fan of live-looking file routes in the overview.
   if(entry.row.state==='scope'&&(!member||!attached(entry.owner)))continue;
   markerOwners.add(entry.owner);
   const {row}=entry;
   const dot=entry.dot=add(marksHost,'span','hg-mark');
   dot.dataset.state=row.state;dot.dataset.path=row.path;
   if(member&&entry.owner&&row.state!=='planned'){
    entry.beam=svg(beams,'path','hg-beam');entry.beam.dataset.state=row.state;
   }
   if(row.state==='working')entry.tag=add(dot,'em','hg-mark-tag',row.path.split('/').pop()+' · '+statusText(row));
  }
  // A collapsed subtree may represent thousands of seats. Only retain IDs
  // needed by an actual file, once per data change rather than per paint.
  for(const sector of sectors){
   sector.marked=sector.ids.filter(id=>markerOwners.has(id));
   for(const child of sector.children){
    child.marked=child.ids.filter(id=>markerOwners.has(id));
    for(const id of child.marked)sector.marked.push(id);
   }
  }
  annotate(inspectedFile);summary();if(available())repaint();
 }
 // The map clips file hits at its viewport. Keep observed world coordinates
 // across polls, never across a changed map or a change of identity.
 const knownLots=new Map();
 let fillFrame=0,beamView;
 function drawMarks(project,width,height,tools,atLimit=false,route=fibrePath,blockedLabel){
  // CSS moves the existing stroke. Roster geometry only changes when
  // the directory or camera changes. Never read layout in the paint loop.
  const anchor=project('seat:origin',center,Infinity);
  if(!anchor)return;
  const moving=!!(stage.dataset.moving||stage.dataset.orbiting||stage.dataset.dragging);
  const animate=!moving&&available()&&!reduced?.matches&&!doc.body?.classList.contains('reduce-motion')&&doc.body?.dataset?.visible!=='false';
  const key=[revision,anchor.x,anchor.y,anchor.k,width,height,tools?.x,tools?.y,tools?.w,tools?.h,atLimit,moving,animate].join('/');
  if(key===paintKey)return;paintKey=key;
  branches.dataset.motion=String(animate);
  if(marker){
   const k=anchor.k,compact=k<.37;
   marker.dataset.dense=String(compact);
   // Preserve the clickable caption, including a logged-out or empty state.
   // On the smallest maps it sits below the orbit, outside the last row.
   const caption=marker.querySelector('.hg-caption');
   const font=Math.min(16/k,Math.max(24,(k<.108?9.5:11)/k));
   const limit=Math.min(14,Math.max(5,Math.floor((k<.26?478:342)/font)));
   if(limit!==captionLimit){captionLimit=limit;paintCaption(caption,captionText,limit);}
   // Transform a normal-sized glyph run so large camera scales do not
   // hit the browser's minimum font size and overlap adjacent readouts.
   const label=(node,y,scale)=>{
    node.setAttribute('transform','translate(0 '+y.toFixed(3)+') scale('+scale.toFixed(6)+')');
   };
   // On compact maps a named seat at the south pole needs one extra
   // text row between its portrait and the agenda.
   const lowerName=people.length<=5&&sectors.some(({point})=>
    point.y>center.y+center.ry*.9&&point.step*k>=31);
   const captionY=k<.26&&people.length?center.ry+66+font*1.7+(lowerName?18/k:0):
    Math.min(76+28/k,Math.max(144,94+font*1.25));
   label(caption,captionY,font/24);
   const name=marker.querySelector('.hg-name'),status=marker.querySelector('.hg-status');
   const size=Math.min(19/k,people.length?91:117,Math.max(39,12/k));
   label(name,-Math.min(115,76+12/k),size/39);
   label(status,captionY+(caption.childElementCount>1?font*.6:0)+Math.min(38,Math.max(3,21/k)),Math.min(1,14/(22*k)));
  }
  const centers=new Map(),keep=new Set(),bundles=new Set(),linked=new Set();
  const blocked=(p,w,h)=>tools&&p.x+w>tools.x&&p.x-w<tools.x+tools.w&&
   p.y+h>tools.y&&p.y-h<tools.y+tools.h;
  const visible=(pos,margin=80)=>project('seat:point',pos,margin);
  let budget=40,deferred=false;
  function drawFamily(sector){
   const {point,start,points,ids,owner,origin}=sector;
   const step=points[0].step*anchor.k;
   const grouped=points.length>1&&!atLimit&&(moving&&groups.has(start)||step<(groups.has(start)?46:40));
   // An owner outside the viewport still has a world position. Clipping
   // the line is safe. Moving its origin to the growth node is not.
   const source=owner?visible(origin,Infinity):anchor;
   if(!source)return;
   if(grouped){
    const center=visible(point,Infinity);
    if(!center)return;
    for(const id of sector.marked||[])centers.set(id,center);
    if(center.x< -70||center.y< -70||center.x>width+70||center.y>height+70||blocked(center,Math.min(36,point.step*anchor.k*.3),36))return;
    const path=branchFor(start,ids,owner,source,center);
    displayGroup(sector,center,path);bundles.add(start);if(path)linked.add(start);
    return;
   }
   const r=Math.min(34,step*.28);
   for(let i=0;i<points.length;i++){
    const pos=points[i],p=visible(pos,r);
    const id=ids[i];
    if(!p||blocked(p,step>=58?Math.min(80,step/2):r,step>=58?r+25:r)){
     if(markerOwners.has(id))centers.set(id,p||visible(pos,Infinity));
     continue;
    }
    const seat=directory.get(id);
    if(!seat||seat.link&&seat.member!==owner)continue;
    centers.set(id,p);
    if(!peopleNodes.has(id)&&budget<=0){deferred=true;continue;}
    if(!peopleNodes.has(id))budget--;
    const path=branchFor(id,null,owner,source,p);
    keep.add(id);if(path)linked.add(id);displayPerson(seat,p,step,path);
   }
   for(const child of sector.children||[])drawFamily(child);
  }
  for(const sector of sectors)drawFamily(sector);
  for(const [id,path] of links)if(!linked.has(id)){path.remove();links.delete(id);}
  for(const [id,node] of groups)if(!bundles.has(id)){node.remove();groups.delete(id);}
  for(const [id,node] of peopleNodes)if(!keep.has(id)){node.remove();peopleNodes.delete(id);}
  if(deferred&&!moving&&!fillFrame){
   fillFrame=win.requestAnimationFrame(()=>{
    fillFrame=0;
    if(available()){paintKey='';repaint();}
   });
  }
  badges.length=0;
  if(!markerOwners.size)return;
  const k=anchor.k;
  // The camera is affine. Project the whole SVG once, retaining each
  // path in the same coordinates as the map and its actual owner.
  const ratio=beamView?k/beamView.k:0;
  if(moving&&beamView?.center===center&&beamView.width===width&&beamView.height===height&&ratio>=.6&&ratio<=1.6){
   // Reuse the last projection during short gestures. The clipping
   // boundary is the outer markers layer, not this moving SVG.
   const dx=anchor.x-beamView.x*ratio,dy=anchor.y-beamView.y*ratio;
   beams.style.transform='matrix('+[ratio,0,0,ratio,dx,dy].join(',')+')';
  }else{
   beamView={center,width,height,k,x:anchor.x,y:anchor.y};
   beams.style.transform='';
   beams.setAttribute('viewBox',[center.x-anchor.x/k,center.y-anchor.y/k,width/k,height/k].join(' '));
  }
  const dense=marksHost.children.length>10&&k<.48;
  const density=dense?(marksHost.children.length>75?'high':'medium'):'normal';
  if(layer.dataset.density!==density)layer.dataset.density=density;
  for(const [id,entry] of markers){
   const {dot,beam,owner,tag}=entry;
   if(!dot)continue;
   const p=project(id);
   if(p?.world)knownLots.set(id,p.world);
   const target=p?.world||knownLots.get(id);
   const origin=centers.get(owner);
   const outside=!p;
   if(dot.hidden!==outside)dot.hidden=outside;
   if(p){
    dot.style.transform='translate('+p.x.toFixed(1)+'px,'+p.y.toFixed(1)+'px)';
    if(tag&&(dense||moving||k<.19)){
     if(!tag.hidden)tag.hidden=true;
    }else if(tag){
     const left=p.x>width-212,below=p.y<38;
     const x=left?p.x-196:p.x+6,y=below?p.y+10:p.y-36;
     const overGrowth=Math.abs(x+95-anchor.x)<95+center.rx*k+20&&Math.abs(y+11-anchor.y)<(center.ry+75)*k+28;
     tag.hidden=overGrowth||x<1||x+190>width-1||y+24>height||blocked({x:x+95,y:y+11},95,12)||
      blockedLabel?.(x,y,190,24)||badges.some(b=>Math.abs(b.x-x)<192&&Math.abs(b.y-y)<26);
     if(!tag.hidden){badges.push({x,y,w:190,h:24});tag.dataset.left=String(left);tag.dataset.below=String(below);}
    }
   }
   if(!beam)continue;
   const display=origin?.world&&target?'':'none';
   if(beam.style.display!==display)beam.style.display=display;
   if(display==='none')continue;
   // Reassignment and zooming into a group both change the actual
   // emitting terminal. Never reuse a former owner's path.
   const a=origin.world,b=target;
   if(entry.start!==a||entry.end!==b||entry.route!==route){
    const [,u,v]=route(a,b);
    beam.setAttribute('d','M'+a.x+' '+a.y+' C'+u.x+' '+u.y+' '+v.x+' '+v.y+' '+b.x+' '+b.y);
    Object.assign(entry,{start:a,end:b,route,u,v});
   }
  }
 }
 function fileLabel(parent,path,label,tag='code'){
  const id='code:'+path;
  const indexed=!!index?.locate&&index.byId.get(id)?.data?.path===path;
  const el=add(parent,indexed?'button':tag,indexed?'hg-source':'',label);
  el.title=path;el.setAttribute('aria-label',path);
  if(indexed){
   el.type='button';el.dataset.path=path;
   el.onclick=e=>{e.stopPropagation();if(e.detail<=1)index?.locate?.(id);};
  }
  return el;
 }
 function issueBlock(item,container){
  const section=add(container,'section','hg-issue');section.dataset.issue=item.id;
  const hero=add(section,'header','hg-hero');
  add(hero,'h3','',item.title);
  add(hero,'span','hg-stage',phases[item.phase]).dataset.state=item.phase;
  hero.title='议题 #'+item.id+' · '+clock(item.updated);
  if(item.summary)hero.title+=' · '+item.summary;
  if(item.tasks.length){
   const done=item.tasks.filter(t=>t.stage==='merged').length;
   const line=add(section,'div','hg-progress');
   const bar=add(line,'progress');bar.max=item.tasks.length;bar.value=done;
   bar.setAttribute('aria-label','合并进度');
   add(line,'small','',done+' / '+item.tasks.length+' 已合并');
  }
  if(!member&&item.participants.length){
   const people=add(section,'div','hg-participants');
   for(const person of item.participants){
    const account=directory.get(person.id);
    const label=add(people,'span','',displayName(account||person));label.dataset.active=String(live(account));
   }
  }
  const work=add(section,'div','hg-columns');
  const tasks=add(work,'section'),files=add(work,'section');
  add(tasks,'h4','hg-section','任务进展');
  for(const t of item.tasks){
   const cell=add(tasks,'div','hg-task');
   const head=add(cell,'div','hg-line');
   const who=participant(item,t.seat);
   const working=activeTask(item,t,directory.get(t.seat),state==='live');
   const stage=working?'working':t.stage==='working'?'claimed':t.stage;
   cell.dataset.state=stage;
   add(head,'b','',t.title);
   add(head,'span','hg-stage',working&&t.op?'正在'+(ops[t.op]||'处理'):stages[stage]).dataset.state=stage;
   if(who&&(!member||who.id!==member))add(cell,'small','hg-meta',displayName(directory.get(who.id)||who)+(t.agent?' · Agent':''));
   if(t.progress&&t.progress!==t.title)add(cell,'p','hg-task-progress',t.progress);
  }
  const rows=new Map(item.files.map(row=>[row.path,visibleState(item,row)]));
  for(const edge of item.impact||[])if(!rows.has(edge.path))rows.set(edge.path,{...edge,state:'impact'});
  add(files,'h4','hg-section','影响文件');
  const targets=fileTargets(item,index);
  for(const {path,label} of fileLabels([...rows.keys()])){
   const row=rows.get(path);
   const file=add(files,'div','hg-file');file.dataset.state=row.state;file.dataset.path=row.path;
   file.dataset.indexed=String(targets.has('code:'+row.path));
   const line=add(file,'div','hg-line');
   fileLabel(line,path,label,'b');
   add(line,'span','hg-stage',statusText(row)).dataset.state=row.state;
   file.title=row.path;
   file.setAttribute('aria-label',row.path+' '+statusText(row));
  }
  if(item.release){
   const local=chosen().installation,{id,sequence,sourceCommit,version}=item.release;
   // A version can be republished. Only the exact release and local phase
   // can describe what happened on this device.
   const complete=typeof id==='string'&&id.length>0&&Number.isSafeInteger(sequence)&&sequence>0&&typeof sourceCommit==='string'&&sourceCommit.length>0;
   const matches=row=>complete&&row?.id===id&&row.sequence===sequence&&row.sourceCommit===sourceCommit;
   let label=matches(local)?installationLabels.get(local.phase):null;
   if(local?.id!==id&&matches(local?.previous)){
    if(local.previous.phase==='committed')label='本机曾安装此版';
    if(local.previous.phase==='rolled_back')label='本机曾回退此版';
   }
   add(section,'small','hg-release',version+' · '+(label||'本机尚无安装回执'));
  }
  return section;
 }
 function groupRoster(fragment,rows){
  const box=add(fragment,'section','hg-group-overview');
  const summary=add(box,'div','hg-group-summary');
  add(summary,'strong','',group.owner?displayName(directory.get(group.owner)):'共创成员');
  const working=rows.filter(live).length,online=rows.filter(m=>m.online).length;
  const unit=group.owner?' 个':' 人';
  add(summary,'span','',state==='live'?working+unit+'工作中 · '+online+unit+'在线':'状态未知');
  if(!rows.length){add(box,'p','hg-empty','这些成员已不在当前名单中');return;}
  const list=add(box,'ol','hg-group-list');
  // Only the public identity and presence belong in this aggregate. No
  // additional member, avatar or task requests are made for the list.
  for(const row of rows){
   const item=add(list,'li','hg-group-member'),self=row.id===overview?.seat;
   const status=presence(row);
   item.dataset.state=status;item.dataset.self=String(self);
   add(item,'strong','',displayName(row));
   add(item,'span','',(self?'本人 · ':'')+statusName[status]);
  }
 }
 // Sections are stacked. Find the first visible body even when its title
 // has scrolled offscreen. Read geometry only on a scrolled refresh.
 function readingAnchor(scroller){
  const view=scroller.getBoundingClientRect(),issues=main.querySelectorAll('.hg-issue');
  let lo=0,hi=issues.length,anchor;
  while(lo<hi){
   const mid=(lo+hi)>>>1,issue=issues[mid],box=issue.getBoundingClientRect();
   if(box.bottom<=view.top){lo=mid+1;continue;}
   if(box.top<view.bottom)anchor={id:issue.dataset.issue,y:box.top-view.top};
   hi=mid;
  }
  return anchor;
 }
 let lastView,localDevelopment=[],localAvailable=false;
 function projectSummary(data){
  const rows=doc.createDocumentFragment();
  project.hidden=!!(member||group);
  if(project.hidden){project.replaceChildren();return;}
  const tracks=allTracks();
  if(!data?.review||!data.counts||state!=='live'){
   project.hidden=!tracks.length;
   if(tracks.length)add(rows,'h3','',tracks.every(t=>t.local)?'本机开发议程':'开发议程');
   for(const row of tracks)trackBlock(row,rows);
   syncSections(project,rows);return;
  }
  const review=data.review;
  const title=add(rows,'div','hg-flow-title');
  add(title,'h3','','共创仓库');
  add(title,'small','',data.version?'已发布 v'+data.version.version:'尚无共创版本');
  const stats=add(rows,'div','hg-flow-stats');
  for(const [label,n] of [['报工工位',new Set(tracks.filter(t=>t.working).map(t=>t.seat)).size],['进行中议题',data.counts.active],['待复核',review.pending-review.ready],['待合并',review.ready]]){
   const box=add(stats,'div');add(box,'span','',label);add(box,'strong','',n);
  }
  if(tracks.length)add(rows,'h3','','开发议程');
  for(const t of tracks)trackBlock(t,rows);
  syncSections(project,rows);
 }
 function trackBlock(t,parent){
  const card=add(parent,'article','hg-link-track');
  const running=t.working&&t.until>Date.now()&&(t.local||state==='live');
  card.dataset.live=String(!!running);
  const line=add(card,'div','hg-track-summary');
  add(line,'strong','',t.title);
  const status=running?'报工 · '+(ops[t.activity]||'开发'):t.pending?'待续报':t.activity==='blocked'?'受阻':'已登记';
  add(line,'span','hg-stage',status);
  // Local briefs may include text that was never shared with the project.
  // Keep it out of public projections, map labels and tooltips.
  if(t.local&&t.brief&&!t.title?.includes(t.brief))add(card,'p','hg-track-brief',t.brief);
  const name=trackName(t);
  const count=t.paths.length;
  const origin=t.local?(t.sharing==='local'?'仅本机':'本机 Link'):t.automatic?'Link':'共创';
  const station=t.station&&memberName({station:t.station},'Link 工位');
  const byline=member===t.seat?origin:member?station||origin:[name,station&&station!==name&&station].filter(Boolean).join(' · ');
  const meta=add(card,'small','hg-track-meta',[byline,count&&'登记 '+count+' 项',t.updated&&clock(t.updated)].filter(Boolean).join(' · '));
  meta.title=t.ref||'';
  if(count){
   const files=add(card,'div','hg-track-files');
   for(const {label,path} of fileLabels(t.paths)){
    const file=fileLabel(files,path,member&&linkIdentity(member)?path:label);
    if(t.local&&t.publicPaths&&!t.publicPaths.includes(path))file.dataset.local='true';
   }
  }
 }
 function render(){
  const data=chosen(),scroller=panel.parentElement;
  const view=group||(data&&data.seat+':'+member);
  const top=view&&view===lastView?scroller?.scrollTop||0:0;
  const anchor=top>0&&!group&&readingAnchor(scroller);
  lastView=view;
  syncPeople(people);
  const who=currentUser();
  const rows=group?.ids.map(id=>directory.get(id)).filter(row=>row&&(row.member||0)===group.owner);
  const items=group?[]:(data?.issues||[]).map(i=>memberAgenda(i,member)).filter(Boolean);
  if(headingEl&&panel.isConnected){
   const title=group?(group.owner?'工位 · '+rows.length+' 个':'共创成员 · '+rows.length+' 人'):member?(who?displayName(who):'成员议程'):'生长';
   headingEl.textContent=title;headingEl.title=title;headingEl.setAttribute('aria-label',title);
  }
  if(member||group){if(!supply.hidden)resetFlow();}
  else void readFlow();
  sync.dataset.state=state;
  sync.textContent=state==='offline'&&lastSync?'离线 · '+clock(lastSync):'';
  heading.hidden=!sync.textContent;
  projectSummary(data);
  const fragment=doc.createDocumentFragment();
  if(group)groupRoster(fragment,rows);
  else if(member&&who){
   requestAvatar(who);
   const banner=add(fragment,'div','hg-member-banner');
   banner.append(createRoleRing(seatIdentity(who),portraitOptions(who)));
   const info=add(banner,'div','hg-member-info');
   const tracks=selectedTracks();
   const self=who.id===overview?.seat;
   const activity=live(who)?workLabel(who):who.link?
    (tracks.some(t=>t.pending)?'待续报':tracks.some(t=>t.activity==='blocked')?'受阻':'已登记'):statusName[presence(who)];
   banner.dataset.live=String(live(who));
   add(info,'strong','',[self&&'本人',activity].filter(Boolean).join(' · '));
   if(who.link){
    const owner=directory.get(who.member);
    add(info,'span','',[who.local?'本机 Link':'Link 工位',owner&&displayName(owner)].filter(Boolean).join(' · '));
   }else{
    const seats=people.filter(seat=>seat.member===who.id);
    if(seats.length)add(info,'span','',seats.length+' 个工位 · '+seats.filter(live).length+' 个工作中');
   }
   if(who.nickname&&who.nickname!==displayName(who))add(info,'span','',who.nickname);
   if(who.bio)add(info,'span','',who.bio);
   const merged=who.link?undefined:data?.submissions?.merged??who.merged;
   if(Number.isInteger(merged))add(info,'span','','源码贡献 · 已合并 '+merged+' 次');
   if(data?.submissions)add(info,'span','',data.submissions.changes+' 次提交 · '+data.submissions.files+' 份源码');
   if(live(who)&&!who.fromTrack&&(who.activeTaskTitle||who.activeIssueTitle)){
    const now=add(fragment,'section','hg-current-task');
    add(now,'strong','',who.activeTaskTitle||who.activeIssueTitle);
    if(who.activeTaskTitle&&who.activeIssueTitle&&who.activeIssueTitle!==who.activeTaskTitle)add(now,'small','',who.activeIssueTitle);
    if(who.progress&&who.progress!==who.activeTaskTitle)add(now,'p','hg-track-brief',who.progress);
    const files=add(now,'div','hg-track-files');
    for(const {label,path} of fileLabels(who.activeFiles||[])){
     fileLabel(files,path,label);
    }
   }
   if(tracks.length)add(fragment,'h3','hg-personal-title',who.link?'工位任务':self?'我的开发议程':'开发议程');
   for(const t of tracks)trackBlock(t,fragment);
   if(items.length)add(fragment,'h3','hg-personal-title',self?'我的议题':'参与的议题');
  }
  if(!group&&!items.length&&!(member?selectedTracks().length||live(who):allTracks().length)){
   const pending=!data||member&&!linkIdentity(member)&&!personal;
   add(fragment,'p','hg-empty',(state==='offline'&&connectionNotice)||states[state]||(pending?'正在读取议程…':member?'暂无参与的议程':'暂无议题'));
  }
  let target;
  for(const item of items){
   const section=issueBlock(item,fragment);
   if(anchor&&section.dataset.issue===anchor.id)target=section;
  }
  target=syncSections(main,fragment,target);
  if(target)scroller.scrollTop+=target.getBoundingClientRect().top-scroller.getBoundingClientRect().top-anchor.y;
  else if(scroller)scroller.scrollTop=top;
  bindMarkers();
 }
 function restart(){

  epoch++;queue.clear();win.clearTimeout(timer);
  if(expiryTimer)win.clearTimeout(expiryTimer);
  expiryTimer=0;loading=false;extraLoading=false;
 }
 function schedule(){
  win.clearTimeout(timer);
  if(available()&&(state==='live'||state==='offline'||localAvailable&&['signedOut','disabled'].includes(state))){
   const wait=failures?connectionRetry||Math.min(60000,3000*2**failures):state==='live'?3500:12000;
   timer=win.setTimeout(()=>void poll(),wait);
  }
 }
 function clearData(){
  localDevelopment=[];localAvailable=false;resetFlow();queue.clear();
  overview=personal=group=null;member=0;people=[];publicPeople=[];failures=0;lastSync=0;connectionNotice='';connectionRetry=0;avatars.clear();
  peopleHost.replaceChildren();peopleNodes.clear();groups.clear();
  branches.replaceChildren();links.clear();reporting.clear();participants.clear();knownLots.clear();
 }
 // A disconnect can retain the last public view, a change of account cannot.
 function unavailable(result){
  if(!['disabled','signedOut','seatChanged'].includes(result?.state))return false;
  const previous=member;
  restart();clearData();localAvailable=result.localAvailable===true;localDevelopment=result.localDevelopment||[];
  people=developmentMembers([],allTracks());
  if(linkIdentity(previous)&&people.some(m=>m.id===previous))member=previous;
  state=result.state==='seatChanged'?'offline':result.state;
  render();schedule();return true;
 }
 // The loopback Link snapshot has no dependency on the account service.
 // Read it even when the first cloud request is still pending or backing off.
 let localTimer,localBusy=false,localRevision=0;
 async function pollOffice(){
  if(!available()||localBusy)return;
  localBusy=true;
  const ticket=epoch;
  try{
   const data=await api.hub({action:'growth',localOnly:true});
   if(ticket!==epoch||!available()||!data?.ok||!Array.isArray(data.localDevelopment))return;
   localAvailable=true;
   if(JSON.stringify(localDevelopment)===JSON.stringify(data.localDevelopment))return;
   localRevision++;
   localDevelopment=data.localDevelopment;
   people=mapPeople(allTracks());
   if(linkIdentity(member)&&!people.some(m=>m.id===member))member=0;
   render();
  }catch{/* An unavailable local bridge does not sign out the cloud account. */}
  finally{localBusy=false;}
 }
 // Keep the overview and the selected member separate. A late reply from a
 // previous selection must never change the name, scroll position or files.
 async function poll(force=false){
  if(!available()||loading)return;
  const ticket=epoch;
  win.clearTimeout(timer);loading=true;
  const stale=()=>ticket!==epoch||!available();
  try{
   if(localAvailable&&!force&&['signedOut','disabled'].includes(state)){
    const snapshot=await api.hub({action:'growth',localOnly:true});
    if(stale())return;
    localDevelopment=snapshot?.localDevelopment||[];
    people=developmentMembers([],allTracks());
    if(member&&!people.some(m=>m.id===member))member=0;
    render();return;
   }
   const revisionAtStart=localRevision;
   let result=await api.hub({action:'growth',seq:force?undefined:overview?.seq,validUntil:overview?.validUntil,peopleAfter:0});
   if(stale())return;
   connectionNotice=result?.state==='offline'?result.connectionNotice||'':'';
   connectionRetry=connectionNotice&&Number.isFinite(result.retryMs)?Math.max(1000,result.retryMs):0;
   if(!result?.ok){
    if(unavailable(result))return;
    if(result?.localAvailable&&localRevision===revisionAtStart){
     localDevelopment=result.localDevelopment||[];
     people=mapPeople(allTracks());
    }
    throw Error();
   }
   if(overview&&overview.seat!==result.seat){unavailable({state:'seatChanged'});return;}
   if(!overview&&result.unchanged)throw Error('缺少议程快照');
   const raw=[...(result.people||[])];
   let pageData=result;
   while(pageData.peopleMore){
    const after=raw.at(-1)?.id;
    if(!Number.isSafeInteger(after)||after<=0)throw Error('成员目录缺少游标');
    pageData=await api.hub({action:'growth',peopleAfter:after,peopleSeat:result.seat});
    if(stale())return;
    if(!pageData?.ok){if(unavailable(pageData))return;throw Error('读取目录失败');}
    if(pageData.seat!==result.seat){unavailable({state:'seatChanged'});return;}
    if(!pageData.people?.length&&!pageData.peopleMore)break;
    if(!(pageData.people?.[0]?.id>after&&pageData.people.at(-1).id>=pageData.people[0].id))throw Error('成员目录已变化');
    raw.push(...pageData.people);
   }
   const local=localRevision===revisionAtStart?result.localDevelopment||[]:localDevelopment,localChanged=JSON.stringify(local)!==JSON.stringify(localDevelopment);
   publicPeople=roster(raw,result.seat);
   const rows=mapPeople(workRows(result.unchanged?overview?.tracks:result.tracks,local,result.seat),result.seat);
   localDevelopment=local;
   const changed=localChanged||state!=='live'||!!result.admin!==!!overview?.admin||expires<=Date.now()||!result.unchanged||JSON.stringify(rows)!==JSON.stringify(people)||
    JSON.stringify(result.installation)!==JSON.stringify(overview?.installation);
   if(!result.unchanged){
    if(overview?.seq===result.seq&&overview.issues.length>result.issues.length){
     result.issues.push(...overview.issues.slice(result.issues.length));result.more=overview.more;
    }
    overview=result;
   }else if(overview){
    overview.installation=result.installation;
    if(!!overview.admin!==!!result.admin){
     clear();return;
    }
    overview.canMerge=result.canMerge;
   }
   people=rows;
   let newMember=false;
   if(member&&!rows.some(m=>m.id===member)){member=0;personal=null;newMember=true;}
   if(member&&!linkIdentity(member)&&(changed||force||!personal||personal.validUntil<=Date.now())){
    const next=await api.hub({action:'growth',member});
    if(stale())return;
    if(!next?.ok){if(unavailable(next))return;throw Error('读取工位失败');}
    if(next.seat!==result.seat){unavailable({state:'seatChanged'});return;}
    if(personal?.seq===next.seq&&personal.issues.length>next.issues.length){
     next.issues.push(...personal.issues.slice(next.issues.length));next.more=personal.more;
    }
    personal=next;newMember=true;
   }
   failures=0;state='live';lastSync=Date.now();
   if(changed||newMember||force)render();
   else for(const [key,photo] of avatars){
    if(photo.avatar||photo.retry>Date.now())continue;
    const who=visiblePortraits(key).find(m=>member===m.id||['ring','grid'].includes(peopleNodes.get(m.id)?.dataset.face));
    if(who)requestAvatar(who);
   }
   void moreIfNeeded();
  }catch{
   if(stale())return;
   if(linkIdentity(member)&&!people.some(m=>m.id===member))member=0;
   failures++;state='offline';render();
  }finally{
   if(ticket===epoch){loading=false;schedule();}
  }
 }
 async function moreIfNeeded(){
  const scroller=panel.parentElement,data=chosen(),ticket=epoch;
  if(group||extraLoading||!data?.more||!scroller||!scroller.clientHeight||state!=='live'||!available())return;
  if(scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop>260)return;
  extraLoading=true;
  try{
   const offset=data.issues.length;
   const next=await api.hub({action:'growth',member:member||undefined,offset});
   if(ticket!==epoch||data!==chosen()||!available())return;
   if(!next?.ok){if(unavailable(next))return;throw Error();}
   if(next.seat!==data.seat){unavailable({state:'seatChanged'});return;}
   if(!next.issues.length)throw Error();
   if(next.seq!==data.seq){void poll(true);return;}
   data.issues.push(...next.issues);data.more=next.more;
   data.validUntil=Math.min(data.validUntil,next.validUntil);
   render();win.requestAnimationFrame(moreIfNeeded);
  }catch{if(ticket===epoch){heading.hidden=false;sync.textContent='暂时无法读取更早的议程';}}
  finally{if(ticket===epoch)extraLoading=false;}
 }
 let scrollHost=null;
 // Reuse the read-only document channel once per index, never per agenda
 // poll or camera frame. An old response cannot change a replacement map.
 async function loadDecisions(next){
  if(next?.byId?.get(recentId)?.data?.docPath!==recentPath)return;
  try{
   const res=await api.hub({action:'doc_read',nodeId:recentId,path:recentPath});
   if(next===index&&res?.ok&&res.data?.path===recentPath&&res.data.exists!==false)
    connectKnowledge(next,res.data.content);
  }catch{/* The agenda and ordinary search still work without a handbook. */}
 }
 function detachScroll(){scrollHost?.removeEventListener?.('scroll',moreIfNeeded);scrollHost=null;}
 function stop(){
  active=false;branches.dataset.motion='false';paintKey='';
  win.clearInterval?.(localTimer);localTimer=undefined;resetFlow();restart();
  if(fillFrame){win.cancelAnimationFrame(fillFrame);fillFrame=0;}
 }
 function clear(){restart();clearData();state='loading';render();if(available())void poll(true);}
 const unsubscribe=api.onGrowthChanged?.(clear);
 function resumeSnapshot(){
  if(expires<=Date.now()){
   people=mapPeople(allTracks());
   if(linkIdentity(member)&&!people.some(m=>m.id===member))member=0;
   render();
  }else if(!expiryTimer&&Number.isFinite(expires))syncPeople(people);
 }
 const motionChanged=()=>{
  paintKey='';
  if(available()){resumeSnapshot();repaint();}
  else branches.dataset.motion='false';
 };
 const visibility=doc.body&&win.MutationObserver?new win.MutationObserver(motionChanged):null;
 visibility?.observe(doc.body,{attributes:true,attributeFilter:['class','data-visible']});
 reduced?.addEventListener?.('change',motionChanged);
 win.addEventListener('pagehide',()=>{stop();detachScroll();unsubscribe?.();visibility?.disconnect();reduced?.removeEventListener?.('change',motionChanged);},{once:true});
 render();
 return {
  inspect(id){inspectedFile=id;annotate(id);},drawMarks,stop,bindNode,leave,
  get badges(){return badges;},
  get member(){return member;},
  get grouped(){return !!group;},
  get team(){return team;},
  get empty(){return !member&&!group&&project.hidden&&state!=='loading'&&!overview?.issues?.length&&supply.hidden;},
  focusTarget(){return group?groups.get(group.start)||peopleNodes.get(group.ids[0]):peopleNodes.get(member);},
  mount(container,title){
   detachScroll();
   headingEl=title;container.append(panel);
   scrollHost=container;
   container.addEventListener('scroll',moreIfNeeded,{passive:true});
   render();win.requestAnimationFrame(moreIfNeeded);
  },
  indexed(next,position=growthLayout){
   if(center!==position){center=position;layoutKey='';}
   if(index!==next||layoutKey===''){
    const changed=index!==next;
    knownLots.clear();index=next;render();
    if(changed)void loadDecisions(next);
   }
  },
  start(){
   active=true;paintKey='';resumeSnapshot();repaint();
   if(localTimer===undefined&&typeof win.setInterval==='function'){
    void pollOffice();
    localTimer=win.setInterval(pollOffice,5000);
   }
   void readFlow();void poll(true);
  },
 };
}
