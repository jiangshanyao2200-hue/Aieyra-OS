// AI-CHAIN: link.canvas -> hub.growth | Eyra Link 公共工位空间画布：真实工位排布、工位议程观测、Agent 绑定授权与行级 Diff 审查 | link

import {createStationElement} from './desk-art.mjs';
import {teamGrid,teamFootprint,communityTree,deskRoute} from './station-map.mjs';

const stageLabels={open:'可认领',claimed:'已接手',working:'开发中',submitted:'待复核',verified:'已验证',returned:'请修改',merged:'已合并',idle:'待命'};
const opLabels={planning:'制定计划',reading:'查看源码',editing:'修改源码',testing:'运行验证',reviewing:'复核中',developing:'开发中'};

// Public copies have the installation prefix on both identifiers. A title,
// station label or the account relaying an entry cannot identify its owner.
const trackKey=t=>t.seat&&t.ref?t.seat+'@'+t.ref:'';
const validId=id=>Number.isSafeInteger(id)&&id>0;

// Link also runs standalone. Project the directory before any desk, detail,
// avatar request or overview can read a card, using the current login only.
const clean=value=>typeof value==='string'?value.trim():'';
const legacy=/^(?:Eyra|Aieyra OS)$/i;
const usable=value=>value&&!/^(?:成员\s*[#＃]?\s*\d+|未公开姓名|未共享名片)$/.test(value);
function deskMember(row,viewer){
 const mine=validId(viewer)&&row.id===viewer;
 const allowed=mine||row.accountCard!==false;
 const username=clean(row.username),name=clean(row.name),station=clean(row.station);
 const fallback=usable(station)&&!legacy.test(station)?station:'共创伙伴';
 if(!allowed){
  const {username,nickname,bio,avatar,...visible}=row;
  return {...visible,name:fallback,hasAvatar:false};
 }
 const account=usable(name)&&(mine||row.accountCard===true||!legacy.test(name));
 return {...row,name:usable(username)?username:account?name:fallback};
}

// Sort after collecting cursor pages, using service IDs only. Contacts'
// short presence lease may lapse while the account is using Link itself.
// This local display value never changes server membership or authorisation.
export function directoryCards(rows,viewer,self,confirmed){
 const cards=new Map();
 for(const row of rows)if(validId(row?.id))cards.set(row.id,row);
 if(validId(viewer)&&self?.id===viewer)cards.set(viewer,{...cards.get(viewer),...self});
 return [...cards.values()].sort((a,b)=>Number(b.id===viewer)-Number(a.id===viewer)||a.id-b.id)
  .map(row=>{
   const card=deskMember(row,viewer);
   if(card.id!==viewer)return card;
   return {...card,online:confirmed&&card.online!==null?true:null};
  });
}

export function localAgenda(data,now=Date.now()){
 const rows=new Map();
 for(const t of data?.localDevelopment||[]){
  if(!t?.worker||!t.ref||t.validUntil&&t.validUntil<=now)continue;
  const live=t.pending!==true&&t.working===true;
  const member=validId(t.member)?t.member:undefined;
  const key=trackKey({seat:t.publicSeat||'os-'+t.worker,ref:t.publicRef||t.ref});
  rows.set(key,{key,worker:t.worker,member,station:t.label||'Link 工位',title:t.title,brief:t.brief||'',
   paths:[...new Set(t.paths||[])],live,state:t.pending?'待续报':live?(opLabels[t.activity]||'工作中'):t.activity==='blocked'?'待处理':'已登记'});
 }
 return [...rows.values()].sort((a,b)=>Number(b.live)-Number(a.live));
}

// Member IDs are assigned by the service. Never attribute a task by matching a
// display name, an avatar or a station alias. A missing association is private.
export function memberAgenda(data,id,now=Date.now(),local=[]){
 const stations=[],issues=[];
 if(!validId(id))return {stations,issues};
 for(const row of local)if(row.member===id)stations.push(row);
 const seen=new Set(stations.map(t=>t.key));
 for(const track of data?.tracks||[]){
  if(track.seat==='os-lead'&&!(track.until>now))continue;
  if((track.member??track.seat)!==id||track.expires&&track.expires<=now||seen.has(trackKey(track)))continue;
  if(trackKey(track))seen.add(trackKey(track));
  const live=track.working===true&&Number.isSafeInteger(track.until)&&track.until>now;
  stations.push({station:track.station||(!track.member?track.name:'')||'共创工位',title:track.title,
   paths:track.paths||[],live,state:live?(opLabels[track.activity]||'工作中'):track.activity==='blocked'?'待处理':'已登记'});
 }
 for(const issue of data?.issues||[]){
  const tasks=(issue.tasks||[]).filter(t=>t.seat===id);
  if(!tasks.length&&issue.proposer!==id)continue;
  issues.push({title:issue.title,phase:issue.phase,proposed:issue.proposer===id,tasks});
 }
 return {stations,issues};
}

// A task stage can outlive the work lease. Drive the ring, text and accessible
// announcement from the same clock, even if the directory revision never changes.
export function publicDeskStatus(member, now=Date.now()){
 const known=member.online!=null,online=member.online===true;
 const end=Number.isSafeInteger(member.workingUntil)&&member.workingUntil>0?member.workingUntil:0;
 const live=online&&member.working===true&&end>now;
 const state=!known?'sync':!online?'offline':live?'working':member.stage==='submitted'?'waiting':'idle';
 const presence=member.online===null?'状态未知':member.joined===false?'未接入':!known?'状态未知':online?'在线':'离线';
 const task=known?(member.activeTaskTitle||member.activeIssueTitle||''):'';
 const phase=!online?'':live?(opLabels[member.activeOp]||'工作中'):
  member.stage==='working'?'待命':stageLabels[member.stage]||'';
 const worker=live||task?phase:'';
 const progress=live?member.progress||'':'';
 const label=[member.name,task,presence,worker,progress].filter(Boolean).join('，');
 return {known,live,state,presence,task,phase,worker,progress,label,expires:live?end:0};
}

// Keep original line numbers, including CRLF changes. Bound the LCS table
// to small gaps. For large sections use unique unchanged lines as anchors.
export function computeLineDiff(beforeText,afterText){
 const a=String(beforeText??'').split('\n'),b=String(afterText??'').split('\n'),out=[];
 const same=(i,j)=>out.push({type:'ctx',oldLine:i+1,newLine:j+1,text:a[i]});
 const del=i=>out.push({type:'del',oldLine:i+1,newLine:null,text:a[i]});
 const add=j=>out.push({type:'add',oldLine:null,newLine:j+1,text:b[j]});
 function gap(i,n,j,m){
  while(i<n&&j<m&&a[i]===b[j])same(i++,j++);
  const end=n;
  while(i<n&&j<m&&a[n-1]===b[m-1]){n--;m--;}
  if(i<n&&j<m&&(n-i)*(m-j)<=120000){
   const stride=m-j+1,dp=new Uint32Array((n-i+1)*stride);
   const at=(r,c)=>(r-i)*stride+c-j;
   for(let x=n-1;x>=i;x--)for(let y=m-1;y>=j;y--){
    const k=at(x,y);
    dp[k]=a[x]===b[y]?1+dp[k+stride+1]:Math.max(dp[k+stride],dp[k+1]);
   }
   let k=0;
   while(i<n&&j<m){
    if(a[i]===b[j]){same(i++,j++);k+=stride+1;}
    else if(dp[k+stride]>=dp[k+1]){del(i++);k+=stride;}
    else{add(j++);k++;}
   }
  }
  while(i<n)del(i++);
  while(j<m)add(j++);
  while(n<end)same(n++,m++);
 }
 const unique=lines=>{
  const index=new Map();
  lines.forEach((s,i)=>index.set(s,index.has(s)?-1:i));
  return index;
 };
 const left=unique(a),right=unique(b);
 let start=0,next=0;
 for(let i=0;i<a.length;i++){
  const j=right.get(a[i]);
  if(left.get(a[i])!==i||j==null||j<next)continue;
  gap(start,i,next,j);same(i,j);
  start=i+1;next=j+1;
 }
 gap(start,a.length,next,b.length);
 return out;
}

const SEAT_PALETTE=['#6be8be','#7ec4ff','#a88bff','#f6c27a','#7adcf2','#8be4a8'];
const seatAccent=id=>SEAT_PALETTE[Math.abs(Number(id)||0)%SEAT_PALETTE.length];

export function bindGrowthOffice(api,doc=document,{createRoleRing,paintRoleRing,briefs,resized=()=>{},overviewChanged=()=>{},viewport=()=>({width:doc.defaultView.innerWidth}),closeStation,refreshStation}={}){
 const win=doc.defaultView,area=doc.getElementById('growth-office');
 if(!area)return;
 area.innerHTML=`<h2 class="project-zone team-zone">
  <span class="gl-title">
   <span class="gl-heading">Aieyra OS 共创</span>
   <span class="gl-sync" role="status" aria-live="polite" aria-atomic="true"></span>
  </span>
  </h2>
  <button type="button" data-more hidden>更多工位</button>
  <div class="gl-layout"><svg class="gl-svg-lines" aria-hidden="true"></svg>
  <div class="gl-directory" role="list" aria-label="公共工位"></div></div>`;
 const areaStatus=area.querySelector('.gl-sync'),moreButton=area.querySelector('[data-more]'),workbench=doc.getElementById('open-growth');

 const el=(tag,parent,text,cls='')=>{
  const node=doc.createElement(tag);if(cls)node.className=cls;
  if(text!==undefined)node.textContent=String(text);
  parent.append(node);return node;
 };

 const panel=el('aside',doc.body);
 panel.hidden=true;
 panel.id='growth-details';
 panel.setAttribute('aria-label','Aieyra OS 共创工位');
 panel.innerHTML=`
  <header class="gl-topbar">
   <div class="gl-brand">
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.7"><path d="m5 15 5-8m4 0 5 8M8 18h8"/><circle cx="12" cy="5" r="2.8"/><circle cx="5" cy="18" r="2.8"/><circle cx="19" cy="18" r="2.8"/></svg>
    <b>Aieyra OS 共创</b>
    <span class="gl-id"></span>
   </div>
   <div class="gl-top">
    <select aria-label="协作议题"></select>
   </div>
   <div class="gl-head-actions">
    <button type="button" data-room>共创群</button>
   </div>
  </header>
  <div class="gl-body">
    <aside class="gl-seat-popover" role="region" aria-label="工位详情与沟通" hidden></aside>

   <aside class="gl-workbench" aria-label="共创工作台">
    <div class="gl-main">
     <div class="gl-tasks"></div>
     <div class="gl-editor"></div>
     <div class="gl-grants"></div>
    </div>
   </aside>
  </div>
  <footer role="status" aria-live="polite"></footer>`;

 const $=selector=>panel.querySelector(selector);
 const svgLines=area.querySelector('.gl-svg-lines'),list=area.querySelector('.gl-directory');
 const seatPopover=$('.gl-seat-popover');
 const select=$('select'),tasks=$('.gl-tasks'),editor=$('.gl-editor'),status=$('footer'),grants=$('.gl-grants');
 // A hot-reloaded window may still supply the original workbench markup.
 // Mount the local view separately without rebuilding the editor or station details.
 const localPanel=doc.createElement('section');
 localPanel.className='gl-local';localPanel.hidden=true;
 localPanel.setAttribute('aria-label','本机议程');
 const localHead=el('div',localPanel,undefined,'gl-local-head');
 el('b',localHead,'本机议程');
 const localNote=el('small',localHead),localList=el('div',localPanel,undefined,'gl-local-list');
 $('.gl-main').prepend(localPanel);

 let access=0,token=0,seat=0,admin=false,snapshot=null,dirData={seats:[],edges:[],counts:null};
 let local=null,localTimer=0,localRead=0,localSupported,refreshLocalAgenda=null,cloud='loading',identityPending=false;
 let busy=false,dirty=false,pending=null,timer=0,selected=0,active=true,reading=false,offset=0;
 let draft=null,validating=false,synced=false,hasSynced=false;
 const seatsById=new Map(),seatPositions=new Map();
 let selectedPeerSeat=0,directoryKey='',loaded=40,updateSeat=null,refreshAgenda=null;
 let missedPolls=0,syncing=false,treeSummary='',enrollment=null;
 const avatars=new Map();
 let leaseTimer=0,directoryRead=0,layoutKey="",branchCount=0;
 const visible=()=>!doc.hidden&&active;
 const selectedIssue=()=>snapshot?.issues.find(item=>item.id===selected);
 const connected=()=>local?.leaderConnected??(snapshot?.leaderConnected===true);
 // Local connection alone is a display signal. A signed-in owner and the
 // cloud's leadership check must agree before using a development seat.
 const canLead=()=>connected()&&snapshot?.leaderConnected===true&&(localSupported===false||validId(seat)&&local?.member===seat);
 const developing=()=>canLead()&&snapshot?.joined===true;
 const myCard=()=>validId(seat)&&snapshot?.self?.id===seat?snapshot.self:null;
 // Being a member survives a leader going offline. Keep canLead() and
 // developing() as the stricter gates for account-bound actions.
 const joinedAccount=()=>validId(seat)&&snapshot?.seat===seat&&
  (snapshot.joined??myCard()?.joined)===true;
 const connectionLabel=()=>joinedAccount()?'共创开发工位':connected()?'已接入 Link':'已登录';
 // The canvas heading is passive. Only the project toolbar owns the workbench.
 function setPanel(open){
  panel.hidden=!open;
  workbench?.setAttribute('aria-expanded',String(open));
 }
 function reveal(){if(selectedPeerSeat)closeStation();setPanel(true);}
 function closeDetails(restoreFocus=true){
  setPanel(false);draft?.cancelCheck?.();closeSeatPopover();
  if(validating&&!canRenewEditor())void availability();
  if(restoreFocus&&workbench&&!workbench.hidden)workbench.focus({preventScroll:true});
 }
 if(workbench)workbench.onclick=()=>{
  if(workbench.hidden||workbench.disabled&&panel.hidden)return;
  if(!panel.hidden){closeDetails();return;}
  reveal();$('[data-room]').focus({preventScroll:true});
 };
 const outside=event=>{
  if(panel.hidden||panel.contains(event.target)||workbench?.contains(event.target))return;
  closeDetails(false);
 };
 doc.addEventListener('pointerdown',outside);
 moreButton.onclick=async()=>{
  if(moreButton.disabled||moreButton.hidden)return;
  const stamp=token;
  moreButton.disabled=true;loaded+=40;
  try{await directory();}
  catch(e){
   if(stamp===token){loaded-=40;moreButton.title=e.message;}
  }finally{if(stamp===token)moreButton.disabled=false;}
 };

 const send=async(payload,stamp=token)=>{
  const data=await api?.growth?.(payload);
  if(stamp!==token)throw Error('工位已经切换');
  if(!data?.ok)throw Object.assign(Error(data?.error||'暂时无法连接公共工位'),{state:data?.state||(!api?.growth?'local':'offline')});
  return data;
 };

 function run(fn){
  return async()=>{
   if(busy)return;
   const stamp=token;
   busy=true;panel.setAttribute('aria-busy','true');status.textContent='正在核对…';
   try{await fn();}catch(e){
    if(stamp===token){
     if(['disabled','signedOut','local'].includes(e.state)){disconnect(e.state);return;}
     status.textContent=e.message;
    }
   }
   finally{if(stamp===token){busy=false;panel.removeAttribute('aria-busy');}}
  };
 }

 const button=(parent,label,fn,cls='')=>{
  const node=el('button',parent,label,cls),invoke=run(fn);
  node.type='button';node.onclick=()=>{if(node.isConnected&&!node.disabled)return invoke();};return node;
 };
 const field=(parent,label,max=180,value='',tag='textarea')=>{
  const wrap=el('label',parent,label,'gl-field'),input=el(tag,wrap);
  input.value=value;input.maxLength=max;input.required=true;
  return input;
 };

 function closeSeatPopover(){
  refreshLocalAgenda=null;
  refreshAgenda=null;updateSeat=null;selectedPeerSeat=0;seatPopover.hidden=true;seatPopover.replaceChildren();
  $('.gl-body').prepend(seatPopover);
 }

 function dismiss(){
  resetLocal();
  draft=null;synced=false;hasSynced=false;missedPolls=0;syncing=false;lockDraft(false);
  selected=0;offset=0;seat=0;admin=false;snapshot=null;dirData={seats:[],edges:[],counts:null};
  dirty=false;busy=false;token++;reading=false;pending=enrollment=null;directoryKey='';loaded=40;setPanel(false);
  win.clearTimeout(timer);win.clearTimeout(leaseTimer);panel.removeAttribute('aria-busy');
  if(selectedPeerSeat)closeStation();
  directoryRead++;layoutKey='';branchCount=0;moreButton.disabled=false;moreButton.removeAttribute('title');
  for(const desk of seatsById.values())briefs?.release(desk.querySelector('.seat-brief'));
  closeSeatPopover();avatars.clear();seatPositions.clear();seatsById.clear();
  for(const area of [list,svgLines,editor,tasks,select,grants,$('.gl-id'),status])area.replaceChildren();
  select.hidden=true;
 }

 function resetLocal(){
  localRead++;win.clearTimeout(localTimer);
  local=null;localPanel.hidden=true;localList.replaceChildren();localNote.textContent='';
 }
 function disconnect(state){
  clearEditor();dismiss();showState(state);
  void readLocal();schedule();
 }

 function agendaPaths(node,files){
  if(!files?.length)return;
  const fileList=el('details',node);
  el('summary',fileList,files.length+' 个相关文件');
  for(const file of files)el('code',fileList,file);
 }
 function stationAgendaRows(container,rows){
  const workers=new Map();
  for(const row of rows){
   // A single workstation report can cover several claims. Keep its brief
   // once and retain each distinct title and all related files.
   const id=row.worker?JSON.stringify([row.worker,row.member,row.state,row.brief]):row;
   if(!workers.has(id))workers.set(id,{row,titles:new Set(),files:new Set()});
   const group=workers.get(id);
   if(row.title&&row.title!==row.brief)group.titles.add(row.title);
   for(const path of row.paths)group.files.add(path);
  }
  for(const {row,titles,files} of workers.values()){
   const work=el('article',container,undefined,'gl-agenda-row');
   work.dataset.live=String(row.live);
   const line=el('div',work,undefined,'gl-agenda-line');
   el('small',line,row.station+(row.key&&container!==localList?' · 本机':''));el('small',line,row.state);
   const title=[...titles].join(' / ');
   el('strong',work,row.brief||title);
   if(row.brief&&title)el('small',work,title);
   agendaPaths(work,[...files]);
  }
 }
 function renderLocal(){
  localList.replaceChildren();
  if(!local)return;
  stationAgendaRows(localList,local.rows);
  if(!local.rows.length)el('small',localList,'暂无本机议程');
 }

 // This read never waits for directory pages or the cloud retry timer.
 // Older desktops reject the action. Leave their cloud-only UI intact.
 async function readLocal(){
  win.clearTimeout(localTimer);
  if(!api?.growth||localSupported===false||!visible()||validating)return;
  const stamp=token,ticket=++localRead;
  let result;
  try{result=await api.growth({action:'localDevelopment'});}catch{}
  if(stamp!==token||ticket!==localRead)return;
  const supported=result?.ok===true&&Array.isArray(result.localDevelopment);
  if(localSupported===undefined)localSupported=supported;
  if(!localSupported){
   if(snapshot&&!dirty){displayConnection();paint();}
   return;
  }
  const matches=id=>!validId(id)||!identityPending&&cloud!=='signedOut'&&(!seat||id===seat);
  const next=supported&&matches(result.member)?
   {leaderConnected:result.leaderConnected===true,member:result.member,worker:result.worker,rows:localAgenda(result)
    .filter(r=>matches(r.member)&&(!r.member||!result.member||r.member===result.member))}:null;
  if(JSON.stringify(next)!==JSON.stringify(local)){
   local=next;
   renderLocal();displayConnection();
   if(snapshot&&!dirty)paint();
   if(dirData.seats.length)paintSpatialCanvas();
   refreshLocalAgenda?.();
   if(!reading&&enrollmentAction())schedule();
  }
  if(visible()&&stamp===token&&ticket===localRead)localTimer=win.setTimeout(readLocal,8000);
 }

 function edit(title){
  if(dirty)throw Error('请先完成或取消正在编辑的内容');
  reveal();closeSeatPopover();
  editor.replaceChildren();dirty=true;select.disabled=true;tasks.inert=true;tasks.hidden=true;localPanel.hidden=true;
  const heading=el('div',editor,undefined,'gl-row gl-editor-head');el('strong',heading,title);
  button(heading,'取消',async()=>{clearEditor();await refresh(true);});
  status.textContent='';
  $('.gl-main').scrollTop=0;
 }
 function clearEditor(){draft=null;dirty=false;select.disabled=false;tasks.inert=false;editor.replaceChildren();displayConnection();}

 async function write(action,data,notice,composer){
  const stamp=token;
  const review=action==='review'||action==='merge'?draft:null;
  // Merge only names the verified change. Edits made even before clicking
  // Merge are local, unlike a review whose payload includes the new note.
  const evidence=action==='merge'?review.initialEvidence:data.evidence;
  const payload={action,...data,seat};
  const key=JSON.stringify(payload);
  if(pending?.key!==key)pending={key,id:win.crypto.randomUUID()};
  if(review)review.sent={evidence,stage:action==='merge'?'merged':data.pass?'verified':'returned'};
  const result=await send({...payload,request:pending.id});
  if(stamp!==token)return;
  pending=null;
  if(review&&review.note.value!==evidence){
   review.stop(action==='merge'?'已收到合并回执，复核通过之后编辑的内容没有提交':'已收到原单回执，之后编辑的内容没有提交');
   return;
  }
  if(composer&&composer.value!==data.content){
   status.textContent='原消息已发送，后续编辑的内容未发送';
   return;
  }
  clearEditor();
  if(result.issue&&!review)selected=result.issue;
  status.textContent=notice;
  try{await refresh(true,false);}
  catch{if(stamp===token)status.textContent=review?'已收到原单回执，当前状态待同步':notice+'，目录待同步';}
 }

 function renderUnifiedDiff(container,pathStr,beforeText,afterText){
  const diff=computeLineDiff(beforeText,afterText);
  const adds=diff.filter(l=>l.type==='add').length;
  const dels=diff.filter(l=>l.type==='del').length;
  const box=el('div',container,undefined,'gl-diff-box');
  const head=el('div',box,undefined,'gl-diff-head');
  el('b',head,pathStr);
  el('span',head,`+${adds} / -${dels}`,'gl-diff-stat');
  const lines=el('div',box,undefined,'gl-diff-lines');
  let idx=0;
  const more=el('button',lines,'继续查看改动','gl-diff-more');more.type='button';
  function appendRows(){
   const frag=doc.createDocumentFragment();
   let shown=0;
   for(;idx<diff.length&&shown<220;idx++){
    const line=diff[idx];
    if(line.type==='ctx'&&diff.length>24&&!diff.slice(Math.max(0,idx-2),idx+3).some(x=>x.type!=='ctx'))continue;
    const row=el('div',frag,undefined,'gl-diff-row');row.dataset.type=line.type;
    el('span',row,line.oldLine??'','gl-ln');
    el('span',row,line.newLine??'','gl-ln');
    el('span',row,line.type==='add'?'+':line.type==='del'?'-':' ','gl-sg');
    el('code',row,line.text.replace(/\r$/,'␍'));
    shown++;
   }
   lines.insertBefore(frag,more);more.hidden=idx>=diff.length;
  }
  more.onclick=appendRows;appendRows();
  return box;
 }

 // Measure in world pixels. getBoundingClientRect would apply the camera
 // scale a second time, making a fit change the next layout.
 // A directory desk participates in the two overview levels but never
 // becomes a private station, a reorder target or a delivery recipient.
 const orderedIds=()=>dirData.seats.map(m=>m.id).filter(id=>seatsById.has(id));
 // A joined account can anchor the view even while the local leader is
 // between turns. Never infer account ownership from a station's nickname.
 function hasMemberRoot(){
  const mine=seatsById.get(seat)?.member;
  return validId(seat)&&snapshot?.seat===seat&&mine?.id===seat&&
   (snapshot.joined??mine.joined)===true&&
   (!validId(local?.member)||local.member===seat);
 }
 function overviewRows(){
  if(area.dataset.state!=='live'||list.inert)return [];
  return orderedIds().map(id=>{
   const desk=seatsById.get(id);
   return {id:'public:'+id,name:desk.member.name,state:desk.dataset.state,
    shortTitle:desk.querySelector('.seat-brief')?.textContent||'',point:seatPositions.get(id)};
  }).filter(row=>row.point);
 }
 const footprint=()=>({width:area.offsetWidth,height:area.offsetHeight,ids:orderedIds(),
  accountRoot:branchCount>0&&hasMemberRoot()?seat:0});
 function layout(count=branchCount){
  branchCount=count;
  if(area.dataset.state!=='live')return footprint();
  const ids=orderedIds(),view=viewport();
  const tree=count>0&&hasMemberRoot()?communityTree(count,view,true):null;
  const members=ids.length-(tree?1:0);
  const selfScale=!tree&&validId(seat)&&seatsById.has(seat)?1.14:1;
  const grid=teamGrid(members,view,selfScale);
  const next=JSON.stringify([seat,grid.cols,grid.span,moreButton.hidden,ids,tree&&[count,tree.width,tree.height],
    dirData.edges.map(e=>[e.from,e.to,e.kind])]);
  if(next===layoutKey)return footprint();
  layoutKey=next;
  const halfHeight=Math.ceil(teamFootprint.height*selfScale/2),firstY=halfHeight+76;
  const offset=tree?.height||0;
  area.style.width=Math.max(400,grid.span,tree?.width||0)+'px';
  area.style.height=(offset+(members?firstY+halfHeight+(grid.rows-1)*grid.pitch:tree?0:68)+(moreButton.hidden?0:32))+'px';
  area.style.setProperty('--members-offset',offset+'px');
  if(tree)area.dataset.accountRoot=String(seat);
  else delete area.dataset.accountRoot;
  seatPositions.clear();
  let i=0;
  for(const id of ids){
   const desk=seatsById.get(id),root=tree&&id===seat;
   const p=root?tree.root:grid.point(i++);
   if(!root)p.y+=firstY+offset;
   const scale=id===seat?1.14:1;
   seatPositions.set(id,p);
   desk.style.transform='translate('+p.x+'px,'+p.y+'px) translate(-50%,-50%) scale('+scale+')';
  }
  svgLines.replaceChildren();
  for(const edge of dirData.edges||[]){
   const a=seatPositions.get(edge.from),b=seatPositions.get(edge.to);
   if(!a||!b||a===b)continue;
   const line=doc.createElementNS('http://www.w3.org/2000/svg','path');
   line.setAttribute('d',deskRoute(a,b,edge.kind,tree?.root));
   line.setAttribute('class','gl-edge');line.dataset.kind=edge.kind;svgLines.append(line);
  }
  return footprint();
 }
 const portraitKey=member=>[seat,member.id,member.updated,!!member.accountCard].join(':');
 function portrait(member){
  const key=portraitKey(member);
  if(!avatars.has(key)){
   if(avatars.size>=160)avatars.delete(avatars.keys().next().value);
   const load=send({action:'avatar',seat:member.id}).catch(()=>null).then(data=>{
    if(/^data:image\/(png|jpeg|webp);base64,/.test(data?.avatar))return data.avatar;
    if(avatars.get(key)===load)avatars.delete(key);
    return '';
   });
   avatars.set(key,load);
  }
  return avatars.get(key);
 }
 function miniPortrait(node,member){
  const key=JSON.stringify([token,portraitKey(member),member.name,!!member.hasAvatar]);
  if(node.dataset.card===key)return;
  node.dataset.card=key;
  node.textContent=Array.from(member.name||'我')[0];
  if(!member.hasAvatar||!visible())return;
  portrait(member).then(src=>{
   if(!node.isConnected||node.dataset.card!==key)return;
   if(!src){delete node.dataset.card;return;}
   const img=doc.createElement('img');img.alt='';img.src=src;node.replaceChildren(img);
  });
 }
 function ownWork(id){
  if(id===seat&&validId(id))return local?.rows.find(row=>row.member===id);
 }
 function paintSpatialCanvas(){
  win.clearTimeout(leaseTimer);
  const now=Date.now();
  let nextExpiry=Infinity;
  const before=area.offsetHeight,oldWidth=area.offsetWidth;
  const ids=new Set(dirData.seats.map(m=>m.id));
  for(const [id,desk] of seatsById)if(!ids.has(id)){
   if(id===selectedPeerSeat)closeStation();
   briefs?.release(desk.querySelector('.seat-brief'));
   desk.remove();seatsById.delete(id);
  }
  for(const member of dirData.seats){
   let desk=seatsById.get(member.id);
   if(!desk){
    desk=createStationElement(doc);
    desk.classList.add('gl-desk');desk.dataset.publicSeat='';desk.dataset.seat=member.id;
    seatsById.set(member.id,desk);list.append(desk);
    // Public positions are in the same world as local desks but never draggable
    // into the private roster. The regular detail layer owns focus and resizing.
    desk.publicDetail={
     point(){
      const p=seatPositions.get(member.id);
      return p&&{x:area.offsetLeft+p.x,y:area.offsetTop+p.y};
     },
     mount(pane){
      if(selectedPeerSeat===member.id){updateSeat?.(desk.member);return;}
      setPanel(false);pane.append(seatPopover);openSeatPopover(desk.member);
     },
     release:closeSeatPopover
    };
   }
   desk.member=member;
   // A compact agenda card may omit the photo flag. Reuse the same
   // authenticated directory portrait without rebuilding the open editor.
   if(member.id===seat&&myCard()){
    const face=tasks.querySelector('.gl-my-seat .gl-avatar');
    if(face)miniPortrait(face,member);
   }
   if(validId(seat)&&member.id===seat)desk.dataset.self='true';
   else delete desk.dataset.self;
   const accent=/^#[a-f0-9]{6}$/i.test(member.appearance?.innerColor)?member.appearance.innerColor:seatAccent(member.id);
   desk.style.setProperty('--station-accent',accent);
   const info=publicDeskStatus(member,now);
   const work=ownWork(member.id);
   const live=work?.live??info.live;
   const task=work?.brief||work?.title||info.task;
   const presence=member.id===seat&&member.online===true?
    (connected()?'已接入':member.joined===false?'在线 · 观测中':'在线'):info.presence;
   if(info.expires)nextExpiry=Math.min(nextExpiry,info.expires);
   desk.dataset.online=info.known?String(member.online):'unknown';
   desk.dataset.state=live?'working':work&&info.live?'idle':info.state;
   const art=desk.querySelector('.art'),a=member.appearance||{};
   const key=portraitKey(member);
   const identity={role:'matrix',name:member.name||'',ring:a.ring||'pulse',effects:a.effects,innerColor:accent};
   const state=live&&!member.hasAvatar?'tool':'idle';
   const toolEffect=({reading:'reader',editing:'editor',testing:'terminal'})[member.activeOp]||'generic';
   const options={doc,live,history:!live,toolEffect};
   const sig=JSON.stringify([key,identity,!!member.hasAvatar,state,live,options.toolEffect,a.size]);
   // A failed portrait must be retried even when the directory is unchanged.
   // The existing visible poll owns retries. A new revision replaces the old one.
   if(desk.missedPhoto?.key!==key)desk.missedPhoto=null;
   if(art.dataset.sig!==sig||desk.missedPhoto?.at<=now){
    art.dataset.sig=sig;
    const emblem=createRoleRing(identity,{...options,state});
    emblem.classList.add('gl-emblem');
    emblem.style.setProperty('--station-portrait',Math.max(54,Math.min(92,Math.round(Number(a.size||46)*1.55)))+'px');
    art.replaceChildren(emblem);
    if(member.hasAvatar&&!visible())art.dataset.sig='';
    else if(member.hasAvatar&&!(desk.missedPhoto?.at>now)){
     desk.missedPhoto=null;
     portrait(member).then(avatar=>{
      if(!art.isConnected||art.dataset.sig!==sig||!emblem.isConnected)return;
      if(!avatar){desk.missedPhoto={key,at:Date.now()+30000};return;}
      paintRoleRing(emblem,{...identity,avatar},state,doc,options);
     });
    }
   }
   desk.querySelector('.name span').textContent=member.name||'';
   desk.querySelector('.name small').textContent=member.id===seat?'我':'';
   const brief=desk.querySelector('.seat-brief');
   if(briefs)briefs.set(brief,task);
   else brief.textContent=task;
   desk.querySelector('.seat-state-label').textContent=presence;
   desk.querySelector('.seat-worker').textContent=work?.state||info.worker;
   desk.setAttribute('aria-label',member.id===seat?[member.name,task,presence,work?.state||info.worker].filter(Boolean).join('，'):info.label);
  }
  if(visible()&&Number.isFinite(nextExpiry)){
   leaseTimer=win.setTimeout(paintSpatialCanvas,Math.max(1,Math.min(2147483647,nextExpiry-Date.now())));
  }
  layout();
  if(before!==area.offsetHeight||oldWidth!==area.offsetWidth)resized();
  else overviewChanged();
  if(selectedPeerSeat){updateSeat?.(seatsById.get(selectedPeerSeat)?.member);refreshStation();}
 }

 function agendaPanel(body,id){
  const section=el('section',body,undefined,'gl-agenda');
  section.setAttribute('aria-label','工位议程');
  const heading=el('h4',section,'工位议程');
  const rows=el('div',section,undefined,'gl-agenda-list');
  const note=el('small',section,'正在读取议程…');
  const nav=el('div',section,undefined,'gl-agenda-pages');
  const prev=el('button',nav,'上一页'),next=el('button',nav,'下一页');
  prev.type=next.type='button';nav.hidden=true;
  let page=0,key='',revision=0,requested=false,validUntil=0,record=null,notice='正在读取议程…';
  const render=()=>{
   const {issues,stations}=memberAgenda(record,id,Date.now(),id===seat?local?.rows:[]);
   heading.textContent='工位议程';
   rows.replaceChildren();
   stationAgendaRows(rows,stations);
   for(const item of issues){
    const issue=el('article',rows,undefined,'gl-agenda-row');
    el('small',issue,[item.proposed?'发起的议题':'参与的议题',item.phase==='published'?'已发布':item.phase==='withdrawn'?'已撤回':''].filter(Boolean).join(' · '));
    el('strong',issue,item.title);
    for(const t of item.tasks){
     const group=el('div',issue,undefined,'gl-agenda-work');
     const line=el('div',group,undefined,'gl-agenda-line');
     el('span',line,t.title);
     el('small',line,t.stage==='working'&&!(t.until>Date.now())?'已接手':stageLabels[t.stage]||'已登记');
     if(t.progress)el('p',group,t.progress);
     agendaPaths(group,t.paths);
    }
   }
   note.textContent=notice||(issues.length||stations.length?'':'暂无已分享的议程');
   nav.hidden=!record||!page&&!record.more;
   prev.disabled=!page;next.disabled=!record?.more;
  };
  async function read(nextPage=page,force=false){
   if(!visible()||!section.isConnected||selectedPeerSeat!==id)return;
   const stamp=token,version=JSON.stringify([stamp,snapshot?.seq,nextPage]);
   if(!force&&version===key&&(requested||validUntil>Date.now()))return;
   const ticket=++revision;
   const current=()=>ticket===revision&&stamp===token&&section.isConnected&&selectedPeerSeat===id;
   requested=true;key=version;
   prev.disabled=next.disabled=true;
   try{
    const result=await send({action:'agenda',member:id,offset:nextPage},stamp);
    if(!current())return;
    if(result.seat!==seat){void availability();return;}
    if(!Array.isArray(result.issues))throw Error('议程暂不可用');
    page=nextPage;
    validUntil=Math.min(Date.now()+60000,result.validUntil||Date.now()+60000);
    record=result;notice='';render();
   }catch(e){
    if(!current())return;
    if(['disabled','signedOut','local'].includes(e.state)){void availability();return;}
    key='';notice=record?'正在重连 · 显示上次议程':'云端议程暂时不可用，连接后自动更新';render();
   }finally{if(current())requested=false;}
  }
  prev.onclick=()=>void read(Math.max(0,page-12),true);
  next.onclick=()=>void read(page+12,true);
  refreshAgenda=(available=true)=>{
   if(available){void read();return;}
   revision++;key='';requested=false;
   record=null;notice='云端连接中断，恢复后自动更新议程';render();
  };
  if(id===seat){refreshLocalAgenda=render;render();}
  refreshAgenda(seatsById.get(id)?.member.online!==null);
 }

 function openSeatPopover(member){
  selectedPeerSeat=member.id;
  seatPopover.hidden=false;seatPopover.replaceChildren();
  const isSelf=member.id===seat;
  const head=el('header',seatPopover,undefined,'gl-pop-head');
  const portraitNode=el('span',head,undefined,'gl-avatar');
  portraitNode.setAttribute('aria-hidden','true');
  const title=el('div',head);
  const name=el('b',title),presence=el('small',title);
  const closeBtn=el('button',head,'×','gl-pop-close');closeBtn.type='button';closeBtn.setAttribute('aria-label','关闭工位详情');
  closeBtn.onclick=()=>closeStation();
  const body=el('div',seatPopover,undefined,'gl-pop-body');
  const bio=el('p',body,'','gl-pop-bio'),task=el('div',body,undefined,'gl-pop-task');
  updateSeat=next=>{
   if(!next||next.id!==selectedPeerSeat)return;
   member=next;
   const info=publicDeskStatus(member);
   miniPortrait(portraitNode,member);
   name.textContent=member.name;
   presence.textContent=isSelf&&member.online===true?connectionLabel():[info.presence,info.phase].filter(Boolean).join(' · ');
   bio.textContent=[member.nickname&&member.nickname!==member.name?member.nickname:'',member.bio,
    Number.isInteger(member.merged)?'源码贡献 '+member.merged+' 次合并':''].filter(Boolean).join(' · ');
   bio.hidden=!bio.textContent;
   task.hidden=!info.task||!!ownWork(member.id);task.replaceChildren();
   if(!task.hidden){
    task.setAttribute('aria-label',member.activeIssueTitle?'当前议题':'当前任务');
    el('strong',task,member.activeIssueTitle||info.task);
    if(member.activeIssueTitle&&member.activeTaskTitle)el('span',task,member.activeTaskTitle);
    if(info.progress)el('p',task,info.progress);
   }
  };
  updateSeat(member);
  // Both seats show the same public work record. Joining and authorising
  // an agent belong to the team agenda, never to a member's portrait.
  agendaPanel(body,member.id);
 }

 async function directory(){
  const stamp=token,read=++directoryRead,seats=[];
  let data;
  do{
   data=await send({action:'directory',after:seats.at(-1)?.id||0},stamp);
   if(read!==directoryRead)return;
   if(seat&&seat!==data.seat){void availability();throw Error('工位已切换');}
   seats.push(...(data.seats||[]));
  }while(data.more&&data.seats?.length&&seats.length<loaded);
  moreButton.hidden=!data.more;moreButton.removeAttribute('title');
  if(seat!==data.seat)return;
  // Cursor order belongs to the server. The signed-in card might be on a
  // later page and must stay on the same desk when that page is loaded.
  dirData={seats:directoryCards(seats,seat,myCard(),Array.isArray(data.seats)),edges:data.edges||[],counts:data.counts};
  const key=JSON.stringify([seat,dirData.seats,connected(),snapshot?.joined,moreButton.hidden,dirData.edges.map(({from,to,kind})=>[from,to,kind])]);
  missedPolls=0;showState('live');
  synced=Array.isArray(data.seats);
  if(synced)hasSynced=true;
  if(dirData.seats.some(m=>m.id===selectedPeerSeat))refreshAgenda?.();
  if(key===directoryKey&&(!visible()||!dirData.seats.some(m=>seatsById.get(m.id)?.missedPhoto?.at<=Date.now())))return;
  directoryKey=key;
  paintSpatialCanvas();
 }

 async function authorizations(){
  if(snapshot?.joined===false){grants.replaceChildren();return;}
  const data=await send({action:'grants'});
  grants.replaceChildren();
  if(!data.grants.length)return;
  el('h4',grants,'已授权接入本工位的 Agent');
  for(const g of data.grants){
   const group=el('div',grants,undefined,'gl-access');
   el('small',group,(g.voice==='eyra'?'我的 Eyra':'外部 Agent')+(g.issue?' · 议题 #'+g.issue:' · 仅提案')+' · '+new Date(g.expires).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})+' 到期');
   button(group,'撤销',()=>write('revoke',{grant:g.id},'Agent 授权已立即撤销'));
  }
 }

 // Send community flags only. Never include personal details, change
 // website visibility or submit a source-sharing decision here.
 function enrollmentAction(){
  if(!visible()||busy||dirty||validating||identityPending||cloud!=='live'||
     !localSupported||!canLead()||snapshot?.seat!==seat||!myCard())return;
  const card=snapshot.accountCard??myCard().accountCard;
  if(snapshot.visible===true||myCard().visible===true)return;
  if(snapshot.joined===false)return 'join';
  if(snapshot.joined===true&&card===false)return 'profile';
 }
 async function syncMembership(){
  const action=enrollmentAction();
  if(!action)return false;
  const key=JSON.stringify([token,seat,local.worker,action]);
  if(enrollment?.key===key&&(enrollment.pending||enrollment.retryAt>Date.now()))return false;
  const attempt=enrollment={key,pending:true,
   request:enrollment?.key===key?enrollment.request:win.crypto.randomUUID()};
  try{
   await send({action,seat,...(action==='join'?{joined:true}:{}),accountCard:true,request:attempt.request});
   // Only a fresh agenda can enable development controls. Reuse the same
   // request id for an uncertain receipt, including after a brief outage.
   return enrollment===attempt;
  }catch(error){
   if(enrollment!==attempt)return false;
   if(['signedOut','disabled','local'].includes(error.state))throw error;
   attempt.error=error.message||'共创工位待同步';
   syncNotice(attempt.error);
   return false;
  }finally{
   attempt.pending=false;
   attempt.retryAt=Date.now()+60000;
  }
 }
 async function refresh(full=false,say=true,allowEnrollment=true){
  let data;
  try{data=await send({action:'agenda',issue:selected||undefined,offset,seq:full?undefined:snapshot?.seq,validUntil:snapshot?.validUntil});}
  catch(e){
   if(e.state&&(!snapshot||['signedOut','disabled','local'].includes(e.state))){
    if(snapshot){disconnect(e.state);return;}
    if(e.state==='offline')missedPolls++;
    showState(e.state||'offline');
    return;
   }
   throw e;
  }
  if(snapshot&&(seat!==data.seat||admin!==data.admin||snapshot.canMerge!==data.canMerge)){
   clearEditor();dismiss();
   if(data.unchanged){void availability();return;}
   void readLocal();schedule();
  }
  if(!missedPolls)showState('live');
  const joined=snapshot?.joined;
  if(data.unchanged){
   if(!snapshot||data.admin!==admin||data.canMerge!==snapshot.canMerge)return availability();
   // These account flags have a separate lifetime from issue revisions.
   let changed=false;
   for(const key of ['leaderConnected','joined','accountCard','visible']){
    if(typeof data[key]==='boolean'&&data[key]!==snapshot[key]){
     snapshot[key]=data[key];changed=true;
    }
   }
   if(changed&&!dirty)paint();
  }else{
   if(dirty){if(snapshot?.seq!==data.seq)status.textContent='议题有新进展，正在编辑的内容已保留，提交时将复核修订号。';return;}
   present(data);
  }
  const stamp=token;
  if(snapshot.joined===true&&(snapshot.accountCard??myCard()?.accountCard)===true)enrollment=null;
  const enrolled=allowEnrollment&&await syncMembership();
  if(stamp!==token)return;
  if(enrolled)return refresh(true,false,false);
  if(data.unchanged){
   if(joined!==snapshot.joined)await authorizations();
   await directory();return;
  }
  await Promise.all([directory(),authorizations()]);
  if(say&&stamp===token)status.textContent='';
 }

 function present(data){
  snapshot=data;seat=data.seat;admin=data.admin;selected=selectedIssue()?.id||data.issues[0]?.id||0;
  if(identityPending||local&&(validId(local.member)&&local.member!==seat||local.rows.some(t=>t.member&&t.member!==seat))){
   identityPending=false;
   resetLocal();void readLocal();
  }
  displayConnection();
  $('.gl-id').textContent=admin?'超级管理员':'';
  select.replaceChildren();
  for(const item of data.issues)el('option',select,'#'+item.id+'　'+item.title).value=item.id;
  select.value=selected;select.hidden=!selected;
  paint();
 }

 function ask(title,label,commit){
  edit(title);const input=field(editor,label,160);
  button(editor,'提交',()=>commit(input.value.trim()),'gl-primary');input.focus();
 }

 function openGrantEditor(item){
  if(!developing())throw Error('共创开发工位尚未接入');
  edit('绑定 Agent 到当前公共工位');
  el('p',editor,item.id===0?'提案授权只允许递交草案和取回中枢审核结论。不得读取源码、提交改动或代为合并。有效期 1 小时。':'只有接入你当前公共工位（#'+seat+'）的 Eyra 或外部 Agent 才能读取本议题源码、向同伴工位沟通并提交候选改动。授权有效期 1 小时，退出账号或撤销后立即失效。','gl-hint');
  const row=el('div',editor,undefined,'gl-row');
  for(const [voice,label] of [['eyra','复制给我的 Eyra'],['agent','复制给外部 Agent']]){
   button(row,label,()=>write('copyGrant',{issue:item.id,voice,kind:'development'},'工位接入凭证已复制到剪贴板，请交给受信任的 Agent'),'gl-primary');
  }
  if(item.id){
   button(row,'授权 Eyra · Token 供养',()=>write('copyGrant',{issue:item.id,voice:'eyra',kind:'supply'},'已复制本议题的供养开发凭证'));
   el('small',editor,'使用此授权的源码将归入 Token 供养。用量以中枢计量为准。');
  }
 }

 function sameTask({ref,task},item){
  const next=item?.tasks?.find(t=>t.id===ref.task);
  return ref.issue===selected&&ref.revision===item?.revision&&next&&next.seat===task.seat&&
   next.stage===task.stage&&next.change===task.change&&next.digest===task.digest;
 }

 // A committed review advances the revision even while its receipt is in flight.
 // Keep later edits for copying only, never as consent for the new revision.
 function continuedReview(item){
  const {sent,ref,note,task}=draft||{};
  if(!sent||note.value===sent.evidence||ref.issue!==selected||
     !Number.isSafeInteger(item?.revision)||item.revision<=ref.revision)return;
  const next=item.tasks?.find(t=>t.id===ref.task);
  if(next?.stage===sent.stage&&next.seat===task.seat&&next.change===ref.change&&next.digest===ref.digest&&
     (sent.stage==='merged'?next.mergedBy:next.reviewer)===seat)return next;
 }

 function sameCandidate(candidate,t,ref){
  return t.digest&&candidate?.digest===t.digest&&
   (candidate.id===undefined||candidate.id===t.change)&&(candidate.issue===undefined||candidate.issue===ref.issue)&&
   (candidate.task===undefined||candidate.task===t.id)&&(candidate.seat===undefined||candidate.seat===t.seat)&&
   (candidate.state===undefined||candidate.state===t.stage);
 }

 function sameReviewer(detail){
  return (detail.seat===undefined||detail.seat===seat)&&(detail.admin===undefined||detail.admin===admin)&&
   (detail.canMerge===undefined||detail.canMerge===snapshot.canMerge)&&
   (detail.joined===undefined||detail.joined===snapshot.joined);
 }

 // Review material belongs to this authenticated editor. Never add it to the map or the public message feed.
 function findings(parent,candidate){
  const axes={safety:'安全',conflict:'冲突',functionality:'功能',decision:'决策'};
  const data=candidate.nova;
  if(data?.state!=='approved'||!data.checks)return;
  for(const [key,title] of Object.entries(axes)){
   const item=data.checks[key];
   if(item?.pass===true&&typeof item.basis==='string')el('p',parent,title+' · '+item.basis,'gl-review-note');
  }
 }
 async function review(t,scope){
  const detail=await send({action:'inspect',change:t.change});
  if(!sameReviewer(detail))return availability();
  const {candidate}=detail;
  if(!sameCandidate(candidate,t,scope))throw Error('候选已变化，请刷新');
  edit('独立复核 · 变更 #'+t.change);
  el('small',editor,'提交工位 #'+t.seat+' · 候选摘要 '+t.digest.slice(0,16));
  const verdict=candidate.nova&&el('p',editor,'中枢核验 · '+candidate.nova.reason,'gl-review-note');
  const checks=el('div',editor,undefined,'gl-checks');
  findings(checks,candidate);
  if(candidate.assessment){
   el('b',editor,candidate.branch);
   for(const [key,label] of Object.entries({acceptance:'验收条件',reason:'实现依据',evidence:'复验',risks:'剩余风险'})){
    el('p',editor,label+' · '+candidate.assessment[key],'gl-hint');
   }
  }
  for(const part of candidate.patch){
   renderUnifiedDiff(editor,part.path,part.original,part.content);
   const toggle=el('details',editor,undefined,'gl-compare-details');
   el('summary',toggle,'展开完整基线与候选原文');
   const pair=el('div',toggle,undefined,'gl-compare');
   for(const [title,content] of [['当前基线',part.original],['候选内容',part.content]]){
    const block=el('div',pair);el('small',block,title);el('pre',block,content);
   }
  }
  el('p',editor,'请在独立沙盒复验候选改动。提交材料仅作文本保存，绝不在服务端自动执行。','gl-hint');
  const ref={...scope,change:t.change,digest:t.digest};
  const note=field(editor,'复核依据或退回原因',240,t.review||'');
  if(t.stage==='verified'&&snapshot.canMerge)el('small',editor,'合并沿用已复核的依据。这里的修改只在退回时提交。','gl-hint');
  if(t.seat===seat){status.textContent='本人提交不可自审自合，请由另一位开发者复核';return;}
  let checkId=0,checking=false;
  const current=draft={ref,task:t,note,initialEvidence:note.value,verdict:candidate.nova?.state,stop,check,cancelCheck(){
   checkId++;
   if(checking)status.textContent='核对已中断，请重新确认';
   checking=false;
  }};
  const actions=el('div',editor,undefined,'gl-row');
  function stop(reason){
   current.stale=reason+'。请复制复核依据后取消并重新查看';
   status.textContent=current.stale;
   if(actions.contains(doc.activeElement))note.focus({preventScroll:true});
   for(const control of actions.children)control.disabled=true;
  }
  // Inspect may still return a historical change. Read the selected issue last,
  // without a cached sequence, before assigning a request ID or retrying one.
  async function check(kind){
   if(current!==draft||panel.hidden||!visible()||current.stale)return;
   const id=++checkId,stamp=token;
   const active=()=>stamp===token&&id===checkId&&current===draft&&!current.stale;
   checking=kind!=='poll';
   try{
    const inspect=kind==='submit'||kind==='verdict';
    const detail=inspect&&await send({action:'inspect',change:ref.change},stamp);
    if(!active())return;
    if(detail&&detail.seat!==undefined&&detail.seat!==seat){void availability();return;}
    const data=await send({action:'agenda',issue:ref.issue,offset},stamp);
    if(!active())return;
    if(!Number.isSafeInteger(data.seat)||data.seat<1)throw Error('未读到当前工位，请稍后重试');
    if(data.seat!==seat){void availability();return;}
    if(data.unchanged||!Array.isArray(data.issues))throw Error('未读到当前议题，请稍后重试');
    if(data.admin!==true){void availability();return;}
    const item=data.issues.find(i=>i.id===ref.issue);
    if(item?.phase==='withdrawn')return stop('议题已撤回');
    if(item?.phase==='published'||item?.phase==='merged')return stop('议题已结束');
    if(data.admin!==true||data.canMerge!==snapshot.canMerge||
       data.joined!==undefined&&data.joined!==snapshot.joined||
       detail&&!sameReviewer(detail))
     return stop('工位权限已变化');
    if(!Number.isSafeInteger(ref.revision)||!sameTask(current,item)||item.phase!==selectedIssue()?.phase)
     return stop('议题修订、任务或候选已变化');
    if(!detail)return true;
    if(!detail.candidate?.digest)throw Error('未读到当前候选，请稍后重试');
    if(!sameCandidate(detail.candidate,t,ref)){
     if(kind!=='verdict')return stop('候选已变化');
     reject.disabled=true;
     throw Error('候选已变化，请复制复核依据后取消并重新查看');
    }
    const verdict=detail.candidate.nova?.state;
    if(!verdict)throw Error('暂未收到中枢结论，请稍后重试');
    if(kind==='verdict')return current.updateVerdict(detail.candidate);
    if(verdict!==current.verdict)return stop('中枢结论已变化');
    return true;
   }catch(e){
    if(!active())return;
    if(['disabled','signedOut','local'].includes(e.state)){void availability();return;}
    throw e;
   }finally{if(id===checkId)checking=false;}
  }
  async function submit(action,pass){
   const stamp=token,evidence=note.value;
   const result=check('submit'),id=checkId;
   if(!await result||id!==checkId||stamp!==token||draft!==current||panel.hidden||!visible()||current.stale)return;
   if(note.value!==evidence)throw Error('复核依据已编辑，请确认后再提交');
   if(pass!==false&&current.verdict!=='approved')return stop('中枢尚未通过');
   // The same request can return an earlier receipt even after withdrawal.
   if(action==='merge')return write('merge',ref,'已收到合并回执，当前进度见议程');
   return write('review',{...ref,pass,evidence},'已收到复核回执，当前进度见议程');
  }
  const reject=button(actions,'退回修改',()=>submit('review',false));
  function allowApproval(){
   if(t.stage==='verified'){
    if(snapshot.canMerge)button(actions,'合并已复核的版本',()=>submit('merge'),'gl-primary');
   }else{
    button(actions,'确认复验通过',()=>submit('review',true),'gl-primary');
   }
  }
  if(candidate.nova?.state==='approved')allowApproval();
  if(candidate.nova?.state==='pending'){
   // Keep the same draft and diff open while the verdict is in flight.
   const retry=button(actions,'刷新中枢结论',()=>check('verdict'));
   function updateVerdict(next){
    reject.disabled=false;
    current.verdict=next.nova.state;
    verdict.textContent='中枢核验 · '+next.nova.reason;
    checks.replaceChildren();findings(checks,next);
    status.textContent='中枢结论已刷新，复核依据已保留';
    if(next.nova.state==='pending')return;
    retry.remove();
    if(next.nova.state==='approved')allowApproval();
   }
   draft.updateVerdict=updateVerdict;
  }
 }

 async function discuss(item){
  const data=await send({action:'room'});
  edit(item?'工位讨论 · 同步到 Aieyra OS 共创群':'Aieyra OS 共创群');
  const earlier=data.more?el('button',editor,'查看更早消息'):null;
  const channel=el('section',editor,undefined,'gl-discussion');
  let cursor,empty;
  function prepend(page){
   const rows=page.messages,next=rows[0]?.id;
   if((page.more||cursor&&rows.length)&&(!Number.isSafeInteger(next)||next<1||cursor&&next>=cursor))throw Error('未能读取更早消息');
   const anchor=channel.querySelector('article'),y=anchor?.getBoundingClientRect().top;
   const fragment=doc.createDocumentFragment();
   for(const msg of rows){
    if(item&&msg.issue!==item.id)continue;
    const post=el('article',fragment);
    const author=seatsById.get(msg.seat)?.member||deskMember({...msg,id:msg.seat},seat);
    el('small',post,validId(msg.seat)?author.name:msg.name||'Aieyra OS');
    el('p',post,msg.content,'chat-text');
   }
   empty?.remove();
   channel.insertBefore(fragment,anchor);
   if(!channel.childElementCount)empty=el('small',channel,page.more?'本页没有此议题的消息，可继续查看更早消息':'暂无讨论消息');
   if(anchor)channel.scrollTop+=anchor.getBoundingClientRect().top-y;
   cursor=page.more?next:null;
  }
  prepend(data);
  if(earlier){
   earlier.type='button';
   earlier.onmousedown=e=>{
    const range=doc.getSelection();
    if(e.button===0&&range&&!range.isCollapsed&&channel.contains(range.anchorNode)&&channel.contains(range.focusNode))e.preventDefault();
   };
   earlier.onclick=async()=>{
    if(!cursor||busy||earlier.disabled)return;
    earlier.disabled=true;
    const stamp=token;
    try{
     const page=await send({action:'room',before:cursor});
     if(!earlier.isConnected||panel.hidden||stamp!==token)return;
     if(page.seat!==undefined&&page.seat!==seat)return availability();
     prepend(page);
     earlier.textContent=cursor?'查看更早消息':'已到最早一页';
    }catch{
     if(stamp===token&&earlier.isConnected)earlier.textContent='读取失败，重试更早消息';
    }finally{earlier.disabled=!cursor;}
   };
  }
  draft={discussion:item?.id??null};
  const text=field(editor,'发送消息',1800);
  button(editor,'发送',()=>write('discuss',{...(item?{issue:item.id}:{}),content:text.value},'已同步发送到 Aieyra OS 共创群',text),'gl-primary');
  channel.scrollTop=channel.scrollHeight;
  text.focus();
 }
 $('[data-room]').onclick=run(()=>discuss());

 async function registerProgress(){
  const mine=snapshot.tracks?.find(t=>t.seat===seat);
  const result=await send({action:'catalog',limit:800});
  const files=[...result.files];
  while(files.length<result.total){
   const page=await send({action:'catalog',offset:files.length,limit:800});
   if(!page.files.length||page.baseline!==result.baseline)throw Error('仓库已变化，请重试');
   files.push(...page.files);
  }
  edit('在官网和中枢登记 Link 开发议题');
  el('p',editor,'公开标题与选中的仓库路径，不上传本机内容。工作状态有效 15 分钟。需要提交源码时请另走提案与独立审核。','gl-hint');
  const title=field(editor,'公开标题',100,mine?.title||'','input');
  const search=field(editor,'筛选文件或目录',140,'','input');search.required=false;
  const chosen=new Set(mine?.paths||[]);
  const text=el('small',editor),filesView=el('div',editor,undefined,'gl-catalog');
  const show=()=>{
   const q=search.value.trim().toLowerCase();filesView.replaceChildren();
   text.textContent='已选 '+chosen.size+' / 24 · 目录共 '+files.length+' 项';
   for(const {path} of files)if(!q||path.toLowerCase().includes(q)){
    const line=el('label',filesView),box=el('input',line);
    box.type='checkbox';box.checked=chosen.has(path);
    box.onchange=()=>{
     if(box.checked&&chosen.size>=24){box.checked=false;return;}
     if(box.checked)chosen.add(path);else chosen.delete(path);
     text.textContent='已选 '+chosen.size+' / 24 · 目录共 '+files.length+' 项';
    };
    el('span',line,path);
   }
  };
  search.oninput=show;show();
  const actions=el('div',editor,undefined,'gl-row');
  button(actions,'确认公开并报工',()=>write('record',{title:title.value.trim(),paths:[...chosen]},'已登记，官网与本机生长会自动同步'),'gl-primary');
  if(mine)button(actions,'撤下我的登记',()=>write('record',{remove:true},'已撤下登记'));
 }
 async function pendingQueue(before){
  const page=await send({action:'queue',before});
  if(page.seat!==seat||!page.admin)throw Error('管理权限已变化');
  if(before)clearEditor();
  edit('待审批源码 · '+page.stats.pending);
  draft={queue:true};
  const selected=new Map();
  el('small',editor,'功能开发 '+(page.stats.pending-page.stats.supply)+' · Token 供养 '+page.stats.supply+' · 已复核 '+page.stats.ready);
  for(const item of page.items){
   const block=el('section',editor,undefined,'gl-task');
   const row=el('div',block,undefined,'gl-row');
   el('b',row,'#'+item.issue+' '+item.title);
   el('span',row,item.kind==='supply'?'Token 供养':'功能开发','gl-stage-tag');
   el('small',block,item.name+' · '+item.files+' 份源码 · '+item.branch+' · '+stageLabels[item.state]);
   button(block,'打开原单复核',async()=>{
    const data=await send({action:'agenda',issue:item.issue});
    if(data.seat!==seat||!data.admin)throw Error('权限已变更');
    const issue=data.issues.find(i=>i.id===item.issue),task=issue?.tasks.find(t=>t.id===item.task);
    if(!task||issue.revision!==item.revision||task.digest!==item.digest)throw Error('候选已变更，请重新打开');
    clearEditor();selectedIssueForReview(data,issue.id);
    return review(task,{issue:issue.id,revision:issue.revision,task:task.id});
   });
   if(!page.canMerge||item.seat===seat)continue;
   const label=el('label',block,undefined,'gl-select-check'),choose=el('input',label);
   choose.type='checkbox';choose.disabled=true;
   el('span',label,item.state==='verified'?'选中合并':'选中核准');
   choose.onchange=()=>choose.checked?selected.set(item.change,item):selected.delete(item.change);
   const peek=button(block,'核对源码后选择',async()=>{
    const data=await send({action:'inspect',change:item.change});
    const c=data.candidate;
    if(!data.canMerge||data.seat!==seat||c.digest!==item.digest||c.state!==item.state)throw Error('候选已变化，请刷新');
    peek.disabled=true;
    el('p',block,c.nova?.reason||'等待中枢核验');
    findings(block,c);
    for(const part of c.patch)renderUnifiedDiff(block,part.path,part.original,part.content);
    choose.disabled=c.nova?.state!=='approved';
   });
  }
  if(page.canMerge&&page.items.length){
   const evidence=field(editor,'独立复核依据（仅核准时填写）',240);
   const commit=operation=>{
    const rows=[...selected.values()];
    if(!rows.length||rows.some(r=>r.state!==(operation==='review'?'submitted':'verified')))throw Error('请选中同一阶段的候选');
    const items=rows.map(({change,digest,task,issue,revision})=>({change,digest,task,issue,revision}));
    return write('batch',{operation,items,...(operation==='review'?{evidence:evidence.value.trim()}:{})},'已处理 '+items.length+' 项候选');
   };
   const bar=el('div',editor,undefined,'gl-row');
   button(bar,'核准所选',()=>commit('review'));button(bar,'合并已复核项',()=>commit('merge'),'gl-primary');
  }
  if(page.more)button(editor,'下一页待审源码',()=>pendingQueue(page.items.at(-1).change));
  status.textContent='';
 }
 function selectedIssueForReview(data,id){selected=id;offset=0;present(data);}
 function paint(){
  tasks.replaceChildren();
  const me=myCard(),mine=el('section',tasks,undefined,'gl-my-seat');
  mine.dataset.connected=String(connected());
  const face=el('span',mine,'我','gl-avatar');face.setAttribute('aria-hidden','true');
  if(me)miniPortrait(face,{...seatsById.get(seat)?.member,...me});
  const line=el('div',mine);
  el('b',line,me?deskMember(me,seat).name:'我的共创工位');
  el('small',line,connectionLabel());
  const tools=el('div',tasks,undefined,'gl-row gl-work-tools');
  if(admin)button(tools,'待审批源码 '+(snapshot.review?.pending||0),()=>pendingQueue(),'gl-primary');
  if(admin&&developing())button(tools,'登记开发议题',registerProgress);
  const seen=new Set(local?.rows.map(t=>t.key));
  for(const t of snapshot.tracks||[]){
   if(t.seat==='os-lead'&&!(t.until>Date.now()))continue;
   if(seen.has(trackKey(t)))continue;
   if(trackKey(t))seen.add(trackKey(t));
   const card=el('details',tasks,undefined,'gl-track');
   card.open=!!t.automatic;
    el('summary',card,[t.name||'Link',t.station,t.title,t.working?'工作中':t.activity==='blocked'?'待处理':'已登记'].filter(Boolean).join(' · '));
    if(!t.paths.length)el('small',card,'暂无已登记的共创目录文件','gl-path');
   for(const path of t.paths)el('small',card,path,'gl-path');
  }
  const item=selectedIssue();
  if(offset||snapshot.more){
   const pages=el('div',tasks,undefined,'gl-row');
   const turn=step=>{selected=0;offset+=step;return refresh(true);};
   if(offset)button(pages,'上一组',()=>turn(-12));
   if(snapshot.more)button(pages,'更早议题',()=>turn(12));
  }
  if(!item){
   if(!snapshot.tracks?.length)el('p',tasks,'暂无议题');
   if(developing()&&snapshot.canPropose)button(tasks,'接入提案 Agent',()=>openGrantEditor({id:0}));
   return;
  }

  const intro=el('div',tasks,undefined,'gl-issue-intro');
  el('p',intro,item.summary);
  el('small',intro,'验收标准：'+item.acceptance);
  if(item.adoptedFeedback?.length){
   const fbs=el('div',intro,undefined,'gl-fb-chips');
   for(const fb of item.adoptedFeedback){
    el('span',fbs,`已采纳反馈 #${fb.id}：${fb.content.slice(0,28)}${fb.content.length>28?'…':''}`);
   }
  }

  const scope={issue:item.id,revision:item.revision};
  const ended=['published','withdrawn'].includes(item.phase);
  for(const t of item.tasks){
   const group=el('div',tasks,undefined,'gl-task');group.dataset.stage=t.stage;
   const line=el('div',group,undefined,'gl-row');
   el('b',line,t.title);
   const who=item.participants.find(u=>u.id===t.seat);
   el('span',line,(stageLabels[t.stage]||t.stage)+(t.seat?` · ${who?deskMember(who,seat).name:'共创伙伴'}`:''),'gl-stage-tag');
   for(const path of t.paths)el('small',group,path,'gl-path');
   if(t.change)el('small',group,(t.kind==='supply'?'Token 供养':'功能开发')+' · 候选 #'+t.change);
   if(t.progress)el('p',group,t.progress);
   if(t.review)el('p',group,'复核：'+t.review,'gl-review-note');
   if(ended||t.stage==='merged')continue;
   const buttons=el('div',group,undefined,'gl-row gl-task-actions'),ref={...scope,task:t.id};
   if(!t.seat){
    if(developing())button(buttons,'认领任务',()=>write('claim',ref,'已认领任务，中枢地图已同步'),'gl-primary');
   }else if(['submitted','verified'].includes(t.stage)){
    if(admin)button(buttons,'查看改动',()=>review(t,ref),'gl-primary');
   }else if(t.seat===seat){
    if(developing())button(buttons,'报告进展',()=>{
     edit('报告实时进展 · '+t.title);
     draft={ref,task:t};
     const opSel=field(editor,'当前动作（实时同步中枢地图高亮）',32,'editing','select');
     for(const [val,lbl] of [['editing','正在修改源码'],['testing','正在运行验证'],['reading','正在查看源码']]){
      el('option',opSel,lbl).value=val;
     }
     const content=field(editor,'当前进展简报',160,t.progress||'');
     button(editor,'提交进展',()=>write('work',{...ref,op:opSel.value,files:t.paths,content:content.value.trim()},'进展已同步至公共工位与中枢地图'),'gl-primary');
     content.focus();
    });
    if(developing())button(buttons,'接入提交 Agent',()=>openGrantEditor(item),'gl-primary');
    button(buttons,'交还任务',()=>write('leave',ref,'任务已交还'));
   }
  }
  if(ended){el('p',tasks,item.reason||'已发布 '+item.release?.version);return;}

  const buttons=el('div',tasks,undefined,'gl-row gl-issue-actions');
  button(buttons,'工位讨论',()=>discuss(item));
  if(developing()&&snapshot.canPropose)button(buttons,'接入提案 Agent',()=>openGrantEditor({id:0}));
  if(developing())button(buttons,'授权 Agent',()=>openGrantEditor(item));
  if(admin){
   button(buttons,item.pinned?'取消置顶':'置顶',()=>write('pin',{...scope,enabled:!item.pinned},'议题顺序已更新'));
   button(buttons,'采纳反馈',async()=>{
    const data=await send({action:'inbox'});edit('评估与采纳用户反馈');
    const choices=data.feedback.filter(f=>!item.origins.includes(f.id));
    if(!choices.length)el('p',editor,'暂无待处理反馈');
    for(const f of choices){
     const card=el('div',editor,undefined,'gl-fb-pick');
     el('p',card,`#${f.id} · ${f.authorName||'用户'}：${f.content}`);
     const row=el('div',card,undefined,'gl-row');
     button(row,'纳入本议题',()=>write('adopt',{...scope,feedback:[f.id]},'反馈已纳入本议题'),'gl-primary');
     button(row,'暂缓',()=>write('triage',{feedback:f.id,status:'deferred',note:'安排在后续周期评估'},'已标记暂缓'));
    }
   });
   if(!item.tasks.some(t=>t.stage==='merged'))button(buttons,'撤回议题',()=>ask('撤回议题','撤回原因',reason=>write('withdraw',{...scope,reason},'议题已撤回')));
  }
 }

 function syncNotice(message){
  const notice=status.querySelector('.gl-sync-error');
  if(notice?.textContent!==message){
   notice?.remove();
   if(message&&status.textContent!==message)el('div',status,message,'gl-sync-error');
  }
 }

 function schedule(){
  win.clearTimeout(timer);
  if(!visible()||['signedOut','disabled','local'].includes(area.dataset.state))return;
  const retry=cloud==='offline'||cloud==='retrying';
  const enroll=enrollmentAction()&&!enrollment;
  const delay=retry?Math.min(60000,10000*2**Math.max(0,missedPolls-1)):
   enroll?200:dirty&&!panel.hidden?8000:!panel.hidden||selectedPeerSeat?12000:20000;
  timer=win.setTimeout(async()=>{
   const stamp=token;
   if(visible()&&!busy&&!reading){
    reading=true;
    // Don't pulse on quick background checks or interrupt a retry notice.
    const progress=win.setTimeout(()=>{
     if(stamp===token&&visible()&&cloud==='live'){syncing=true;displayConnection();}
    },650);
    try{
     let reviewError;
     if(dirty){
      if(draft?.queue||draft?.stale){
       const verified=await send({action:'agenda',seq:snapshot?.seq,validUntil:snapshot?.validUntil},stamp);
       if(!verified.admin||verified.seat!==seat||verified.canMerge!==snapshot?.canMerge){void availability();return;}
      }
      await directory();
      // Losing the issue read does not undo a successful directory observation.
      if(!busy&&!panel.hidden&&stamp===token){
       try{await draft?.check?.('poll');}catch(e){reviewError=e.message;}
      }
     }else await refresh(!snapshot,false);
     // A newer action can report the same error. Clear only the poll's own notice.
     if(stamp===token&&area.dataset.state==='live'){
      missedPolls=0;showState('live');syncNotice(reviewError||(!dirty&&enrollment?.error));
     }
    }catch(e){
     if(stamp===token){
      synced=false;
      if(draft?.queue||['disabled','signedOut','local'].includes(e.state)){disconnect(e.state||'offline');return;}
      // Only a failed observation gets a grace period. Sign-out, revocation
      // and interrupted reviews have already discarded the previous identity.
      missedPolls++;
      if(dirData.seats.length&&missedPolls<3){
       cloud='retrying';displayConnection();
      }else if(dirData.seats.length){
       directoryKey='';
       refreshAgenda?.(false);
       showState('offline');
       dirData.seats=dirData.seats.map(m=>({...m,online:null,working:false}));
       dirData.edges=[];paintSpatialCanvas();
      }else showState('offline');
      syncNotice(e.message);
     }
    }
    finally{
     win.clearTimeout(progress);
     if(stamp===token){
      reading=false;
      if(syncing){syncing=false;displayConnection();}
     }
    }
   }
   if(stamp===token)schedule();
  },delay);
 }

 select.onchange=()=>{selected=Number(select.value);paint();};
 let editorRenewal=null;
 function isDiscussion(){return draft&&'discussion' in draft;}
 // Collapsing details keeps the same editor. Only drafts with full identity
 // and target checks may survive a renewal, even if closed during the check.
 function canRenewEditor(){return Boolean(draft?.check||isDiscussion());}
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&!e.defaultPrevented){e.preventDefault();e.stopPropagation();closeDetails();}});
 function setTreeSummary(count,working,retained){
  const next=count ? [count+' 个工位',working+' 个工作中',retained&&retained+' 个离线待核'].filter(Boolean).join(' · ') : '';
  if(next===treeSummary)return;
  treeSummary=next;
  displayConnection();
 }
 function displayConnection(){
  const live=cloud==='live'||cloud==='retrying',available=!!(local?.rows.length||local?.leaderConnected);
  const message=({loading:'正在连接云端',disabled:'云端服务尚未开放',signedOut:'登录 Aieyra 查看共创议程',local:'在 OS 内打开 Link 查看共创',retrying:'网络波动 · 正在重连',offline:'云端暂不可用 · 正在重试'})[cloud];
  const count=local?.rows.length;
  if(workbench)workbench.hidden=!live&&!available;
  if(live||available)area.dataset.connected=String(connected());
  else delete area.dataset.connected;
  const hint=count?'本机议程 '+count+' 项':dirData.seats.length?'共创工位 '+dirData.seats.length+' 个':'暂无公开工位';
  const signal=cloud==='live'&&syncing?'syncing':cloud;
  const label=treeSummary ?
   [treeSummary,cloud==='local'?'':message|| (syncing?'正在同步议程':'云端已连接')].filter(Boolean).join(' · ') :
   message||(syncing?'正在同步议程':'云端已连接')+' · '+hint;
  if(areaStatus.dataset.sync!==signal)areaStatus.dataset.sync=signal;
  if(areaStatus.textContent!==label)areaStatus.textContent=label;
  localPanel.hidden=dirty||!available||live&&!count;
  localNote.textContent=live?'简报仅本机可见':[connected()?'项目领导已接入':'',message].filter(Boolean).join(' · ');
  tasks.hidden=dirty||!live;
  grants.hidden=!live;
  select.hidden=!live||!selected;
 }
 function showState(state){
  cloud=state;
  if(state==='signedOut'){
   identityPending=true;
   if(local){resetLocal();void readLocal();}
  }
  // Preserve the existing map and its open detail during a temporary outage.
  area.dataset.state=state==='offline'&&dirData.seats.length?'live':state;
  displayConnection();
  if(state==='live')return;
  moreButton.hidden=true;
  if(dirData.seats.length)return;
  layoutKey='';delete area.dataset.accountRoot;area.style.removeProperty('--members-offset');area.style.removeProperty('width');area.style.removeProperty('height');resized();
 }
 async function availability(){
  const stamp=++access;
  clearEditor();dismiss();showState('loading');
  void readLocal();
  try{await refresh(true,false);}
  catch(e){
   if(stamp!==access)return;
   if(['disabled','signedOut','local'].includes(e.state))disconnect(e.state);
   else{showState('offline');syncNotice(e.message);}
  }
  finally{if(stamp===access)schedule();}
 }
 // Only a signed-in notification on a live, uninterrupted view can renew an
 // editor. The first sign-out or failed check discards it and its request IDs.
 function lockDraft(value){
  if(!value)editorRenewal=null;
  validating=busy=list.inert=moreButton.disabled=editor.hidden=value;
  if(workbench)workbench.disabled=value&&panel.hidden;
  list.style.visibility=value?'hidden':'';
  tasks.style.visibility=grants.style.visibility=value?'hidden':'';
  if(value)panel.setAttribute('aria-busy','true');else panel.removeAttribute('aria-busy');
 }
 async function identityChanged(signedIn){
  identityPending=true;enrollment=null;
  const revision=selectedIssue()?.revision,joined=snapshot?.joined;
  // A second signed-in notification must repeat every check. Keep the original
  // editor locked until the newest response confirms the seat and candidate.
  const renewable=canRenewEditor(),previous=validating&&renewable&&editorRenewal;
  if(signedIn!==true||(!previous&&(!hasSynced||validating))||area.dataset.state!=='live'||!validId(seat)||
     selectedPeerSeat||!dirty||!draft||panel.hidden&&!renewable)return availability();
  const stamp=++token;
  resetLocal();refreshLocalAgenda?.();
  access++;directoryRead++;reading=synced=false;
  win.clearTimeout(timer);win.clearTimeout(leaseTimer);
  const {interrupted,focus,notice}=previous||{
   interrupted:busy,focus:doc.activeElement,
   notice:el('div',status,'正在确认当前工位…')
  };
  if(renewable)editorRenewal={interrupted,focus,notice};
  if(!previous&&editor.contains(focus)){
   notice.tabIndex=-1;
   notice.focus({preventScroll:true});
  }
  lockDraft(true);
  try{
   const data=await send({action:'agenda',issue:selected||undefined,offset});
   if(stamp!==token)return;
   const item=data.issues?.find(i=>i.id===selected);
   if(data.seat!==seat||data.admin!==admin||data.canMerge!==snapshot.canMerge||data.joined!==undefined&&data.joined!==joined||
      !Array.isArray(data.issues))return availability();
   const continued=continuedReview(item);
   // A room-wide discussion is independent of the selected issue.
   const issueBound=draft?.discussion!==null;
   if(issueBound&&selected&&(!Number.isSafeInteger(revision)||(!continued&&item?.revision!==revision)||
      ['published','withdrawn'].includes(item.phase)))return availability();
   let verdict;
   if(draft&&'discussion' in draft){
    if(draft.discussion!==null&&draft.discussion!==selected)return availability();
   }else if(draft){
    const {task:t,ref}=draft;
    if(!continued&&(draft.stale||!sameTask(draft,item)))return availability();
    if('verdict' in draft){
     const detail=await send({action:'inspect',change:t.change});
     if(stamp!==token)return;
     if(!sameReviewer(detail))return availability();
     const {candidate}=detail;
     if(!sameCandidate(candidate,continued||t,ref)||!draft.verdict||!candidate.nova?.state)return availability();
     if(!continued&&candidate.nova.state!==draft.verdict){
      if(draft.verdict!=='pending'||!['approved','rejected'].includes(candidate.nova.state))return availability();
      verdict=candidate;
     }
    }
   }
   present(data);
   await Promise.all([directory(),authorizations()]);
   if(stamp!==token)return;
   if(selectedPeerSeat||!synced||snapshot.joined!==joined)return availability();
   const restore=!panel.hidden&&doc.activeElement===notice;
   const wasEnabled=restore&&continued&&editor.contains(focus)&&!focus.disabled;
   notice.remove();
   if(verdict)draft.updateVerdict(verdict);
   if(continued)draft.stop(draft.sent.stage==='merged'?'合并状态已更新，复核通过之后编辑的内容没有提交':'原单状态已更新，之后编辑的内容没有提交');
   else if(interrupted)status.textContent=pending?'上次提交结果待核对，请确认后再重试':'';
   lockDraft(false);
   void readLocal();
   // Removing the focused notice leaves focus on the body. If stop just
   // disabled the old submit button, refocus the note with its original range.
   const target=wasEnabled&&focus.disabled&&visible()&&doc.activeElement===doc.body?draft.note:focus;
   if(restore&&target?.isConnected&&panel.contains(target))target.focus({preventScroll:true});
   schedule();
  }catch{if(stamp===token)return availability();}
 }
 const off=typeof api?.onIdentityChanged==='function'?api.onIdentityChanged(identityChanged):api?.onGrowthChanged?.(availability);
 function resume(){
  win.clearTimeout(leaseTimer);
  if(!visible())win.clearTimeout(localTimer);
  else void readLocal();
  // Cancel only preflight. A write already sent still owns its receipt.
  if(!visible())draft?.cancelCheck?.();
  else if(dirData.seats.length)paintSpatialCanvas();
  schedule();
 }
 const hide=api?.onVisibility?.(value=>{active=value;resume();});
 doc.addEventListener('visibilitychange',resume);
 win.addEventListener('pagehide',()=>{dismiss();off?.();hide?.();doc.removeEventListener('visibilitychange',resume);doc.removeEventListener('pointerdown',outside);},{once:true});
 void availability();
 return {layout,overviewRows,setTreeSummary,hasMemberRoot};
}
